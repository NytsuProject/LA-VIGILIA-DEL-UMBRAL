/** Reglas del jugador sobre la simulación completa (GDD §7). */
import { describe, expect, it } from 'vitest';
import { DEATH_ANIM_MS, enemyFrame, playerFrame } from '../../src/animation/resolve';
import { SHEETS } from '../../src/animation/spec';
import { CHALK_WARDEN_DATA } from '../../src/data';
import { Harness } from '../support/simHarness';

const WARDEN_HP = CHALK_WARDEN_DATA.maxHp;

describe('ataques', () => {
  it('el ligero solo daña en la ventana activa y una sola vez por swing', () => {
    const h = new Harness();
    h.press('light').run(155);
    expect(h.warden.health.current).toBe(WARDEN_HP);
    h.run(5);
    expect(h.warden.health.current).toBe(WARDEN_HP - 22);
    h.run(1000);
    expect(h.warden.health.current).toBe(WARDEN_HP - 22);
    expect(h.count('damage', (e) => e.target === 'warden')).toBe(1);
    expect(h.warden.poise.current).toBe(18);
  });

  it('el fuerte usa sus propios tiempos, daño y Temple', () => {
    const h = new Harness();
    h.press('heavy').run(315);
    expect(h.warden.health.current).toBe(WARDEN_HP);
    h.run(5);
    expect(h.warden.health.current).toBe(WARDEN_HP - 42);
    expect(h.warden.poise.current).toBe(35);
    expect(h.player.stamina.current).toBeCloseTo(70, 0);
  });

  it('no golpea fuera de alcance ni de espaldas', () => {
    const h = new Harness();
    h.warden.pos = { x: 200, y: 0 };
    h.press('light').run(700);
    h.warden.pos = { x: -90, y: 0 };
    h.press('light').run(700);
    expect(h.warden.health.current).toBe(WARDEN_HP);
  });

  it('compromete: no hay esquiva ni segundo ataque simultáneo durante un ataque', () => {
    const h = new Harness();
    h.press('heavy').run(100).press('dodge', 'light').run(100);
    expect(h.player.state).toBe('HeavyAttack');
    expect(h.count('dodge')).toBe(0);
    expect(h.count('playerAttack')).toBe(1);
    h.run(900);
    expect(h.player.state).toBe('Idle');
    expect(h.count('dodge')).toBe(0);
  });

  it('una pulsación en los 120 ms previos a la ventana espera y se ejecuta', () => {
    const h = new Harness();
    // La esquiva puede cortar el ligero a partir de 160 + 80 + 100 = 340 ms.
    h.press('light').untilStateTime(230).press('dodge');
    h.untilStateTime(335);
    expect(h.player.state).toBe('LightAttack');
    h.run(5);
    expect(h.player.state).toBe('Dodge');
  });

  it('encadena ligero → ligero → ligero solo en la ventana documentada, pagando Aliento', () => {
    const h = new Harness();
    // La cadena abre a 160 + 80 + 90 = 330 ms: una pulsación a 230 ms ya queda guardada.
    h.press('light').untilStateTime(230).press('light');
    h.until(() => h.count('playerAttack') === 2);
    expect(h.player.attack?.id).toBe('light2');
    expect(h.player.stateTime).toBe(0);
    h.untilStateTime(360).press('light');
    expect(h.player.attack?.id).toBe('light3');
    expect(h.player.stamina.current).toBeCloseTo(100 - 14 * 3, 0);
    // El tercero no encadena: el siguiente golpe espera a terminar.
    h.untilStateTime(400).press('light').run(5);
    expect(h.count('playerAttack')).toBe(3);
  });

  it('una pulsación demasiado temprana caduca (no se apilan acciones)', () => {
    const h = new Harness();
    h.press('light').run(100).press('light').run(800);
    expect(h.count('playerAttack')).toBe(1);
    expect(h.player.state).toBe('Idle');
  });

  it('mantener pulsado no repite: solo cuentan las pulsaciones nuevas', () => {
    const h = new Harness();
    h.press('light').run(2000);
    expect(h.count('playerAttack')).toBe(1);
  });

  it('sin Aliento suficiente no ataca y avisa', () => {
    const h = new Harness();
    h.player.stamina.drain(90);
    h.press('heavy').run(100);
    expect(h.player.state).toBe('Idle');
    expect(h.count('denied', (e) => e.reason === 'stamina')).toBe(1);
    expect(h.player.stamina.current).toBeGreaterThanOrEqual(0);
  });
});

describe('esquiva', () => {
  it('dura 420 + 80 ms, recorre ~140 px y cuesta 24', () => {
    const h = new Harness();
    h.warden.pos = { x: 1000, y: 0 };
    const start = h.player.pos;
    h.holdMove(-1, 0).press('dodge').holdMove(0, 0);
    expect(h.player.stamina.current).toBe(76);
    h.run(495);
    expect(h.player.state).toBe('Dodge');
    h.run(5);
    expect(h.player.state).toBe('Idle');
    const travelled = Math.hypot(h.player.pos.x - start.x, h.player.pos.y - start.y);
    expect(travelled).toBeGreaterThanOrEqual(140);
    expect(travelled).toBeLessThan(145);
  });

  it('los i-frames son centrales: de 80 a 280 ms', () => {
    const h = new Harness();
    h.press('dodge');
    expect(h.player.invulnerable).toBe(false);
    h.run(75);
    expect(h.player.invulnerable).toBe(false);
    h.run(5);
    expect(h.player.invulnerable).toBe(true);
    h.run(195);
    expect(h.player.invulnerable).toBe(true);
    h.run(5);
    expect(h.player.invulnerable).toBe(false);
    expect(h.player.state).toBe('Dodge');
  });

  it('sin dirección rueda hacia donde mira', () => {
    const h = new Harness();
    h.warden.pos = { x: 1000, y: 0 };
    h.press('dodge').run(500);
    expect(h.player.pos.x).toBeGreaterThan(135);
    expect(Math.abs(h.player.pos.y)).toBeLessThan(1e-6);
  });

  it('usa la dirección mantenida al pulsar aunque se suelte antes de ejecutarse', () => {
    const h = new Harness();
    h.warden.pos = { x: 1000, y: 0 };
    h.press('light').untilStateTime(300);
    h.holdMove(-2, -1).press('dodge').holdMove(0, 0);
    h.until(() => h.player.state === 'Dodge');
    h.run(500);
    expect(h.player.pos.x).toBeLessThan(-100);
  });
});

describe('defensa', () => {
  /** El golpe de corte impacta 500 ms después de iniciar el telegraph. */
  const impactAt = 500;

  it('la guardia mantenida reduce daño y cuesta Aliento', () => {
    const h = new Harness();
    h.holdGuard(true).run(200);
    h.forceAttack('slash').run(impactAt + 200);
    expect(h.player.health.current).toBe(95);
    expect(h.player.stamina.current).toBeCloseTo(84, 0);
    expect(h.count('block')).toBe(1);
    expect(h.warden.consecutiveBlocks).toBe(1);
  });

  it('el parry solo funciona en los 100 ms tras pulsar', () => {
    for (const [leadMs, expected] of [[0, 'parry'], [50, 'parry'], [95, 'parry'], [100, 'block'], [200, 'block']] as const) {
      const h = new Harness();
      h.forceAttack('slash').run(impactAt - 5 - leadMs);
      h.holdGuard(true).press('guard').run(leadMs);
      expect(h.count(expected), `pulsando ${leadMs} ms antes`).toBe(1);
    }
  });

  it('el parry concede 30 Eco, cuesta 8 y abre un castigo al Custodio', () => {
    const h = new Harness();
    h.forceAttack('slash').run(impactAt - 45);
    h.press('guard').run(100);
    expect(h.player.echo).toBe(30);
    expect(h.player.stamina.current).toBe(92);
    expect(h.player.health.current).toBe(100);
    expect(h.warden.state).toBe('Recovery');
    expect(h.warden.recoveryMs).toBe(850);
    expect(h.warden.poise.current).toBe(30);
    h.press('heavy').run(500);
    expect(h.warden.health.current).toBeLessThan(WARDEN_HP);
  });

  it('sin Aliento, bloquear rompe la guardia y aturde', () => {
    const h = new Harness();
    h.player.stamina.drain(90);
    h.holdGuard(true).run(200);
    h.forceAttack('slash').run(impactAt + 120);
    expect(h.count('guardBreak')).toBe(1);
    expect(h.player.state).toBe('Stagger');
    expect(h.player.stamina.current).toBe(0);
  });

  it('un golpe directo interrumpe el ataque propio y causa hitstun', () => {
    const h = new Harness();
    h.forceAttack('slash').run(impactAt - 200);
    h.press('heavy').run(210);
    expect(h.player.state).toBe('Hitstun');
    expect(h.player.health.current).toBe(82);
    expect(h.count('damage', (e) => e.target === 'warden')).toBe(0);
  });

  it('un swing enemigo nunca golpea dos veces', () => {
    const h = new Harness();
    h.forceAttack('slash').run(impactAt + 600);
    expect(h.count('damage', (e) => e.target === 'player')).toBe(1);
  });

  it('una esquiva perfecta evita el golpe y permite castigar por +10 Eco', () => {
    const h = new Harness();
    // Pulsando 85 ms antes del impacto, los i-frames (80–280 ms) cubren los 120 ms activos.
    h.forceAttack('slash').run(impactAt - 85);
    // (2, 1) en pantalla apunta al enemigo (+x del mundo).
    h.holdMove(2, 1).press('dodge').holdMove(0, 0).run(210);
    expect(h.count('perfectDodge')).toBe(1);
    expect(h.player.health.current).toBe(100);
    h.until(() => h.player.state === 'Idle');
    expect(h.warden.state).toBe('Recovery');
    h.press('light').run(200);
    expect(h.count('punishBonus')).toBe(1);
    expect(h.player.echo).toBe(10);
  });

  it('rodar hacia atrás saca del alcance aunque los i-frames ya hayan terminado', () => {
    const h = new Harness();
    h.forceAttack('slash').run(impactAt - 300);
    // (-2, -1) en pantalla se aleja del enemigo (-x del mundo).
    h.holdMove(-2, -1).press('dodge').holdMove(0, 0).run(500);
    expect(h.count('perfectDodge')).toBe(0);
    expect(h.player.health.current).toBe(100);
  });

  it('si el golpe sigue activo al acabar los i-frames, alcanza', () => {
    const h = new Harness();
    // Los i-frames terminan en mitad de la ventana activa (500–620 ms).
    h.forceAttack('slash').run(impactAt - 200);
    h.holdMove(2, 1).press('dodge').holdMove(0, 0).run(400);
    expect(h.count('perfectDodge')).toBe(1);
    expect(h.player.health.current).toBe(82);
  });

  it('esquivar demasiado pronto no evita el golpe (no hay invulnerabilidad total)', () => {
    const h = new Harness();
    h.forceAttack('slash').run(impactAt - 400);
    h.holdMove(2, 1).press('dodge').holdMove(0, 0).run(600);
    expect(h.count('perfectDodge')).toBe(0);
    expect(h.player.health.current).toBe(82);
  });
});

describe('habilidades y recursos', () => {
  it('Tañido exige 100 Eco e interrumpe al Custodio', () => {
    const h = new Harness();
    h.press('tanido').run(10);
    expect(h.count('denied', (e) => e.reason === 'echo')).toBe(1);
    h.player.echo = 100;
    h.forceAttack('thrust').run(200);
    h.press('tanido').run(200);
    expect(h.player.echo).toBe(0);
    expect(h.warden.state).toBe('Hitstun');
    h.run(700);
    expect(h.count('damage', (e) => e.target === 'player')).toBe(0);
  });

  it('el Vial cura 45 tras 0,65 s y gasta una carga', () => {
    const h = new Harness();
    h.player.health.damage(60);
    h.press('vial').run(640);
    expect(h.player.health.current).toBe(40);
    h.run(10);
    expect(h.player.health.current).toBe(85);
    expect(h.player.vialCharges).toBe(2);
  });

  it('el daño interrumpe la curación sin gastar carga', () => {
    const h = new Harness();
    h.player.health.damage(40);
    h.forceAttack('slash').run(300);
    h.press('vial').run(700);
    expect(h.player.health.current).toBe(60 - 18);
    expect(h.player.vialCharges).toBe(3);
  });

  it('el brasero restaura y repone al Custodio herido', () => {
    const h = new Harness();
    h.player.health.damage(60);
    h.warden.health.damage(300);
    h.press('interact').run(610);
    expect(h.count('rest')).toBe(1);
    expect(h.player.health.current).toBe(100);
    expect(h.warden.health.current).toBe(WARDEN_HP);
    expect(h.sim.progress.rested).toBe(true);
    expect(h.sim.status).toBe('fighting');
  });

  it('un Custodio vencido no vuelve al descansar', () => {
    const h = new Harness();
    h.warden.health.damage(WARDEN_HP);
    h.press('interact').run(610);
    expect(h.count('rest')).toBe(1);
    expect(h.warden.isDead).toBe(true);
    expect(h.sim.status).toBe('won');
  });

  it('no se puede descansar mientras el Custodio te persigue', () => {
    const h = new Harness();
    h.warden.fsm.go('Approach');
    h.player.health.damage(60);
    h.press('interact').run(700);
    expect(h.sim.nearBrazier).toBe(true);
    expect(h.count('rest')).toBe(0);
    expect(h.player.health.current).toBeLessThan(100);
  });
});

describe('muerte y reinicio', () => {
  it('morir bloquea el control y reiniciar deja un estado válido', () => {
    const h = new Harness();
    h.player.health.damage(90);
    h.forceAttack('slash').run(700);
    expect(h.player.state).toBe('Dead');
    expect(h.sim.status).toBe('lost');
    const x = h.player.pos.x;
    h.holdMove(1, 0).press('light').run(500);
    expect(h.player.pos.x).toBe(x);
    expect(h.count('playerAttack')).toBe(0);
    // El reloj del estado avanza para que la animación de muerte progrese.
    expect(playerFrame(h.player).index).toBeGreaterThan(0);
    h.sim.restart();
    expect(h.sim.status).toBe('fighting');
    expect([h.player.health.current, h.player.stamina.current, h.player.echo, h.player.vialCharges]).toEqual([100, 100, 0, 3]);
    expect([h.warden.health.current, h.warden.poise.current, h.warden.state]).toEqual([WARDEN_HP, 0, 'Dormant']);
  });

  it('derrotar al Custodio termina el encuentro', () => {
    const h = new Harness();
    h.warden.health.damage(WARDEN_HP - 20);
    h.press('light').run(600);
    expect(h.warden.state).toBe('Dead');
    expect(h.sim.status).toBe('won');
    expect(h.count('death', (e) => e.actor === 'warden')).toBe(1);
    h.run(DEATH_ANIM_MS);
    expect(enemyFrame(h.warden)).toMatchObject({ clip: 'Die', index: SHEETS.knight.clips.Die - 1 });
  });
});

describe('hitstop', () => {
  it('congela la acción pero conserva la pulsación', () => {
    const h = new Harness();
    h.press('light').run(160);
    expect(h.sim.hitstopMs).toBeGreaterThan(0);
    const frozenAt = h.player.stateTime;
    h.run(40);
    expect(h.player.stateTime).toBe(frozenAt);
    h.run(25).run(200).press('light');
    h.until(() => h.count('playerAttack') === 2);
  });

  it('se puede desactivar (accesibilidad) sin cambiar el daño', () => {
    const h = new Harness();
    h.sim.hitstopScale = 0;
    h.press('light').run(165);
    expect(h.count('damage')).toBe(1);
    expect(h.sim.hitstopMs).toBe(0);
  });
});
