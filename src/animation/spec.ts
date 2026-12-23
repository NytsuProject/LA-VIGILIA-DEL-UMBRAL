/**
 * Hojas de animación del arte del juego y fotogramas de cada clip. Las listas deben coincidir
 * con las de `scripts/pack-sprites.mjs` (lo comprueba `tests/unit/sprites.test.ts`).
 */
import type { Direction8 } from '../world/Direction';

export const SHEETS = {
  /** El Vigía y los guardias (`Personaje/`). */
  knight: {
    clips: {
      Idle: 17,
      Run: 8,
      Walk: 11,
      WalkBack: 12,
      WalkLeft: 11,
      WalkRight: 11,
      StrafeLeft: 6,
      StrafeRight: 6,
      StrafeBack: 5,
      Attack: 15,
      Kick: 12,
      SpinAttack: 17,
      JumpAttack: 23,
      Slide: 15,
      Block: 6,
      Block2: 8,
      Impact: 9,
      Knock: 10,
      Die: 27,
      CastSky: 20,
      PowerUp: 16,
      Crouch: 6,
    },
    /** Lado del fotograma original y punto de los pies dentro de él. */
    size: 256,
    feet: { x: 128, y: 136 },
  },
  /** El Custodio con mandoble (`Personaje_2/`). */
  greatsword: {
    clips: { '2hIdle5': 26, '2hWalk': 9, Slash: 12 },
    size: 512,
    feet: { x: 258, y: 263 },
  },
} as const;

export type SheetId = keyof typeof SHEETS;
export type KnightClip = keyof (typeof SHEETS)['knight']['clips'];
export type GreatswordClip = keyof (typeof SHEETS)['greatsword']['clips'];

export type Frame =
  | { sheet: 'knight'; clip: KnightClip; index: number; turn?: number }
  | { sheet: 'greatsword'; clip: GreatswordClip; index: number; turn?: number };

/** Numeración de las hojas: dir1 mira al suroeste y avanza en sentido horario en pantalla. */
export const SHEET_DIRECTION: Readonly<Record<Direction8, number>> = { SW: 1, W: 2, NW: 3, N: 4, NE: 5, E: 6, SE: 7, S: 8 };

/** Nombre del fotograma dentro del atlas. */
export const frameName = (clip: string, direction: Direction8, index: number): string =>
  `${clip}/${SHEET_DIRECTION[direction]}/${index}`;
