/** Máquina de estados finitos genérica con tiempo en estado e historial (para debug). */
export interface StateChange<S extends string> {
  readonly from: S;
  readonly to: S;
}

export class StateMachine<S extends string> {
  private current: S;
  private elapsedMs = 0;
  readonly history: StateChange<S>[] = [];

  constructor(initial: S) {
    this.current = initial;
  }

  get state(): S {
    return this.current;
  }

  /** Ms transcurridos en el estado actual. */
  get time(): number {
    return this.elapsedMs;
  }

  tick(ms: number): void {
    this.elapsedMs += ms;
  }

  go(next: S): void {
    this.history.push({ from: this.current, to: next });
    if (this.history.length > 16) this.history.shift();
    this.current = next;
    this.elapsedMs = 0;
  }

  is(...states: readonly S[]): boolean {
    return states.includes(this.current);
  }

  reset(initial: S): void {
    this.current = initial;
    this.elapsedMs = 0;
    this.history.length = 0;
  }
}
