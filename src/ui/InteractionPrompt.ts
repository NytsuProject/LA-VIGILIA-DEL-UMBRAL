import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import { uiText, updateText } from './theme';

export class InteractionPrompt {
  readonly container: Phaser.GameObjects.Container;
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const frame = scene.add.image(0, 0, 'ui_hud_interaction_prompt');
    this.text = uiText(scene, 0, 0, '', 16).setOrigin(0.5);
    this.container = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 112, [frame, this.text]).setVisible(false);
  }

  show(message: string | null): void {
    this.container.setVisible(message !== null);
    if (message !== null) updateText(this.text, message);
  }
}
