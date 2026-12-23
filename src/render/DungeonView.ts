/**
 * La zona de exploración con las piezas de `Dungeon Pry`: losas de 2 × 2 casillas, muros en los
 * bordes del fondo, un canto en los delanteros, muebles, el cofre y el sello del portón.
 * La sala del jefe la dibuja ArenaView con su propio arte.
 */
import type Phaser from 'phaser';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { gridToScreen, worldToGrid, worldToScreen } from '../world/IsometricCoordinates';
import type { CellRect } from '../world/rooms';
import type { ArenaModel } from '../world/TilemapLoader';
import { dungeonLayout, type DungeonLayout } from './dungeonLayout';

const ATLAS = 'dungeon';
/** Las piezas sueltas vienen algo grandes respecto a los personajes. */
const PROP_SCALE = 0.75;
/** Punto de apoyo (origen) de cada pieza suelta dentro de su lienzo. */
const ANCHORS: Readonly<Record<string, readonly [number, number]>> = {
  pillar: [0.5, 0.56],
  barrel_001: [0.51, 0.73],
  barrel_002: [0.49, 0.77],
  bookshelf_001: [0.29, 0.73],
  alchemy_shelf_001: [0.38, 0.73],
  table_001: [0.5, 0.79],
  chest_01: [0.32, 0.71],
  chest_01_open: [0.34, 0.73],
  flasks_01: [0.47, 0.7],
};
/** Alto del canto en los bordes delanteros (px). */
const CURB = 12;
const HIDDEN_ALPHA = 0.35;

interface Occluder {
  image: Phaser.GameObjects.Image;
  /** Zona visible en pantalla (sin el aire del fotograma). */
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export class DungeonView {
  private readonly occluders: Occluder[] = [];
  private chest: Phaser.GameObjects.Image | null = null;
  private readonly seal: Phaser.GameObjects.Image[] = [];
  private chestOpen = false;
  private gateClosed = false;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    arena: ArenaModel,
    bossRoom: CellRect | null,
  ) {
    const layout = dungeonLayout(arena.rooms, bossRoom, arena.scenery.map((s) => ({ frame: s.frame, cell: worldToGrid(s.world) })));
    this.addFloor(layout);
    this.addWalls(layout);
    for (const piece of arena.scenery) {
      if (piece.frame.startsWith('tile_')) continue;
      this.addPiece(piece.frame, worldToScreen(piece.world));
    }
    if (arena.chest) this.chest = this.addPiece('chest_01', worldToScreen(arena.chest));
    this.addSeal(arena);
  }

  setChestOpen(open: boolean): void {
    if (!this.chest || open === this.chestOpen) return;
    this.chestOpen = open;
    const frame = open ? 'chest_01_open' : 'chest_01';
    const [x, y] = ANCHORS[frame]!;
    this.chest.setFrame(frame).setOrigin(x, y);
  }

  setGate(closed: boolean): void {
    if (closed === this.gateClosed) return;
    this.gateClosed = closed;
    this.scene.tweens.add({ targets: this.seal, alpha: closed ? 1 : 0, duration: closed ? 450 : 900 });
  }

  /** Lo que tapa a alguien se vuelve translúcido; el sello del portón titila. */
  update(dtMs: number, actorFeet: readonly Vec2[]): void {
    this.time += dtMs;
    for (const { image, left, right, top, bottom } of this.occluders) {
      const covers = actorFeet.some(
        (feet) => depthForFeet(feet.y) < image.depth && feet.x > left - 14 && feet.x < right + 14 && feet.y > top && feet.y - 70 < bottom,
      );
      const target = covers ? HIDDEN_ALPHA : 1;
      image.alpha += (target - image.alpha) * Math.min(1, dtMs / 90);
    }
    if (this.gateClosed) {
      this.seal.forEach((bar, index) => bar.setScale(0.14, 0.95 + Math.sin(this.time / 160 + index * 1.7) * 0.18));
    }
  }

  private addFloor({ floors, curbs }: DungeonLayout): void {
    for (const { x, y, frame } of floors) {
      const top = gridToScreen({ x, y });
      // Por encima del suelo del Atrio, que asoma bajo el primer tramo del pasillo.
      this.scene.add.image(top.x, top.y, ATLAS, frame).setDepth(DEPTH.GROUND + 1 + (x + y) / 1000);
    }
    const edges = this.scene.add.graphics().setDepth(DEPTH.DECOR - 1);
    for (const { from, to } of curbs) {
      const a = gridToScreen(from);
      const b = gridToScreen(to);
      edges.fillStyle(0x17181d, 1);
      edges.fillPoints(
        [a, b, { x: b.x, y: b.y + CURB }, { x: a.x, y: a.y + CURB }] as Phaser.Math.Vector2[],
        true,
      );
      edges.lineStyle(2, 0x6a6f76, 0.9).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  private addWalls({ walls }: DungeonLayout): void {
    for (const { x, y, frame } of walls) {
      // El tile comparte ancla (el vértice superior) con su losa.
      const top = gridToScreen({ x, y });
      this.track(this.scene.add.image(top.x, top.y, ATLAS, frame).setDepth(depthForFeet(top.y, 1)));
    }
  }

  private addPiece(frame: string, at: Vec2): Phaser.GameObjects.Image {
    const flat = frame.startsWith('carpet') || frame.startsWith('stain');
    const [originX, originY] = flat ? [0.5, 0.75] : (ANCHORS[frame] ?? [0.5, 0.75]);
    const image = this.scene.add
      .image(at.x, at.y, ATLAS, frame)
      .setOrigin(originX, originY)
      .setScale(frame === 'pillar' || flat ? 1 : PROP_SCALE);
    if (flat) image.setDepth(DEPTH.DECOR).setAlpha(frame.startsWith('stain') ? 0.65 : 1);
    else {
      // La mesa y sus frascos se apoyan en el mismo punto: los frascos, encima.
      image.setDepth(depthForFeet(at.y, frame === 'flasks_01' ? 40 : 0));
      if (frame === 'pillar' || frame.includes('shelf')) this.track(image);
    }
    return image;
  }

  private track(image: Phaser.GameObjects.Image): void {
    // En un fotograma recortado, `x`/`y` son la posición del recorte dentro del lienzo original.
    const { x, y, cutWidth, cutHeight } = image.frame;
    const left = image.x + (x - image.displayOriginX) * image.scaleX;
    const top = image.y + (y - image.displayOriginY) * image.scaleY;
    this.occluders.push({ image, left, right: left + cutWidth * image.scaleX, top, bottom: top + cutHeight * image.scaleY });
  }

  /** El portón se cierra con un sello de cal: barras de luz sobre la línea del umbral. */
  private addSeal(arena: ArenaModel): void {
    const gate = arena.gate;
    if (!gate || gate.kind !== 'box') return;
    const from = { x: gate.minX, y: (gate.minY + gate.maxY) / 2 };
    const to = { x: gate.maxX, y: from.y };
    const bars = 11;
    for (let i = 0; i < bars; i += 1) {
      const t = (i + 0.5) / bars;
      const feet = worldToScreen({ x: from.x + (to.x - from.x) * t, y: from.y });
      this.seal.push(
        this.scene.add
          .image(feet.x, feet.y + 4, 'fx_glow')
          .setOrigin(0.5, 0.92)
          .setScale(0.14, 1)
          .setTint(0xe9e2cc)
          .setBlendMode('ADD')
          .setAlpha(0)
          .setDepth(depthForFeet(feet.y)),
      );
    }
  }
}
