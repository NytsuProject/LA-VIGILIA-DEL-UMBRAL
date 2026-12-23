/** Fotogramas coherentes con las fases de la simulación (combo, pies, rodamiento, enemigos). */
import { describe, expect, it } from 'vitest';
import { BOSS_ATTACKS, enemyFrame, GUARD_ATTACKS, PLAYER_ATTACKS, playerFrame } from '../../src/animation/resolve';
import { SHEETS, type Frame } from '../../src/animation/spec';
import { CHALK_WARDEN_DATA, ELDER_DATA, GUARD_DATA } from '../../src/data';
import type { EnemyAttackId, EnemyData, PlayerAttackId } from '../../src/data/types';
import { Harness, passiveEnemy } from '../support/simHarness';

function alone(): Harness {
  const h = new Harness();
  h.warden.pos = { x: 1500, y: 1500 };
  return h;
}

const within = (index: number, [from, to]: readonly [number, number]): boolean =>
  index >= Math.min(from, to) && index <= Math.max(from, to);

/** Avanza el golpe actual hasta que termine o encadene, anotando fotograma y fase. */
function sampleAttack(h: Harness): { frame: Frame; phase: string | null }[] {
  const id = h.player.attack?.id;
  const samples: { frame: Frame; phase: string | null }[] = [];
  while (h.player.attack?.id === id) {
    samples.push({ frame: playerFrame(h.player), phase: h.player.attackPhase });
    h.run(5);
  }
  return samples;
}

function expectImpactOnlyWhenActive(h: Harness): PlayerAttackId {
  const id = h.player.attack!.id;
  const { clip, active } = PLAYER_ATTACKS[id];
  for (const { frame, phase } of sampleAttack(h)) {
    expect(frame.clip, id).toBe(clip);
    expect(within(frame.index, active), `${id} ${frame.index} en ${phase}`).toBe(phase === 'active');
  }
  return id;
}

describe('ataques', () => {
  it('las poses de impacto solo aparecen con la hitbox activa, en los cuatro golpes', () => {
    const h = alone();
    const seen: PlayerAttackId[] = [];
    h.press('light');
    for (const next of ['light', 'light', 'heavy'] as const) {
      h.untilStateTime(230).press(next);
      seen.push(expectImpactOnlyWhenActive(h));
      h.player.stamina.reset();
    }
    // Último: el fuerte (light3 no encadena: se deja terminar y se pide aparte).
    h.until(() => h.player.state === 'Idle');
    h.press('heavy');
    seen.push(expectImpactOnlyWhenActive(h));
    expect(seen).toEqual(['light1', 'light2', 'light3', 'heavy']);
  });

  it('cada golpe usa una animación distinta y sus tramos caben en la hoja', () => {
    expect(new Set(Object.values(PLAYER_ATTACKS).map((attack) => attack.clip)).size).toBe(4);
    for (const { clip, startup, active, recovery } of Object.values(PLAYER_ATTACKS)) {
      for (const index of [...startup, ...active, ...recovery]) expect(index).toBeLessThan(SHEETS.knight.clips[clip]);
    }
  });
});

describe('desplazamiento', () => {
  it('sigue andando mientras frena y para al detenerse', () => {
    const h = alone();
    h.holdMove(1, 0).run(300).holdMove(0, 0).run(5);
    expect(h.player.state).toBe('Idle');
    expect(playerFrame(h.player).clip).toBe('Run');
    h.run(100);
    expect(playerFrame(h.player).clip).toBe('Idle');
  });

  it('empujando contra el borde no anima pasos', () => {
    const h = alone();
    const { minX } = h.sim.arena.bounds;
    h.player.pos = { x: minX + h.player.data.radius, y: 0 };
    h.holdMove(-2, -1).run(300);
    expect(h.player.state).toBe('Move');
    expect(playerFrame(h.player).clip).toBe('Idle');
  });

  it('mirando a un lado y moviéndose a otro usa el paso atrás y los laterales', () => {
    const h = alone();
    // Mira al este del mundo (abajo-derecha en pantalla) y anda hacia el lado contrario.
    h.aimToward(1, 0).holdMove(-2, -1).run(300);
    const back = playerFrame(h.player);
    expect(back.clip).toBe('StrafeBack');
    expect(back.index).toBeLessThan(SHEETS.knight.clips.StrafeBack);
    h.holdMove(-2, 1).run(400);
    expect(['StrafeLeft', 'StrafeRight']).toContain(playerFrame(h.player).clip);
    h.holdMove(2, 1).run(400);
    expect(playerFrame(h.player).clip).toBe('Run');
  });

  it('con la guardia alta anda despacio, sin correr', () => {
    const h = alone();
    h.aimToward(1, 0).holdGuard(true).holdMove(2, 1).run(400);
    expect(h.player.state).toBe('Guard');
    expect(playerFrame(h.player).clip).toBe('Walk');
  });

  it('el rodamiento recorre el deslizamiento de principio a fin, sin volver atrás', () => {
    const h = alone();
    h.press('dodge');
    let previous = 0;
    while (h.player.state === 'Dodge') {
      const { clip, index } = playerFrame(h.player);
      expect(clip).toBe('Slide');
      expect(index).toBeGreaterThanOrEqual(previous);
      previous = index;
      h.run(5);
    }
    expect(previous).toBeGreaterThan(10);
  });
});

describe('enemigos', () => {
  /** Recorre un ataque completo y comprueba que cada fase usa su tramo. */
  function checkAttack(data: EnemyData, id: EnemyAttackId, table: typeof BOSS_ATTACKS | typeof GUARD_ATTACKS, sheet: Frame['sheet']): void {
    const enemy = { ...passiveEnemy(), ...structuredClone(data), detectionRadius: 0, patterns: [] };
    const h = new Harness({ enemy });
    h.player.pos = { x: -1500, y: 0 };
    h.forceAttack(id);
    const ranges = table[enemy.attacks[id].pose];
    const seen = new Set<string>();
    while (h.warden.state === 'Telegraph' || h.warden.state === 'Attack' || h.warden.state === 'Recovery') {
      const phase = h.warden.state === 'Telegraph' ? 'windup' : h.warden.state === 'Attack' ? 'active' : 'recovery';
      const frame = enemyFrame(h.warden);
      expect(frame.sheet).toBe(sheet);
      expect(frame.clip).toBe(ranges.clip);
      expect(within(frame.index, ranges[phase]), `${id} ${phase} ${frame.index}`).toBe(true);
      seen.add(phase);
      h.run(5);
    }
    expect([...seen]).toEqual(['windup', 'active', 'recovery']);
  }

  it('el Custodio ataca con el mandoble, cada fase en su tramo del tajo', () => {
    for (const id of Object.keys(CHALK_WARDEN_DATA.attacks) as EnemyAttackId[]) checkAttack(CHALK_WARDEN_DATA, id, BOSS_ATTACKS, 'greatsword');
  });

  it('los guardias y el Guardián Mayor pelean con la hoja del caballero', () => {
    for (const data of [GUARD_DATA, ELDER_DATA]) {
      for (const id of Object.keys(data.attacks) as EnemyAttackId[]) checkAttack(data, id, GUARD_ATTACKS, 'knight');
    }
  });

  const guard = (): Harness => new Harness({ enemy: { ...structuredClone(GUARD_DATA), detectionRadius: 0, patterns: [] } });

  it.each([
    ['crouched', 'Crouch'],
    ['fallen', 'Die'],
  ] as const)('un emboscado %s espera en su pose y se levanta durante la alerta', (lurking, clip) => {
    const h = guard();
    const last = SHEETS.knight.clips[clip] - 1;
    h.warden.lurking = lurking;
    expect(enemyFrame(h.warden)).toMatchObject({ clip, index: last });
    h.warden.fsm.go('Alert');
    const frames: number[] = [];
    for (let t = 0; t < h.warden.alertMs; t += 50) {
      const frame = enemyFrame(h.warden);
      expect(frame.clip).toBe(clip);
      frames.push(frame.index);
      h.warden.fsm.tick(50);
    }
    expect(frames).toEqual([...frames].sort((a, b) => b - a));
    expect(frames[0]).toBe(last);
    expect(frames.at(-1)).toBeLessThan(last / 2);
  });

  it('el de ronda camina aunque no te haya visto; quieto, respira', () => {
    const h = guard();
    expect(enemyFrame(h.warden).clip).toBe('Idle');
    h.warden.prevPos = h.warden.pos;
    h.warden.pos = { x: h.warden.pos.x + h.warden.facing.x, y: h.warden.pos.y + h.warden.facing.y };
    expect(h.warden.state).toBe('Dormant');
    expect(enemyFrame(h.warden).clip).toBe('Walk');
  });

  it('el molinete gira todo el cuerpo mientras golpea', () => {
    const h = new Harness();
    h.player.pos = { x: -1500, y: 0 };
    h.forceAttack('spin');
    h.until(() => h.warden.state === 'Attack');
    const turns: number[] = [];
    while (h.warden.state === 'Attack') {
      turns.push(enemyFrame(h.warden).turn ?? 0);
      h.run(5);
    }
    expect(turns.at(-1)).toBeGreaterThan(Math.PI * 1.5);
  });
});
