/**
 * Custodio de Cal: estado físico y reacciones al daño. Las decisiones (cuándo acercarse,
 * atacar, etc.) viven en ai/ChalkWardenAI.
 */
import type { Hitbox } from '../combat/Hitbox';
import type { Hurtbox } from '../combat/Hurtbox';
import { Knockback } from '../combat/Knockback';
import { Health } from '../combat/Health';
import { Poise } from '../combat/Poise';
import { Swing } from '../combat/Swing';
import { StateMachine } from '../ai/StateMachine';
import { degToRad, length, normalize, rotateTowards, sub, type Vec2 } from '../core/math';
import type { EnemyAttackData, EnemyAttackId, EnemyData } from '../data/types';
import type { EventSink } from '../sim/events';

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
  | 'Dead';

export interface Push {
  direction: Vec2;
  distance: number;
  durationMs: number;
}

export interface WardenStrike {
  hitbox: Hitbox;
  swing: Swing;
  attackId: EnemyAttackId;
  attack: EnemyAttackData;
}

export class ChalkWarden {
  pos: Vec2;
  prevPos: Vec2;
  facing: Vec2;
  readonly health: Health;
  readonly poise: Poise;
  readonly knockback = new Knockback();
  readonly fsm = new StateMachine<WardenState>('Dormant');
  attack: { id: EnemyAttackId; swing: Swing } | null = null;
  readonly cooldowns: Record<EnemyAttackId, number> = { slash: 0, thrust: 0 };
  /** Guardias consecutivas del jugador frente a sus golpes (dispara la estocada de presión). */
  consecutiveBlocks = 0;
  /** Duración de la recuperación en curso (se alarga si le hacen parry). */
  recoveryMs = 0;
  stunMs = 0;
  private flinchImmunityMs = 0;

  constructor(
    readonly data: EnemyData,
    spawn: Vec2,
    initialFacing: Vec2,
  ) {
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

  /** Fase comprometida: la orientación queda bloqueada y los golpes no lo interrumpen. */
  get isCommitted(): boolean {
    return this.fsm.is('Telegraph', 'Attack');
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
    return {
      hitbox: { origin: this.pos, direction: this.facing, reach: attack.reach, arcRad: degToRad(attack.arcDeg) },
      swing: this.attack.swing,
      attackId: this.attack.id,
      attack,
    };
  }

  tick(dtMs: number): void {
    this.fsm.tick(dtMs);
    this.poise.update(dtMs);
    this.flinchImmunityMs = Math.max(0, this.flinchImmunityMs - dtMs);
    for (const id of Object.keys(this.cooldowns) as EnemyAttackId[]) {
      this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dtMs);
    }
  }

  turnTowards(target: Vec2, dtMs: number): void {
    const direction = sub(target, this.pos);
    if (length(direction) < 1e-6) return;
    this.facing = rotateTowards(this.facing, direction, degToRad(this.data.turnRateDegPerSec) * (dtMs / 1000));
  }

  beginTelegraph(id: EnemyAttackId): void {
    this.attack = { id, swing: new Swing() };
    this.cooldowns[id] = this.data.attacks[id].cooldownMs;
    this.fsm.go('Telegraph');
  }

  beginRecovery(ms: number): void {
    this.recoveryMs = ms;
    this.fsm.go('Recovery');
  }

  /** Golpe del jugador. Devuelve true si rompió el Temple. */
  takeHit(damage: number, temple: number, emit: EventSink, push?: Push): boolean {
    if (this.isDead) return false;
    this.health.damage(damage);
    if (this.health.isDead) {
      this.die(emit);
      return false;
    }
    const broke = this.applyPressure(temple, emit);
    // Comprometido en un ataque no retrocede: su alcance y geometría no cambian.
    if (push && !this.isCommitted) this.knockback.apply(push.direction, push.distance, push.durationMs);
    if (broke) return true;
    const flinchable = !this.isCommitted && this.fsm.state !== 'Stagger' && this.flinchImmunityMs <= 0;
    if (flinchable) {
      this.flinchImmunityMs = this.data.flinchImmunityMs;
      this.stun('Hitstun', this.data.hitstunMs);
    }
    return false;
  }

  /** Parry del jugador: corta el ataque, abre una recuperación larga y suma Temple. */
  parried(emit: EventSink, push?: Push): void {
    if (this.isDead) return;
    this.consecutiveBlocks = 0;
    this.beginRecovery(this.data.parriedRecoveryMs);
    if (push) this.knockback.apply(push.direction, push.distance, push.durationMs);
    this.applyPressure(this.data.poise.parryGain, emit);
  }

  /** Tañido sobre un enemigo estándar: interrumpe cualquier acción. */
  interrupt(ms: number): void {
    if (this.isDead || this.fsm.state === 'Stagger') return;
    this.stun('Hitstun', ms);
  }

  private applyPressure(amount: number, emit: EventSink): boolean {
    if (!this.poise.add(amount)) return false;
    this.stun('Stagger', this.data.poise.staggerMs);
    emit({ type: 'poiseBreak', at: this.pos });
    return true;
  }

  private stun(state: 'Hitstun' | 'Stagger', ms: number): void {
    this.attack = null;
    this.stunMs = ms;
    this.fsm.go(state);
  }

  private die(emit: EventSink): void {
    this.attack = null;
    this.fsm.go('Dead');
    emit({ type: 'death', actor: 'warden', at: this.pos });
  }
}
