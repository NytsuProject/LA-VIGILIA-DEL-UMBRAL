/**
 * Dónde va cada pieza del escenario ilustrado. Lógica pura (sin Phaser) para poder probarla.
 *
 * Coordenadas de rejilla (celdas del mapa): i crece en pantalla hacia abajo-derecha y j hacia
 * abajo-izquierda. El muro oeste es la columna i = 0 y el norte la fila j = 0.
 */
import type { Vec2 } from '../core/math';
import { worldToGrid } from '../world/IsometricCoordinates';
import type { ArenaModel, TileInstance } from '../world/TilemapLoader';

/** Plano de la cara de los muros del fondo, en celdas desde el borde (lo transitable empieza en 1). */
export const WALL_FACE = 0.9;
/** Separación natural entre pilares de un tramo de muro. */
export const WALL_PITCH = 1.86;
/** Cuánto sobresalen los sillares caídos del remate más allá de su último pilar. */
export const WALL_TAIL = 0.9;
/** Ancho de la cara de un pilar: la parte del tramo que tapa el pilar siguiente. */
const PILLAR_FACE = 0.45;
/** Separación entre los pilares del portón, pensado para un hueco de dos celdas. */
export const DOOR_PITCH = 1.9;
/** El portón se apoya por la cara visible de sus pilares, algo por delante de su centro. */
const DOOR_OFFSET = 0.15;

const BROKEN_WALL = 'env_atrium_wall_broken';
const INSCRIPTION = 'prop_atrium_monastery_inscription';
export const RUBBLE = 'prop_atrium_rubble_small';

export type WallSide = 'west' | 'north';
export type WallKind = 'intact' | 'broken';

export interface WallPiece {
  side: WallSide;
  kind: WallKind;
  /** Remate: incluye el pilar cercano y los sillares caídos que cierran el tramo. */
  end: boolean;
  /** Esquina delantera del pilar lejano, sobre el suelo (rejilla). */
  at: Vec2;
}

export interface Buttress {
  side: WallSide;
  /** Celda del mapa que ocupa (un muñón de muro dentro de la arena). */
  i: number;
  j: number;
}

export interface EscenarioLayout {
  /** De lejos a cerca: es el orden de dibujado. */
  walls: WallPiece[];
  /** Esquinas delanteras de los dos pilares del portón, o null si el muro norte no tiene hueco. */
  door: { from: Vec2; to: Vec2 } | null;
  buttresses: Buttress[];
  /** Punto de la cara del muro oeste donde va la placa grabada. */
  inscription: Vec2 | null;
}

/** La parte del mapa cubierta por las capas de casillas (la sala del jefe): es lo ilustrado. */
export function atriumOf(arena: ArenaModel): ArenaModel {
  const tiles = [...arena.ground, ...arena.walls];
  if (tiles.length === 0) return arena;
  return { ...arena, width: Math.max(...tiles.map((t) => t.i)) + 1, height: Math.max(...tiles.map((t) => t.j)) + 1 };
}

export interface Step {
  at: number;
  /** Desplazamiento hasta la mitad visible: decide si el tramo está roto. */
  mid: number;
  end: boolean;
}

/** Reparte tramos entre `from` y `to` sin superar la separación natural (si no, habría huecos). */
export function run(from: number, to: number, finish: 'door' | 'edge'): Step[] {
  if (finish === 'door') {
    const count = Math.max(1, Math.ceil((to - from) / WALL_PITCH));
    const spacing = (to - from) / count;
    return Array.from({ length: count }, (_, k) => ({ at: from + k * spacing, mid: from + (k + 0.5) * spacing, end: false }));
  }
  const last = to - WALL_PITCH - WALL_TAIL;
  const count = Math.max(0, Math.ceil((last - from) / WALL_PITCH)) + 1;
  const spacing = count > 1 ? (last - from) / (count - 1) : 0;
  return Array.from({ length: count }, (_, k) => {
    const at = count > 1 ? from + k * spacing : from;
    const end = k === count - 1;
    return { at, mid: at + (end ? WALL_PITCH : spacing) / 2, end };
  });
}

export function layoutEscenario(arena: Pick<ArenaModel, 'width' | 'height' | 'walls' | 'props'>): EscenarioLayout {
  const wallAt = (i: number, j: number): TileInstance | undefined => arena.walls.find((t) => t.i === i && t.j === j);
  const kindAt = (i: number, j: number): WallKind => (wallAt(i, j)?.key === BROKEN_WALL ? 'broken' : 'intact');
  const walls: WallPiece[] = [];

  if (arena.walls.some((t) => t.i === 0)) {
    for (const step of run(WALL_FACE, arena.height, 'edge')) {
      walls.push({ side: 'west', kind: kindAt(0, Math.floor(step.mid)), end: step.end, at: { x: WALL_FACE, y: step.at } });
    }
  }

  // El primer hueco de la fila norte es el portón.
  const north = new Set(arena.walls.filter((t) => t.j === 0).map((t) => t.i));
  let gap: { start: number; end: number } | null = null;
  for (let i = 1; i < arena.width && !gap; i += 1) {
    if (north.has(i)) continue;
    let end = i;
    while (end < arena.width && !north.has(end)) end += 1;
    gap = { start: i, end };
  }
  let door: EscenarioLayout['door'] = null;
  if (gap) {
    const x = (gap.start + gap.end - DOOR_PITCH) / 2 + DOOR_OFFSET;
    door = { from: { x, y: WALL_FACE }, to: { x: x + DOOR_PITCH, y: WALL_FACE } };
  }
  if (north.size > 0) {
    const steps = door
      ? [...run(WALL_FACE, door.from.x, 'door'), ...run(door.to.x, arena.width, 'edge')]
      : run(WALL_FACE, arena.width, 'edge');
    for (const step of steps) {
      walls.push({ side: 'north', kind: kindAt(Math.floor(step.mid), 0), end: step.end, at: { x: step.at, y: WALL_FACE } });
    }
  }

  const buttresses = arena.walls
    .filter((t) => t.i > 0 && t.j > 0)
    .map((t): Buttress => ({ side: t.i <= t.j ? 'west' : 'north', i: t.i, j: t.j }));

  return { walls, door, buttresses, inscription: inscriptionSpot(arena, walls) };
}

/** La placa va centrada en el paño liso de muro oeste más cercano a donde la pone el mapa. */
function inscriptionSpot(arena: Pick<ArenaModel, 'props'>, walls: readonly WallPiece[]): Vec2 | null {
  const prop = arena.props.find((p) => p.key === INSCRIPTION);
  if (!prop) return null;
  const wanted = worldToGrid(prop.world).y;
  const west = walls.filter((piece) => piece.side === 'west');
  const bays = west.flatMap((piece, index) => {
    const next = west[index + 1];
    if (!next || piece.kind !== 'intact') return [];
    return [(piece.at.y + next.at.y - PILLAR_FACE) / 2];
  });
  const [best] = bays.sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  // El paño está algo retranqueado respecto a la cara de los pilares.
  return best === undefined ? null : { x: WALL_FACE - 0.07, y: best };
}

/** Losa: una de las cuatro de cada ilustración de suelo (0 = Piso_1 … 3 = Piso_4). */
export type Quadrant = 'top' | 'right' | 'left' | 'bottom';
export interface SlabChoice {
  sheet: number;
  quadrant: Quadrant;
}

const slab = (sheet: number, quadrant: Quadrant): SlabChoice => ({ sheet, quadrant });
/** Losas por tipo de casilla del mapa, elegidas a ojo entre las 16. */
const SLABS: Record<string, readonly SlabChoice[]> = {
  intact: [slab(0, 'bottom'), slab(2, 'top'), slab(0, 'top'), slab(3, 'right'), slab(0, 'left'), slab(2, 'bottom')],
  cracked: [slab(1, 'left'), slab(1, 'top'), slab(3, 'top'), slab(1, 'bottom'), slab(2, 'left')],
  chalk: [slab(2, 'top'), slab(2, 'right'), slab(2, 'bottom')],
  damp: [slab(3, 'left'), slab(3, 'bottom'), slab(3, 'top')],
};
/** La losa con cascotes hace de escombro donde el mapa ponía uno. */
const STONES = slab(1, 'right');
/** En el borde delantero se ve el canto: solo sirven las losas que lo tienen dibujado en ese lado. */
const HAS_SOUTH_SIDE: readonly Quadrant[] = ['left', 'bottom'];
const HAS_EAST_SIDE: readonly Quadrant[] = ['right', 'bottom'];
const EDGE_SHEETS = [0, 2, 3];

/** Número estable por casilla, para variar sin que se note un patrón. */
function scatter(i: number, j: number): number {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Bordes delanteros de una casilla: al sur o al este no hay suelo. */
export interface Front {
  south: boolean;
  east: boolean;
}

/**
 * La losa de cada casilla del suelo (clave `i,j`): siempre la misma entre partidas y sin repetir
 * entre casillas contiguas. `stones` son las casillas donde el mapa ponía un escombro y `front`
 * dice cuáles dan a un borde delantero (por defecto, los del rectángulo del mapa).
 */
export function layoutFloor(
  arena: Pick<ArenaModel, 'width' | 'height' | 'ground'>,
  stones: ReadonlySet<string>,
  front: (i: number, j: number) => Front = (i, j) => ({ south: j === arena.height - 1, east: i === arena.width - 1 }),
): Map<string, SlabChoice> {
  const floor = new Map<string, SlabChoice>();
  const same = (a: SlabChoice, b: SlabChoice | undefined): boolean => a.sheet === b?.sheet && a.quadrant === b.quadrant;
  // Por filas: al elegir una casilla ya están puestas la de su izquierda y la de encima.
  for (const tile of [...arena.ground].sort((a, b) => a.j - b.j || a.i - b.i)) {
    const { i, j } = tile;
    const { south, east } = front(i, j);
    let options = SLABS[tile.key.replace('env_atrium_floor_', '')] ?? SLABS.intact!;
    if (south || east) {
      const quadrants: readonly Quadrant[] = south && east ? ['bottom'] : south ? HAS_SOUTH_SIDE : HAS_EAST_SIDE;
      options = EDGE_SHEETS.flatMap((sheet) => quadrants.map((quadrant) => slab(sheet, quadrant)));
    } else if (stones.has(`${i},${j}`)) {
      options = [STONES];
    }
    const first = scatter(i, j) % options.length;
    const rotated = [...options.slice(first), ...options.slice(0, first)];
    const free = rotated.find((o) => !same(o, floor.get(`${i - 1},${j}`)) && !same(o, floor.get(`${i},${j - 1}`)));
    floor.set(`${i},${j}`, free ?? rotated[0]!);
  }
  return floor;
}
