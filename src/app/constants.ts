/** Resolución lógica base (handoff P0). */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/**
 * Paso de simulación: 5 ms (200 Hz). El GDD pide >= 60 actualizaciones/s y ventanas en ms;
 * como todos sus tiempos son múltiplos de 10 ms, con 5 ms quedan exactos.
 */
export const SIM_STEP_MS = 5;

export const MAP_KEY = 'claustro';
export const MAP_PATH = 'maps/claustro.tmj';

/**
 * Altura en pantalla (px) del pecho del Vigía sobre sus pies. Por ahí pasan los arcos de corte
 * y en ese plano se interpreta el cursor.
 */
export const CHEST_HEIGHT_PX = 40;
