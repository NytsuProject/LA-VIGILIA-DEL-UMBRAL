/** P2.1: fotogramas coherentes con las fases de la simulación (combo, pies, rodamiento). */
import { describe, expect, it } from 'vitest';
import { ATTACK_FRAMES, playerFrame } from '../../src/animation/resolve';
import { WATCHER_ANIMS } from '../../src/animation/spec';
import type { PlayerAttackId } from '../../src/data/types';
import { Harness } from '../support/simHarness';

function alone(): Harness {
  const h = new Harness();
  h.warden.pos = { x: 1500, y: 1500 };
  return h;
}

/** Fotogramas en los que la hoja está impactando. */
const IMPACT = new Set(['light_attack:2', 'light_attack:3', 'heavy_attack:4', 'heavy_attack:5']);

/** Avanza el golpe actual hasta que termine o encadene, anotando fotograma y fase. */
function sampleAttack(h: Harness): { frame: string; phase: string | null }[] {
  const id = h.player.attack?.id;
  const samples: { frame: string; phase: string | null }[] = [];
  while (h.player.attack?.id === id) {
    const { anim, index } = playerFrame(h.player);
    samples.push({ frame: `${anim}:${index}`, phase: h.player.attackPhase });
    h.run(5);
  }
  return samples;
}

describe('ataques', () => {
  it('las poses de impacto solo aparecen con la hitbox activa, en los cuatro golpes', () => {
    const h = alone();
    const seen: PlayerAttackId[] = [];
    h.press('light');
    for (const next of ['light', 'light', 'heavy'] as const) {
      seen.push(h.player.attack!.id);
      h.untilStateTime(230).press(next);
      for (const { frame, phase } of sampleAttack(h)) {
        if (IMPACT.has(frame)) expect(phase, `${frame} en ${seen.at(-1)}`).toBe('active');
        if (phase === 'active') expect(IMPACT.has(frame), `${frame} activa en ${seen.at(-1)}`).toBe(true);
      }
      h.player.stamina.reset();
    }
    // Último: el fuerte (light3 no encadena: se deja terminar y se pide aparte).
    h.until(() => h.player.state === 'Idle');
    h.press('heavy');
    seen.push(h.player.attack!.id);
    for (const { frame, phase } of sampleAttack(h)) {
      expect(IMPACT.has(frame), frame).toBe(phase === 'active');
    }
    expect(seen).toEqual(['light1', 'light2', 'light3', 'heavy']);
  });

  it('los tres ligeros se distinguen por sus poses de preparación', () => {
    const startups = (['light1', 'light2', 'light3'] as const).map((id) =>
      ATTACK_FRAMES[id].startup.map((f) => `${f.anim}:${f.index}`).join(' '),
    );
    expect(new Set(startups).size).toBe(3);
  });
});

describe('desplazamiento', () => {
  it('sigue andando mientras frena y para al detenerse', () => {
    const h = alone();
    h.holdMove(1, 0).run(300).holdMove(0, 0).run(5);
    expect(h.player.state).toBe('Idle');
    expect(playerFrame(h.player).anim).toBe('walk');
    h.run(100);
    expect(playerFrame(h.player).anim).toBe('idle');
  });

  it('empujando contra el borde no anima pasos', () => {
    const h = alone();
    const { minX } = h.sim.arena.bounds;
    h.player.pos = { x: minX + h.player.data.radius, y: 0 };
    h.holdMove(-2, -1).run(300);
    expect(h.player.state).toBe('Move');
    expect(playerFrame(h.player).anim).toBe('idle');
  });

  it('caminando de espaldas al rumbo, el ciclo de piernas va al revés', () => {
    const h = alone();
    h.aimToward(1, 0).holdMove(-2, -1).run(300);
    expect(h.player.stride).toBeLessThan(-40);
    const { anim, index } = playerFrame(h.player);
    expect(anim).toBe('walk');
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(WATCHER_ANIMS.walk);
    h.holdMove(2, 1).run(600);
    expect(h.player.stride).toBeGreaterThan(0);
  });

  it('el rodamiento usa las poses agachadas mientras viaja y la última al levantarse', () => {
    const h = alone();
    h.press('dodge');
    while (h.player.state === 'Dodge') {
      const { index } = playerFrame(h.player);
      if (h.player.stateTime < h.player.data.dodge.durationMs) expect(index).toBeLessThan(WATCHER_ANIMS.dodge - 1);
      else expect(index).toBe(WATCHER_ANIMS.dodge - 1);
      h.run(5);
    }
  });
});
