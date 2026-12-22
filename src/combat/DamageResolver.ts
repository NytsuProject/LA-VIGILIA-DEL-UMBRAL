/**
 * Resolución pura de un golpe enemigo contra la defensa del jugador.
 * Orden: invulnerabilidad de esquiva > parry > guardia > impacto directo.
 */
export interface DefenseState {
  invulnerable: boolean;
  parryActive: boolean;
  guardActive: boolean;
  /** Ángulo (rad) entre la orientación del defensor y la dirección hacia el atacante. */
  angleToAttacker: number;
  stamina: number;
}

export interface IncomingAttack {
  damage: number;
  guardCost: number;
}

export interface DefenseRules {
  guardArcDeg: number;
  damageReduction: number;
  parryStaminaCost: number;
}

export type HitOutcome =
  | { kind: 'dodged' }
  | { kind: 'parried'; staminaCost: number }
  | { kind: 'blocked'; damage: number; staminaCost: number }
  | { kind: 'guardBroken'; damage: number; staminaCost: number }
  | { kind: 'hit'; damage: number };

export function resolveDefense(defense: DefenseState, attack: IncomingAttack, rules: DefenseRules): HitOutcome {
  if (defense.invulnerable) return { kind: 'dodged' };

  const facing = defense.angleToAttacker <= (rules.guardArcDeg * Math.PI) / 360 + 1e-9;
  const reduced = Math.round(attack.damage * (1 - rules.damageReduction));

  if (defense.parryActive && facing && defense.stamina >= rules.parryStaminaCost) {
    return { kind: 'parried', staminaCost: rules.parryStaminaCost };
  }
  if ((defense.guardActive || defense.parryActive) && facing) {
    if (defense.stamina >= attack.guardCost) {
      return { kind: 'blocked', damage: reduced, staminaCost: attack.guardCost };
    }
    return { kind: 'guardBroken', damage: reduced, staminaCost: defense.stamina };
  }
  return { kind: 'hit', damage: attack.damage };
}
