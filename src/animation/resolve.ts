/** Estado lógico + tiempo → fotograma. Funciones puras. */
import { attackPhase } from '../combat/attackPhase';
import { cross, degToRad, dot, length, sub, type Vec2 } from '../core/math';
import type { EnemyAttackId, EnemyPose, PlayerAttackId } from '../data/types';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { Player } from '../entities/Player';
import { SHEETS, type Frame, type GreatswordClip, type KnightClip } from './spec';

export const DEATH_ANIM_MS = 900;

/** Rumbo del desplazamiento respecto a donde se mira. */
export type Heading = 'forward' | 'right' | 'back' | 'left';

const FORWARD_COS = Math.cos(degToRad(50));
const BACK_COS = Math.cos(degToRad(130));

export function headingOf(facing: Vec2, movement: Vec2): Heading {
  const speed = length(movement) * length(facing);
  if (speed < 1e-9) return 'forward';
  const along = dot(facing, movement) / speed;
  if (along >= FORWARD_COS) return 'forward';
  if (along <= BACK_COS) return 'back';
  // Las hojas «Right»/«Left» se desplazan hacia ese lado del personaje.
  return cross(facing, movement) > 0 ? 'right' : 'left';
}

/** Andar deprisa (sin guardia) y con la guardia alta. */
const RUN_CLIPS: Readonly<Record<Heading, KnightClip>> = { forward: 'Run', right: 'StrafeRight', back: 'StrafeBack', left: 'StrafeLeft' };
const GUARD_CLIPS: Readonly<Record<Heading, KnightClip>> = { forward: 'Walk', right: 'WalkRight', back: 'WalkBack', left: 'WalkLeft' };

/** Distancia sobre el suelo (px) de un ciclo completo de piernas en cada marcha. */
export const STRIDE_CYCLE_PX: Readonly<Partial<Record<KnightClip, number>>> = {
  Run: 120,
  StrafeLeft: 90,
  StrafeRight: 90,
  StrafeBack: 75,
  Walk: 62,
  WalkBack: 62,
  WalkLeft: 62,
  WalkRight: 62,
};

/** Lo mismo para el mandoble del jefe (dos pasos por ciclo). */
export const BOSS_WALK_CYCLE_PX = 104;

const knight = (clip: KnightClip, index: number): Frame => ({ sheet: 'knight', clip, index });
const greatsword = (clip: GreatswordClip, index: number): Frame => ({ sheet: 'greatsword', clip, index });

const clampIndex = (value: number, count: number): number => Math.min(count - 1, Math.max(0, Math.floor(value)));
/** Índice dentro del tramo [from, to] (puede ir hacia atrás) al repartirlo en `duration`. */
export const span = (t: number, duration: number, from: number, to: number): number => {
  const count = Math.abs(to - from) + 1;
  return from + Math.sign(to - from) * clampIndex((t / duration) * count, count);
};
const loop = (clockMs: number, fps: number, count: number): number => Math.floor((clockMs * fps) / 1000) % count;
const knightLoop = (clip: KnightClip, clockMs: number, fps: number): Frame => knight(clip, loop(clockMs, fps, SHEETS.knight.clips[clip]));
/** Ciclo guiado por la distancia recorrida, para que los pies no patinen. */
const cycleIndex = (distancePx: number, cycle: number, count: number): number =>
  clampIndex((((distancePx % cycle) + cycle) % cycle) * (count / cycle), count);
const stride = (clip: KnightClip, distancePx: number): Frame =>
  knight(clip, cycleIndex(distancePx, STRIDE_CYCLE_PX[clip]!, SHEETS.knight.clips[clip]));

interface AttackClip {
  clip: KnightClip;
  /** Tramos de fotogramas [desde, hasta]: el impacto solo aparece con la hitbox activa. */
  startup: readonly [number, number];
  active: readonly [number, number];
  recovery: readonly [number, number];
}

export const PLAYER_ATTACKS: Readonly<Record<PlayerAttackId, AttackClip>> = {
  light1: { clip: 'Attack', startup: [1, 4], active: [5, 6], recovery: [7, 13] },
  light2: { clip: 'Kick', startup: [1, 4], active: [5, 7], recovery: [8, 11] },
  light3: { clip: 'SpinAttack', startup: [1, 5], active: [6, 10], recovery: [11, 15] },
  heavy: { clip: 'JumpAttack', startup: [2, 10], active: [11, 14], recovery: [15, 21] },
};

export function playerFrame(player: Player): Frame {
  const t = player.stateTime;
  const idle = (): Frame => knightLoop('Idle', t, 8);
  const walk = (clips: Readonly<Record<Heading, KnightClip>>): Frame =>
    stride(clips[headingOf(player.facing, player.velocity)], player.stride);
  switch (player.state) {
    // Anda mientras de verdad se desplaza (también al frenar); parado o contra un muro, no.
    case 'Idle':
    case 'Move':
      return player.locomoting ? walk(RUN_CLIPS) : idle();
    case 'Sprint':
      return player.locomoting ? stride('Run', player.stride) : idle();
    case 'LightAttack':
    case 'HeavyAttack': {
      const id = player.attack?.id ?? 'light1';
      const timings = player.data.attacks[id];
      const clip = PLAYER_ATTACKS[id];
      const phase = attackPhase(t, timings);
      if (phase === 'done') return knight(clip.clip, clip.recovery[1]);
      const offset = phase === 'startup' ? t : phase === 'active' ? t - timings.startupMs : t - timings.startupMs - timings.activeMs;
      const duration = phase === 'startup' ? timings.startupMs : phase === 'active' ? timings.activeMs : timings.recoveryMs;
      return knight(clip.clip, span(offset, duration, ...clip[phase]));
    }
    case 'Dodge':
      return knight('Slide', span(t, player.data.dodge.durationMs + player.data.dodge.recoveryMs, 1, 13));
    case 'ParryWindow':
      return knight('Block', span(t, player.data.parry.windowMs, 2, 5));
    case 'Guard':
      if (player.blockReacting) return knight('Block2', 3);
      return player.locomoting ? walk(GUARD_CLIPS) : knight('Block', 5);
    case 'Hitstun':
      return knight('Impact', span(t, 260, 1, 7));
    case 'Stagger':
      return knight('Knock', span(t, player.data.guardBreak.staggerMs, 1, 9));
    case 'Heal':
      return knight('PowerUp', span(t, player.data.vial.drinkMs, 1, 14));
    case 'Tanido':
      return knight('CastSky', span(t, player.data.tanido.startupMs + player.data.tanido.recoveryMs, 3, 15));
    case 'Interact':
      return knight('Crouch', span(t, player.data.interact.durationMs / 2, 0, 5));
    case 'Dead':
      return knight('Die', span(t, DEATH_ANIM_MS, 0, SHEETS.knight.clips.Die - 1));
  }
}

interface EnemyClip<C> {
  clip: C;
  windup: readonly [number, number];
  active: readonly [number, number];
  recovery: readonly [number, number];
}

const slash = (windup: [number, number], active: [number, number], recovery: [number, number]): EnemyClip<GreatswordClip> => ({
  clip: 'Slash',
  windup,
  active,
  recovery,
});

/** El Custodio solo tiene el tajo: cada forma de ataque lo recorre de otra manera. */
export const BOSS_ATTACKS: Readonly<Record<EnemyPose, EnemyClip<GreatswordClip>>> = {
  slash: slash([0, 6], [7, 8], [9, 11]),
  // Revés: el mismo recorrido al contrario.
  backslash: slash([11, 8], [7, 6], [5, 3]),
  thrust: slash([1, 3], [7, 8], [9, 11]),
  cleave: slash([2, 6], [7, 8], [9, 11]),
  overhead: slash([3, 6], [7, 8], [8, 11]),
  sweep: slash([0, 4], [7, 8], [9, 11]),
  burst: slash([1, 5], [8, 9], [10, 11]),
  eruption: slash([1, 5], [8, 9], [10, 11]),
};

const unarmed = (clip: KnightClip, windup: [number, number], active: [number, number], recovery: [number, number]): EnemyClip<KnightClip> => ({
  clip,
  windup,
  active,
  recovery,
});
const PUNCH = unarmed('Attack', [1, 4], [5, 6], [7, 12]);
const KICK = unarmed('Kick', [1, 4], [5, 7], [8, 11]);
const SPIN = unarmed('SpinAttack', [1, 5], [6, 10], [11, 15]);
const LEAP = unarmed('JumpAttack', [3, 10], [11, 14], [15, 20]);
const CHANT = unarmed('CastSky', [0, 9], [10, 12], [13, 19]);

export const GUARD_ATTACKS: Readonly<Record<EnemyPose, EnemyClip<KnightClip>>> = {
  slash: PUNCH,
  backslash: KICK,
  thrust: KICK,
  cleave: SPIN,
  overhead: LEAP,
  sweep: SPIN,
  burst: CHANT,
  eruption: CHANT,
};

/** Giro añadido a la orientación en los golpes que barren alrededor. */
function swingTurn(id: EnemyAttackId, arcDeg: number, t: number, activeMs: number): number | undefined {
  const progress = Math.min(1, t / activeMs);
  if (id === 'spin') return progress * Math.PI * 2;
  if (id === 'sweep') return degToRad(arcDeg) * (progress - 0.5);
  return undefined;
}

export function enemyFrame(warden: ChalkWarden): Frame {
  const t = warden.stateTime;
  const id = warden.attack?.id ?? 'slash';
  const attack = warden.data.attacks[id];
  const moved = sub(warden.pos, warden.prevPos);
  const moving = length(moved) > 0.2;
  const boss = warden.isBoss;

  const strike = (phase: 'windup' | 'active' | 'recovery', at: number, duration: number): Frame => {
    if (boss) {
      const clips = BOSS_ATTACKS[attack.pose];
      return greatsword(clips.clip, span(at, duration, ...clips[phase]));
    }
    const clips = GUARD_ATTACKS[attack.pose];
    return knight(clips.clip, span(at, duration, ...clips[phase]));
  };
  const idle = (fps: number): Frame =>
    boss ? greatsword('2hIdle5', loop(t, fps, SHEETS.greatsword.clips['2hIdle5'])) : knightLoop('Idle', t, fps + 2);
  const march = (): Frame => {
    if (!moving) return idle(8);
    const heading = headingOf(warden.facing, moved);
    if (boss) {
      const count = SHEETS.greatsword.clips['2hWalk'];
      const index = cycleIndex(warden.stride, BOSS_WALK_CYCLE_PX, count);
      // Solo hay marcha hacia delante: al recular se recorre al revés.
      return greatsword('2hWalk', heading === 'back' ? count - 1 - index : index);
    }
    return stride((warden.state === 'Approach' ? RUN_CLIPS : GUARD_CLIPS)[heading], warden.stride);
  };

  /** Emboscados: agazapados o tendidos; al verte se incorporan con la misma secuencia al revés. */
  const lurk = (rising: number): Frame => {
    const clip: KnightClip = warden.lurking === 'fallen' ? 'Die' : 'Crouch';
    return knight(clip, span(rising, 1, SHEETS.knight.clips[clip] - 1, 0));
  };

  switch (warden.state) {
    case 'Dormant':
      // De ronda camina; en su puesto o quieto, respira.
      return warden.lurking ? lurk(0) : moving ? march() : idle(6);
    case 'Alert':
      return warden.lurking ? lurk(t / warden.alertMs) : idle(10);
    case 'Align':
      return idle(10);
    case 'Approach':
    case 'Reposition':
    case 'Return':
      return march();
    case 'Telegraph':
      return strike('windup', t, warden.attack?.windupMs ?? attack.telegraphMs);
    case 'Attack': {
      const turn = swingTurn(id, attack.shape.kind === 'sector' ? attack.shape.arcDeg : 360, t, attack.activeMs);
      const frame = strike('active', t, attack.activeMs);
      return turn === undefined ? frame : { ...frame, turn };
    }
    case 'Recovery': {
      // Tras un amago se recompone sin golpe; entre golpes, acaba el seguimiento en la pausa.
      if (warden.attack?.feinted) return strike('windup', 0, 1);
      return strike('recovery', t, warden.recoveryMs || attack.recoveryMs);
    }
    case 'Transition':
      return boss ? greatsword('Slash', span(t, warden.transitionMs * 0.6, 2, 6)) : idle(10);
    case 'Hitstun':
      return boss ? greatsword('Slash', 10) : knight('Impact', span(t, warden.stunMs, 1, 7));
    case 'Stagger':
      return boss ? greatsword('Slash', 8 + loop(t, 3, 2)) : knight('Knock', span(t, warden.stunMs, 1, 9));
    case 'Dead':
      // No hay hoja de muerte con mandoble: cae con la del caballero (con los colores del jefe).
      return knight('Die', span(t, DEATH_ANIM_MS, 0, SHEETS.knight.clips.Die - 1));
  }
}
