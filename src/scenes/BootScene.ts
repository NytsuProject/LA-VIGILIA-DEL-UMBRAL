/** Crea los servicios compartidos y engancha la entrada antes de cargar assets. */
import Phaser from 'phaser';
import assetIndex from 'virtual:asset-index';
import { assetUrl } from '../app/assets';
import { parseParams } from '../app/params';
import { setServices } from '../app/services';
import { AudioDirector, audioFiles } from '../audio/AudioDirector';
import { KeyboardMouseController } from '../input/KeyboardMouseController';
import { SaveManager } from '../persistence/SaveManager';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const save = SaveManager.fromBrowser();
    const audio = new AudioDirector(save.data.settings, audioFiles(assetIndex, assetUrl));
    audio.prefetch();
    const controller = new KeyboardMouseController();
    controller.attach(window, this.game.canvas);

    // El audio arranca con la primera interacción (política de autoplay).
    const unlock = (): void => audio.unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    this.game.events.once(Phaser.Core.Events.DESTROY, () => {
      controller.detach();
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('pointerdown', unlock);
    });

    setServices(this, { save, audio, controller, params: parseParams(window.location.search) });
    this.scene.start('Preload');
  }
}
