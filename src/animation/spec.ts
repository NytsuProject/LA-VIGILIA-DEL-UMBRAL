/**
 * Animaciones y número de fotogramas según production/04_Manifiesto_Assets.csv.
 * Los placeholders generados respetan los mismos conteos y nombres que el arte final.
 */
import type { Direction8 } from '../world/Direction';

export const WATCHER_ANIMS = {
  idle: 4,
  walk: 6,
  sprint: 6,
  guard_walk: 4,
  light_attack: 6,
  heavy_attack: 8,
  dodge: 6,
  guard: 2,
  parry: 2,
  hit: 2,
  death: 6,
  heal: 6,
} as const;

export const WARDEN_ANIMS = {
  idle: 3,
  walk: 4,
  telegraph_slash: 3,
  attack_slash: 5,
  telegraph_thrust: 3,
  attack_thrust: 5,
  // Ataques del jefe (aún no están en el manifiesto de arte).
  telegraph_backslash: 3,
  attack_backslash: 5,
  telegraph_cleave: 3,
  attack_cleave: 5,
  telegraph_overhead: 3,
  attack_overhead: 5,
  telegraph_sweep: 3,
  attack_sweep: 5,
  telegraph_burst: 3,
  attack_burst: 5,
  telegraph_eruption: 3,
  attack_eruption: 5,
  awaken: 3,
  hit: 2,
  stagger: 3,
  death: 5,
} as const;

/**
 * Zancada de los placeholders: cada pie avanza y retrocede esta amplitud (px de fotograma).
 * El arte final puede tener otra; la cadencia se ajusta aquí.
 */
export const STRIDE_AMPLITUDE = { walk: 14, sprint: 20, guard_walk: 6 } as const;

export type WatcherAnim = keyof typeof WATCHER_ANIMS;
export type WardenAnim = keyof typeof WARDEN_ANIMS;

export interface Frame<A extends string> {
  anim: A;
  index: number;
}

export type ActorEntity = 'watcher' | 'chalkwarden';
const PREFIX: Record<ActorEntity, string> = { watcher: 'chr', chalkwarden: 'enm' };

/** Nombre según GDD §17: {tipo}_{entidad}_{animacion}_{direccion}_{frame}. */
export const frameName = (entity: ActorEntity, anim: string, direction: Direction8, index: number): string =>
  `${PREFIX[entity]}_${entity}_${anim}_${direction}_${String(index).padStart(3, '0')}`;
