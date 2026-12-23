/**
 * Suelo y muros del fondo de las salas del nivel (la del jefe tiene su propio arte). Lógica pura
 * (sin Phaser) para poder probarla.
 *
 * Coordenadas de rejilla: i crece en pantalla hacia abajo-derecha y j hacia abajo-izquierda, así
 * que los muros del fondo de una sala son su borde norte (j) y oeste (i). Los de delante solo
 * tienen el canto de las losas, para no tapar a nadie. Donde detrás de un muro hay otra sala se
 * pone un parapeto bajo; en los bordes del mapa, el muro alto de las ilustraciones.
 */
import type { Vec2 } from '../core/math';
import { contains } from '../world/rooms';
import type { Room, WallStyle } from '../world/TilemapLoader';
import { run, WALL_PITCH, type Front, type WallKind, type WallSide } from './escenarioLayout';

export interface LevelTile extends Front {
  i: number;
  j: number;
}

/** Tramo recto de borde del fondo sin suelo detrás (de `from` a `to`, en celdas). */
export interface EdgeRun {
  room: string;
  side: WallSide;
  style: WallStyle;
  /** Coordenada del borde: j en el norte, i en el oeste. */
  line: number;
  from: number;
  to: number;
}

export interface TallPiece {
  side: WallSide;
  kind: WallKind;
  end: boolean;
  /** Esquina delantera del pilar lejano (rejilla). */
  at: Vec2;
}

export interface LowPiece {
  side: WallSide;
  end: boolean;
  /** Largo en celdas (uno de PARAPET_LENGTHS). */
  length: number;
  at: Vec2;
}

export interface LevelLayout {
  floors: { room: Room; tiles: LevelTile[] }[];
  runs: EdgeRun[];
  /** De lejos a cerca: es el orden de dibujado. */
  tall: TallPiece[];
  low: LowPiece[];
}

/** Largos de parapeto que se componen (el mayor es un tramo natural de muro). */
export const PARAPET_LENGTHS = [1, 1.2, 1.4, 1.6, WALL_PITCH] as const;
/** Retranqueo de la cara de cada muro respecto al borde de la sala (celdas). */
export const TALL_FACE = 0.1;
export const LOW_FACE = 0.04;

/** Número estable por posición, para alternar muro entero y roto sin patrón. */
function scatter(a: number, b: number): number {
  let h = Math.imul(a + 17, 374761393) + Math.imul(b + 29, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** `skip` cuenta como suelo al mirar los vecinos, pero no se le pone nada. */
export function levelLayout(rooms: readonly Room[], skip: Room | null): LevelLayout {
  const floor = (i: number, j: number): boolean => rooms.some((room) => contains(room, i, j));
  const drawn = rooms.filter((room) => room !== skip);

  const floors = drawn.map((room) => {
    const tiles: LevelTile[] = [];
    for (let j = room.minY; j < room.maxY; j += 1) {
      for (let i = room.minX; i < room.maxX; i += 1) tiles.push({ i, j, south: !floor(i, j + 1), east: !floor(i + 1, j) });
    }
    return { room, tiles };
  });

  const runs: EdgeRun[] = [];
  for (const room of drawn) {
    for (const side of ['north', 'west'] as const) {
      const [start, end, line] = side === 'north' ? [room.minX, room.maxX, room.minY] : [room.minY, room.maxY, room.minX];
      const exposed = (k: number): boolean => !(side === 'north' ? floor(k, line - 1) : floor(line - 1, k));
      let from: number | null = null;
      for (let k = start; k <= end; k += 1) {
        if (k < end && exposed(k)) {
          from ??= k;
        } else if (from !== null) {
          runs.push({ room: room.name, side, style: room[side], line, from, to: k });
          from = null;
        }
      }
    }
  }

  const tall: TallPiece[] = [];
  const low: LowPiece[] = [];
  const point = (edge: EdgeRun, along: number, face: number): Vec2 =>
    edge.side === 'north' ? { x: along, y: edge.line - face } : { x: edge.line - face, y: along };
  for (const edge of runs) {
    if (edge.style === 'tall') {
      const cracked = drawn.find((room) => room.name === edge.room)?.floor === 'cracked';
      for (const step of run(edge.from - TALL_FACE, edge.to, 'edge')) {
        const roll = scatter(Math.floor(step.mid), edge.line) % 5;
        tall.push({ side: edge.side, kind: roll < (cracked ? 3 : 1) ? 'broken' : 'intact', end: step.end, at: point(edge, step.at, TALL_FACE) });
      }
      continue;
    }
    const size = edge.to - edge.from;
    const count = Math.ceil(size / WALL_PITCH - 1e-9);
    const spacing = size / count;
    const length = PARAPET_LENGTHS.find((l) => l >= spacing - 1e-9) ?? WALL_PITCH;
    for (let k = 0; k < count; k += 1) {
      const end = k === count - 1;
      // El último se apoya en el final del tramo: su pilar cercano no invade el hueco.
      low.push({ side: edge.side, end, length, at: point(edge, end ? edge.to - length : edge.from + k * spacing, LOW_FACE) });
    }
  }
  const depth = (piece: { at: Vec2 }): number => piece.at.x + piece.at.y;
  tall.sort((a, b) => depth(a) - depth(b));
  low.sort((a, b) => depth(a) - depth(b));
  return { floors, runs, tall, low };
}
