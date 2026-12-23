/**
 * Música según el estado del combate. No escucha eventos: cada fotograma se le dice en qué estado
 * está, así reintentar, descansar o morir nunca dejan una pista equivocada sonando.
 */
import type { WardenState } from '../entities/ChalkWarden';
import type { ArenaStatus } from '../sim/ArenaSim';
import { MUSIC, PHASE2_AMBIENCE, type LoopDef, type MusicTrack } from './bank';

export type MusicState = 'atrium' | 'phase1' | 'phase2' | 'victory' | 'silence';

export function musicStateFor(sim: { readonly status: ArenaStatus; readonly warden: { readonly state: WardenState; readonly phase: number } }): MusicState {
  if (sim.status === 'lost') return 'silence';
  if (sim.status === 'won') return 'victory';
  if (sim.warden.state === 'Dormant') return 'atrium';
  return sim.warden.phase > 0 ? 'phase2' : 'phase1';
}

export const TRACK_FOR: Readonly<Record<MusicState, MusicTrack | null>> = {
  atrium: 'atrium',
  phase1: 'boss_phase1',
  phase2: 'boss_phase2',
  victory: 'atrium',
  silence: null,
};

/** Al entrar en cada estado: cuánto tarda en irse lo que sonaba y cuándo entra lo nuevo (s). */
const TRANSITIONS: Readonly<Record<MusicState, { fadeOut: number; delay: number; fadeIn: number }>> = {
  atrium: { fadeOut: 1, delay: 0.3, fadeIn: 2 },
  // La entrada y el cambio de fase tienen su propio sonido: la música entra por debajo de su cola.
  phase1: { fadeOut: 1.2, delay: 3, fadeIn: 2.5 },
  phase2: { fadeOut: 1, delay: 1.8, fadeIn: 2 },
  // Deja sonar la caída del jefe y la resolución de victoria antes de volver al Atrio.
  victory: { fadeOut: 1.5, delay: 6, fadeIn: 3 },
  silence: { fadeOut: 1.5, delay: 0, fadeIn: 0 },
};

/** Curvas de igual potencia: al cruzar dos vueltas no baja el volumen. */
const curve = (fn: (x: number) => number): Float32Array => Float32Array.from({ length: 64 }, (_, i) => fn((i / 63) * (Math.PI / 2)));
const FADE_IN = curve(Math.sin);
const FADE_OUT = curve(Math.cos);

export interface Region {
  start: number;
  end: number;
}

/** Ventana de análisis y margen bajo el nivel típico a partir del cual ya no se considera parte del bucle. */
const WINDOW_S = 0.25;
const FLOOR_DB = 8;

/** Parte con cuerpo de una pista: sin el silencio ni la cola de los fundidos de entrada y salida. */
export function loopRegion(channels: readonly Float32Array[], sampleRate: number): Region {
  const length = channels[0]?.length ?? 0;
  const size = Math.max(1, Math.round(sampleRate * WINDOW_S));
  const power: number[] = [];
  for (let from = 0; from < length; from += size) {
    const to = Math.min(length, from + size);
    let sum = 0;
    for (const data of channels) for (let i = from; i < to; i += 4) sum += data[i]! * data[i]!;
    power.push(sum / Math.ceil((to - from) / 4));
  }
  const typical = [...power].sort((a, b) => a - b)[Math.floor(power.length / 2)] ?? 0;
  const floor = typical * 10 ** (-FLOOR_DB / 10);
  let first = 0;
  let last = power.length - 1;
  while (first < last && power[first]! < floor) first += 1;
  while (last > first && power[last]! < floor) last -= 1;
  return { start: (first * size) / sampleRate, end: Math.min(length, (last + 1) * size) / sampleRate };
}

/** Una pista en bucle; el final de cada vuelta se cruza con el principio de la siguiente. */
class CrossfadeLoop {
  private readonly output: GainNode;
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly overlap: number;
  private lastStart = 0;
  private stopped = false;

  constructor(
    private readonly context: AudioContext,
    private readonly buffer: AudioBuffer,
    private readonly region: Region,
    readonly def: LoopDef,
    destination: AudioNode,
    private readonly startAt: number,
    fadeIn: number,
  ) {
    this.output = context.createGain();
    this.output.gain.value = 0;
    this.output.gain.setValueAtTime(0, startAt);
    this.output.gain.linearRampToValueAtTime(def.gain, startAt + Math.max(0.05, fadeIn));
    this.output.connect(destination);
    this.overlap = Math.min(def.crossfadeS, this.length / 3);
    this.schedule(startAt, false);
    this.schedule(startAt + this.period, true);
  }

  private get length(): number {
    return this.region.end - this.region.start;
  }

  private get period(): number {
    return this.length - this.overlap;
  }

  private schedule(at: number, crossfade: boolean): void {
    const source = this.context.createBufferSource();
    source.buffer = this.buffer;
    const gain = this.context.createGain();
    if (crossfade) gain.gain.setValueCurveAtTime(FADE_IN, at, this.overlap);
    gain.gain.setValueCurveAtTime(FADE_OUT, at + this.period, this.overlap);
    source.connect(gain).connect(this.output);
    source.start(at, this.region.start, this.length);
    this.sources.add(source);
    this.lastStart = at;
    // Siempre queda una vuelta programada por delante.
    source.onended = () => {
      this.sources.delete(source);
      if (!this.stopped) this.schedule(this.lastStart + this.period, true);
    };
  }

  /** Segundos que faltan para que empiece a sonar. */
  get startsIn(): number {
    return Math.max(0, this.startAt - this.context.currentTime);
  }

  stop(fadeOut: number): void {
    this.stopped = true;
    const now = this.context.currentTime;
    // Si aún no había empezado, no hay nada que fundir: se calla ya.
    const fade = now < this.startAt ? 0 : fadeOut;
    const level = fade > 0 ? this.output.gain.value : 0;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueAtTime(level, now);
    this.output.gain.linearRampToValueAtTime(0, now + fade + 0.01);
    for (const source of this.sources) source.stop(now + fade + 0.02);
  }
}

export class MusicDirector {
  state: MusicState = 'silence';
  private music: CrossfadeLoop | null = null;
  private ambience: CrossfadeLoop | null = null;
  private readonly regions = new WeakMap<AudioBuffer, Region>();

  constructor(
    private readonly context: AudioContext,
    private readonly destination: AudioNode,
    private readonly bufferFor: (file: string) => AudioBuffer | undefined,
  ) {}

  /** Archivos sonando o programados (QA). */
  get playing(): string[] {
    return [this.music, this.ambience].flatMap((loop) => (loop ? [loop.def.file] : []));
  }

  setState(state: MusicState): void {
    if (state === this.state) return;
    this.state = state;
    this.apply(TRANSITIONS[state]);
  }

  /** Tras cargar un archivo: arranca lo que ya debería estar sonando. */
  refresh(): void {
    this.apply(TRANSITIONS[this.state]);
  }

  private apply(transition: { fadeOut: number; delay: number; fadeIn: number }): void {
    const track = TRACK_FOR[this.state];
    this.music = this.swap(this.music, track ? MUSIC[track] : null, transition);
    this.ambience = this.swap(this.ambience, this.state === 'phase2' ? PHASE2_AMBIENCE : null, { fadeOut: 2, delay: 1, fadeIn: 3 });
  }

  private swap(
    current: CrossfadeLoop | null,
    wanted: LoopDef | null,
    { fadeOut, delay, fadeIn }: { fadeOut: number; delay: number; fadeIn: number },
  ): CrossfadeLoop | null {
    // La misma pista sigue, salvo que aún esté esperando más de lo que pide el estado nuevo
    // (p. ej. reintentar justo después de la victoria).
    if (current && current.def.file === wanted?.file && current.startsIn <= delay + 0.1) return current;
    current?.stop(fadeOut);
    const buffer = wanted && this.bufferFor(wanted.file);
    if (!wanted || !buffer) return null;
    return new CrossfadeLoop(this.context, buffer, this.regionOf(buffer), wanted, this.destination, this.context.currentTime + delay, fadeIn);
  }

  private regionOf(buffer: AudioBuffer): Region {
    let region = this.regions.get(buffer);
    if (!region) {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
      region = loopRegion(channels, buffer.sampleRate);
      this.regions.set(buffer, region);
    }
    return region;
  }
}
