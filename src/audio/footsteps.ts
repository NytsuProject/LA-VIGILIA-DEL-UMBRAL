/** Pisadas del Custodio a partir de su animación de marcha: una cada vez que apoya un pie. */
import { SHEETS } from '../animation/spec';

/** Fotogramas de `2hWalk` (de 9) en los que un pie toca el suelo. */
export const FOOTFALL_FRAMES: readonly number[] = [3, 8];
/** Desplazamiento por paso de simulación por debajo del cual se considera parado (px). */
const MIN_MOVE_PX = 0.2;

export class FootstepTracker {
  private previous: number | null = null;

  step(clip: string, frame: number, movedPx: number): boolean {
    if (clip !== '2hWalk' || movedPx < MIN_MOVE_PX) {
      this.previous = null;
      return false;
    }
    const landed = this.previous !== null && passedFootfall(this.previous, frame);
    this.previous = frame;
    return landed;
  }
}

/**
 * ¿Entre dos fotogramas dibujados hubo un apoyo? A pocos FPS se saltan fotogramas, y al recular
 * el ciclo va al revés: se mira el camino más corto entre ambos.
 */
function passedFootfall(from: number, to: number): boolean {
  const count = SHEETS.greatsword.clips['2hWalk'];
  const ahead = (to - from + count) % count;
  const direction = ahead <= count / 2 ? 1 : -1;
  const steps = direction === 1 ? ahead : count - ahead;
  for (let k = 1; k <= steps; k += 1) {
    if (FOOTFALL_FRAMES.includes((from + direction * k + count) % count)) return true;
  }
  return false;
}

/** Cerca suena entero; lejos, más flojo, para situar al jefe sin verlo. */
export const footstepGain = (distancePx: number): number => Math.min(1, Math.max(0.3, 1.2 - distancePx / 600));
