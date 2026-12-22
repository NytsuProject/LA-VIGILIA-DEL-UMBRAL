/**
 * Buffer de una sola acción: la última pulsación sustituye a la anterior y caduca a los
 * `windowMs`, así que nada se guarda indefinidamente. Usa el reloj de la simulación (congelado
 * durante el hitstop), por lo que no depende de los FPS.
 */
import { ZERO, type Vec2 } from '../core/math';
import type { ButtonAction } from './InputMap';

export interface BufferedAction {
  action: ButtonAction;
  /** Dirección de pantalla mantenida al pulsar (por si se suelta antes de ejecutarse). */
  move: Vec2;
}

export class InputBuffer {
  private entry: BufferedAction | null = null;
  private pressedAt = 0;

  constructor(private readonly windowMs: number) {}

  push(action: ButtonAction, now: number, move: Vec2 = ZERO): void {
    this.entry = { action, move };
    this.pressedAt = now;
  }

  /** Entrada guardada sin comprobar caducidad. */
  get current(): BufferedAction | null {
    return this.entry;
  }

  /** Acción vigente, o null si caducó. */
  peek(now: number): BufferedAction | null {
    if (this.entry !== null && now - this.pressedAt > this.windowMs) this.entry = null;
    return this.entry;
  }

  clear(): void {
    this.entry = null;
  }
}
