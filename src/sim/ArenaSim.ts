/**
 * Simulación completa del Combat Lab, sin Phaser: la escena solo le da entrada y la dibuja.
 * Determinista para una semilla y una secuencia de entradas dadas.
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
import { resolveCircle, separateCircles } from '../world/CollisionLayer';
import type { ArenaModel } from '../world/TilemapLoader';
import { MetricsRecorder, type CombatMetrics } from './CombatMetrics';
import type { SimEvent } from './events';

export type ArenaStatus = 'fighting' | 'won' | 'lost';

export interface ArenaSimOptions {
  playerData: PlayerData;
  enemyData: EnemyData;
  seed?: number;
}

export class ArenaSim {
  player!: Player;
  warden!: ChalkWarden;
  timeMs = 0;
  hitstopMs = 0;
  /** Accesibilidad (GDD §8): 0 desactiva el hitstop, 1 usa los valores de datos. */
  hitstopScale = 1;
  readonly seed: number;

  private ai!: ChalkWardenAI;
  private recorder = new MetricsRecorder();
  private readonly combat: CombatSystem;
  private events: SimEvent[] = [];
  private readonly emit = (event: SimEvent): void => {
    this.events.push(event);
  };

  constructor(
    readonly arena: ArenaModel,
    private readonly options: ArenaSimOptions,
  ) {
    this.seed = options.seed ?? 1;
    this.combat = new CombatSystem(arena.obstacles);
    this.restart();
  }

  get status(): ArenaStatus {
    if (this.player.isDead) return 'lost';
    return this.warden.isDead ? 'won' : 'fighting';
  }

  /** Métricas del encuentro en curso (se reinician al reintentar o descansar). */
  get metrics(): CombatMetrics {
    return this.recorder.snapshot(this.player);
  }

  /** Lo que la IA ha observado (depuración). */
  get aiSnapshot(): AiSnapshot | null {
    return this.ai.snapshot();
  }

  get nearBrazier(): boolean {
    const brazier = this.arena.brazier;
    return !!brazier && distance(this.player.pos, brazier) <= this.options.playerData.interact.range;
  }

  /** El Custodio ya te persigue (no hay forma de despistarlo en este laboratorio). */
  get isHunted(): boolean {
    return !this.warden.isDead && this.warden.state !== 'Dormant';
  }

  /** No se descansa mientras te acechan: el brasero no puede servir para rellenar en pleno combate. */
  get canInteract(): boolean {
    return this.nearBrazier && !this.isHunted;
  }

  /** Vuelve al estado inicial válido (misma semilla => mismas decisiones de la IA). */
  restart(): void {
    const { arena, options } = this;
    const toEnemy = normalize(sub(arena.enemySpawn, arena.playerSpawn));
    this.player = new Player(options.playerData, arena.playerSpawn, toEnemy);
    this.spawnWarden();
    this.ai = new ChalkWardenAI(createRng(this.seed));
    this.recorder = new MetricsRecorder();
    this.timeMs = 0;
    this.hitstopMs = 0;
    this.events = [];
  }

  step(input: InputFrame, dtMs: number = SIM_STEP_MS): SimEvent[] {
    this.events = [];
    const { player, warden } = this;
    player.prevPos = player.pos;
    warden.prevPos = warden.pos;

    const ctx = this.playerContext();
    player.queue(input.pressed, input.move);
    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      return this.events;
    }
    this.timeMs += dtMs;

    const playerStep = player.update(dtMs, input, ctx);
    const wardenMove = this.ai.update(warden, dtMs, {
      player: observed(player),
      obstacles: this.arena.obstacles,
      bounds: this.arena.bounds,
      emit: this.emit,
    });
    this.moveActors(playerStep.displacement, wardenMove, warden.knockback.step(dtMs));
    player.trackStride(sub(player.pos, player.prevPos), dtMs);

    if (playerStep.tanidoReleased) this.combat.releaseTanido(player, warden, this.emit);
    const hitstop = this.combat.resolve(player, warden, this.playerContext()) * this.hitstopScale;
    this.hitstopMs = Math.max(this.hitstopMs, hitstop);
    this.recorder.record(this.events, player, this.warden, dtMs);
    if (playerStep.restCompleted) this.rest();
    return this.events;
  }

  private playerContext(): PlayerContext {
    return {
      canInteract: this.canInteract,
      emit: this.emit,
    };
  }

  private spawnWarden(): void {
    const { arena, options } = this;
    const toPlayer = normalize(sub(arena.playerSpawn, arena.enemySpawn));
    this.warden = new ChalkWarden(options.enemyData, arena.enemySpawn, toPlayer);
  }

  /** Brasero del Umbral: restaura vida y Vial y repone al enemigo (GDD §10). */
  private rest(): void {
    this.player.restore();
    this.spawnWarden();
    this.ai.reset();
    this.recorder = new MetricsRecorder(this.player.stamina.totalSpent);
    this.emit({ type: 'rest', at: this.player.pos });
  }

  private moveActors(playerMove: Vec2, wardenMove: Vec2, wardenPush: Vec2): void {
    const { player, warden, arena } = this;
    const solve = (pos: Vec2, radius: number): Vec2 => resolveCircle(pos, radius, arena.obstacles, arena.bounds);
    const playerRadius = player.data.radius;
    const wardenRadius = warden.data.radius;

    player.pos = solve(add(player.pos, playerMove), playerRadius);
    warden.pos = solve(add(add(warden.pos, wardenMove), wardenPush), wardenRadius);
    if (player.isDead || warden.isDead) return;

    // El Custodio quieto es inamovible; si ambos se mueven, se reparte el empuje.
    const playerShare = length(wardenMove) > 0 ? 0.5 : 1;
    const [p, w] = separateCircles(player.pos, playerRadius, warden.pos, wardenRadius, playerShare);
    player.pos = solve(p, playerRadius);
    warden.pos = solve(w, wardenRadius);
  }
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
