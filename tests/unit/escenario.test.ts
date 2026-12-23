import { describe, expect, it } from 'vitest';
import {
  atriumOf,
  DOOR_PITCH,
  layoutEscenario,
  layoutFloor,
  WALL_FACE,
  WALL_PITCH,
  WALL_TAIL,
  type SlabChoice,
  type WallPiece,
} from '../../src/render/escenarioLayout';
import { loadArena } from '../support/simHarness';

const arena = atriumOf(loadArena());
const layout = layoutEscenario(arena);
const side = (name: WallPiece['side']): WallPiece[] => layout.walls.filter((piece) => piece.side === name);
const along = (piece: WallPiece): number => (piece.side === 'west' ? piece.at.y : piece.at.x);
const id = ({ sheet, quadrant }: SlabChoice): string => `${sheet}:${quadrant}`;

describe('colocación de las ilustraciones del escenario', () => {
  it('cubre los dos muros del fondo sin huecos, de lejos a cerca y con un remate en cada extremo', () => {
    const west = side('west');
    const north = side('north');
    for (const pieces of [west, north]) {
      const positions = pieces.map(along);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      expect(positions[0]).toBe(WALL_FACE);
      // El remate llega justo al borde delantero del suelo.
      expect(positions.at(-1)! + WALL_PITCH + WALL_TAIL).toBeCloseTo(arena.width);
      expect(pieces.filter((piece) => piece.end)).toEqual([pieces.at(-1)]);
    }
    const spacing = (pieces: WallPiece[]): number[] => pieces.slice(1).map((piece, k) => along(piece) - along(pieces[k]!));
    for (const gap of spacing(west)) expect(gap).toBeLessThanOrEqual(WALL_PITCH);
    // En el norte, el único salto mayor que un tramo es el del portón.
    expect(spacing(north).filter((gap) => gap > WALL_PITCH)).toHaveLength(1);
  });

  it('usa el muro roto donde el mapa tiene muro roto', () => {
    expect(layout.walls.some((piece) => piece.kind === 'broken')).toBe(true);
    expect(layout.walls.some((piece) => piece.kind === 'intact')).toBe(true);
    expect(arena.walls.find((t) => t.i === 0 && t.j === 1)?.key).toBe('env_atrium_wall_low');
    expect(side('west')[0]?.kind).toBe('intact');
  });

  it('pone el portón en el hueco del muro norte, enlazado con los dos tramos', () => {
    const { from, to } = layout.door!;
    const gap = Array.from({ length: arena.width }, (_, i) => i).filter((i) => !arena.walls.some((t) => t.j === 0 && t.i === i));
    const centre = (gap[0]! + gap.at(-1)! + 1) / 2;
    expect(to.x - from.x).toBeCloseTo(DOOR_PITCH);
    expect(Math.abs((from.x + to.x) / 2 - centre)).toBeLessThan(0.25);
    const north = side('north').map(along);
    expect(north.filter((x) => x < from.x).at(-1)! + WALL_PITCH).toBeGreaterThanOrEqual(from.x);
    expect(north.find((x) => x > from.x)).toBeCloseTo(to.x);
  });

  it('deja los muñones en sus celdas y la placa en un paño intacto del muro oeste', () => {
    expect(layout.buttresses).toEqual([
      { side: 'north', i: 6, j: 1 },
      { side: 'west', i: 1, j: 6 },
    ]);
    const spot = layout.inscription!;
    expect(spot.x).toBeLessThan(WALL_FACE);
    const west = side('west');
    const bay = west.findIndex((piece, k) => piece.at.y < spot.y && spot.y < (west[k + 1]?.at.y ?? 0));
    expect(west[bay]?.kind).toBe('intact');
  });

  const floor = layoutFloor(arena, new Set(['1,2']));
  const slabAt = (i: number, j: number): string => id(floor.get(`${i},${j}`)!);

  it('en el borde delantero solo usa losas que tienen el canto dibujado', () => {
    expect(floor.size).toBe(arena.ground.length);
    for (const tile of arena.ground) {
      const south = tile.j === arena.height - 1;
      const east = tile.i === arena.width - 1;
      if (!south && !east) continue;
      const { sheet, quadrant } = floor.get(`${tile.i},${tile.j}`)!;
      expect(sheet).not.toBe(1);
      if (south) expect(['left', 'bottom']).toContain(quadrant);
      if (east) expect(['right', 'bottom']).toContain(quadrant);
    }
  });

  it('no repite losa en casillas contiguas, marca el escombro y reparte siempre igual', () => {
    for (const { i, j } of arena.ground) {
      if (i > 0) expect(slabAt(i, j)).not.toBe(slabAt(i - 1, j));
      if (j > 0) expect(slabAt(i, j)).not.toBe(slabAt(i, j - 1));
    }
    expect(slabAt(1, 2)).toBe('1:right');
    expect(layoutFloor(arena, new Set(['1,2']))).toEqual(floor);
  });
});
