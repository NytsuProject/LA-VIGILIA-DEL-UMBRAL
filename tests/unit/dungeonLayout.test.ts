import { describe, expect, it } from 'vitest';
import { dungeonLayout } from '../../src/render/dungeonLayout';
import { worldToGrid } from '../../src/world/IsometricCoordinates';
import { contains } from '../../src/world/rooms';
import { loadArena } from '../support/simHarness';

const arena = loadArena();
const bossCell = worldToGrid(arena.enemySpawn);
const bossRoom = arena.rooms.find((room) => contains(room, bossCell.x, bossCell.y))!;
const scenery = arena.scenery.map((s) => ({ frame: s.frame, cell: worldToGrid(s.world) }));
const layout = dungeonLayout(arena.rooms, bossRoom, scenery);
const wallsAt = (x: number, y: number): string[] => layout.walls.filter((w) => w.x === x && w.y === y).map((w) => w.frame);

describe('distribución de la mazmorra', () => {
  it('pone losas en todas las salas menos en la del jefe, sin repetir bloque', () => {
    const blocks = arena.rooms
      .filter((room) => room !== bossRoom)
      .reduce((total, room) => total + ((room.maxX - room.minX) * (room.maxY - room.minY)) / 4, 0);
    expect(layout.floors).toHaveLength(blocks);
    expect(new Set(layout.floors.map((f) => `${f.x},${f.y}`)).size).toBe(blocks);
    for (const { x, y } of layout.floors) expect(contains(bossRoom, x, y)).toBe(false);
  });

  it('levanta muro solo en los bordes del fondo sin sala detrás y canto en los delanteros', () => {
    // El umbral da a la sala del jefe: por ese lado no hay muro.
    expect(wallsAt(7, 13).some((frame) => frame.endsWith('_wall_n'))).toBe(false);
    expect(wallsAt(7, 13).some((frame) => frame.endsWith('_wall_w'))).toBe(true);
    // Interior del claustro: ni muro ni canto.
    expect(wallsAt(19, 19)).toEqual([]);
    // Fondo de la portería, abajo del todo: canto delantero.
    expect(layout.curbs.some((edge) => edge.from.y === 35 && edge.to.y === 35)).toBe(true);
  });

  it('respeta las piezas que fija el mapa', () => {
    expect(layout.floors.find((f) => f.x === 19 && f.y === 19)?.frame).toBe('tile_01c');
    expect(wallsAt(15, 31)).toContain('tile_02e_wall_w');
    expect(wallsAt(31, 15)).toContain('tile_02c_wall_n');
  });
});
