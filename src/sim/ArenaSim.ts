/**
 * Simulación completa, sin Phaser: la escena solo le da entrada y la dibuja.
 * Determinista para una semilla y una secuencia de entradas dadas.
 *
 * El nivel tiene una zona de exploración (guardias, un élite, reliquias, inscripciones, un atajo y
 * el brasero) y la sala del jefe, cuyo portón se cierra mientras dura el combate. `warden` es
 * siempre el jefe.
 */
import { ChalkWardenAI, type AiSnapshot } from '../ai/ChalkWardenAI';
import type { ObservedPlayer } from '../ai/PlayerMemory';
import { SIM_STEP_MS } from '../app/constants';
import { CombatSystem } from '../combat/CombatSystem';
import { add, clamp, distance, length, normalize, sub, type Vec2 } from '../core/math';
import { createRng } from '../core/rng';
import type { EnemyData, PlayerData } from '../data/types';
import { ChalkWarden } from '../entities/ChalkWarden';
import { Player, type PlayerContext } from '../entities/Player';
import type { InputFrame } from '../input/InputMap';
import { resolveCircle, separateCircles, type Bounds, type Obstacle } from '../world/CollisionLayer';
import { CELL_SIZE } from '../world/IsometricCoordinates';
import { NavGrid } from '../world/NavGrid';
import type { ArenaModel, EnemySpawn, Plaque, Relic, RewardId, Shortcut } from '../world/TilemapLoader';
import { MetricsRecorder, type CombatMetrics } from './CombatMetrics';
import type { SimEvent } from './events';

export type ArenaStatus = 'fighting' | 'won' | 'lost';

/** Lo que se conserva entre intentos. */
export interface Progress {
  /** Se ha descansado en el brasero: al morir se vuelve allí. */
  rested: boolean;
  /** Reliquias recogidas, atajos abiertos y élites vencidos (ids del mapa). */
  relics: readonly string[];
  shortcuts: readonly string[];
  defeated: readonly string[];
}

/** Lo que se tiene a mano y se usa con E. `barred`: la puerta del atajo, por el lado sin tranca. */
export type Interactable =
  | { kind: 'brazier' }
  | { kind: 'relic'; relic: Relic }
  | { kind: 'plaque'; plaque: Plaque }
  | { kind: 'lever'; shortcut: Shortcut }
  | { kind: 'barred'; shortcut: Shortcut };

export interface ArenaSimOptions {
  playerData: PlayerData;
  /** Datos del jefe. */
  enemyData: EnemyData;
  /** Datos de los demás enemigos (guardias y élite); los que no estén aquí no aparecen. */
  minions?: readonly EnemyData[];
  seed?: number;
  /** `entrance` (por defecto) recorre la exploración; `boss` empieza ante el jefe (pruebas y QA). */
  start?: 'entrance' | 'boss';
  progress?: Progress;
}

interface Unit {
  actor: ChalkWarden;
  readonly ai: ChalkWardenAI;
  readonly data: EnemyData;
  readonly spawn: Vec2;
  /** Nombre en el mapa (para recordar a un élite vencido). */
  readonly id: string;
}

/** A esta distancia se alcanzan las reliquias, las inscripciones y la tranca. */
const REACH = 84;

const inside = (area: Bounds, point: Vec2): boolean =>
  point.x >= area.minX && point.x <= area.maxX && point.y >= area.minY && point.y <= area.maxY;

export class ArenaSim {
  player!: Player;
  timeMs = 0;
  hitstopMs = 0;
  /** Accesibilidad (GDD §8): 0 desactiva el hitstop, 1 usa los valores de datos. */
  hitstopScale = 1;
  readonly seed: number;
  /** Obstáculos vigentes: los del mapa, los atajos cerrados y, mientras dura el combate, el portón. */
  readonly obstacles: Obstacle[] = [];

  private units: Unit[] = [];
  private actors: ChalkWarden[] = [];
  private recorder = new MetricsRecorder();
  private readonly combat: CombatSystem;
  private readonly nav: NavGrid;
  private state: { rested: boolean; relics: string[]; shortcuts: string[]; defeated: string[] };
  private closed = false;
  private events: SimEvent[] = [];
  private readonly emit = (event: SimEvent): void => {
    this.events.push(event);
  };

  constructor(
    readonly arena: ArenaModel,
    private readonly options: ArenaSimOptions,
  ) {
    this.seed = options.seed ?? 1;
    const { progress } = options;
    this.state = {
      rested: progress?.rested ?? false,
      relics: [...(progress?.relics ?? [])],
      shortcuts: [...(progress?.shortcuts ?? [])],
      defeated: [...(progress?.defeated ?? [])],
    };
    this.combat = new CombatSystem(this.obstacles);
    // Las rutas las usan los menores (el jefe no sale de su sala): con el radio del jefe se
    // cerrarían huecos por los que ellos sí caben.
    const radii = (options.minions ?? []).map((data) => data.radius);
    const radius = radii.length > 0 ? Math.max(...radii) : options.enemyData.radius;
    this.nav = new NavGrid(arena.bounds, () => this.obstacles, radius, CELL_SIZE / 2);
    this.restart();
  }

  /** El jefe. */
  get warden(): ChalkWarden {
    return this.actors[0]!;
  }

  /** Todos los enemigos, el jefe primero. */
  get enemies(): readonly ChalkWarden[] {
    return this.actors;
  }

  get status(): ArenaStatus {
    if (this.player.isDead) return 'lost';
    return this.warden.isDead ? 'won' : 'fighting';
  }

  get progress(): Progress {
    const { rested, relics, shortcuts, defeated } = this.state;
    return { rested, relics: [...relics], shortcuts: [...shortcuts], defeated: [...defeated] };
  }

  hasRelic(id: string): boolean {
    return this.state.relics.includes(id);
  }

  isShortcutOpen(id: string): boolean {
    return this.state.shortcuts.includes(id);
  }

  get gateClosed(): boolean {
    return this.closed;
  }

  /** Métricas del combate contra el jefe (se reinician al reintentar, descansar o entrar en su sala). */
  get metrics(): CombatMetrics {
    return this.recorder.snapshot(this.player);
  }

  /** Lo que la IA del jefe ha observado (depuración). */
  get aiSnapshot(): AiSnapshot | null {
    return this.units[0]!.ai.snapshot();
  }

  get nearBrazier(): boolean {
    const brazier = this.arena.brazier;
    return !!brazier && distance(this.player.pos, brazier) <= this.options.playerData.interact.range;
  }

  /** Lo más cercano que se puede usar, o null. */
  get interactable(): Interactable | null {
    const { arena } = this;
    const pos = this.player.pos;
    const found: { target: Interactable; dist: number }[] = [];
    const reach = (target: Interactable, at: Vec2, range = REACH): void => {
      const dist = distance(pos, at);
      if (dist <= range) found.push({ target, dist });
    };
    if (arena.brazier) reach({ kind: 'brazier' }, arena.brazier, this.options.playerData.interact.range);
    for (const relic of arena.relics) if (!this.hasRelic(relic.id)) reach({ kind: 'relic', relic }, relic.world);
    for (const plaque of arena.plaques) reach({ kind: 'plaque', plaque }, plaque.world);
    for (const shortcut of arena.shortcuts) {
      if (this.isShortcutOpen(shortcut.id)) continue;
      reach({ kind: 'lever', shortcut }, shortcut.lever);
      if (onLockedSide(pos, shortcut)) reach({ kind: 'barred', shortcut }, nearestPoint(shortcut.gate, pos), REACH * 0.7);
    }
    found.sort((a, b) => a.dist - b.dist);
    return found[0]?.target ?? null;
  }

  /** Alguien te persigue. */
  get isHunted(): boolean {
    return this.actors.some((enemy) => enemy.isHunting);
  }

  /** No se descansa, se lee ni se saquea mientras te acechan. */
  get canInteract(): boolean {
    const target = this.interactable;
    return target !== null && target.kind !== 'barred' && !this.isHunted;
  }

  /**
   * Nuevo intento (misma semilla => mismas decisiones de la IA). Se conservan el brasero
   * encendido, las reliquias, los atajos abiertos y los élites vencidos.
   */
  restart(): void {
    const { arena, options } = this;
    const start = this.startPoint();
    this.player = new Player(options.playerData, start.pos, start.facing);
    for (const relic of arena.relics) if (this.hasRelic(relic.id)) this.grant(relic.reward);
    this.obstacles.length = 0;
    this.obstacles.push(...arena.obstacles, ...arena.shortcuts.filter((s) => !this.isShortcutOpen(s.id)).map((s) => s.gate));
    this.closed = false;
    this.units = [this.createBoss(), ...this.createMinions()];
    this.actors = this.units.map((unit) => unit.actor);
    this.recorder = new MetricsRecorder();
    this.timeMs = 0;
    this.hitstopMs = 0;
    this.events = [];
    this.nav.invalidate();
  }

  step(input: InputFrame, dtMs: number = SIM_STEP_MS): SimEvent[] {
    this.events = [];
    const { player } = this;
    player.prevPos = player.pos;
    for (const enemy of this.actors) enemy.prevPos = enemy.pos;

    const ctx = this.playerContext();
    player.queue(input.pressed, input.move);
    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      return this.events;
    }
    this.timeMs += dtMs;

    const playerStep = player.update(dtMs, input, ctx);
    const moves = this.units.map((unit) => this.think(unit, dtMs));
    this.moveActors(playerStep.displacement, moves, dtMs);
    player.trackStride(sub(player.pos, player.prevPos), dtMs);
    for (const enemy of this.actors) enemy.stride += distance(enemy.prevPos, enemy.pos);

    if (playerStep.tanidoReleased) this.combat.releaseTanido(player, this.actors, this.emit);
    const hitstop = this.combat.resolve(player, this.actors, this.playerContext()) * this.hitstopScale;
    this.hitstopMs = Math.max(this.hitstopMs, hitstop);
    this.recordDefeated();
    this.syncGate();
    this.recorder.record(this.events, player, this.warden, dtMs);
    if (playerStep.restCompleted) this.interact();
    return this.events;
  }

  private playerContext(): PlayerContext {
    return {
      canInteract: this.canInteract,
      emit: this.emit,
    };
  }

  private startPoint(): { pos: Vec2; facing: Vec2 } {
    const { arena, options } = this;
    if (this.state.rested && arena.brazier) {
      return { pos: add(arena.brazier, { x: CELL_SIZE, y: 0 }), facing: { x: 0, y: -1 } };
    }
    if (options.start === 'boss' && arena.bossEntry) {
      return { pos: arena.bossEntry, facing: normalize(sub(arena.enemySpawn, arena.bossEntry)) };
    }
    // En el mapa con salas se empieza mirando hacia dentro del claustro; en una arena, al enemigo.
    const facing = arena.rooms.length > 0 ? { x: 0, y: -1 } : normalize(sub(arena.enemySpawn, arena.playerSpawn));
    return { pos: arena.playerSpawn, facing };
  }

  private createBoss(): Unit {
    const { arena, options } = this;
    const facing = normalize(sub(arena.bossEntry ?? arena.playerSpawn, arena.enemySpawn));
    const actor = new ChalkWarden(options.enemyData, arena.enemySpawn, facing);
    return { actor, ai: new ChalkWardenAI(createRng(this.seed)), data: options.enemyData, spawn: arena.enemySpawn, id: 'boss' };
  }

  private createMinions(): Unit[] {
    const kinds = new Map((this.options.minions ?? []).map((data) => [data.id, data]));
    return this.arena.enemies.flatMap((spawn, index) => {
      const data = kinds.get(spawn.kind);
      if (!data || this.state.defeated.includes(spawn.id)) return [];
      const actor = new ChalkWarden(data, spawn.world, guardFacing(spawn, this.arena));
      actor.patrol = spawn.patrol;
      actor.lurking = spawn.ambush;
      // La semilla depende de su sitio en el mapa: vencer a uno no cambia a los demás.
      return [{ actor, ai: new ChalkWardenAI(createRng(this.seed * 31 + index + 1)), data, spawn: spawn.world, id: spawn.id }];
    });
  }

  /** Un élite vencido no vuelve, ni al descansar ni al morir. */
  private recordDefeated(): void {
    for (const unit of this.units) {
      if (unit.data.rank === 'elite' && unit.actor.isDead && !this.state.defeated.includes(unit.id)) this.state.defeated.push(unit.id);
    }
  }

  private think(unit: Unit, dtMs: number): Vec2 {
    const { actor } = unit;
    const { bossRoom } = this.arena;
    const boss = actor.isBoss;
    return unit.ai.update(actor, dtMs, {
      player: observed(this.player),
      obstacles: this.obstacles,
      bounds: this.arena.bounds,
      emit: (event) => this.emit(tagged(event, actor)),
      canWake: !boss || !bossRoom || inside(bossRoom, this.player.pos),
      route: this.arena.rooms.length > 0 ? (from, to) => this.nav.next(from, to) : undefined,
    });
  }

  /** Brasero del Umbral: restaura y repone a los enemigos menores; los jefes no vuelven (GDD §10). */
  private rest(): void {
    this.player.restore();
    const boss = this.units[0]!;
    if (!this.warden.isDead) boss.actor = new ChalkWarden(boss.data, boss.spawn, this.warden.facing);
    // Descansar borra lo que la IA había aprendido de ti.
    boss.ai.reset();
    this.units = [boss, ...this.createMinions()];
    this.actors = this.units.map((unit) => unit.actor);
    this.state.rested = true;
    this.recorder = new MetricsRecorder(this.player.stamina.totalSpent);
    this.emit({ type: 'rest', at: this.player.pos });
  }

  private interact(): void {
    const target = this.interactable;
    switch (target?.kind) {
      case 'brazier':
        this.rest();
        break;
      case 'relic': {
        const { id, reward, world } = target.relic;
        this.state.relics.push(id);
        this.emit({ type: 'relic', id, reward, amount: this.grant(reward), at: world });
        break;
      }
      case 'plaque': {
        const { id, title, text, world } = target.plaque;
        this.emit({ type: 'plaque', id, title, text, at: world });
        break;
      }
      case 'lever':
        this.openShortcut(target.shortcut);
        break;
      default:
        break;
    }
  }

  /** Aplica la recompensa al Vigía y devuelve cuánto sube. */
  private grant(reward: RewardId): number {
    const { relics } = this.options.playerData;
    if (reward === 'health') {
      this.player.addMaxHealth(relics.healthBonus);
      return relics.healthBonus;
    }
    if (reward === 'stamina') {
      this.player.addMaxStamina(relics.staminaBonus);
      return relics.staminaBonus;
    }
    this.player.addVial();
    return 1;
  }

  private openShortcut(shortcut: Shortcut): void {
    this.state.shortcuts.push(shortcut.id);
    const index = this.obstacles.indexOf(shortcut.gate);
    if (index >= 0) this.obstacles.splice(index, 1);
    this.nav.invalidate();
    this.emit({ type: 'shortcut', id: shortcut.id, at: shortcut.lever });
  }

  /** El portón se cierra cuando el jefe despierta y se abre cuando cae o vuelve a dormirse. */
  private syncGate(): void {
    const closed = !this.warden.isDead && this.warden.state !== 'Dormant';
    if (closed === this.closed || !this.arena.gate) return;
    this.setGate(closed);
    if (closed) this.recorder = new MetricsRecorder(this.player.stamina.totalSpent);
    const gate = this.arena.gate;
    const at = gate.kind === 'box' ? { x: (gate.minX + gate.maxX) / 2, y: (gate.minY + gate.maxY) / 2 } : { x: gate.x, y: gate.y };
    this.emit({ type: 'gate', closed, at });
  }

  private setGate(closed: boolean): void {
    const gate = this.arena.gate;
    if (!gate) return;
    const index = this.obstacles.indexOf(gate);
    if (closed && index < 0) this.obstacles.push(gate);
    if (!closed && index >= 0) this.obstacles.splice(index, 1);
    this.closed = closed;
    this.nav.invalidate();
  }

  private moveActors(playerMove: Vec2, moves: readonly Vec2[], dtMs: number): void {
    const { player, arena } = this;
    const solve = (pos: Vec2, radius: number): Vec2 => resolveCircle(pos, radius, this.obstacles, arena.bounds);
    const playerRadius = player.data.radius;

    player.pos = solve(add(player.pos, playerMove), playerRadius);
    this.actors.forEach((enemy, index) => {
      enemy.pos = solve(add(add(enemy.pos, moves[index]!), enemy.knockback.step(dtMs)), enemy.data.radius);
    });

    // Un tendido no estorba: se puede pasar por encima hasta que se levanta.
    const solid = (enemy: ChalkWarden): boolean => !enemy.isDead && !(enemy.lurking === 'fallen' && enemy.state === 'Dormant');
    const alive = this.actors.filter(solid);
    if (!player.isDead) {
      this.actors.forEach((enemy, index) => {
        if (!solid(enemy)) return;
        // Un enemigo quieto es inamovible; si ambos se mueven, se reparte el empuje.
        const playerShare = length(moves[index]!) > 0 ? 0.5 : 1;
        const [p, w] = separateCircles(player.pos, playerRadius, enemy.pos, enemy.data.radius, playerShare);
        player.pos = solve(p, playerRadius);
        enemy.pos = solve(w, enemy.data.radius);
      });
    }
    // Los guardias no se amontonan.
    for (let i = 0; i < alive.length; i += 1) {
      for (let j = i + 1; j < alive.length; j += 1) {
        const a = alive[i]!;
        const b = alive[j]!;
        const [pa, pb] = separateCircles(a.pos, a.data.radius, b.pos, b.data.radius, 0.5);
        if (pa !== a.pos) a.pos = solve(pa, a.data.radius);
        if (pb !== b.pos) b.pos = solve(pb, b.data.radius);
      }
    }
  }
}

/** Los eventos de un enemigo llevan quién es. */
function tagged(event: SimEvent, enemy: ChalkWarden): SimEvent {
  return { ...event, enemy: enemy.uid, boss: enemy.isBoss } as SimEvent;
}

/** Un guardia mira hacia donde diga el mapa y, si no, hacia la entrada. */
function guardFacing(spawn: EnemySpawn, arena: ArenaModel): Vec2 {
  const next = spawn.patrol.find((point) => distance(point, spawn.world) > 1);
  return normalize(sub(spawn.lookAt ?? next ?? arena.playerSpawn, spawn.world));
}

/** ¿Está el Vigía al otro lado de la puerta que la tranca? (la puerta es un rectángulo fino). */
function onLockedSide(pos: Vec2, { gate, lever }: Shortcut): boolean {
  const thinX = gate.maxX - gate.minX < gate.maxY - gate.minY;
  const middle = thinX ? (gate.minX + gate.maxX) / 2 : (gate.minY + gate.maxY) / 2;
  return thinX ? (pos.x - middle) * (lever.x - middle) < 0 : (pos.y - middle) * (lever.y - middle) < 0;
}

function nearestPoint(gate: Shortcut['gate'], pos: Vec2): Vec2 {
  return { x: clamp(pos.x, gate.minX, gate.maxX), y: clamp(pos.y, gate.minY, gate.maxY) };
}

/** Solo lo que se ve del Vigía: nada de input. */
function observed(player: Player): ObservedPlayer {
  return {
    position: player.pos,
    alive: !player.isDead,
    guarding: player.guardActive || player.parryActive,
    attacking: player.attack !== null,
    roll: player.state === 'Dodge' ? player.dodgeDirection : null,
  };
}
