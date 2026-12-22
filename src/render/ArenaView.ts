/** Escenario estático: suelo, decoración, muros, props y capa Overhead. */
import type Phaser from 'phaser';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { gridToScreen, worldToScreen } from '../world/IsometricCoordinates';
import type { ArenaModel, PlacedObject, TileInstance } from '../world/TilemapLoader';

export type Origins = ReadonlyMap<string, { originX: number; originY: number }>;

const FLOOR_KEY = 'arena_floor_baked';
const BRAZIER_KEY = 'prop_atrium_brazier';
const BRAZIER_LIT_KEY = 'prop_atrium_checkpoint_brazier_lit';

export class ArenaView {
  private readonly brazier: Phaser.GameObjects.Image[] = [];
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly overheads: Phaser.GameObjects.Image[] = [];
  private lit = false;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    arena: ArenaModel,
    private readonly origins: Origins,
  ) {
    this.bakeFloor(arena, [...arena.ground, ...arena.decor]);
    for (const tile of arena.walls) {
      // Muros "de pie": se ordenan por el centro de su celda.
      const top = gridToScreen({ x: tile.i, y: tile.j });
      const center = gridToScreen({ x: tile.i + 0.5, y: tile.j + 0.5 });
      this.image(tile.key, top, depthForFeet(center.y)).setAlpha(tile.opacity);
    }
    for (const prop of arena.props) this.addProp(prop);
    for (const object of arena.overhead) {
      const pos = worldToScreen(object.world);
      this.overheads.push(this.image(object.key, { x: pos.x, y: pos.y - object.elevation }, DEPTH.OVERHEAD));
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
  }

  /**
   * El suelo no cambia: se compone una sola vez en una textura (200 rombos pasan a un quad),
   * con el PNG final o el placeholder de cada tile.
   */
  private bakeFloor(arena: ArenaModel, tiles: readonly TileInstance[]): void {
    const left = -arena.height * 64;
    const width = (arena.width + arena.height) * 64;
    const height = (arena.width + arena.height) * 32;
    const textures = this.scene.textures;
    if (textures.exists(FLOOR_KEY)) textures.remove(FLOOR_KEY);
    const floor = textures.createCanvas(FLOOR_KEY, width, height);
    if (!floor) throw new Error('No se pudo componer la textura del suelo');
    for (const tile of tiles) {
      const source = this.sourceImage(tile.key);
      const origin = this.origins.get(tile.key) ?? { originX: 0.5, originY: 0 };
      const pos = gridToScreen({ x: tile.i, y: tile.j });
      floor.context.globalAlpha = tile.opacity;
      floor.context.drawImage(source, pos.x - left - origin.originX * source.width, pos.y - origin.originY * source.height);
    }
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
          .image(pos.x, pos.y - 44, 'fx_glow')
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
