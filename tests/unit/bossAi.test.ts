/** IA de jefe del Custodio: reglas de datos, fases, combos, amagos, memoria y justicia. */
import { describe, expect, it } from 'vitest';
import { PlayerMemory, type ObservedPlayer } from '../../src/ai/PlayerMemory';
import { hitboxOverlaps } from '../../src/combat/Hitbox';
import { add, normalize, scale, type Vec2 } from '../../src/core/math';
import { CHALK_WARDEN_DATA, validateEnemy } from '../../src/data';
import type { EnemyAttackId, EnemyData, EnemyPattern } from '../../src/data/types';
import { escapeDirection } from '../../src/qa/bots';
import type { SimEvent } from '../../src/sim/events';
import { worldToScreen } from '../../src/world/IsometricCoordinates';
import { Harness, openArena } from '../support/simHarness';

const data = (): EnemyData => structuredClone(CHALK_WARDEN_DATA);
const pattern = (enemy: EnemyData, id: string): EnemyPattern => enemy.patterns.find((p) => p.id === id)!;

/** Custodio que solo conoce un patrón (disponible en ambas fases), ya persiguiendo a `dist`. */
function duel(id: string, dist: number, phase = 0, enemy: EnemyData = data()): Harness {
  enemy.movement.longRangeChance = 1;
  enemy.patterns = [{ ...pattern(enemy, id), weights: { dominio: 1, despertar: 1 } }];
  const arena = openArena();
  arena.enemySpawn = { x: dist, y: 0 };
  const h = new Harness({ arena, enemy });
  h.warden.phase = phase;
  h.warden.fsm.go('Approach');
  return h;
}

type Telegraph = Extract<SimEvent, { type: 'enemyTelegraph' }>;
const telegraphs = (h: Harness): Telegraph[] => h.events.filter((e): e is Telegraph => e.type === 'enemyTelegraph');

/** Distancia de partida dentro del rango del primer golpe. */
const startingDistance = (enemy: EnemyData, id: string): number => {
  const { minRange, maxRange } = enemy.attacks[pattern(enemy, id).steps[0]!.move].engage;
  return Math.min(maxRange - 5, Math.max(minRange + 10, 90));
};

describe('datos del jefe', () => {
  it('los patrones publicados cumplen las reglas de justicia', () => {
    expect(validateEnemy(CHALK_WARDEN_DATA)).toEqual([]);
  });

  it('rechaza avisos demasiado cortos, combos sin margen, amagos sin remate y ataques inexistentes', () => {
    const short = data();
    short.attacks.slash.telegraphMs = 300;
    expect(validateEnemy(short).join()).toContain('< 450 ms');

    const rushed = data();
    pattern(rushed, 'castigo_frontal').steps[1] = { move: 'thrust', gapMs: 0, windupMs: 450 };
    expect(validateEnemy(rushed).join()).toContain('no dan margen para reaccionar');

    const loose = data();
    pattern(loose, 'corte').steps = [{ move: 'slash', feintAtMs: 300 }];
    expect(validateEnemy(loose).join()).toContain('un amago necesita un golpe después');

    const unknown = data();
    pattern(unknown, 'corte').steps = [{ move: 'kick' as EnemyAttackId }];
    expect(validateEnemy(unknown).join()).toContain('ataque desconocido kick');
  });
});

describe('fases', () => {
  it('a media vida se transforma: no ataca, no recibe daño y luego usa los patrones de la fase 2', () => {
    const h = new Harness({ enemy: data() });
    h.run(5); // despierta
    h.warden.health.damage(h.warden.health.max / 2);
    h.run(5);
    expect(h.warden.state).toBe('Transition');
    expect(h.warden.phaseData.id).toBe('despertar');
    expect(h.count('enemyPhase')).toBe(1);

    const hp = h.warden.health.current;
    h.aimToward(1, 0).press('light').run(600);
    expect(h.warden.health.current).toBe(hp);
    expect(h.count('deflected')).toBe(1);

    h.run(CHALK_WARDEN_DATA.phases[1]!.transitionMs - 610);
    expect(h.count('enemyTelegraph')).toBe(0);
    h.until(() => h.warden.state === 'Telegraph', 3000);
    expect(h.count('enemyPhase')).toBe(1);
  });

  it('el cambio de fase no corta un golpe ya anunciado', () => {
    const h = duel('corte', 90);
    h.until(() => h.warden.state === 'Telegraph');
    h.warden.health.damage(h.warden.health.max * 0.6);
    h.run(400);
    expect(h.warden.state).toBe('Telegraph');
    expect(h.warden.phase).toBe(0);
    h.until(() => h.warden.state === 'Transition', 1500);
    expect(h.count('enemyAttack')).toBe(1);
  });

  it('los patrones de la fase 2 no aparecen antes de llegar a ella', () => {
    const phaseTwoOnly = CHALK_WARDEN_DATA.patterns.filter((p) => p.weights.dominio === undefined).map((p) => p.id);
    expect(phaseTwoOnly.length).toBeGreaterThan(3);
    const seen = (phase: number): Set<string> => {
      const ids = new Set<string>();
      for (let seed = 1; seed <= 6; seed += 1) {
        const h = new Harness({ enemy: data(), seed });
        h.warden.phase = phase;
        for (let t = 0; t < 20_000; t += 100) {
          h.player.health.reset();
          h.run(100);
        }
        for (const e of telegraphs(h)) ids.add(e.pattern!);
      }
      return ids;
    };
    const first = seen(0);
    expect(phaseTwoOnly.filter((id) => first.has(id))).toEqual([]);
    expect(phaseTwoOnly.filter((id) => seen(1).has(id)).length).toBeGreaterThan(3);
  });
});

describe('combos y amagos', () => {
  it('encadena los golpes en orden y avisa de que habrá más', () => {
    const h = duel('presion_doble', 90, 1);
    const chains: boolean[] = [];
    let last = 0;
    h.until(() => {
      h.player.health.reset();
      const starts = telegraphs(h).length;
      if (starts > last) chains.push(h.warden.attack!.chains);
      last = starts;
      return h.warden.state === 'Reposition';
    }, 8000);
    expect(telegraphs(h).map((e) => [e.attack, e.step])).toEqual([['slash', 0], ['backslash', 1], ['overhead', 2]]);
    expect(chains).toEqual([true, true, false]);
  });

  it('si el jugador se sale, abandona el combo y queda expuesto', () => {
    const h = duel('castigo_frontal', 90);
    h.until(() => h.warden.state === 'Attack');
    h.player.pos = add(h.warden.pos, scale(h.warden.facing, -250));
    h.until(() => h.warden.state === 'Recovery' && !h.warden.linking, 2000);
    expect(h.warden.combo).toBeNull();
    expect(h.warden.recoveryMs).toBe(CHALK_WARDEN_DATA.attacks.slash.recoveryMs);
    h.run(2000);
    expect(telegraphs(h).map((e) => e.attack)).toEqual(['slash']);
  });

  it('el amago corta el aviso sin golpe y sigue con el golpe real', () => {
    const h = duel('amago_barrido', 90, 1);
    const start = h.until(() => h.warden.state === 'Telegraph');
    const cut = h.until(() => h.count('enemyFeint') === 1);
    expect(start).toBeLessThan(1000);
    expect(cut).toBe(pattern(CHALK_WARDEN_DATA, 'amago_barrido').steps[0]!.feintAtMs);
    expect(h.count('enemyAttack')).toBe(0);
    expect(h.player.health.current).toBe(100);
    h.until(() => h.count('enemyAttack') === 1, 2000);
    expect(telegraphs(h).map((e) => e.attack)).toEqual(['overhead', 'sweep']);
  });

  it('la estocada de avance recorre el paso y golpea toda la franja anunciada', () => {
    // Partiendo de 295 px el paso cabe entero sin llegar junto al jugador.
    const h = duel('avance', 295);
    h.until(() => h.warden.state === 'Telegraph');
    const from = h.warden.pos;
    h.until(() => h.warden.state === 'Attack');
    const moved = Math.hypot(h.warden.pos.x - from.x, h.warden.pos.y - from.y);
    expect(moved).toBeCloseTo(CHALK_WARDEN_DATA.attacks.lunge.step!.distance, 0);
    h.run(50);
    expect(h.player.health.current).toBe(100 - CHALK_WARDEN_DATA.attacks.lunge.damage);
  });

  it('un parry corta el combo y abre la recuperación larga', () => {
    const h = duel('castigo_frontal', 90);
    h.aimToward(1, 0);
    h.until(() => h.warden.state === 'Telegraph' && h.warden.stateTime >= h.warden.attack!.windupMs - 50);
    h.press('guard').run(80);
    expect(h.count('parry')).toBe(1);
    expect(h.warden.combo).toBeNull();
    expect(h.warden.recoveryMs).toBe(CHALK_WARDEN_DATA.parriedRecoveryMs);
    h.run(2000);
    expect(telegraphs(h)).toHaveLength(1);
  });

  it('romper el Temple o usar Tañido entre golpes descarta el patrón', () => {
    for (const interrupt of ['temple', 'tanido'] as const) {
      const h = duel('presion_doble', 90, 1);
      h.until(() => h.warden.linking);
      if (interrupt === 'temple') h.warden.takeHit(1, 100, () => {});
      else h.warden.interrupt(600);
      expect(h.warden.combo, interrupt).toBeNull();
      h.run(300);
      expect(telegraphs(h), interrupt).toHaveLength(1);
    }
  });
});

describe('justicia', () => {
  const REACTION_MS = 250;
  type Answer = 'quieto' | 'andar' | 'rodar';

  /**
   * Juega un patrón entero respondiendo a cada aviso, como pronto, 250 ms después de verlo:
   * saliendo del área andando, o rodando justo antes del impacto.
   */
  function survive(id: string, answer: Answer): { damage: number; starts: number; attacks: number } {
    const enemy = data();
    // Peor caso: el combo sigue hasta el final aunque el jugador se haya alejado.
    for (const step of pattern(enemy, id).steps) delete step.requires;
    const phase = pattern(enemy, id).weights.dominio === undefined ? 1 : 0;
    const h = duel(id, startingDistance(enemy, id), phase, enemy);
    let shownAt = 0;
    let steps = 0;
    let rolled = 0;
    for (let t = 0; t < 9000 && h.warden.state !== 'Reposition'; t += 5) {
      if (telegraphs(h).length > steps) {
        steps = telegraphs(h).length;
        shownAt = t;
      }
      const attack = h.warden.attack;
      const threatened = attack && (h.warden.state === 'Telegraph' || h.warden.state === 'Attack');
      const reacted = threatened && t - shownAt >= REACTION_MS;
      const margin = { center: h.player.pos, radius: h.player.data.hurtRadius + 4 };
      let move: Vec2 = { x: 0, y: 0 };
      let roll = false;
      if (reacted && answer !== 'quieto' && hitboxOverlaps(attack.area, margin)) {
        const away = normalize(worldToScreen(escapeDirection(attack.area, h.player.pos, h.warden.pos)));
        if (answer === 'andar') move = away;
        else if (rolled < steps && h.warden.state === 'Telegraph' && h.warden.stateTime >= attack.windupMs - 150) {
          move = away;
          roll = true;
          rolled = steps;
        }
      }
      h.holdMove(move.x, move.y);
      if (roll) h.press('dodge');
      else h.run(5);
    }
    return { damage: 100 - h.player.health.current, starts: steps, attacks: h.count('enemyAttack') };
  }

  for (const { id, steps } of CHALK_WARDEN_DATA.patterns) {
    it(`${id}: quieto hace daño y rodando a tiempo no`, () => {
      expect(survive(id, 'quieto').damage).toBeGreaterThan(0);
      const careful = survive(id, 'rodar');
      expect(careful.starts).toBe(steps.length);
      expect(careful.attacks).toBe(steps.filter((s) => s.feintAtMs === undefined).length);
      expect(careful.damage).toBe(0);
    });
  }

  it('los golpes pesados (aviso de 700 ms o más) se evitan también andando', () => {
    const heavy = CHALK_WARDEN_DATA.patterns.filter(
      ({ steps }) => steps.length === 1 && (steps[0]!.windupMs ?? CHALK_WARDEN_DATA.attacks[steps[0]!.move].telegraphMs) >= 700,
    );
    expect(heavy.map((p) => p.id).sort()).toEqual(['avance', 'avance_tardio', 'barrido', 'brote', 'caida', 'caida_tardia', 'corte_retardado', 'estallido']);
    for (const { id } of heavy) expect(survive(id, 'andar').damage, id).toBe(0);
  });
});

describe('memoria del jugador', () => {
  const self = { position: { x: 0, y: 0 }, facing: { x: 1, y: 0 }, committed: false, punishable: false };
  const player = (over: Partial<ObservedPlayer>): ObservedPlayer => ({
    position: { x: 80, y: 0 },
    alive: true,
    guarding: false,
    attacking: false,
    roll: null,
    ...over,
  });
  const watch = (memory: PlayerMemory, ms: number, seen: Partial<ObservedPlayer>, state = self): void => {
    for (let t = 0; t < ms; t += 5) memory.observe(5, state, player(seen));
  };

  it('aprende poco a poco y olvida', () => {
    const memory = new PlayerMemory(CHALK_WARDEN_DATA.memory, CHALK_WARDEN_DATA.anticipation);
    watch(memory, 500, { guarding: true });
    expect(memory.habits().guarding).toBeLessThan(0.2);
    watch(memory, 10_000, { guarding: true });
    expect(memory.habits().guarding).toBeGreaterThan(0.8);
    watch(memory, 10_000, {});
    expect(memory.habits().guarding).toBeLessThan(0.2);
  });

  it('distingue distancia, flanco (solo con el golpe fijado), castigos y lado del rodamiento', () => {
    const memory = new PlayerMemory(CHALK_WARDEN_DATA.memory, CHALK_WARDEN_DATA.anticipation);
    watch(memory, 8000, { position: { x: -200, y: 0 } });
    expect(memory.habits().far).toBeGreaterThan(0.7);
    expect(memory.habits().flank).toBe(0);
    watch(memory, 8000, { position: { x: -80, y: 0 } }, { ...self, committed: true });
    expect(memory.habits().flank).toBeGreaterThan(0.7);

    for (let i = 0; i < 5; i += 1) {
      watch(memory, 300, { attacking: true }, { ...self, committed: true, punishable: true });
      watch(memory, 100, {});
    }
    expect(memory.habits().greedy).toBe(1);

    for (let i = 0; i < 4; i += 1) {
      watch(memory, 100, { roll: { x: 0, y: 1 } });
      watch(memory, 100, {});
    }
    expect(memory.habits().sameSideRoll).toBe(1);
    for (let i = 0; i < 4; i += 1) {
      watch(memory, 100, { roll: { x: 0, y: i % 2 ? 1 : -1 } });
      watch(memory, 100, {});
    }
    expect(memory.habits().sameSideRoll).toBe(0);
  });

  it('los hábitos cambian qué patrones elige: rodearlo provoca barridos y estallidos', () => {
    const areaPatterns = new Set(['barrido', 'estallido', 'barrido_estallido', 'amago_barrido']);
    const share = (flanking: boolean): number => {
      let area = 0;
      let total = 0;
      for (let seed = 1; seed <= 8; seed += 1) {
        const h = new Harness({ enemy: data(), seed });
        for (let t = 0; t < 30_000; t += 5) {
          const committed = ['Telegraph', 'Attack', 'Recovery'].includes(h.warden.state);
          const side = flanking && committed ? -70 : 90;
          h.player.pos = add(h.warden.pos, scale(h.warden.facing, side));
          h.player.health.reset();
          h.run(5);
        }
        for (const e of telegraphs(h).filter((e) => e.step === 0)) {
          total += 1;
          if (areaPatterns.has(e.pattern!)) area += 1;
        }
      }
      return area / total;
    };
    const front = share(false);
    const flank = share(true);
    expect(flank).toBeGreaterThan(front * 1.5);
  });

  it('si el jugador se queda lejos en la fase 2, responde con el brote y el avance', () => {
    const counts: Record<string, number> = {};
    for (let seed = 1; seed <= 6; seed += 1) {
      const h = new Harness({ enemy: data(), seed });
      h.warden.phase = 1;
      for (let t = 0; t < 30_000; t += 5) {
        h.player.pos = add(h.warden.pos, scale(h.warden.facing, 210));
        h.player.health.reset();
        h.run(5);
      }
      for (const e of telegraphs(h).filter((e) => e.step === 0)) counts[e.pattern!] = (counts[e.pattern!] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual(['acoso', 'avance', 'avance_tardio', 'brote', 'brote_avance']);
    for (const id of Object.keys(counts)) expect(counts[id], id).toBeGreaterThan(3);
  });

  it('descansar en el brasero le hace olvidar lo aprendido', () => {
    const h = new Harness({ enemy: data() });
    h.holdGuard(true);
    for (let t = 0; t < 4000; t += 5) {
      h.player.health.reset();
      h.run(5);
    }
    h.holdGuard(false);
    expect(h.sim.aiSnapshot?.habits.guarding).toBeGreaterThan(0.2);
    h.warden.health.damage(h.warden.health.max);
    h.warden.fsm.go('Dead');
    h.player.pos = add(h.sim.arena.brazier!, { x: 20, y: 0 });
    h.until(() => h.player.state === 'Idle' || h.player.state === 'Move');
    h.press('interact').run(610);
    expect(h.count('rest')).toBe(1);
    expect(h.sim.aiSnapshot?.habits.guarding ?? 0).toBeLessThan(0.01);
  });

  it('no usa nada que no se vea: un input sin efecto visible no cambia sus decisiones', () => {
    // Pulsar ataques sin Aliento no cambia lo que se ve del Vigía.
    const run = (spam: boolean): string => {
      const h = new Harness({ enemy: data(), seed: 5 });
      for (let t = 0; t < 6000; t += 5) {
        h.player.stamina.drain(100);
        h.player.health.reset();
        if (spam && t % 200 === 0) h.press('light', 'tanido');
        else h.run(5);
      }
      return telegraphs(h).map((e) => `${e.pattern}:${e.step}`).join(' ');
    };
    expect(run(true)).toBe(run(false));
  });
});
