/**
 * Traduce teclado y ratón a acciones (InputMap). Cada pulsación se entrega exactamente a un
 * paso de simulación; la repetición de tecla del sistema se ignora. No depende de Phaser.
 */
import { KEY_BINDINGS, MOUSE_BINDINGS, type ActionName, type ButtonAction, type InputFrame, type MoveAction, type SystemAction } from './InputMap';

const MOVE_ACTIONS: readonly string[] = ['moveUp', 'moveDown', 'moveLeft', 'moveRight'];
const SYSTEM_ACTIONS: readonly string[] = ['pause', 'debug'];
const isMove = (action: ActionName): action is MoveAction => MOVE_ACTIONS.includes(action);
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
    // Atajos del navegador (Ctrl/Cmd+R, Ctrl+F…): no son del juego y no se bloquean.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = CODE_TO_ACTION.get(event.code);
    if (!action) return;
    event.preventDefault?.();
    if (event.repeat || this.held.has(event.code)) return;
    this.held.add(event.code);
    if (isSystem(action)) this.system.push(action);
    else if (!isMove(action)) this.pressed.push(action);
  }

  keyUp(event: KeyEventLike): void {
    this.held.delete(event.code);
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

  private isHeld(action: ActionName): boolean {
    return KEY_BINDINGS[action].some((code) => this.held.has(code));
  }
}
