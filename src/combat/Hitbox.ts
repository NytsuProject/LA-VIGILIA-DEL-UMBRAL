/** Hitbox sectorial en el plano del suelo (alcance + arco). */
import { angleDelta, angleOf, distance, fromAngle, sub, type Vec2 } from '../core/math';
import type { Hurtbox } from './Hurtbox';

export interface Hitbox {
  origin: Vec2;
  /** Vector unitario en coordenadas de mundo. */
  direction: Vec2;
  reach: number;
  arcRad: number;
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2)) : 0;
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/** ¿El sector toca el círculo de la hurtbox? */
export function hitboxOverlaps(hit: Hitbox, hurt: Hurtbox): boolean {
  const toTarget = sub(hurt.center, hit.origin);
  const dist = distance(hurt.center, hit.origin);
  if (dist <= hurt.radius) return true;
  if (dist > hit.reach + hurt.radius) return false;

  const half = hit.arcRad / 2;
  const facing = angleOf(hit.direction);
  if (Math.abs(angleDelta(facing, angleOf(toTarget))) <= half) return true;

  // Fuera del arco: comprobar los dos bordes rectos del sector.
  for (const side of [-half, half]) {
    const edge = fromAngle(facing + side);
    const end = { x: hit.origin.x + edge.x * hit.reach, y: hit.origin.y + edge.y * hit.reach };
    if (distanceToSegment(hurt.center, hit.origin, end) <= hurt.radius) return true;
  }
  return false;
}
