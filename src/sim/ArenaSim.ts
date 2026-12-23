/**
 * Simulación completa, sin Phaser: la escena solo le da entrada y la dibuja.
 * Determinista para una semilla y una secuencia de entradas dadas.
 *
 * El mapa tiene una zona de exploración con guardias, un brasero, un cofre y la sala del jefe,
 * cuyo portón se cierra mientras dura el combate. `warden` es siempre el jefe.
 */
import { ChalkWardenAI, type AiSnapshot } from '../ai/ChalkWardenAI';
import type { ObservedPlayer } from '../ai/PlayerMemory';
import { SIM_STEP_MS } from '../app/constants';
import { CombatSystem } from '../combat/CombatSystem';
import { add, distance, length, normalize, sub, type Vec2 } from '../core/math';
import { createRng } from '../core/rng';
import type { EnemyData, PlayerData } from '../data/types';
import { ChalkWarden } from '../entities/ChalkWarden';
import { Player, type PlayerContext } from '../entities/Player';
import type { InputFrame } from '../input/InputMap';
import { resolveCircle, separateCircles, type Bounds, type Obstacle } from '../world/CollisionLayer';
import { CELL_SIZE } from '../world/IsometricCoordinates';
import { NavGrid } from '../world/NavGrid';
import type { ArenaModel } from '../world/TilemapLoader';
import { MetricsRecorder, type CombatMetrics } from './CombatMetrics';
import type { SimEvent } from './events';

export type ArenaStatus = 'fighting' | 'won' | 'lost';

/** Lo que se conserva entre intentos. */
export interface Progress {
  /** Se ha descansado en el brasero: al morir se vuelve allí. */
  rested: boolean;
  chestOpened: boolean;
}

export interface ArenaSimOptions {
  playerData: PlayerData;
  /** Datos del jefe. */
  enemyData: EnemyData;
  /** Datos de los guardias; sin ellos no aparecen. */
  guardData?: EnemyData;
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
}

/** A esta distancia del cofre se puede abrir. */
const CHEST_RANGE = 84;

const inside = (area: Bounds, point: Vec2): boolean =>
  point.x >= area.minX && point.x <= area.maxX && point.y >= area.minY && point.y <= area.maxY;

export class ArenaSim {
  player!: Player;
  timeMs = 0;
  hitstopMs = 0;
  /** Accesibilidad (GDD §8): 0 desactiva el hitstop, 1 usa los valores de datos. */
  hitstopScale = 1;
  readonly seed: number;
  /** Obstáculos vigentes: los del mapa y, mientras dura el combate, el portón. */
  readonly obstacles: Obstacle[];

  private units: Unit[] = [];
  private actors: ChalkWarden[] = [];
  private recorder = new MetricsRecorder();
  private readonly combat: CombatSystem;
  private readonly nav: NavGrid;
  private state: Progress;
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
    this.state = { rested: false, chestOpened: false, ...options.progress };
    this.obstacles = [...arena.obstacles];
    this.combat = new CombatSystem(this.obstacles);
    const radius = options.guardData?.radius ?? options.enemyData.radius;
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
    return { ...this.state };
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

  get nearChest(): boolean {
    const chest = this.arena.chest;
    return !!chest && !this.state.chestOpened && distance(this.player.pos, chest) <= CHEST_RANGE;
  }

  /** Alguien te persigue. */
  get isHunted(): boolean {
    return this.actors.some((enemy) => enemy.isHunting);
  }

  /** No se descansa ni se saquea mientras te acechan. */
  get canInteract(): boolean {
    return (this.nearBrazier || this.nearChest) && !this.isHunted;
  }

  /**
   * Nuevo intento (misma semilla => mismas decisiones de la IA). Se conservan el brasero
   * encendido y el cofre abierto.
   */
  restart(): void {
    const { arena, options } = this;
    const start = this.startPoint();
    this.player = new Player(options.playerData, start.pos, start.facing);
    if (this.state.chestOpened) this.player.addVial();
    this.units = [this.createBoss(), ...this.createGuards()];
    this.actors = this.units.map((unit) => unit.actor);
    this.setGate(false);
    this.recorder = new MetricsRecorder();
    this.timeMs = 0;
    this.hitstopMs = 0;
    this.events = [];
    if (arena.gate) this.nav.invalidate();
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
    // En el mapa con salas se empieza mirando al fondo de la mazmorra; en una arena, al enemigo.
    const facing = arena.rooms.length > 0 ? { x: 0, y: -1 } : normalize(sub(arena.enemySpawn, arena.playerSpawn));
    return { pos: arena.playerSpawn, facing };
  }

  private createBoss(): Unit {
    const { arena, options } = this;
    const facing = normalize(sub(arena.bossEntry ?? arena.playerSpawn, arena.enemySpawn));
    const actor = new ChalkWarden(options.enemyData, arena.enemySpawn, facing);
    return { actor, ai: new ChalkWardenAI(createRng(this.seed)), data: options.enemyData, spawn: arena.enemySpawn };
  }

  private createGuards(): Unit[] {
    const data = this.options.guardData;
    if (!data) return [];
    return this.arena.enemies
      .filter((spawn) => spawn.kind === data.id)
      .map((spawn, index) => ({
        actor: new ChalkWarden(data, spawn.world, guardFacing(spawn.world, this.arena)),
        ai: new ChalkWardenAI(createRng(this.seed * 31 + index + 1)),
        data,
        spawn: spawn.world,
      }));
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

  /** Brasero del Umbral: restaura y repone a los guardias; un jefe vencido no vuelve (GDD §10). */
  private rest(): void {
    this.player.restore();
    const boss = this.units[0]!;
    if (!this.warden.isDead) boss.actor = new ChalkWarden(boss.data, boss.spawn, this.warden.facing);
    // Descansar borra lo que la IA había aprendido de ti.
    boss.ai.reset();
    this.units = [boss, ...this.createGuards()];
    this.actors = this.units.map((unit) => unit.actor);
    this.state.rested = true;
    this.recorder = new MetricsRecorder(this.player.stamina.totalSpent);
    this.emit({ type: 'rest', at: this.player.pos });
  }

  private interact(): void {
    if (this.nearChest) {
      this.state.chestOpened = true;
      this.player.addVial();
      this.emit({ type: 'chest', at: this.arena.chest! });
    } else if (this.nearBrazier) this.rest();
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

    const alive = this.actors.filter((enemy) => !enemy.isDead);
    if (!player.isDead) {
      this.actors.forEach((enemy, index) => {
        if (enemy.isDead) return;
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

/** Un guardia mira hacia la entrada (por donde se llega). */
function guardFacing(spawn: Vec2, arena: ArenaModel): Vec2 {
  return normalize(sub(arena.playerSpawn, spawn));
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
