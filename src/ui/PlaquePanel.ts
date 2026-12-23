/** Lo que dice una inscripción: se lee sin pausar y se cierra al alejarse. */
import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import { distance, type Vec2 } from '../core/math';
import { uiText, UI_COLORS, updateText } from './theme';

const WIDTH = 620;
/** Unidades de mundo que hay que andar para dejar de leer. */
const LEAVE_DISTANCE = 60;
const MAX_MS = 14_000;

export class PlaquePanel {
  readonly container: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readAt: Vec2 | null = null;
  private age = 0;

  constructor(scene: Phaser.Scene) {
    this.frame = scene.add.graphics();
    this.title = uiText(scene, 0, 0, '', 18, UI_COLORS.accent).setOrigin(0.5, 0);
    this.body = uiText(scene, 0, 0, '', 16, UI_COLORS.text, {
      align: 'center',
      wordWrap: { width: WIDTH - 48 },
      lineSpacing: 4,
    }).setOrigin(0.5, 0);
    // Anclado por abajo, sobre el aviso de interacción.
    this.container = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 146, [this.frame, this.title, this.body]).setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }

  show(title: string, text: string, from: Vec2): void {
    updateText(this.title, title);
    updateText(this.body, text);
    const height = this.body.height + 64;
    this.title.setY(-height + 14);
    this.body.setY(-height + 46);
    this.frame.clear();
    this.frame.fillStyle(0x0b0a0d, 0.86).fillRoundedRect(-WIDTH / 2, -height, WIDTH, height, 10);
    this.frame.lineStyle(1, 0x8a6a3c, 1).strokeRoundedRect(-WIDTH / 2, -height, WIDTH, height, 10);
    this.readAt = from;
    this.age = 0;
    this.container.setVisible(true).setAlpha(1);
  }

  hide(): void {
    this.readAt = null;
    this.container.setVisible(false);
  }

  update(dtMs: number, playerPos: Vec2): void {
    if (!this.readAt) return;
    this.age += dtMs;
    if (this.age > MAX_MS || distance(playerPos, this.readAt) > LEAVE_DISTANCE) this.hide();
  }
}
