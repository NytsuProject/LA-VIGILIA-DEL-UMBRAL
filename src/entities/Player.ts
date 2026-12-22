/**
 * Jugador (el Vigía): estados explícitos del GDD §7 + 'Tanido' para el lanzamiento de la
 * habilidad. No hay cancelación universal: un ataque compromete hasta el final de su
 * recuperación salvo la ventana de encadenado documentada en los datos.
 */
import { attackPhase, type AttackPhase } from '../combat/attackPhase';
import type { Hitbox } from '../combat/Hitbox';
import type { Hurtbox } from '../combat/Hurtbox';
import { Health } from '../combat/Health';
import type { HitOutcome } from '../combat/DamageResolver';
import { Stamina } from '../combat/Stamina';
import { Swing } from '../combat/Swing';
import { StateMachine } from '../ai/StateMachine';
import { degToRad, distance, length, normalize, scale, sub, ZERO, type Vec2 } from '../core/math';
import type { PlayerAttackData, PlayerAttackId, PlayerData } from '../data/types';
import { InputBuffer } from '../input/InputBuffer';
import type { ButtonAction, InputFrame } from '../input/InputMap';
import { easeOutQuad, movementVelocity, screenDirectionToWorld } from '../movement/Movement';
import type { EventSink } from '../sim/events';

export type PlayerState =
  | 'Idle'
  | 'Move'
  | 'LightAttack'
  | 'HeavyAttack'
  | 'Dodge'
  | 'Guard'
  | 'ParryWindow'
  | 'Hitstun'
  | 'Stagger'
  | 'Heal'
  | 'Interact'
  | 'Tanido'
  | 'Dead';

export interface PlayerContext {
  /** Posición del enemigo vivo (objetivo fijable) o null. */
  targetPosition: Vec2 | null;
  /** ¿Hay un punto de interacción al alcance? */
  canInteract: boolean;
  emit: EventSink;
}

export interface PlayerStep {
  /** Desplazamiento deseado; las colisiones las resuelve la simulación. */
  displacement: Vec2;
  tanidoReleased: boolean;
  restCompleted: boolean;
}

export interface PlayerStrike {
  hitbox: Hitbox;
  swing: Swing;
  attackId: PlayerAttackId;
  attack: PlayerAttackData;
}

const NO_STEP: PlayerStep = { displacement: ZERO, tanidoReleased: false, restCompleted: false };

export class Player {
  pos: Vec2;
  prevPos: Vec2;
  facing: Vec2;
  readonly health: Health;
  readonly stamina: Stamina;
  readonly fsm = new StateMachine<PlayerState>('Idle');
  echo = 0;
  vialCharges: number;
  lockOn = false;
  /** Dirección de la esquiva en curso (mundo). */
  dodgeDirection: Vec2 = ZERO;
  attack: { id: PlayerAttackId; swing: Swing } | null = null;

  private readonly buffer: InputBuffer;
  private clock = 0;
  private stunMs = 0;
  private blockstunMs = 0;
  private parryRearmMs = 0;
  private parrySucceeded = false;
  private tanidoFired = false;
  private perfectDodgeSwing: number | null = null;
  private punishWindow: { swingId: number; remainingMs: number } | null = null;

  constructor(
    readonly data: PlayerData,
    spawn: Vec2,
    initialFacing: Vec2,
  ) {
    this.pos = spawn;
    this.prevPos = spawn;
    this.facing = normalize(initialFacing);
    this.health = new Health(data.maxHp);
    this.stamina = new Stamina(data.stamina.max, data.stamina.regenPerSec, data.stamina.regenDelayMs);
    this.vialCharges = data.vial.charges;
    this.buffer = new InputBuffer(data.inputBufferMs);
  }

  get state(): PlayerState {
    return this.fsm.state;
  }

  get stateTime(): number {
    return this.fsm.time;
  }

  get isDead(): boolean {
    return this.health.isDead;
  }

  /** i-frames: solo los primeros 120 ms de la esquiva. */
  get invulnerable(): boolean {
    return this.fsm.state === 'Dodge' && this.fsm.time < this.data.dodge.iframesMs;
  }

  get parryActive(): boolean {
    return this.fsm.state === 'ParryWindow' && this.fsm.time < this.data.parry.windowMs;
  }

  get guardActive(): boolean {
    return this.fsm.state === 'Guard';
  }

  get attackPhase(): AttackPhase | null {
    return this.attack ? attackPhase(this.fsm.time, this.data.attacks[this.attack.id]) : null;
  }

  get punishWindowOpen(): boolean {
    return this.punishWindow !== null;
  }

  hurtbox(): Hurtbox {
    return { center: this.pos, radius: this.data.hurtRadius };
  }

  /** Hitbox del ataque en curso; solo existe durante la ventana activa. */
  activeStrike(): PlayerStrike | null {
    if (!this.attack || this.attackPhase !== 'active') return null;
    const attack = this.data.attacks[this.attack.id];
    return {
      hitbox: { origin: this.pos, direction: this.facing, reach: attack.reach, arcRad: degToRad(attack.arcDeg) },
      swing: this.attack.swing,
      attackId: this.attack.id,
      attack,
    };
  }

  /** Registra pulsaciones (también durante hitstop). Solo se conserva la última. */
  queue(pressed: readonly ButtonAction[], ctx: PlayerContext): void {
    if (this.fsm.state === 'Dead') return;
    for (const action of pressed) {
      if (action === 'lockOn') this.toggleLockOn(ctx);
      else this.buffer.push(action, this.clock);
    }
  }

  update(dtMs: number, input: InputFrame, ctx: PlayerContext): PlayerStep {
    // Muerto no decide nada, pero el reloj del estado sigue (animación de muerte).
    this.fsm.tick(dtMs);
    if (this.fsm.state === 'Dead') return NO_STEP;
    this.clock += dtMs;
    this.stamina.update(dtMs);
    this.blockstunMs = Math.max(0, this.blockstunMs - dtMs);
    this.parryRearmMs = Math.max(0, this.parryRearmMs - dtMs);
    if (this.punishWindow) {
      this.punishWindow.remainingMs -= dtMs;
      if (this.punishWindow.remainingMs < 0) this.punishWindow = null;
    }

    let tanidoReleased = false;
    let restCompleted = false;

    // 1. Transiciones por tiempo.
    switch (this.fsm.state) {
      case 'LightAttack':
      case 'HeavyAttack':
        if (this.attackPhase === 'done') this.enterNeutral();
        break;
      case 'Dodge':
        if (this.fsm.time >= this.data.dodge.durationMs + this.data.dodge.recoveryMs) this.endDodge();
        break;
      case 'ParryWindow':
        if (this.fsm.time >= this.data.parry.windowMs) {
          if (!this.parrySucceeded) this.parryRearmMs = this.data.parry.rearmMs;
          this.fsm.go(input.guardHeld ? 'Guard' : 'Idle');
        }
        break;
      case 'Guard':
        if (!input.guardHeld && this.blockstunMs <= 0) this.enterNeutral();
        break;
      case 'Hitstun':
      case 'Stagger':
        if (this.fsm.time >= this.stunMs) this.enterNeutral();
        break;
      case 'Heal':
        if (this.fsm.time >= this.data.vial.drinkMs) {
          this.vialCharges -= 1;
          const amount = this.health.heal(this.data.vial.heal);
          ctx.emit({ type: 'heal', amount, at: this.pos });
          this.enterNeutral();
        }
        break;
      case 'Interact':
        if (this.fsm.time >= this.data.interact.durationMs) {
          restCompleted = true;
          this.enterNeutral();
        }
        break;
      case 'Tanido':
        if (!this.tanidoFired && this.fsm.time >= this.data.tanido.startupMs) {
          this.tanidoFired = true;
          tanidoReleased = true;
        }
        if (this.fsm.time >= this.data.tanido.startupMs + this.data.tanido.recoveryMs) this.enterNeutral();
        break;
      default:
        break;
    }

    // 2. Acción en buffer.
    const buffered = this.buffer.peek(this.clock);
    if (buffered && this.tryAction(buffered, input, ctx)) this.buffer.clear();

    // 3. Estados neutrales según la entrada mantenida.
    const moving = length(input.move) > 0;
    if (this.fsm.is('Idle', 'Move')) {
      if (input.guardHeld) this.fsm.go('Guard');
      else if (moving && this.fsm.state === 'Idle') this.fsm.go('Move');
      else if (!moving && this.fsm.state === 'Move') this.fsm.go('Idle');
    }

    this.updateLockOn(ctx);
    const displacement = this.updateMovement(dtMs, input);
    this.updateFacing(input, ctx);

    return { displacement, tanidoReleased, restCompleted };
  }

  /** Aplica el resultado de un golpe enemigo ya resuelto. */
  receiveHit(outcome: HitOutcome, swingId: number, hitstunMs: number, ctx: PlayerContext): void {
    if (this.fsm.state === 'Dead') return;
    switch (outcome.kind) {
      case 'dodged':
        if (this.perfectDodgeSwing !== swingId) {
          this.perfectDodgeSwing = swingId;
          ctx.emit({ type: 'perfectDodge', at: this.pos });
        }
        return;
      case 'parried':
        this.stamina.drain(outcome.staminaCost);
        this.gainEcho(this.data.echo.perParry);
        this.parrySucceeded = true;
        // La ventana se cierra ya: 'Guard' es libre, así puede castigar al instante.
        this.fsm.go('Guard');
        ctx.emit({ type: 'parry', at: this.pos });
        return;
      case 'blocked':
        this.stamina.drain(outcome.staminaCost);
        this.health.damage(outcome.damage);
        this.blockstunMs = this.data.guard.blockstunMs;
        if (this.fsm.state !== 'Guard') this.fsm.go('Guard');
        ctx.emit({ type: 'block', at: this.pos });
        ctx.emit({ type: 'damage', target: 'player', amount: outcome.damage, at: this.pos, heavy: false });
        break;
      case 'guardBroken':
        this.stamina.drain(outcome.staminaCost);
        this.health.damage(outcome.damage);
        this.stun('Stagger', this.data.guardBreak.staggerMs);
        ctx.emit({ type: 'guardBreak', at: this.pos });
        ctx.emit({ type: 'damage', target: 'player', amount: outcome.damage, at: this.pos, heavy: true });
        break;
      case 'hit':
        this.health.damage(outcome.damage);
        this.stun('Hitstun', hitstunMs);
        ctx.emit({ type: 'damage', target: 'player', amount: outcome.damage, at: this.pos, heavy: true });
        break;
    }
    if (this.health.isDead) this.die(ctx);
  }

  gainEcho(amount: number): void {
    this.echo = Math.min(this.data.echo.max, this.echo + amount);
  }

  /** +Eco por castigo tras esquiva perfecta: una sola vez por ataque enemigo. */
  consumePunish(swingId: number): boolean {
    if (this.punishWindow?.swingId !== swingId) return false;
    this.punishWindow = null;
    return true;
  }

  restore(): void {
    this.health.reset();
    this.stamina.reset();
    this.vialCharges = this.data.vial.charges;
  }

  private die(ctx: PlayerContext): void {
    this.attack = null;
    this.buffer.clear();
    this.lockOn = false;
    this.fsm.go('Dead');
    ctx.emit({ type: 'death', actor: 'player', at: this.pos });
  }

  private stun(state: 'Hitstun' | 'Stagger', ms: number): void {
    this.attack = null;
    this.buffer.clear();
    this.punishWindow = null;
    this.perfectDodgeSwing = null;
    this.stunMs = ms;
    this.fsm.go(state);
  }

  private enterNeutral(): void {
    this.attack = null;
    this.fsm.go('Idle');
  }

  private endDodge(): void {
    if (this.perfectDodgeSwing !== null) {
      this.punishWindow = { swingId: this.perfectDodgeSwing, remainingMs: this.data.echo.punishWindowMs };
      this.perfectDodgeSwing = null;
    }
    this.enterNeutral();
  }

  /** Devuelve true si la acción se consumió (ejecutada o rechazada por recursos). */
  private tryAction(action: ButtonAction, input: InputFrame, ctx: PlayerContext): boolean {
    const neutral = this.fsm.is('Idle', 'Move');
    const free = neutral || (this.fsm.is('Guard') && this.blockstunMs <= 0);
    switch (action) {
      case 'light':
      case 'heavy': {
        const next = this.nextAttack(action, free);
        if (!next) return false;
        if (!this.stamina.trySpend(this.data.attacks[next].staminaCost)) {
          ctx.emit({ type: 'denied', reason: 'stamina' });
          return true;
        }
        this.startAttack(next, input, ctx);
        return true;
      }
      case 'dodge':
        if (!free) return false;
        if (!this.stamina.trySpend(this.data.dodge.staminaCost)) {
          ctx.emit({ type: 'denied', reason: 'stamina' });
          return true;
        }
        this.startDodge(input, ctx);
        return true;
      case 'guard':
        if (!free) return false;
        if (this.parryRearmMs <= 0) {
          this.parrySucceeded = false;
          this.fsm.go('ParryWindow');
        } else {
          this.fsm.go('Guard');
        }
        return true;
      case 'tanido':
        if (!free) return false;
        if (this.echo < this.data.tanido.cost) {
          ctx.emit({ type: 'denied', reason: 'echo' });
          return true;
        }
        this.echo -= this.data.tanido.cost;
        this.tanidoFired = false;
        this.fsm.go('Tanido');
        return true;
      case 'vial':
        if (!neutral) return false;
        if (this.vialCharges <= 0) ctx.emit({ type: 'denied', reason: 'vial' });
        else if (this.health.current >= this.health.max) ctx.emit({ type: 'denied', reason: 'fullHealth' });
        else this.fsm.go('Heal');
        return true;
      case 'interact':
        if (!neutral) return false;
        if (ctx.canInteract) this.fsm.go('Interact');
        return true;
      case 'lockOn':
        return true;
    }
  }

  private nextAttack(kind: 'light' | 'heavy', free: boolean): PlayerAttackId | null {
    if (free) return kind === 'light' ? 'light1' : 'heavy';
    if (!this.attack || !this.fsm.is('LightAttack', 'HeavyAttack')) return null;
    const current = this.data.attacks[this.attack.id];
    if (!current.chain) return null;
    if (this.fsm.time < current.startupMs + current.activeMs + current.chain.fromRecoveryMs) return null;
    return current.chain[kind];
  }

  private startAttack(id: PlayerAttackId, input: InputFrame, ctx: PlayerContext): void {
    if (this.lockOn && ctx.targetPosition) this.faceTowards(ctx.targetPosition);
    else if (length(input.move) > 0) this.facing = screenDirectionToWorld(input.move);
    const data = this.data.attacks[id];
    this.attack = { id, swing: new Swing() };
    this.fsm.go(data.kind === 'light' ? 'LightAttack' : 'HeavyAttack');
    ctx.emit({ type: 'playerAttack', attack: id, kind: data.kind, at: this.pos, facing: this.facing });
  }

  private startDodge(input: InputFrame, ctx: PlayerContext): void {
    const directed = length(input.move) > 0;
    const neutralSign = this.data.dodge.neutralDirection === 'back' ? -1 : 1;
    this.dodgeDirection = directed ? screenDirectionToWorld(input.move) : scale(this.facing, neutralSign);
    if (this.lockOn && ctx.targetPosition) this.faceTowards(ctx.targetPosition);
    else if (directed) this.facing = this.dodgeDirection;
    this.attack = null;
    this.perfectDodgeSwing = null;
    this.fsm.go('Dodge');
    ctx.emit({ type: 'dodge', at: this.pos });
  }

  private updateMovement(dtMs: number, input: InputFrame): Vec2 {
    const { dodge, guard, moveSpeed, speedSpace } = this.data;
    switch (this.fsm.state) {
      case 'Move':
        return scale(movementVelocity(input.move, moveSpeed, speedSpace), dtMs / 1000);
      case 'Guard':
        return scale(movementVelocity(input.move, moveSpeed * guard.moveSpeedMultiplier, speedSpace), dtMs / 1000);
      case 'Dodge': {
        const t = this.fsm.time;
        if (t > dodge.durationMs) return ZERO;
        const from = easeOutQuad(Math.max(0, t - dtMs) / dodge.durationMs);
        const to = easeOutQuad(t / dodge.durationMs);
        return scale(this.dodgeDirection, dodge.distance * (to - from));
      }
      case 'LightAttack':
      case 'HeavyAttack': {
        // Desplazamiento opcional durante la ventana activa (0 en el balance inicial).
        const data = this.attack ? this.data.attacks[this.attack.id] : null;
        if (!data || data.lungeDistance === 0 || this.attackPhase !== 'active') return ZERO;
        return scale(this.facing, (data.lungeDistance * dtMs) / data.activeMs);
      }
      default:
        return ZERO;
    }
  }

  private updateFacing(input: InputFrame, ctx: PlayerContext): void {
    if (this.lockOn && ctx.targetPosition && this.fsm.is('Idle', 'Move', 'Guard', 'ParryWindow', 'Dodge')) {
      this.faceTowards(ctx.targetPosition);
      return;
    }
    if (!this.lockOn && length(input.move) > 0 && this.fsm.is('Move', 'Guard')) {
      this.facing = screenDirectionToWorld(input.move);
    }
  }

  private faceTowards(target: Vec2): void {
    const direction = sub(target, this.pos);
    if (length(direction) > 1e-6) this.facing = normalize(direction);
  }

  private toggleLockOn(ctx: PlayerContext): void {
    if (this.lockOn) this.lockOn = false;
    else if (ctx.targetPosition && distance(this.pos, ctx.targetPosition) <= this.data.lockOn.acquireRange) {
      this.lockOn = true;
    } else return;
    ctx.emit({ type: 'lockOn', active: this.lockOn });
  }

  private updateLockOn(ctx: PlayerContext): void {
    if (!this.lockOn) return;
    if (!ctx.targetPosition || distance(this.pos, ctx.targetPosition) > this.data.lockOn.breakRange) {
      this.lockOn = false;
      ctx.emit({ type: 'lockOn', active: false });
    }
  }
}
