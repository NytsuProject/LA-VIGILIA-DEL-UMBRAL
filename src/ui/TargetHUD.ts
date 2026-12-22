/** Vida y Temple del enemigo fijado (GDD §11). */
import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { Bar } from './HUD';
import { uiText, UI_COLORS, updateText } from './theme';

export class TargetHUD {
  readonly container: Phaser.GameObjects.Container;
  private readonly health: Bar;
  private readonly temple: Bar;
  private readonly name: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.name = uiText(scene, 0, -34, '', 18).setOrigin(0.5, 0);
    this.health = new Bar(scene, -194, -10, 'ui_hud_target_health_frame', 0x9e3b2e, true);
    this.temple = new Bar(scene, -164, 16, 'ui_hud_target_temple_frame', 0xc7a45c);
    this.container = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 40, [this.name, ...this.health.objects, ...this.temple.objects]);
  }

  update(warden: ChalkWarden, visible: boolean, dtMs: number): void {
    this.container.setVisible(visible);
    if (!visible) return;
    const staggered = warden.state === 'Stagger';
    updateText(this.name, staggered ? `${warden.data.name} — ¡Temple roto!` : warden.data.name, staggered ? UI_COLORS.accent : UI_COLORS.text);
    this.health.draw(warden.health.current / warden.health.max, dtMs);
    this.temple.draw(warden.poise.current / warden.poise.max, dtMs, staggered ? 0xf6e1a3 : 0xc7a45c);
  }
}
