import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SAVE_KEY, SaveManager, type StorageLike } from '../../src/persistence/SaveManager';

const memory = (initial?: string): StorageLike & { values: Map<string, string> } => {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(SAVE_KEY, initial);
  return { values, getItem: (k) => values.get(k) ?? null, setItem: (k, v) => void values.set(k, v) };
};

describe('SaveManager', () => {
  it('recupera los ajustes y el checkpoint tras recargar', () => {
    const storage = memory();
    const first = new SaveManager(storage);
    first.changeSetting('screenShake', -1);
    first.changeSetting('muted', 1);
    first.lightCheckpoint();

    const reloaded = new SaveManager(storage);
    expect(reloaded.data.settings.screenShake).toBe(0.75);
    expect(reloaded.data.settings.muted).toBe(true);
    expect(reloaded.data.checkpointLit).toBe(true);
    expect(JSON.parse(storage.values.get(SAVE_KEY)!).saveVersion).toBe(1);
  });

  it.each([
    ['JSON roto', '{no es json'],
    ['otra versión', JSON.stringify({ saveVersion: 99, settings: { masterVolume: 0 } })],
    ['tipo equivocado', '42'],
  ])('con %s vuelve a los valores por defecto sin fallar', (_label, text) => {
    const manager = new SaveManager(memory(text));
    expect(manager.data.settings).toEqual(DEFAULT_SETTINGS);
    expect(manager.data.checkpointLit).toBe(false);
  });

  it('acota valores fuera de rango y respeta los límites al cambiarlos', () => {
    const manager = new SaveManager(memory(JSON.stringify({ saveVersion: 1, settings: { masterVolume: 7, hitstop: 'x' } })));
    expect(manager.data.settings.masterVolume).toBe(1);
    expect(manager.data.settings.hitstop).toBe(DEFAULT_SETTINGS.hitstop);
    for (let i = 0; i < 10; i += 1) manager.changeSetting('hitstop', -1);
    expect(manager.data.settings.hitstop).toBe(0);
  });

  it('un guardado anterior al volumen de música conserva lo suyo y recibe el valor por defecto', () => {
    const manager = new SaveManager(memory(JSON.stringify({ saveVersion: 1, settings: { sfxVolume: 0.3, muted: false } })));
    expect(manager.data.settings.sfxVolume).toBe(0.3);
    expect(manager.data.settings.musicVolume).toBe(DEFAULT_SETTINGS.musicVolume);
  });

  it('funciona aunque el almacenamiento lance errores', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    const manager = new SaveManager(broken);
    expect(() => manager.changeSetting('sfxVolume', -1)).not.toThrow();
    expect(manager.data.settings.sfxVolume).toBeCloseTo(0.7);
  });
});
