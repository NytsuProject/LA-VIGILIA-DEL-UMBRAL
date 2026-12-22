/**
 * Telegraphs del Custodio sobre el suelo (forma + movimiento, no solo color): el contorno marca
 * el área exacta, el relleno crece hasta el impacto y un icono sobre la cabeza distingue ataques.
 */
import Phaser from 'phaser';
import type { Vec2 } from '../core/math';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { DEPTH } from '../world/DepthSorter';
import { VFX_RADIUS } from './textures/vfxArt';

/** Transforma una imagen dibujada en el plano del suelo (apuntando a +x) a la vista isométrica. */
export class GroundDecal {
  readonly container: Phaser.GameObjects.Container;
  readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, key: string, depth: number) {
    this.image = scene.add.image(0, 0, key);
    this.container = scene.add.container(0, 0, [this.image]).setDepth(depth).setVisible(false);
  }

  show(center: Vec2, worldAngle: number, radius: number, alpha: number): void {
    const size = radius / VFX_RADIUS;
    this.image.setRotation(worldAngle + Math.PI / 4).setAlpha(alpha);
    this.container.setPosition(center.x, center.y).setScale(size, size * 0.5).setVisible(true);
  }

  hide(): void {
    this.container.setVisible(false);
  }
}

export class TelegraphView {
  private readonly decals: Record<'slash' | 'thrust', { outline: GroundDecal; fill: GroundDecal }>;
  private readonly icon: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    const make = (key: string) => ({
      outline: new GroundDecal(scene, key, DEPTH.GROUND_FX + 2),
      fill: new GroundDecal(scene, key, DEPTH.GROUND_FX + 3),
    });
    this.decals = {
      slash: make('vfx_combat_enemy_telegraph_slash'),
      thrust: make('vfx_combat_enemy_telegraph_thrust'),
    };
    this.icon = scene.add.graphics().setDepth(DEPTH.FX);
  }

  update(warden: ChalkWarden, feet: Vec2): void {
    for (const { outline, fill } of Object.values(this.decals)) {
      outline.hide();
      fill.hide();
    }
    this.icon.clear();
    const attack = warden.currentAttack;
    if (!attack || !warden.attack) return;

    const { id } = warden.attack;
    const angle = Math.atan2(warden.facing.y, warden.facing.x);
    const { outline, fill } = this.decals[id];

    if (warden.state === 'Telegraph') {
      const progress = Math.min(1, warden.stateTime / attack.telegraphMs);
      outline.show(feet, angle, attack.reach, 0.55 + progress * 0.35);
      fill.show(feet, angle, attack.reach * progress, 0.55);
      this.drawIcon(id, feet, progress);
    } else if (warden.state === 'Attack') {
      outline.show(feet, angle, attack.reach, 1);
      fill.show(feet, angle, attack.reach, 0.9);
    }
  }

  private drawIcon(id: 'slash' | 'thrust', feet: Vec2, progress: number): void {
    const g = this.icon;
    const x = feet.x;
    const y = feet.y - 102 - Math.sin(progress * Math.PI) * 4;
    g.fillStyle(0x100c10, 0.75).fillCircle(x, y, 13);
    if (id === 'slash') {
      g.lineStyle(4, 0xffc47a, 1);
      g.beginPath();
      g.arc(x, y + 3, 9, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(340), false);
      g.strokePath();
      g.lineBetween(x - 8, y + 1, x - 10, y - 4);
    } else {
      g.fillStyle(0xff9cb0, 1).fillTriangle(x, y - 9, x - 6, y + 1, x + 6, y + 1);
      g.lineStyle(3, 0xff9cb0, 1).lineBetween(x, y, x, y + 9);
    }
  }
}
