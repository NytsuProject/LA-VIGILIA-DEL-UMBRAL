/**
 * Rutas sencillas (A* sobre una rejilla fina) para que los guardias doblen esquinas y crucen
 * puertas. Solo se usa cuando hay un muro en medio; las columnas sueltas las rodea la dirección
 * por tangentes de `ai/steering`.
 */
import type { Vec2 } from '../core/math';
import { overlapsObstacle, segmentBlocked, type Bounds, type Obstacle } from './CollisionLayer';

const NEIGHBOURS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

export class NavGrid {
  private readonly cols: number;
  private readonly rows: number;
  private free: Uint8Array | null = null;
  private readonly cache = new Map<number, number[]>();

  constructor(
    private readonly bounds: Bounds,
    private readonly obstacles: () => readonly Obstacle[],
    private readonly radius: number,
    private readonly step: number,
  ) {
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / step);
    this.rows = Math.ceil((bounds.maxY - bounds.minY) / step);
  }

  /** Los obstáculos han cambiado (portón). */
  invalidate(): void {
    this.free = null;
    this.cache.clear();
  }

  /** Punto al que caminar para llegar a `to`; null si no hay muros en medio o no hay camino. */
  next(from: Vec2, to: Vec2): Vec2 | null {
    const walls = this.obstacles().filter((obstacle) => obstacle.kind === 'box' && obstacle.wall);
    const clear = (a: Vec2, b: Vec2): boolean => !segmentBlocked(a, b, walls, this.radius - 2);
    if (clear(from, to)) return null;
    const start = this.nearestFree(from);
    const goal = this.nearestFree(to);
    if (start === null || goal === null) return null;
    const key = start * this.cols * this.rows + goal;
    let path = this.cache.get(key);
    if (!path) {
      path = this.search(start, goal);
      if (this.cache.size > 512) this.cache.clear();
      this.cache.set(key, path);
    }
    // El punto más lejano del camino al que se llega en línea recta.
    for (let i = path.length - 1; i >= 0; i -= 1) {
      const point = this.center(path[i]!);
      if (clear(from, point)) return point;
    }
    return path.length > 0 ? this.center(path[0]!) : null;
  }

  private center(index: number): Vec2 {
    return {
      x: this.bounds.minX + ((index % this.cols) + 0.5) * this.step,
      y: this.bounds.minY + (Math.floor(index / this.cols) + 0.5) * this.step,
    };
  }

  private grid(): Uint8Array {
    if (this.free) return this.free;
    const obstacles = this.obstacles();
    this.free = new Uint8Array(this.cols * this.rows);
    for (let index = 0; index < this.free.length; index += 1) {
      const point = this.center(index);
      this.free[index] = obstacles.some((obstacle) => overlapsObstacle(point, this.radius, obstacle)) ? 0 : 1;
    }
    return this.free;
  }

  private nearestFree(pos: Vec2): number | null {
    const free = this.grid();
    const cx = Math.floor((pos.x - this.bounds.minX) / this.step);
    const cy = Math.floor((pos.y - this.bounds.minY) / this.step);
    let best: number | null = null;
    let bestDistance = Infinity;
    for (let ring = 0; ring <= 2 && best === null; ring += 1) {
      for (let y = cy - ring; y <= cy + ring; y += 1) {
        for (let x = cx - ring; x <= cx + ring; x += 1) {
          if (x < 0 || y < 0 || x >= this.cols || y >= this.rows || !free[y * this.cols + x]) continue;
          const point = this.center(y * this.cols + x);
          const distance = Math.hypot(point.x - pos.x, point.y - pos.y);
          if (distance < bestDistance) {
            best = y * this.cols + x;
            bestDistance = distance;
          }
        }
      }
    }
    return best;
  }

  /** A*: índices desde el siguiente a `start` hasta `goal`; vacío si no hay camino. */
  private search(start: number, goal: number): number[] {
    const free = this.grid();
    const { cols, rows } = this;
    const cost = new Float64Array(free.length).fill(Infinity);
    const from = new Int32Array(free.length).fill(-1);
    const heuristic = (index: number): number => {
      const dx = Math.abs((index % cols) - (goal % cols));
      const dy = Math.abs(Math.floor(index / cols) - Math.floor(goal / cols));
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    const open = new Heap();
    cost[start] = 0;
    open.push(start, heuristic(start));
    while (open.size > 0) {
      const current = open.pop();
      if (current === goal) break;
      const x = current % cols;
      const y = Math.floor(current / cols);
      for (const [dx, dy, length] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !free[ny * cols + nx]) continue;
        // Sin atajar por las esquinas.
        if (dx !== 0 && dy !== 0 && (!free[y * cols + nx] || !free[ny * cols + x])) continue;
        const next = ny * cols + nx;
        const total = cost[current]! + length;
        if (total >= cost[next]!) continue;
        cost[next] = total;
        from[next] = current;
        open.push(next, total + heuristic(next));
      }
    }
    if (from[goal] === -1) return [];
    const path: number[] = [];
    for (let node = goal; node !== start && node !== -1; node = from[node]!) path.push(node);
    return path.reverse();
  }
}

/** Montículo mínimo por prioridad. */
class Heap {
  private readonly items: { value: number; priority: number }[] = [];

  get size(): number {
    return this.items.length;
  }

  push(value: number, priority: number): void {
    const items = this.items;
    items.push({ value, priority });
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent]!.priority <= items[index]!.priority) break;
      [items[parent], items[index]] = [items[index]!, items[parent]!];
      index = parent;
    }
  }

  pop(): number {
    const items = this.items;
    const top = items[0]!;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < items.length && items[left]!.priority < items[smallest]!.priority) smallest = left;
        if (right < items.length && items[right]!.priority < items[smallest]!.priority) smallest = right;
        if (smallest === index) break;
        [items[smallest], items[index]] = [items[index]!, items[smallest]!];
        index = smallest;
      }
    }
    return top.value;
  }
}
