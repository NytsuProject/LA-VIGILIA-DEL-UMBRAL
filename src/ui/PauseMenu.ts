import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../app/constants';
import type { Services } from '../app/services';
import { MenuList } from './MenuList';
import { settingsItems } from './settingsItems';
import { uiText, UI_COLORS } from './theme';

export interface PauseActions {
  resume: () => void;
  retry: () => void;
  quit: () => void;
  settingsChanged: () => void;
}

export class PauseMenu {
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly container: Phaser.GameObjects.Container;
  private readonly list: MenuList;

  constructor(scene: Phaser.Scene, services: Services, actions: PauseActions) {
    this.dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x050406, 0.55).setOrigin(0).setInteractive();
    const panel = scene.add.image(0, 0, 'ui_hud_pause_panel');
    const title = uiText(scene, 0, -240, 'PAUSA', 30, UI_COLORS.accent).setOrigin(0.5);
    const help = uiText(scene, 0, 250, 'W/S elegir · A/D ajustar · Enter confirmar · Esc volver', 13, UI_COLORS.muted).setOrigin(0.5);
    this.list = new MenuList(
      scene,
      0,
      -188,
      [
        { label: () => 'Reanudar', activate: actions.resume },
        { label: () => 'Reintentar combate', activate: actions.retry },
        ...settingsItems(scene, services, actions.settingsChanged),
        { label: () => 'Salir al menú', activate: actions.quit },
      ],
      40,
      19,
    );
    this.container = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2, [panel, title, this.list.container, help]);
    this.setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }

  setVisible(visible: boolean): void {
    this.dim.setVisible(visible);
    this.container.setVisible(visible);
    this.list.setVisible(visible);
    if (visible) this.list.select(0);
  }

  handleKey(code: string): boolean {
    return this.visible && this.list.handleKey(code);
  }
}
