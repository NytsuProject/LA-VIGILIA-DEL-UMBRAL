/**
 * Barra permanente del jefe (vida y Temple, GDD §11) mientras dura el encuentro. No depende de
 * fijar objetivo. Los enemigos 'normal' y 'elite' no la tienen.
 */
import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { Bar } from './HUD';
import { uiText, UI_COLORS, updateText } from './theme';

/** Al morir queda a la vista (vacía) este tiempo y se desvanece. */
const LINGER_MS = 1600;
const FADE_MS = 400;

export class BossHUD {
  readonly container: Phaser.GameObjects.Container;
  private readonly health: Bar;
  private readonly temple: Bar;
  private readonly name: Phaser.GameObjects.Text;
  private deadMs = 0;

  constructor(scene: Phaser.Scene) {
    this.name = uiText(scene, 0, -34, '', 18).setOrigin(0.5, 0);
    this.health = new Bar(scene, -194, -10, 'ui_hud_target_health_frame', 0x9e3b2e, true);
    this.temple = new Bar(scene, -164, 16, 'ui_hud_target_temple_frame', 0xc7a45c);
    this.container = scene.add
      .container(GAME_WIDTH / 2, GAME_HEIGHT - 40, [this.name, ...this.health.objects, ...this.temple.objects])
      .setVisible(false);
  }

  update(warden: ChalkWarden, dtMs: number): void {
    // El encuentro empieza al despertar; reintentar o descansar devuelve al Custodio a 'Dormant'.
    const engaged = warden.data.rank === 'boss' && warden.state !== 'Dormant';
    this.deadMs = engaged && warden.isDead ? this.deadMs + dtMs : 0;
    this.container.setVisible(engaged && this.deadMs < LINGER_MS);
    if (!this.container.visible) return;
    this.container.setAlpha(Math.min(1, (LINGER_MS - this.deadMs) / FADE_MS));
    const staggered = warden.state === 'Stagger';
    updateText(this.name, staggered ? `${warden.data.name} — ¡Temple roto!` : warden.data.name, staggered ? UI_COLORS.accent : UI_COLORS.text);
    this.health.draw(warden.health.current / warden.health.max, dtMs);
    this.temple.draw(warden.isDead ? 0 : warden.poise.current / warden.poise.max, dtMs, staggered ? 0xf6e1a3 : 0xc7a45c);
  }
}
