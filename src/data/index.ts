import playerJson from './balance/player.json';
import chalkWardenJson from './enemies/chalkWarden.json';
import { ENEMY_RANKS, type EnemyData, type PlayerData } from './types';

// TypeScript tipa los textos de un JSON como `string`: Widen comprueba al compilar que no falten
// campos ni cambien de tipo. Los valores los revisa validateBalance().
type Widen<T> = T extends string ? string : T extends number ? number : T extends object ? { [K in keyof T]: Widen<T[K]> } : T;
const playerShape: Widen<PlayerData> = playerJson;
const chalkWardenShape: Widen<EnemyData> = chalkWardenJson;

export const PLAYER_DATA = playerShape as PlayerData;
export const CHALK_WARDEN_DATA = chalkWardenShape as EnemyData;

/** Validación de cordura en runtime/tests: atrapa errores al editar el balance a mano. */
export function validateBalance(player: PlayerData, enemy: EnemyData): string[] {
  const errors: string[] = [];
  const positive = (value: unknown, label: string): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      errors.push(`${label} debe ser un número > 0 (es ${String(value)})`);
    }
  };

  const nonNegative = (value: unknown, label: string): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      errors.push(`${label} debe ser un número >= 0 (es ${String(value)})`);
    }
  };

  positive(player.maxHp, 'player.maxHp');
  positive(player.moveSpeed, 'player.moveSpeed');
  positive(player.movement.accel, 'player.movement.accel');
  positive(player.movement.decel, 'player.movement.decel');
  positive(player.sprint.speedMultiplier, 'player.sprint.speedMultiplier');
  positive(player.sprint.accel, 'player.sprint.accel');
  positive(player.sprint.decel, 'player.sprint.decel');
  positive(player.stamina.max, 'player.stamina.max');
  positive(player.stamina.regenPerSec, 'player.stamina.regenPerSec');
  for (const [id, cost] of Object.entries(player.stamina.costs)) nonNegative(cost, `player.stamina.costs.${id}`);
  if (player.sprint.minStaminaToStart > player.stamina.max) errors.push('sprint.minStaminaToStart > stamina.max');
  if (player.speedSpace !== 'ground' && player.speedSpace !== 'screen') {
    errors.push(`player.speedSpace inválido: ${String(player.speedSpace)}`);
  }
  for (const [id, attack] of Object.entries(player.attacks)) {
    positive(attack.startupMs, `attacks.${id}.startupMs`);
    positive(attack.activeMs, `attacks.${id}.activeMs`);
    positive(attack.recoveryMs, `attacks.${id}.recoveryMs`);
    positive(attack.damage, `attacks.${id}.damage`);
    positive(attack.reach, `attacks.${id}.reach`);
    nonNegative(attack.lungeDistance, `attacks.${id}.lungeDistance`);
    nonNegative(attack.knockback, `attacks.${id}.knockback`);
    for (const [action, fromMs] of Object.entries(attack.cancel)) {
      if (fromMs < 0 || fromMs > attack.recoveryMs) errors.push(`attacks.${id}.cancel.${action} fuera de la recuperación`);
    }
    if (attack.chain) {
      if (attack.chain.fromRecoveryMs > attack.recoveryMs) {
        errors.push(`attacks.${id}.chain.fromRecoveryMs supera la recuperación`);
      }
      for (const next of [attack.chain.light, attack.chain.heavy]) {
        if (next !== null && !(next in player.attacks)) errors.push(`attacks.${id}.chain apunta a ${next}`);
      }
    }
  }
  const { dodge } = player;
  positive(dodge.durationMs, 'dodge.durationMs');
  positive(dodge.distance, 'dodge.distance');
  if (!(dodge.iframesStartMs >= 0 && dodge.iframesStartMs < dodge.iframesEndMs && dodge.iframesEndMs <= dodge.durationMs)) {
    errors.push('dodge: la ventana de i-frames debe cumplir 0 <= inicio < fin <= duración');
  }
  if (dodge.easeOut < 0 || dodge.easeOut > 1) errors.push('dodge.easeOut debe estar entre 0 y 1');
  for (const [id, ms] of Object.entries(player.feel.hitstopMs)) nonNegative(ms, `feel.hitstopMs.${id}`);

  positive(player.aim.deadZonePx, 'player.aim.deadZonePx');

  if (!ENEMY_RANKS.includes(enemy.rank)) errors.push(`enemy.rank inválido: ${String(enemy.rank)}`);
  positive(enemy.maxHp, 'enemy.maxHp');
  positive(enemy.moveSpeed, 'enemy.moveSpeed');
  positive(enemy.turnRateDegPerSec, 'enemy.turnRateDegPerSec');
  for (const [id, attack] of Object.entries(enemy.attacks)) {
    positive(attack.telegraphMs, `enemy.${id}.telegraphMs`);
    positive(attack.activeMs, `enemy.${id}.activeMs`);
    positive(attack.recoveryMs, `enemy.${id}.recoveryMs`);
    positive(attack.damage, `enemy.${id}.damage`);
    nonNegative(attack.knockback, `enemy.${id}.knockback`);
    // GDD §8: telegraph estándar mínimo 0,45 s.
    if (attack.telegraphMs < 450) errors.push(`enemy.${id}.telegraphMs < 450 ms (mínimo del GDD)`);
  }
  return errors;
}
