/**
 * Siete escenarios de la segunda iteración del Custodio: alejarse, huir corriendo, rodear en
 * cada sentido, pegarse, castigar huecos sin defenderse y jugar bien. Los umbrales dejan margen
 * sobre lo medido; todos salvo «pegarse» fallaban con la versión anterior.
 */
import { describe, expect, it } from 'vitest';
import { CHALK_WARDEN_DATA, PLAYER_DATA } from '../../src/data';
import { createBot, type BotStyle } from '../../src/qa/bots';
import { ArenaSim } from '../../src/sim/ArenaSim';
import { worldToScreen } from '../../src/world/IsometricCoordinates';
import { Harness, loadArena, openArena } from '../support/simHarness';

/** El mismo Custodio con vida casi infinita, para medir conducta sin que cambie de fase solo. */
const immortal = () => ({ ...structuredClone(CHALK_WARDEN_DATA), maxHp: 1_000_000 });

const distance = (h: Harness): number => Math.hypot(h.player.pos.x - h.warden.pos.x, h.player.pos.y - h.warden.pos.y);

/** Alejarse en línea recta por un llano sin paredes; con `sprint`, corriendo 2,5 s de cada 4. */
function flee(sprint: boolean, phase: number, seed: number): { hits: number; meanDistance: number } {
  const arena = openArena();
  arena.bounds = { minX: -60_000, minY: -60_000, maxX: 60_000, maxY: 60_000 };
  const h = new Harness({ arena, enemy: immortal(), seed });
  h.warden.phase = phase;
  h.warden.fsm.go('Approach');
  let total = 0;
  let samples = 0;
  for (let t = 0; t < 30_000; t += 5) {
    const away = worldToScreen({ x: h.player.pos.x - h.warden.pos.x, y: h.player.pos.y - h.warden.pos.y });
    const length = Math.hypot(away.x, away.y) || 1;
    h.holdMove(away.x / length, away.y / length);
    h.holdSprint(sprint && t % 4000 < 2500);
    h.run(5);
    h.player.health.reset();
    if (t % 100 === 0) {
      total += distance(h);
      samples += 1;
    }
  }
  return { hits: h.count('damage', (e) => e.target === 'player'), meanDistance: total / samples };
}

/** Proporción de golpes del Custodio que tocan a un bot que no puede morir (mapa real). */
function hitRate(style: BotStyle, phase: number): number {
  let attacks = 0;
  let hits = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = new ArenaSim(loadArena(), { playerData: PLAYER_DATA, enemyData: immortal(), seed, start: 'boss' });
    sim.warden.phase = phase;
    const bot = createBot(style, seed);
    let open = false;
    while (sim.timeMs < 45_000) {
      for (const event of sim.step(bot(sim))) {
        if (event.type === 'enemyAttack') {
          attacks += 1;
          open = true;
        } else if (open && event.type === 'damage' && event.target === 'player') {
          hits += 1;
          open = false;
        }
      }
      sim.player.health.reset();
    }
  }
  return hits / attacks;
}

/** Combate completo contra el Custodio tal como se juega. */
function fight(style: BotStyle, seed: number): { won: boolean; seconds: number } {
  const sim = new ArenaSim(loadArena(), { playerData: PLAYER_DATA, enemyData: CHALK_WARDEN_DATA, seed, start: 'boss' });
  const bot = createBot(style, seed);
  while (sim.status === 'fighting' && sim.timeMs < 600_000) sim.step(bot(sim));
  return { won: sim.status === 'won', seconds: sim.timeMs / 1000 };
}

const PHASES = [0, 1];
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

describe('escenarios del Custodio', () => {
  it('1 · alejarse andando no rompe el combate: lo alcanza y le acierta', () => {
    for (const phase of PHASES) {
      const runs = [1, 2, 3].map((seed) => flee(false, phase, seed));
      const perMinute = runs.reduce((sum, run) => sum + run.hits, 0) / 1.5;
      expect(perMinute, `fase ${phase + 1}: golpes por minuto`).toBeGreaterThanOrEqual(5);
      for (const run of runs) expect(run.meanDistance, `fase ${phase + 1}: distancia media`).toBeLessThan(650);
    }
  });

  it('2 · huir corriendo tampoco libra del todo', () => {
    for (const phase of PHASES) {
      const runs = [1, 2, 3].map((seed) => flee(true, phase, seed));
      expect(runs.reduce((sum, run) => sum + run.hits, 0) / 1.5, `fase ${phase + 1}: golpes por minuto`).toBeGreaterThanOrEqual(1);
      for (const run of runs) expect(run.meanDistance, `fase ${phase + 1}: distancia media`).toBeLessThan(800);
    }
  });

  it('3 · rodear en sentido horario ya no evita la mayoría de golpes', () => {
    for (const phase of PHASES) expect(hitRate('circler_cw', phase), `fase ${phase + 1}`).toBeGreaterThan(0.58);
  });

  it('4 · rodear en sentido antihorario ya no evita la mayoría de golpes', () => {
    for (const phase of PHASES) expect(hitRate('circler_ccw', phase), `fase ${phase + 1}`).toBeGreaterThan(0.58);
  });

  it('5 · pegarse a él se castiga', () => {
    for (const phase of PHASES) expect(hitRate('hugger', phase), `fase ${phase + 1}`).toBeGreaterThan(0.9);
    expect(SEEDS.every((seed) => !fight('hugger', seed).won)).toBe(true);
  });

  it('6 · castigar huecos sin defenderse no basta', () => {
    expect(SEEDS.filter((seed) => fight('punisher', seed).won)).toEqual([]);
  });

  it('7 · jugando bien se vence, en un combate de 2 a 4 minutos', () => {
    const wins = SEEDS.map((seed) => fight('competent', seed))
      .filter((result) => result.won)
      .map((result) => result.seconds)
      .sort((a, b) => a - b);
    expect(wins.length).toBeGreaterThanOrEqual(4);
    const median = wins[Math.floor(wins.length / 2)]!;
    expect(median).toBeGreaterThan(130);
    expect(median).toBeLessThan(240);
  });
});
