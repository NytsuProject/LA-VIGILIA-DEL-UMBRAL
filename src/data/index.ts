import playerJson from './balance/player.json';
import chalkWardenJson from './enemies/chalkWarden.json';
import type { EnemyData, PlayerData } from './types';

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

  positive(player.maxHp, 'player.maxHp');
  positive(player.moveSpeed, 'player.moveSpeed');
  positive(player.stamina.max, 'player.stamina.max');
  positive(player.stamina.regenPerSec, 'player.stamina.regenPerSec');
  if (player.speedSpace !== 'ground' && player.speedSpace !== 'screen') {
    errors.push(`player.speedSpace inválido: ${String(player.speedSpace)}`);
  }
  for (const [id, attack] of Object.entries(player.attacks)) {
    positive(attack.startupMs, `attacks.${id}.startupMs`);
    positive(attack.activeMs, `attacks.${id}.activeMs`);
    positive(attack.recoveryMs, `attacks.${id}.recoveryMs`);
    positive(attack.damage, `attacks.${id}.damage`);
    positive(attack.reach, `attacks.${id}.reach`);
    if (attack.chain) {
      if (attack.chain.fromRecoveryMs > attack.recoveryMs) {
        errors.push(`attacks.${id}.chain.fromRecoveryMs supera la recuperación`);
      }
      for (const next of [attack.chain.light, attack.chain.heavy]) {
        if (next !== null && !(next in player.attacks)) errors.push(`attacks.${id}.chain apunta a ${next}`);
      }
    }
  }
  if (player.dodge.iframesMs > player.dodge.durationMs) errors.push('dodge.iframesMs > dodge.durationMs');

  positive(enemy.maxHp, 'enemy.maxHp');
  positive(enemy.moveSpeed, 'enemy.moveSpeed');
  positive(enemy.turnRateDegPerSec, 'enemy.turnRateDegPerSec');
  for (const [id, attack] of Object.entries(enemy.attacks)) {
    positive(attack.telegraphMs, `enemy.${id}.telegraphMs`);
    positive(attack.activeMs, `enemy.${id}.activeMs`);
    positive(attack.recoveryMs, `enemy.${id}.recoveryMs`);
    positive(attack.damage, `enemy.${id}.damage`);
    // GDD §8: telegraph estándar mínimo 0,45 s.
    if (attack.telegraphMs < 450) errors.push(`enemy.${id}.telegraphMs < 450 ms (mínimo del GDD)`);
  }
  return errors;
}
