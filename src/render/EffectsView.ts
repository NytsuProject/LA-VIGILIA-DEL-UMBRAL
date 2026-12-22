/** Efectos efímeros. Solo consumen eventos y estado: nunca influyen en la simulación. */
import type Phaser from 'phaser';
import { CHEST_HEIGHT_PX as CHEST } from '../app/constants';
import type { Vec2 } from '../core/math';
import type { Player } from '../entities/Player';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { GroundDecal } from './TelegraphView';

export class EffectsView {
  private readonly slash: GroundDecal;
  private readonly wardenSlash: GroundDecal;

  constructor(private readonly scene: Phaser.Scene) {
    this.slash = new GroundDecal(scene, 'vfx_combat_slash_light', DEPTH.FX);
    this.wardenSlash = new GroundDecal(scene, 'vfx_combat_slash_heavy', DEPTH.FX);
  }

  /** Arcos de corte sincronizados con la fase activa. */
  update(player: Player, playerFeet: Vec2, warden: ChalkWarden, wardenFeet: Vec2): void {
    this.slash.hide();
    this.wardenSlash.hide();
    if (player.attack) {
      const data = player.data.attacks[player.attack.id];
      const since = player.stateTime - data.startupMs;
      const span = data.activeMs + (player.attack.id === 'light3' ? 140 : 80);
      if (since >= 0 && since < span) {
        const key = data.kind === 'light' ? 'vfx_combat_slash_light' : 'vfx_combat_slash_heavy';
        this.slash.image
          .setTexture(key)
          .setFlipY(player.attack.id === 'light2')
          // El remate del combo se distingue por su estela ámbar, que además dura más.
          .setTint(player.attack.id === 'light3' ? 0xffc86a : 0xffffff);
        const sweep = (since / span - 0.5) * (player.attack.id === 'light2' ? -0.9 : 0.9);
        const angle = Math.atan2(player.facing.y, player.facing.x) + sweep;
        this.slash.show({ x: playerFeet.x, y: playerFeet.y - CHEST }, angle, data.reach, 1 - (since / span) * 0.6);
        this.slash.container.setDepth(depthForFeet(playerFeet.y, player.facing.x + player.facing.y > 0 ? 20 : -1));
      }
    }
    const strike = warden.attack?.id === 'slash' && warden.state === 'Attack' ? warden.data.attacks.slash : null;
    if (strike && warden.stateTime < strike.activeMs + 60) {
      const t = warden.stateTime / (strike.activeMs + 60);
      const angle = Math.atan2(warden.facing.y, warden.facing.x) + (t - 0.5);
      this.wardenSlash.show({ x: wardenFeet.x, y: wardenFeet.y - CHEST }, angle, strike.reach, 0.9 - t * 0.5);
      this.wardenSlash.image.setTint(0xd9d2c4);
      this.wardenSlash.container.setDepth(depthForFeet(wardenFeet.y, warden.facing.x + warden.facing.y > 0 ? 20 : -1));
    }
  }

  impact(at: Vec2, heavy: boolean): void {
    this.flare('vfx_combat_hit_impact', { x: at.x, y: at.y - CHEST }, heavy ? 1 : 0.75, 180);
  }

  spark(at: Vec2, scale = 1): void {
    this.flare('vfx_combat_parry_spark', at, scale, 240);
  }

  dust(at: Vec2, scale = 0.9): void {
    this.flare('vfx_combat_dodge_dust', at, scale, 320, scale * 1.65);
  }

  pulse(at: Vec2, radius: number): void {
    const decal = new GroundDecal(this.scene, 'vfx_combat_tañido_pulse', DEPTH.FX);
    decal.show(at, 0, radius * 0.2, 1);
    const target = radius / 124;
    this.scene.tweens.add({
      targets: decal.container,
      scaleX: target,
      scaleY: target * 0.5,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () =>
        this.scene.tweens.add({
          targets: decal.container,
          alpha: 0,
          duration: 260,
          onComplete: () => decal.container.destroy(),
        }),
    });
  }

  /** Motas ascendentes (curación y descanso). */
  motes(at: Vec2, color: number, count = 10): void {
    for (let i = 0; i < count; i += 1) {
      const x = at.x + ((i * 37) % 44) - 22;
      const y = at.y - ((i * 23) % 40);
      const mote = this.scene.add.circle(x, y, 2 + (i % 3), color, 0.9).setDepth(DEPTH.FX);
      this.scene.tweens.add({
        targets: mote,
        y: y - 48 - (i % 4) * 10,
        alpha: 0,
        duration: 650 + (i % 5) * 80,
        onComplete: () => mote.destroy(),
      });
    }
  }

  /** Estela breve de la esquiva perfecta. */
  fadeOut(object: Phaser.GameObjects.Image, ms = 320): void {
    this.scene.tweens.add({ targets: object, alpha: 0, duration: ms, onComplete: () => object.destroy() });
  }

  label(at: Vec2, text: string, color = '#f1e2c0'): void {
    const label = this.scene.add
      .text(Math.round(at.x), Math.round(at.y - 100), text, {
        fontFamily: 'Georgia, serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#0b0a0d',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.DEBUG - 1);
    this.scene.tweens.add({
      targets: label,
      y: label.y - 26,
      alpha: 0,
      delay: 350,
      duration: 500,
      onComplete: () => label.destroy(),
    });
  }

  private flare(key: string, at: Vec2, scale: number, ms: number, grow = 1.25): void {
    const image = this.scene.add
      .image(at.x, at.y, key)
      .setScale(scale * 0.7)
      .setDepth(DEPTH.FX + 1);
    this.scene.tweens.add({
      targets: image,
      scale: scale * grow,
      alpha: 0,
      duration: ms,
      ease: 'Quad.easeOut',
      onComplete: () => image.destroy(),
    });
  }
}
