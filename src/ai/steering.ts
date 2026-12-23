/** Evitación de obstáculos por tangentes: suficiente para una arena pequeña y depurable. */
import { cross, distance, dot, normalize, sub, type Vec2 } from '../core/math';
import { obstacleCircle, segmentBlocked, type Obstacle } from '../world/CollisionLayer';

const CLEARANCE = 8;

/** Dirección unitaria para avanzar de `from` a `to` rodeando el primer obstáculo en medio. */
export function steerTowards(from: Vec2, to: Vec2, radius: number, obstacles: readonly Obstacle[]): Vec2 {
  const direct = normalize(sub(to, from));
  // Los muros no se rodean por tangentes (de eso se ocupa la ruta); la colisión desliza sobre ellos.
  const blocking = obstacles
    .filter((obstacle) => !(obstacle.kind === 'box' && obstacle.wall))
    .filter((obstacle) => segmentBlocked(from, to, [obstacle], radius))
    .map((obstacle) => obstacleCircle(obstacle))
    .sort((a, b) => distance(from, a) - distance(from, b));
  const first = blocking[0];
  if (!first) return direct;

  const perpendicular = { x: -direct.y, y: direct.x };
  // Si el obstáculo cae del lado de la perpendicular, se rodea por el contrario.
  const side = cross(direct, sub(first, from)) > 0 ? -1 : 1;
  const offset = first.r + radius + CLEARANCE;
  const waypoint = { x: first.x + perpendicular.x * side * offset, y: first.y + perpendicular.y * side * offset };
  const steer = normalize(sub(waypoint, from));
  // Nunca retroceder por completo respecto al objetivo.
  return dot(steer, direct) > -0.5 ? steer : direct;
}
