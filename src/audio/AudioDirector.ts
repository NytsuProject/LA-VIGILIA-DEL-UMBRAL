/**
 * Audio con WebAudio. Usa los archivos de public/assets/audio según audio/bank.ts y, si falta
 * alguno, un sintetizador placeholder. Descarga al arrancar, pero no crea el AudioContext ni suena
 * nada hasta la primera interacción (política de autoplay).
 */
import type { Settings } from '../persistence/SaveManager';
import type { SimEvent } from '../sim/events';
import { LOOP_FILES, SAMPLES, type SampleDef } from './bank';
import { cuesFor, type SoundId } from './cues';
import { MusicDirector, type MusicState } from './music';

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

/** Placeholders para lo que no tiene archivo (o si falta en la carpeta). */
const RECIPES: Partial<Record<SoundId, Recipe>> = {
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
  // Revés: como el corte, más agudo. Hendidura: chirrido metálico. Caída: retumbo que sube y campanada.
  enemy_telegraph_backslash: {
    tones: [{ type: 'sawtooth', from: 140, to: 230, duration: 0.46, gain: 0.14, attack: 0.2 }],
    noise: [{ filter: 'bandpass', from: 900, to: 1900, duration: 0.46, gain: 0.3, q: 5, attack: 0.25 }],
  },
  enemy_telegraph_cleave: {
    tones: [{ type: 'square', from: 230, to: 170, duration: 0.5, gain: 0.07, attack: 0.25 }],
    noise: [{ filter: 'highpass', from: 2400, to: 5200, duration: 0.5, gain: 0.2, q: 6, attack: 0.3 }],
  },
  enemy_telegraph_overhead: {
    tones: [{ type: 'sine', from: 55, to: 150, duration: 0.8, gain: 0.5, attack: 0.45 }, ...bell(330, 0.7, 0.1, 0.4)],
  },
  // Barrido: viento largo. Estallido: crepitar que se acumula. Brote: suelo que retumba.
  enemy_telegraph_sweep: {
    tones: [{ type: 'sawtooth', from: 64, to: 112, duration: 0.72, gain: 0.14, attack: 0.4 }],
    noise: [{ filter: 'bandpass', from: 220, to: 950, duration: 0.72, gain: 0.45, q: 2, attack: 0.45 }],
  },
  enemy_telegraph_burst: {
    tones: [{ type: 'sine', from: 90, to: 260, duration: 0.9, gain: 0.3, attack: 0.6 }],
    noise: [{ filter: 'bandpass', from: 1700, to: 4400, duration: 0.9, gain: 0.3, q: 9, attack: 0.65 }],
  },
  enemy_telegraph_eruption: {
    tones: [{ type: 'triangle', from: 48, to: 82, duration: 0.76, gain: 0.4, attack: 0.3 }],
    noise: [{ filter: 'lowpass', from: 180, to: 620, duration: 0.76, gain: 0.65, attack: 0.3 }],
  },
  enemy_feint: { noise: [{ filter: 'bandpass', from: 1500, to: 600, duration: 0.11, gain: 0.55, q: 2 }] },
  phase_shift: { tones: [...bell(147, 2, 0.34), { type: 'sine', from: 70, to: 38, duration: 1.4, gain: 0.4 }] },
  deflect: {
    tones: [{ type: 'triangle', from: 320, to: 290, duration: 0.09, gain: 0.25 }],
    noise: [{ filter: 'bandpass', from: 3000, duration: 0.05, gain: 0.3, q: 3 }],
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

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export interface PlayOptions {
  delayMs?: number;
  /** Multiplica la ganancia del banco (p. ej. por distancia). */
  gain?: number;
}

/** Volumen de la música con el juego en pausa. */
const DUCKED = 0.35;
/** Silencio inicial: por debajo de −45 dB. */
const SILENCE = 10 ** (-45 / 20);
const HISTORY = 512;

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private musicDirector: MusicDirector | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windBuffer: AudioBuffer | null = null;
  private readonly downloads = new Map<string, Promise<ArrayBuffer | null>>();
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly leadIns = new Map<AudioBuffer, number>();
  private telegraph: Voice | null = null;
  private readonly stingers = new Set<Voice>();
  private turn = 0;
  private musicState: MusicState = 'silence';
  private ducked = false;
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

  /** Archivos ya descodificados (QA). */
  get loaded(): string[] {
    return [...this.buffers.keys()].sort();
  }

  /** Estado de la música pedido y pistas sonando (QA). */
  get musicStatus(): { state: MusicState; playing: string[] } {
    return { state: this.musicState, playing: this.musicDirector?.playing ?? [] };
  }

  /**
   * Empieza a descargar sin esperar al primer gesto, para que el audio esté listo al entrar.
   * Los efectos van delante: la música y el ambiente pesan mucho más y no deben retrasarlos.
   */
  prefetch(): void {
    const byUrgency = [...this.files].sort(([a], [b]) => Number(LOOP_FILES.has(a)) - Number(LOOP_FILES.has(b)));
    for (const [name, url] of byUrgency) {
      if (this.downloads.has(name)) continue;
      const download = fetch(url, { priority: LOOP_FILES.has(name) ? 'low' : 'auto' })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.arrayBuffer();
        })
        .catch((error: unknown) => {
          console.error(`[audio] No se pudo descargar ${url}; se usa el placeholder sintetizado.`, error);
          return null;
        });
      this.downloads.set(name, download);
    }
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
    this.music = this.context.createGain();
    this.sfx.connect(this.master);
    this.music.connect(this.master);
    // Limitador: varios golpes a la vez no deben saturar.
    const limiter = this.context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    // El compresor de WebAudio compensa ganancia por sí mismo; esto la devuelve.
    const trim = this.context.createGain();
    trim.gain.value = 0.8;
    this.master.connect(limiter).connect(trim).connect(this.context.destination);
    this.applySettings(this.settings);
    this.noiseBuffer = this.createNoise(2);
    this.musicDirector = new MusicDirector(this.context, this.music, (file) => this.loopBuffer(file));
    this.musicDirector.setState(this.musicState);
    void this.load();
  }

  applySettings(settings: Settings): void {
    this.settings = settings;
    if (!this.master || !this.sfx || !this.context) return;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.master.gain.setTargetAtTime(master, this.context.currentTime, 0.02);
    this.sfx.gain.setTargetAtTime(settings.sfxVolume, this.context.currentTime, 0.02);
    this.applyMusicVolume();
  }

  setMusicState(state: MusicState): void {
    this.musicState = state;
    this.musicDirector?.setState(state);
  }

  /** Baja la música mientras el juego está en pausa. */
  setDucked(ducked: boolean): void {
    if (ducked === this.ducked) return;
    this.ducked = ducked;
    this.applyMusicVolume();
  }

  suspend(): void {
    if (this.context?.state === 'running') void this.context.suspend();
  }

  resume(): void {
    if (this.context?.state === 'suspended') void this.context.resume();
  }

  handle(event: SimEvent): void {
    // El aviso en curso se calla si el golpe ya no va a llegar.
    const interrupted =
      event.type === 'enemyFeint' || event.type === 'poiseBreak' || event.type === 'death' || (event.type === 'tanido' && event.hit);
    if (interrupted) this.cutTelegraph();
    // Si cae el Vigía, lo que quede programado del jefe ya no tiene sentido.
    if (event.type === 'death' && event.actor === 'player') this.stopStingers();
    for (const cue of cuesFor(event)) this.play(cue.id, { delayMs: cue.delayMs });
  }

  /** Al reintentar o salir: corta lo que dure varios segundos. */
  reset(): void {
    this.cutTelegraph();
    this.stopStingers();
  }

  play(id: SoundId, { delayMs = 0, gain = 1 }: PlayOptions = {}): void {
    this.history.push(id);
    if (this.history.length > HISTORY) this.history.shift();
    if (!this.context || !this.sfx) return;

    const def = this.sampleFor(id);
    // Los avisos sin archivo pueden usar el genérico del manifiesto (aud_sound_enemy_telegraph).
    const generic = id.startsWith('enemy_telegraph_') ? this.buffers.get('enemy_telegraph') : undefined;
    const buffer = this.buffers.get(def.file) ?? generic;
    if (!buffer) {
      const recipe = RECIPES[id] ?? (id === 'boss_death' ? RECIPES.death : undefined);
      if (recipe) this.synthesize(recipe, delayMs / 1000);
      return;
    }

    const voice = this.playSample(buffer, def, this.context.currentTime + delayMs / 1000, gain);
    if (id.startsWith('enemy_telegraph_')) this.telegraph = voice;
    if (def.stinger) {
      this.stingers.add(voice);
      voice.source.onended = () => this.stingers.delete(voice);
    }
  }

  /** Lo que dice el banco, salvo que haya un archivo con el nombre exacto de la señal. */
  private sampleFor(id: SoundId): SampleDef {
    const entry = SAMPLES[id];
    const def = entry && ('file' in entry ? entry : entry[this.turn++ % entry.length]);
    return !def || (def.file !== id && this.files.has(id)) ? { file: id } : def;
  }

  private playSample(buffer: AudioBuffer, def: SampleDef, at: number, gain: number): Voice {
    const context = this.context!;
    const rate = def.rate ?? 1;
    const from = def.from ?? this.leadIn(buffer);
    const length = Math.min(def.length ?? buffer.duration - from, buffer.duration - from);
    const level = (def.gain ?? 1) * gain;
    const end = at + length / rate;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const node = context.createGain();
    // Entradas y salidas suaves: cortar a mitad de una onda chasquea.
    node.gain.setValueAtTime(from > 0 ? 0 : level, at);
    node.gain.linearRampToValueAtTime(level, at + 0.008);
    node.gain.setValueAtTime(level, Math.max(at + 0.008, end - 0.03));
    node.gain.linearRampToValueAtTime(0, end);
    source.connect(node).connect(this.sfx!);
    source.start(at, from, length);
    return { source, gain: node };
  }

  /** Segundos de silencio al principio del archivo (se calcula una vez). */
  private leadIn(buffer: AudioBuffer): number {
    let lead = this.leadIns.get(buffer);
    if (lead === undefined) {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
      let first = 0;
      while (first < buffer.length && channels.every((data) => Math.abs(data[first]!) < SILENCE)) first += 1;
      lead = first < buffer.length ? Math.max(0, first / buffer.sampleRate - 0.004) : 0;
      this.leadIns.set(buffer, lead);
    }
    return lead;
  }

  private fadeOut({ source, gain }: Voice, seconds: number): void {
    const now = this.context!.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    source.stop(now + seconds + 0.01);
  }

  private cutTelegraph(): void {
    if (this.telegraph && this.context) this.fadeOut(this.telegraph, 0.06);
    this.telegraph = null;
  }

  private stopStingers(): void {
    if (this.context) for (const voice of this.stingers) this.fadeOut(voice, 0.3);
    this.stingers.clear();
  }

  private applyMusicVolume(): void {
    if (!this.music || !this.context) return;
    const level = this.settings.musicVolume * (this.ducked ? DUCKED : 1);
    this.music.gain.setTargetAtTime(level, this.context.currentTime, 0.1);
  }

  /** Los efectos primero (hacen falta ya); la música y el ambiente, según llegan. */
  private async load(): Promise<void> {
    this.prefetch();
    const decode = async (name: string): Promise<void> => {
      const data = await this.downloads.get(name);
      if (!data || !this.context) return;
      try {
        this.buffers.set(name, await this.context.decodeAudioData(data));
      } catch (error) {
        console.error(`[audio] No se pudo descodificar ${name}; se usa el placeholder sintetizado.`, error);
      }
    };
    const names = [...this.files.keys()];
    await Promise.all(names.filter((name) => !LOOP_FILES.has(name)).map(decode));
    await Promise.all(
      names
        .filter((name) => LOOP_FILES.has(name))
        .map(async (name) => {
          await decode(name);
          this.musicDirector?.refresh();
        }),
    );
    this.musicDirector?.refresh();
  }

  /** Sin música del Atrio: el ambiente del manifiesto o, si tampoco está, un viento suave. */
  private loopBuffer(file: string): AudioBuffer | undefined {
    const buffer = this.buffers.get(file);
    if (buffer || file !== 'music_atrium' || this.files.has(file)) return buffer;
    if (this.files.has('brazier_ambience')) return this.buffers.get('brazier_ambience');
    return (this.windBuffer ??= this.createWind(8));
  }

  private synthesize(recipe: Recipe, delay: number): void {
    const context = this.context!;
    const output = this.sfx!;
    const now = context.currentTime + delay;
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

  /** Viento suave del Atrio: ruido pasado por un filtro grave. */
  private createWind(seconds: number): AudioBuffer {
    const context = this.context!;
    const buffer = this.createNoise(seconds);
    const data = buffer.getChannelData(0);
    const smoothing = 1 - Math.exp((-2 * Math.PI * 320) / context.sampleRate);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      last += smoothing * (data[i]! - last);
      data[i] = last * 0.1;
    }
    return buffer;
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
