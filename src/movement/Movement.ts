/**
 * Convierte la entrada de pantalla en movimiento sobre el plano lógico.
 *
 * - La DIRECCIÓN es la que se ve en pantalla (W = arriba, W+D = 45° en pantalla).
 * - La VELOCIDAD es uniforme sobre el suelo ('ground'), por lo que alcances, esquivas y
 *   velocidad no dependen de la dirección. Con 'screen' sería uniforme en píxeles de pantalla.
 */
import { length, normalize, scale, ZERO, type Vec2 } from '../core/math';
import { groundToWorld, TILE_HEIGHT, TILE_WIDTH } from '../world/IsometricCoordinates';

/** Acortamiento vertical de la proyección 2:1. */
export const VERTICAL_FORESHORTENING = TILE_HEIGHT / TILE_WIDTH;

/** Dirección unitaria en el mundo para una dirección de pantalla. ZERO si no hay entrada. */
export function screenDirectionToWorld(screen: Vec2): Vec2 {
  if (length(screen) < 1e-9) return ZERO;
  const unit = normalize(screen);
  return groundToWorld(normalize({ x: unit.x, y: unit.y / VERTICAL_FORESHORTENING }));
}

/** Velocidad en unidades de mundo por segundo. */
export function movementVelocity(screenInput: Vec2, speed: number, space: 'ground' | 'screen'): Vec2 {
  if (length(screenInput) < 1e-9) return ZERO;
  if (space === 'ground') return scale(screenDirectionToWorld(screenInput), speed);
  const screenVelocity = scale(normalize(screenInput), speed);
  return groundToWorld({ x: screenVelocity.x, y: screenVelocity.y / VERTICAL_FORESHORTENING });
}

/** Ease-out cuadrático: fracción de la distancia recorrida en la fracción `t` de la duración. */
export const easeOutQuad = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) * (1 - c);
};
