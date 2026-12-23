/**
 * La zona de exploración: suelo y muros de sus salas, placas, caídos, reliquias, el atajo y el
 * sello del portón. La sala del jefe la dibuja ArenaView.
 */
import type Phaser from 'phaser';
import { SHEETS } from '../animation/spec';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { gridToScreen, worldToGrid, worldToScreen } from '../world/IsometricCoordinates';
import type { ArenaModel, Room, Shortcut, TileInstance } from '../world/TilemapLoader';
import { ActorView } from './ActorView';
import { layoutFloor } from './escenarioLayout';
import { FLOOR_BLEED, FloorCanvas, type Origins } from './FloorCanvas';
import { levelLayout, type LevelLayout } from './levelLayout';
import { GUARD_SKIN } from './skins';
import { CHALK_KEY, INSCRIPTION_KEY, slabKey, wallKey } from './textures/escenarioArt';
import {
  LEVER_KEY,
  LEVER_PULLED_KEY,
  parapetKey,
  PEDESTAL_KEY,
  PLAQUE_NORTH_KEY,
  relicKey,
  SHORTCUT_GATE_KEY,
  SHORTCUT_OPEN_KEY,
  SHORTCUT_PITCH,
} from './textures/levelArt';

/** Cuánta cal queda encima de la losa en las salas «con cal». */
const CHALK_ALPHA = 0.5;
/** Altura a la que flota una reliquia sobre su peana (px). */
const RELIC_LIFT = 22;
/** Franjas en que se corta la puerta del atajo: cada una se ordena por su propio pie. */
const GATE_SLICES = 6;

interface RelicSprites {
  icon: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  y: number;
  taken: boolean;
}

interface ShortcutSprites {
  gate: Phaser.GameObjects.Image[];
  lever: Phaser.GameObjects.Image;
  open: boolean;
}

export class LevelView {
  private readonly relics = new Map<string, RelicSprites>();
  private readonly shortcuts = new Map<string, ShortcutSprites>();
  private readonly seal: Phaser.GameObjects.Image[] = [];
  private gateClosed = false;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    arena: ArenaModel,
    bossRoom: Room | null,
    private readonly origins: Origins,
  ) {
    const layout = levelLayout(arena.rooms, bossRoom);
    this.addFloors(layout);
    this.addWalls(layout);
    this.addPlaques(arena);
    this.addRemains(arena);
    this.addRelics(arena);
    for (const shortcut of arena.shortcuts) this.addShortcut(shortcut);
    this.addSeal(arena);
  }

  setGate(closed: boolean): void {
    if (closed === this.gateClosed) return;
    this.gateClosed = closed;
    this.scene.tweens.add({ targets: this.seal, alpha: closed ? 1 : 0, duration: closed ? 450 : 900 });
  }

  setRelicTaken(id: string, taken: boolean): void {
    const relic = this.relics.get(id);
    if (!relic || relic.taken === taken) return;
    relic.taken = taken;
    relic.icon.setVisible(!taken);
    relic.glow.setVisible(!taken);
  }

  setShortcutOpen(id: string, open: boolean): void {
    const shortcut = this.shortcuts.get(id);
    if (!shortcut || shortcut.open === open) return;
    shortcut.open = open;
    for (const slice of shortcut.gate) slice.setTexture(open ? SHORTCUT_OPEN_KEY : SHORTCUT_GATE_KEY);
    shortcut.lever.setTexture(open ? LEVER_PULLED_KEY : LEVER_KEY);
  }

  /** Las reliquias flotan y el sello del portón titila. */
  update(dtMs: number): void {
    this.time += dtMs;
    for (const relic of this.relics.values()) {
      const wave = Math.sin(this.time / 420);
      relic.icon.setY(Math.round(relic.y - wave * 3));
      relic.glow.setAlpha(0.45 + wave * 0.12);
    }
    if (this.gateClosed) {
      this.seal.forEach((bar, index) => bar.setScale(0.14, 0.95 + Math.sin(this.time / 160 + index * 1.7) * 0.18));
    }
  }

  private addFloors({ floors }: LevelLayout): void {
    const tiles: TileInstance[] = floors.flatMap(({ room, tiles }) =>
      tiles.map(({ i, j }) => ({ i, j, key: `env_atrium_floor_${room.floor}`, opacity: 1 })),
    );
    const front = new Map(floors.flatMap(({ tiles }) => tiles.map((t) => [`${t.i},${t.j}`, t] as const)));
    const width = Math.max(0, ...tiles.map((t) => t.i + 1));
    const height = Math.max(0, ...tiles.map((t) => t.j + 1));
    const slabs = layoutFloor({ width, height, ground: tiles }, new Set(), (i, j) => front.get(`${i},${j}`)!);
    for (const { room } of floors) {
      const floor = new FloorCanvas(this.scene, `level_floor_${room.name}`, room, this.origins, FLOOR_BLEED);
      floor.mortar(room);
      for (let j = room.minY; j < room.maxY; j += 1) {
        for (let i = room.minX; i < room.maxX; i += 1) {
          const { sheet, quadrant } = slabs.get(`${i},${j}`)!;
          floor.draw(slabKey(sheet, quadrant), { i, j });
          // La cal, a manchas sueltas: en todas las casillas se ve como un patrón.
          if (room.floor === 'chalk' && (i * 3 + j * 5) % 7 < 2) floor.draw(CHALK_KEY, { i, j }, CHALK_ALPHA);
        }
      }
      // Por encima del suelo del Atrio, que asoma bajo el primer tramo del pasillo.
      floor.add(DEPTH.GROUND + 1);
    }
  }

  private addWalls({ tall, low }: LevelLayout): void {
    tall.forEach((piece, order) => {
      this.image(wallKey(piece.kind, piece.end, piece.side), gridToScreen(piece.at), DEPTH.BACKDROP + order / 1000);
    });
    for (const piece of low) {
      // Se ordena por su pie lejano: quien está delante queda siempre por encima, y quien está
      // detrás (al menos una casilla de muro más allá) no llega a solaparse.
      const at = gridToScreen(piece.at);
      this.image(parapetKey(piece.side, piece.end, piece.length), at, depthForFeet(at.y, -1));
    }
  }

  private addPlaques(arena: ArenaModel): void {
    for (const plaque of arena.plaques) {
      const key = plaque.side === 'north' ? PLAQUE_NORTH_KEY : INSCRIPTION_KEY;
      this.image(key, worldToScreen(plaque.world), DEPTH.BACKDROP + 2);
    }
  }

  private addRemains(arena: ArenaModel): void {
    for (const { world, facing } of arena.remains) {
      const body = new ActorView(this.scene, GUARD_SKIN, facing);
      body.lay(worldToScreen(world), { sheet: 'knight', clip: 'Die', index: SHEETS.knight.clips.Die - 1 });
    }
  }

  private addRelics(arena: ArenaModel): void {
    for (const relic of arena.relics) {
      const feet = worldToScreen(relic.world);
      this.image(PEDESTAL_KEY, feet, depthForFeet(feet.y));
      const y = feet.y - RELIC_LIFT;
      const glow = this.scene.add
        .image(feet.x, y - 14, 'fx_glow')
        .setTint(0xffd68a)
        .setBlendMode('ADD')
        .setScale(0.7)
        .setDepth(depthForFeet(feet.y, 1));
      const icon = this.image(relicKey(relic.reward), { x: feet.x, y }, depthForFeet(feet.y, 2));
      this.relics.set(relic.id, { icon, glow, y, taken: false });
    }
  }

  /** La puerta cruza el paso de norte a sur (a lo largo de j) y la tranca está a un lado. */
  private addShortcut({ id, gate, lever }: Shortcut): void {
    const from = worldToGrid({ x: (gate.minX + gate.maxX) / 2, y: gate.minY });
    const to = worldToGrid({ x: (gate.minX + gate.maxX) / 2, y: gate.maxY });
    const far = { x: from.x, y: from.y + (to.y - from.y - SHORTCUT_PITCH) / 2 };
    const anchor = gridToScreen(far);
    const slices: Phaser.GameObjects.Image[] = [];
    for (let k = 0; k < GATE_SLICES; k += 1) {
      const slice = this.image(SHORTCUT_GATE_KEY, anchor, 0);
      const stripe = slice.width / GATE_SLICES;
      slice.setCrop(k * stripe, 0, Math.ceil(stripe), slice.height);
      // Casillas desde el pilar lejano hasta el centro de la franja (j crece hacia la izquierda).
      const along = (anchor.x - (anchor.x - slice.displayOriginX + (k + 0.5) * stripe)) / 64;
      const feet = gridToScreen({ x: far.x, y: far.y + Math.min(SHORTCUT_PITCH, Math.max(0, along)) });
      slices.push(slice.setDepth(depthForFeet(feet.y)));
    }
    const at = worldToScreen(lever);
    this.shortcuts.set(id, { gate: slices, lever: this.image(LEVER_KEY, at, depthForFeet(at.y)), open: false });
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

  private image(key: string, pos: Vec2, depth: number): Phaser.GameObjects.Image {
    if (!this.scene.textures.exists(key)) throw new Error(`Falta el asset "${key}"`);
    const origin = this.origins.get(key) ?? { originX: 0.5, originY: 1 };
    return this.scene.add.image(Math.round(pos.x), Math.round(pos.y), key).setOrigin(origin.originX, origin.originY).setDepth(depth);
  }
}

