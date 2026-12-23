/** Utilidades para probar la simulación en Node, en milisegundos de juego. */
import { readFileSync } from 'node:fs';
import { SIM_STEP_MS } from '../../src/app/constants';
import { add, normalize, scale, sub, type Vec2 } from '../../src/core/math';
import { CHALK_WARDEN_DATA, PLAYER_DATA } from '../../src/data';
import type { EnemyAttackId, EnemyData, PlayerData } from '../../src/data/types';
import type { ButtonAction, InputFrame } from '../../src/input/InputMap';
import { ArenaSim } from '../../src/sim/ArenaSim';
import type { SimEvent } from '../../src/sim/events';
import { parseTiledMap, type ArenaModel } from '../../src/world/TilemapLoader';

export const MAP_URL = new URL('../../public/assets/maps/claustro.tmj', import.meta.url);

export const loadArena = (): ArenaModel => parseTiledMap(JSON.parse(readFileSync(MAP_URL, 'utf8')));

/** Arena amplia y sin obstáculos, para aislar reglas de combate. */
export function openArena(): ArenaModel {
  return {
    ...loadArena(),
    obstacles: [],
    bounds: { minX: -2000, minY: -2000, maxX: 2000, maxY: 2000 },
    playerSpawn: { x: 0, y: 0 },
    enemySpawn: { x: 90, y: 0 },
    brazier: { x: -60, y: 0 },
    rooms: [],
    enemies: [],
    bossRoom: null,
    gate: null,
    bossEntry: null,
    relics: [],
    plaques: [],
    remains: [],
    shortcuts: [],
  };
}

/** Custodio que nunca decide atacar por sí mismo (para probar solo al jugador). */
export const passiveEnemy = (): EnemyData => ({
  ...structuredClone(CHALK_WARDEN_DATA),
  detectionRadius: 0,
  moveSpeed: 0.0001,
  patterns: [],
});

export interface SimOptions {
  arena?: ArenaModel;
  player?: PlayerData;
  enemy?: EnemyData;
  seed?: number;
}

export class Harness {
  readonly sim: ArenaSim;
  readonly events: SimEvent[] = [];
  private held: { move: Vec2; guard: boolean; sprint: boolean } = { move: { x: 0, y: 0 }, guard: false, sprint: false };
  /** Punto de mundo apuntado en cada paso; null = sin cursor (se mira al moverse). */
  private cursor: () => Vec2 | null = () => null;

  constructor(options: SimOptions = {}) {
    this.sim = new ArenaSim(options.arena ?? openArena(), {
      playerData: options.player ?? structuredClone(PLAYER_DATA),
      enemyData: options.enemy ?? passiveEnemy(),
      seed: options.seed ?? 1,
    });
    // El jugador mira al enemigo (este = +x) en la arena abierta.
    this.sim.player.facing = normalize(sub(this.sim.warden.pos, this.sim.player.pos));
  }

  get player() {
    return this.sim.player;
  }

  get warden() {
    return this.sim.warden;
  }

  holdMove(x: number, y: number): this {
    this.held.move = { x, y };
    return this;
  }

  holdGuard(guard: boolean): this {
    this.held.guard = guard;
    return this;
  }

  holdSprint(sprint: boolean): this {
    this.held.sprint = sprint;
    return this;
  }

  /** Cursor en una dirección de MUNDO respecto al Vigía (lo acompaña, como con la cámara). */
  aimToward(x: number, y: number): this {
    const offset = scale(normalize({ x, y }), 100);
    this.cursor = () => add(this.player.pos, offset);
    return this;
  }

  /** Cursor en un punto fijo del mundo, o fuera del juego (null). */
  aimAt(point: Vec2 | null): this {
    this.cursor = () => point;
    return this;
  }

  private step(pressed: readonly ButtonAction[]): void {
    const input: InputFrame = {
      move: this.held.move,
      guardHeld: this.held.guard,
      sprintHeld: this.held.sprint,
      pressed,
      aimWorld: this.cursor(),
    };
    this.events.push(...this.sim.step(input, SIM_STEP_MS));
  }

  /** Avanza `ms` de simulación (múltiplos de 5). */
  run(ms: number): this {
    for (let i = 0; i < Math.round(ms / SIM_STEP_MS); i += 1) this.step([]);
    return this;
  }

  /** Un paso (5 ms) con pulsaciones nuevas. */
  press(...actions: ButtonAction[]): this {
    this.step(actions);
    return this;
  }

  /** Avanza hasta que se cumpla la condición (o falla). Devuelve los ms transcurridos. */
  until(condition: () => boolean, limitMs = 5000): number {
    let elapsed = 0;
    while (!condition()) {
      if (elapsed >= limitMs) throw new Error('until(): tiempo agotado');
      this.step([]);
      elapsed += SIM_STEP_MS;
    }
    return elapsed;
  }

  /** Avanza hasta que el estado actual del jugador lleve `ms` (ignora el hitstop). */
  untilStateTime(ms: number): this {
    this.until(() => this.player.stateTime >= ms);
    return this;
  }

  count<T extends SimEvent['type']>(type: T, filter: (e: Extract<SimEvent, { type: T }>) => boolean = () => true): number {
    return this.events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type).filter(filter).length;
  }

  /** Obliga al Custodio a iniciar un ataque (la IA lo completa con sus tiempos). */
  forceAttack(id: EnemyAttackId): this {
    this.warden.facing = normalize(sub(this.player.pos, this.warden.pos));
    this.warden.beginTelegraph(id);
    return this;
  }
}
