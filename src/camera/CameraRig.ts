/**
 * Encuadre fijo isométrico (sin rotación): sigue los pies del jugador y, con el Custodio cerca,
 * se inclina hacia él sin dejar nunca al jugador cerca del borde.
 */
import type { Vec2 } from '../core/math';

export interface CameraBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CameraFocus {
  player: Vec2;
  /** Posición en pantalla del enemigo vivo, si está a una distancia relevante. */
  threat: Vec2 | null;
}

/** Cuerpo del personaje sobre los pies: se enfoca el torso, no el suelo. */
const LOOK_UP = 40;
const SMOOTHING_MS = 120;
/** Fracción del camino hacia la amenaza que se desplaza el encuadre. */
const THREAT_WEIGHT = 0.3;

export class CameraRig {
  center: Vec2;

  constructor(
    private readonly view: { width: number; height: number },
    private readonly bounds: CameraBounds,
    start: Vec2,
  ) {
    this.center = this.clamp({ x: start.x, y: start.y - LOOK_UP });
  }

  target({ player, threat }: CameraFocus): Vec2 {
    const focus = { x: player.x, y: player.y - LOOK_UP };
    if (threat) {
      const offset = { x: (threat.x - player.x) * THREAT_WEIGHT, y: (threat.y - player.y) * THREAT_WEIGHT };
      // El jugador siempre queda dentro del 60 % central de la vista.
      const maxX = this.view.width * 0.3;
      const maxY = this.view.height * 0.22;
      focus.x += Math.max(-maxX, Math.min(maxX, offset.x));
      focus.y += Math.max(-maxY, Math.min(maxY, offset.y));
    }
    return this.clamp(focus);
  }

  update(dtMs: number, focus: CameraFocus): Vec2 {
    const goal = this.target(focus);
    const blend = 1 - Math.exp(-Math.max(0, dtMs) / SMOOTHING_MS);
    this.center = {
      x: this.center.x + (goal.x - this.center.x) * blend,
      y: this.center.y + (goal.y - this.center.y) * blend,
    };
    return this.center;
  }

  snap(focus: CameraFocus): void {
    this.center = this.target(focus);
  }

  private clamp(point: Vec2): Vec2 {
    const axis = (value: number, min: number, max: number, size: number): number =>
      max - min <= size ? (min + max) / 2 : Math.max(min + size / 2, Math.min(max - size / 2, value));
    return {
      x: axis(point.x, this.bounds.minX, this.bounds.maxX, this.view.width),
      y: axis(point.y, this.bounds.minY, this.bounds.maxY, this.view.height),
    };
  }
}
