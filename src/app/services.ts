/** Servicios compartidos entre escenas (guardados en el registry del juego). */
import type Phaser from 'phaser';
import type { AudioDirector } from '../audio/AudioDirector';
import type { KeyboardMouseController } from '../input/KeyboardMouseController';
import type { SaveManager } from '../persistence/SaveManager';
import type { Origins } from '../render/ArenaView';
import type { EscenarioArt } from '../render/textures/escenarioArt';
import type { ArenaModel } from '../world/TilemapLoader';
import type { LaunchParams } from './params';

export interface Services {
  save: SaveManager;
  audio: AudioDirector;
  controller: KeyboardMouseController;
  params: LaunchParams;
  /** Los rellena PreloadScene. */
  arena?: ArenaModel;
  origins?: Origins;
  /** Ilustraciones del escenario; null si se usan los placeholders. */
  escenario?: EscenarioArt | null;
}

const KEY = 'services';

export const setServices = (scene: Phaser.Scene, services: Services): void => {
  scene.registry.set(KEY, services);
};

export const getServices = (scene: Phaser.Scene): Services => {
  const services = scene.registry.get(KEY) as Services | undefined;
  if (!services) throw new Error('Servicios no inicializados (BootScene)');
  return services;
};
