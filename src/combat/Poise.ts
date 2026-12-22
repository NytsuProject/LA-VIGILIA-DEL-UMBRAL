/** Temple del enemigo (GDD §7): 0–100; al llenarse provoca stagger y reinicia a 30. */
export interface PoiseRules {
  max: number;
  resetTo: number;
  decayDelayMs: number;
  decayPerSec: number;
}

export class Poise {
  private value = 0;
  private sincePressureMs = 0;
  private broken = false;

  constructor(private readonly rules: PoiseRules) {}

  get current(): number {
    return this.value;
  }

  get max(): number {
    return this.rules.max;
  }

  get isBroken(): boolean {
    return this.broken;
  }

  /** Suma presión. Devuelve true solo en el instante en que se rompe. */
  add(amount: number): boolean {
    if (this.broken) return false;
    this.sincePressureMs = 0;
    this.value = Math.min(this.rules.max, this.value + Math.max(0, amount));
    if (this.value < this.rules.max) return false;
    this.broken = true;
    return true;
  }

  /** Fin del stagger. */
  recover(): void {
    if (!this.broken) return;
    this.broken = false;
    this.value = this.rules.resetTo;
    this.sincePressureMs = 0;
  }

  update(dtMs: number): void {
    if (this.broken) return;
    this.sincePressureMs += dtMs;
    if (this.sincePressureMs <= this.rules.decayDelayMs) return;
    this.value = Math.max(0, this.value - (this.rules.decayPerSec * dtMs) / 1000);
  }

  reset(): void {
    this.value = 0;
    this.sincePressureMs = 0;
    this.broken = false;
  }
}
