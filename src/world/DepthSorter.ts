/**
 * Orden de dibujado. Todo lo que está "de pie" se ordena por la Y de pantalla de sus PIES,
 * nunca por el centro del sprite.
 */
export const DEPTH = {
  GROUND: -100_000,
  DECOR: -90_000,
  /** Telegraphs, sombras y marcadores: sobre el suelo, bajo los actores. */
  GROUND_FX: -50_000,
  /** Muros del borde trasero: nadie puede quedar detrás, así que van bajo todos los actores. */
  BACKDROP: -1_000,
  ACTORS: 0,
  FX: 80_000,
  OVERHEAD: 100_000,
  DEBUG: 200_000,
} as const;

export const depthForFeet = (feetScreenY: number, bias = 0): number => DEPTH.ACTORS + feetScreenY + bias;
