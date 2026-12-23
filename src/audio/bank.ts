/**
 * Qué archivo de public/assets/audio suena para cada señal y para la música, con sus ajustes.
 * Los nombres van sin el prefijo `aud_sound_` ni extensión. Lo que no tiene archivo aquí (o falta
 * en la carpeta) usa el sintetizador. Ver docs/AUDIO.md.
 */
import type { SoundId } from './cues';

export interface SampleDef {
  readonly file: string;
  /** Ganancia sobre el archivo (1 = como viene). */
  readonly gain?: number;
  /** Velocidad de reproducción; también sube o baja el tono. */
  readonly rate?: number;
  /** Segundo del archivo donde empezar. Sin indicarlo se salta el silencio inicial. */
  readonly from?: number;
  /** Segundos de archivo a reproducir desde `from`. */
  readonly length?: number;
  /** Suena varios segundos: se corta al reintentar, salir o morir. */
  readonly stinger?: boolean;
}

/** `boss_footstep` trae cuatro pisadas, una por segundo: se turnan. */
const FOOTSTEPS: readonly SampleDef[] = [0, 1, 2, 3].map((i) => ({ file: 'boss_footstep', gain: 0.7, from: i, length: 0.9 }));

export const SAMPLES: Readonly<Partial<Record<SoundId, SampleDef | readonly SampleDef[]>>> = {
  sword_light: { file: 'sword_light', gain: 1.2 },
  sword_heavy: { file: 'sword_heavy' },
  parry: { file: 'parry' },
  block: { file: 'block', gain: 0.9 },
  dodge: { file: 'dodge' },
  perfect_dodge: { file: 'perfect_dodge', gain: 1.8 },
  player_hit: { file: 'player_hit' },
  guard_break: { file: 'guard_break' },

  enemy_hit: { file: 'enemy_hit', gain: 0.8 },
  // El silbido tarda 0,3 s en sonar fuerte: se salta esa subida para que caiga con el golpe.
  enemy_swing: { file: 'enemy_swing', from: 0.3 },
  impact_ground: { file: 'enemy_impact_ground' },
  poise_break: { file: 'poise_break' },
  // El archivo llega muy bajo (pico −23 dB): se amplifica.
  alert: { file: 'alert', gain: 8 },

  enemy_telegraph_slash: { file: 'enemy_telegraph_slash' },
  enemy_telegraph_backslash: { file: 'enemy_telegraph_slash', rate: 1.12 },
  enemy_telegraph_thrust: { file: 'enemy_telegraph_thrust', gain: 1.6 },
  enemy_telegraph_cleave: { file: 'enemy_telegraph_overhead', rate: 1.2 },
  enemy_telegraph_overhead: { file: 'enemy_telegraph_overhead' },
  enemy_telegraph_sweep: { file: 'enemy_telegraph_sweep' },
  enemy_telegraph_burst: { file: 'enemy_telegraph_aoe' },
  enemy_telegraph_eruption: { file: 'enemy_telegraph_aoe', rate: 1.18 },
  enemy_feint: { file: 'enemy_telegraph_feint' },

  // Contra el jefe invulnerable (cambio de fase): el bloqueo, más grave.
  deflect: { file: 'block', rate: 0.8 },

  boss_intro: { file: 'boss_intro', gain: 0.8, stinger: true },
  phase_shift: { file: 'boss_phase_change', stinger: true },
  boss_death: { file: 'boss_death', stinger: true },
  boss_victory: { file: 'boss_victory', stinger: true },
  boss_footstep: FOOTSTEPS,
};

export interface LoopDef {
  readonly file: string;
  readonly gain: number;
  /** Segundos en que el final de una vuelta se cruza con el principio de la siguiente. */
  readonly crossfadeS: number;
}

export type MusicTrack = 'atrium' | 'boss_phase1' | 'boss_phase2';

export const MUSIC: Readonly<Record<MusicTrack, LoopDef>> = {
  atrium: { file: 'music_atrium', gain: 0.65, crossfadeS: 4 },
  boss_phase1: { file: 'music_boss_phase1', gain: 0.55, crossfadeS: 3 },
  boss_phase2: { file: 'music_boss_phase2', gain: 0.55, crossfadeS: 3 },
};

export const PHASE2_AMBIENCE: LoopDef = { file: 'boss_phase2_ambience', gain: 0.4, crossfadeS: 5 };

export const LOOP_FILES: ReadonlySet<string> = new Set([...Object.values(MUSIC), PHASE2_AMBIENCE].map((loop) => loop.file));
