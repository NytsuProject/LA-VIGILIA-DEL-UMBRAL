import { describe, expect, it } from 'vitest';
import { distance, radToDeg, vec } from '../../src/core/math';
import { movementVelocity, screenDirectionToWorld } from '../../src/movement/Movement';
import { overlapsObstacle, resolveCircle, segmentBlocked, type Obstacle } from '../../src/world/CollisionLayer';
import { cardinalFor, sectorFromScreenVector } from '../../src/world/Direction';
import {
  gridToScreen,
  groundToWorld,
  screenToGrid,
  worldToGround,
  worldToScreen,
} from '../../src/world/IsometricCoordinates';
import { depthForFeet } from '../../src/world/DepthSorter';
import { CHALK_WARDEN_DATA } from '../../src/data';
import { loadArena } from '../support/simHarness';

const INPUTS = [
  vec(1, 0), vec(1, 1), vec(0, 1), vec(-1, 1), vec(-1, 0), vec(-1, -1), vec(0, -1), vec(1, -1),
];

describe('conversión isométrica', () => {
  it('aplica las fórmulas del handoff', () => {
    expect(gridToScreen(vec(3, 1), vec(10, 20))).toEqual({ x: 10 + 2 * 64, y: 20 + 4 * 32 });
  });

  it('grid → screen → grid devuelve el original', () => {
    for (const grid of [vec(0, 0), vec(3.25, 7.5), vec(-2, 11), vec(13.9, 0.1)]) {
      const back = screenToGrid(gridToScreen(grid, vec(640, 100)), vec(640, 100));
      expect(distance(back, grid)).toBeLessThan(1e-9);
    }
  });

  it('el plano de suelo conserva distancias y la pantalla comprime la vertical 2:1', () => {
    const world = vec(30, 40);
    expect(Math.hypot(worldToGround(world).x, worldToGround(world).y)).toBeCloseTo(50);
    expect(worldToScreen(world).x).toBeCloseTo(worldToGround(world).x);
    expect(worldToScreen(world).y).toBeCloseTo(worldToGround(world).y / 2);
    expect(distance(groundToWorld(worldToGround(world)), world)).toBeLessThan(1e-9);
  });
});

describe('movimiento en ocho direcciones', () => {
  it('diagonales y cardinales tienen la misma velocidad sobre el suelo', () => {
    for (const input of INPUTS) {
      const velocity = movementVelocity(input, 180, 'ground');
      expect(Math.hypot(velocity.x, velocity.y)).toBeCloseTo(180);
    }
  });

  it('la dirección es la que se ve en pantalla (diagonal a 45°)', () => {
    for (const input of INPUTS) {
      const screen = worldToScreen(screenDirectionToWorld(input));
      expect(radToDeg(Math.atan2(screen.y, screen.x))).toBeCloseTo(radToDeg(Math.atan2(input.y, input.x)));
    }
  });

  it('en modo "screen" la velocidad es uniforme en píxeles de pantalla', () => {
    for (const input of INPUTS) {
      const screen = worldToScreen(movementVelocity(input, 180, 'screen'));
      expect(Math.hypot(screen.x, screen.y)).toBeCloseTo(180);
    }
  });

  it('sin entrada no hay movimiento', () => {
    expect(movementVelocity(vec(0, 0), 180, 'ground')).toEqual({ x: 0, y: 0 });
  });

  it('calcula los ocho sectores', () => {
    expect(INPUTS.map(sectorFromScreenVector)).toEqual(['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']);
  });

  it('el facing cardinal no parpadea en las diagonales (histéresis)', () => {
    expect(cardinalFor(vec(1, -1), 'N')).toBe('N');
    expect(cardinalFor(vec(1, -1), 'E')).toBe('E');
    expect(cardinalFor(vec(0, 1), 'E')).toBe('S');
    expect(cardinalFor(vec(1, -1), 'S')).toBe('E');
    expect(cardinalFor(vec(0, 0), 'W')).toBe('W');
  });
});

describe('colisiones', () => {
  const bounds = { minX: 0, minY: 0, maxX: 400, maxY: 400 };
  const obstacles: Obstacle[] = [
    { kind: 'circle', id: 'c', x: 100, y: 100, r: 30 },
    { kind: 'box', id: 'b', minX: 200, minY: 200, maxX: 260, maxY: 260 },
  ];

  it('nunca penetra obstáculos ni sale de los límites al empujar en cualquier dirección', () => {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.21) {
      for (const start of [vec(100, 160), vec(230, 300), vec(10, 10), vec(390, 200)]) {
        let pos = start;
        for (let i = 0; i < 600; i += 1) {
          pos = resolveCircle({ x: pos.x + Math.cos(angle), y: pos.y + Math.sin(angle) }, 18, obstacles, bounds);
          expect(obstacles.some((o) => overlapsObstacle(pos, 18, o))).toBe(false);
          expect(pos.x).toBeGreaterThanOrEqual(18);
          expect(pos.y).toBeLessThanOrEqual(400 - 18);
        }
      }
    }
  });

  it('detecta obstáculos entre atacante y objetivo', () => {
    expect(segmentBlocked(vec(100, 40), vec(100, 160), obstacles)).toBe(true);
    expect(segmentBlocked(vec(150, 230), vec(300, 230), obstacles)).toBe(true);
    expect(segmentBlocked(vec(10, 10), vec(390, 10), obstacles)).toBe(false);
  });
});

describe('profundidad', () => {
  it('ordena por la Y de los pies', () => {
    expect(depthForFeet(300)).toBeGreaterThan(depthForFeet(299));
  });
});

describe('mapa del Claustro', () => {
  const arena = loadArena();

  it('tiene capas, límites, obstáculos y spawns válidos', () => {
    expect(arena.ground).toHaveLength(14 * 14);
    expect(arena.walls.length).toBeGreaterThan(10);
    expect(arena.obstacles.map((o) => o.id)).toContain('broken_bell');
    for (const spawn of [arena.playerSpawn, arena.enemySpawn]) {
      expect(spawn.x).toBeGreaterThan(arena.bounds.minX + 24);
      expect(spawn.x).toBeLessThan(arena.bounds.maxX - 24);
      expect(arena.obstacles.some((o) => overlapsObstacle(spawn, 24, o))).toBe(false);
    }
    expect(arena.brazier).not.toBeNull();
    // Descansar no debe despertar al Custodio recién repuesto.
    expect(distance(arena.brazier!, arena.enemySpawn)).toBeGreaterThan(CHALK_WARDEN_DATA.detectionRadius);
  });

  it('en la sala del jefe no hay obstáculos entre la puerta y el Custodio', () => {
    expect(segmentBlocked(arena.enemySpawn, arena.bossEntry!, arena.obstacles)).toBe(false);
  });
});
