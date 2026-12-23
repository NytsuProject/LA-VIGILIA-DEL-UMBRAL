/**
 * Aliento. Siempre en [0, max]. La regeneración se pausa `delayMs` desde el último consumo
 * (valores en player.json; la iteración P2 usa 25/s tras 0,80 s).
 */
export class Stamina {
  private value: number;
  private sinceSpendMs = Number.POSITIVE_INFINITY;
  /** Aliento gastado desde el inicio o el último reinicio (métricas). */
  private spent = 0;

  private limit: number;

  constructor(
    max: number,
    private readonly regenPerSec: number,
    private readonly delayMs: number,
  ) {
    this.limit = max;
    this.value = max;
  }

  get max(): number {
    return this.limit;
  }

  /** Más Aliento máximo (reliquia); lo que se gana llega lleno. */
  raise(amount: number): void {
    this.limit += amount;
    this.value += amount;
  }

  get current(): number {
    return this.value;
  }

  get totalSpent(): number {
    return this.spent;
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
    const before = this.value;
    this.value = Math.max(0, this.value - Math.max(0, amount));
    this.spent += before - this.value;
    this.sinceSpendMs = 0;
  }

  update(dtMs: number): void {
    this.sinceSpendMs += dtMs;
    if (this.sinceSpendMs <= this.delayMs) return;
    this.value = Math.min(this.max, this.value + (this.regenPerSec * dtMs) / 1000);
  }

  /** Rellena la barra (brasero); lo gastado sigue contando en las métricas. */
  reset(): void {
    this.value = this.max;
    this.sinceSpendMs = Number.POSITIVE_INFINITY;
  }
}
