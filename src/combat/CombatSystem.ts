/**
 * Único punto donde se resuelve daño. Un swing alcanza a cada objetivo como máximo una vez.
 * Devuelve el hitstop (ms) que debe aplicar la simulación.
 */
import { angleBetween, distance, sub as subtract } from '../core/math';
import type { ChalkWarden, WardenStrike } from '../entities/ChalkWarden';
import type { Player, PlayerContext, PlayerStrike } from '../entities/Player';
import type { EventSink } from '../sim/events';
import { segmentBlocked, type Obstacle } from '../world/CollisionLayer';
import { resolveDefense } from './DamageResolver';
import { hitboxOverlaps } from './Hitbox';

export class CombatSystem {
  constructor(private readonly obstacles: readonly Obstacle[]) {}

  resolve(player: Player, warden: ChalkWarden, ctx: PlayerContext): number {
    // Ambos golpes se comprueban antes de aplicar ninguno (los intercambios son posibles).
    const enemyStrike = this.enemyConnects(player, warden);
    const playerStrike = this.playerConnects(player, warden, ctx.emit);
    let hitstop = 0;
    if (enemyStrike) hitstop = this.applyEnemyStrike(player, warden, enemyStrike, ctx);
    if (playerStrike) hitstop = Math.max(hitstop, this.applyPlayerStrike(player, warden, playerStrike, ctx.emit));
    return hitstop;
  }

  releaseTanido(player: Player, warden: ChalkWarden, emit: EventSink): void {
    const { radius, interruptMs } = player.data.tanido;
    const hit = !warden.isDead && !warden.invulnerable && distance(player.pos, warden.pos) <= radius + warden.data.hurtRadius;
    emit({ type: 'tanido', at: player.pos, radius, hit });
    if (hit) warden.interrupt(interruptMs);
  }

  private enemyConnects(player: Player, warden: ChalkWarden): WardenStrike | null {
    const strike = warden.activeStrike();
    if (!strike || player.isDead || strike.swing.hasResolved('player')) return null;
    if (!hitboxOverlaps(strike.hitbox, player.hurtbox())) return null;
    return segmentBlocked(strike.source, player.pos, this.obstacles) ? null : strike;
  }

  private playerConnects(player: Player, warden: ChalkWarden, emit: EventSink): PlayerStrike | null {
    const strike = player.activeStrike();
    if (!strike || warden.isDead || strike.swing.hasResolved('warden')) return null;
    if (!hitboxOverlaps(strike.hitbox, warden.hurtbox())) return null;
    if (segmentBlocked(player.pos, warden.pos, this.obstacles)) return null;
    if (warden.invulnerable) {
      strike.swing.markResolved('warden');
      emit({ type: 'deflected', at: warden.pos });
      return null;
    }
    return strike;
  }

  private applyEnemyStrike(player: Player, warden: ChalkWarden, strike: WardenStrike, ctx: PlayerContext): number {
    const { guard, parry, stamina, feel } = player.data;
    const outcome = resolveDefense(
      {
        invulnerable: player.invulnerable,
        parryActive: player.parryActive,
        guardActive: player.guardActive,
        angleToAttacker: angleBetween(player.facing, subtract(warden.pos, player.pos)),
        stamina: player.stamina.current,
      },
      { damage: strike.attack.damage, guardCost: strike.attack.guardCost },
      { guardArcDeg: guard.arcDeg, damageReduction: guard.damageReduction, parryStaminaCost: stamina.costs.parry },
    );
    // Una esquiva no "consume" el swing: si sigue activo tras los i-frames, puede alcanzar.
    if (outcome.kind !== 'dodged') strike.swing.markResolved('player');
    player.receiveHit(outcome, strike.swing.id, strike.attack.hitstunMs, ctx, {
      // Un brote de suelo empuja desde su centro; el resto, desde el Custodio.
      from: strike.attack.shape.kind === 'target' ? strike.source : warden.pos,
      knockback: strike.attack.knockback,
    });

    switch (outcome.kind) {
      case 'parried':
        // Un brote de suelo no es su arma: desviarlo evita el daño, pero a él no le afecta.
        if (strike.attack.shape.kind !== 'target') {
          warden.parried(ctx.emit, {
            direction: subtract(warden.pos, player.pos),
            distance: parry.knockback,
            durationMs: feel.knockbackMs,
          });
        }
        return feel.hitstopMs.parry;
      case 'blocked':
        warden.consecutiveBlocks += 1;
        return feel.hitstopMs.block;
      case 'dodged':
        warden.consecutiveBlocks = 0;
        return 0;
      default:
        warden.consecutiveBlocks = 0;
        return strike.attack.hitstopMs;
    }
  }

  private applyPlayerStrike(player: Player, warden: ChalkWarden, strike: PlayerStrike, emit: EventSink): number {
    strike.swing.markResolved('warden');
    const punishedSwing = warden.state === 'Recovery' ? warden.attack?.swing.id : undefined;
    const { damage, temple, knockback, kind } = strike.attack;
    const { feel } = player.data;
    emit({ type: 'damage', target: 'warden', amount: damage, at: warden.pos, heavy: kind === 'heavy' });
    warden.takeHit(damage, temple, emit, {
      direction: subtract(warden.pos, player.pos),
      distance: knockback,
      durationMs: feel.knockbackMs,
    });
    if (punishedSwing !== undefined && player.consumePunish(punishedSwing)) {
      player.gainEcho(player.data.echo.perPerfectPunish);
      emit({ type: 'punishBonus', amount: player.data.echo.perPerfectPunish, at: player.pos });
    }
    return feel.hitstopMs[kind];
  }
}
