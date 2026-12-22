/**
 * Mapa central de acciones (GDD §11 / handoff). Las entidades solo ven acciones,
 * nunca teclas. Se usan códigos físicos (KeyboardEvent.code) para no depender del idioma.
 */
import type { Vec2 } from '../core/math';

export type ButtonAction = 'light' | 'heavy' | 'dodge' | 'guard' | 'lockOn' | 'tanido' | 'vial' | 'interact';
export type MoveAction = 'moveUp' | 'moveDown' | 'moveLeft' | 'moveRight';
export type SystemAction = 'pause' | 'debug';
export type ActionName = ButtonAction | MoveAction | SystemAction;

export const KEY_BINDINGS: Readonly<Record<ActionName, readonly string[]>> = {
  moveUp: ['KeyW'],
  moveDown: ['KeyS'],
  moveLeft: ['KeyA'],
  moveRight: ['KeyD'],
  light: ['KeyJ'],
  heavy: ['KeyK'],
  dodge: ['Space'],
  guard: ['KeyL'],
  lockOn: ['KeyF'],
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
  /** Pulsaciones nuevas (flanco) desde el paso anterior, en orden. */
  pressed: readonly ButtonAction[];
}

export const EMPTY_INPUT: InputFrame = { move: { x: 0, y: 0 }, guardHeld: false, pressed: [] };
