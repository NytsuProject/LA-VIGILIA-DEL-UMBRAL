/**
 * Lector de mapas Tiled 1.12 (orientación isométrica, JSON, tileset incrustado).
 * Produce un modelo lógico sin dependencias de Phaser.
 *
 * Nota Tiled: en mapas isométricos las coordenadas de objetos usan `tileheight`
 * como unidad de celda en ambos ejes.
 */
import type { Vec2 } from '../core/math';
import type { Bounds, Obstacle } from './CollisionLayer';
import { CELL_SIZE, TILE_HEIGHT, TILE_WIDTH } from './IsometricCoordinates';
import { wallsFromRooms, type CellRect } from './rooms';

interface TiledProperty {
  name: string;
  value: unknown;
}
interface TiledObject {
  id: number;
  name?: string;
  type?: string;
  class?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  ellipse?: boolean;
  point?: boolean;
  properties?: TiledProperty[];
}
interface TiledLayer {
  name: string;
  type: 'tilelayer' | 'objectgroup' | string;
  data?: number[];
  objects?: TiledObject[];
  opacity?: number;
  visible?: boolean;
}
interface TiledTileset {
  firstgid: number;
  source?: string;
  tiles?: { id: number; image?: string }[];
}
export interface TiledMapJson {
  orientation: string;
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTileset[];
}

export interface TileInstance {
  i: number;
  j: number;
  key: string;
  opacity: number;
}
export interface PlacedObject {
  id: number;
  key: string;
  world: Vec2;
  /** Altura en píxeles de pantalla sobre el suelo (capa Overhead). */
  elevation: number;
}
export interface EnemySpawn {
  /** Id de sus datos (`chalk_warden`, `vigil_guard`). */
  kind: string;
  world: Vec2;
}
/** Pieza suelta del atlas de la mazmorra, apoyada en `world`. */
export interface SceneryPiece {
  frame: string;
  world: Vec2;
}
export interface ArenaModel {
  width: number;
  height: number;
  ground: TileInstance[];
  decor: TileInstance[];
  walls: TileInstance[];
  bounds: Bounds;
  obstacles: Obstacle[];
  playerSpawn: Vec2;
  enemySpawn: Vec2;
  brazier: Vec2 | null;
  props: PlacedObject[];
  overhead: PlacedObject[];
  /** Salas en celdas (vacío: una sola arena sin muros interiores). */
  rooms: CellRect[];
  /** Todos los enemigos del mapa, incluido el jefe. */
  enemies: EnemySpawn[];
  /** Zona en la que el jefe puede despertar. null: en cualquier sitio. */
  bossRoom: Bounds | null;
  /** Portón que se cierra mientras dura el combate contra el jefe. */
  gate: Obstacle | null;
  /** Posición de partida para empezar directamente contra el jefe. */
  bossEntry: Vec2 | null;
  chest: Vec2 | null;
  scenery: SceneryPiece[];
}

const GID_MASK = 0x1fffffff; // descarta los bits de volteo de Tiled

const keyFromImage = (image: string): string => image.split('/').pop()!.replace(/\.[a-z0-9]+$/i, '');

const property = (object: TiledObject, name: string): unknown =>
  object.properties?.find((p) => p.name === name)?.value;

const objectType = (object: TiledObject): string => object.type || object.class || '';

export function parseTiledMap(json: unknown): ArenaModel {
  const map = json as TiledMapJson;
  if (map.orientation !== 'isometric') throw new Error('El mapa debe ser isométrico');
  if (map.tilewidth !== TILE_WIDTH || map.tileheight !== TILE_HEIGHT) {
    throw new Error(`Tile lógico esperado ${TILE_WIDTH}x${TILE_HEIGHT}`);
  }

  const gidToKey = new Map<number, string>();
  for (const tileset of map.tilesets) {
    if (tileset.source) throw new Error('Incrusta el tileset en el mapa (no uses tilesets externos)');
    for (const tile of tileset.tiles ?? []) {
      if (tile.image) gidToKey.set(tileset.firstgid + tile.id, keyFromImage(tile.image));
    }
  }

  const layer = (name: string): TiledLayer | undefined => map.layers.find((l) => l.name === name);

  const tiles = (name: string): TileInstance[] => {
    const source = layer(name);
    if (!source?.data) return [];
    const result: TileInstance[] = [];
    source.data.forEach((raw, index) => {
      const gid = raw & GID_MASK;
      if (gid === 0) return;
      const key = gidToKey.get(gid);
      if (!key) throw new Error(`GID ${gid} sin imagen en la capa ${name}`);
      result.push({ i: index % map.width, j: Math.floor(index / map.width), key, opacity: source.opacity ?? 1 });
    });
    return result;
  };

  const unit = map.tileheight;
  const toWorld = (x: number, y: number): Vec2 => ({ x: (x / unit) * CELL_SIZE, y: (y / unit) * CELL_SIZE });

  let bounds: Bounds | null = null;
  const obstacles: Obstacle[] = [];
  for (const object of layer('Collision')?.objects ?? []) {
    const width = object.width ?? 0;
    const height = object.height ?? 0;
    const min = toWorld(object.x, object.y);
    const max = toWorld(object.x + width, object.y + height);
    const id = object.name || `obstacle-${object.id}`;
    if (objectType(object) === 'bounds') {
      bounds = { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y };
    } else if (object.ellipse) {
      obstacles.push({ kind: 'circle', id, x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, r: (max.x - min.x) / 2 });
    } else {
      obstacles.push({ kind: 'box', id, minX: min.x, minY: min.y, maxX: max.x, maxY: max.y });
    }
  }
  if (!bounds) throw new Error('Falta el objeto "bounds" en la capa Collision');

  const boxOf = (object: TiledObject): Bounds => {
    const min = toWorld(object.x, object.y);
    const max = toWorld(object.x + (object.width ?? 0), object.y + (object.height ?? 0));
    return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y };
  };
  const rooms = (layer('Rooms')?.objects ?? [])
    .filter((o) => objectType(o) === 'room')
    .map((o): CellRect => {
      const rect = { minX: o.x / unit, minY: o.y / unit, maxX: (o.x + (o.width ?? 0)) / unit, maxY: (o.y + (o.height ?? 0)) / unit };
      if (Object.values(rect).some((value) => !Number.isInteger(value))) throw new Error(`La sala "${o.name}" no cae en celdas enteras`);
      return rect;
    });
  obstacles.push(...wallsFromRooms(rooms, CELL_SIZE));

  const placed = (objects: TiledObject[]): PlacedObject[] =>
    objects
      .filter((o) => objectType(o) === 'prop')
      .map((o) => ({
        id: o.id,
        key: String(property(o, 'asset') ?? o.name ?? ''),
        world: toWorld(o.x, o.y),
        elevation: Number(property(o, 'elevation') ?? 0),
      }));

  const gameplay = layer('GameplayObjects')?.objects ?? [];
  const pointOf = (type: string): Vec2 | null => {
    const found = gameplay.find((o) => objectType(o) === type);
    return found ? toWorld(found.x, found.y) : null;
  };
  const playerSpawn = pointOf('player_spawn');
  const enemies = gameplay
    .filter((o) => objectType(o) === 'enemy_spawn')
    .map((o): EnemySpawn => ({ kind: String(property(o, 'enemy') ?? 'chalk_warden'), world: toWorld(o.x, o.y) }));
  const enemySpawn = enemies.find((e) => e.kind === 'chalk_warden')?.world;
  if (!playerSpawn || !enemySpawn) throw new Error('Faltan player_spawn o el enemy_spawn del jefe');
  const zone = (type: string): Bounds | null => {
    const found = gameplay.find((o) => objectType(o) === type);
    return found ? boxOf(found) : null;
  };
  const gate = zone('gate');

  return {
    width: map.width,
    height: map.height,
    ground: tiles('Ground'),
    decor: tiles('Ground_Decor'),
    walls: tiles('Walls'),
    bounds,
    obstacles,
    playerSpawn,
    enemySpawn,
    brazier: pointOf('brazier'),
    props: placed(gameplay),
    overhead: placed(layer('Overhead')?.objects ?? []),
    rooms,
    enemies,
    bossRoom: zone('boss_room'),
    gate: gate ? { kind: 'box', id: 'porton', ...gate, wall: true } : null,
    bossEntry: pointOf('boss_entry'),
    chest: pointOf('chest'),
    scenery: gameplay
      .filter((o) => objectType(o) === 'scenery')
      .map((o) => ({ frame: String(property(o, 'frame') ?? o.name ?? ''), world: toWorld(o.x, o.y) })),
  };
}
