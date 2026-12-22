export type AttackPhase = 'startup' | 'active' | 'recovery' | 'done';

export interface AttackTimings {
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
}

/** Fase de un ataque para `t` ms desde su inicio. Intervalos semiabiertos [a, b). */
export function attackPhase(t: number, timings: AttackTimings): AttackPhase {
  if (t < timings.startupMs) return 'startup';
  if (t < timings.startupMs + timings.activeMs) return 'active';
  if (t < timings.startupMs + timings.activeMs + timings.recoveryMs) return 'recovery';
  return 'done';
}
