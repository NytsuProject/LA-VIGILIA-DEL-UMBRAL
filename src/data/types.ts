/** Tipos de los datos de balance. Los valores viven en JSON; la lógica no los hardcodea. */

export type AttackKind = 'light' | 'heavy';
export type PlayerAttackId = 'light1' | 'light2' | 'light3' | 'heavy';
export type EnemyAttackId = 'slash' | 'thrust';

export interface AttackChain {
  /** Ms desde el inicio de la recuperación a partir de los que se puede encadenar. */
  fromRecoveryMs: number;
  light: PlayerAttackId | null;
  heavy: PlayerAttackId | null;
}

export interface PlayerAttackData {
  kind: AttackKind;
  staminaCost: number;
  damage: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  reach: number;
  arcDeg: number;
  temple: number;
  hitstopMs: number;
  lungeDistance: number;
  chain: AttackChain | null;
}

export interface PlayerData {
  maxHp: number;
  moveSpeed: number;
  /** 'ground': velocidad uniforme sobre el plano del suelo; 'screen': uniforme en píxeles de pantalla. */
  speedSpace: 'ground' | 'screen';
  radius: number;
  hurtRadius: number;
  inputBufferMs: number;
  stamina: { max: number; regenPerSec: number; regenDelayMs: number };
  attacks: Record<PlayerAttackId, PlayerAttackData>;
  dodge: {
    staminaCost: number;
    durationMs: number;
    distance: number;
    iframesMs: number;
    recoveryMs: number;
    neutralDirection: 'back' | 'forward';
  };
  guard: { damageReduction: number; arcDeg: number; blockstunMs: number; moveSpeedMultiplier: number };
  parry: { windowMs: number; staminaCost: number; rearmMs: number; hitstopMs: number };
  guardBreak: { staggerMs: number };
  echo: { max: number; perParry: number; perPerfectPunish: number; punishWindowMs: number };
  tanido: { cost: number; radius: number; startupMs: number; recoveryMs: number; interruptMs: number };
  vial: { charges: number; heal: number; drinkMs: number };
  interact: { durationMs: number; range: number };
  lockOn: { acquireRange: number; breakRange: number };
  feedback: { blockHitstopMs: number };
}

export interface EnemyAttackData {
  telegraphMs: number;
  activeMs: number;
  recoveryMs: number;
  reach: number;
  arcDeg: number;
  damage: number;
  guardCost: number;
  hitstunMs: number;
  cooldownMs: number;
  /** Distancia máxima (centro a centro) a la que la IA inicia este ataque. */
  engageRange: number;
  hitstopMs: number;
}

export interface EnemyData {
  id: 'chalk_warden';
  name: string;
  maxHp: number;
  moveSpeed: number;
  turnRateDegPerSec: number;
  radius: number;
  hurtRadius: number;
  detectionRadius: number;
  alertMs: number;
  repositionMs: number;
  preferredRange: number;
  minRange: number;
  alignToleranceDeg: number;
  poise: {
    max: number;
    staggerMs: number;
    resetTo: number;
    decayDelayMs: number;
    decayPerSec: number;
    parryGain: number;
  };
  hitstunMs: number;
  flinchImmunityMs: number;
  parriedRecoveryMs: number;
  pressureAfterBlocks: number;
  attacks: Record<EnemyAttackId, EnemyAttackData>;
}
