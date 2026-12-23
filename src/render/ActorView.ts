/**
 * Sprite de un actor a partir de los atlas de las hojas (ocho direcciones, sin espejar) con su
 * sombra. Los pies del fotograma quedan en la posición del actor.
 */
import Phaser from 'phaser';
import { frameName, SHEETS, type Frame, type SheetId } from '../animation/spec';
import type { Vec2 } from '../core/math';
import { DEPTH, depthForFeet } from '../world/DepthSorter';
import { sectorFor, type Direction8 } from '../world/Direction';

export interface ActorSkin {
  /** Escala y tinte con que se muestra cada hoja que use este actor. */
  sheets: Partial<Record<SheetId, { scale: number; tint?: number }>>;
  shadowRadius: number;
}

export class ActorView {
  readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private sector: Direction8;
  private flashMs = 0;
  private tint = 0xffffff;
  private fallen = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly skin: ActorSkin,
    initialDirection: Direction8 = 'S',
  ) {
    this.sector = initialDirection;
    const { shadowRadius } = skin;
    this.shadow = scene.add.ellipse(0, 0, shadowRadius * 2.2, shadowRadius * 1.1, 0x050406, 0.42).setDepth(DEPTH.GROUND_FX);
    const sheet = Object.keys(skin.sheets)[0] as SheetId;
    this.sprite = scene.add.image(0, 0, sheet);
    this.apply({ sheet, clip: sheet === 'knight' ? 'Idle' : '2hIdle5', index: 0 } as Frame);
  }

  update(dtMs: number, feet: Vec2, facingOnScreen: Vec2, frame: Frame, alpha = 1): void {
    this.sector = sectorFor(facingOnScreen, this.sector);
    this.apply(frame);
    this.sprite.setPosition(feet.x, feet.y).setDepth(this.fallen ? DEPTH.DECOR + 1 : depthForFeet(feet.y)).setAlpha(alpha);
    this.shadow.setPosition(feet.x, feet.y).setVisible(!this.fallen);
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) this.sprite.setTint(this.tint).setTintMode(Phaser.TintModes.MULTIPLY);
    }
  }

  /** Cuerpo sin vida que solo decora: queda tendido y no vuelve a cambiar. */
  lay(feet: Vec2, frame: Frame): void {
    this.fallen = true;
    this.apply(frame);
    this.sprite.setPosition(feet.x, feet.y).setDepth(DEPTH.DECOR + 1);
    this.shadow.setVisible(false);
  }

  /** Un caído queda tendido en el suelo: los demás pasan por encima. */
  setFallen(fallen: boolean): void {
    this.fallen = fallen;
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

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }

  private apply(frame: Frame): void {
    const { size, feet } = SHEETS[frame.sheet];
    const look = this.skin.sheets[frame.sheet];
    this.tint = look?.tint ?? 0xffffff;
    this.sprite
      .setTexture(frame.sheet, frameName(frame.clip, this.sector, frame.index))
      // El origen va sobre el lienzo original (los fotogramas vienen recortados).
      .setOrigin(feet.x / size, feet.y / size)
      .setScale(look?.scale ?? 1);
    if (this.flashMs <= 0) this.sprite.setTint(this.tint);
  }
}
