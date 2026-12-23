/**
 * Áreas de daño en el plano del suelo. El jugador usa sectores; los enemigos, además, franjas
 * rectas y círculos (ver `enemyArea`).
 */
import { add, angleDelta, angleOf, clamp, cross, degToRad, distance, dot, fromAngle, normalize, scale, sub, type Vec2 } from '../core/math';
import type { EnemyShape } from '../data/types';
import type { Hurtbox } from './Hurtbox';

export interface SectorHitbox {
  kind?: 'sector';
  origin: Vec2;
  /** Vector unitario en coordenadas de mundo. */
  direction: Vec2;
  reach: number;
  arcRad: number;
}

export interface LineHitbox {
  kind: 'line';
  origin: Vec2;
  direction: Vec2;
  length: number;
  width: number;
}

export interface CircleHitbox {
  kind: 'circle';
  /** Centro del círculo. */
  origin: Vec2;
  radius: number;
}

export type Hitbox = SectorHitbox | LineHitbox | CircleHitbox;

/**
 * Área de un ataque enemigo, fijada al empezar su aviso: ya no cambia aunque el atacante o el
 * objetivo se muevan. `source` es desde donde sale el golpe (para la oclusión por obstáculos).
 */
export function enemyArea(
  shape: EnemyShape,
  origin: Vec2,
  facing: Vec2,
  target: Vec2,
  /** Largo efectivo de una franja que topa con un obstáculo. */
  lineLength?: number,
): { area: Hitbox; source: Vec2 } {
  const direction = normalize(facing);
  switch (shape.kind) {
    case 'sector':
      return { area: { kind: 'sector', origin, direction, reach: shape.reach, arcRad: degToRad(shape.arcDeg) }, source: origin };
    case 'line':
      return { area: { kind: 'line', origin, direction, length: lineLength ?? shape.length, width: shape.width }, source: origin };
    case 'circle':
      return { area: { kind: 'circle', origin: add(origin, scale(direction, shape.offset)), radius: shape.radius }, source: origin };
    case 'target': {
      const far = distance(origin, target);
      const centre = far > shape.maxDistance ? add(origin, scale(normalize(sub(target, origin)), shape.maxDistance)) : target;
      return { area: { kind: 'circle', origin: centre, radius: shape.radius }, source: centre };
    }
  }
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 > 0 ? clamp(dot(sub(p, a), ab) / len2, 0, 1) : 0;
  return distance(p, add(a, scale(ab, t)));
}

/** ¿El área toca el círculo de la hurtbox? */
export function hitboxOverlaps(hit: Hitbox, hurt: Hurtbox): boolean {
  switch (hit.kind) {
    case 'circle':
      return distance(hurt.center, hit.origin) <= hit.radius + hurt.radius;
    case 'line': {
      const rel = sub(hurt.center, hit.origin);
      const forward = dot(rel, hit.direction);
      const side = cross(hit.direction, rel);
      const half = hit.width / 2;
      return Math.hypot(forward - clamp(forward, 0, hit.length), side - clamp(side, -half, half)) <= hurt.radius;
    }
    default:
      return sectorOverlaps(hit, hurt);
  }
}

function sectorOverlaps(hit: SectorHitbox, hurt: Hurtbox): boolean {
  const toTarget = sub(hurt.center, hit.origin);
  const dist = distance(hurt.center, hit.origin);
  if (dist <= hurt.radius) return true;
  if (dist > hit.reach + hurt.radius) return false;

  const half = hit.arcRad / 2;
  const facing = angleOf(hit.direction);
  if (Math.abs(angleDelta(facing, angleOf(toTarget))) <= half) return true;

  // Fuera del arco: comprobar los dos bordes rectos del sector.
  for (const side of [-half, half]) {
    const end = add(hit.origin, scale(fromAngle(facing + side), hit.reach));
    if (distanceToSegment(hurt.center, hit.origin, end) <= hurt.radius) return true;
  }
  return false;
}
