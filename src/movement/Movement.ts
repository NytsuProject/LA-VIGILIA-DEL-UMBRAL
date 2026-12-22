/**
 * Convierte la entrada de pantalla en movimiento sobre el plano lógico.
 *
 * - La DIRECCIÓN es la que se ve en pantalla (W = arriba, W+D = 45° en pantalla).
 * - La VELOCIDAD es uniforme sobre el suelo ('ground'), por lo que alcances, esquivas y
 *   velocidad no dependen de la dirección. Con 'screen' sería uniforme en píxeles de pantalla.
 */
import { add, clamp, length, normalize, scale, sub, ZERO, type Vec2 } from '../core/math';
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

/** Acerca `current` a `target` como máximo `maxDelta` (px/s). */
export function approach(current: Vec2, target: Vec2, maxDelta: number): Vec2 {
  const delta = sub(target, current);
  const gap = length(delta);
  return gap <= maxDelta || gap < 1e-9 ? target : add(current, scale(delta, maxDelta / gap));
}

export interface LocomotionRates {
  walkSpeed: number;
  accel: number;
  decel: number;
  sprintAccel: number;
  sprintDecel: number;
}

/**
 * Aceleración (px/s²) según la maniobra: arrancar, pasar a correr, dejar de correr,
 * girar, invertir o frenar. Girar y frenar son rápidos para no perder respuesta.
 */
export function locomotionRate(current: Vec2, target: Vec2, rates: LocomotionRates): number {
  const speed = length(current);
  const goal = length(target);
  const walk = rates.walkSpeed + 0.5;
  if (goal < 1e-6 || current.x * target.x + current.y * target.y < 0) return rates.decel;
  if (goal > speed + 0.5) return goal > walk && speed >= rates.walkSpeed - 0.5 ? rates.sprintAccel : rates.accel;
  if (speed > walk && goal <= walk) return rates.sprintDecel;
  return rates.decel;
}

/** Ease-out cuadrático: fracción de la distancia recorrida en la fracción `t` de la duración. */
export const easeOutQuad = (t: number): number => {
  const c = clamp(t, 0, 1);
  return 1 - (1 - c) * (1 - c);
};

/** Avance de la esquiva: mezcla de velocidad constante y ease-out (termina en movimiento). */
export const rollProgress = (t: number, easeOut: number): number =>
  (1 - easeOut) * clamp(t, 0, 1) + easeOut * easeOutQuad(t);
