/** P2.1: apuntado con el cursor (independiente de WASD), compromiso de dirección y guardia. */
import { describe, expect, it } from 'vitest';
import { CHEST_HEIGHT_PX } from '../../src/app/constants';
import { degToRad, type Vec2 } from '../../src/core/math';
import { CHALK_WARDEN_DATA, PLAYER_DATA } from '../../src/data';
import { aimPointFromView, viewPointFromAim } from '../../src/input/aim';
import { sectorFor } from '../../src/world/Direction';
import { worldToScreen } from '../../src/world/IsometricCoordinates';
import { Harness } from '../support/simHarness';

/** Arena abierta con el Custodio fuera del camino. */
function alone(): Harness {
  const h = new Harness();
  h.warden.pos = { x: 1500, y: 1500 };
  return h;
}

const expectFacing = (h: Harness, x: number, y: number): void => {
  expect(h.player.facing.x).toBeCloseTo(x);
  expect(h.player.facing.y).toBeCloseTo(y);
};

/** Dirección de mundo a `deg` grados del este (+y es el sur). */
const atAngle = (deg: number): Vec2 => ({ x: Math.cos(degToRad(deg)), y: Math.sin(degToRad(deg)) });

describe('cursor → mundo', () => {
  it('se interpreta a la altura del pecho: sobre el cuerpo del Custodio apunta al Custodio', () => {
    const warden = { x: 390, y: 140 };
    const overBody = viewPointFromAim(warden);
    expect(overBody.y).toBe(worldToScreen(warden).y - CHEST_HEIGHT_PX);
    const aimed = aimPointFromView(overBody);
    expect(aimed.x).toBeCloseTo(warden.x);
    expect(aimed.y).toBeCloseTo(warden.y);
  });

  it('a la derecha del pecho en pantalla, el Vigía mira a la derecha en pantalla', () => {
    const h = alone();
    const feet = worldToScreen(h.player.pos);
    h.aimAt(aimPointFromView({ x: feet.x + 120, y: feet.y - CHEST_HEIGHT_PX })).run(10);
    const onScreen = worldToScreen(h.player.facing);
    expect(onScreen.x).toBeGreaterThan(0);
    expect(onScreen.y).toBeCloseTo(0);
  });
});

describe('apuntado', () => {
  it('mira al cursor parado y caminando; WASD mueve sin girarlo', () => {
    const h = alone();
    h.aimToward(0, 1).run(20);
    expectFacing(h, 0, 1);
    // W en pantalla camina hacia el noroeste del mundo sin cambiar a dónde mira.
    const start = h.player.pos;
    h.holdMove(0, -1).run(400);
    expect(h.player.state).toBe('Move');
    expectFacing(h, 0, 1);
    expect(h.player.pos.x).toBeLessThan(start.x - 30);
    expect(h.player.pos.y).toBeLessThan(start.y - 30);
  });

  it('en la zona muerta o sin cursor conserva la última dirección válida', () => {
    const h = alone();
    h.aimToward(0, 1).run(10);
    // 10 px de mundo hacia el este son ~11 px en pantalla (< 14 de zona muerta).
    h.aimAt({ x: h.player.pos.x + 10, y: h.player.pos.y }).run(10);
    expectFacing(h, 0, 1);
    h.aimAt(null).holdMove(2, 1).run(200);
    expectFacing(h, 0, 1);
    h.holdMove(0, 0).aimAt({ x: h.player.pos.x + 20, y: h.player.pos.y }).run(10);
    expectFacing(h, 1, 0);
  });

  it('sin cursor todavía, mira hacia donde camina', () => {
    const h = alone();
    h.holdMove(-2, -1).run(100);
    expect(h.player.facing.x).toBeLessThan(-0.99);
    expect(h.player.aim).toBeNull();
  });

  it('el ataque fija la dirección al empezar y no gira hasta que termina', () => {
    const h = alone();
    h.aimToward(0, 1).run(10).press('light');
    const start = h.player.pos;
    h.aimToward(-1, 0).run(300);
    expect(h.player.state).toBe('LightAttack');
    expectFacing(h, 0, 1);
    // El paso del golpe va en la dirección comprometida.
    expect(h.player.pos.y).toBeCloseTo(start.y + PLAYER_DATA.attacks.light1.lungeDistance);
    expect(h.player.pos.x).toBeCloseTo(start.x);
    h.until(() => h.player.state === 'Idle');
    h.run(5);
    expectFacing(h, -1, 0);
  });

  it('un golpe en buffer toma la dirección del cursor en el momento de salir', () => {
    const h = alone();
    h.aimToward(0, 1).run(10).press('light').untilStateTime(230);
    h.aimToward(1, 0).press('light');
    expectFacing(h, 0, 1);
    h.until(() => h.player.attack?.id === 'light2');
    expectFacing(h, 1, 0);
  });

  it('corriendo mira a la carrera; al soltar Shift el golpe sale hacia el cursor, sin resbalar', () => {
    const h = alone();
    h.aimToward(-1, 0).holdMove(2, 1).holdSprint(true).run(300);
    expect(h.player.state).toBe('Sprint');
    expectFacing(h, 1, 0);
    // Pulsado aún corriendo: espera en el buffer y sale en cuanto se suelta Shift.
    h.press('light').run(20);
    expect(h.player.state).toBe('Sprint');
    h.holdSprint(false).run(5);
    expect(h.player.attack?.id).toBe('light1');
    expectFacing(h, -1, 0);
    // La inercia de la carrera iba en dirección contraria: no arrastra el golpe.
    expect(h.player.velocity.x).toBeCloseTo(0);
  });

  it('el golpe sale hacia el cursor: apuntando al otro lado no alcanza', () => {
    const away = new Harness();
    away.aimToward(-1, 0).run(10).press('light').run(600);
    expect(away.warden.health.current).toBe(CHALK_WARDEN_DATA.maxHp);

    const toward = new Harness();
    toward.player.facing = { x: -1, y: 0 };
    toward.aimToward(1, 0).press('light').run(600);
    expect(toward.warden.health.current).toBe(CHALK_WARDEN_DATA.maxHp - PLAYER_DATA.attacks.light1.damage);
  });

  it('el rodamiento va con WASD, sin importar el cursor, y el Vigía lo encara', () => {
    const h = alone();
    h.aimToward(1, 0).run(10).holdMove(-2, -1).press('dodge').holdMove(0, 0);
    const start = h.player.pos;
    h.run(200);
    expect(h.player.state).toBe('Dodge');
    expectFacing(h, -1, 0);
    h.until(() => h.player.state === 'Idle');
    expect(h.player.pos.x).toBeLessThan(start.x - 130);
    h.run(5);
    expectFacing(h, 1, 0);
  });

  it('sin WASD, rueda hacia donde se apunta', () => {
    const h = alone();
    h.aimToward(0, 1).run(10).press('dodge').run(500);
    expect(h.player.pos.y).toBeGreaterThan(135);
    expect(h.player.pos.x).toBeCloseTo(0);
  });

  it('aturdido no gira; bebiendo el Vial sí sigue al cursor', () => {
    const hit = new Harness();
    hit.aimToward(1, 0).run(10).forceAttack('slash').until(() => hit.player.state === 'Hitstun');
    hit.aimToward(0, 1).run(50);
    expectFacing(hit, 1, 0);

    const heal = alone();
    heal.player.health.damage(60);
    heal.press('vial').aimToward(0, 1).run(100);
    expect(heal.player.state).toBe('Heal');
    expectFacing(heal, 0, 1);
  });
});

describe('guardia orientada al cursor', () => {
  /** El corte impacta 500 ms después del aviso. */
  const guardedHit = (aimDeg: number, parry: boolean): Harness => {
    const h = new Harness();
    const aim = atAngle(aimDeg);
    h.aimToward(aim.x, aim.y).run(10);
    if (parry) {
      h.forceAttack('slash').run(455);
      h.holdGuard(true).press('guard').run(100);
    } else {
      h.holdGuard(true).run(200);
      h.forceAttack('slash').run(700);
    }
    return h;
  };

  it('cubre un arco de 180° hacia donde se apunta', () => {
    const inside = guardedHit(80, false);
    expect(inside.count('block')).toBe(1);
    expect(inside.player.health.current).toBe(95);

    const outside = guardedHit(100, false);
    expect(outside.count('block')).toBe(0);
    expect(outside.player.health.current).toBe(82);
  });

  it('el parry exige mirar al golpe', () => {
    expect(guardedHit(0, true).count('parry')).toBe(1);
    const back = guardedHit(180, true);
    expect(back.count('parry')).toBe(0);
    expect(back.player.health.current).toBe(82);
  });
});

describe('sector del sprite', () => {
  const screen = (deg: number): Vec2 => ({ x: Math.sin(degToRad(deg)), y: -Math.cos(degToRad(deg)) });

  it('tiene histéresis en la frontera entre N y NE (22,5°)', () => {
    expect(sectorFor(screen(24), 'N')).toBe('N');
    expect(sectorFor(screen(28), 'N')).toBe('NE');
    expect(sectorFor(screen(20), 'NE')).toBe('NE');
    expect(sectorFor(screen(17), 'NE')).toBe('N');
    expect(sectorFor({ x: 0, y: 0 }, 'W')).toBe('W');
  });
});
