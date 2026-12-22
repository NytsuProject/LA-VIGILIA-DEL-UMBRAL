/**
 * Buffer de una sola acción (GDD §7: 100 ms, nunca se apilan varias).
 * Usa el reloj de la simulación, por lo que no depende de los FPS.
 */
import type { ButtonAction } from './InputMap';

export class InputBuffer {
  private action: ButtonAction | null = null;
  private pressedAt = 0;

  constructor(private readonly windowMs: number) {}

  /** La última pulsación sustituye a la anterior. */
  push(action: ButtonAction, now: number): void {
    this.action = action;
    this.pressedAt = now;
  }

  /** Acción vigente, o null si caducó. */
  peek(now: number): ButtonAction | null {
    if (this.action !== null && now - this.pressedAt > this.windowMs) this.action = null;
    return this.action;
  }

  clear(): void {
    this.action = null;
  }
}
