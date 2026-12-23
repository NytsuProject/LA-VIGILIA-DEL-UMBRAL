/** Pisadas del Custodio a partir de su animación de marcha: una por ciclo, cuando apoya el pie. */

/** Fotograma de `walk` (de 4) en el que el pie izquierdo toca el suelo. */
export const FOOTFALL_FRAME = 1;
/** Desplazamiento por paso de simulación por debajo del cual se considera parado (px). */
const MIN_MOVE_PX = 0.2;

export class FootstepTracker {
  private previous: number | null = null;

  step(anim: string, frame: number, movedPx: number): boolean {
    if (anim !== 'walk' || movedPx < MIN_MOVE_PX) {
      this.previous = null;
      return false;
    }
    const landed = frame === FOOTFALL_FRAME && this.previous !== null && this.previous !== FOOTFALL_FRAME;
    this.previous = frame;
    return landed;
  }
}

/** Cerca suena entero; lejos, más flojo, para situar al jefe sin verlo. */
export const footstepGain = (distancePx: number): number => Math.min(1, Math.max(0.3, 1.2 - distancePx / 600));
