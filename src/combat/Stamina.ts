/**
 * Aliento. Siempre en [0, max]. La regeneración se pausa `delayMs` desde el último consumo
 * (GDD §7: 18/s tras 0,70 s).
 */
export class Stamina {
  private value: number;
  private sinceSpendMs = Number.POSITIVE_INFINITY;

  constructor(
    readonly max: number,
    private readonly regenPerSec: number,
    private readonly delayMs: number,
  ) {
    this.value = max;
  }

  get current(): number {
    return this.value;
  }

  get isRegenerating(): boolean {
    return this.value < this.max && this.sinceSpendMs > this.delayMs;
  }

  canSpend(cost: number): boolean {
    return this.value >= cost;
  }

  /** Consume solo si hay Aliento suficiente. */
  trySpend(cost: number): boolean {
    if (!this.canSpend(cost)) return false;
    this.drain(cost);
    return true;
  }

  /** Consume lo que se pueda (bloqueos que rompen la guardia). */
  drain(amount: number): void {
    this.value = Math.max(0, this.value - Math.max(0, amount));
    this.sinceSpendMs = 0;
  }

  update(dtMs: number): void {
    this.sinceSpendMs += dtMs;
    if (this.sinceSpendMs <= this.delayMs) return;
    this.value = Math.min(this.max, this.value + (this.regenPerSec * dtMs) / 1000);
  }

  reset(): void {
    this.value = this.max;
    this.sinceSpendMs = Number.POSITIVE_INFINITY;
  }
}
