/**
 * Guardado local versionado (handoff "Persistencia"). Guarda poco: ajustes y el checkpoint del
 * brasero. Un JSON inválido o de versión desconocida vuelve a los valores por defecto.
 */
export const SAVE_VERSION = 1;
export const SAVE_KEY = 'lvdu.save';

export interface Settings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  /** Multiplicador de sacudida de cámara (0 = desactivada). */
  screenShake: number;
  /** Multiplicador de hitstop (0 = desactivado). */
  hitstop: number;
  uiScale: number;
}

export interface SaveData {
  saveVersion: number;
  settings: Settings;
  checkpointLit: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  masterVolume: 0.8,
  sfxVolume: 0.8,
  musicVolume: 0.7,
  muted: false,
  screenShake: 1,
  hitstop: 1,
  uiScale: 1,
};

export const SETTING_RANGES: Record<Exclude<keyof Settings, 'muted'>, { min: number; max: number; step: number }> = {
  masterVolume: { min: 0, max: 1, step: 0.1 },
  sfxVolume: { min: 0, max: 1, step: 0.1 },
  musicVolume: { min: 0, max: 1, step: 0.1 },
  screenShake: { min: 0, max: 1, step: 0.25 },
  hitstop: { min: 0, max: 1, step: 0.25 },
  uiScale: { min: 0.8, max: 1.3, step: 0.1 },
};

export const defaultSave = (): SaveData => ({
  saveVersion: SAVE_VERSION,
  settings: { ...DEFAULT_SETTINGS },
  checkpointLit: false,
});

const clamp = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

/** Convierte cualquier JSON en un guardado válido. Aquí irán las migraciones futuras. */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (typeof raw !== 'object' || raw === null) return base;
  const data = raw as Partial<Record<keyof SaveData, unknown>>;
  if (data.saveVersion !== SAVE_VERSION) return base;
  const stored = (typeof data.settings === 'object' && data.settings !== null ? data.settings : {}) as Partial<
    Record<keyof Settings, unknown>
  >;
  for (const [key, range] of Object.entries(SETTING_RANGES) as [keyof typeof SETTING_RANGES, { min: number; max: number }][]) {
    base.settings[key] = clamp(stored[key], range.min, range.max, base.settings[key]);
  }
  if (typeof stored.muted === 'boolean') base.settings.muted = stored.muted;
  base.checkpointLit = data.checkpointLit === true;
  return base;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** El almacenamiento puede no existir o lanzar (modo privado, cuotas): el juego sigue igual. */
export class SaveManager {
  data: SaveData;

  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  static fromBrowser(): SaveManager {
    try {
      return new SaveManager(window.localStorage);
    } catch {
      return new SaveManager(null);
    }
  }

  load(): SaveData {
    try {
      const text = this.storage?.getItem(SAVE_KEY);
      return text ? migrate(JSON.parse(text)) : defaultSave();
    } catch {
      return defaultSave();
    }
  }

  persist(): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Sin persistencia disponible: se mantiene en memoria.
    }
  }

  changeSetting(key: keyof Settings, direction: 1 | -1): void {
    const settings = this.data.settings;
    if (key === 'muted') {
      settings.muted = !settings.muted;
    } else {
      const { min, max, step } = SETTING_RANGES[key];
      const next = Math.round((settings[key] + step * direction) / step) * step;
      settings[key] = Math.min(max, Math.max(min, Number(next.toFixed(2))));
    }
    this.persist();
  }

  lightCheckpoint(): void {
    if (this.data.checkpointLit) return;
    this.data.checkpointLit = true;
    this.persist();
  }
}
