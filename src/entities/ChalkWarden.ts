/**
 * Custodio de Cal: estado físico, ataque en curso y reacciones al daño. Las decisiones (cuándo
 * acercarse, qué patrón usar, etc.) viven en ai/ChalkWardenAI.
 */
import { enemyArea, type Hitbox } from '../combat/Hitbox';
import type { Hurtbox } from '../combat/Hurtbox';
import { Knockback } from '../combat/Knockback';
import { Health } from '../combat/Health';
import { Poise } from '../combat/Poise';
import { Swing } from '../combat/Swing';
import { StateMachine } from '../ai/StateMachine';
import { add, degToRad, distance, length, normalize, rotateTowards, scale, sub, type Vec2 } from '../core/math';
import type { EnemyAttackData, EnemyAttackId, EnemyData, EnemyPattern, EnemyPhase } from '../data/types';
import type { EventSink } from '../sim/events';
import { clearDistance, type Bounds, type Obstacle } from '../world/CollisionLayer';
import type { Ambush } from '../world/TilemapLoader';

export type WardenState =
  | 'Dormant'
  | 'Alert'
  | 'Approach'
  | 'Align'
  | 'Telegraph'
  | 'Attack'
  | 'Recovery'
  | 'Reposition'
  | 'Hitstun'
  | 'Stagger'
  | 'Transition'
  /** Solo guardias: vuelve a su puesto tras perder al jugador. */
  | 'Return'
  | 'Dead';

export interface Push {
  direction: Vec2;
  distance: number;
  durationMs: number;
}

/** Ataque en curso, desde su aviso hasta que acaba su recuperación. */
export interface WardenAttack {
  id: EnemyAttackId;
  swing: Swing;
  /** Área de daño, fijada al empezar el aviso. */
  area: Hitbox;
  /** Desde dónde sale el golpe (oclusión por obstáculos). */
  source: Vec2;
  /** Duración del aviso de este golpe (puede sustituir la del ataque). */
  windupMs: number;
  /** El patrón tiene más pasos: el aviso lo indica sin decir cuáles. */
  chains: boolean;
  /** El aviso se cortó sin golpe (amago). */
  feinted: boolean;
  /** Avance del paso ofensivo, recortado si hay algo delante. */
  stepDistance: number;
}

export interface ComboRun {
  pattern: EnemyPattern;
  /** Índice del paso en curso. */
  step: number;
}

export interface WardenStrike {
  hitbox: Hitbox;
  source: Vec2;
  swing: Swing;
  attackId: EnemyAttackId;
  attack: EnemyAttackData;
}

/** Un emboscado tarda algo más en levantarse: el jugador tiene tiempo de verlo venir. */
const AMBUSH_ALERT_MS = 900;

export class ChalkWarden {
  private static nextUid = 1;
  /** Identificador estable de esta instancia (los eventos y las vistas lo usan). */
  readonly uid = ChalkWarden.nextUid++;
  /** Puesto al que vuelve un guardia (en una ronda, donde la dejó al verte). */
  home: Vec2;
  /** Recorrido de ronda; vacío si vigila un puesto. */
  patrol: readonly Vec2[] = [];
  /** Emboscado: agazapado o tendido, ciego hasta que se pasa cerca (o se le golpea). */
  lurking: Ambush | null = null;
  pos: Vec2;
  prevPos: Vec2;
  facing: Vec2;
  readonly health: Health;
  readonly poise: Poise;
  readonly knockback = new Knockback();
  readonly fsm = new StateMachine<WardenState>('Dormant');
  attack: WardenAttack | null = null;
  /** Patrón en curso; cualquier interrupción lo descarta. */
  combo: ComboRun | null = null;
  /** La recuperación en curso es una pausa entre golpes: no se le puede hacer retroceder. */
  linking = false;
  /** Suelo recorrido (px): la animación de marcha avanza con él, así no patina. */
  stride = 0;
  /** Persigue a un jugador que huye (anda más deprisa). */
  pursuing = false;
  /** Índice en `data.phases`. */
  phase = 0;
  /** Enfriamiento por patrón (ms). */
  readonly cooldowns: Record<string, number> = {};
  /** Guardias consecutivas del jugador frente a sus golpes (favorece la presión anti-guardia). */
  consecutiveBlocks = 0;
  /** Duración de la recuperación en curso (se alarga si le hacen parry). */
  recoveryMs = 0;
  stunMs = 0;
  transitionMs = 0;
  private flinchImmunityMs = 0;

  constructor(
    readonly data: EnemyData,
    spawn: Vec2,
    initialFacing: Vec2,
  ) {
    this.home = spawn;
    this.pos = spawn;
    this.prevPos = spawn;
    this.facing = normalize(initialFacing);
    this.health = new Health(data.maxHp);
    this.poise = new Poise(data.poise);
  }

  get state(): WardenState {
    return this.fsm.state;
  }

  get stateTime(): number {
    return this.fsm.time;
  }

  get isDead(): boolean {
    return this.health.isDead;
  }

  /** Cuánto dura la alerta antes de ir a por ti (levantarse de una emboscada es más lento). */
  get alertMs(): number {
    return this.lurking ? Math.max(this.data.alertMs, AMBUSH_ALERT_MS) : this.data.alertMs;
  }

  get isBoss(): boolean {
    return this.data.rank === 'boss';
  }

  /** Te ha visto y va a por ti (un guardia que vuelve a su puesto ya no cuenta). */
  get isHunting(): boolean {
    return !this.isDead && !this.fsm.is('Dormant', 'Return');
  }

  /** Guardia que se rinde: olvida el ataque en curso y regresa. */
  beginReturn(): void {
    this.endAttack();
    this.knockback.clear();
    this.fsm.go('Return');
  }

  /** De vuelta en su puesto: se recupera del todo y queda a la espera. */
  settle(facing: Vec2): void {
    this.health.reset();
    this.poise.reset();
    this.facing = facing;
    this.fsm.go('Dormant');
  }

  get phaseData(): EnemyPhase {
    return this.data.phases[this.phase]!;
  }

  /** Fase comprometida: la orientación queda bloqueada y los golpes no lo interrumpen. */
  get isCommitted(): boolean {
    return this.fsm.is('Telegraph', 'Attack');
  }

  /** Durante la transición de fase no recibe daño (dura poco y no ataca). */
  get invulnerable(): boolean {
    return this.fsm.is('Transition');
  }

  get currentAttack(): EnemyAttackData | null {
    return this.attack ? this.data.attacks[this.attack.id] : null;
  }

  hurtbox(): Hurtbox {
    return { center: this.pos, radius: this.data.hurtRadius };
  }

  activeStrike(): WardenStrike | null {
    const attack = this.currentAttack;
    if (!this.attack || !attack || this.fsm.state !== 'Attack' || this.fsm.time >= attack.activeMs) return null;
    const { area, source, swing, id } = this.attack;
    return { hitbox: area, source, swing, attackId: id, attack };
  }

  tick(dtMs: number): void {
    this.fsm.tick(dtMs);
    this.poise.update(dtMs);
    this.flinchImmunityMs = Math.max(0, this.flinchImmunityMs - dtMs);
    for (const id of Object.keys(this.cooldowns)) {
      this.cooldowns[id] = Math.max(0, this.cooldowns[id]! - dtMs);
    }
  }

  turnTowards(target: Vec2, dtMs: number): void {
    const direction = sub(target, this.pos);
    if (length(direction) < 1e-6) return;
    this.facing = rotateTowards(this.facing, direction, degToRad(this.data.turnRateDegPerSec) * (dtMs / 1000));
  }

  /**
   * Empieza el aviso de un golpe con la orientación actual. El área queda fijada aquí; `target`
   * solo lo usan los ataques de suelo. Con `world`, las franjas y los avances se acortan ante
   * muros y columnas, así lo dibujado es lo que golpea.
   */
  beginTelegraph(
    id: EnemyAttackId,
    options: { windupMs?: number; chains?: boolean; target?: Vec2; world?: { obstacles: readonly Obstacle[]; bounds: Bounds } } = {},
  ): void {
    const attack = this.data.attacks[id];
    const target = options.target ?? add(this.pos, scale(this.facing, 150));
    let lineLength: number | undefined;
    let stepDistance = attack.step?.distance ?? 0;
    // El paso ofensivo acaba justo delante del punto apuntado, sin atravesarlo.
    if (options.target && attack.step) {
      stepDistance = Math.min(stepDistance, Math.max(0, distance(this.pos, options.target) - this.data.radius * 2));
    }
    if (options.world && attack.shape.kind === 'line') {
      const { obstacles, bounds } = options.world;
      lineLength = clearDistance(this.pos, this.facing, attack.shape.length, 0, obstacles, bounds);
      if (attack.step) {
        stepDistance = clearDistance(this.pos, this.facing, stepDistance, this.data.radius * 0.8, obstacles, bounds);
      }
    }
    this.knockback.clear();
    this.linking = false;
    this.attack = {
      id,
      swing: new Swing(),
      ...enemyArea(attack.shape, this.pos, this.facing, target, lineLength),
      stepDistance,
      windupMs: options.windupMs ?? attack.telegraphMs,
      chains: options.chains ?? false,
      feinted: false,
    };
    this.fsm.go('Telegraph');
  }

  /** `linking`: pausa entre golpes de un patrón, no una ventana de castigo completa. */
  beginRecovery(ms: number, linking = false): void {
    this.recoveryMs = ms;
    this.linking = linking;
    this.fsm.go('Recovery');
  }

  beginTransition(ms: number): void {
    this.endAttack();
    this.knockback.clear();
    this.poise.reset();
    this.transitionMs = ms;
    this.fsm.go('Transition');
  }

  /** Olvida el ataque y el patrón en curso. */
  endAttack(): void {
    this.attack = null;
    this.combo = null;
    this.linking = false;
  }

  /** Golpe del jugador. Devuelve true si rompió el Temple. */
  takeHit(damage: number, temple: number, emit: EventSink, push?: Push): boolean {
    if (this.isDead || this.invulnerable) return false;
    this.health.damage(damage);
    if (this.health.isDead) {
      this.die(emit);
      return false;
    }
    const broke = this.applyPressure(temple, emit);
    // Comprometido en un ataque no retrocede: su alcance y geometría no cambian.
    if (push && !this.isCommitted) this.knockback.apply(push.direction, push.distance, push.durationMs);
    if (broke) return true;
    const flinchable = !this.isCommitted && !this.linking && this.fsm.state !== 'Stagger' && this.flinchImmunityMs <= 0;
    if (flinchable) {
      this.flinchImmunityMs = this.data.flinchImmunityMs;
      this.stun('Hitstun', this.data.hitstunMs);
    }
    return false;
  }

  /** Parry del jugador: corta el ataque y el patrón, abre una recuperación larga y suma Temple. */
  parried(emit: EventSink, push?: Push): void {
    if (this.isDead) return;
    this.consecutiveBlocks = 0;
    this.combo = null;
    if (this.attack) this.attack.chains = false;
    this.beginRecovery(this.data.parriedRecoveryMs);
    if (push) this.knockback.apply(push.direction, push.distance, push.durationMs);
    this.applyPressure(this.data.poise.parryGain, emit);
  }

  /** Tañido sobre un enemigo estándar: interrumpe cualquier acción. */
  interrupt(ms: number): void {
    if (this.isDead || this.invulnerable || this.fsm.state === 'Stagger') return;
    this.stun('Hitstun', ms);
  }

  /** Temple sin daño (Tañido contra un élite). */
  pressure(amount: number, emit: EventSink): void {
    if (this.isDead || this.invulnerable || this.fsm.state === 'Stagger') return;
    this.applyPressure(amount, emit);
  }

  private applyPressure(amount: number, emit: EventSink): boolean {
    if (!this.poise.add(amount)) return false;
    this.stun('Stagger', this.data.poise.staggerMs);
    emit({ type: 'poiseBreak', at: this.pos, enemy: this.uid, boss: this.isBoss });
    return true;
  }

  private stun(state: 'Hitstun' | 'Stagger', ms: number): void {
    this.endAttack();
    this.stunMs = ms;
    this.fsm.go(state);
  }

  private die(emit: EventSink): void {
    this.endAttack();
    this.fsm.go('Dead');
    emit({ type: 'death', actor: 'warden', at: this.pos, enemy: this.uid, boss: this.isBoss });
  }
}
