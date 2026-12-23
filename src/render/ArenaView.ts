/**
 * Escenario: la sala del jefe (suelo, muros y portón), todos los props del mapa y la capa
 * Overhead. El resto del nivel lo compone LevelView.
 */
import type Phaser from 'phaser';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { gridToScreen, worldToGrid, worldToScreen } from '../world/IsometricCoordinates';
import { contains } from '../world/rooms';
import type { ArenaModel, PlacedObject, TileInstance } from '../world/TilemapLoader';
import { atriumOf, layoutEscenario, layoutFloor, RUBBLE, type EscenarioLayout } from './escenarioLayout';
import { FLOOR_BLEED, FloorCanvas, type Origins } from './FloorCanvas';
import { LevelView } from './LevelView';
import { buttressKey, CHALK_KEY, DOOR_KEY, INSCRIPTION_KEY, slabKey, wallKey, type EscenarioArt } from './textures/escenarioArt';

export type { Origins };

const FLOOR_KEY = 'arena_floor_baked';
const BRAZIER_KEY = 'prop_atrium_brazier';
const BRAZIER_LIT_KEY = 'prop_atrium_checkpoint_brazier_lit';
const DOOR_PROP = 'prop_atrium_sealed_door';
const INSCRIPTION_PROP = 'prop_atrium_monastery_inscription';
const CHALK_TILE = 'env_atrium_floor_chalk';
/** Cuánta cal queda encima de la losa en las casillas de suelo «con cal». */
const CHALK_FLOOR_ALPHA = 0.65;
/** Lo que se vuelve translúcido cuando alguien queda detrás. */
const HIDDEN_ALPHA = 0.35;
/** Props del nivel que van tendidos en el suelo o colgados de un muro. */
const FLAT_PROPS = /^esc_(pool|heap)/;
const WALL_PROPS = /^esc_banner/;
const TALL_PROPS = /^esc_(pilaster|column|fallen_bell)/;

interface Occluder {
  image: Phaser.GameObjects.Image;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export class ArenaView {
  private readonly brazier: Phaser.GameObjects.Image[] = [];
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly overheads: Phaser.GameObjects.Image[] = [];
  private readonly occluders: Occluder[] = [];
  private readonly level: LevelView | null;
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
    this.level = art ? new LevelView(scene, arena, bossRoom, origins) : null;
  }

  setGate(closed: boolean): void {
    this.level?.setGate(closed);
  }

  setRelicTaken(id: string, taken: boolean): void {
    this.level?.setRelicTaken(id, taken);
  }

  setShortcutOpen(id: string, open: boolean): void {
    this.level?.setShortcutOpen(id, open);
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
    for (const { image, left, right, top, bottom } of this.occluders) {
      const covers = actorFeet.some(
        (feet) => depthForFeet(feet.y) < image.depth && feet.x > left - 14 && feet.x < right + 14 && feet.y > top && feet.y - 70 < bottom,
      );
      const target = covers ? HIDDEN_ALPHA : 1;
      image.alpha += (target - image.alpha) * Math.min(1, dtMs / 90);
    }
    this.level?.update(dtMs);
  }

  /**
   * El suelo de la sala del jefe no cambia: se compone una sola vez en una textura (200 rombos
   * pasan a un quad), con las losas ilustradas o, si no, el PNG final o placeholder de cada tile.
   */
  private bakeFloor(arena: ArenaModel): void {
    const { art } = this;
    const area = { minX: 0, minY: 0, maxX: arena.width, maxY: arena.height };
    const floor = new FloorCanvas(this.scene, FLOOR_KEY, area, this.origins, art ? FLOOR_BLEED : 0);
    if (art) floor.mortar(area);
    const stones = new Set(
      arena.props.filter((prop) => prop.key === RUBBLE && art?.hidden.has(RUBBLE)).map((prop) => {
        const cell = worldToGrid(prop.world);
        return `${Math.floor(cell.x)},${Math.floor(cell.y)}`;
      }),
    );
    const slabs = art ? layoutFloor(arena, stones) : null;
    for (const tile of arena.ground) {
      if (!slabs || art!.finals.has(tile.key)) floor.draw(tile.key, tile, tile.opacity);
      else {
        const { sheet, quadrant } = slabs.get(`${tile.i},${tile.j}`)!;
        floor.draw(slabKey(sheet, quadrant), tile, tile.opacity);
        if (tile.key === CHALK_TILE) floor.draw(CHALK_KEY, tile, CHALK_FLOOR_ALPHA);
      }
    }
    for (const tile of arena.decor) {
      floor.draw(art && tile.key === CHALK_TILE && !art.finals.has(tile.key) ? CHALK_KEY : tile.key, tile, tile.opacity);
    }
    floor.add(DEPTH.GROUND);
  }

  private addProp(prop: PlacedObject): void {
    const pos = worldToScreen(prop.world);
    const depth = FLAT_PROPS.test(prop.key) ? DEPTH.DECOR : WALL_PROPS.test(prop.key) ? DEPTH.BACKDROP + 1 : depthForFeet(pos.y);
    const image = this.image(prop.key, pos, depth);
    if (TALL_PROPS.test(prop.key)) this.track(image);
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

  private track(image: Phaser.GameObjects.Image): void {
    const left = image.x - image.displayOriginX;
    const top = image.y - image.displayOriginY;
    this.occluders.push({ image, left, right: left + image.width, top, bottom: top + image.height });
  }

  private image(key: string, pos: Vec2, depth: number): Phaser.GameObjects.Image {
    if (!this.scene.textures.exists(key)) throw new Error(`Falta el asset "${key}" (no hay PNG ni placeholder)`);
    const origin = this.origins.get(key) ?? { originX: 0.5, originY: 1 };
    return this.scene.add.image(Math.round(pos.x), Math.round(pos.y), key).setOrigin(origin.originX, origin.originY).setDepth(depth);
  }
}
