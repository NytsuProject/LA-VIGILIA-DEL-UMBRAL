/** Efectos efímeros. Solo consumen eventos y estado: nunca influyen en la simulación. */
import type Phaser from 'phaser';
import { CHEST_HEIGHT_PX as CHEST } from '../app/constants';
import type { Hitbox } from '../combat/Hitbox';
import type { Vec2 } from '../core/math';
import type { Player } from '../entities/Player';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { worldToScreen } from '../world/IsometricCoordinates';
import { areaPoints, localToScreen } from './projection';
import { GroundDecal } from './TelegraphView';

const LIME = 0xd9d2c4;
/** Cal viva: más clara que la cal corriente para leerse sobre la piedra. */
const AWAKENED = 0xfff1d0;

export class EffectsView {
  private readonly slash: GroundDecal;
  /** Una estela por enemigo (se crean según hacen falta). */
  private readonly foeSlashes: GroundDecal[] = [];
  private readonly aura: Phaser.GameObjects.Graphics;
  private auraMs = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.slash = new GroundDecal(scene, 'vfx_combat_slash_light', DEPTH.FX);
    this.aura = scene.add.graphics().setDepth(DEPTH.GROUND_FX + 1);
  }

  /** Arcos de corte sincronizados con la fase activa y aura de la segunda fase. */
  update(player: Player, playerFeet: Vec2, enemies: readonly ChalkWarden[], enemyFeet: readonly Vec2[], dtMs: number): void {
    this.slash.hide();
    this.aura.clear();
    const before = this.auraMs;
    this.auraMs += dtMs;
    const beat = Math.floor(before / 420) !== Math.floor(this.auraMs / 420);
    enemies.forEach((enemy, index) => this.drawAura(enemy, enemyFeet[index]!, beat));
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
    enemies.forEach((enemy, index) => this.drawArc(enemy, enemyFeet[index]!, index));
    // Tras reponerse la zona puede haber menos enemigos que estelas.
    for (const slash of this.foeSlashes.slice(enemies.length)) slash.hide();
  }

  /** Estela del filo en los abanicos anchos (la estocada y las franjas tienen la suya). */
  private drawArc(warden: ChalkWarden, feet: Vec2, index: number): void {
    const slash = (this.foeSlashes[index] ??= new GroundDecal(this.scene, 'vfx_combat_slash_heavy', DEPTH.FX));
    slash.hide();
    const { attack } = warden;
    if (!attack || warden.state !== 'Attack') return;
    const { area } = attack;
    if (area.kind === 'line' || area.kind === 'circle') return;
    const data = warden.data.attacks[attack.id];
    if (data.pose === 'thrust' || warden.stateTime >= data.activeMs + 60) return;
    const t = warden.stateTime / (data.activeMs + 60);
    const facing = Math.atan2(warden.facing.y, warden.facing.x);
    // El barrido recorre todo su arco; el revés, en sentido contrario.
    const sweep = data.pose === 'sweep' ? (t - 0.5) * (area.arcRad - 1) : (t - 0.5) * (data.pose === 'backslash' ? -1 : 1);
    slash.image.setFlipY(data.pose === 'backslash').setTint(LIME);
    slash.show({ x: feet.x, y: feet.y - CHEST }, facing + sweep, area.reach, 0.9 - t * 0.5);
    slash.container.setDepth(depthForFeet(feet.y, warden.facing.x + warden.facing.y > 0 ? 20 : -1));
  }

  /** Segunda fase: cal viva a sus pies (bajo los avisos) y motas que suben por el cuerpo. */
  private drawAura(warden: ChalkWarden, feet: Vec2, emitMotes: boolean): void {
    if (warden.phase === 0 || warden.isDead) return;
    const { radius } = warden.data;
    this.aura.fillStyle(AWAKENED, 0.18).fillEllipse(feet.x, feet.y, radius * 3, radius * 1.5, 32);
    for (const offset of [0, 0.5]) {
      const beat = ((this.auraMs / 1200 + offset) % 1);
      const ring = radius * (1.2 + beat * 1.1);
      this.aura.lineStyle(3, AWAKENED, 0.95 * (1 - beat)).strokeEllipse(feet.x, feet.y, ring * 2, ring, 32);
    }
    if (emitMotes) this.motes(feet, AWAKENED, 3);
  }

  /** Impacto de un golpe enemigo sobre su área (el abanico ya tiene su estela). */
  strikeArea(area: Hitbox): void {
    if (area.kind === 'line') {
      const streak = this.scene.add.graphics().setDepth(DEPTH.FX);
      streak.fillStyle(0xffffff, 0.35).fillPoints(areaPoints(area) as Phaser.Math.Vector2[], true);
      const from = localToScreen(area.origin, area.direction, 0, 0);
      const to = localToScreen(area.origin, area.direction, area.length, 0);
      streak.lineStyle(3, LIME, 0.9).lineBetween(from.x, from.y - CHEST, to.x, to.y - CHEST);
      this.scene.tweens.add({ targets: streak, alpha: 0, duration: 220, onComplete: () => streak.destroy() });
    } else if (area.kind === 'circle') {
      const centre = worldToScreen(area.origin);
      this.shockwave(centre, area.radius);
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2;
        this.dust({ x: centre.x + Math.cos(angle) * area.radius * 0.8, y: centre.y + Math.sin(angle) * area.radius * 0.4 }, 0.7);
      }
    }
  }

  /** Anillo que se abre sobre el suelo (radio en unidades de mundo). */
  shockwave(centre: Vec2, radius: number, color = LIME): void {
    const ring = this.scene.add.graphics().setDepth(DEPTH.GROUND_FX + 5).setPosition(centre.x, centre.y);
    ring.lineStyle(5, color, 0.95).strokeEllipse(0, 0, radius * 2, radius, 48);
    ring.setScale(0.4);
    this.scene.tweens.add({ targets: ring, scale: 1.08, alpha: 0, duration: 360, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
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
