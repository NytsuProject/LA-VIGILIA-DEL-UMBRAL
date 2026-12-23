/**
 * Secuencia de encuentros repetibles (GDD §12/§20): 5 estilos de bot × 3 semillas en el
 * mapa real, verificando invariantes en cada paso.
 */
import { describe, expect, it } from 'vitest';
import { FixedStepClock } from '../../src/core/FixedStepClock';
import { CHALK_WARDEN_DATA, PLAYER_DATA } from '../../src/data';
import { BOT_STYLES, createBot, type BotStyle } from '../../src/qa/bots';
import { ArenaSim, type ArenaStatus } from '../../src/sim/ArenaSim';
import { overlapsObstacle } from '../../src/world/CollisionLayer';
import { loadArena } from '../support/simHarness';

const SEEDS = [1, 2, 3];
const LIMIT_MS = 600_000;

interface Report {
  style: BotStyle;
  seed: number;
  status: ArenaStatus;
  seconds: number;
  playerHp: number;
  wardenHp: number;
  telegraphs: number;
  parries: number;
  dodges: number;
  blocks: number;
  violations: string[];
}

function playEncounter(style: BotStyle, seed: number): Report {
  const sim = new ArenaSim(loadArena(), { playerData: PLAYER_DATA, enemyData: CHALK_WARDEN_DATA, seed, start: 'boss' });
  const bot = createBot(style, seed);
  const violations = new Set<string>();
  const counts = { telegraphs: 0, parries: 0, dodges: 0, blocks: 0 };
  let playerHitsThisSwing = 0;
  let enemyHitsThisSwing = 0;
  let telegraph: { at: number; ms: number } | null = null;
  const { bounds } = sim.arena;

  while (sim.status === 'fighting' && sim.timeMs < LIMIT_MS) {
    const input = bot(sim);
    const events = sim.step(input);

    for (const event of events) {
      if (event.type === 'playerAttack') playerHitsThisSwing = 0;
      if (event.type === 'enemyTelegraph') {
        counts.telegraphs += 1;
        enemyHitsThisSwing = 0;
        telegraph = { at: sim.timeMs, ms: event.durationMs };
      }
      if (event.type === 'enemyAttack') {
        if (!telegraph || sim.timeMs - telegraph.at < telegraph.ms - 1e-6) violations.add('ataque sin telegraph completo');
      }
      if (event.type === 'damage' && event.target === 'warden' && (playerHitsThisSwing += 1) > 1) {
        violations.add('un swing del jugador golpeó dos veces');
      }
      if (event.type === 'damage' && event.target === 'warden' && sim.warden.state === 'Transition') {
        violations.add('daño durante la transición de fase');
      }
      const hitOnPlayer = (event.type === 'damage' && event.target === 'player') || event.type === 'parry';
      if (hitOnPlayer && (enemyHitsThisSwing += 1) > 1) violations.add('un swing enemigo se resolvió dos veces');
      if (event.type === 'parry') counts.parries += 1;
      if (event.type === 'dodge') counts.dodges += 1;
      if (event.type === 'block') counts.blocks += 1;
    }

    const { player, warden } = sim;
    const inRange = (v: number, max: number) => v >= 0 && v <= max;
    if (!inRange(player.stamina.current, 100)) violations.add('stamina fuera de rango');
    if (!inRange(player.echo, 100)) violations.add('eco fuera de rango');
    if (!inRange(player.health.current, 100) || !inRange(warden.health.current, warden.health.max)) violations.add('vida fuera de rango');
    for (const [actor, radius] of [[player, player.data.radius], [warden, warden.data.radius]] as const) {
      if (actor.isDead) continue;
      if (actor.pos.x < bounds.minX || actor.pos.x > bounds.maxX || actor.pos.y < bounds.minY || actor.pos.y > bounds.maxY) {
        violations.add('actor fuera de la arena');
      }
      if (sim.obstacles.some((o) => overlapsObstacle(actor.pos, radius, o, 1.5))) violations.add('actor dentro de un obstáculo');
    }
    if (warden.activeStrike() && warden.state !== 'Attack') violations.add('hitbox enemigo fuera de Attack');
    if (player.activeStrike() && player.attackPhase !== 'active') violations.add('hitbox jugador fuera de active');
  }

  return {
    style,
    seed,
    status: sim.status,
    seconds: Math.round(sim.timeMs / 100) / 10,
    playerHp: sim.player.health.current,
    wardenHp: sim.warden.health.current,
    ...counts,
    violations: [...violations],
  };
}

describe('secuencia de encuentros', () => {
  const reports = BOT_STYLES.flatMap((style) => SEEDS.map((seed) => playEncounter(style, seed)));

  it('termina cada encuentro sin violar ninguna regla', () => {
    console.table(reports.map(({ violations, ...r }) => ({ ...r, violations: violations.length })));
    for (const report of reports) {
      expect(report.violations, `${report.style}#${report.seed}`).toEqual([]);
      expect(report.status, `${report.style}#${report.seed}`).not.toBe('fighting');
    }
  });

  it('jugar bien (parry o esquiva) derrota al Custodio', () => {
    for (const style of ['parrier', 'dodger'] as const) {
      expect(reports.filter((r) => r.style === style && r.status === 'won').length, style).toBeGreaterThan(0);
    }
  });

  it('atacar sin defenderse ya no basta (GDD §9: castiga la impaciencia)', () => {
    expect(reports.filter((r) => r.style === 'aggressive').every((r) => r.status === 'lost')).toBe(true);
  });

  it('el jugador puede morir (sin actuar pierde siempre)', () => {
    expect(reports.filter((r) => r.style === 'idle').every((r) => r.status === 'lost')).toBe(true);
  });

  it('parry y esquiva ocurren de verdad en los estilos que los usan', () => {
    const sum = (style: BotStyle, key: 'parries' | 'dodges' | 'blocks') =>
      reports.filter((r) => r.style === style).reduce((total, r) => total + r[key], 0);
    expect(sum('parrier', 'parries')).toBeGreaterThan(3);
    expect(sum('dodger', 'dodges')).toBeGreaterThan(3);
    expect(sum('turtle', 'blocks')).toBeGreaterThan(3);
  });

  it('repetir la misma semilla produce el mismo encuentro', () => {
    expect(playEncounter('parrier', 2)).toEqual(playEncounter('parrier', 2));
  });

  it('el resultado no depende de la frecuencia de refresco', () => {
    const at = (hz: number) => {
      const sim = new ArenaSim(loadArena(), { playerData: PLAYER_DATA, enemyData: CHALK_WARDEN_DATA, seed: 3, start: 'boss' });
      const bot = createBot('aggressive', 3);
      const clock = new FixedStepClock(5);
      let steps = 0;
      while (steps < 2000) clock.advance(1000 / hz, () => steps < 2000 && (sim.step(bot(sim)), (steps += 1)));
      return { p: sim.player.pos, w: sim.warden.pos, hp: sim.player.health.current, ehp: sim.warden.health.current };
    };
    const reference = at(60);
    for (const hz of [30, 120, 144, 240]) expect(at(hz), `${hz} Hz`).toEqual(reference);
  });
});
