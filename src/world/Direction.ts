/** Ocho sectores en espacio de PANTALLA (N = arriba) y selección de facing para sprites. */
import { radToDeg, type Vec2 } from '../core/math';

/** Ordenados por ángulo de pantalla (y hacia abajo), empezando en Este. */
export const DIRECTIONS8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'] as const;
export type Direction8 = (typeof DIRECTIONS8)[number];
export type Cardinal = 'N' | 'E' | 'S' | 'W';

const CARDINAL_ANGLE: Record<Cardinal, number> = { E: 0, S: 90, W: 180, N: 270 };

const screenDegrees = (v: Vec2): number => (radToDeg(Math.atan2(v.y, v.x)) + 360) % 360;
const degreeDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

export function sectorFromScreenVector(v: Vec2): Direction8 {
  const index = Math.round(screenDegrees(v) / 45) % 8;
  return DIRECTIONS8[index] ?? 'S';
}

/**
 * Sector de ocho direcciones con histéresis: el anterior se conserva hasta rebasar su borde en
 * `hysteresisDeg`, así el cursor en una frontera no hace parpadear el sprite.
 */
export function sectorFor(screenVector: Vec2, previous: Direction8, hysteresisDeg = 4): Direction8 {
  if (screenVector.x === 0 && screenVector.y === 0) return previous;
  const centre = DIRECTIONS8.indexOf(previous) * 45;
  if (degreeDistance(screenDegrees(screenVector), centre) <= 22.5 + hysteresisDeg) return previous;
  return sectorFromScreenVector(screenVector);
}

/**
 * Cardinal más cercano para sprites sin diagonales (nunca se espeja).
 * En empates exactos (diagonales del teclado) o cerca del límite conserva el anterior.
 */
export function cardinalFor(screenVector: Vec2, previous: Cardinal, hysteresisDeg = 5): Cardinal {
  if (screenVector.x === 0 && screenVector.y === 0) return previous;
  const angle = screenDegrees(screenVector);
  if (degreeDistance(angle, CARDINAL_ANGLE[previous]) <= 45 + hysteresisDeg) return previous;

  let best: Cardinal = 'E';
  // En un empate entre dos candidatos nuevos se prefiere el perfil (E/W).
  for (const candidate of ['W', 'S', 'N'] as const) {
    if (degreeDistance(angle, CARDINAL_ANGLE[candidate]) < degreeDistance(angle, CARDINAL_ANGLE[best]) - 1e-6) {
      best = candidate;
    }
  }
  return best;
}
