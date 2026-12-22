import { describe, expect, it } from 'vitest';
import { KeyboardMouseController } from '../../src/input/KeyboardMouseController';

const press = (controller: KeyboardMouseController, code: string, repeat = false): void =>
  controller.keyDown({ code, repeat });

describe('KeyboardMouseController', () => {
  it('una pulsación mantenida solo produce una acción, aunque el sistema repita la tecla', () => {
    const controller = new KeyboardMouseController();
    press(controller, 'KeyJ');
    for (let i = 0; i < 10; i += 1) press(controller, 'KeyJ', true);
    press(controller, 'KeyJ');
    expect(controller.frame().pressed).toEqual(['light']);
    expect(controller.frame().pressed).toEqual([]);
    controller.keyUp({ code: 'KeyJ' });
    press(controller, 'KeyJ');
    expect(controller.frame().pressed).toEqual(['light']);
  });

  it('clic izquierdo = ligero, clic derecho = fuerte, otros botones se ignoran', () => {
    const controller = new KeyboardMouseController();
    controller.mouseDown({ button: 0 });
    controller.mouseDown({ button: 2 });
    controller.mouseDown({ button: 1 });
    expect(controller.frame().pressed).toEqual(['light', 'heavy']);
  });

  it('WASD produce un vector de pantalla y F se mantiene como guardia', () => {
    const controller = new KeyboardMouseController();
    press(controller, 'KeyW');
    press(controller, 'KeyD');
    press(controller, 'KeyF');
    const first = controller.frame();
    expect(first.move).toEqual({ x: 1, y: -1 });
    expect(first.guardHeld).toBe(true);
    expect(first.pressed).toEqual(['guard']);
    controller.keyUp({ code: 'KeyF' });
    press(controller, 'KeyS');
    const second = controller.frame();
    expect(second.move).toEqual({ x: 1, y: 0 });
    expect(second.guardHeld).toBe(false);
  });

  it('Shift es correr mantenido y no genera pulsaciones', () => {
    const controller = new KeyboardMouseController();
    press(controller, 'ShiftLeft');
    press(controller, 'KeyW');
    expect(controller.frame()).toMatchObject({ sprintHeld: true, pressed: [] });
    controller.keyUp({ code: 'ShiftLeft', shiftKey: false });
    expect(controller.frame().sprintHeld).toBe(false);
  });

  it('un keyup de Shift perdido no deja el sprint pegado', () => {
    const controller = new KeyboardMouseController();
    press(controller, 'ShiftRight');
    controller.keyDown({ code: 'KeyA', shiftKey: false });
    expect(controller.frame().sprintHeld).toBe(false);
  });

  it('L y Tab ya no hacen nada; Tab se absorbe para no sacar el foco del juego', () => {
    const controller = new KeyboardMouseController();
    let prevented = 0;
    press(controller, 'KeyL');
    controller.keyDown({ code: 'Tab', shiftKey: true, preventDefault: () => (prevented += 1) });
    expect(prevented).toBe(1);
    expect(controller.frame()).toMatchObject({ pressed: [], guardHeld: false });
    expect(controller.takeSystem()).toEqual([]);
  });

  it('pausa y depuración van por el canal de sistema, no a la simulación', () => {
    const controller = new KeyboardMouseController();
    press(controller, 'Escape');
    press(controller, 'F2');
    expect(controller.frame().pressed).toEqual([]);
    expect(controller.takeSystem()).toEqual(['pause', 'debug']);
    expect(controller.takeSystem()).toEqual([]);
  });

  it('no captura los atajos del navegador (Ctrl/Cmd/Alt + tecla)', () => {
    const controller = new KeyboardMouseController();
    let prevented = 0;
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      controller.keyDown({ code: 'KeyR', [modifier]: true, preventDefault: () => (prevented += 1) });
    }
    expect(prevented).toBe(0);
    expect(controller.frame().pressed).toEqual([]);
  });

  it('al perder el foco no quedan teclas pegadas', () => {
    const keys = new EventTarget();
    const mouse = new EventTarget();
    const controller = new KeyboardMouseController();
    controller.attach(keys, mouse);
    keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyA' }));
    keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space' }));
    keys.dispatchEvent(new Event('blur'));
    expect(controller.frame()).toEqual({ move: { x: 0, y: 0 }, guardHeld: false, sprintHeld: false, pressed: [] });
    controller.detach();
    keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyA' }));
    expect(controller.frame().move).toEqual({ x: 0, y: 0 });
  });
});
