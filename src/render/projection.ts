/** Ayudas de dibujo en el plano del suelo (siempre vía IsometricCoordinates). */
import type Phaser from 'phaser';
import { fromAngle, type Vec2 } from '../core/math';
import { worldToScreen } from '../world/IsometricCoordinates';

export function sectorPoints(center: Vec2, angle: number, arcRad: number, inner: number, outer: number, lift = 0): Phaser.Types.Math.Vector2Like[] {
  const steps = Math.max(6, Math.ceil(arcRad / 0.12));
  const point = (a: number, r: number) => {
    const dir = fromAngle(a);
    const screen = worldToScreen({ x: center.x + dir.x * r, y: center.y + dir.y * r });
    return { x: screen.x, y: screen.y - lift };
  };
  const points: Phaser.Types.Math.Vector2Like[] = [];
  for (let i = 0; i <= steps; i += 1) points.push(point(angle - arcRad / 2 + (arcRad * i) / steps, outer));
  if (inner <= 0) points.push(point(angle, 0));
  else for (let i = steps; i >= 0; i -= 1) points.push(point(angle - arcRad / 2 + (arcRad * i) / steps, inner));
  return points;
}

/** Círculo del suelo proyectado (elipse 2:1). */
export function strokeGroundCircle(graphics: Phaser.GameObjects.Graphics, center: Vec2, radius: number): void {
  const screen = worldToScreen(center);
  graphics.strokeEllipse(screen.x, screen.y, radius * 2, radius, 48);
}

export function fillGroundCircle(graphics: Phaser.GameObjects.Graphics, center: Vec2, radius: number): void {
  const screen = worldToScreen(center);
  graphics.fillEllipse(screen.x, screen.y, radius * 2, radius, 48);
}
