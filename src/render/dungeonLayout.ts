/**
 * Dónde va cada losa, muro y canto de la exploración. Lógica pura (sin Phaser) para probarla.
 *
 * El mapa se divide en bloques de 2 × 2 casillas (un tile de la mazmorra). En rejilla, x crece
 * hacia abajo-derecha e y hacia abajo-izquierda: los muros van en los bordes oeste y norte (los
 * del fondo) y los delanteros solo tienen un canto, para no tapar a nadie.
 */
import type { Vec2 } from '../core/math';
import { contains, type CellRect } from '../world/rooms';

export interface Placement {
  /** Vértice superior del bloque (casillas). */
  x: number;
  y: number;
  frame: string;
}

export interface Edge {
  from: Vec2;
  to: Vec2;
}

export interface DungeonLayout {
  floors: Placement[];
  walls: Placement[];
  curbs: Edge[];
}

export interface SceneryCell {
  frame: string;
  cell: Vec2;
}

const BLOCK = 2;

/** Número estable por bloque, para variar sin que se note un patrón. */
function scatter(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const floorFrame = (x: number, y: number): string => (scatter(x, y) % 9 < 2 ? 'tile_01b' : 'tile_01a');

function wallFrame(x: number, y: number, side: 'w' | 'n'): string {
  const roll = scatter(x + (side === 'w' ? 101 : 0), y) % 12;
  return `${roll === 0 ? 'tile_02d' : roll < 3 ? 'tile_02b' : 'tile_02a'}_wall_${side}`;
}

/**
 * `skip` es la sala que dibuja otro (la del jefe): cuenta como suelo al mirar los vecinos, pero no
 * se le pone nada. Las piezas `tile_*` del mapa sustituyen la losa o el muro de su bloque.
 */
export function dungeonLayout(rooms: readonly CellRect[], skip: CellRect | null, scenery: readonly SceneryCell[]): DungeonLayout {
  const key = (x: number, y: number): string => `${x},${y}`;
  const blocks = new Map<string, Vec2>();
  for (const room of rooms) {
    for (let y = room.minY; y < room.maxY; y += BLOCK) {
      for (let x = room.minX; x < room.maxX; x += BLOCK) blocks.set(key(x, y), { x, y });
    }
  }
  const walkable = (x: number, y: number): boolean => blocks.has(key(x, y));

  const floorOverride = new Map<string, string>();
  const wallOverride = new Map<string, string>();
  for (const { frame, cell } of scenery) {
    if (!frame.startsWith('tile_')) continue;
    const at = key(Math.round(cell.x), Math.round(cell.y));
    const side = /_wall_([wn])$/.exec(frame)?.[1];
    if (side) wallOverride.set(`${at},${side}`, frame);
    else floorOverride.set(at, frame);
  }

  const layout: DungeonLayout = { floors: [], walls: [], curbs: [] };
  const ordered = [...blocks.values()].sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
  for (const { x, y } of ordered) {
    if (skip && contains(skip, x, y)) continue;
    layout.floors.push({ x, y, frame: floorOverride.get(key(x, y)) ?? floorFrame(x, y) });

    const west = !walkable(x - BLOCK, y);
    const north = !walkable(x, y - BLOCK);
    const westFrame = wallOverride.get(`${key(x, y)},w`);
    const northFrame = wallOverride.get(`${key(x, y)},n`);
    if (west && north && !westFrame && !northFrame) layout.walls.push({ x, y, frame: 'tile_04a_wall' });
    else {
      if (west) layout.walls.push({ x, y, frame: westFrame ?? wallFrame(x, y, 'w') });
      if (north) layout.walls.push({ x, y, frame: northFrame ?? wallFrame(x, y, 'n') });
    }
    if (!walkable(x, y + BLOCK)) layout.curbs.push({ from: { x, y: y + BLOCK }, to: { x: x + BLOCK, y: y + BLOCK } });
    if (!walkable(x + BLOCK, y)) layout.curbs.push({ from: { x: x + BLOCK, y: y + BLOCK }, to: { x: x + BLOCK, y } });
  }
  return layout;
}
