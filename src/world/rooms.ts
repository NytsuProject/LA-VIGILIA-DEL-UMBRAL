/**
 * Salas del mapa: lo transitable es su unión; el resto dentro de los límites es muro.
 * Las salas se dan en celdas enteras.
 */
import type { Obstacle } from './CollisionLayer';

export interface CellRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const contains = (rect: CellRect, x: number, y: number): boolean =>
  x >= rect.minX && x < rect.maxX && y >= rect.minY && y < rect.maxY;

export const boundingRect = (rooms: readonly CellRect[]): CellRect => ({
  minX: Math.min(...rooms.map((r) => r.minX)),
  minY: Math.min(...rooms.map((r) => r.minY)),
  maxX: Math.max(...rooms.map((r) => r.maxX)),
  maxY: Math.max(...rooms.map((r) => r.maxY)),
});

/**
 * Cajas de colisión que cubren los muros. Son rectángulos máximos (pueden solaparse): así cada
 * cara recta de un muro pertenece a una sola caja y al deslizar no hay junturas donde engancharse.
 */
export function wallsFromRooms(rooms: readonly CellRect[], cellSize: number): Obstacle[] {
  if (rooms.length === 0) return [];
  const area = boundingRect(rooms);
  const floor = (x: number, y: number): boolean => rooms.some((room) => contains(room, x, y));
  const solid = (x: number, y: number): boolean => contains(area, x, y) && !floor(x, y);
  const rowSolid = (y: number, from: number, to: number): boolean => {
    for (let x = from; x < to; x += 1) if (!solid(x, y)) return false;
    return true;
  };
  const columnSolid = (x: number, from: number, to: number): boolean => {
    for (let y = from; y < to; y += 1) if (!solid(x, y)) return false;
    return true;
  };

  const grow = (x: number, y: number, wideFirst: boolean): CellRect => {
    const rect = { minX: x, minY: y, maxX: x + 1, maxY: y + 1 };
    const widen = (): void => {
      while (columnSolid(rect.minX - 1, rect.minY, rect.maxY)) rect.minX -= 1;
      while (columnSolid(rect.maxX, rect.minY, rect.maxY)) rect.maxX += 1;
    };
    const lengthen = (): void => {
      while (rowSolid(rect.minY - 1, rect.minX, rect.maxX)) rect.minY -= 1;
      while (rowSolid(rect.maxY, rect.minX, rect.maxX)) rect.maxY += 1;
    };
    if (wideFirst) {
      widen();
      lengthen();
    } else {
      lengthen();
      widen();
    }
    return rect;
  };

  const found = new Map<string, CellRect>();
  for (let y = area.minY; y < area.maxY; y += 1) {
    for (let x = area.minX; x < area.maxX; x += 1) {
      // Solo interesan los muros que dan a una sala.
      const faces = solid(x, y) && (floor(x - 1, y) || floor(x + 1, y) || floor(x, y - 1) || floor(x, y + 1));
      if (!faces) continue;
      for (const wideFirst of [true, false]) {
        const rect = grow(x, y, wideFirst);
        found.set(`${rect.minX},${rect.minY},${rect.maxX},${rect.maxY}`, rect);
      }
    }
  }

  const rects = [...found.values()];
  const inside = (a: CellRect, b: CellRect): boolean => a.minX >= b.minX && a.minY >= b.minY && a.maxX <= b.maxX && a.maxY <= b.maxY;
  return rects
    .filter((rect) => !rects.some((other) => other !== rect && inside(rect, other)))
    .map((rect, index) => ({
      kind: 'box',
      id: `muro-${index}`,
      minX: rect.minX * cellSize,
      minY: rect.minY * cellSize,
      maxX: rect.maxX * cellSize,
      maxY: rect.maxY * cellSize,
      wall: true,
    }));
}
