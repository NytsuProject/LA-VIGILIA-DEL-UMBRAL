/** Qué sonido corresponde a cada evento de la simulación (puro y testeable). */
import type { SimEvent } from '../sim/events';

export type SoundId =
  | 'sword_light'
  | 'sword_heavy'
  | 'parry'
  | 'block'
  | 'dodge'
  | 'perfect_dodge'
  | 'player_hit'
  | 'enemy_hit'
  | 'enemy_telegraph_slash'
  | 'enemy_telegraph_thrust'
  | 'enemy_swing'
  | 'guard_break'
  | 'poise_break'
  | 'alert'
  | 'death'
  | 'tanido'
  | 'heal'
  | 'rest'
  | 'denied';

export function cueFor(event: SimEvent): SoundId | null {
  switch (event.type) {
    case 'playerAttack':
      return event.kind === 'light' ? 'sword_light' : 'sword_heavy';
    case 'enemyTelegraph':
      return event.attack === 'slash' ? 'enemy_telegraph_slash' : 'enemy_telegraph_thrust';
    case 'enemyAttack':
      return 'enemy_swing';
    case 'damage':
      return event.target === 'player' ? 'player_hit' : 'enemy_hit';
    case 'block':
      return 'block';
    case 'parry':
      return 'parry';
    case 'guardBreak':
      return 'guard_break';
    case 'poiseBreak':
      return 'poise_break';
    case 'dodge':
      return 'dodge';
    case 'perfectDodge':
      return 'perfect_dodge';
    case 'death':
      return 'death';
    case 'enemyAlert':
      return 'alert';
    case 'tanido':
      return 'tanido';
    case 'heal':
      return 'heal';
    case 'rest':
      return 'rest';
    case 'exhausted':
    case 'denied':
      return 'denied';
    default:
      return null;
  }
}
