/** HUD, avisos, pausa y pantallas de muerte/victoria, con cámara propia (no le afecta el temblor). */
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import { getServices, type Services } from '../app/services';
import type { CombatSession, SessionCommand } from '../app/session';
import { PLAYER_DATA } from '../data';
import type { SimEvent } from '../sim/events';
import { AreaBanner } from '../ui/AreaBanner';
import { HUD } from '../ui/HUD';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { MenuList } from '../ui/MenuList';
import { PauseMenu } from '../ui/PauseMenu';
import { PlaquePanel } from '../ui/PlaquePanel';
import { BossHUD } from '../ui/BossHUD';
import { uiText, UI_COLORS } from '../ui/theme';
import { worldToGrid } from '../world/IsometricCoordinates';
import { contains } from '../world/rooms';
import type { RewardId } from '../world/TilemapLoader';

const DEATH_DELAY_MS = 1100;
const VICTORY_DELAY_MS = 900;

const RELICS: Readonly<Record<RewardId, { name: string; gain: (amount: number) => string }>> = {
  vial: { name: 'Ampolla de ceniza', gain: (amount) => `+${amount} carga de Vial` },
  health: { name: 'Sello del campanario', gain: (amount) => `+${amount} de vida máxima` },
  stamina: { name: 'Cordón del campanero', gain: (amount) => `+${amount} de Aliento máximo` },
};

export class UIScene extends Phaser.Scene {
  private services!: Services;
  private session!: CombatSession;
  private hud!: HUD;
  private boss!: BossHUD;
  private prompt!: InteractionPrompt;
  private pauseMenu!: PauseMenu;
  private vignette!: Phaser.GameObjects.Image;
  private death!: { container: Phaser.GameObjects.Container; list: MenuList };
  private deathSubtitle!: Phaser.GameObjects.Text;
  private victory!: Phaser.GameObjects.Container;
  private outcomeMs = 0;
  private banner!: AreaBanner;
  private plaque!: PlaquePanel;
  /** Último sector anunciado: el rótulo sale al cambiar. */
  private area = '';

  constructor() {
    super('UI');
  }

  create(data: { session: CombatSession }): void {
    this.services = getServices(this);
    this.session = data.session;
    this.outcomeMs = 0;

    this.vignette = this.add.image(0, 0, 'fx_vignette').setOrigin(0).setAlpha(0);
    this.hud = new HUD(this, PLAYER_DATA.vial.charges);
    this.boss = new BossHUD(this);
    this.prompt = new InteractionPrompt(this);
    this.banner = new AreaBanner(this);
    this.plaque = new PlaquePanel(this);
    this.area = '';
    this.death = this.createDeathScreen();
    this.victory = this.createVictoryBanner();
    this.pauseMenu = new PauseMenu(this, this.services, {
      resume: () => this.command('resume'),
      retry: () => this.command('retry'),
      quit: () => this.command('quit'),
      settingsChanged: () => this.applyScale(),
    });
    this.applyScale();

    // Dos líneas: la barra del jefe ocupa el centro inferior.
    const hint = uiText(this, GAME_WIDTH - 16, GAME_HEIGHT - 14, 'Ratón apuntar · F guardia · Shift correr\nEsc pausa · F2 depuración', 13, UI_COLORS.muted, {
      align: 'right',
    }).setOrigin(1);
    this.tweens.add({ targets: hint, alpha: 0.25, delay: 6000, duration: 1200 });
    if (this.session.botStyle) {
      uiText(this, GAME_WIDTH - 16, 16, `Piloto automático: ${this.session.botStyle}`, 14, UI_COLORS.accent).setOrigin(1, 0);
    }

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event));

    const onSim = (events: SimEvent[]): void => this.onSim(events);
    const onPaused = (paused: boolean): void => this.pauseMenu.setVisible(paused);
    const onRestart = (): void => {
      this.outcomeMs = 0;
      this.area = '';
      this.banner.hide();
      this.plaque.hide();
      this.pauseMenu.setVisible(false);
      this.hideOutcome();
    };
    this.session.bus.on('sim', onSim);
    this.session.bus.on('paused', onPaused);
    this.session.bus.on('restarted', onRestart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.session.bus.off('sim', onSim);
      this.session.bus.off('paused', onPaused);
      this.session.bus.off('restarted', onRestart);
    });
  }

  override update(_time: number, delta: number): void {
    const { sim, paused } = this.session;
    const { player, warden } = sim;
    this.hud.update(player, delta);
    this.boss.update(warden, paused ? 0 : delta);
    const reading = this.plaque.visible;
    this.prompt.show(!player.isDead && player.state !== 'Interact' && !paused && !reading ? this.interactionHint() : null);
    this.announceArea();
    if (!paused) {
      this.banner.update(delta);
      this.plaque.update(delta, player.pos);
    }
    if (sim.status !== 'fighting') this.plaque.hide();

    if (sim.status === 'fighting') {
      this.outcomeMs = 0;
      this.hideOutcome();
      return;
    }
    if (!paused) this.outcomeMs += delta;
    if (sim.status === 'lost' && this.outcomeMs >= DEATH_DELAY_MS && !this.death.container.visible) {
      this.deathSubtitle.setText(sim.progress.rested ? 'El umbral te devuelve al brasero.' : 'El umbral te devuelve a la entrada.');
      this.death.container.setVisible(true);
      this.death.list.setVisible(true);
      this.death.list.select(0);
    }
    this.victory.setVisible(sim.status === 'won' && this.outcomeMs >= VICTORY_DELAY_MS && !paused);
  }

  private interactionHint(): string | null {
    const { sim } = this.session;
    const hunted = sim.isHunted;
    switch (sim.interactable?.kind) {
      case 'brazier':
        return hunted ? 'El brasero no arde mientras te acechan' : 'E · Descansar en el Brasero del Umbral';
      case 'relic':
        return hunted ? 'No se saquea mientras te acechan' : 'E · Tomar la reliquia';
      case 'plaque':
        return hunted ? 'No se lee mientras te acechan' : 'E · Leer la inscripción';
      case 'lever':
        return hunted ? 'La tranca no se suelta mientras te acechan' : 'E · Levantar la tranca';
      case 'barred':
        return 'Atrancada por el otro lado';
      default:
        return null;
    }
  }

  private announceArea(): void {
    const { arena, player } = this.session.sim;
    const cell = worldToGrid(player.pos);
    const room = arena.rooms.find((r) => contains(r, cell.x, cell.y));
    if (!room || !room.title || room.title === this.area) return;
    this.area = room.title;
    this.banner.show(room.title);
  }

  private onKey(event: KeyboardEvent): void {
    if (event.repeat) return;
    if (this.pauseMenu.visible) {
      this.pauseMenu.handleKey(event.code);
      return;
    }
    if (this.death.container.visible) {
      // Sin Espacio: es la tecla de esquiva y se suele pulsar con prisa.
      if (event.code !== 'Space') this.death.list.handleKey(event.code);
      return;
    }
    if (this.victory.visible && (event.code === 'Enter' || event.code === 'NumpadEnter')) this.command('retry');
  }

  private onSim(events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.type === 'relic') this.banner.show(RELICS[event.reward].name, RELICS[event.reward].gain(event.amount));
      if (event.type === 'shortcut') this.banner.show('Atajo abierto', 'La puerta del claustro queda franca');
      if (event.type === 'plaque') this.plaque.show(event.title, event.text, this.session.sim.player.pos);
      if (event.type === 'death' && this.session.sim.enemies.some((e) => e.uid === event.enemy && e.data.rank === 'elite')) {
        this.banner.show('Guardián Mayor vencido', 'No volverá a levantarse');
      }
      if (event.type === 'denied') this.hud.deny(event.reason);
      if (event.type === 'exhausted') this.hud.flashStamina();
      if (event.type === 'damage' && event.target === 'player') {
        this.tweens.killTweensOf(this.vignette);
        this.vignette.setAlpha(event.heavy ? 0.6 : 0.3);
        this.tweens.add({ targets: this.vignette, alpha: 0, duration: 420 });
      }
    }
  }

  private command(command: SessionCommand): void {
    this.session.bus.emit('command', command);
  }

  private applyScale(): void {
    const scale = this.services.save.data.settings.uiScale;
    this.hud.container.setScale(scale);
    this.boss.container.setScale(scale);
    this.prompt.container.setScale(scale);
    this.banner.container.setScale(scale);
    this.plaque.container.setScale(scale);
  }

  private hideOutcome(): void {
    if (this.death.container.visible) {
      this.death.container.setVisible(false);
      this.death.list.setVisible(false);
    }
    this.victory.setVisible(false);
  }

  private createDeathScreen(): { container: Phaser.GameObjects.Container; list: MenuList } {
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x060304, 0.62).setOrigin(0);
    const title = uiText(this, GAME_WIDTH / 2, 250, 'HAS CAÍDO', 56, UI_COLORS.danger, { strokeThickness: 6 }).setOrigin(0.5);
    const subtitle = uiText(this, GAME_WIDTH / 2, 310, '', 18, UI_COLORS.muted).setOrigin(0.5);
    this.deathSubtitle = subtitle;
    const list = new MenuList(
      this,
      GAME_WIDTH / 2,
      390,
      [
        { label: () => 'Reintentar', activate: () => this.command('retry') },
        { label: () => 'Salir al menú', activate: () => this.command('quit') },
      ],
      44,
      24,
    );
    const container = this.add.container(0, 0, [dim, title, subtitle, list.container]).setVisible(false);
    list.setVisible(false);
    return { container, list };
  }

  private createVictoryBanner(): Phaser.GameObjects.Container {
    const band = this.add.rectangle(GAME_WIDTH / 2, 150, 640, 96, 0x0b090d, 0.72).setStrokeStyle(1, 0x6f5433);
    const title = uiText(this, GAME_WIDTH / 2, 132, 'EL CUSTODIO HA CAÍDO', 30, UI_COLORS.accent).setOrigin(0.5);
    const help = uiText(this, GAME_WIDTH / 2, 172, 'Enter: nueva vigilia · E en el brasero: descansar · Esc: pausa', 15).setOrigin(0.5);
    return this.add.container(0, 0, [band, title, help]).setVisible(false);
  }
}
