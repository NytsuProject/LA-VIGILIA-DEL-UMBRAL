/** Estado compartido entre ArenaScene (simulación) y UIScene (HUD y menús). */
import Phaser from 'phaser';
import type { BotStyle } from '../qa/bots';
import type { ArenaSim, Progress } from '../sim/ArenaSim';

export type SessionCommand = 'resume' | 'retry' | 'quit';

export class CombatSession {
  sim: ArenaSim;
  paused = false;
  attempt = 0;
  readonly bus = new Phaser.Events.EventEmitter();

  constructor(
    private readonly createSim: (seed: number, progress?: Progress) => ArenaSim,
    readonly seed: number,
    readonly botStyle: BotStyle | null,
  ) {
    this.sim = createSim(seed);
  }

  /**
   * Cada reintento usa una semilla nueva: la IA no repite exactamente las mismas decisiones. Se
   * conserva el avance (brasero, reliquias, atajos y el élite vencido), salvo que ya se hubiera
   * vencido al jefe.
   */
  retry(): void {
    this.attempt += 1;
    const progress = this.sim.status === 'won' ? undefined : this.sim.progress;
    this.sim = this.createSim(this.seed + this.attempt, progress);
    this.paused = false;
    this.bus.emit('restarted');
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.bus.emit('paused', paused);
  }
}
