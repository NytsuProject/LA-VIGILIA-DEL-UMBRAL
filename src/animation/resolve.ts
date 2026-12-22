/** Estado lógico + tiempo → fotograma. Funciones puras. */
import { attackPhase, type AttackTimings } from '../combat/attackPhase';
import type { ChalkWarden } from '../entities/ChalkWarden';
import type { Player } from '../entities/Player';
import { WARDEN_ANIMS, WATCHER_ANIMS, type Frame, type WardenAnim, type WatcherAnim } from './spec';

const clampIndex = (value: number, count: number): number => Math.min(count - 1, Math.max(0, Math.floor(value)));
/** Reparte `count` fotogramas a lo largo de una duración. */
const over = (t: number, duration: number, count: number): number => clampIndex((t / duration) * count, count);
const loop = (clockMs: number, fps: number, count: number): number => Math.floor((clockMs * fps) / 1000) % count;

/** Fotogramas asignados a cada fase para que el impacto coincida con la ventana activa. */
function byPhase(t: number, timings: AttackTimings, frames: Record<'startup' | 'active' | 'recovery', number[]>): number {
  const phase = attackPhase(t, timings);
  if (phase === 'done') return frames.recovery.at(-1)!;
  const offset = phase === 'startup' ? t : phase === 'active' ? t - timings.startupMs : t - timings.startupMs - timings.activeMs;
  const duration = phase === 'startup' ? timings.startupMs : phase === 'active' ? timings.activeMs : timings.recoveryMs;
  const list = frames[phase];
  return list[over(offset, duration, list.length)]!;
}

const LIGHT_FRAMES = { startup: [0, 1], active: [2, 3], recovery: [4, 5] };
const HEAVY_FRAMES = { startup: [0, 1, 2, 3], active: [4, 5], recovery: [6, 7] };
export const DEATH_ANIM_MS = 900;

export function playerFrame(player: Player, clockMs: number): Frame<WatcherAnim> {
  const t = player.stateTime;
  const frame = (anim: WatcherAnim, index: number): Frame<WatcherAnim> => ({ anim, index });
  switch (player.state) {
    case 'Idle':
      return frame('idle', loop(clockMs, 5, WATCHER_ANIMS.idle));
    case 'Move':
      return frame('walk', loop(clockMs, 11, WATCHER_ANIMS.walk));
    case 'LightAttack':
    case 'HeavyAttack': {
      const data = player.attack ? player.data.attacks[player.attack.id] : player.data.attacks.light1;
      return data.kind === 'light'
        ? frame('light_attack', byPhase(t, data, LIGHT_FRAMES))
        : frame('heavy_attack', byPhase(t, data, HEAVY_FRAMES));
    }
    case 'Dodge':
      return frame('dodge', over(t, player.data.dodge.durationMs + player.data.dodge.recoveryMs, WATCHER_ANIMS.dodge));
    case 'ParryWindow':
      return frame('parry', over(t, player.data.parry.windowMs, WATCHER_ANIMS.parry));
    case 'Guard':
      return frame('guard', 0);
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

export function wardenFrame(warden: ChalkWarden, clockMs: number): Frame<WardenAnim> {
  const t = warden.stateTime;
  const attackId = warden.attack?.id ?? 'slash';
  const attack = warden.data.attacks[attackId];
  const frame = (anim: WardenAnim, index: number): Frame<WardenAnim> => ({ anim, index });
  switch (warden.state) {
    case 'Dormant':
      return frame('idle', loop(clockMs, 2, WARDEN_ANIMS.idle));
    case 'Alert':
    case 'Align':
      return frame('idle', loop(clockMs, 6, WARDEN_ANIMS.idle));
    case 'Approach':
    case 'Reposition':
      return frame('walk', loop(clockMs, 8, WARDEN_ANIMS.walk));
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
