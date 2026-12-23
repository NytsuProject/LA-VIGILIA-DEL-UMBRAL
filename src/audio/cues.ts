/** Qué sonidos corresponden a cada evento de la simulación (puro y testeable). */
import type { EnemyAttackId } from '../data/types';
import type { SimEvent } from '../sim/events';

export const SOUND_IDS = [
  'sword_light',
  'sword_heavy',
  'parry',
  'block',
  'dodge',
  'perfect_dodge',
  'player_hit',
  'enemy_hit',
  'enemy_telegraph_slash',
  'enemy_telegraph_thrust',
  'enemy_telegraph_backslash',
  'enemy_telegraph_cleave',
  'enemy_telegraph_overhead',
  'enemy_telegraph_sweep',
  'enemy_telegraph_burst',
  'enemy_telegraph_eruption',
  'enemy_feint',
  'phase_shift',
  'deflect',
  'enemy_swing',
  'impact_ground',
  'guard_break',
  'poise_break',
  'alert',
  'boss_intro',
  'boss_death',
  'boss_victory',
  'boss_footstep',
  'death',
  'tanido',
  'heal',
  'rest',
  'denied',
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

export interface Cue {
  id: SoundId;
  delayMs?: number;
}

/** Cada forma de ataque suena distinta al anunciarse (el Molinete comparte el del Barrido). */
export const TELEGRAPH_CUES: Readonly<Record<EnemyAttackId, SoundId>> = {
  slash: 'enemy_telegraph_slash',
  backslash: 'enemy_telegraph_backslash',
  thrust: 'enemy_telegraph_thrust',
  lunge: 'enemy_telegraph_thrust',
  cleave: 'enemy_telegraph_cleave',
  overhead: 'enemy_telegraph_overhead',
  sweep: 'enemy_telegraph_sweep',
  burst: 'enemy_telegraph_burst',
  eruption: 'enemy_telegraph_eruption',
  spin: 'enemy_telegraph_sweep',
};

/** Golpes en los que se oye la hoja cortar el aire. */
const SWINGS: ReadonlySet<EnemyAttackId> = new Set(['slash', 'backslash', 'thrust', 'lunge', 'cleave', 'overhead', 'sweep', 'spin']);
/** Golpes que acaban contra el suelo. */
const GROUND_HITS: ReadonlySet<EnemyAttackId> = new Set(['cleave', 'overhead', 'burst', 'eruption']);

/** La introducción entra cuando el tono de alerta ya ha crecido; la victoria, tras la caída. */
export const BOSS_INTRO_DELAY_MS = 550;
export const VICTORY_STING_DELAY_MS = 2400;

const one = (id: SoundId): readonly Cue[] => [{ id }];

export function cuesFor(event: SimEvent): readonly Cue[] {
  switch (event.type) {
    // El tajo ligero suena al lanzarlo; el fuerte, al bajar la hoja (tiene una preparación larga).
    case 'playerAttack':
      return event.kind === 'light' ? one('sword_light') : [];
    case 'playerStrike':
      return event.kind === 'heavy' ? one('sword_heavy') : [];
    case 'enemyTelegraph':
      return one(TELEGRAPH_CUES[event.attack]);
    case 'enemyFeint':
      return one('enemy_feint');
    case 'enemyAttack':
      return [
        ...(SWINGS.has(event.attack) ? one('enemy_swing') : []),
        ...(GROUND_HITS.has(event.attack) ? one('impact_ground') : []),
      ];
    case 'enemyPhase':
      return one('phase_shift');
    case 'deflected':
      return one('deflect');
    case 'damage':
      return one(event.target === 'player' ? 'player_hit' : 'enemy_hit');
    case 'block':
      return one('block');
    case 'parry':
      return one('parry');
    case 'guardBreak':
      return one('guard_break');
    case 'poiseBreak':
      return one('poise_break');
    case 'dodge':
      return one('dodge');
    case 'perfectDodge':
      return one('perfect_dodge');
    case 'death':
      if (event.actor === 'player') return one('death');
      // Un guardia solo se desploma; la caída del jefe tiene su propia resolución.
      return event.boss === false
        ? one('impact_ground')
        : [{ id: 'boss_death' }, { id: 'boss_victory', delayMs: VICTORY_STING_DELAY_MS }];
    case 'enemyAlert':
      return event.boss === false ? one('alert') : [{ id: 'alert' }, { id: 'boss_intro', delayMs: BOSS_INTRO_DELAY_MS }];
    case 'gate':
      return event.closed ? one('impact_ground') : [];
    case 'relic':
      return one('heal');
    case 'shortcut':
      return one('impact_ground');
    case 'tanido':
      return one('tanido');
    case 'heal':
      return one('heal');
    case 'rest':
      return one('rest');
    case 'exhausted':
    case 'denied':
      return one('denied');
    default:
      return [];
  }
}
