/**
 * Colisiones en coordenadas de mundo (plano del suelo), independientes del arte.
 * Los obstáculos alineados con la rejilla son AABB; las columnas/props redondos, círculos.
 */
import { clamp, type Vec2 } from '../core/math';

export type Obstacle =
  | { kind: 'circle'; id: string; x: number; y: number; r: number }
  | { kind: 'box'; id: string; minX: number; minY: number; maxX: number; maxY: number; wall?: boolean };

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function pushOutOfObstacle(pos: Vec2, radius: number, obstacle: Obstacle): Vec2 {
  if (obstacle.kind === 'circle') {
    const dx = pos.x - obstacle.x;
    const dy = pos.y - obstacle.y;
    const reach = radius + obstacle.r;
    // Descarte barato: en un mapa con muchos muros casi todo queda lejos.
    if (dx >= reach || dx <= -reach || dy >= reach || dy <= -reach) return pos;
    const dist = Math.hypot(dx, dy);
    const min = radius + obstacle.r;
    if (dist >= min) return pos;
    if (dist < 1e-6) return { x: obstacle.x + min, y: pos.y };
    return { x: obstacle.x + (dx / dist) * min, y: obstacle.y + (dy / dist) * min };
  }

  const { minX, minY, maxX, maxY } = obstacle;
  if (pos.x <= minX - radius || pos.x >= maxX + radius || pos.y <= minY - radius || pos.y >= maxY + radius) return pos;
  const cx = clamp(pos.x, minX, maxX);
  const cy = clamp(pos.y, minY, maxY);
  const dx = pos.x - cx;
  const dy = pos.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-6) {
    if (dist >= radius) return pos;
    return { x: cx + (dx / dist) * radius, y: cy + (dy / dist) * radius };
  }
  // Centro dentro de la caja: expulsar por el lado más corto.
  const exits = [
    { d: pos.x - obstacle.minX, p: { x: obstacle.minX - radius, y: pos.y } },
    { d: obstacle.maxX - pos.x, p: { x: obstacle.maxX + radius, y: pos.y } },
    { d: pos.y - obstacle.minY, p: { x: pos.x, y: obstacle.minY - radius } },
    { d: obstacle.maxY - pos.y, p: { x: pos.x, y: obstacle.maxY + radius } },
  ].sort((a, b) => a.d - b.d);
  return exits[0]?.p ?? pos;
}

export const clampToBounds = (pos: Vec2, radius: number, bounds: Bounds): Vec2 => ({
  x: clamp(pos.x, bounds.minX + radius, bounds.maxX - radius),
  y: clamp(pos.y, bounds.minY + radius, bounds.maxY - radius),
});

export function resolveCircle(
  pos: Vec2,
  radius: number,
  obstacles: readonly Obstacle[],
  bounds: Bounds,
  iterations = 4,
): Vec2 {
  let current = clampToBounds(pos, radius, bounds);
  for (let i = 0; i < iterations; i += 1) {
    let next = current;
    for (const obstacle of obstacles) next = pushOutOfObstacle(next, radius, obstacle);
    next = clampToBounds(next, radius, bounds);
    if (next.x === current.x && next.y === current.y) return next;
    current = next;
  }
  return current;
}

/** ¿Penetra el círculo en el obstáculo? (con tolerancia). Útil para tests y debug. */
export function overlapsObstacle(pos: Vec2, radius: number, obstacle: Obstacle, tolerance = 0.5): boolean {
  if (obstacle.kind === 'circle') {
    return Math.hypot(pos.x - obstacle.x, pos.y - obstacle.y) < radius + obstacle.r - tolerance;
  }
  const cx = clamp(pos.x, obstacle.minX, obstacle.maxX);
  const cy = clamp(pos.y, obstacle.minY, obstacle.maxY);
  return Math.hypot(pos.x - cx, pos.y - cy) < radius - tolerance;
}

/** Círculo envolvente de un obstáculo (para IA y debug). */
export function obstacleCircle(obstacle: Obstacle): { x: number; y: number; r: number } {
  if (obstacle.kind === 'circle') return { x: obstacle.x, y: obstacle.y, r: obstacle.r };
  return {
    x: (obstacle.minX + obstacle.maxX) / 2,
    y: (obstacle.minY + obstacle.maxY) / 2,
    r: Math.hypot(obstacle.maxX - obstacle.minX, obstacle.maxY - obstacle.minY) / 2,
  };
}

function segmentHitsCircle(a: Vec2, b: Vec2, cx: number, cy: number, r: number): boolean {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  const t = len2 > 0 ? clamp(((cx - a.x) * abx + (cy - a.y) * aby) / len2, 0, 1) : 0;
  return Math.hypot(cx - (a.x + abx * t), cy - (a.y + aby * t)) < r;
}

/** Método de las "slabs" para segmento contra AABB. */
function segmentHitsBox(a: Vec2, b: Vec2, minX: number, minY: number, maxX: number, maxY: number): boolean {
  if ((a.x <= minX && b.x <= minX) || (a.x >= maxX && b.x >= maxX) || (a.y <= minY && b.y <= minY) || (a.y >= maxY && b.y >= maxY)) return false;
  let tMin = 0;
  let tMax = 1;
  for (const [start, delta, lo, hi] of [
    [a.x, b.x - a.x, minX, maxX],
    [a.y, b.y - a.y, minY, maxY],
  ] as const) {
    if (Math.abs(delta) < 1e-9) {
      if (start <= lo || start >= hi) return false;
      continue;
    }
    const t1 = (lo - start) / delta;
    const t2 = (hi - start) / delta;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
    if (tMin >= tMax) return false;
  }
  return true;
}

/** ¿Algún obstáculo (inflado en `inflate`) corta el segmento a–b? */
export function segmentBlocked(a: Vec2, b: Vec2, obstacles: readonly Obstacle[], inflate = 0): boolean {
  return obstacles.some((o) =>
    o.kind === 'circle'
      ? segmentHitsCircle(a, b, o.x, o.y, o.r + inflate)
      : segmentHitsBox(a, b, o.minX - inflate, o.minY - inflate, o.maxX + inflate, o.maxY + inflate),
  );
}

/**
 * Cuánto se puede avanzar desde `from` en `direction` (unitaria), hasta `max`, sin cruzar un
 * obstáculo (inflado en `inflate`) ni salir de la arena.
 */
export function clearDistance(
  from: Vec2,
  direction: Vec2,
  max: number,
  inflate: number,
  obstacles: readonly Obstacle[],
  bounds: Bounds,
): number {
  const within = (value: number, start: number, lo: number, hi: number): boolean =>
    value >= Math.min(lo + inflate, start) && value <= Math.max(hi - inflate, start);
  const free = (travel: number): boolean => {
    const to = { x: from.x + direction.x * travel, y: from.y + direction.y * travel };
    return (
      within(to.x, from.x, bounds.minX, bounds.maxX) &&
      within(to.y, from.y, bounds.minY, bounds.maxY) &&
      !segmentBlocked(from, to, obstacles, inflate)
    );
  };
  if (free(max)) return max;
  let low = 0;
  let high = max;
  for (let i = 0; i < 12; i += 1) {
    const middle = (low + high) / 2;
    if (free(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/** Separa dos actores. `shareA` = fracción del empuje que recibe A. */
export function separateCircles(
  a: Vec2,
  radiusA: number,
  b: Vec2,
  radiusB: number,
  shareA: number,
): [Vec2, Vec2] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const overlap = radiusA + radiusB - dist;
  if (overlap <= 0) return [a, b];
  const nx = dist < 1e-6 ? 1 : dx / dist;
  const ny = dist < 1e-6 ? 0 : dy / dist;
  return [
    { x: a.x - nx * overlap * shareA, y: a.y - ny * overlap * shareA },
    { x: b.x + nx * overlap * (1 - shareA), y: b.y + ny * overlap * (1 - shareA) },
  ];
}
