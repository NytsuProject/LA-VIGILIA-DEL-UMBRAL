import playerJson from './balance/player.json';
import chalkWardenJson from './enemies/chalkWarden.json';
import elderJson from './enemies/elder.json';
import guardJson from './enemies/guard.json';
import { ENEMY_RANKS, HABIT_IDS, PHASE_IDS, type EnemyData, type PlayerData } from './types';

// TypeScript tipa los textos de un JSON como `string`: Widen comprueba al compilar que no falten
// campos ni cambien de tipo. Los valores los revisa validateBalance().
type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends object
        ? { [K in keyof T]: Widen<T[K]> }
        : T;
const playerShape: Widen<PlayerData> = playerJson;
const chalkWardenShape: Widen<EnemyData> = chalkWardenJson;

export const PLAYER_DATA = playerShape as PlayerData;
export const CHALK_WARDEN_DATA = chalkWardenShape as EnemyData;

/** Un guardia usa los golpes del jefe, más flojos y anunciados con más margen. */
type GuardJson = Omit<EnemyData, 'attacks'> & { damageScale: number; windupExtraMs: number };

export function deriveGuard(base: EnemyData, guard: GuardJson): EnemyData {
  const { damageScale, windupExtraMs, ...own } = guard;
  const attacks = Object.fromEntries(
    Object.entries(base.attacks).map(([id, attack]) => [
      id,
      { ...attack, damage: Math.round(attack.damage * damageScale), telegraphMs: attack.telegraphMs + windupExtraMs },
    ]),
  ) as EnemyData['attacks'];
  return { ...own, attacks };
}

const guardShape: Widen<GuardJson> = guardJson;
export const GUARD_DATA = deriveGuard(CHALK_WARDEN_DATA, guardShape as GuardJson);

/** El Guardián Mayor (élite del campanario): la misma derivación con sus propios patrones. */
const elderShape: Widen<GuardJson> = elderJson;
export const ELDER_DATA = deriveGuard(CHALK_WARDEN_DATA, elderShape as GuardJson);

/** Validación de cordura en runtime/tests: atrapa errores al editar el balance a mano. */
export function validateBalance(player: PlayerData, enemy: EnemyData): string[] {
  const errors: string[] = [];
  const positive = (value: unknown, label: string): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      errors.push(`${label} debe ser un número > 0 (es ${String(value)})`);
    }
  };

  const nonNegative = (value: unknown, label: string): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      errors.push(`${label} debe ser un número >= 0 (es ${String(value)})`);
    }
  };

  positive(player.maxHp, 'player.maxHp');
  positive(player.moveSpeed, 'player.moveSpeed');
  positive(player.movement.accel, 'player.movement.accel');
  positive(player.movement.decel, 'player.movement.decel');
  positive(player.sprint.speedMultiplier, 'player.sprint.speedMultiplier');
  positive(player.sprint.accel, 'player.sprint.accel');
  positive(player.sprint.decel, 'player.sprint.decel');
  positive(player.stamina.max, 'player.stamina.max');
  positive(player.stamina.regenPerSec, 'player.stamina.regenPerSec');
  for (const [id, cost] of Object.entries(player.stamina.costs)) nonNegative(cost, `player.stamina.costs.${id}`);
  if (player.sprint.minStaminaToStart > player.stamina.max) errors.push('sprint.minStaminaToStart > stamina.max');
  if (player.speedSpace !== 'ground' && player.speedSpace !== 'screen') {
    errors.push(`player.speedSpace inválido: ${String(player.speedSpace)}`);
  }
  for (const [id, attack] of Object.entries(player.attacks)) {
    positive(attack.startupMs, `attacks.${id}.startupMs`);
    positive(attack.activeMs, `attacks.${id}.activeMs`);
    positive(attack.recoveryMs, `attacks.${id}.recoveryMs`);
    positive(attack.damage, `attacks.${id}.damage`);
    positive(attack.reach, `attacks.${id}.reach`);
    nonNegative(attack.lungeDistance, `attacks.${id}.lungeDistance`);
    nonNegative(attack.knockback, `attacks.${id}.knockback`);
    for (const [action, fromMs] of Object.entries(attack.cancel)) {
      if (fromMs < 0 || fromMs > attack.recoveryMs) errors.push(`attacks.${id}.cancel.${action} fuera de la recuperación`);
    }
    if (attack.chain) {
      if (attack.chain.fromRecoveryMs > attack.recoveryMs) {
        errors.push(`attacks.${id}.chain.fromRecoveryMs supera la recuperación`);
      }
      for (const next of [attack.chain.light, attack.chain.heavy]) {
        if (next !== null && !(next in player.attacks)) errors.push(`attacks.${id}.chain apunta a ${next}`);
      }
    }
  }
  const { dodge } = player;
  positive(dodge.durationMs, 'dodge.durationMs');
  positive(dodge.distance, 'dodge.distance');
  if (!(dodge.iframesStartMs >= 0 && dodge.iframesStartMs < dodge.iframesEndMs && dodge.iframesEndMs <= dodge.durationMs)) {
    errors.push('dodge: la ventana de i-frames debe cumplir 0 <= inicio < fin <= duración');
  }
  if (dodge.easeOut < 0 || dodge.easeOut > 1) errors.push('dodge.easeOut debe estar entre 0 y 1');
  for (const [id, ms] of Object.entries(player.feel.hitstopMs)) nonNegative(ms, `feel.hitstopMs.${id}`);

  positive(player.aim.deadZonePx, 'player.aim.deadZonePx');
  positive(player.tanido.eliteTemple, 'player.tanido.eliteTemple');
  positive(player.relics.healthBonus, 'player.relics.healthBonus');
  positive(player.relics.staminaBonus, 'player.relics.staminaBonus');

  errors.push(...validateEnemy(enemy));
  return errors;
}

/** Margen mínimo para reaccionar entre dos golpes de un patrón. */
const REACTION_MS = 300;
/** Margen tras un amago: quien esquivó de más debe recuperarse antes del golpe real. */
const AFTER_FEINT_MS = 600;
/** GDD §8: telegraph estándar mínimo 0,45 s. */
const MIN_TELEGRAPH_MS = 450;

export function validateEnemy(enemy: EnemyData): string[] {
  const errors: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) errors.push(message);
  };
  const positive = (value: unknown, label: string): void =>
    check(typeof value === 'number' && Number.isFinite(value) && value > 0, `${label} debe ser un número > 0 (es ${String(value)})`);
  const nonNegative = (value: unknown, label: string): void =>
    check(typeof value === 'number' && Number.isFinite(value) && value >= 0, `${label} debe ser un número >= 0 (es ${String(value)})`);
  const telegraph = (ms: number, label: string): void =>
    check(ms >= MIN_TELEGRAPH_MS, `${label} < ${MIN_TELEGRAPH_MS} ms (mínimo del GDD)`);
  const span = (values: number[], label: string): void =>
    check(values.length === 2 && values[0]! >= 0 && values[1]! >= values[0]!, `${label} debe ser [mínimo, máximo]`);

  check(ENEMY_RANKS.includes(enemy.rank), `enemy.rank inválido: ${String(enemy.rank)}`);
  if (enemy.leash) {
    positive(enemy.leash.radius, 'enemy.leash.radius');
    positive(enemy.leash.giveUpMs, 'enemy.leash.giveUpMs');
    check(enemy.leash.radius > enemy.detectionRadius, 'enemy.leash.radius debe superar detectionRadius');
  }
  positive(enemy.maxHp, 'enemy.maxHp');
  positive(enemy.moveSpeed, 'enemy.moveSpeed');
  positive(enemy.turnRateDegPerSec, 'enemy.turnRateDegPerSec');
  span(enemy.movement.decisionMs, 'enemy.movement.decisionMs');
  positive(enemy.movement.alignTimeoutMs, 'enemy.movement.alignTimeoutMs');
  nonNegative(enemy.movement.linkAlignMs, 'enemy.movement.linkAlignMs');
  positive(enemy.movement.pursuitSpeedFactor, 'enemy.movement.pursuitSpeedFactor');
  positive(enemy.movement.rushRange, 'enemy.movement.rushRange');
  positive(enemy.movement.rushSpeedFactor, 'enemy.movement.rushSpeedFactor');
  span(enemy.movement.chaseDecisionMs, 'enemy.movement.chaseDecisionMs');
  nonNegative(enemy.movement.chaseLongRangeChance, 'enemy.movement.chaseLongRangeChance');
  nonNegative(enemy.movement.flankCounterChance, 'enemy.movement.flankCounterChance');
  positive(enemy.memory.halfLifeMs, 'enemy.memory.halfLifeMs');
  for (const [key, value] of Object.entries(enemy.anticipation)) positive(value, `enemy.anticipation.${key}`);
  check(enemy.anticipation.maxLeadDeg <= 90, 'enemy.anticipation.maxLeadDeg debe ser <= 90 (la anticipación es limitada)');
  check(enemy.anticipation.straightness <= 1, 'enemy.anticipation.straightness debe ser <= 1');

  for (const [id, attack] of Object.entries(enemy.attacks)) {
    const label = `enemy.${id}`;
    positive(attack.telegraphMs, `${label}.telegraphMs`);
    telegraph(attack.telegraphMs, `${label}.telegraphMs`);
    positive(attack.activeMs, `${label}.activeMs`);
    positive(attack.recoveryMs, `${label}.recoveryMs`);
    positive(attack.damage, `${label}.damage`);
    nonNegative(attack.guardCost, `${label}.guardCost`);
    nonNegative(attack.hitstunMs, `${label}.hitstunMs`);
    nonNegative(attack.knockback, `${label}.knockback`);
    const { shape, step, engage } = attack;
    switch (shape.kind) {
      case 'sector':
        positive(shape.reach, `${label}.shape.reach`);
        check(shape.arcDeg > 0 && shape.arcDeg <= 360, `${label}.shape.arcDeg debe estar en (0, 360]`);
        break;
      case 'line':
        positive(shape.length, `${label}.shape.length`);
        positive(shape.width, `${label}.shape.width`);
        break;
      case 'circle':
        positive(shape.radius, `${label}.shape.radius`);
        nonNegative(shape.offset, `${label}.shape.offset`);
        break;
      case 'target':
        positive(shape.radius, `${label}.shape.radius`);
        positive(shape.maxDistance, `${label}.shape.maxDistance`);
        break;
      default:
        errors.push(`${label}.shape.kind desconocido`);
    }
    if (step) {
      positive(step.distance, `${label}.step.distance`);
      check(step.durationMs > 0 && step.durationMs <= attack.telegraphMs, `${label}.step.durationMs fuera del telegraph`);
      // El área se fija al empezar: debe cubrir el avance completo.
      check(shape.kind === 'line' && shape.length > step.distance, `${label}: un paso ofensivo necesita una franja que lo cubra`);
    }
    check(engage.minRange >= 0 && engage.maxRange > engage.minRange, `${label}.engage: rango inválido`);
    check(engage.angleDeg > 0 && engage.angleDeg <= 180, `${label}.engage.angleDeg debe estar en (0, 180]`);
  }

  const phaseIds = enemy.phases.map((phase) => phase.id);
  check(enemy.phases.length > 0 && enemy.phases[0]!.fromHpRatio === 1, 'enemy.phases: la primera empieza con la vida entera');
  enemy.phases.forEach((phase, i) => {
    check(PHASE_IDS.includes(phase.id), `enemy.phases: id desconocido ${phase.id}`);
    check(i === 0 || phase.fromHpRatio < enemy.phases[i - 1]!.fromHpRatio, `enemy.phases: ${phase.id} debe empezar con menos vida`);
    check(phase.fromHpRatio > 0, `enemy.phases: ${phase.id}.fromHpRatio debe ser > 0`);
    span(phase.repositionMs, `enemy.phases.${phase.id}.repositionMs`);
    nonNegative(phase.adaptStrength, `enemy.phases.${phase.id}.adaptStrength`);
    nonNegative(phase.transitionMs, `enemy.phases.${phase.id}.transitionMs`);
  });

  const seen = new Set<string>();
  for (const pattern of enemy.patterns) {
    const label = `enemy.patterns.${pattern.id}`;
    check(!seen.has(pattern.id), `${label}: id repetido`);
    seen.add(pattern.id);
    check(pattern.steps.length > 0, `${label}: sin pasos`);
    nonNegative(pattern.cooldownMs, `${label}.cooldownMs`);
    const weights = Object.entries(pattern.weights);
    check(weights.length > 0, `${label}: sin peso en ninguna fase`);
    for (const [phase, weight] of weights) {
      check(phaseIds.includes(phase as never), `${label}: fase desconocida ${phase}`);
      positive(weight, `${label}.weights.${phase}`);
    }
    // El contragolpe de flanco sale sin girarse: su primer golpe debe poder empezar de espaldas.
    const opener = pattern.steps[0] && enemy.attacks[pattern.steps[0].move];
    check(!pattern.flankCounter || opener?.engage.angleDeg === 180, `${label}: flankCounter necesita un primer golpe de 180°`);
    for (const [habit, factor] of Object.entries(pattern.adapt ?? {})) {
      check(HABIT_IDS.includes(habit as never), `${label}: hábito desconocido ${habit}`);
      nonNegative(factor, `${label}.adapt.${habit}`);
    }
    pattern.steps.forEach((step, i) => {
      const attack = enemy.attacks[step.move];
      if (!attack) {
        errors.push(`${label}: ataque desconocido ${step.move}`);
        return;
      }
      const windup = step.windupMs ?? attack.telegraphMs;
      telegraph(windup, `${label}[${i}].windupMs`);
      nonNegative(step.gapMs ?? 0, `${label}[${i}].gapMs`);
      nonNegative(step.leadMs ?? 0, `${label}[${i}].leadMs`);
      check((step.leadMs ?? 0) <= windup, `${label}[${i}].leadMs no puede superar el aviso`);
      if (step.feintAtMs !== undefined) {
        check(step.feintAtMs >= 250 && step.feintAtMs < windup, `${label}[${i}].feintAtMs fuera del aviso`);
        check(i < pattern.steps.length - 1, `${label}[${i}]: un amago necesita un golpe después`);
      }
      const previous = pattern.steps[i - 1];
      if (!previous) return;
      const lead = (step.gapMs ?? 0) + windup;
      const needed =
        previous.feintAtMs !== undefined ? AFTER_FEINT_MS : (enemy.attacks[previous.move]?.hitstunMs ?? 0) + REACTION_MS;
      check(lead >= needed, `${label}[${i}]: ${lead} ms no dan margen para reaccionar (mínimo ${needed})`);
    });
  }
  for (const phase of enemy.phases) {
    check(
      enemy.patterns.length === 0 || enemy.patterns.some((p) => p.weights[phase.id] !== undefined),
      `enemy.phases.${phase.id}: ningún patrón disponible`,
    );
  }
  return errors;
}
