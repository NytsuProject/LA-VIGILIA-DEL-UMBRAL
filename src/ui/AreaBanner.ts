/** Rótulo breve arriba: el nombre del sector al entrar y los hallazgos. */
import type Phaser from 'phaser';
import { GAME_WIDTH } from '../app/constants';
import { uiText, UI_COLORS, updateText } from './theme';

const FADE_IN_MS = 350;
const HOLD_MS = 2400;
const FADE_OUT_MS = 700;

export class AreaBanner {
  readonly container: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly subtitle: Phaser.GameObjects.Text;
  private readonly rule: Phaser.GameObjects.Graphics;
  private age = Infinity;

  constructor(scene: Phaser.Scene) {
    this.title = uiText(scene, 0, 0, '', 28, UI_COLORS.accent, { strokeThickness: 5 }).setOrigin(0.5);
    this.subtitle = uiText(scene, 0, 32, '', 15, UI_COLORS.text).setOrigin(0.5);
    this.rule = scene.add.graphics();
    this.container = scene.add.container(GAME_WIDTH / 2, 92, [this.rule, this.title, this.subtitle]).setVisible(false);
  }

  show(title: string, subtitle = ''): void {
    updateText(this.title, title);
    updateText(this.subtitle, subtitle);
    const half = this.title.width / 2 + 24;
    this.rule.clear().lineStyle(1, 0x8a6a3c, 0.9).lineBetween(-half, 18, half, 18);
    this.age = 0;
  }

  hide(): void {
    this.age = Infinity;
    this.container.setVisible(false);
  }

  update(dtMs: number): void {
    this.age += dtMs;
    const alpha = Math.min(1, this.age / FADE_IN_MS, (FADE_IN_MS + HOLD_MS + FADE_OUT_MS - this.age) / FADE_OUT_MS);
    this.container.setVisible(alpha > 0).setAlpha(Math.max(0, alpha));
  }
}
