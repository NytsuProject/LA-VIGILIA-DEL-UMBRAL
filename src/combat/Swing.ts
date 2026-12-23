/**
 * Un swing es una instancia concreta de ataque. Registra a quién ha alcanzado para que
 * cada objetivo reciba como máximo un impacto por swing (GDD §7).
 */
export type ActorId = 'player' | 'warden';
/** El jugador o una instancia concreta de enemigo. */
export type SwingTarget = 'player' | object;

export class Swing {
  private static nextId = 1;
  readonly id: number;
  private readonly resolved = new Set<SwingTarget>();

  constructor() {
    this.id = Swing.nextId;
    Swing.nextId += 1;
  }

  hasResolved(target: SwingTarget): boolean {
    return this.resolved.has(target);
  }

  /** Marca el objetivo como resuelto. Devuelve false si ya lo estaba. */
  markResolved(target: SwingTarget): boolean {
    if (this.resolved.has(target)) return false;
    this.resolved.add(target);
    return true;
  }
}
