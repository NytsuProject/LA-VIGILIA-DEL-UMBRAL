/**
 * Jugador (el Vigía): estados explícitos del GDD §7 + 'Sprint' y 'Tanido'.
 *
 * Mira al cursor y WASD mueve con independencia; corriendo mira hacia donde corre. Los
 * ataques fijan la dirección al empezar y el rodamiento va en la del movimiento
 * (docs/P2.1_APUNTADO_Y_HUD.md).
 *
 * No hay cancelación universal. Un ataque compromete startup y ventana activa; en la
 * recuperación solo se puede cortar en las ventanas de `attacks.*.chain` y `attacks.*.cancel`.
 * La esquiva solo admite ataque o guardia cuando termina el rodamiento (nunca otra esquiva).
 * Reglas completas en docs/P2_MOVIMIENTO_Y_COMBATE.md.
 */
import { attackPhase, type AttackPhase } from '../combat/attackPhase';
import type { HitOutcome } from '../combat/DamageResolver';
import { Health } from '../combat/Health';
import type { Hitbox } from '../combat/Hitbox';
import type { Hurtbox } from '../combat/Hurtbox';
import { Knockback } from '../combat/Knockback';
import { Stamina } from '../combat/Stamina';
import { Swing } from '../combat/Swing';
import { StateMachine } from '../ai/StateMachine';
import { add, degToRad, length, normalize, scale, sub, ZERO, type Vec2 } from '../core/math';
import type { CancelWindows, PlayerAttackData, PlayerAttackId, PlayerData } from '../data/types';
import { InputBuffer, type BufferedAction } from '../input/InputBuffer';
import type { ButtonAction, InputFrame } from '../input/InputMap';
import {
  approach,
  easeOutQuad,
  locomotionRate,
  movementVelocity,
  rollProgress,
  screenDirectionToWorld,
  type LocomotionRates,
} from '../movement/Movement';
import type { EventSink } from '../sim/events';
import { worldToScreen } from '../world/IsometricCoordinates';

export type PlayerState =
  | 'Idle'
  | 'Move'
  | 'Sprint'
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

/** Origen del golpe recibido, para el retroceso. */
export interface HitSource {
  from: Vec2;
  knockback: number;
}

const NO_STEP: PlayerStep = { displacement: ZERO, tanidoReleased: false, restCompleted: false };

export class Player {
  pos: Vec2;
  prevPos: Vec2;
  facing: Vec2;
  /** Velocidad de locomoción en curso (mundo, px/s). */
  velocity: Vec2 = ZERO;
  readonly health: Health;
  readonly stamina: Stamina;
  readonly knockback = new Knockback();
  readonly fsm = new StateMachine<PlayerState>('Idle');
  echo = 0;
  vialCharges: number;
  /** Cargas de Vial ganadas (reliquia). */
  private vialBonus = 0;
  /** Dirección de apuntado (mundo, unitaria) según el cursor. null mientras no haya cursor. */
  aim: Vec2 | null = null;
  /** Distancia caminada o corrida desde que empezó la locomoción (sincroniza los pies). */
  stride = 0;
  /** Aliento agotado corriendo: hay que soltar Shift antes de volver a correr. */
  sprintLocked = false;
  /** Dirección de la esquiva en curso (mundo). */
  dodgeDirection: Vec2 = ZERO;
  attack: { id: PlayerAttackId; swing: Swing; struck: boolean } | null = null;

  private readonly buffer: InputBuffer;
  private clock = 0;
  private stunMs = 0;
  private blockstunMs = 0;
  private parryRearmMs = 0;
  private parrySucceeded = false;
  private tanidoFired = false;
  private wantedSprint = false;
  /** Rapidez real sobre el suelo en el último paso (tras colisiones y empujes), px/s. */
  private groundSpeed = 0;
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

  /** i-frames: ventana central de la esquiva, independiente de la animación. */
  get invulnerable(): boolean {
    const { iframesStartMs, iframesEndMs } = this.data.dodge;
    return this.fsm.state === 'Dodge' && this.fsm.time >= iframesStartMs && this.fsm.time < iframesEndMs;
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

  /** Guardia recibiendo un golpe (retroceso del bloqueo). */
  get blockReacting(): boolean {
    return this.fsm.state === 'Guard' && this.blockstunMs > 0;
  }

  /** ¿Da pasos de verdad? Se impulsa y avanza: contra un muro o solo empujado, no. */
  get locomoting(): boolean {
    const intended = length(this.velocity);
    return intended > 1 && this.groundSpeed > intended * 0.25;
  }

  get punishWindowOpen(): boolean {
    return this.punishWindow !== null;
  }

  /** Acción pendiente en el buffer (depuración). */
  get bufferedAction(): ButtonAction | null {
    return this.buffer.current?.action ?? null;
  }

  /** ¿La recuperación del ataque en curso ya admite cortarla con esta acción? */
  canCancelAttack(into: keyof CancelWindows): boolean {
    if (!this.attack || !this.fsm.is('LightAttack', 'HeavyAttack')) return false;
    const data = this.data.attacks[this.attack.id];
    return this.fsm.time >= data.startupMs + data.activeMs + data.cancel[into];
  }

  /** La simulación informa del desplazamiento real (tras colisiones). */
  trackStride(moved: Vec2, dtMs: number): void {
    const step = length(moved);
    this.groundSpeed = (step * 1000) / dtMs;
    // Al soltar WASD el estado ya es Idle, pero los pies siguen hasta que termina la frenada.
    const walking = this.fsm.is('Move', 'Sprint', 'Guard', 'ParryWindow') || (this.fsm.state === 'Idle' && this.locomoting);
    if (!walking) this.stride = 0;
    else this.stride += step;
  }

  hurtbox(): Hurtbox {
    return { center: this.pos, radius: this.data.hurtRadius };
  }

  /** Hitbox del ataque en curso; solo existe durante la ventana activa. */
  activeStrike(): PlayerStrike | null {
    if (!this.attack || this.attackPhase !== 'active') return null;
    const attack = this.data.attacks[this.attack.id];
    return {
      hitbox: { kind: 'sector', origin: this.pos, direction: this.facing, reach: attack.reach, arcRad: degToRad(attack.arcDeg) },
      swing: this.attack.swing,
      attackId: this.attack.id,
      attack,
    };
  }

  /** Registra pulsaciones (también durante hitstop). Solo se conserva la última. */
  queue(pressed: readonly ButtonAction[], move: Vec2 = ZERO): void {
    if (this.fsm.state === 'Dead') return;
    for (const action of pressed) this.buffer.push(action, this.clock, move);
  }

  update(dtMs: number, input: InputFrame, ctx: PlayerContext): PlayerStep {
    // Muerto no decide nada, pero el reloj del estado sigue (animación de muerte).
    this.fsm.tick(dtMs);
    if (this.fsm.state === 'Dead') return NO_STEP;
    this.clock += dtMs;
    this.blockstunMs = Math.max(0, this.blockstunMs - dtMs);
    this.parryRearmMs = Math.max(0, this.parryRearmMs - dtMs);
    if (this.punishWindow) {
      this.punishWindow.remainingMs -= dtMs;
      if (this.punishWindow.remainingMs < 0) this.punishWindow = null;
    }
    if (!input.sprintHeld) this.sprintLocked = false;
    // Antes de las acciones: un golpe (también el del buffer) sale hacia el cursor actual.
    this.updateAim(input.aimWorld ?? null);
    const moving = length(input.move) > 0;

    let tanidoReleased = false;
    let restCompleted = false;

    // 1. Transiciones por tiempo.
    switch (this.fsm.state) {
      case 'LightAttack':
      case 'HeavyAttack':
        if (this.attackPhase === 'done') this.enterNeutral();
        else this.announceStrike(ctx);
        break;
      case 'Dodge':
        if (this.fsm.time >= this.data.dodge.durationMs + this.data.dodge.recoveryMs) {
          this.leaveDodge();
          this.enterNeutral();
        }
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
      case 'Sprint':
        if (!input.sprintHeld || !moving) this.enterNeutral();
        break;
      default:
        break;
    }

    // 2. Acción en buffer.
    const pending = this.buffer.current;
    const buffered = this.buffer.peek(this.clock);
    if (buffered) {
      if (this.tryAction(buffered, input, ctx)) this.buffer.clear();
    } else if (pending && this.fsm.state === 'Sprint' && isOffensive(pending.action)) {
      // Correr bloquea los ataques: se avisa en vez de tragarse la pulsación en silencio.
      ctx.emit({ type: 'denied', reason: 'sprint' });
    }

    // 3. La entrada mantenida corta la cola de la recuperación en sus ventanas.
    if ((moving && this.canCancelAttack('move')) || (input.guardHeld && this.canCancelAttack('guard'))) {
      this.enterNeutral();
    } else if (input.guardHeld && this.fsm.state === 'Dodge' && this.fsm.time >= this.data.dodge.durationMs) {
      this.leaveDodge();
      this.enterNeutral();
    }

    // 4. Estados neutrales según la entrada mantenida.
    const wantsSprint = input.sprintHeld && moving && this.fsm.is('Idle', 'Move', 'Sprint') && !input.guardHeld;
    if (wantsSprint && !this.wantedSprint && !this.sprintLocked && !this.canSprint()) {
      ctx.emit({ type: 'denied', reason: 'stamina' });
    }
    this.wantedSprint = wantsSprint;
    if (this.fsm.is('Idle', 'Move', 'Sprint')) {
      if (input.guardHeld) this.fsm.go('Guard');
      else {
        const next: PlayerState = !moving ? 'Idle' : wantsSprint && this.canSprint() ? 'Sprint' : 'Move';
        if (next !== this.fsm.state) this.fsm.go(next);
      }
    }
    if (this.fsm.state === 'Sprint') this.drainSprint(dtMs, ctx);

    const displacement = add(this.updateMovement(dtMs, input), this.knockback.step(dtMs));
    this.updateFacing(input);
    // Después de gastar: mientras se corre no hay regeneración.
    this.stamina.update(dtMs);

    return { displacement, tanidoReleased, restCompleted };
  }

  /** Aplica el resultado de un golpe enemigo ya resuelto. */
  receiveHit(outcome: HitOutcome, swingId: number, hitstunMs: number, ctx: PlayerContext, source?: HitSource): void {
    if (this.fsm.state === 'Dead') return;
    const push = (scaleBy: number): void => {
      if (source) this.knockback.apply(sub(this.pos, source.from), source.knockback * scaleBy, this.data.feel.knockbackMs);
    };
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
        this.velocity = ZERO;
        push(this.data.guard.knockbackScale);
        if (this.fsm.state !== 'Guard') this.fsm.go('Guard');
        ctx.emit({ type: 'block', at: this.pos });
        ctx.emit({ type: 'damage', target: 'player', amount: outcome.damage, at: this.pos, heavy: false });
        break;
      case 'guardBroken':
        this.stamina.drain(outcome.staminaCost);
        this.health.damage(outcome.damage);
        this.stun('Stagger', this.data.guardBreak.staggerMs);
        push(this.data.guardBreak.knockbackScale);
        ctx.emit({ type: 'guardBreak', at: this.pos });
        ctx.emit({ type: 'damage', target: 'player', amount: outcome.damage, at: this.pos, heavy: true });
        break;
      case 'hit':
        this.health.damage(outcome.damage);
        this.stun('Hitstun', hitstunMs);
        push(1);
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

  /** Cargas tras descansar: las de base más las ganadas. */
  get maxVials(): number {
    return this.data.vial.charges + this.vialBonus;
  }

  /** Una carga de Vial más, ahora y en cada descanso. */
  addVial(): void {
    this.vialBonus += 1;
    this.vialCharges += 1;
  }

  /** Vida máxima ganada con una reliquia. */
  addMaxHealth(amount: number): void {
    this.health.raise(amount);
  }

  /** Aliento máximo ganado con una reliquia. */
  addMaxStamina(amount: number): void {
    this.stamina.raise(amount);
  }

  restore(): void {
    this.health.reset();
    this.stamina.reset();
    this.vialCharges = this.maxVials;
    this.sprintLocked = false;
    this.velocity = ZERO;
    this.knockback.clear();
  }

  private canSprint(): boolean {
    if (this.sprintLocked) return false;
    if (this.fsm.state === 'Sprint') return this.stamina.current > 0;
    return this.stamina.current >= this.data.sprint.minStaminaToStart;
  }

  private drainSprint(dtMs: number, ctx: PlayerContext): void {
    this.stamina.drain((this.data.stamina.costs.sprintPerSec * dtMs) / 1000);
    if (this.stamina.current > 1e-9) return;
    this.sprintLocked = this.data.sprint.requireRepressAfterExhaust;
    this.fsm.go('Move');
    ctx.emit({ type: 'exhausted', at: this.pos });
  }

  private die(ctx: PlayerContext): void {
    this.attack = null;
    this.buffer.clear();
    this.velocity = ZERO;
    this.knockback.clear();
    this.fsm.go('Dead');
    ctx.emit({ type: 'death', actor: 'player', at: this.pos });
  }

  private stun(state: 'Hitstun' | 'Stagger', ms: number): void {
    this.attack = null;
    this.buffer.clear();
    this.punishWindow = null;
    this.perfectDodgeSwing = null;
    this.velocity = ZERO;
    this.stunMs = ms;
    this.fsm.go(state);
  }

  private enterNeutral(): void {
    this.attack = null;
    this.fsm.go('Idle');
  }

  /** Toda salida de la esquiva (normal o cortada) abre la ventana de castigo si fue perfecta. */
  private leaveDodge(): void {
    if (this.perfectDodgeSwing === null) return;
    this.punishWindow = { swingId: this.perfectDodgeSwing, remainingMs: this.data.echo.punishWindowMs };
    this.perfectDodgeSwing = null;
  }

  /** Devuelve true si la acción se consumió (ejecutada o rechazada por recursos). */
  private tryAction(entry: BufferedAction, input: InputFrame, ctx: PlayerContext): boolean {
    const { action } = entry;
    const { costs } = this.data.stamina;
    const sprinting = this.fsm.is('Sprint');
    const neutral = this.fsm.is('Idle', 'Move', 'Sprint');
    const free = neutral || (this.fsm.is('Guard') && this.blockstunMs <= 0);
    const rollEnded = this.fsm.state === 'Dodge' && this.fsm.time >= this.data.dodge.durationMs;
    switch (action) {
      case 'light':
      case 'heavy': {
        if (sprinting) return false;
        const next = this.nextAttack(action, free || rollEnded);
        if (!next) return false;
        if (!this.stamina.trySpend(costs[this.data.attacks[next].kind])) {
          ctx.emit({ type: 'denied', reason: 'stamina' });
          return true;
        }
        if (rollEnded) this.leaveDodge();
        this.startAttack(next, input, ctx);
        return true;
      }
      case 'dodge':
        if (!free && !this.canCancelAttack('dodge')) return false;
        if (!this.stamina.trySpend(costs.dodge)) {
          ctx.emit({ type: 'denied', reason: 'stamina' });
          return true;
        }
        this.startDodge(entry, input, ctx);
        return true;
      case 'guard':
        if (!free && !rollEnded && !this.canCancelAttack('guard')) return false;
        if (rollEnded) this.leaveDodge();
        this.attack = null;
        if (this.parryRearmMs <= 0) {
          this.parrySucceeded = false;
          this.fsm.go('ParryWindow');
        } else {
          this.fsm.go('Guard');
        }
        return true;
      case 'tanido':
        if (!free || sprinting) return false;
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
    // La dirección se fija al empezar el golpe y no cambia hasta que acaba o se cancela.
    if (this.aim) this.facing = this.aim;
    else if (length(input.move) > 0) this.facing = screenDirectionToWorld(input.move);
    // Solo se conserva la inercia hacia delante: el golpe frena sin resbalar de lado.
    const forward = Math.max(0, this.velocity.x * this.facing.x + this.velocity.y * this.facing.y);
    this.velocity = scale(this.facing, forward);
    const data = this.data.attacks[id];
    this.attack = { id, swing: new Swing(), struck: false };
    this.fsm.go(data.kind === 'light' ? 'LightAttack' : 'HeavyAttack');
    ctx.emit({ type: 'playerAttack', attack: id, kind: data.kind, at: this.pos, facing: this.facing });
  }

  private announceStrike(ctx: PlayerContext): void {
    if (!this.attack || this.attack.struck || this.attackPhase !== 'active') return;
    this.attack.struck = true;
    ctx.emit({ type: 'playerStrike', attack: this.attack.id, kind: this.data.attacks[this.attack.id].kind, at: this.pos });
  }

  private startDodge(entry: BufferedAction, input: InputFrame, ctx: PlayerContext): void {
    // WASD mantenido ahora; si ya se soltó, el que había al pulsar. No depende del cursor.
    const move = length(input.move) > 0 ? input.move : entry.move;
    const neutralSign = this.data.dodge.neutralDirection === 'back' ? -1 : 1;
    // Sin WASD, `neutralDirection` respecto a donde se apunta (o se mira).
    this.dodgeDirection = length(move) > 0 ? screenDirectionToWorld(move) : scale(this.aim ?? this.facing, neutralSign);
    // El rodamiento se ve en la dirección en la que viaja.
    this.facing = this.dodgeDirection;
    this.attack = null;
    this.perfectDodgeSwing = null;
    this.fsm.go('Dodge');
    ctx.emit({ type: 'dodge', at: this.pos });
  }

  private updateMovement(dtMs: number, input: InputFrame): Vec2 {
    const { dodge, guard, sprint, moveSpeed, speedSpace } = this.data;
    const walk = (factor: number): Vec2 => movementVelocity(input.move, moveSpeed * factor, speedSpace);
    const accelerate = (target: Vec2): Vec2 => {
      const rates: LocomotionRates = {
        walkSpeed: length(movementVelocity(input.move, moveSpeed, speedSpace)) || moveSpeed,
        accel: this.data.movement.accel,
        decel: this.data.movement.decel,
        sprintAccel: sprint.accel,
        sprintDecel: sprint.decel,
      };
      this.velocity = approach(this.velocity, target, (locomotionRate(this.velocity, target, rates) * dtMs) / 1000);
      return scale(this.velocity, dtMs / 1000);
    };

    switch (this.fsm.state) {
      case 'Move':
        return accelerate(walk(1));
      case 'Sprint':
        return accelerate(walk(sprint.speedMultiplier));
      case 'Guard':
        return accelerate(this.blockstunMs > 0 ? ZERO : walk(guard.moveSpeedMultiplier));
      case 'ParryWindow':
        return accelerate(walk(guard.moveSpeedMultiplier));
      case 'Dodge': {
        const t = this.fsm.time;
        if (t > dodge.durationMs) return accelerate(walk(dodge.recoveryMoveMultiplier));
        const from = rollProgress(Math.max(0, t - dtMs) / dodge.durationMs, dodge.easeOut);
        const to = rollProgress(t / dodge.durationMs, dodge.easeOut);
        const step = scale(this.dodgeDirection, dodge.distance * (to - from));
        // La velocidad con la que termina el rodamiento se hereda (sin parón seco).
        if (t > 0) this.velocity = scale(step, 1000 / dtMs);
        return step;
      }
      case 'LightAttack':
      case 'HeavyAttack':
        return add(accelerate(ZERO), this.lunge(dtMs));
      case 'Hitstun':
      case 'Stagger':
        this.velocity = ZERO;
        return ZERO;
      default:
        return accelerate(ZERO);
    }
  }

  /** Paso corto hacia delante que empieza poco antes del impacto. */
  private lunge(dtMs: number): Vec2 {
    if (!this.attack) return ZERO;
    const data = this.data.attacks[this.attack.id];
    if (data.lungeDistance === 0) return ZERO;
    const start = Math.max(0, data.startupMs - this.data.feel.lungeLeadMs);
    const span = data.startupMs + data.activeMs - start;
    const progress = (t: number): number => easeOutQuad((t - start) / span);
    return scale(this.facing, data.lungeDistance * (progress(this.fsm.time) - progress(this.fsm.time - dtMs)));
  }

  /** Cursor cerca del pecho o fuera del juego: se conserva la última dirección válida. */
  private updateAim(aimWorld: Vec2 | null): void {
    if (!aimWorld) return;
    const toAim = sub(aimWorld, this.pos);
    // Zona muerta circular en pantalla: la distancia que ve quien apunta.
    const onScreen = length(worldToScreen(toAim));
    if (Number.isFinite(onScreen) && onScreen >= this.data.aim.deadZonePx) this.aim = normalize(toAim);
  }

  /** Mira al cursor salvo corriendo, comprometido (ataque, rodamiento) o incapacitado. */
  private updateFacing(input: InputFrame): void {
    if (this.fsm.is('LightAttack', 'HeavyAttack', 'Dodge', 'Hitstun', 'Stagger', 'Dead')) return;
    const moving = length(input.move) > 0;
    // Corriendo se mira hacia donde se corre (como en P2); sin cursor todavía, al caminar también.
    const faceMovement = moving && (this.fsm.state === 'Sprint' || (!this.aim && this.fsm.is('Move', 'Guard')));
    if (faceMovement) this.facing = screenDirectionToWorld(input.move);
    else if (this.aim) this.facing = this.aim;
  }
}

const isOffensive = (action: ButtonAction): boolean => action === 'light' || action === 'heavy' || action === 'tanido';
