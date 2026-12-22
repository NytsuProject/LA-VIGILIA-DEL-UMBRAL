/**
 * Un swing es una instancia concreta de ataque. Registra a quién ha alcanzado para que
 * cada objetivo reciba como máximo un impacto por swing (GDD §7).
 */
export type ActorId = 'player' | 'warden';

export class Swing {
  private static nextId = 1;
  readonly id: number;
  private readonly resolved = new Set<ActorId>();

  constructor() {
    this.id = Swing.nextId;
    Swing.nextId += 1;
  }

  hasResolved(target: ActorId): boolean {
    return this.resolved.has(target);
  }

  /** Marca el objetivo como resuelto. Devuelve false si ya lo estaba. */
  markResolved(target: ActorId): boolean {
    if (this.resolved.has(target)) return false;
    this.resolved.add(target);
    return true;
  }
}
