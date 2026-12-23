/** Suelo y muros de la zona de exploración (lógica pura de render/levelLayout). */
import { describe, expect, it } from 'vitest';
import { WALL_PITCH } from '../../src/render/escenarioLayout';
import { levelLayout, LOW_FACE, PARAPET_LENGTHS, type EdgeRun } from '../../src/render/levelLayout';
import { worldToGrid } from '../../src/world/IsometricCoordinates';
import { contains } from '../../src/world/rooms';
import { loadArena } from '../support/simHarness';

const arena = loadArena();
const bossCell = worldToGrid(arena.enemySpawn);
const bossRoom = arena.rooms.find((room) => contains(room, bossCell.x, bossCell.y))!;
const layout = levelLayout(arena.rooms, bossRoom);
const floor = (i: number, j: number): boolean => arena.rooms.some((room) => contains(room, i, j));

describe('distribución del nivel', () => {
  it('pone suelo en cada casilla de las salas menos la del jefe, que tiene su propio arte', () => {
    expect(bossRoom.sector).toBe('G');
    const rooms = arena.rooms.filter((room) => room !== bossRoom);
    expect(layout.floors.map((f) => f.room.name)).toEqual(rooms.map((room) => room.name));
    const cells = layout.floors.flatMap((f) => f.tiles.map((t) => `${t.i},${t.j}`));
    expect(new Set(cells).size).toBe(cells.length);
    expect(cells.length).toBe(rooms.reduce((sum, r) => sum + (r.maxX - r.minX) * (r.maxY - r.minY), 0));
    for (const { tiles } of layout.floors) {
      for (const { i, j, south, east } of tiles) {
        expect(south).toBe(!floor(i, j + 1));
        expect(east).toBe(!floor(i + 1, j));
      }
    }
  });

  it('cada borde del fondo sin suelo detrás tiene muro, y ninguno tapa un paso', () => {
    for (const edge of layout.runs) {
      for (let k = edge.from; k < edge.to; k += 1) {
        const behind = edge.side === 'north' ? floor(k, edge.line - 1) : floor(edge.line - 1, k);
        expect(behind, `${edge.room} ${edge.side} ${k}`).toBe(false);
      }
    }
    for (const room of arena.rooms.filter((r) => r !== bossRoom)) {
      for (const side of ['north', 'west'] as const) {
        const [start, end, line] = side === 'north' ? [room.minX, room.maxX, room.minY] : [room.minY, room.maxY, room.minX];
        for (let k = start; k < end; k += 1) {
          if (side === 'north' ? floor(k, line - 1) : floor(line - 1, k)) continue;
          const covering = layout.runs.filter((r) => r.room === room.name && r.side === side && k >= r.from && k < r.to);
          expect(covering, `${room.name} ${side} ${k}`).toHaveLength(1);
        }
      }
    }
  });

  const along = (edge: EdgeRun, at: { x: number; y: number }): number => (edge.side === 'north' ? at.x : at.y);
  const lineOf = (edge: EdgeRun, at: { x: number; y: number }): number => (edge.side === 'north' ? at.y : at.x);

  it('los parapetos cubren su tramo sin huecos ni salirse de él', () => {
    let used = 0;
    for (const edge of layout.runs.filter((r) => r.style === 'low')) {
      const pieces = layout.low
        .filter((p) => p.side === edge.side && Math.abs(lineOf(edge, p.at) - (edge.line - LOW_FACE)) < 1e-9)
        .filter((p) => along(edge, p.at) >= edge.from - 1e-9 && along(edge, p.at) < edge.to)
        .sort((a, b) => along(edge, a.at) - along(edge, b.at));
      expect(pieces.length).toBeGreaterThan(0);
      used += pieces.length;
      let reach = edge.from;
      for (const piece of pieces) {
        expect(PARAPET_LENGTHS).toContain(piece.length);
        expect(along(edge, piece.at)).toBeLessThanOrEqual(reach + 1e-9);
        reach = along(edge, piece.at) + piece.length;
        // Puede solapar el pilar vecino, pero nunca invadir el hueco siguiente (salvo tramos de una casilla).
        expect(reach).toBeLessThanOrEqual(edge.to + 1e-9);
      }
      expect(reach).toBeCloseTo(edge.to);
      expect(pieces.filter((p) => p.end)).toEqual([pieces.at(-1)]);
    }
    expect(used).toBe(layout.low.length);
  });

  it('los muros altos solo van donde la sala los pide, de lejos a cerca', () => {
    const tallRooms = arena.rooms.filter((r) => r.north === 'tall' || r.west === 'tall');
    expect(tallRooms.map((r) => r.name).sort()).toEqual(['antesala', 'campanario', 'capitulo', 'porteria']);
    expect(layout.tall.length).toBeGreaterThan(0);
    const depth = layout.tall.map((p) => p.at.x + p.at.y);
    expect(depth).toEqual([...depth].sort((a, b) => a - b));
    // Cada pieza cabe en el borde de una sala que pide muro alto.
    for (const piece of layout.tall) {
      const inside = layout.runs.some(
        (r) => r.style === 'tall' && r.side === piece.side && along(r, piece.at) >= r.from - WALL_PITCH && along(r, piece.at) < r.to,
      );
      expect(inside).toBe(true);
    }
  });
});
