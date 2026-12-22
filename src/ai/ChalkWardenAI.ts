/**
 * FSM del Custodio (GDD §9): Dormant → Alert → Approach → Align → Telegraph → Attack →
 * Recovery → Reposition. Solo usa información observable (posiciones, guardias recibidas),
 * nunca el input del jugador, y no gira instantáneamente.
 */
import { angleBetween, distance, scale, sub, ZERO, type Vec2 } from '../core/math';
import type { Rng } from '../core/rng';
import type { EnemyAttackId } from '../data/types';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { EventSink } from '../sim/events';
import { segmentBlocked, type Obstacle } from '../world/CollisionLayer';
import { steerTowards } from './steering';

export interface WardenAiContext {
  playerPosition: Vec2;
  playerAlive: boolean;
  obstacles: readonly Obstacle[];
  emit: EventSink;
}

const ATTACK_IDS: readonly EnemyAttackId[] = ['slash', 'thrust'];
/** Probabilidad de elegir estocada cuando ambos ataques están disponibles. */
const THRUST_WEIGHT = 0.35;
const BACKSTEP_SPEED_FACTOR = 0.6;

export class ChalkWardenAI {
  constructor(private readonly rng: Rng) {}

  /** Avanza la IA un paso y devuelve el desplazamiento deseado. */
  update(warden: ChalkWarden, dtMs: number, ctx: WardenAiContext): Vec2 {
    if (warden.isDead) {
      // Sin decisiones, pero el reloj del estado sigue: la animación de muerte depende de él.
      warden.fsm.tick(dtMs);
      return ZERO;
    }
    warden.tick(dtMs);

    const data = warden.data;
    const toPlayer = sub(ctx.playerPosition, warden.pos);
    const dist = distance(warden.pos, ctx.playerPosition);
    const blocked = segmentBlocked(warden.pos, ctx.playerPosition, ctx.obstacles);

    if (!ctx.playerAlive && warden.fsm.is('Alert', 'Approach', 'Align', 'Reposition')) {
      warden.fsm.go('Dormant');
    }

    switch (warden.state) {
      case 'Dormant':
        if (ctx.playerAlive && dist <= data.detectionRadius && !blocked) {
          warden.fsm.go('Alert');
          ctx.emit({ type: 'enemyAlert', at: warden.pos });
        }
        return ZERO;

      case 'Alert':
        warden.turnTowards(ctx.playerPosition, dtMs);
        if (warden.stateTime >= data.alertMs) warden.fsm.go('Approach');
        return ZERO;

      case 'Approach': {
        if (!blocked && this.usableAttacks(warden, dist).length > 0) {
          warden.fsm.go('Align');
          return ZERO;
        }
        if (blocked || dist > data.preferredRange) {
          const heading = steerTowards(warden.pos, ctx.playerPosition, data.radius, ctx.obstacles);
          warden.turnTowards({ x: warden.pos.x + heading.x, y: warden.pos.y + heading.y }, dtMs);
          return scale(heading, (data.moveSpeed * dtMs) / 1000);
        }
        warden.turnTowards(ctx.playerPosition, dtMs);
        return ZERO;
      }

      case 'Align': {
        warden.turnTowards(ctx.playerPosition, dtMs);
        const usable = this.usableAttacks(warden, dist);
        if (blocked || usable.length === 0) {
          if (blocked || dist > data.preferredRange + 8) warden.fsm.go('Approach');
          return ZERO;
        }
        if (angleBetween(warden.facing, toPlayer) <= (data.alignToleranceDeg * Math.PI) / 180) {
          const id = this.chooseAttack(warden, usable);
          warden.beginTelegraph(id);
          ctx.emit({ type: 'enemyTelegraph', attack: id, durationMs: data.attacks[id].telegraphMs, at: warden.pos });
        }
        return ZERO;
      }

      case 'Telegraph': {
        const attack = warden.currentAttack;
        if (attack && warden.stateTime >= attack.telegraphMs) {
          warden.fsm.go('Attack');
          if (warden.attack) {
            ctx.emit({ type: 'enemyAttack', attack: warden.attack.id, at: warden.pos, facing: warden.facing });
          }
        }
        return ZERO;
      }

      case 'Attack': {
        const attack = warden.currentAttack;
        if (attack && warden.stateTime >= attack.activeMs) warden.beginRecovery(attack.recoveryMs);
        return ZERO;
      }

      case 'Recovery':
        if (warden.stateTime >= warden.recoveryMs) {
          warden.attack = null;
          warden.fsm.go('Reposition');
        }
        return ZERO;

      case 'Reposition': {
        warden.turnTowards(ctx.playerPosition, dtMs);
        if (warden.stateTime >= data.repositionMs) warden.fsm.go('Approach');
        if (dist < data.minRange && dist > 1e-6) {
          const away = scale(toPlayer, -1 / dist);
          return scale(away, (data.moveSpeed * BACKSTEP_SPEED_FACTOR * dtMs) / 1000);
        }
        return ZERO;
      }

      case 'Hitstun':
        // Castiga la impaciencia: si sigue a distancia, contraataca (siempre con telegraph).
        if (warden.stateTime >= warden.stunMs) {
          warden.fsm.go(!blocked && this.usableAttacks(warden, dist).length > 0 ? 'Align' : 'Reposition');
        }
        return ZERO;

      case 'Stagger':
        if (warden.stateTime >= warden.stunMs) {
          warden.poise.recover();
          warden.fsm.go('Reposition');
        }
        return ZERO;

      case 'Dead':
        return ZERO;
    }
  }

  private usableAttacks(warden: ChalkWarden, dist: number): EnemyAttackId[] {
    return ATTACK_IDS.filter((id) => warden.cooldowns[id] <= 0 && dist <= warden.data.attacks[id].engageRange);
  }

  /** Corte o estocada según cooldown y distancia; la guardia repetida provoca estocada. */
  private chooseAttack(warden: ChalkWarden, usable: readonly EnemyAttackId[]): EnemyAttackId {
    if (warden.consecutiveBlocks >= warden.data.pressureAfterBlocks && usable.includes('thrust')) {
      warden.consecutiveBlocks = 0;
      return 'thrust';
    }
    if (usable.length > 1) return this.rng() < THRUST_WEIGHT ? 'thrust' : 'slash';
    return usable[0] ?? 'slash';
  }
}
