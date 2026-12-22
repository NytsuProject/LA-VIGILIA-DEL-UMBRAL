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

/** Ms desde el inicio de la recuperación a partir de los que cada acción puede cortar el ataque. */
export interface CancelWindows {
  dodge: number;
  guard: number;
  move: number;
}

export interface PlayerAttackData {
  kind: AttackKind;
  damage: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  reach: number;
  arcDeg: number;
  temple: number;
  /** Paso hacia delante durante el golpe (px). */
  lungeDistance: number;
  /** Retroceso del enemigo no comprometido (px). */
  knockback: number;
  chain: AttackChain | null;
  cancel: CancelWindows;
}

export interface PlayerData {
  maxHp: number;
  moveSpeed: number;
  /** 'ground': velocidad uniforme sobre el plano del suelo; 'screen': uniforme en píxeles de pantalla. */
  speedSpace: 'ground' | 'screen';
  radius: number;
  hurtRadius: number;
  /** Aceleración y frenada al caminar (px/s²). */
  movement: { accel: number; decel: number };
  sprint: {
    speedMultiplier: number;
    accel: number;
    decel: number;
    minStaminaToStart: number;
    /** Tras agotar el Aliento hay que soltar Shift antes de volver a correr. */
    requireRepressAfterExhaust: boolean;
  };
  inputBufferMs: number;
  stamina: {
    max: number;
    regenPerSec: number;
    regenDelayMs: number;
    costs: { sprintPerSec: number; dodge: number; light: number; heavy: number; parry: number };
  };
  attacks: Record<PlayerAttackId, PlayerAttackData>;
  dodge: {
    durationMs: number;
    distance: number;
    /** 0 = velocidad constante; 1 = ease-out completo (termina parado). */
    easeOut: number;
    iframesStartMs: number;
    iframesEndMs: number;
    recoveryMs: number;
    recoveryMoveMultiplier: number;
    neutralDirection: 'back' | 'forward';
  };
  guard: { damageReduction: number; arcDeg: number; blockstunMs: number; moveSpeedMultiplier: number; knockbackScale: number };
  parry: { windowMs: number; rearmMs: number; knockback: number };
  guardBreak: { staggerMs: number; knockbackScale: number };
  feel: {
    hitstopMs: { light: number; heavy: number; parry: number; block: number };
    knockbackMs: number;
    /** El paso del golpe empieza estos ms antes de la ventana activa. */
    lungeLeadMs: number;
  };
  /** Cursor más cerca del pecho que este radio (px en pantalla): no cambia la dirección. */
  aim: { deadZonePx: number };
  echo: { max: number; perParry: number; perPerfectPunish: number; punishWindowMs: number };
  tanido: { cost: number; radius: number; startupMs: number; recoveryMs: number; interruptMs: number };
  vial: { charges: number; heal: number; drinkMs: number };
  interact: { durationMs: number; range: number };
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
  /** Retroceso del jugador al recibirlo (px). */
  knockback: number;
}

/** Solo los jefes tienen barra permanente en el HUD. */
export const ENEMY_RANKS = ['normal', 'elite', 'boss'] as const;
export type EnemyRank = (typeof ENEMY_RANKS)[number];

export interface EnemyData {
  id: 'chalk_warden';
  name: string;
  rank: EnemyRank;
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
