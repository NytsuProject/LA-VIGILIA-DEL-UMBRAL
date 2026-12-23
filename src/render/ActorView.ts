/**
 * Sprite de un actor. Usa el PNG final (chr_/enm_…) si existe para ese fotograma, con ocho
 * direcciones si las hay (si no, el cardinal). Sin arte final, el placeholder del sector o, si
 * no está generado, el cardinal. Nunca se espeja.
 */
import Phaser from 'phaser';
import { frameName, type ActorEntity } from '../animation/spec';
import { CHARACTER_CANVAS_PX, CHARACTER_ORIGIN } from '../app/constants';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { cardinalFor, sectorFor, type Cardinal, type Direction8 } from '../world/Direction';
import { PLACEHOLDER_ATLAS } from './textures';

/** Si falta el arte final de una animación, se usa este antes que el placeholder. */
const ANIM_FALLBACK: Readonly<Record<string, string>> = {
  sprint: 'walk',
  guard_walk: 'guard',
  telegraph_backslash: 'telegraph_slash',
  attack_backslash: 'attack_slash',
  telegraph_cleave: 'telegraph_thrust',
  attack_cleave: 'attack_thrust',
  telegraph_overhead: 'telegraph_slash',
  attack_overhead: 'attack_slash',
  telegraph_sweep: 'telegraph_slash',
  attack_sweep: 'attack_slash',
  telegraph_burst: 'telegraph_slash',
  attack_burst: 'attack_slash',
  telegraph_eruption: 'telegraph_slash',
  attack_eruption: 'attack_slash',
  awaken: 'idle',
};

export class ActorView {
  readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private sector: Direction8;
  private cardinal: Cardinal;
  private flashMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly entity: ActorEntity,
    initialDirection: Cardinal,
    shadowRadius: number,
  ) {
    this.sector = initialDirection;
    this.cardinal = initialDirection;
    this.shadow = scene.add.ellipse(0, 0, shadowRadius * 2.2, shadowRadius * 1.1, 0x050406, 0.42).setDepth(DEPTH.GROUND_FX);
    this.sprite = scene.add
      .image(0, 0, PLACEHOLDER_ATLAS[entity], frameName(entity, 'idle', initialDirection, 0))
      .setOrigin(CHARACTER_ORIGIN.x, CHARACTER_ORIGIN.y);
  }

  update(dtMs: number, feet: Vec2, facingOnScreen: Vec2, anim: string, index: number, alpha = 1): void {
    this.sector = sectorFor(facingOnScreen, this.sector);
    this.cardinal = cardinalFor(facingOnScreen, this.cardinal);
    this.applyFrame(anim, index);
    this.sprite.setPosition(feet.x, feet.y).setDepth(depthForFeet(feet.y)).setAlpha(alpha);
    this.shadow.setPosition(feet.x, feet.y);
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
  }

  flash(color = 0xffffff, ms = 90): void {
    this.flashMs = ms;
    this.sprite.setTint(color).setTintMode(Phaser.TintModes.FILL);
  }

  /** Copia estática del fotograma actual (estela de la esquiva perfecta). */
  ghost(tint: number): Phaser.GameObjects.Image {
    const { sprite } = this;
    return this.scene.add
      .image(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name)
      .setOrigin(sprite.originX, sprite.originY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setTint(tint)
      .setTintMode(Phaser.TintModes.FILL)
      .setAlpha(0.45)
      .setDepth(sprite.depth - 1);
  }

  private applyFrame(anim: string, index: number): void {
    const fallback = ANIM_FALLBACK[anim];
    const real =
      this.finalFrame(anim, index) ?? (fallback ? this.finalFrame(fallback, fallback === 'guard' ? 0 : index) : null);
    if (real) {
      this.sprite.setTexture(real);
      this.sprite.setScale(CHARACTER_CANVAS_PX / this.sprite.height);
      return;
    }
    const atlas = PLACEHOLDER_ATLAS[this.entity];
    const exact = frameName(this.entity, anim, this.sector, index);
    const name = this.scene.textures.get(atlas).has(exact) ? exact : frameName(this.entity, anim, this.cardinal, index);
    this.sprite.setTexture(atlas, name).setScale(1);
  }

  /** PNG final del fotograma (8 direcciones si las hay; si no, cardinal) o null. */
  private finalFrame(anim: string, index: number): string | null {
    const { textures } = this.scene;
    const exact = frameName(this.entity, anim, this.sector, index);
    if (textures.exists(exact)) return exact;
    const cardinal = frameName(this.entity, anim, this.cardinal, index);
    return textures.exists(cardinal) ? cardinal : null;
  }
}
