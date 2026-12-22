import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './app/constants';
import { ArenaScene } from './scenes/ArenaScene';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { PreloadScene } from './scenes/PreloadScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0b0c0e',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  disableContextMenu: true,
  // El sonido lo gestiona AudioDirector; Phaser crearía un AudioContext antes de la primera
  // interacción.
  audio: { noAudio: true },
  // Delta real: el paso fijo ya acota saltos, y el suavizado de Phaser ralentiza la partida
  // cuando la pestaña no tiene el foco o en los primeros 120 fotogramas.
  fps: { smoothStep: false },
  scene: [BootScene, PreloadScene, MenuScene, ArenaScene, UIScene],
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}
