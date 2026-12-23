/**
 * Cerebro del Custodio (GDD §9): Dormant → Alert → Approach → Align → Telegraph → Attack →
 * Recovery → Reposition, con patrones de uno o varios golpes definidos en datos, dos fases y una
 * memoria de hábitos observables. Persigue al que huye y apunta algunos golpes por delante de la
 * trayectoria reciente del jugador. Nunca lee el input ni gira al instante, y cada área queda
 * fijada desde que se anuncia.
 *
 * Los guardias de la exploración usan el mismo cerebro con datos más flojos y una «correa»: si el
 * jugador los aleja de su puesto o lo pierden de vista, vuelven y se recuperan.
 */
import { add, angleBetween, degToRad, distance, scale, sub, ZERO, type Vec2 } from '../core/math';
import type { Rng } from '../core/rng';
import type { EnemyAttackData, EnemyData, EnemyPattern, EnemyPhase, PatternStep } from '../data/types';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { EventSink } from '../sim/events';
import { segmentBlocked, type Bounds, type Obstacle } from '../world/CollisionLayer';
import { PlayerMemory, type Habits, type Motion, type ObservedPlayer } from './PlayerMemory';
import { steerTowards } from './steering';

export interface WardenAiContext {
  player: ObservedPlayer;
  obstacles: readonly Obstacle[];
  bounds: Bounds;
  emit: EventSink;
  /** false: no puede despertar todavía (el jefe espera a que entres en su sala). */
  canWake?: boolean;
  /** Siguiente punto de paso cuando hay muros en medio; null si se puede ir recto. */
  route?: (from: Vec2, to: Vec2) => Vec2 | null;
}

/** Para depuración. */
export interface AiSnapshot {
  habits: Habits;
  /** Patrón elegido que aún no ha empezado. */
  plan: string | null;
}

interface View {
  dist: number;
  toPlayer: Vec2;
  blocked: boolean;
  /** Trayectoria reciente del jugador (null si no se distingue ninguna). */
  motion: Motion | null;
  /** Se está alejando. */
  fleeing: boolean;
}

/** Enfriamiento de un patrón descartado antes de empezar, para no reelegirlo al instante. */
const DROPPED_COOLDOWN_MS = 600;
/** Recuperación si un amago no llega a tener golpe después. */
const FEINT_RECOVERY_MS = 400;
/** Penalización de peso por repetir el último o el penúltimo patrón. */
const REPEAT_WEIGHTS = [0.3, 0.6];
/** Peso extra de los patrones anti-guardia tras encadenar bloqueos (GDD §9: «puede», no «debe»). */
const ANTI_GUARD_BOOST = 3;
/** Huyendo, la recolocación se corta pasado este tiempo. */
const MIN_REPOSITION_MS = 150;
/** Al volver a su puesto, un guardia anda algo más despacio. */
const RETURN_SPEED_FACTOR = 0.8;
/** A esta fracción del radio de detección, un guardia que volvía se revuelve. */
const RETURN_REENGAGE = 0.6;
/** Un emboscado solo salta si pasas a esta distancia. */
export const AMBUSH_RANGE = 140;
/** La ronda se anda despacio y con una pausa en cada punto. */
const PATROL_SPEED_FACTOR = 0.45;
const PATROL_PAUSE_MS = 1100;

export class ChalkWardenAI {
  private memory: PlayerMemory | null = null;
  private plan: EnemyPattern | null = null;
  private recent: string[] = [];
  private decisionMs = 0;
  private repositionMs = 0;
  private strafeSide = 1;
  /** Tiempo seguido sin ver al jugador (correa de los guardias). */
  private lostMs = 0;
  private post: Vec2 | null = null;
  /** Punto de la ronda al que va y pausa que le queda. */
  private leg = 0;
  private waitMs = 0;
  /** Ya avisó de que te ha visto (para no repetir el aviso al golpear a un emboscado). */
  private alerted = false;

  constructor(private readonly rng: Rng) {}

  /** Olvida lo aprendido (al reponer al enemigo). El generador sigue su secuencia. */
  reset(): void {
    this.memory = null;
    this.plan = null;
    this.recent = [];
    this.decisionMs = 0;
    this.lostMs = 0;
    this.post = null;
    this.leg = 0;
    this.waitMs = 0;
    this.alerted = false;
  }

  snapshot(): AiSnapshot | null {
    return this.memory ? { habits: this.memory.habits(), plan: this.plan?.id ?? null } : null;
  }

  /** Avanza la IA un paso y devuelve el desplazamiento deseado. */
  update(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext): Vec2 {
    if (warden.isDead) {
      // Sin decisiones, pero el reloj del estado sigue: la animación de muerte depende de él.
      warden.fsm.tick(dtMs);
      return ZERO;
    }
    warden.tick(dtMs);
    // Golpeado mientras acechaba: se acabó el disimulo.
    if (warden.lurking && !warden.fsm.is('Dormant', 'Alert')) {
      if (!this.alerted) ctx.emit({ type: 'enemyAlert', at: warden.pos });
      this.alerted = true;
      warden.lurking = null;
    }

    const player = ctx.player.position;
    this.observe(warden, dtMs, ctx.player);
    const motion = this.memory?.motion(warden.pos) ?? null;
    const view: View = {
      dist: distance(warden.pos, player),
      toPlayer: sub(player, warden.pos),
      blocked: segmentBlocked(warden.pos, player, ctx.obstacles),
      motion,
      fleeing: ctx.player.alive && !!motion && motion.radial >= warden.data.anticipation.retreatSpeed,
    };
    warden.pursuing = false;
    // La orientación de espera se recuerda para volver a adoptarla al regresar.
    if (warden.state === 'Dormant') this.post = warden.facing;
    if (this.advancePhase(warden, ctx)) return ZERO;
    if (this.givesUp(warden, dtMs, view, ctx)) {
      this.plan = null;
      warden.beginReturn();
    }

    if (!ctx.player.alive && warden.fsm.is('Alert', 'Approach', 'Align', 'Reposition')) {
      this.plan = null;
      warden.fsm.go('Dormant');
    }

    switch (warden.state) {
      case 'Dormant': {
        const sight = warden.lurking ? AMBUSH_RANGE : warden.data.detectionRadius;
        if (ctx.canWake !== false && ctx.player.alive && view.dist <= sight && !view.blocked) {
          this.lostMs = 0;
          if (warden.patrol.length > 0) warden.home = warden.pos;
          warden.fsm.go('Alert');
          ctx.emit({ type: 'enemyAlert', at: warden.pos });
          this.alerted = true;
          return ZERO;
        }
        return this.patrol(warden, dtMs, ctx);
      }

      case 'Return':
        return this.returnHome(warden, dtMs, ctx, view);

      case 'Alert':
        warden.turnTowards(player, dtMs);
        if (warden.stateTime >= warden.alertMs) {
          warden.lurking = null;
          warden.fsm.go('Approach');
        }
        return ZERO;

      case 'Approach':
        return this.approach(warden, dtMs, ctx, view);

      case 'Align':
        this.align(warden, dtMs, ctx, view);
        return ZERO;

      case 'Telegraph':
        return this.telegraphing(warden, dtMs, ctx);

      case 'Attack': {
        const attack = warden.currentAttack!;
        if (warden.stateTime < attack.activeMs) return ZERO;
        const next = nextStep(warden);
        if (next) warden.beginRecovery(next.gapMs ?? 0, true);
        else warden.beginRecovery(attack.recoveryMs);
        return ZERO;
      }

      case 'Recovery':
        if (warden.linking) return this.link(warden, dtMs, ctx, view);
        if (warden.stateTime >= warden.recoveryMs) {
          warden.endAttack();
          const counter = this.flankCounter(warden, ctx, view);
          if (counter) {
            this.plan = counter;
            warden.fsm.go('Align');
          } else {
            this.reposition(warden);
          }
        }
        return ZERO;

      case 'Reposition': {
        warden.turnTowards(player, dtMs);
        const chase = view.fleeing && view.dist > warden.data.movement.commitRange && warden.stateTime >= MIN_REPOSITION_MS;
        if (warden.stateTime >= this.repositionMs || chase) warden.fsm.go('Approach');
        return this.footwork(warden, dtMs, view);
      }

      case 'Hitstun':
        // Castiga la impaciencia: si puede, contraataca (siempre con aviso).
        if (warden.stateTime >= warden.stunMs) {
          const pattern = view.blocked ? null : this.choose(warden, view.dist, ctx);
          if (pattern) {
            this.plan = pattern;
            warden.fsm.go('Align');
          } else {
            this.reposition(warden);
          }
        }
        return ZERO;

      case 'Stagger':
        if (warden.stateTime >= warden.stunMs) {
          warden.poise.recover();
          this.reposition(warden);
        }
        return ZERO;

      case 'Transition':
        warden.turnTowards(player, dtMs);
        if (warden.stateTime >= warden.transitionMs) warden.fsm.go('Approach');
        return ZERO;

      case 'Dead':
        return ZERO;
    }
  }

  /** ¿Toca soltar la correa? Nunca en mitad de un golpe. */
  private givesUp(warden: ChalkWarden, dtMs: number, view: View, ctx: WardenAiContext): boolean {
    const { leash, detectionRadius } = warden.data;
    if (!leash || warden.fsm.is('Dormant', 'Return')) return false;
    this.lostMs = view.blocked || view.dist > detectionRadius * 1.5 ? this.lostMs + dtMs : 0;
    if (!warden.fsm.is('Approach', 'Align', 'Reposition')) return false;
    return !ctx.player.alive || this.lostMs >= leash.giveUpMs || distance(warden.pos, warden.home) > leash.radius;
  }

  private returnHome(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext, view: View): Vec2 {
    const { data, pos, home } = warden;
    const close = !view.blocked && view.dist <= data.detectionRadius * RETURN_REENGAGE;
    if (ctx.player.alive && close && distance(ctx.player.position, home) <= (data.leash?.radius ?? Infinity)) {
      this.lostMs = 0;
      warden.fsm.go('Approach');
      return ZERO;
    }
    const left = distance(pos, home);
    const step = (data.moveSpeed * RETURN_SPEED_FACTOR * dtMs) / 1000;
    if (left <= step) {
      warden.settle(this.post ?? warden.facing);
      this.memory = null;
      return sub(home, pos);
    }
    const goal = ctx.route?.(pos, home) ?? home;
    const heading = steerTowards(pos, goal, data.radius, ctx.obstacles);
    warden.turnTowards(add(pos, heading), dtMs);
    return scale(heading, step);
  }

  /** La ronda de quien aún no te ha visto: de punto en punto, mirando alrededor en cada uno. */
  private patrol(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext): Vec2 {
    const goal = warden.patrol[this.leg % warden.patrol.length];
    if (!goal) return ZERO;
    if (this.waitMs > 0) {
      this.waitMs -= dtMs;
      return ZERO;
    }
    const { data, pos } = warden;
    const step = (data.moveSpeed * PATROL_SPEED_FACTOR * dtMs) / 1000;
    if (distance(pos, goal) <= step) {
      this.leg += 1;
      this.waitMs = PATROL_PAUSE_MS;
      return sub(goal, pos);
    }
    const heading = steerTowards(pos, ctx.route?.(pos, goal) ?? goal, data.radius, ctx.obstacles);
    warden.turnTowards(add(pos, heading), dtMs);
    return scale(heading, step);
  }

  private observe(warden: ChalkWarden, dtMs: number, player: ObservedPlayer): void {
    if (warden.state === 'Dormant') return;
    this.memory ??= new PlayerMemory(warden.data.memory, warden.data.anticipation);
    this.memory.observe(
      dtMs,
      {
        position: warden.pos,
        facing: warden.facing,
        committed: warden.fsm.is('Telegraph', 'Attack', 'Recovery'),
        punishable: warden.state === 'Recovery' && !warden.linking,
      },
      player,
    );
  }

  /** Al bajar del umbral de vida entra en la fase siguiente, sin cortar un golpe ya anunciado. */
  private advancePhase(warden: ChalkWarden, ctx: WardenAiContext): boolean {
    const next: EnemyPhase | undefined = warden.data.phases[warden.phase + 1];
    if (!next || warden.health.current > warden.health.max * next.fromHpRatio) return false;
    if (warden.isCommitted || warden.fsm.is('Dormant', 'Stagger')) return false;
    warden.phase += 1;
    this.plan = null;
    for (const id of Object.keys(warden.cooldowns)) delete warden.cooldowns[id];
    warden.beginTransition(next.transitionMs);
    ctx.emit({ type: 'enemyPhase', phase: next.id, name: next.name, durationMs: next.transitionMs, at: warden.pos });
    return true;
  }

  private approach(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext, view: View): Vec2 {
    if (!view.blocked) {
      const pattern = this.consider(warden, view, dtMs, ctx);
      if (pattern) {
        this.plan = pattern;
        warden.fsm.go('Align');
        return ZERO;
      }
    }
    const { data, pos } = warden;
    if (view.blocked || view.dist > data.preferredRange) {
      const goal = ctx.route?.(pos, ctx.player.position) ?? ctx.player.position;
      const heading = steerTowards(pos, goal, data.radius, ctx.obstacles);
      warden.turnTowards(add(pos, heading), dtMs);
      warden.pursuing = view.fleeing;
      const { pursuitSpeedFactor, rushRange, rushSpeedFactor } = data.movement;
      const factor = !view.fleeing ? 1 : view.dist > rushRange ? rushSpeedFactor : pursuitSpeedFactor;
      return scale(heading, (data.moveSpeed * factor * dtMs) / 1000);
    }
    warden.turnTowards(ctx.player.position, dtMs);
    return ZERO;
  }

  /**
   * Cerca ataca en cuanto puede; lejos, decide de vez en cuando si usa un ataque de distancia
   * (mucho más a menudo si el jugador huye).
   */
  private consider(warden: ChalkWarden, view: View, dtMs: number, ctx: WardenAiContext): EnemyPattern | null {
    const { movement } = warden.data;
    if (view.dist > movement.commitRange) {
      if (view.fleeing) this.decisionMs = Math.min(this.decisionMs, movement.chaseDecisionMs[1]!);
      this.decisionMs -= dtMs;
      if (this.decisionMs > 0) return null;
      this.decisionMs = this.between(view.fleeing ? movement.chaseDecisionMs : movement.decisionMs);
      if (this.rng() >= (view.fleeing ? movement.chaseLongRangeChance : movement.longRangeChance)) return null;
    }
    return this.choose(warden, view.dist, ctx);
  }

  /** Elige patrón entre los disponibles a esta distancia, ponderando fase, hábitos y variedad. */
  private choose(warden: ChalkWarden, dist: number, ctx: WardenAiContext): EnemyPattern | null {
    const { data } = warden;
    const phase = warden.phaseData;
    // Sin paso libre no se lanza una embestida contra una columna.
    const corridor = !segmentBlocked(warden.pos, ctx.player.position, ctx.obstacles, data.radius * 0.6);
    const usable = data.patterns.filter(
      (pattern) =>
        pattern.weights[phase.id] !== undefined &&
        (warden.cooldowns[pattern.id] ?? 0) <= 0 &&
        inRange(data, pattern, dist) &&
        (corridor || !data.attacks[pattern.steps[0]!.move].step),
    );
    if (usable.length === 0) return null;

    const pressing = warden.consecutiveBlocks >= data.pressureAfterBlocks;
    const habits = this.memory?.habits();
    const weights = usable.map((pattern) => {
      let bonus = 0;
      for (const [habit, factor] of Object.entries(pattern.adapt ?? {})) {
        bonus += factor * (habits?.[habit as keyof Habits] ?? 0);
      }
      const repeat = REPEAT_WEIGHTS[this.recent.indexOf(pattern.id)] ?? 1;
      const boost = pressing && pattern.antiGuard ? ANTI_GUARD_BOOST : 1;
      return pattern.weights[phase.id]! * (1 + bonus * phase.adaptStrength) * repeat * boost;
    });
    let roll = this.rng() * weights.reduce((sum, weight) => sum + weight, 0);
    let chosen = usable[usable.length - 1]!;
    for (let i = 0; i < usable.length; i += 1) {
      roll -= weights[i]!;
      if (roll < 0) {
        chosen = usable[i]!;
        break;
      }
    }
    if (pressing && chosen.antiGuard) warden.consecutiveBlocks = 0;
    return chosen;
  }

  /** Respuesta a quien sigue en el flanco al acabar la recuperación (con su aviso, como todo). */
  private flankCounter(warden: ChalkWarden, ctx: WardenAiContext, view: View): EnemyPattern | null {
    const { data } = warden;
    if (!ctx.player.alive || view.blocked || angleBetween(warden.facing, view.toPlayer) < degToRad(data.memory.flankDeg)) {
      return null;
    }
    const counter = data.patterns.find(
      (pattern) =>
        pattern.flankCounter &&
        pattern.weights[warden.phaseData.id] !== undefined &&
        (warden.cooldowns[pattern.id] ?? 0) <= 0 &&
        inRange(data, pattern, view.dist),
    );
    return counter && this.rng() < data.movement.flankCounterChance ? counter : null;
  }

  /** A dónde apunta un golpe: al jugador, o por delante de su trayectoria (limitado). */
  private aim(warden: ChalkWarden, step: PatternStep, ctx: WardenAiContext): Vec2 {
    const at = ctx.player.position;
    if (!step.leadMs || !this.memory || !ctx.player.alive) return at;
    const ahead = this.memory.predict(warden.pos, at, step.leadMs);
    return segmentBlocked(warden.pos, ahead, ctx.obstacles) ? at : ahead;
  }

  /** Se orienta antes de empezar; si el jugador se sale o tarda demasiado, replantea. */
  private align(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext, view: View): void {
    const pattern = this.plan;
    const step = pattern?.steps[0];
    const aim = step ? this.aim(warden, step, ctx) : ctx.player.position;
    warden.turnTowards(aim, dtMs);
    const { movement } = warden.data;
    if (!pattern || view.blocked || !inRange(warden.data, pattern, view.dist) || warden.stateTime >= movement.alignTimeoutMs) {
      if (pattern) warden.cooldowns[pattern.id] = Math.max(warden.cooldowns[pattern.id] ?? 0, DROPPED_COOLDOWN_MS);
      this.plan = null;
      warden.fsm.go('Approach');
      return;
    }
    if (!aimed(warden, pattern.steps[0]!, aim)) return;
    this.plan = null;
    warden.combo = { pattern, step: 0 };
    warden.cooldowns[pattern.id] = pattern.cooldownMs;
    this.recent = [pattern.id, ...this.recent].slice(0, REPEAT_WEIGHTS.length);
    this.announce(warden, ctx);
  }

  /** Empieza el aviso del paso en curso del patrón. */
  private announce(warden: ChalkWarden, ctx: WardenAiContext): void {
    const { pattern, step } = warden.combo!;
    const current = pattern.steps[step]!;
    const windupMs = current.windupMs ?? warden.data.attacks[current.move].telegraphMs;
    warden.beginTelegraph(current.move, {
      windupMs,
      chains: step < pattern.steps.length - 1,
      target: this.aim(warden, current, ctx),
      world: ctx,
    });
    ctx.emit({
      type: 'enemyTelegraph',
      attack: current.move,
      durationMs: windupMs,
      at: warden.pos,
      area: warden.attack!.area,
      pattern: pattern.id,
      step,
    });
  }

  private telegraphing(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext): Vec2 {
    const attack = warden.attack!;
    const advance = lunge(warden, warden.data.attacks[attack.id], attack.windupMs, dtMs);
    const feintAtMs = warden.combo?.pattern.steps[warden.combo.step]?.feintAtMs;
    if (feintAtMs !== undefined && warden.stateTime >= feintAtMs) {
      attack.feinted = true;
      ctx.emit({ type: 'enemyFeint', attack: attack.id, at: warden.pos });
      warden.beginRecovery(nextStep(warden)!.gapMs ?? 0, true);
    } else if (warden.stateTime >= attack.windupMs) {
      warden.fsm.go('Attack');
      ctx.emit({ type: 'enemyAttack', attack: attack.id, at: warden.pos, facing: warden.facing, area: attack.area });
    }
    return advance;
  }

  /**
   * Pausa entre golpes: se reorienta y decide si el siguiente aún tiene sentido. Un golpe dirigido
   * no se anuncia hasta que ha acabado de girarse (como mucho `linkAlignMs` más): el giro se ve.
   */
  private link(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext, view: View): Vec2 {
    const next = nextStep(warden)!;
    const aim = this.aim(warden, next, ctx);
    warden.turnTowards(aim, dtMs);
    if (warden.stateTime < warden.recoveryMs) {
      const step = next.gapStep ?? 0;
      if (step === 0 || (step > 0 && view.dist <= warden.data.minRange)) return ZERO;
      return scale(warden.facing, (step * dtMs) / warden.recoveryMs);
    }
    if (next.leadMs && !aimed(warden, next, aim) && warden.stateTime < warden.recoveryMs + warden.data.movement.linkAlignMs) return ZERO;
    if (ctx.player.alive && meets(next, warden, view)) {
      warden.combo!.step += 1;
      this.announce(warden, ctx);
      return ZERO;
    }
    // El jugador se ha salido del patrón: recuperación completa (ventana de castigo).
    const { pattern, step } = warden.combo!;
    warden.combo = null;
    if (warden.attack) warden.attack.chains = false;
    warden.beginRecovery(pattern.steps[step]!.feintAtMs !== undefined ? FEINT_RECOVERY_MS : warden.currentAttack!.recoveryMs);
    return ZERO;
  }

  private reposition(warden: ChalkWarden): void {
    this.repositionMs = this.between(warden.phaseData.repositionMs);
    this.strafeSide = this.rng() < 0.5 ? -1 : 1;
    warden.fsm.go('Reposition');
  }

  /**
   * Entre patrones: se aparta si está encima o si lo rodean de cerca (para recuperar el frente)
   * y, si está cerca, da pasos laterales.
   */
  private footwork(warden: ChalkWarden, dtMs: number, view: View): Vec2 {
    const { movement, moveSpeed, minRange, preferredRange, anticipation } = warden.data;
    if (view.dist < 1e-6) return ZERO;
    const step = (moveSpeed * dtMs) / 1000;
    const away = scale(view.toPlayer, -1 / view.dist);
    const orbited = !!view.motion && Math.abs(view.motion.angular) >= degToRad(anticipation.orbitDegPerSec);
    if (view.dist < minRange || (orbited && view.dist < preferredRange + 10)) {
      return scale(away, step * movement.backstepSpeedFactor);
    }
    if (view.dist > movement.commitRange) return ZERO;
    const side = { x: -away.y * this.strafeSide, y: away.x * this.strafeSide };
    return scale(side, step * movement.strafeSpeedFactor);
  }

  private between([min, max]: number[]): number {
    return min! + this.rng() * (max! - min!);
  }
}

const nextStep = (warden: ChalkWarden): PatternStep | undefined =>
  warden.combo?.pattern.steps[warden.combo.step + 1];

/** Orientado para anunciar el golpe. Si adelanta la puntería se exige más, para no quedarse corto. */
function aimed(warden: ChalkWarden, step: PatternStep, aim: Vec2): boolean {
  const { angleDeg } = warden.data.attacks[step.move].engage;
  const tolerance = step.leadMs ? Math.min(angleDeg, warden.data.anticipation.aimToleranceDeg) : angleDeg;
  return angleBetween(warden.facing, sub(aim, warden.pos)) <= degToRad(tolerance);
}

function inRange(data: EnemyData, pattern: EnemyPattern, dist: number): boolean {
  const { minRange, maxRange } = data.attacks[pattern.steps[0]!.move].engage;
  return dist >= minRange && dist <= maxRange;
}

function meets(step: PatternStep, warden: ChalkWarden, view: View): boolean {
  if (view.blocked) return false;
  const rule = step.requires;
  return !rule || (view.dist <= rule.maxRange && angleBetween(warden.facing, view.toPlayer) <= degToRad(rule.maxAngleDeg));
}

/** Paso ofensivo en la dirección fijada: acelera y termina al empezar la ventana activa. */
function lunge(warden: ChalkWarden, attack: EnemyAttackData, windupMs: number, dtMs: number): Vec2 {
  if (!attack.step) return ZERO;
  const { durationMs } = attack.step;
  const progress = (t: number): number => Math.min(1, Math.max(0, (t - (windupMs - durationMs)) / durationMs)) ** 2;
  return scale(warden.facing, warden.attack!.stepDistance * (progress(warden.stateTime) - progress(warden.stateTime - dtMs)));
}
