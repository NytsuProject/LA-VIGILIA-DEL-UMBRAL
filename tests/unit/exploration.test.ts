/**
 * El nivel explorable sobre el mapa real: ronda, emboscadas, el Guardián Mayor, reliquias,
 * inscripciones, el atajo, el brasero y el portón del jefe.
 */
import { describe, expect, it } from 'vitest';
import { SIM_STEP_MS } from '../../src/app/constants';
import { normalize, type Vec2 } from '../../src/core/math';
import { CHALK_WARDEN_DATA, ELDER_DATA, GUARD_DATA, PLAYER_DATA } from '../../src/data';
import type { ChalkWarden } from '../../src/entities/ChalkWarden';
import type { ButtonAction, InputFrame } from '../../src/input/InputMap';
import { ArenaSim, type Progress } from '../../src/sim/ArenaSim';
import type { SimEvent } from '../../src/sim/events';
import { resolveCircle } from '../../src/world/CollisionLayer';
import { CELL_SIZE, worldToScreen } from '../../src/world/IsometricCoordinates';
import { contains } from '../../src/world/rooms';
import { loadArena } from '../support/simHarness';

const arena = loadArena();
const create = (progress?: Progress): ArenaSim =>
  new ArenaSim(arena, {
    playerData: structuredClone(PLAYER_DATA),
    enemyData: CHALK_WARDEN_DATA,
    minions: [GUARD_DATA, ELDER_DATA],
    seed: 1,
    progress,
  });

const cell = (x: number, y: number): Vec2 => ({ x: x * CELL_SIZE, y: y * CELL_SIZE });
const cells = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y) / CELL_SIZE;

function place(sim: ArenaSim, pos: Vec2): void {
  sim.player.pos = pos;
  sim.player.prevPos = pos;
}

/** Avanza `ms`; `move` es una dirección del mundo y `pressed` solo se envía en el primer paso. */
function run(sim: ArenaSim, ms: number, options: { move?: Vec2; pressed?: ButtonAction[]; aim?: Vec2 } = {}): SimEvent[] {
  const events: SimEvent[] = [];
  const move = options.move ? normalize(worldToScreen(options.move)) : { x: 0, y: 0 };
  for (let t = 0; t < ms; t += SIM_STEP_MS) {
    const input: InputFrame = { move, guardHeld: false, sprintHeld: false, pressed: t === 0 ? (options.pressed ?? []) : [], aimWorld: options.aim ?? null };
    events.push(...sim.step(input));
  }
  return events;
}

const minions = (sim: ArenaSim): ChalkWarden[] => sim.enemies.filter((enemy) => !enemy.isBoss);
const elder = (sim: ArenaSim) => minions(sim).find((enemy) => enemy.data.rank === 'elite');
/** El enemigo que el mapa llama `name` (antes de que se mueva de su puesto). */
function named(sim: ArenaSim, name: string): ChalkWarden {
  const spawn = arena.enemies.find((e) => e.id === name)!;
  const found = minions(sim).find((enemy) => cells(enemy.home, spawn.world) < 0.1);
  if (!found) throw new Error(`No está ${name}`);
  return found;
}
/** Quita de en medio a los enemigos menores (para probar objetos sin que acechen). */
const clear = (sim: ArenaSim, keep: ChalkWarden[] = []): void => {
  for (const enemy of minions(sim)) if (!keep.includes(enemy)) enemy.health.damage(enemy.health.current);
};
/** Pulsa E y deja terminar el gesto. */
const use = (sim: ArenaSim): SimEvent[] => run(sim, PLAYER_DATA.interact.durationMs + 100, { pressed: ['interact'] });
const relic = (id: string) => arena.relics.find((r) => r.id === id)!;
const plaque = (id: string) => arena.plaques.find((p) => p.id === id)!;
const shortcut = arena.shortcuts[0]!;

describe('el nivel', () => {
  it('empieza en la portería y nadie despierta mientras la ronda camina', () => {
    const sim = create();
    expect(sim.player.pos).toEqual(arena.playerSpawn);
    expect(minions(sim)).toHaveLength(5);
    const patrol = named(sim, 'guard_patrulla');
    const start = patrol.pos;
    const events = run(sim, 3000);
    expect(events.filter((event) => event.type === 'enemyAlert')).toEqual([]);
    expect(sim.enemies.every((enemy) => enemy.state === 'Dormant')).toBe(true);
    expect(cells(patrol.pos, start)).toBeGreaterThan(1);
  });

  it('la ronda recorre su circuito sin atascarse', () => {
    const sim = create();
    const patrol = named(sim, 'guard_patrulla');
    const corners = arena.enemies.find((e) => e.id === 'guard_patrulla')!.patrol;
    expect(corners).toHaveLength(4);
    const closest = corners.map(() => Infinity);
    for (let t = 0; t < 40_000; t += 200) {
      run(sim, 200);
      corners.forEach((corner, i) => (closest[i] = Math.min(closest[i]!, cells(patrol.pos, corner))));
    }
    expect(Math.max(...closest)).toBeLessThan(0.2);
  });

  it('las rutas doblan esquinas y cruzan puertas sin atravesar muros', () => {
    // La misma rejilla que usa el juego.
    const nav = create()['nav'];
    const radius = Math.max(GUARD_DATA.radius, ELDER_DATA.radius);
    for (const [from, to] of [
      [cell(35, 21), cell(23, 33)],
      [cell(15.5, 13), cell(8, 18)],
    ] as const) {
      let pos = from;
      expect(nav.next(pos, to)).not.toBeNull();
      for (let i = 0; i < 600 && cells(pos, to) > 1; i += 1) {
        const point = nav.next(pos, to) ?? to;
        const step = Math.min(8, Math.hypot(point.x - pos.x, point.y - pos.y));
        const heading = normalize({ x: point.x - pos.x, y: point.y - pos.y });
        pos = resolveCircle({ x: pos.x + heading.x * step, y: pos.y + heading.y * step }, radius, arena.obstacles, arena.bounds);
        expect(arena.rooms.some((room) => contains(room, pos.x / CELL_SIZE, pos.y / CELL_SIZE))).toBe(true);
      }
      expect(cells(pos, to)).toBeLessThanOrEqual(1);
    }
  });

  it('el centinela te ve, te persigue y ataca', () => {
    const sim = create();
    const guard = named(sim, 'guard_centinela');
    place(sim, cell(32, 21));
    run(sim, 100);
    expect(guard.isHunting).toBe(true);
    place(sim, cell(31, 21.5));
    const events = run(sim, 8000);
    expect(events.some((event) => event.type === 'enemyTelegraph' && event.enemy === guard.uid && event.boss === false)).toBe(true);
    expect(cells(guard.pos, sim.player.pos)).toBeLessThan(2.5);
    expect(sim.gateClosed).toBe(false);
  });

  it('el emboscado agazapado solo salta de cerca y tarda en levantarse', () => {
    const sim = create();
    const lurker = named(sim, 'guard_acecho');
    clear(sim, [lurker]);
    expect(lurker.lurking).toBe('crouched');
    place(sim, cell(36.5, 21));
    run(sim, 1000);
    expect(lurker.state).toBe('Dormant');
    place(sim, cell(37.6, 20));
    const events = run(sim, 850);
    expect(events).toContainEqual(expect.objectContaining({ type: 'enemyAlert', enemy: lurker.uid }));
    expect(lurker.state).toBe('Alert');
    run(sim, 200);
    expect(lurker.state).not.toBe('Alert');
    expect(lurker.lurking).toBeNull();
  });

  it('golpear a un tendido lo levanta y avisa una sola vez', () => {
    const sim = create();
    const lurker = named(sim, 'guard_yacente');
    expect(lurker.lurking).toBe('fallen');
    lurker.takeHit(10, 0, () => {});
    const events = run(sim, 2000);
    expect(events.filter((event) => event.type === 'enemyAlert' && event.enemy === lurker.uid)).toHaveLength(1);
    expect(lurker.lurking).toBeNull();
  });

  it('si lo pierdes, el centinela vuelve a su puesto y se recupera', () => {
    const sim = create();
    const guard = named(sim, 'guard_centinela');
    const post = guard.pos;
    place(sim, cell(32, 21));
    run(sim, 1500);
    expect(guard.isHunting).toBe(true);
    guard.health.damage(60);
    place(sim, arena.playerSpawn);
    run(sim, 14_000);
    expect(guard.state).toBe('Dormant');
    expect(cells(guard.pos, post)).toBeLessThan(0.1);
    expect(guard.health.current).toBe(guard.health.max);
  });

  it('si pierde al Vigía, la ronda se recupera y sigue su camino', () => {
    const sim = create();
    const guard = named(sim, 'guard_patrulla');
    place(sim, cell(23, 19));
    run(sim, 100);
    expect(guard.isHunting).toBe(true);
    guard.health.damage(60);
    place(sim, arena.playerSpawn);
    run(sim, 12_000);
    expect(guard.state).toBe('Dormant');
    expect(guard.health.current).toBe(guard.health.max);
    const seen = guard.pos;
    run(sim, 3000);
    expect(cells(guard.pos, seen)).toBeGreaterThan(0.5);
  });

  it('se puede abatir a un guardia sin terminar la vigilia', () => {
    const sim = create();
    const guard = named(sim, 'guard_centinela');
    guard.health.damage(guard.health.current - 1);
    place(sim, { x: guard.pos.x - 50, y: guard.pos.y });
    const events = run(sim, 600, { pressed: ['light'], aim: guard.pos });
    expect(events).toContainEqual(expect.objectContaining({ type: 'death', enemy: guard.uid, boss: false }));
    expect(guard.state).toBe('Dead');
    expect(sim.status).toBe('fighting');
  });

  it('el Tañido interrumpe a un guardia, pero al Guardián Mayor solo le carga el Temple', () => {
    for (const [name, interrupted] of [['guard_centinela', true], ['guardian_mayor', false]] as const) {
      const sim = create();
      const enemy = named(sim, name);
      clear(sim, [enemy]);
      place(sim, { x: enemy.pos.x - 100, y: enemy.pos.y });
      run(sim, 100);
      sim.player.echo = PLAYER_DATA.tanido.cost;
      run(sim, PLAYER_DATA.tanido.startupMs + 2 * SIM_STEP_MS, { pressed: ['tanido'] });
      expect(enemy.state === 'Hitstun').toBe(interrupted);
      expect(enemy.poise.current).toBe(interrupted ? 0 : PLAYER_DATA.tanido.eliteTemple);
    }
  });

  it('acechado no se descansa; el brasero restaura, repone a los guardias y es donde vuelves', () => {
    const sim = create();
    const brazier = arena.brazier!;
    place(sim, cell(32, 21));
    run(sim, 100);
    place(sim, { x: brazier.x, y: brazier.y + 60 });
    expect(sim.isHunted).toBe(true);
    expect(sim.canInteract).toBe(false);

    clear(sim, [elder(sim)!]);
    sim.player.health.damage(40);
    const events = use(sim);
    expect(events.some((event) => event.type === 'rest')).toBe(true);
    expect(sim.player.health.current).toBe(sim.player.health.max);
    expect(minions(sim).filter((g) => !g.isDead)).toHaveLength(5);
    expect(sim.progress.rested).toBe(true);
    expect(cells(create(sim.progress).player.pos, brazier)).toBeLessThan(1.5);
  });

  it('el Guardián Mayor vencido no vuelve, ni al descansar ni al morir', () => {
    const sim = create();
    elder(sim)!.health.damage(ELDER_DATA.maxHp);
    run(sim, 100);
    expect(sim.progress.defeated).toEqual(['guardian_mayor']);
    clear(sim);
    place(sim, { x: arena.brazier!.x, y: arena.brazier!.y + 60 });
    expect(use(sim).some((event) => event.type === 'rest')).toBe(true);
    expect(elder(sim)).toBeUndefined();
    expect(minions(sim)).toHaveLength(4);
    expect(elder(create(sim.progress))).toBeUndefined();
  });

  it.each([
    ['vial_capitulo', cell(37.9, 21.4)],
    ['sello_campanario', cell(26.7, 4.3)],
    ['cordon_galeria', cell(15.3, 9.7)],
  ])('la reliquia %s mejora al Vigía y se conserva', (id, spot) => {
    const sim = create();
    clear(sim);
    const before = { vials: sim.player.maxVials, health: sim.player.health.max, stamina: sim.player.stamina.max };
    place(sim, spot);
    const events = use(sim);
    const reward = relic(id).reward;
    expect(events).toContainEqual(expect.objectContaining({ type: 'relic', id, reward }));
    const gained = {
      vials: before.vials + (reward === 'vial' ? 1 : 0),
      health: before.health + (reward === 'health' ? PLAYER_DATA.relics.healthBonus : 0),
      stamina: before.stamina + (reward === 'stamina' ? PLAYER_DATA.relics.staminaBonus : 0),
    };
    for (const next of [sim, create(sim.progress)]) {
      expect(next.hasRelic(id)).toBe(true);
      expect(next.player.maxVials).toBe(gained.vials);
      expect(next.player.vialCharges).toBe(gained.vials);
      expect(next.player.health.max).toBe(gained.health);
      expect(next.player.health.current).toBe(gained.health);
      expect(next.player.stamina.max).toBe(gained.stamina);
    }
    // Ya no queda nada que tomar.
    expect(sim.interactable?.kind).not.toBe('relic');
  });

  it('las inscripciones se leen, pero no mientras te acechan', () => {
    const sim = create();
    place(sim, cell(19.6, 33.1));
    const events = use(sim);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'plaque', id: 'porteria', title: plaque('porteria').title, text: plaque('porteria').text }),
    );

    place(sim, cell(32, 21));
    run(sim, 100);
    place(sim, cell(36.2, 17.6));
    expect(sim.interactable?.kind).toBe('plaque');
    expect(sim.canInteract).toBe(false);
    expect(use(sim).some((event) => event.type === 'plaque')).toBe(false);
  });

  it('el atajo está atrancado hasta levantar la tranca, y queda abierto para siempre', () => {
    const sim = create();
    clear(sim);
    const west = (pos: Vec2) => pos.x < shortcut.gate.minX;
    place(sim, cell(14.2, 21));
    expect(sim.interactable?.kind).toBe('barred');
    expect(sim.canInteract).toBe(false);
    run(sim, 1500, { move: { x: -1, y: 0 } });
    expect(west(sim.player.pos)).toBe(false);

    place(sim, cell(12.55, 21.9));
    expect(use(sim)).toContainEqual(expect.objectContaining({ type: 'shortcut', id: shortcut.id }));
    expect(sim.isShortcutOpen(shortcut.id)).toBe(true);

    for (const next of [sim, create(sim.progress)]) {
      clear(next);
      place(next, cell(14.2, 21));
      run(next, 1500, { move: { x: -1, y: 0 } });
      expect(west(next.player.pos)).toBe(true);
    }
  });

  it('el portón se cierra cuando despierta el jefe y se abre cuando cae', () => {
    const sim = create();
    clear(sim);
    place(sim, cell(8, 8));
    const events = run(sim, 100);
    expect(events).toContainEqual(expect.objectContaining({ type: 'gate', closed: true }));
    // Huir hacia el umbral: el sello no deja salir.
    place(sim, cell(9, 12));
    run(sim, 2000, { move: { x: 0, y: 1 } });
    expect(sim.player.pos.y).toBeLessThan(13 * CELL_SIZE);

    sim.warden.health.damage(sim.warden.health.current);
    expect(run(sim, 100)).toContainEqual(expect.objectContaining({ type: 'gate', closed: false }));
    run(sim, 2000, { move: { x: 0, y: 1 } });
    expect(sim.player.pos.y).toBeGreaterThan(13.5 * CELL_SIZE);
  });
});
