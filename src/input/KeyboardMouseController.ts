/**
 * Traduce teclado y botones del ratón a acciones (InputMap). Cada pulsación se entrega
 * exactamente a un paso de simulación; la repetición de tecla del sistema se ignora. No depende
 * de Phaser: la posición del cursor la lee la escena (necesita la cámara).
 */
import {
  KEY_BINDINGS,
  MOUSE_BINDINGS,
  type ActionName,
  type ButtonAction,
  type HoldAction,
  type InputFrame,
  type MoveAction,
  type SystemAction,
} from './InputMap';

/** Acciones que no generan pulsación: se leen como teclas mantenidas. */
const HELD_ONLY: readonly string[] = ['moveUp', 'moveDown', 'moveLeft', 'moveRight', 'sprint'];
const SYSTEM_ACTIONS: readonly string[] = ['pause', 'debug'];
const isHeldOnly = (action: ActionName): action is MoveAction | HoldAction => HELD_ONLY.includes(action);
const isSystem = (action: ActionName): action is SystemAction => SYSTEM_ACTIONS.includes(action);

const CODE_TO_ACTION = new Map<string, ActionName>(
  (Object.entries(KEY_BINDINGS) as [ActionName, readonly string[]][]).flatMap(([action, codes]) =>
    codes.map((code) => [code, action] as const),
  ),
);

export interface KeyEventLike {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  preventDefault?: () => void;
}
export interface MouseEventLike {
  button: number;
  preventDefault?: () => void;
}

export class KeyboardMouseController {
  private readonly held = new Set<string>();
  private pressed: ButtonAction[] = [];
  private system: SystemAction[] = [];
  private detachers: (() => void)[] = [];

  /**
   * @param keys   recibe keydown/keyup/blur (normalmente window)
   * @param mouse  recibe mousedown/contextmenu (normalmente el canvas)
   */
  attach(keys: EventTarget, mouse: EventTarget): void {
    this.detach();
    const listen = (target: EventTarget, type: string, listener: (event: Event) => void): void => {
      target.addEventListener(type, listener);
      this.detachers.push(() => target.removeEventListener(type, listener));
    };
    listen(keys, 'keydown', (event) => this.keyDown(event as unknown as KeyEventLike));
    listen(keys, 'keyup', (event) => this.keyUp(event as unknown as KeyEventLike));
    listen(keys, 'blur', () => this.releaseAll());
    listen(mouse, 'mousedown', (event) => this.mouseDown(event as unknown as MouseEventLike));
    listen(mouse, 'contextmenu', (event) => event.preventDefault());
  }

  detach(): void {
    for (const off of this.detachers) off();
    this.detachers = [];
    this.releaseAll();
  }

  keyDown(event: KeyEventLike): void {
    this.syncShift(event);
    // Atajos del navegador (Ctrl/Cmd+R, Ctrl+F…): no son del juego y no se bloquean.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Tab no hace nada en el juego; se absorbe para que no saque el foco a mitad de combate.
    if (event.code === 'Tab') {
      event.preventDefault?.();
      return;
    }
    const action = CODE_TO_ACTION.get(event.code);
    if (!action) return;
    event.preventDefault?.();
    if (event.repeat || this.held.has(event.code)) return;
    this.held.add(event.code);
    if (isSystem(action)) this.system.push(action);
    else if (!isHeldOnly(action)) this.pressed.push(action);
  }

  keyUp(event: KeyEventLike): void {
    this.held.delete(event.code);
    this.syncShift(event);
  }

  mouseDown(event: MouseEventLike): void {
    const action = MOUSE_BINDINGS[event.button];
    if (!action) return;
    event.preventDefault?.();
    this.pressed.push(action);
  }

  /** Entrada para un paso de simulación; vacía la cola de pulsaciones. */
  frame(): InputFrame {
    return {
      move: {
        x: Number(this.isHeld('moveRight')) - Number(this.isHeld('moveLeft')),
        y: Number(this.isHeld('moveDown')) - Number(this.isHeld('moveUp')),
      },
      guardHeld: this.isHeld('guard'),
      sprintHeld: this.isHeld('sprint'),
      pressed: this.pressed.splice(0),
    };
  }

  /** Pulsaciones de sistema (pausa, depuración) pendientes. */
  takeSystem(): SystemAction[] {
    return this.system.splice(0);
  }

  /** Descarta pulsaciones pendientes (al cerrar menús) sin olvidar lo que sigue pulsado. */
  clearPresses(): void {
    this.pressed.length = 0;
  }

  /** Pérdida de foco: ninguna tecla puede quedarse "pegada". */
  releaseAll(): void {
    this.held.clear();
    this.pressed.length = 0;
    this.system.length = 0;
  }

  /**
   * Algunos navegadores pierden el keyup de Shift (p. ej. al soltar una de las dos teclas Shift).
   * Si un evento dice que no hay Shift pulsado, el sprint no puede quedarse activo.
   */
  private syncShift(event: KeyEventLike): void {
    if (event.shiftKey === false) for (const code of KEY_BINDINGS.sprint) this.held.delete(code);
  }

  private isHeld(action: ActionName): boolean {
    return KEY_BINDINGS[action].some((code) => this.held.has(code));
  }
}
