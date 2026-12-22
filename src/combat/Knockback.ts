/**
 * Retroceso de un impacto: desplazamiento corto y decreciente que se suma al movimiento y
 * pasa por las colisiones, así que nunca atraviesa muros.
 */
import { length, normalize, scale, ZERO, type Vec2 } from '../core/math';
import { easeOutQuad } from '../movement/Movement';

export class Knockback {
  private direction: Vec2 = ZERO;
  private distance = 0;
  private elapsedMs = 0;
  private durationMs = 1;

  get active(): boolean {
    return this.elapsedMs < this.durationMs && this.distance > 0;
  }

  apply(direction: Vec2, distance: number, durationMs: number): void {
    if (distance <= 0 || length(direction) < 1e-6) return;
    this.direction = normalize(direction);
    this.distance = distance;
    this.durationMs = Math.max(1, durationMs);
    this.elapsedMs = 0;
  }

  step(dtMs: number): Vec2 {
    if (!this.active) return ZERO;
    const from = easeOutQuad(this.elapsedMs / this.durationMs);
    this.elapsedMs += dtMs;
    const to = easeOutQuad(this.elapsedMs / this.durationMs);
    return scale(this.direction, this.distance * (to - from));
  }

  clear(): void {
    this.distance = 0;
  }
}
