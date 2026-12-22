/** Estado lógico + tiempo → fotograma. Funciones puras. */
import { attackPhase, type AttackTimings } from '../combat/attackPhase';
import { length } from '../core/math';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { Player } from '../entities/Player';
import { WARDEN_ANIMS, WATCHER_ANIMS, type Frame, type WardenAnim, type WatcherAnim } from './spec';

/** Distancia sobre el suelo (px) que recorre un ciclo completo de piernas. */
export const STRIDE_CYCLE_PX = { walk: 84, sprint: 116, guard_walk: 52 } as const;

const clampIndex = (value: number, count: number): number => Math.min(count - 1, Math.max(0, Math.floor(value)));
/** Reparte `count` fotogramas a lo largo de una duración. */
const over = (t: number, duration: number, count: number): number => clampIndex((t / duration) * count, count);
const loop = (clockMs: number, fps: number, count: number): number => Math.floor((clockMs * fps) / 1000) % count;
/** Ciclo guiado por la distancia recorrida: los pies no patinan al acelerar o frenar. */
const strideLoop = (distancePx: number, cyclePx: number, count: number): number =>
  Math.floor((distancePx / cyclePx) * count) % count;

/** Fotogramas asignados a cada fase para que el impacto coincida con la ventana activa. */
function byPhase(t: number, timings: AttackTimings, frames: Record<'startup' | 'active' | 'recovery', number[]>): number {
  const phase = attackPhase(t, timings);
  if (phase === 'done') return frames.recovery.at(-1)!;
  const offset = phase === 'startup' ? t : phase === 'active' ? t - timings.startupMs : t - timings.startupMs - timings.activeMs;
  const duration = phase === 'startup' ? timings.startupMs : phase === 'active' ? timings.activeMs : timings.recoveryMs;
  const list = frames[phase];
  return list[over(offset, duration, list.length)]!;
}

const LIGHT_FRAMES = {
  light1: { startup: [0, 1], active: [2, 3], recovery: [4, 5] },
  // Revés: recorre el arco en sentido contrario, como el VFX volteado.
  light2: { startup: [4, 4], active: [3, 2], recovery: [1, 5] },
  // Remate: carga marcada y final sostenido.
  light3: { startup: [1, 1], active: [2, 3], recovery: [4, 4, 4, 5] },
};
const HEAVY_FRAMES = { startup: [0, 1, 2, 3], active: [4, 5], recovery: [6, 7] };
export const DEATH_ANIM_MS = 900;

export function playerFrame(player: Player): Frame<WatcherAnim> {
  const t = player.stateTime;
  const frame = (anim: WatcherAnim, index: number): Frame<WatcherAnim> => ({ anim, index });
  const gait = (anim: keyof typeof STRIDE_CYCLE_PX): Frame<WatcherAnim> =>
    frame(anim, strideLoop(player.stride, STRIDE_CYCLE_PX[anim], WATCHER_ANIMS[anim]));
  switch (player.state) {
    case 'Idle':
      return frame('idle', loop(t, 5, WATCHER_ANIMS.idle));
    case 'Move':
      return gait('walk');
    case 'Sprint':
      return gait('sprint');
    case 'LightAttack':
    case 'HeavyAttack': {
      const id = player.attack?.id ?? 'light1';
      return id === 'heavy'
        ? frame('heavy_attack', byPhase(t, player.data.attacks.heavy, HEAVY_FRAMES))
        : frame('light_attack', byPhase(t, player.data.attacks[id], LIGHT_FRAMES[id]));
    }
    case 'Dodge': {
      // Rodamiento en los fotogramas 0–4; el 5 es la recuperación en pie.
      const rolling = WATCHER_ANIMS.dodge - 1;
      const { durationMs } = player.data.dodge;
      return frame('dodge', t < durationMs ? over(t, durationMs, rolling) : rolling);
    }
    case 'ParryWindow':
      return frame('parry', over(t, player.data.parry.windowMs, WATCHER_ANIMS.parry));
    case 'Guard':
      if (player.blockReacting) return frame('guard', 1);
      return length(player.velocity) > 5 ? gait('guard_walk') : frame('guard', 0);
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
  const attackId = warden.attack?.id ?? 'slash';
  const attack = warden.data.attacks[attackId];
  const frame = (anim: WardenAnim, index: number): Frame<WardenAnim> => ({ anim, index });
  switch (warden.state) {
    case 'Dormant':
      return frame('idle', loop(t, 2, WARDEN_ANIMS.idle));
    case 'Alert':
    case 'Align':
      return frame('idle', loop(t, 6, WARDEN_ANIMS.idle));
    case 'Approach':
    case 'Reposition':
      return frame('walk', loop(t, 8, WARDEN_ANIMS.walk));
    case 'Telegraph':
      return frame(`telegraph_${attackId}`, over(t, attack.telegraphMs, WARDEN_ANIMS[`telegraph_${attackId}`]));
    case 'Attack':
      return frame(`attack_${attackId}`, over(t, attack.activeMs, 2));
    case 'Recovery':
      return frame(`attack_${attackId}`, 2 + over(t, warden.recoveryMs || attack.recoveryMs, 3));
    case 'Hitstun':
      return frame('hit', over(t, warden.stunMs, WARDEN_ANIMS.hit));
    case 'Stagger':
      return frame('stagger', loop(t, 8, WARDEN_ANIMS.stagger));
    case 'Dead':
      return frame('death', over(t, DEATH_ANIM_MS, WARDEN_ANIMS.death));
  }
}
