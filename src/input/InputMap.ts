/**
 * Mapa central de acciones (GDD §11 / handoff). Las entidades solo ven acciones,
 * nunca teclas. Se usan códigos físicos (KeyboardEvent.code) para no depender del idioma.
 */
import type { Vec2 } from '../core/math';

export type ButtonAction = 'light' | 'heavy' | 'dodge' | 'guard' | 'tanido' | 'vial' | 'interact';
export type MoveAction = 'moveUp' | 'moveDown' | 'moveLeft' | 'moveRight';
/** Modificadores que solo importan mientras se mantienen. */
export type HoldAction = 'sprint';
export type SystemAction = 'pause' | 'debug';
export type ActionName = ButtonAction | MoveAction | HoldAction | SystemAction;

export const KEY_BINDINGS: Readonly<Record<ActionName, readonly string[]>> = {
  moveUp: ['KeyW'],
  moveDown: ['KeyS'],
  moveLeft: ['KeyA'],
  moveRight: ['KeyD'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  light: ['KeyJ'],
  heavy: ['KeyK'],
  dodge: ['Space'],
  guard: ['KeyF'],
  tanido: ['KeyQ'],
  vial: ['KeyR'],
  interact: ['KeyE'],
  pause: ['Escape'],
  debug: ['F2', 'Backquote'],
};

/** MouseEvent.button → acción. */
export const MOUSE_BINDINGS: Readonly<Record<number, ButtonAction>> = { 0: 'light', 2: 'heavy' };

/** Entrada de un paso de simulación. */
export interface InputFrame {
  /** Dirección de movimiento en espacio de PANTALLA (x derecha, y abajo), sin normalizar. */
  move: Vec2;
  /** Guardia mantenida. */
  guardHeld: boolean;
  /** Correr mantenido (Shift). */
  sprintHeld: boolean;
  /** Pulsaciones nuevas (flanco) desde el paso anterior, en orden. */
  pressed: readonly ButtonAction[];
  /**
   * Punto apuntado con el cursor, en coordenadas de MUNDO (lo convierte la escena).
   * Ausente o null: sin cursor válido, se conserva la última dirección.
   */
  aimWorld?: Vec2 | null;
}

export const EMPTY_INPUT: InputFrame = { move: { x: 0, y: 0 }, guardHeld: false, sprintHeld: false, pressed: [] };
