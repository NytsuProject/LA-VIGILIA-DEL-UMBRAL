/** Vida, Aliento, Eco y Vial (GDD §11), conectados a los valores reales de la simulación. */
import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import { BAR_INNER } from '../render/textures/uiArt';
import { uiText, UI_COLORS, updateText } from './theme';

export type BarKey = keyof typeof BAR_INNER;

/** Marco + relleno. El relleno "fantasma" muestra el daño reciente. */
export class Bar {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly fill: Phaser.GameObjects.Graphics;
  private trail = 1;
  private flashMs = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    private readonly key: BarKey,
    private readonly color: number,
    private readonly showTrail = false,
  ) {
    const frame = scene.add.image(x, y, key).setOrigin(0);
    this.fill = scene.add.graphics();
    this.objects = [frame, this.fill];
  }

  flash(ms = 320): void {
    this.flashMs = ms;
  }

  draw(ratio: number, dtMs: number, color = this.color): void {
    const [ix, iy, width, height] = BAR_INNER[this.key];
    const value = Math.max(0, Math.min(1, ratio));
    this.trail = value >= this.trail ? value : Math.max(value, this.trail - dtMs / 900);
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const left = this.x + ix;
    const top = this.y + iy;
    const g = this.fill;
    g.clear();
    if (this.showTrail) g.fillStyle(0xe9d8b0, 0.7).fillRect(left, top, width * this.trail, height);
    g.fillStyle(this.flashMs > 0 && Math.floor(this.flashMs / 80) % 2 === 0 ? 0xd8624f : color, 1).fillRect(left, top, width * value, height);
    g.fillStyle(0xffffff, 0.14).fillRect(left, top, width * value, Math.max(2, height * 0.3));
    if (this.flashMs > 0) g.lineStyle(2, 0xd8624f, 1).strokeRect(left - 1, top - 1, width + 2, height + 2);
  }
}

export class HUD {
  readonly container: Phaser.GameObjects.Container;
  private readonly health: Bar;
  private readonly stamina: Bar;
  private readonly echo: Bar;
  private readonly vials: Phaser.GameObjects.Image[] = [];
  private readonly vialKey: Phaser.GameObjects.Text;
  private readonly healthText: Phaser.GameObjects.Text;
  private readonly staminaText: Phaser.GameObjects.Text;
  private readonly echoText: Phaser.GameObjects.Text;
  private readonly statusText: Phaser.GameObjects.Text;
  private statusMs = 0;
  private time = 0;

  constructor(scene: Phaser.Scene, vialMax: number) {
    // Fondo tenue: las etiquetas se leen también sobre la piedra clara de los muros.
    const backdrop = scene.add.graphics();
    backdrop.fillStyle(0x0b0a0d, 0.62).fillRoundedRect(-10, -8, 440, 134, 10);
    this.health = new Bar(scene, 0, 0, 'ui_hud_health_frame', 0x9e3b2e, true);
    this.stamina = new Bar(scene, 0, 34, 'ui_hud_stamina_frame', 0x5f8a5a);
    this.echo = new Bar(scene, 0, 62, 'ui_hud_echo_frame', 0xb08a3e);
    this.healthText = uiText(scene, 338, 7, '', 14);
    this.staminaText = uiText(scene, 288, 37, 'Aliento', 13, UI_COLORS.muted);
    this.echoText = uiText(scene, 238, 63, 'Eco', 13, UI_COLORS.muted);
    // Un hueco más para la carga de la reliquia, oculto hasta hallarla.
    for (let i = 0; i <= vialMax; i += 1) {
      this.vials.push(scene.add.image(14 + i * 30, 88, 'ui_hud_vial_icon').setOrigin(0).setVisible(i < vialMax));
    }
    this.vialKey = uiText(scene, 14 + vialMax * 30 + 4, 98, 'R · Vial de Ceniza', 13, UI_COLORS.muted);
    this.statusText = uiText(scene, 14, 132, '', 15, UI_COLORS.danger);
    this.container = scene.add.container(16, 16, [
      backdrop,
      ...this.health.objects,
      ...this.stamina.objects,
      ...this.echo.objects,
      this.healthText,
      this.staminaText,
      this.echoText,
      ...this.vials,
      this.vialKey,
      this.statusText,
    ]);
  }

  /** Aliento agotado corriendo: parpadea la barra (el texto ya aparece junto al Vigía). */
  flashStamina(): void {
    this.stamina.flash();
  }

  /** Aviso breve cuando una acción se rechaza por falta de recursos. */
  deny(reason: 'stamina' | 'echo' | 'vial' | 'fullHealth' | 'sprint'): void {
    const messages = {
      sprint: 'Suelta Shift para atacar',
      stamina: 'Sin Aliento',
      echo: 'Eco insuficiente',
      vial: 'Vial vacío',
      fullHealth: 'Vida completa',
    };
    if (reason === 'stamina') this.stamina.flash();
    if (reason === 'echo') this.echo.flash();
    this.statusText.setText(messages[reason]);
    this.statusMs = 900;
  }

  update(player: Player, dtMs: number): void {
    this.time += dtMs;
    const { health, stamina, data } = player;
    this.health.draw(health.current / health.max, dtMs);
    this.stamina.draw(stamina.current / stamina.max, dtMs);
    const full = player.echo >= data.tanido.cost;
    const pulse = full && Math.floor(this.time / 300) % 2 === 0;
    this.echo.draw(player.echo / data.echo.max, dtMs, pulse ? 0xf0cf7c : 0xb08a3e);
    updateText(this.healthText, `Vida ${Math.ceil(health.current)}`);
    updateText(this.echoText, full ? 'Q · Tañido' : 'Eco', full ? UI_COLORS.accent : UI_COLORS.muted);
    this.vials.forEach((vial, i) => vial.setVisible(i < player.maxVials).setAlpha(i < player.vialCharges ? 1 : 0.22));
    this.vialKey.setX(14 + player.maxVials * 30 + 4);
    if (this.statusMs > 0) {
      this.statusMs -= dtMs;
      this.statusText.setAlpha(Math.min(1, this.statusMs / 300));
    } else {
      this.statusText.setAlpha(0);
    }
  }
}
