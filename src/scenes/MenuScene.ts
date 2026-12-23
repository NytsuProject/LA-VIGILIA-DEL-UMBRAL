import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import { getServices } from '../app/services';
import { MENU_BELL_KEY } from '../render/textures/escenarioArt';
import { MenuList } from '../ui/MenuList';
import { settingsItems } from '../ui/settingsItems';
import { uiText, UI_COLORS } from '../ui/theme';

/** Controles en tres columnas (la fuente es proporcional: no se alinea con espacios). */
const CONTROL_COLUMNS: readonly (readonly [offsetX: number, lines: readonly string[]])[] = [
  [-360, ['WASD  moverse', 'J / clic izq.  ligero (x3)', 'F  guardia / parry', 'R  Vial de Ceniza']],
  [-90, ['Shift  correr', 'K / clic der.  fuerte', 'Ratón  apuntar', 'E  interactuar']],
  [180, ['Espacio  rodar', 'Q  Tañido (100 Eco)', '', 'Esc  pausa']],
];

export class MenuScene extends Phaser.Scene {
  private main!: MenuList;
  private settings!: MenuList;
  private bell!: Phaser.GameObjects.Image;

  constructor() {
    super('Menu');
  }

  create(): void {
    const services = getServices(this);
    this.cameras.main.setBackgroundColor('#0b0c0e');
    services.audio.reset();
    services.audio.setDucked(false);
    services.audio.setMusicState('atrium');
    this.bell = services.escenario
      ? this.add.image(GAME_WIDTH / 2, 262, MENU_BELL_KEY)
      : this.add.image(GAME_WIDTH / 2, 250, 'prop_atrium_broken_bell').setScale(2.6);
    uiText(this, GAME_WIDTH / 2, 120, 'LA VIGILIA DEL UMBRAL', 54, UI_COLORS.text, { strokeThickness: 6 }).setOrigin(0.5);
    uiText(this, GAME_WIDTH / 2, 176, 'El Claustro y el Atrio de la Campana Muda', 20, UI_COLORS.muted).setOrigin(0.5);

    const start = (): void => {
      services.controller.releaseAll();
      this.scene.start('Arena');
    };
    this.main = new MenuList(
      this,
      GAME_WIDTH / 2,
      360,
      [
        { label: () => 'Comenzar vigilia', activate: start },
        { label: () => 'Ajustes', activate: () => this.showSettings(true) },
      ],
      46,
      24,
    );
    this.settings = new MenuList(
      this,
      GAME_WIDTH / 2,
      270,
      [...settingsItems(this, services), { label: () => 'Volver', activate: () => this.showSettings(false) }],
      36,
      20,
    );
    this.showSettings(false);

    for (const [offsetX, lines] of CONTROL_COLUMNS) {
      uiText(this, GAME_WIDTH / 2 + offsetX, GAME_HEIGHT - 84, lines.join('\n'), 15, UI_COLORS.muted, { lineSpacing: 6 }).setOrigin(0, 0.5);
    }

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Escape' && this.settings.visible) this.showSettings(false);
      else if (!this.settings.handleKey(event.code)) this.main.handleKey(event.code);
    });
  }

  private showSettings(visible: boolean): void {
    this.settings.setVisible(visible);
    this.main.setVisible(!visible);
    // La campana decorativa no debe competir con la lista de ajustes.
    this.bell.setAlpha(visible ? 0.12 : 0.35);
  }
}
