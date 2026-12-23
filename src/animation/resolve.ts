/** Estado lógico + tiempo → fotograma. Funciones puras. */
import { attackPhase, type AttackTimings } from '../combat/attackPhase';
import type { PlayerAttackId } from '../data/types';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { Player } from '../entities/Player';
import { STRIDE_AMPLITUDE, WARDEN_ANIMS, WATCHER_ANIMS, type Frame, type WardenAnim, type WatcherAnim } from './spec';

/**
 * Distancia sobre el suelo (px) de un ciclo completo de piernas: dos apoyos de 2 × amplitud,
 * así el pie apoyado no patina.
 */
export const STRIDE_CYCLE_PX = {
  walk: 4 * STRIDE_AMPLITUDE.walk,
  sprint: 4 * STRIDE_AMPLITUDE.sprint,
  guard_walk: 4 * STRIDE_AMPLITUDE.guard_walk,
} as const;

const clampIndex = (value: number, count: number): number => Math.min(count - 1, Math.max(0, Math.floor(value)));
/** Reparte `count` fotogramas a lo largo de una duración. */
const over = (t: number, duration: number, count: number): number => clampIndex((t / duration) * count, count);
const loop = (clockMs: number, fps: number, count: number): number => Math.floor((clockMs * fps) / 1000) % count;
/** Ciclo guiado por la distancia recorrida (negativa al retroceder). */
const strideLoop = (distancePx: number, cyclePx: number, count: number): number =>
  ((Math.floor((distancePx / cyclePx) * count) % count) + count) % count;

type AttackFrames = Readonly<Record<'startup' | 'active' | 'recovery', readonly Frame<WatcherAnim>[]>>;

const light = (index: number): Frame<WatcherAnim> => ({ anim: 'light_attack', index });
const heavy = (index: number): Frame<WatcherAnim> => ({ anim: 'heavy_attack', index });

/** Fotogramas por fase: las poses de impacto solo aparecen dentro de la ventana activa. */
export const ATTACK_FRAMES: Readonly<Record<PlayerAttackId, AttackFrames>> = {
  light1: { startup: [light(0), light(1)], active: [light(2), light(3)], recovery: [light(4), light(5)] },
  // Revés: recorre el arco en sentido contrario, como el VFX volteado.
  light2: { startup: [light(4), light(4)], active: [light(3), light(2)], recovery: [light(1), light(5)] },
  // Remate: alza la hoja por encima de la cabeza (poses del fuerte, sin su destello).
  light3: { startup: [heavy(1), heavy(2)], active: [light(2), light(3)], recovery: [light(4), light(4), light(4), light(5)] },
  heavy: { startup: [heavy(0), heavy(1), heavy(2), heavy(3)], active: [heavy(4), heavy(5)], recovery: [heavy(6), heavy(7)] },
};

function attackFrame(t: number, id: PlayerAttackId, timings: AttackTimings): Frame<WatcherAnim> {
  const frames = ATTACK_FRAMES[id];
  const phase = attackPhase(t, timings);
  if (phase === 'done') return frames.recovery.at(-1)!;
  const offset = phase === 'startup' ? t : phase === 'active' ? t - timings.startupMs : t - timings.startupMs - timings.activeMs;
  const duration = phase === 'startup' ? timings.startupMs : phase === 'active' ? timings.activeMs : timings.recoveryMs;
  const list = frames[phase];
  return list[over(offset, duration, list.length)]!;
}

export const DEATH_ANIM_MS = 900;

export function playerFrame(player: Player): Frame<WatcherAnim> {
  const t = player.stateTime;
  const frame = (anim: WatcherAnim, index: number): Frame<WatcherAnim> => ({ anim, index });
  const gait = (anim: keyof typeof STRIDE_CYCLE_PX): Frame<WatcherAnim> =>
    frame(anim, strideLoop(player.stride, STRIDE_CYCLE_PX[anim], WATCHER_ANIMS[anim]));
  const idle = (): Frame<WatcherAnim> => frame('idle', loop(t, 5, WATCHER_ANIMS.idle));
  switch (player.state) {
    // Anda mientras de verdad se desplaza (también al frenar); parado o contra un muro, no.
    case 'Idle':
    case 'Move':
      return player.locomoting ? gait('walk') : idle();
    case 'Sprint':
      return player.locomoting ? gait('sprint') : idle();
    case 'LightAttack':
    case 'HeavyAttack': {
      const id = player.attack?.id ?? 'light1';
      return attackFrame(t, id, player.data.attacks[id]);
    }
    case 'Dodge': {
      // Rodamiento en los fotogramas 0–4; el 5 es la recuperación al levantarse.
      const rolling = WATCHER_ANIMS.dodge - 1;
      const { durationMs } = player.data.dodge;
      return frame('dodge', t < durationMs ? over(t, durationMs, rolling) : rolling);
    }
    case 'ParryWindow':
      return frame('parry', over(t, player.data.parry.windowMs, WATCHER_ANIMS.parry));
    case 'Guard':
      if (player.blockReacting) return frame('guard', 1);
      return player.locomoting ? gait('guard_walk') : frame('guard', 0);
    case 'Hitstun':
    case 'Stagger':
      return frame('hit', over(t, 260, WATCHER_ANIMS.hit));
    case 'Heal':
      return frame('heal', over(t, player.data.vial.drinkMs, WATCHER_ANIMS.heal));
    case 'Tanido':
      return frame('heal', over(t, player.data.tanido.startupMs + player.data.tanido.recoveryMs, WATCHER_ANIMS.heal));
    case 'Interact':
      return frame('heal', 1);
    case 'Dead':
      return frame('death', over(t, DEATH_ANIM_MS, WATCHER_ANIMS.death));
  }
}

export function wardenFrame(warden: ChalkWarden): Frame<WardenAnim> {
  const t = warden.stateTime;
  const attack = warden.data.attacks[warden.attack?.id ?? 'slash'];
  const { pose } = attack;
  const frame = (anim: WardenAnim, index: number): Frame<WardenAnim> => ({ anim, index });
  switch (warden.state) {
    case 'Dormant':
      return frame('idle', loop(t, 2, WARDEN_ANIMS.idle));
    case 'Alert':
    case 'Align':
      return frame('idle', loop(t, 6, WARDEN_ANIMS.idle));
    case 'Approach':
    case 'Reposition':
      return frame('walk', loop(t, warden.pursuing ? 11 : 8, WARDEN_ANIMS.walk));
    case 'Telegraph':
      return frame(`telegraph_${pose}`, over(t, warden.attack?.windupMs ?? attack.telegraphMs, WARDEN_ANIMS[`telegraph_${pose}`]));
    case 'Attack':
      return frame(`attack_${pose}`, over(t, attack.activeMs, 2));
    case 'Recovery':
      // Tras un amago se recompone sin golpe; entre golpes, acaba el seguimiento en la pausa.
      if (warden.attack?.feinted) return frame(`telegraph_${pose}`, 0);
      return frame(`attack_${pose}`, 2 + over(t, warden.recoveryMs || attack.recoveryMs, 3));
    case 'Transition':
      return frame('awaken', over(t, warden.transitionMs * 0.6, WARDEN_ANIMS.awaken));
    case 'Hitstun':
      return frame('hit', over(t, warden.stunMs, WARDEN_ANIMS.hit));
    case 'Stagger':
      return frame('stagger', loop(t, 8, WARDEN_ANIMS.stagger));
    case 'Dead':
      return frame('death', over(t, DEATH_ANIM_MS, WARDEN_ANIMS.death));
  }
}
