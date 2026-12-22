/**
 * Audio con WebAudio. Usa el archivo real de public/assets/audio si existe
 * (aud_sound_<nombre>.ogg|mp3|wav) y, si no, un sintetizador placeholder.
 * No crea el AudioContext hasta la primera interacción (política de autoplay).
 */
import type { Settings } from '../persistence/SaveManager';
import type { SimEvent } from '../sim/events';
import { cueFor, type SoundId } from './cues';

interface Tone {
  type: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  duration: number;
  gain: number;
  attack?: number;
}
interface Noise {
  filter: BiquadFilterType;
  from: number;
  to?: number;
  at?: number;
  duration: number;
  gain: number;
  q?: number;
  attack?: number;
}
interface Recipe {
  tones?: Tone[];
  noise?: Noise[];
}

const bell = (base: number, duration: number, gain: number, at = 0): Tone[] =>
  [1, 2.02, 2.41, 3.01, 4.17].map((ratio, i) => ({
    type: 'sine' as const,
    from: base * ratio,
    duration: duration / (1 + i * 0.35),
    gain: gain / (1 + i * 0.6),
    at,
  }));

const RECIPES: Record<SoundId, Recipe> = {
  sword_light: { noise: [{ filter: 'bandpass', from: 900, to: 3200, duration: 0.16, gain: 0.5, q: 1.4, attack: 0.04 }] },
  sword_heavy: { noise: [{ filter: 'bandpass', from: 320, to: 1500, duration: 0.34, gain: 0.7, q: 1.1, attack: 0.14 }] },
  parry: { tones: [...bell(1150, 0.55, 0.3)], noise: [{ filter: 'highpass', from: 4000, duration: 0.05, gain: 0.5 }] },
  block: {
    tones: [{ type: 'triangle', from: 430, to: 250, duration: 0.14, gain: 0.35 }, { type: 'square', from: 910, duration: 0.06, gain: 0.08 }],
    noise: [{ filter: 'bandpass', from: 2400, duration: 0.07, gain: 0.35, q: 2 }],
  },
  dodge: { noise: [{ filter: 'lowpass', from: 1400, to: 300, duration: 0.22, gain: 0.4, attack: 0.05 }] },
  perfect_dodge: { tones: [{ type: 'sine', from: 1320, to: 1760, duration: 0.3, gain: 0.12, attack: 0.03 }] },
  player_hit: {
    tones: [{ type: 'sine', from: 190, to: 55, duration: 0.25, gain: 0.8 }],
    noise: [{ filter: 'lowpass', from: 900, duration: 0.12, gain: 0.5 }],
  },
  enemy_hit: {
    tones: [{ type: 'triangle', from: 260, to: 90, duration: 0.14, gain: 0.5 }],
    noise: [{ filter: 'bandpass', from: 1700, duration: 0.09, gain: 0.45, q: 1 }],
  },
  // Corte: raspado grave y creciente. Estocada: dos chasquidos agudos y un tono ascendente.
  enemy_telegraph_slash: {
    tones: [{ type: 'sawtooth', from: 92, to: 150, duration: 0.46, gain: 0.16, attack: 0.2 }],
    noise: [{ filter: 'bandpass', from: 500, to: 1100, duration: 0.46, gain: 0.3, q: 5, attack: 0.25 }],
  },
  enemy_telegraph_thrust: {
    tones: [
      { type: 'square', from: 1480, duration: 0.05, gain: 0.12 },
      { type: 'square', from: 1480, duration: 0.05, gain: 0.12, at: 0.11 },
      { type: 'triangle', from: 420, to: 980, duration: 0.34, gain: 0.16, at: 0.22, attack: 0.12 },
    ],
  },
  enemy_swing: { noise: [{ filter: 'bandpass', from: 500, to: 2000, duration: 0.18, gain: 0.55, q: 1.2, attack: 0.04 }] },
  guard_break: {
    tones: [{ type: 'sawtooth', from: 240, to: 60, duration: 0.4, gain: 0.3 }],
    noise: [{ filter: 'highpass', from: 2000, duration: 0.25, gain: 0.45 }],
  },
  poise_break: {
    tones: [{ type: 'sine', from: 130, to: 45, duration: 0.45, gain: 0.7 }, ...bell(520, 0.5, 0.14)],
    noise: [{ filter: 'bandpass', from: 1200, duration: 0.2, gain: 0.45, q: 0.8 }],
  },
  alert: { tones: bell(620, 0.6, 0.14) },
  death: { tones: bell(110, 2.2, 0.4) },
  tanido: { tones: [...bell(196, 2.4, 0.5), ...bell(294, 1.8, 0.18, 0.02)] },
  heal: {
    tones: [
      { type: 'sine', from: 392, duration: 0.5, gain: 0.14, attack: 0.1 },
      { type: 'sine', from: 588, duration: 0.5, gain: 0.1, at: 0.12, attack: 0.1 },
    ],
  },
  rest: { tones: [...bell(262, 2.2, 0.22), ...bell(392, 1.8, 0.1, 0.25)] },
  denied: { tones: [{ type: 'square', from: 130, to: 100, duration: 0.09, gain: 0.12 }] },
};

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private ambience: AudioBufferSourceNode | null = null;
  private settings: Settings;
  /** Últimos sonidos pedidos (QA y pruebas e2e). */
  readonly history: SoundId[] = [];

  /** @param files nombre base → URL de los archivos de audio presentes en public/assets. */
  constructor(
    settings: Settings,
    private readonly files: ReadonlyMap<string, string> = new Map(),
  ) {
    this.settings = settings;
  }

  get unlocked(): boolean {
    return this.context !== null;
  }

  /** Llamar desde un gesto del usuario. */
  unlock(): void {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    this.context = new Ctor();
    this.master = this.context.createGain();
    this.sfx = this.context.createGain();
    this.sfx.connect(this.master);
    this.master.connect(this.context.destination);
    this.applySettings(this.settings);
    this.noiseBuffer = this.createNoise(2);
    void this.loadFiles().then(() => this.startAmbience());
  }

  applySettings(settings: Settings): void {
    this.settings = settings;
    if (!this.master || !this.sfx || !this.context) return;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.master.gain.setTargetAtTime(master, this.context.currentTime, 0.02);
    this.sfx.gain.setTargetAtTime(settings.sfxVolume, this.context.currentTime, 0.02);
  }

  suspend(): void {
    if (this.context?.state === 'running') void this.context.suspend();
  }

  resume(): void {
    if (this.context?.state === 'suspended') void this.context.resume();
  }

  handle(event: SimEvent): void {
    const cue = cueFor(event);
    if (cue) this.play(cue);
  }

  play(id: SoundId): void {
    this.history.push(id);
    if (this.history.length > 64) this.history.shift();
    if (!this.context || !this.sfx) return;

    // Archivo real; los telegraphs sin versión propia reutilizan uno genérico con otro tono.
    const telegraph = id.startsWith('enemy_telegraph_');
    const buffer = this.buffers.get(id) ?? (telegraph ? this.buffers.get('enemy_telegraph') : undefined);
    if (buffer) {
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      if (!this.buffers.has(id)) source.playbackRate.value = id === 'enemy_telegraph_slash' ? 0.8 : 1.25;
      source.connect(this.sfx);
      source.start();
      return;
    }
    this.synthesize(RECIPES[id]);
  }

  private synthesize(recipe: Recipe): void {
    const context = this.context!;
    const output = this.sfx!;
    const now = context.currentTime;
    const envelope = (gain: GainNode, start: number, duration: number, peak: number, attack: number) => {
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + Math.max(0.004, attack));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    };

    for (const tone of recipe.tones ?? []) {
      const start = now + (tone.at ?? 0);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.from, start);
      if (tone.to) oscillator.frequency.exponentialRampToValueAtTime(tone.to, start + tone.duration);
      envelope(gain, start, tone.duration, tone.gain, tone.attack ?? 0.005);
      oscillator.connect(gain).connect(output);
      oscillator.start(start);
      oscillator.stop(start + tone.duration + 0.05);
    }

    for (const noise of recipe.noise ?? []) {
      const start = now + (noise.at ?? 0);
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = this.noiseBuffer;
      filter.type = noise.filter;
      filter.Q.value = noise.q ?? 0.7;
      filter.frequency.setValueAtTime(noise.from, start);
      if (noise.to) filter.frequency.exponentialRampToValueAtTime(noise.to, start + noise.duration);
      envelope(gain, start, noise.duration, noise.gain, noise.attack ?? 0.005);
      source.connect(filter).connect(gain).connect(output);
      source.start(start);
      source.stop(start + noise.duration + 0.05);
    }
  }

  private createNoise(seconds: number): AudioBuffer {
    const context = this.context!;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x2f6b1a;
    for (let i = 0; i < data.length; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      data[i] = (seed >>> 8) / 0x800000 - 1;
    }
    return buffer;
  }

  private async loadFiles(): Promise<void> {
    await Promise.all(
      [...this.files].map(async ([name, url]) => {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          this.buffers.set(name, await this.context!.decodeAudioData(await response.arrayBuffer()));
        } catch (error) {
          console.error(`[audio] No se pudo cargar ${url}; se usa el placeholder sintetizado.`, error);
        }
      }),
    );
  }

  /** Viento suave del Atrio (o aud_sound_music_atrium / brazier_ambience si existen). */
  private startAmbience(): void {
    if (!this.context || !this.master || this.ambience) return;
    const file = this.buffers.get('music_atrium') ?? this.buffers.get('brazier_ambience');
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.loop = true;
    if (file) {
      source.buffer = file;
      gain.gain.value = 0.5;
      source.connect(gain).connect(this.master);
    } else {
      source.buffer = this.createNoise(4);
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      gain.gain.value = 0.045;
      source.connect(filter).connect(gain).connect(this.master);
    }
    source.start();
    this.ambience = source;
  }
}

/** Indexa los audios presentes: 'audio/aud_sound_parry.ogg' → 'parry'. */
export function audioFiles(assetList: readonly string[], toUrl: (path: string) => string): Map<string, string> {
  const files = new Map<string, string>();
  for (const path of assetList) {
    const match = /(?:^|\/)aud_sound_([^/]+)\.(ogg|mp3|wav)$/i.exec(path);
    if (match) files.set(match[1]!, toUrl(path));
  }
  return files;
}
