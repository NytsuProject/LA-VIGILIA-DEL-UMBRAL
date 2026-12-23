/** Una textura de suelo compuesta una sola vez: muchas losas pasan a un solo quad. */
import type Phaser from 'phaser';
import { gridToScreen } from '../world/IsometricCoordinates';
import type { CellRect } from '../world/rooms';
import type { TileInstance } from '../world/TilemapLoader';

export type Origins = ReadonlyMap<string, { originX: number; originY: number }>;

/** Junta entre losas (se ve entre ellas y bajo las esquinas redondeadas). */
const MORTAR = '#15161a';
/** Margen bajo el suelo para el canto de las losas del borde delantero. */
export const FLOOR_BLEED = 16;

export class FloorCanvas {
  private readonly left: number;
  private readonly top: number;
  private readonly texture: Phaser.Textures.CanvasTexture;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly key: string,
    rect: CellRect,
    private readonly origins: Origins,
    bleed: number,
  ) {
    this.left = (rect.minX - rect.maxY) * 64;
    this.top = (rect.minX + rect.minY) * 32;
    const width = (rect.maxX - rect.minY) * 64 - this.left;
    const height = (rect.maxX + rect.maxY) * 32 - this.top + bleed;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const texture = scene.textures.createCanvas(key, width, height);
    if (!texture) throw new Error('No se pudo componer la textura del suelo');
    this.texture = texture;
  }

  /** Fondo de mortero bajo todo el rectángulo de celdas. */
  mortar({ minX, minY, maxX, maxY }: CellRect): void {
    const { context } = this.texture;
    context.beginPath();
    for (const [x, y] of [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]] as const) {
      const pos = gridToScreen({ x, y });
      context.lineTo(pos.x - this.left, pos.y - this.top);
    }
    context.fillStyle = MORTAR;
    context.fill();
  }

  /** Dibuja la textura `key` en la casilla: su origen va en el vértice superior del rombo. */
  draw(key: string, tile: Pick<TileInstance, 'i' | 'j'>, opacity = 1): void {
    if (!this.scene.textures.exists(key)) throw new Error(`Falta el asset "${key}" (no hay PNG ni placeholder)`);
    const source = this.scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const origin = this.origins.get(key) ?? { originX: 0.5, originY: 0 };
    const pos = gridToScreen({ x: tile.i, y: tile.j });
    this.texture.context.globalAlpha = opacity;
    this.texture.context.drawImage(
      source,
      Math.round(pos.x - this.left - origin.originX * source.width),
      Math.round(pos.y - this.top - origin.originY * source.height),
    );
    this.texture.context.globalAlpha = 1;
  }

  add(depth: number): Phaser.GameObjects.Image {
    this.texture.refresh();
    return this.scene.add.image(this.left, this.top, this.key).setOrigin(0, 0).setDepth(depth);
  }
}
