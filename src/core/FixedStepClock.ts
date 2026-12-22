/**
 * Acumulador de paso fijo. La simulación avanza siempre en pasos de `stepMs`,
 * independientemente de la frecuencia de refresco (30/60/120/144/240 Hz).
 */
export class FixedStepClock {
  private accumulator = 0;

  constructor(
    readonly stepMs: number,
    /** Delta máximo por frame: evita saltos tras pestañas ocultas o tirones. */
    private readonly maxFrameMs = 100,
  ) {}

  advance(frameMs: number, step: () => void): number {
    const delta = Number.isFinite(frameMs) ? Math.min(Math.max(frameMs, 0), this.maxFrameMs) : 0;
    this.accumulator += delta;
    let steps = 0;
    while (this.accumulator >= this.stepMs - 1e-6) {
      this.accumulator -= this.stepMs;
      step();
      steps += 1;
    }
    return steps;
  }

  /** Fracción del siguiente paso ya transcurrida, para interpolar el render. */
  get alpha(): number {
    return Math.min(1, Math.max(0, this.accumulator / this.stepMs));
  }

  reset(): void {
    this.accumulator = 0;
  }
}
