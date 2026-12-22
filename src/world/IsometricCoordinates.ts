/**
 * Única fuente de las fórmulas isométricas (handoff "Reglas isométricas").
 *
 * Espacios:
 *  - rejilla (i, j): celdas del mapa Tiled.
 *  - mundo (x, y): la rejilla escalada a píxeles de suelo. TODA la simulación ocurre aquí:
 *    la distancia euclídea es la distancia real sobre el suelo.
 *  - pantalla (sx, sy): proyección 2:1. Un vector de mundo se ve comprimido en vertical.
 */
import { ZERO, type Vec2 } from '../core/math';

export const TILE_WIDTH = 128;
export const TILE_HEIGHT = 64;

/** Arista de una celda en unidades de mundo: su diagonal horizontal mide exactamente 128 px. */
export const CELL_SIZE = TILE_WIDTH / Math.SQRT2;

export function gridToScreen(grid: Vec2, origin: Vec2 = ZERO): Vec2 {
  return {
    x: origin.x + (grid.x - grid.y) * (TILE_WIDTH / 2),
    y: origin.y + (grid.x + grid.y) * (TILE_HEIGHT / 2),
  };
}

export function screenToGrid(screen: Vec2, origin: Vec2 = ZERO): Vec2 {
  const a = (screen.x - origin.x) / (TILE_WIDTH / 2);
  const b = (screen.y - origin.y) / (TILE_HEIGHT / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export const gridToWorld = (grid: Vec2): Vec2 => ({ x: grid.x * CELL_SIZE, y: grid.y * CELL_SIZE });
export const worldToGrid = (world: Vec2): Vec2 => ({ x: world.x / CELL_SIZE, y: world.y / CELL_SIZE });

export const worldToScreen = (world: Vec2, origin: Vec2 = ZERO): Vec2 => gridToScreen(worldToGrid(world), origin);
export const screenToWorld = (screen: Vec2, origin: Vec2 = ZERO): Vec2 => gridToWorld(screenToGrid(screen, origin));

/** Plano de suelo alineado con la pantalla: x = horizontal, y = profundidad sin acortar. */
export const worldToGround = (v: Vec2): Vec2 => ({ x: (v.x - v.y) / Math.SQRT2, y: (v.x + v.y) / Math.SQRT2 });
export const groundToWorld = (v: Vec2): Vec2 => ({ x: (v.x + v.y) / Math.SQRT2, y: (v.y - v.x) / Math.SQRT2 });
