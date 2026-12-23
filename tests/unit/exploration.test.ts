/**
 * La exploración sobre el mapa real: guardias, brasero, cofre y el portón del jefe.
 */
import { describe, expect, it } from 'vitest';
import { SIM_STEP_MS } from '../../src/app/constants';
import { normalize, type Vec2 } from '../../src/core/math';
import { CHALK_WARDEN_DATA, GUARD_DATA, PLAYER_DATA } from '../../src/data';
import type { ButtonAction, InputFrame } from '../../src/input/InputMap';
import { ArenaSim, type Progress } from '../../src/sim/ArenaSim';
import type { SimEvent } from '../../src/sim/events';
import { resolveCircle } from '../../src/world/CollisionLayer';
import { CELL_SIZE, worldToScreen } from '../../src/world/IsometricCoordinates';
import { NavGrid } from '../../src/world/NavGrid';
import { contains } from '../../src/world/rooms';
import { loadArena } from '../support/simHarness';

const arena = loadArena();
const create = (progress?: Progress): ArenaSim =>
  new ArenaSim(arena, { playerData: structuredClone(PLAYER_DATA), enemyData: CHALK_WARDEN_DATA, guardData: GUARD_DATA, seed: 1, progress });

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

const guards = (sim: ArenaSim) => sim.enemies.filter((enemy) => !enemy.isBoss);
/** Quita de en medio a los guardias (para probar objetos sin que acechen). */
const clearGuards = (sim: ArenaSim): void => {
  for (const guard of guards(sim)) guard.health.damage(guard.health.current);
};

describe('exploración', () => {
  it('empieza en la portería y nadie despierta hasta acercarse', () => {
    const sim = create();
    expect(sim.player.pos).toEqual(arena.playerSpawn);
    expect(guards(sim)).toHaveLength(3);
    const events = run(sim, 3000);
    expect(events.filter((event) => event.type === 'enemyAlert')).toEqual([]);
    expect(sim.enemies.every((enemy) => enemy.state === 'Dormant')).toBe(true);
  });

  it('un guardia te ve, te persigue y ataca', () => {
    const sim = create();
    const guard = guards(sim).find((g) => cells(g.home, cell(31.8, 18.2)) < 0.1)!;
    place(sim, cell(29, 19));
    run(sim, 100);
    expect(guard.isHunting).toBe(true);
    place(sim, cell(28, 21.5));
    const events = run(sim, 8000);
    expect(events.some((event) => event.type === 'enemyTelegraph' && event.enemy === guard.uid && event.boss === false)).toBe(true);
    expect(cells(guard.pos, sim.player.pos)).toBeLessThan(2.5);
    expect(sim.gateClosed).toBe(false);
  });

  it('las rutas doblan esquinas y cruzan puertas sin atravesar muros', () => {
    const radius = GUARD_DATA.radius;
    const nav = new NavGrid(arena.bounds, () => arena.obstacles, radius, CELL_SIZE / 2);
    const goal = cell(19, 27);
    let pos = cell(31.8, 18.2);
    expect(nav.next(pos, goal)).not.toBeNull();
    // De la biblioteca al paso sur, a pasos cortos hacia cada punto de la ruta.
    for (let i = 0; i < 400 && cells(pos, goal) > 1; i += 1) {
      const point = nav.next(pos, goal) ?? goal;
      const step = Math.min(8, Math.hypot(point.x - pos.x, point.y - pos.y));
      const heading = normalize({ x: point.x - pos.x, y: point.y - pos.y });
      pos = resolveCircle({ x: pos.x + heading.x * step, y: pos.y + heading.y * step }, radius, arena.obstacles, arena.bounds);
      expect(arena.rooms.some((room) => contains(room, pos.x / CELL_SIZE, pos.y / CELL_SIZE))).toBe(true);
    }
    expect(cells(pos, goal)).toBeLessThanOrEqual(1);
  });

  it('si lo pierdes, vuelve a su puesto y se recupera', () => {
    const sim = create();
    const guard = guards(sim)[0]!;
    place(sim, cell(19.5, 18.5));
    run(sim, 100);
    expect(guard.isHunting).toBe(true);
    guard.health.damage(60);
    place(sim, arena.playerSpawn);
    run(sim, 12_000);
    expect(guard.state).toBe('Dormant');
    expect(cells(guard.pos, guard.home)).toBeLessThan(0.1);
    expect(guard.health.current).toBe(guard.health.max);
  });

  it('se puede abatir a un guardia sin terminar la vigilia', () => {
    const sim = create();
    const guard = guards(sim)[0]!;
    guard.health.damage(guard.health.current - 1);
    place(sim, { x: guard.pos.x + 50, y: guard.pos.y });
    const events = run(sim, 600, { pressed: ['light'], aim: guard.pos });
    expect(events).toContainEqual(expect.objectContaining({ type: 'death', enemy: guard.uid, boss: false }));
    expect(guard.state).toBe('Dead');
    expect(sim.status).toBe('fighting');
  });

  it('acechado no se descansa; el brasero restaura, repone a los guardias y es donde vuelves', () => {
    const sim = create();
    const brazier = arena.brazier!;
    place(sim, cell(19.5, 18.5));
    run(sim, 100);
    place(sim, { x: brazier.x, y: brazier.y + 60 });
    expect(sim.isHunted).toBe(true);
    expect(sim.canInteract).toBe(false);

    clearGuards(sim);
    sim.player.health.damage(40);
    const events = run(sim, PLAYER_DATA.interact.durationMs + 100, { pressed: ['interact'] });
    expect(events.some((event) => event.type === 'rest')).toBe(true);
    expect(sim.player.health.current).toBe(sim.player.health.max);
    expect(guards(sim).filter((g) => !g.isDead)).toHaveLength(3);
    expect(sim.progress.rested).toBe(true);
    expect(cells(create(sim.progress).player.pos, brazier)).toBeLessThan(1.5);
  });

  it('el cofre da una carga de Vial que se conserva al reintentar', () => {
    const sim = create();
    clearGuards(sim);
    const vials = sim.player.maxVials;
    place(sim, { x: arena.chest!.x, y: arena.chest!.y + 50 });
    const events = run(sim, PLAYER_DATA.interact.durationMs + 100, { pressed: ['interact'] });
    expect(events.some((event) => event.type === 'chest')).toBe(true);
    expect(sim.player.maxVials).toBe(vials + 1);
    expect(sim.nearChest).toBe(false);
    const again = create(sim.progress);
    expect(again.player.maxVials).toBe(vials + 1);
    expect(again.player.vialCharges).toBe(vials + 1);
  });

  it('el portón se cierra cuando despierta el jefe y se abre cuando cae', () => {
    const sim = create();
    clearGuards(sim);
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
