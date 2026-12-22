/** Iteración P2: inercia, correr, cancelaciones, retroceso y métricas (simulación completa). */
import { describe, expect, it } from 'vitest';
import { length } from '../../src/core/math';
import { PLAYER_DATA } from '../../src/data';
import { Harness } from '../support/simHarness';

const WALK = PLAYER_DATA.moveSpeed;
const SPRINT = PLAYER_DATA.moveSpeed * PLAYER_DATA.sprint.speedMultiplier;

/** Arena abierta con el Custodio fuera del camino. */
function alone(): Harness {
  const h = new Harness();
  h.warden.pos = { x: 1500, y: 1500 };
  return h;
}

const speed = (h: Harness): number => length(h.player.velocity);

describe('locomoción', () => {
  it('arranca en ~100 ms y frena en ~70 ms, sin latencia de entrada', () => {
    const h = alone();
    h.holdMove(1, 0).run(5);
    expect(speed(h)).toBeGreaterThan(0);
    h.run(95);
    expect(speed(h)).toBeCloseTo(WALK);
    h.holdMove(0, 0).run(70);
    expect(speed(h)).toBe(0);
  });

  it('corre a 261 px/s gastando 18 de Aliento por segundo, sin regenerar', () => {
    const h = alone();
    h.holdMove(1, 0).holdSprint(true).run(1000);
    expect(h.player.state).toBe('Sprint');
    expect(speed(h)).toBeCloseTo(SPRINT);
    expect(h.player.stamina.current).toBeCloseTo(82, 0);
    h.holdSprint(false).run(50);
    expect(h.player.state).toBe('Move');
    expect(speed(h)).toBeGreaterThan(WALK);
    h.run(400);
    expect(speed(h)).toBeCloseTo(WALK);
  });

  it('sin moverse, Shift no corre ni gasta', () => {
    const h = alone();
    h.holdSprint(true).run(500);
    expect(h.player.state).toBe('Idle');
    expect(h.player.stamina.current).toBe(100);
  });

  it('al agotarse deja de correr y exige soltar Shift', () => {
    const h = alone();
    h.player.stamina.drain(80);
    h.holdMove(1, 0).holdSprint(true).run(1500);
    expect(h.count('exhausted')).toBe(1);
    expect(h.player.state).toBe('Move');
    h.run(2500);
    expect(h.player.stamina.current).toBeGreaterThan(PLAYER_DATA.sprint.minStaminaToStart);
    expect(h.player.state).toBe('Move');
    h.holdSprint(false).run(10).holdSprint(true).run(10);
    expect(h.player.state).toBe('Sprint');
  });

  it('no empieza a correr por debajo del mínimo y avisa una sola vez', () => {
    const h = alone();
    h.player.stamina.drain(100 - 10);
    h.holdMove(1, 0).holdSprint(true).run(300);
    expect(h.player.state).toBe('Move');
    expect(h.count('denied', (e) => e.reason === 'stamina')).toBe(1);
  });

  it('corriendo no se ataca: avisa, o ataca si se suelta Shift dentro del buffer', () => {
    const h = alone();
    h.holdMove(1, 0).holdSprint(true).run(300);
    h.press('light').run(200);
    expect(h.count('playerAttack')).toBe(0);
    expect(h.count('denied', (e) => e.reason === 'sprint')).toBe(1);
    h.press('light').run(30).holdSprint(false).run(5);
    expect(h.player.state).toBe('LightAttack');
  });

  it('la guardia permite moverse despacio y orientarse', () => {
    const h = alone();
    h.holdGuard(true).holdMove(0, 1).run(400);
    expect(h.player.state).toBe('Guard');
    expect(speed(h)).toBeCloseTo(WALK * PLAYER_DATA.guard.moveSpeedMultiplier);
    // Abajo en pantalla = (+1, +1) normalizado en el mundo.
    expect(h.player.facing.x).toBeCloseTo(h.player.facing.y);
    expect(h.player.facing.x).toBeGreaterThan(0.7);
  });

  it('corriendo se mira hacia donde se corre; al soltar Shift, otra vez al cursor', () => {
    const h = alone();
    h.aimToward(1, 0).holdMove(-2, -1).holdSprint(true).run(200);
    expect(h.player.state).toBe('Sprint');
    expect(h.player.facing.x).toBeLessThan(-0.99);
    h.holdSprint(false).run(5);
    expect(h.player.state).toBe('Move');
    expect(h.player.facing.x).toBeGreaterThan(0.99);
  });
});

describe('cancelaciones y buffer', () => {
  it('el ligero se corta con movimiento a partir de 160 + 80 + 180 ms', () => {
    const h = alone();
    h.press('light').holdMove(1, 0).untilStateTime(415);
    expect(h.player.state).toBe('LightAttack');
    h.run(5);
    expect(h.player.state).toBe('Move');
  });

  it('el fuerte solo admite esquiva tarde en la recuperación (720 ms)', () => {
    const h = alone();
    h.press('heavy').untilStateTime(610).press('dodge');
    h.untilStateTime(715);
    expect(h.player.state).toBe('HeavyAttack');
    h.run(5);
    expect(h.player.state).toBe('Dodge');
  });

  it('solo se guarda la última pulsación', () => {
    const h = alone();
    h.press('light').untilStateTime(300).press('dodge').press('light').untilStateTime(360);
    expect(h.count('dodge')).toBe(0);
    expect(h.player.attack?.id).toBe('light2');
  });

  it('una esquiva no encadena otra, pero deja atacar al terminar de rodar', () => {
    const h = alone();
    h.press('dodge').untilStateTime(200).press('dodge').untilStateTime(350);
    expect(h.count('dodge')).toBe(1);
    h.press('light').untilStateTime(415);
    expect(h.player.state).toBe('Dodge');
    h.run(5);
    expect(h.player.state).toBe('LightAttack');
  });

  it('mantener F levanta la guardia al terminar de rodar', () => {
    const h = alone();
    h.press('dodge').holdGuard(true).untilStateTime(415);
    expect(h.player.state).toBe('Dodge');
    h.run(5);
    expect(h.player.state).toBe('Guard');
  });
});

describe('impacto', () => {
  it('el golpe da un paso hacia delante y empuja al Custodio no comprometido', () => {
    const h = new Harness();
    h.press('light').run(700);
    expect(h.player.pos.x).toBeCloseTo(PLAYER_DATA.attacks.light1.lungeDistance, 1);
    expect(h.warden.pos.x).toBeCloseTo(90 + PLAYER_DATA.attacks.light1.knockback, 1);
  });

  it('comprometido en un ataque, el Custodio no retrocede', () => {
    const h = new Harness();
    h.forceAttack('thrust').press('light').run(300);
    expect(h.count('damage', (e) => e.target === 'warden')).toBe(1);
    expect(h.warden.pos.x).toBe(90);
  });

  it('recibir un golpe empuja al jugador sin atravesar muros', () => {
    const h = new Harness();
    h.forceAttack('slash').run(900);
    expect(h.player.pos.x).toBeLessThan(-15);
  });
});

describe('métricas', () => {
  it('cuenta rodamientos, ataques, Aliento gastado y golpes evitados', () => {
    const h = new Harness();
    h.forceAttack('slash').run(415);
    h.holdMove(2, 1).press('dodge').holdMove(0, 0);
    h.until(() => h.player.state === 'Idle');
    h.press('light').run(600);
    const m = h.sim.metrics;
    expect([m.rolls, m.attacks, m.enemySwings, m.evadedByIframes, m.hitsLanded]).toEqual([1, 1, 1, 1, 1]);
    expect(m.staminaSpent).toBeCloseTo(24 + 14, 5);
    expect(m.damageDealt).toBe(22);
    h.sim.restart();
    expect(h.sim.metrics.attacks).toBe(0);
  });
});
