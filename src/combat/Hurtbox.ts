import type { Vec2 } from '../core/math';

/** Hurtbox anclada al collider (pies) del personaje, independiente del sprite. */
export interface Hurtbox {
  center: Vec2;
  radius: number;
}
