export class Health {
  private value: number;

  private limit: number;

  constructor(max: number) {
    this.limit = max;
    this.value = max;
  }

  get max(): number {
    return this.limit;
  }

  /** Más vida máxima (reliquia); lo que se gana llega lleno. */
  raise(amount: number): void {
    this.limit += amount;
    this.value += amount;
  }

  get current(): number {
    return this.value;
  }

  get isDead(): boolean {
    return this.value <= 0;
  }

  /** Aplica daño y devuelve el daño efectivamente restado. */
  damage(amount: number): number {
    const applied = Math.min(this.value, Math.max(0, amount));
    this.value -= applied;
    return applied;
  }

  /** Cura sin superar el máximo (no revive) y devuelve lo curado. */
  heal(amount: number): number {
    if (this.isDead) return 0;
    const applied = Math.min(this.max - this.value, Math.max(0, amount));
    this.value += applied;
    return applied;
  }

  reset(): void {
    this.value = this.limit;
  }
}
