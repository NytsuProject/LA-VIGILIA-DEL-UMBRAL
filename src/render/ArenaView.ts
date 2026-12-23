/** Escenario estático: suelo, decoración, muros, props y capa Overhead. */
import type Phaser from 'phaser';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { gridToScreen, worldToGrid, worldToScreen } from '../world/IsometricCoordinates';
import { contains } from '../world/rooms';
import type { ArenaModel, PlacedObject, TileInstance } from '../world/TilemapLoader';
import { DungeonView } from './DungeonView';
import { atriumOf, layoutEscenario, layoutFloor, RUBBLE, type EscenarioLayout } from './escenarioLayout';
import { buttressKey, CHALK_KEY, DOOR_KEY, INSCRIPTION_KEY, slabKey, wallKey, type EscenarioArt } from './textures/escenarioArt';

export type Origins = ReadonlyMap<string, { originX: number; originY: number }>;

const FLOOR_KEY = 'arena_floor_baked';
const BRAZIER_KEY = 'prop_atrium_brazier';
const BRAZIER_LIT_KEY = 'prop_atrium_checkpoint_brazier_lit';
const DOOR_PROP = 'prop_atrium_sealed_door';
const INSCRIPTION_PROP = 'prop_atrium_monastery_inscription';
const CHALK_TILE = 'env_atrium_floor_chalk';
/** Cuánta cal queda encima de la losa en las casillas de suelo «con cal». */
const CHALK_FLOOR_ALPHA = 0.65;
/** Junta entre losas (se ve entre ellas y bajo las esquinas redondeadas). */
const MORTAR = '#15161a';
/** Margen bajo el suelo para el canto de las losas del borde delantero. */
const FLOOR_BLEED = 16;

export class ArenaView {
  private readonly brazier: Phaser.GameObjects.Image[] = [];
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly overheads: Phaser.GameObjects.Image[] = [];
  private readonly dungeon: DungeonView;
  private lit = false;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    arena: ArenaModel,
    private readonly origins: Origins,
    private readonly art: EscenarioArt | null = null,
  ) {
    // La sala del jefe ocupa las capas de casillas del mapa; el resto son salas de la mazmorra.
    const atrium = atriumOf(arena);
    this.bakeFloor(atrium);
    // Las ilustraciones de muro van por tramos; un PNG final de muro vuelve a la rejilla del mapa.
    const layout = art && !atrium.walls.some((tile) => art.finals.has(tile.key)) ? layoutEscenario(atrium) : null;
    if (layout) this.addWalls(layout);
    else for (const tile of arena.walls) this.addWallTile(tile);

    const drawnWithWalls = new Set(layout ? [DOOR_PROP, INSCRIPTION_PROP].filter((key) => !art!.finals.has(key)) : []);
    for (const prop of arena.props) {
      if (!drawnWithWalls.has(prop.key) && !art?.hidden.has(prop.key)) this.addProp(prop);
    }
    for (const object of arena.overhead) {
      if (art?.hidden.has(object.key)) continue;
      const pos = worldToScreen(object.world);
      this.overheads.push(this.image(object.key, { x: pos.x, y: pos.y - object.elevation }, DEPTH.OVERHEAD));
    }
    const bossCell = worldToGrid(arena.enemySpawn);
    const bossRoom = arena.rooms.find((room) => contains(room, bossCell.x, bossCell.y)) ?? null;
    this.dungeon = new DungeonView(scene, arena, bossRoom);
  }

  setGate(closed: boolean): void {
    this.dungeon.setGate(closed);
  }

  setChestOpen(open: boolean): void {
    this.dungeon.setChestOpen(open);
  }

  /** Muro "de pie" en su celda: se ordena por el centro de la celda. */
  private addWallTile(tile: TileInstance): void {
    const top = gridToScreen({ x: tile.i, y: tile.j });
    const center = gridToScreen({ x: tile.i + 0.5, y: tile.j + 0.5 });
    this.image(tile.key, top, depthForFeet(center.y)).setAlpha(tile.opacity);
  }

  /** Muros del fondo, portón y placa van detrás de todos; los muñones se ordenan como los actores. */
  private addWalls(layout: EscenarioLayout): void {
    const finals = this.art!.finals;
    layout.walls.forEach((piece, order) => {
      this.image(wallKey(piece.kind, piece.end, piece.side), gridToScreen(piece.at), DEPTH.BACKDROP + order);
    });
    const front = DEPTH.BACKDROP + layout.walls.length;
    if (layout.door && !finals.has(DOOR_PROP)) this.image(DOOR_KEY, gridToScreen(layout.door.from), front);
    if (layout.inscription && !finals.has(INSCRIPTION_PROP)) {
      this.image(INSCRIPTION_KEY, gridToScreen(layout.inscription), front + 1);
    }
    for (const { side, i, j } of layout.buttresses) {
      const pillar = side === 'west' ? { x: i + 0.4, y: j + 0.72 } : { x: i + 0.72, y: j + 0.4 };
      const center = gridToScreen({ x: i + 0.5, y: j + 0.5 });
      this.image(buttressKey(side), gridToScreen(pillar), depthForFeet(center.y));
    }
  }

  setCheckpointLit(lit: boolean): void {
    this.lit = lit;
    for (const brazier of this.brazier) {
      brazier.setTexture(lit ? BRAZIER_LIT_KEY : BRAZIER_KEY);
    }
    for (const glow of this.glows) glow.setVisible(lit);
  }

  /** Parpadeo del brasero y transparencia de la capa Overhead cuando cubre a alguien. */
  update(dtMs: number, actorFeet: readonly Vec2[]): void {
    this.time += dtMs;
    const flicker = 0.55 + Math.sin(this.time / 90) * 0.06 + Math.sin(this.time / 37) * 0.04;
    if (this.lit) for (const glow of this.glows) glow.setAlpha(flicker);
    for (const image of this.overheads) {
      const bounds = image.getBounds();
      const covered = actorFeet.some(
        (feet) => feet.x + 24 > bounds.left && feet.x - 24 < bounds.right && feet.y > bounds.top && feet.y - 96 < bounds.bottom,
      );
      image.setAlpha(covered ? 0.45 : 1);
    }
    this.dungeon.update(dtMs, actorFeet);
  }

  /**
   * El suelo no cambia: se compone una sola vez en una textura (200 rombos pasan a un quad),
   * con las losas ilustradas o, si no, el PNG final o placeholder de cada tile.
   */
  private bakeFloor(arena: ArenaModel): void {
    const { art } = this;
    const left = -arena.height * 64;
    const width = (arena.width + arena.height) * 64;
    const height = (arena.width + arena.height) * 32 + (art ? FLOOR_BLEED : 0);
    const textures = this.scene.textures;
    if (textures.exists(FLOOR_KEY)) textures.remove(FLOOR_KEY);
    const floor = textures.createCanvas(FLOOR_KEY, width, height);
    if (!floor) throw new Error('No se pudo componer la textura del suelo');
    const draw = (key: string, tile: TileInstance): void => {
      const source = this.sourceImage(key);
      const origin = this.origins.get(key) ?? { originX: 0.5, originY: 0 };
      const pos = gridToScreen({ x: tile.i, y: tile.j });
      floor.context.globalAlpha = tile.opacity;
      floor.context.drawImage(
        source,
        Math.round(pos.x - left - origin.originX * source.width),
        Math.round(pos.y - origin.originY * source.height),
      );
    };

    if (art) {
      const corners = [[0, 0], [arena.width, 0], [arena.width, arena.height], [0, arena.height]] as const;
      floor.context.beginPath();
      for (const [x, y] of corners) {
        const pos = gridToScreen({ x, y });
        floor.context.lineTo(pos.x - left, pos.y);
      }
      floor.context.fillStyle = MORTAR;
      floor.context.fill();
    }
    const stones = new Set(
      arena.props.filter((prop) => prop.key === RUBBLE && art?.hidden.has(RUBBLE)).map((prop) => {
        const cell = worldToGrid(prop.world);
        return `${Math.floor(cell.x)},${Math.floor(cell.y)}`;
      }),
    );
    const slabs = art ? layoutFloor(arena, stones) : null;
    for (const tile of arena.ground) {
      if (!slabs || art!.finals.has(tile.key)) draw(tile.key, tile);
      else {
        const { sheet, quadrant } = slabs.get(`${tile.i},${tile.j}`)!;
        draw(slabKey(sheet, quadrant), tile);
        if (tile.key === CHALK_TILE) draw(CHALK_KEY, { ...tile, opacity: CHALK_FLOOR_ALPHA });
      }
    }
    for (const tile of arena.decor) draw(art && tile.key === CHALK_TILE && !art.finals.has(tile.key) ? CHALK_KEY : tile.key, tile);
    floor.context.globalAlpha = 1;
    floor.refresh();
    this.scene.add.image(left, 0, FLOOR_KEY).setOrigin(0, 0).setDepth(DEPTH.GROUND);
  }

  private sourceImage(key: string): HTMLImageElement | HTMLCanvasElement {
    if (!this.scene.textures.exists(key)) throw new Error(`Falta el asset "${key}" (no hay PNG ni placeholder)`);
    return this.scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  }

  private addProp(prop: PlacedObject): void {
    const pos = worldToScreen(prop.world);
    const image = this.image(prop.key, pos, depthForFeet(pos.y));
    if (prop.key === BRAZIER_KEY) {
      this.brazier.push(image);
      this.glows.push(
        this.scene.add
          .image(pos.x, pos.y - (this.art?.glowHeight ?? 44), 'fx_glow')
          .setBlendMode('ADD')
          .setScale(2.2, 1.6)
          .setDepth(depthForFeet(pos.y, 0.5))
          .setVisible(false),
      );
    }
  }

  private image(key: string, pos: Vec2, depth: number): Phaser.GameObjects.Image {
    if (!this.scene.textures.exists(key)) throw new Error(`Falta el asset "${key}" (no hay PNG ni placeholder)`);
    const origin = this.origins.get(key) ?? { originX: 0.5, originY: 1 };
    return this.scene.add.image(Math.round(pos.x), Math.round(pos.y), key).setOrigin(origin.originX, origin.originY).setDepth(depth);
  }
}
