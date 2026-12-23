/** Banco de sonidos, señales por evento, música por estado y pisadas. */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOOP_FILES, MUSIC, PHASE2_AMBIENCE, SAMPLES, type SampleDef } from '../../src/audio/bank';
import { cuesFor, SOUND_IDS, TELEGRAPH_CUES, VICTORY_STING_DELAY_MS, type SoundId } from '../../src/audio/cues';
import { FOOTFALL_FRAMES, footstepGain, FootstepTracker } from '../../src/audio/footsteps';
import { loopRegion, musicStateFor, TRACK_FOR } from '../../src/audio/music';
import { SHEETS } from '../../src/animation/spec';
import { CHALK_WARDEN_DATA } from '../../src/data';
import type { SimEvent } from '../../src/sim/events';
import { Harness } from '../support/simHarness';

const delivered = readdirSync(new URL('../../public/assets/audio/', import.meta.url))
  .map((name) => /^aud_sound_(.+)\.(ogg|mp3|wav)$/i.exec(name)?.[1])
  .filter((name): name is string => name !== undefined);

const samples = Object.values(SAMPLES).flatMap((entry): readonly SampleDef[] => ('file' in entry ? [entry] : entry));
const bankFiles = new Set([...samples.map((def) => def.file), ...LOOP_FILES]);

const ids = (event: SimEvent): SoundId[] => cuesFor(event).map((cue) => cue.id);
const at = { x: 0, y: 0 };

describe('banco de sonidos', () => {
  it('todo archivo que nombra el banco existe en public/assets/audio', () => {
    expect([...bankFiles].filter((file) => !delivered.includes(file))).toEqual([]);
  });

  it('ningún archivo de la carpeta queda sin usar (p. ej. por un nombre mal escrito)', () => {
    // Además de los del banco, se cargan por nombre las señales de cues.ts y los genéricos del manifiesto.
    const byName = new Set<string>([...SOUND_IDS, 'enemy_telegraph', 'brazier_ambience']);
    expect(delivered.filter((file) => !bankFiles.has(file) && !byName.has(file))).toEqual([]);
  });

  it('las tres pistas y el ambiente de la segunda fase son bucles distintos', () => {
    expect(new Set([...Object.values(MUSIC), PHASE2_AMBIENCE].map((loop) => loop.file)).size).toBe(4);
  });
});

describe('señales por evento', () => {
  it('el ligero suena al lanzarlo y el fuerte al bajar la hoja', () => {
    const facing = { x: 1, y: 0 };
    expect(ids({ type: 'playerAttack', attack: 'light1', kind: 'light', at, facing })).toEqual(['sword_light']);
    expect(ids({ type: 'playerStrike', attack: 'light1', kind: 'light', at })).toEqual([]);
    expect(ids({ type: 'playerAttack', attack: 'heavy', kind: 'heavy', at, facing })).toEqual([]);
    expect(ids({ type: 'playerStrike', attack: 'heavy', kind: 'heavy', at })).toEqual(['sword_heavy']);
  });

  it('cada ataque del jefe tiene un aviso con archivo', () => {
    for (const attack of Object.keys(CHALK_WARDEN_DATA.attacks)) {
      const cue = TELEGRAPH_CUES[attack as keyof typeof TELEGRAPH_CUES];
      expect(SAMPLES[cue], attack).toBeDefined();
    }
  });

  it('el despertar y la muerte del jefe suenan en dos tiempos; la del Vigía no usa los del jefe', () => {
    expect(ids({ type: 'enemyAlert', at })).toEqual(['alert', 'boss_intro']);
    expect(cuesFor({ type: 'death', actor: 'warden', at })).toEqual([
      { id: 'boss_death' },
      { id: 'boss_victory', delayMs: VICTORY_STING_DELAY_MS },
    ]);
    expect(ids({ type: 'death', actor: 'player', at })).toEqual(['death']);
  });
});

describe('golpe fuerte en la simulación', () => {
  it('anuncia el golpe una sola vez, al entrar en la ventana activa', () => {
    const h = new Harness();
    h.press('heavy').run(315);
    expect(h.count('playerStrike')).toBe(0);
    h.run(1000);
    expect(h.count('playerStrike', (e) => e.kind === 'heavy')).toBe(1);
  });

  it('si el jefe interrumpe la preparación, no hay golpe que sonar', () => {
    const h = new Harness();
    // El corte avisa 500 ms: se pulsa el fuerte 150 ms antes de que llegue.
    h.forceAttack('slash').run(350).press('heavy').run(1000);
    expect(h.count('damage', (e) => e.target === 'player')).toBe(1);
    expect(h.count('playerStrike')).toBe(0);
  });
});

describe('música según el combate', () => {
  const warden = (state: 'Dormant' | 'Approach' | 'Dead', phase = 0) => ({ state, phase });

  it('sigue el estado de la pelea', () => {
    expect(musicStateFor({ status: 'fighting', warden: warden('Dormant') })).toBe('atrium');
    expect(musicStateFor({ status: 'fighting', warden: warden('Approach') })).toBe('phase1');
    expect(musicStateFor({ status: 'fighting', warden: warden('Approach', 1) })).toBe('phase2');
    expect(musicStateFor({ status: 'won', warden: warden('Dead', 1) })).toBe('victory');
    expect(musicStateFor({ status: 'lost', warden: warden('Approach', 1) })).toBe('silence');
  });

  it('asigna las tres pistas y calla al morir', () => {
    expect(TRACK_FOR).toEqual({ atrium: 'atrium', phase1: 'boss_phase1', phase2: 'boss_phase2', victory: 'atrium', silence: null });
  });

  it('el bucle se salta el silencio de los extremos del archivo', () => {
    const rate = 1000;
    const track = new Float32Array(11 * rate);
    track.fill(0.2, 1 * rate, 9 * rate);
    expect(loopRegion([track, track], rate)).toEqual({ start: 1, end: 9 });
    expect(loopRegion([new Float32Array(rate)], rate)).toEqual({ start: 0, end: 1 });
  });
});

describe('pisadas del Custodio', () => {
  it('suena una vez por apoyo (dos por ciclo de marcha) y solo si avanza', () => {
    const tracker = new FootstepTracker();
    let steps = 0;
    for (let cycle = 0; cycle < 3; cycle += 1) {
      for (let frame = 0; frame < SHEETS.greatsword.clips['2hWalk']; frame += 1) {
        // Cada fotograma se ve dos veces: solo cuenta la primera.
        if (tracker.step('2hWalk', frame, 0.7)) steps += 1;
        if (tracker.step('2hWalk', frame, 0.7)) steps += 1;
      }
    }
    expect(steps).toBe(3 * FOOTFALL_FRAMES.length);
    const [footfall] = FOOTFALL_FRAMES;
    expect(tracker.step('2hWalk', 0, 0)).toBe(false);
    expect(tracker.step('2hWalk', footfall!, 0)).toBe(false);
    expect(tracker.step('2hIdle5', footfall!, 0.7)).toBe(false);
  });

  it('no pierde apoyos aunque se salten fotogramas, tampoco al recular', () => {
    const count = SHEETS.greatsword.clips['2hWalk'];
    for (const direction of [1, -1]) {
      const tracker = new FootstepTracker();
      let steps = 0;
      // Tres ciclos de dos en dos fotogramas.
      for (let k = 0; k <= 3 * count; k += 2) if (tracker.step('2hWalk', (((direction * k) % count) + count) % count, 4)) steps += 1;
      expect(steps).toBe(3 * FOOTFALL_FRAMES.length);
    }
  });

  it('suena más flojo de lejos, sin llegar a perderse', () => {
    expect(footstepGain(0)).toBe(1);
    expect(footstepGain(300)).toBeCloseTo(0.7, 5);
    expect(footstepGain(5000)).toBe(0.3);
  });
});
