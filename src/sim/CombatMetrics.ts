/**
 * Métricas del encuentro para comparar iteraciones de balance y sensación. Solo observa
 * eventos y estado; no influye en las reglas.
 */
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { Player, PlayerState } from '../entities/Player';
import type { SimEvent } from './events';

export interface CombatMetrics {
  /** Desde que el Custodio despierta hasta que cae alguien. */
  fightMs: number;
  sprintMs: number;
  attacks: number;
  rolls: number;
  /** Veces que se levantó la guardia (incluye intentos de parry). */
  guards: number;
  staminaSpent: number;
  hitsLanded: number;
  damageDealt: number;
  enemySwings: number;
  /** Golpes enemigos que no tocaron al jugador gracias a los i-frames. */
  evadedByIframes: number;
  /** Golpes enemigos que fallaron por posición. */
  evadedByPosition: number;
  parries: number;
  blocks: number;
  damageTaken: number;
}

const GUARD_STATES: readonly PlayerState[] = ['Guard', 'ParryWindow'];

export class MetricsRecorder {
  private readonly totals: Omit<CombatMetrics, 'staminaSpent'> = {
    fightMs: 0, sprintMs: 0, attacks: 0, rolls: 0, guards: 0, hitsLanded: 0, damageDealt: 0,
    enemySwings: 0, evadedByIframes: 0, evadedByPosition: 0, parries: 0, blocks: 0, damageTaken: 0,
  };
  private swing: { contact: boolean; iframes: boolean } | null = null;
  private previousState: PlayerState = 'Idle';

  /** `staminaBefore`: Aliento ya gastado antes de este encuentro. */
  constructor(private readonly staminaBefore = 0) {}

  record(events: readonly SimEvent[], player: Player, warden: ChalkWarden, dtMs: number): void {
    const t = this.totals;
    const fighting = warden.state !== 'Dormant' && !warden.isDead && !player.isDead;
    if (fighting) t.fightMs += dtMs;
    if (player.state === 'Sprint') t.sprintMs += dtMs;
    if (GUARD_STATES.includes(player.state) && !GUARD_STATES.includes(this.previousState)) t.guards += 1;
    this.previousState = player.state;

    for (const event of events) {
      // Las métricas son del jefe: lo que hagan los guardias no cuenta.
      if ('boss' in event && event.boss === false) continue;
      switch (event.type) {
        case 'playerAttack':
          t.attacks += 1;
          break;
        case 'dodge':
          t.rolls += 1;
          break;
        case 'enemyAttack':
          this.closeSwing();
          t.enemySwings += 1;
          this.swing = { contact: false, iframes: false };
          break;
        case 'perfectDodge':
          if (this.swing) this.swing.iframes = true;
          break;
        case 'parry':
          t.parries += 1;
          if (this.swing) this.swing.contact = true;
          break;
        case 'block':
          t.blocks += 1;
          if (this.swing) this.swing.contact = true;
          break;
        case 'damage':
          if (event.target === 'warden') {
            t.hitsLanded += 1;
            t.damageDealt += event.amount;
          } else {
            t.damageTaken += event.amount;
            if (this.swing) this.swing.contact = true;
          }
          break;
        default:
          break;
      }
    }
    if (warden.state !== 'Attack') this.closeSwing();
  }

  snapshot(player: Player): CombatMetrics {
    return { ...this.totals, staminaSpent: player.stamina.totalSpent - this.staminaBefore };
  }

  private closeSwing(): void {
    if (this.swing && !this.swing.contact) {
      if (this.swing.iframes) this.totals.evadedByIframes += 1;
      else this.totals.evadedByPosition += 1;
    }
    this.swing = null;
  }
}
