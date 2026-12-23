/** Cómo se ve cada actor: hoja, escala y tinte. */
import { CHALK_WARDEN_DATA, ELDER_DATA, GUARD_DATA, PLAYER_DATA } from '../data';
import type { ActorSkin } from './ActorView';

export const PLAYER_SKIN: ActorSkin = { sheets: { knight: { scale: 1 } }, shadowRadius: PLAYER_DATA.radius };

/** Los guardias comparten hoja con el Vigía, teñidos de óxido para distinguirlos. */
export const GUARD_SKIN: ActorSkin = { sheets: { knight: { scale: 1, tint: 0xd48a6a } }, shadowRadius: GUARD_DATA.radius };

/** El Guardián Mayor es más grande y de bronce viejo: se distingue de lejos. */
export const ELDER_SKIN: ActorSkin = { sheets: { knight: { scale: 1.24, tint: 0xe6a24e } }, shadowRadius: ELDER_DATA.radius };

/** El Custodio lleva mandoble; no hay hoja de muerte con él: cae con la del caballero, teñida igual. */
export const BOSS_SKIN: ActorSkin = {
  sheets: { greatsword: { scale: 1.2 }, knight: { scale: 1.45, tint: 0x9fb6b4 } },
  shadowRadius: CHALK_WARDEN_DATA.radius,
};
