/** IA del Custodio (GDD §9). */
import { describe, expect, it } from 'vitest';
import { angleBetween, degToRad, sub } from '../../src/core/math';
import { CHALK_WARDEN_DATA } from '../../src/data';
import type { WardenState } from '../../src/entities/ChalkWarden';
import { overlapsObstacle } from '../../src/world/CollisionLayer';
import { gridToWorld } from '../../src/world/IsometricCoordinates';
import { Harness, loadArena, openArena } from '../support/simHarness';

const enemy = () => structuredClone(CHALK_WARDEN_DATA);

/** Ejecuta registrando cada cambio de estado del Custodio. */
function trace(h: Harness, ms: number): WardenState[] {
  const states: WardenState[] = [h.warden.state];
  for (let t = 0; t < ms; t += 5) {
    h.run(5);
    if (states.at(-1) !== h.warden.state) states.push(h.warden.state);
  }
  return states;
}

describe('ciclo de la IA', () => {
  it('duerme lejos del jugador y despierta al detectarlo', () => {
    const arena = openArena();
    arena.enemySpawn = { x: 600, y: 0 };
    const h = new Harness({ arena, enemy: enemy() });
    h.run(1000);
    expect(h.warden.state).toBe('Dormant');
    h.player.pos = { x: 250, y: 0 };
    h.run(5);
    expect(h.warden.state).toBe('Alert');
  });

  it('recorre Alert → Approach → Align → Telegraph → Attack → Recovery → Reposition', () => {
    const arena = openArena();
    arena.enemySpawn = { x: 300, y: 0 };
    const h = new Harness({ arena, enemy: enemy() });
    const states = trace(h, 4000);
    expect(states.slice(0, 8)).toEqual(['Dormant', 'Alert', 'Approach', 'Align', 'Telegraph', 'Attack', 'Recovery', 'Reposition']);
  });

  it('el telegraph siempre precede al hitbox y dura lo configurado', () => {
    const h = new Harness({ enemy: enemy() });
    for (let t = 0; t < 8000; t += 5) {
      h.run(5);
      if (h.warden.state === 'Telegraph') expect(h.warden.activeStrike()).toBeNull();
    }
    const starts = h.events.filter((e) => e.type === 'enemyTelegraph');
    expect(starts.length).toBeGreaterThan(1);
    expect(h.count('enemyAttack')).toBeLessThanOrEqual(starts.length);
  });

  it('no gira durante el ataque y nunca gira más rápido que su límite', () => {
    const h = new Harness({ enemy: enemy() });
    const maxStep = degToRad(CHALK_WARDEN_DATA.turnRateDegPerSec) * 0.005 + 1e-9;
    let locked: { x: number; y: number } | null = null;
    for (let t = 0; t < 6000; t += 5) {
      // El jugador da vueltas alrededor para provocar giros.
      const angle = t / 260;
      h.holdMove(Math.cos(angle), Math.sin(angle));
      const before = h.warden.facing;
      const previous = h.warden.state;
      h.run(5);
      if (h.warden.state === 'Telegraph' && previous !== 'Telegraph') locked = h.warden.facing;
      if (['Telegraph', 'Attack', 'Recovery'].includes(h.warden.state)) {
        if (locked) expect(angleBetween(h.warden.facing, locked)).toBeLessThan(1e-9);
      } else {
        locked = null;
        expect(angleBetween(before, h.warden.facing)).toBeLessThanOrEqual(maxStep);
      }
    }
  });

  it('el jugador puede salir del corte caminando durante el telegraph', () => {
    const h = new Harness({ enemy: enemy() });
    h.forceAttack('slash');
    h.holdMove(-1, 0).run(700);
    expect(h.player.health.current).toBe(100);
  });

  it('tras repetir guardia prioriza la estocada de presión (siempre anunciada)', () => {
    const h = new Harness({ enemy: enemy() });
    h.warden.consecutiveBlocks = CHALK_WARDEN_DATA.pressureAfterBlocks;
    h.warden.fsm.go('Approach');
    h.until(() => h.warden.state === 'Telegraph');
    expect(h.warden.attack?.id).toBe('thrust');
    expect(h.count('enemyTelegraph', (e) => e.attack === 'thrust')).toBe(1);
  });

  it('el aturdimiento ligero no se puede encadenar indefinidamente', () => {
    const h = new Harness();
    h.press('light').run(160);
    expect(h.warden.state).toBe('Hitstun');
    h.run(600);
    h.press('light').run(200);
    expect(h.warden.health.current).toBe(76);
    expect(h.warden.state).not.toBe('Hitstun');
  });

  it('el Temple lleno aturde 0,9 s, interrumpe el ataque y vuelve a 30', () => {
    const h = new Harness({ enemy: enemy() });
    h.warden.poise.add(90);
    h.forceAttack('slash').run(100);
    h.press('light').run(200);
    expect(h.warden.state).toBe('Stagger');
    expect(h.warden.attack).toBeNull();
    h.run(1000);
    expect(h.warden.state).not.toBe('Stagger');
    expect(h.warden.poise.current).toBeCloseTo(30, 0);
    expect(h.count('poiseBreak')).toBe(1);
  });

  it('rodea un obstáculo para llegar al jugador', () => {
    const arena = openArena();
    arena.enemySpawn = { x: 320, y: 0 };
    arena.obstacles = [{ kind: 'circle', id: 'column', x: 160, y: 0, r: 40 }];
    const h = new Harness({ arena, enemy: enemy() });
    h.warden.fsm.go('Approach');
    h.until(() => h.warden.state === 'Telegraph', 8000);
    expect(Math.hypot(...Object.values(sub(h.warden.pos, h.player.pos)) as [number, number])).toBeLessThan(150);
  });

  it('en el mapa real detecta al acercarse y alcanza al jugador en cualquier zona', () => {
    const arena = loadArena();
    const h = new Harness({ arena, enemy: enemy() });
    h.run(1000);
    expect(h.warden.state).toBe('Dormant');
    for (const i of [2, 4, 7, 10, 12]) {
      for (const j of [2, 4, 7, 10, 12]) {
        const target = gridToWorld({ x: i, y: j });
        if (arena.obstacles.some((o) => overlapsObstacle(target, 18, o))) continue;
        h.sim.restart();
        h.player.pos = target;
        h.warden.fsm.go('Approach');
        h.until(() => h.warden.state === 'Telegraph', 10000);
      }
    }
  });
});
