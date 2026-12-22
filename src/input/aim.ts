/**
 * Apuntado con el cursor. La escena lee el puntero a través de la cámara de la arena (API de
 * Phaser) y esta función lo lleva al mundo de la simulación. Pura, sin Phaser.
 *
 * El cursor se interpreta a la altura del pecho y no en el suelo: la dirección es la que va del
 * cuerpo del Vigía al cursor, así apuntar al cuerpo de un enemigo golpea al enemigo (a ras de
 * suelo quedaría desviada hacia arriba).
 */
import { CHEST_HEIGHT_PX } from '../app/constants';
import type { Vec2 } from '../core/math';
import { screenToWorld, worldToScreen } from '../world/IsometricCoordinates';

/** Punto de la cámara (píxeles de escena) → punto de mundo apuntado. */
export const aimPointFromView = (view: Vec2): Vec2 => screenToWorld({ x: view.x, y: view.y + CHEST_HEIGHT_PX });

/** Inversa: dónde poner el cursor (en la cámara) para apuntar a ese punto de mundo. */
export function viewPointFromAim(world: Vec2): Vec2 {
  const screen = worldToScreen(world);
  return { x: screen.x, y: screen.y - CHEST_HEIGHT_PX };
}
