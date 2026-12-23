/** Tipos de los datos de balance. Los valores viven en JSON; la lógica no los hardcodea. */

export type AttackKind = 'light' | 'heavy';
export type PlayerAttackId = 'light1' | 'light2' | 'light3' | 'heavy';
export type EnemyAttackId =
  | 'slash'
  | 'backslash'
  | 'thrust'
  | 'lunge'
  | 'cleave'
  | 'overhead'
  | 'sweep'
  | 'burst'
  | 'eruption'
  | 'spin';
/** Familia de animación (enm_chalkwarden_telegraph_<pose> / attack_<pose>). */
export type EnemyPose = 'slash' | 'backslash' | 'thrust' | 'cleave' | 'overhead' | 'sweep' | 'burst' | 'eruption';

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
  /** `eliteTemple`: a un élite no lo interrumpe, le suma este Temple. */
  tanido: { cost: number; radius: number; startupMs: number; recoveryMs: number; interruptMs: number; eliteTemple: number };
  vial: { charges: number; heal: number; drinkMs: number };
  interact: { durationMs: number; range: number };
  /** Lo que suman las reliquias del nivel al máximo de Vida y de Aliento. */
  relics: { healthBonus: number; staminaBonus: number };
}

/** Área de daño de un ataque enemigo, en el plano del suelo. */
export type EnemyShape =
  /** Abanico hacia delante desde el Custodio. */
  | { kind: 'sector'; reach: number; arcDeg: number }
  /** Franja recta hacia delante (incluye el paso ofensivo, si lo hay). */
  | { kind: 'line'; length: number; width: number }
  /** Círculo con el centro `offset` px por delante (0 = alrededor del Custodio). */
  | { kind: 'circle'; radius: number; offset: number }
  /** Círculo en el suelo donde está el jugador al empezar el aviso. */
  | { kind: 'target'; radius: number; maxDistance: number };

export interface EnemyAttackData {
  name: string;
  pose: EnemyPose;
  shape: EnemyShape;
  /** Aviso previo: desde que se ve el área hasta el primer instante activo. */
  telegraphMs: number;
  activeMs: number;
  /** Recuperación si el ataque cierra el patrón: la ventana de castigo. */
  recoveryMs: number;
  damage: number;
  guardCost: number;
  hitstunMs: number;
  hitstopMs: number;
  /** Retroceso del jugador al recibirlo (px). */
  knockback: number;
  /** Paso ofensivo en la dirección ya fijada, que termina al empezar la ventana activa. */
  step: { distance: number; durationMs: number } | null;
  /** Condiciones para abrir un patrón con este ataque (distancia centro a centro y ángulo). */
  engage: { minRange: number; maxRange: number; angleDeg: number };
}

export interface PatternStep {
  move: EnemyAttackId;
  /** Pausa tras la ventana activa del golpe anterior (ms). Entre golpes puede girar. */
  gapMs?: number;
  /** Sustituye el aviso del ataque (variante rápida o retardada). */
  windupMs?: number;
  /**
   * Anticipación: apunta a donde estará el jugador dentro de estos ms si mantiene el paso
   * (limitada por `anticipation`). Gira antes del aviso; el área dibujada ya no cambia.
   */
  leadMs?: number;
  /** Amago: el aviso se corta en este instante, sin golpe, y sigue el paso siguiente. */
  feintAtMs?: number;
  /** Desplazamiento durante la pausa (px): positivo avanza, negativo retrocede. */
  gapStep?: number;
  /** Condición para dar este golpe; si no se cumple, el patrón acaba en recuperación. */
  requires?: { maxRange: number; maxAngleDeg: number };
}

export const PHASE_IDS = ['dominio', 'despertar'] as const;
export type PhaseId = (typeof PHASE_IDS)[number];

/** Hábitos observables del jugador (0..1). Ver ai/PlayerMemory. */
export const HABIT_IDS = ['guarding', 'close', 'far', 'front', 'flank', 'greedy', 'sameSideRoll', 'orbiting', 'retreating'] as const;
export type HabitId = (typeof HABIT_IDS)[number];

export interface EnemyPattern {
  id: string;
  name: string;
  steps: PatternStep[];
  /** Peso de elección por fase; si falta la fase, el patrón no existe en ella. */
  weights: Partial<Record<PhaseId, number>>;
  cooldownMs: number;
  /** Gana peso cuando el jugador encadena bloqueos (`pressureAfterBlocks`). */
  antiGuard?: boolean;
  /** Respuesta al jugador que se queda en su flanco cuando termina de recuperarse. */
  flankCounter?: boolean;
  /** Cuánto sube su peso cada hábito observado: peso × (1 + Σ factor × hábito × fase). */
  adapt?: Partial<Record<HabitId, number>>;
}

export interface EnemyPhase {
  id: PhaseId;
  name: string;
  /** La fase empieza cuando la vida cae a esta fracción o menos (la primera, 1). */
  fromHpRatio: number;
  /** Pausa de recolocación tras cada patrón (ms, mínimo y máximo). */
  repositionMs: number[];
  /** Intensidad con la que los hábitos cambian los pesos. */
  adaptStrength: number;
  /** Transición al entrar en la fase: no ataca y es invulnerable (ms). */
  transitionMs: number;
}

/** Solo los jefes tienen barra permanente en el HUD. */
export const ENEMY_RANKS = ['normal', 'elite', 'boss'] as const;
export type EnemyRank = (typeof ENEMY_RANKS)[number];

export interface EnemyData {
  id: string;
  name: string;
  rank: EnemyRank;
  maxHp: number;
  moveSpeed: number;
  turnRateDegPerSec: number;
  radius: number;
  hurtRadius: number;
  detectionRadius: number;
  alertMs: number;
  preferredRange: number;
  minRange: number;
  movement: {
    strafeSpeedFactor: number;
    backstepSpeedFactor: number;
    /** Hasta esta distancia ataca en cuanto puede; más lejos, decide cada `decisionMs`. */
    commitRange: number;
    longRangeChance: number;
    decisionMs: number[];
    /** Si no consigue orientarse en este tiempo, cambia de patrón. */
    alignTimeoutMs: number;
    /** Máximo que alarga la pausa entre golpes para acabar de girarse antes del siguiente aviso. */
    linkAlignMs: number;
    /** Multiplica `moveSpeed` al perseguir a un jugador que se aleja. */
    pursuitSpeedFactor: number;
    /** Más allá de `rushRange`, acomete: multiplica por `rushSpeedFactor`. */
    rushRange: number;
    rushSpeedFactor: number;
    /** Sustituyen a `decisionMs` y `longRangeChance` mientras el jugador huye. */
    chaseDecisionMs: number[];
    chaseLongRangeChance: number;
    /** Probabilidad de usar un patrón `flankCounter` si al recuperarse tiene al jugador al flanco. */
    flankCounterChance: number;
  };
  /** Lectura de la trayectoria del jugador (solo posiciones pasadas). Ver ai/PlayerMemory. */
  anticipation: {
    /** Ventana de posiciones que se muestrea. */
    trackMs: number;
    /** Por debajo de esta velocidad media (px/s) no anticipa nada. */
    minSpeed: number;
    /** Cuerda/recorrido mínimo: moverse a tirones no se anticipa. */
    straightness: number;
    /** Topes de la anticipación: giro alrededor del Custodio y desplazamiento del punto apuntado. */
    maxLeadDeg: number;
    maxLeadPx: number;
    /** Precisión con la que debe encarar un golpe anticipado antes de anunciarlo. */
    aimToleranceDeg: number;
    /** Velocidad angular (°/s) a partir de la cual se considera que lo rodea. */
    orbitDegPerSec: number;
    /** Velocidad de alejamiento (px/s) a partir de la cual se considera que huye. */
    retreatSpeed: number;
  };
  memory: {
    /** Vida media de los hábitos de posición y guardia. */
    halfLifeMs: number;
    closeRange: number;
    farRange: number;
    guardRange: number;
    frontDeg: number;
    flankDeg: number;
    /** Recuperaciones y rodamientos recientes que se recuerdan. */
    recoveries: number;
    rolls: number;
  };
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
  /**
   * Solo guardias: se rinden y vuelven a su puesto si el jugador los aleja más de `radius` px de él
   * o si lo pierden de vista `giveUpMs`. El jefe no tiene correa.
   */
  leash?: { radius: number; giveUpMs: number };
  phases: EnemyPhase[];
  attacks: Record<EnemyAttackId, EnemyAttackData>;
  patterns: EnemyPattern[];
}
