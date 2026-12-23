/** Piezas puras de combate: Aliento, Temple, resolución de golpes, hitboxes, buffer y reloj. */
import { describe, expect, it } from 'vitest';
import { attackPhase } from '../../src/combat/attackPhase';
import { resolveDefense, type DefenseState } from '../../src/combat/DamageResolver';
import { hitboxOverlaps } from '../../src/combat/Hitbox';
import { Poise } from '../../src/combat/Poise';
import { Stamina } from '../../src/combat/Stamina';
import { FixedStepClock } from '../../src/core/FixedStepClock';
import { degToRad, vec } from '../../src/core/math';
import { CHALK_WARDEN_DATA, PLAYER_DATA, validateBalance } from '../../src/data';
import { InputBuffer } from '../../src/input/InputBuffer';

describe('datos de balance', () => {
  it('son coherentes', () => {
    expect(validateBalance(PLAYER_DATA, CHALK_WARDEN_DATA)).toEqual([]);
  });

  it('cada enemigo declara un rango conocido; el Custodio es jefe', () => {
    expect(CHALK_WARDEN_DATA.rank).toBe('boss');
    const broken = { ...CHALK_WARDEN_DATA, rank: 'rey' as never };
    expect(validateBalance(PLAYER_DATA, broken)).toEqual(['enemy.rank inválido: rey']);
  });

  it('ataques y Custodio conservan los valores aprobados del GDD §7/§9', () => {
    const { light1, heavy } = PLAYER_DATA.attacks;
    const { costs } = PLAYER_DATA.stamina;
    expect([costs.light, light1.damage, light1.startupMs, light1.activeMs, light1.recoveryMs]).toEqual([14, 22, 160, 80, 280]);
    expect([costs.heavy, heavy.damage, heavy.startupMs, heavy.activeMs, heavy.recoveryMs]).toEqual([30, 42, 320, 100, 550]);
    // El GDD §9 llama «hipótesis de prueba» a la vida 120; el jefe usa 900 para durar 3–4 min.
    expect(CHALK_WARDEN_DATA.maxHp).toBe(900);
    expect(CHALK_WARDEN_DATA.attacks.slash).toMatchObject({ telegraphMs: 500, activeMs: 120, recoveryMs: 650, shape: { reach: 112, arcDeg: 110 }, damage: 18 });
    expect(CHALK_WARDEN_DATA.attacks.thrust).toMatchObject({ telegraphMs: 620, activeMs: 100, recoveryMs: 700, shape: { reach: 144, arcDeg: 35 }, damage: 22 });
  });

  it('movimiento, esquiva y Aliento usan los valores de la iteración P2', () => {
    // Desviaciones deliberadas del GDD §7 (docs/P2_MOVIMIENTO_Y_COMBATE.md): esquiva, buffer y regeneración.
    expect(PLAYER_DATA.inputBufferMs).toBe(120);
    expect(PLAYER_DATA.dodge).toMatchObject({ durationMs: 420, distance: 140, iframesStartMs: 80, iframesEndMs: 280, recoveryMs: 80 });
    expect(PLAYER_DATA.stamina).toMatchObject({ max: 100, regenPerSec: 25, regenDelayMs: 800 });
    expect(PLAYER_DATA.stamina.costs.dodge).toBe(24);
    const sprintSpeed = PLAYER_DATA.moveSpeed * PLAYER_DATA.sprint.speedMultiplier;
    expect(sprintSpeed).toBeCloseTo(261);
    // La esquiva es claramente más rápida que correr.
    expect((PLAYER_DATA.dodge.distance / PLAYER_DATA.dodge.durationMs) * 1000).toBeGreaterThan(sprintSpeed * 1.2);
  });
});

describe('fases de ataque', () => {
  const timings = { startupMs: 160, activeMs: 80, recoveryMs: 280 };
  it('usa intervalos semiabiertos en ms', () => {
    expect([0, 159, 160, 239, 240, 519, 520].map((t) => attackPhase(t, timings))).toEqual([
      'startup', 'startup', 'active', 'active', 'recovery', 'recovery', 'done',
    ]);
  });
});

describe('Aliento', () => {
  const make = () => new Stamina(100, 18, 700);

  it('no se regenera antes del retraso y luego recupera 18/s', () => {
    const stamina = make();
    expect(stamina.trySpend(50)).toBe(true);
    for (let t = 0; t < 700; t += 5) stamina.update(5);
    expect(stamina.current).toBe(50);
    for (let t = 0; t < 1000; t += 5) stamina.update(5);
    expect(stamina.current).toBeCloseTo(68, 5);
  });

  it('se mantiene en [0, máximo]', () => {
    const stamina = make();
    expect(stamina.trySpend(101)).toBe(false);
    stamina.drain(500);
    expect(stamina.current).toBe(0);
    for (let t = 0; t < 20000; t += 5) stamina.update(5);
    expect(stamina.current).toBe(100);
  });
});

describe('Temple', () => {
  it('rompe a 100, reinicia a 30 y decae tras 3 s sin presión', () => {
    const poise = new Poise(CHALK_WARDEN_DATA.poise);
    expect(poise.add(35)).toBe(false);
    expect(poise.add(35)).toBe(false);
    expect(poise.add(35)).toBe(true);
    expect(poise.add(35)).toBe(false);
    poise.recover();
    expect(poise.current).toBe(30);
    for (let t = 0; t < 3000; t += 5) poise.update(5);
    expect(poise.current).toBe(30);
    for (let t = 0; t < 1000; t += 5) poise.update(5);
    expect(poise.current).toBeCloseTo(18, 5);
  });
});

describe('resolución de golpes', () => {
  const rules = { guardArcDeg: 180, damageReduction: 0.7, parryStaminaCost: 8 };
  const attack = { damage: 18, guardCost: 16 };
  const base: DefenseState = { invulnerable: false, parryActive: false, guardActive: false, angleToAttacker: 0, stamina: 100 };

  it('impacto directo', () => {
    expect(resolveDefense(base, attack, rules)).toEqual({ kind: 'hit', damage: 18 });
  });
  it('los i-frames tienen prioridad', () => {
    expect(resolveDefense({ ...base, invulnerable: true, guardActive: true }, attack, rules).kind).toBe('dodged');
  });
  it('la guardia reduce un 70% y cuesta Aliento', () => {
    expect(resolveDefense({ ...base, guardActive: true }, attack, rules)).toEqual({ kind: 'blocked', damage: 5, staminaCost: 16 });
  });
  it('la guardia sin Aliento se rompe', () => {
    expect(resolveDefense({ ...base, guardActive: true, stamina: 10 }, attack, rules)).toEqual({ kind: 'guardBroken', damage: 5, staminaCost: 10 });
  });
  it('el parry anula el daño', () => {
    expect(resolveDefense({ ...base, parryActive: true }, attack, rules)).toEqual({ kind: 'parried', staminaCost: 8 });
  });
  it('ni guardia ni parry protegen la espalda', () => {
    const behind = { ...base, guardActive: true, parryActive: true, angleToAttacker: degToRad(135) };
    expect(resolveDefense(behind, attack, rules).kind).toBe('hit');
  });
});

describe('hitbox sectorial', () => {
  const hit = { origin: vec(0, 0), direction: vec(1, 0), reach: 104, arcRad: degToRad(90) };
  const at = (x: number, y: number) => ({ center: vec(x, y), radius: 26 });

  it('alcanza dentro de rango y arco (contando el radio del objetivo)', () => {
    expect(hitboxOverlaps(hit, at(120, 0))).toBe(true);
    expect(hitboxOverlaps(hit, at(131, 0))).toBe(false);
    expect(hitboxOverlaps(hit, at(60, 75))).toBe(true);
    expect(hitboxOverlaps(hit, at(0, 80))).toBe(false);
    expect(hitboxOverlaps(hit, at(-60, 0))).toBe(false);
  });
});

describe('buffer de entrada', () => {
  it('guarda una sola acción y la caduca', () => {
    const buffer = new InputBuffer(120);
    buffer.push('light', 0);
    buffer.push('dodge', 10, vec(1, 0));
    expect(buffer.peek(130)).toEqual({ action: 'dodge', move: vec(1, 0) });
    expect(buffer.peek(131)).toBeNull();
    expect(buffer.current).toBeNull();
  });
});

describe('reloj de paso fijo', () => {
  it('da los mismos pasos por segundo a 30, 60, 120, 144 y 240 Hz', () => {
    for (const hz of [30, 60, 120, 144, 240]) {
      const clock = new FixedStepClock(5);
      let steps = 0;
      for (let frame = 0; frame < hz * 2; frame += 1) clock.advance(1000 / hz, () => (steps += 1));
      expect(Math.abs(steps - 400)).toBeLessThanOrEqual(1);
    }
  });

  it('no intenta recuperar más de 100 ms tras un tirón', () => {
    const clock = new FixedStepClock(5);
    expect(clock.advance(5000, () => {})).toBe(20);
  });
});
