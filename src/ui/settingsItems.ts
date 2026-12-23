/** Ajustes compartidos por el menú principal y la pausa (GDD §11). */
import type Phaser from 'phaser';
import type { Services } from '../app/services';
import type { Settings } from '../persistence/SaveManager';
import type { MenuItem } from './MenuList';

const percent = (value: number): string => `${Math.round(value * 100)} %`;

export function settingsItems(scene: Phaser.Scene, services: Services, onChange: () => void = () => {}): MenuItem[] {
  const { save, audio } = services;
  const setting = (key: keyof Settings, label: string, format: (s: Settings) => string): MenuItem => ({
    label: () => `${label}:  ‹ ${format(save.data.settings)} ›`,
    adjust: (direction) => {
      save.changeSetting(key, direction);
      audio.applySettings(save.data.settings);
      onChange();
    },
  });
  return [
    setting('masterVolume', 'Volumen maestro', (s) => percent(s.masterVolume)),
    setting('sfxVolume', 'Volumen de efectos', (s) => percent(s.sfxVolume)),
    setting('musicVolume', 'Volumen de música', (s) => percent(s.musicVolume)),
    setting('muted', 'Silenciar', (s) => (s.muted ? 'Sí' : 'No')),
    setting('screenShake', 'Sacudida de cámara', (s) => (s.screenShake === 0 ? 'Desactivada' : percent(s.screenShake))),
    setting('hitstop', 'Hitstop', (s) => (s.hitstop === 0 ? 'Desactivado' : percent(s.hitstop))),
    setting('uiScale', 'Tamaño de interfaz', (s) => percent(s.uiScale)),
    {
      label: () => `Pantalla completa:  ‹ ${scene.scale.isFullscreen ? 'Sí' : 'No'} ›`,
      activate: () => {
        if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
        else scene.scale.startFullscreen();
      },
    },
  ];
}
