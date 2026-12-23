/**
 * Recorte, reducción y ajuste a la proyección 2:1 de las ilustraciones. Las medidas son píxeles
 * de un PNG de tamaño `size`; el mismo encuadre a otra resolución también sirve.
 */
import { TILE_HEIGHT, TILE_WIDTH } from '../../world/IsometricCoordinates';
import type { WallSide } from '../escenarioLayout';
import { createCanvas, polygon, type Point } from './canvas';

export interface Sheet {
  key: string;
  size: Point;
}

export interface Stamp {
  canvas: HTMLCanvasElement;
  /** Dónde queda el punto de referencia dentro del lienzo (puede caer fuera). */
  anchor: Point;
}

export type Matrix = readonly [m11: number, m12: number, m21: number, m22: number];
export const uniform = (scale: number): Matrix => [scale, 0, 0, scale];

/**
 * Dibuja `source` transformado: el píxel `pivot` queda en el ancla y lo demás, donde diga
 * `matrix`. `pivot` y `clip` van en píxeles de `sheet.size`.
 */
export function stamp(
  source: HTMLImageElement | HTMLCanvasElement,
  sheet: Sheet,
  pivot: Point,
  matrix: Matrix,
  clip?: readonly Point[],
): Stamp {
  const [m11, m12, m21, m22] = matrix;
  const scale = Math.sqrt(Math.abs(m11 * m22 - m12 * m21));
  let image = source;
  let ratio = source.width / sheet.size[0];
  // Reducir a la mitad las veces que haga falta evita el dentado al encoger mucho.
  while (scale / ratio < 0.5) {
    const [half, ctx] = createCanvas(Math.ceil(image.width / 2), Math.ceil(image.height / 2));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, image.width / 2, image.height / 2);
    image = half;
    ratio /= 2;
  }
  const [width, height] = sheet.size;
  const corners = clip ?? [[0, 0], [width, 0], [width, height], [0, height]];
  const project = ([x, y]: Point): Point => [
    m11 * (x - pivot[0]) + m12 * (y - pivot[1]),
    m21 * (x - pivot[0]) + m22 * (y - pivot[1]),
  ];
  const mapped = corners.map(project);
  const minX = Math.floor(Math.min(...mapped.map(([x]) => x)));
  const minY = Math.floor(Math.min(...mapped.map(([, y]) => y)));
  const [canvas, ctx] = createCanvas(
    Math.ceil(Math.max(...mapped.map(([x]) => x))) - minX,
    Math.ceil(Math.max(...mapped.map(([, y]) => y))) - minY,
  );
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(
    m11 / ratio,
    m21 / ratio,
    m12 / ratio,
    m22 / ratio,
    -minX - (m11 * pivot[0] + m12 * pivot[1]),
    -minY - (m21 * pivot[0] + m22 * pivot[1]),
  );
  if (clip) {
    polygon(ctx, clip.map(([x, y]): Point => [x * ratio, y * ratio]));
    ctx.clip();
  }
  ctx.drawImage(image, 0, 0);
  ctx.resetTransform();
  return { canvas, anchor: [-minX, -minY] };
}

/**
 * Lleva los apoyos `far` → `near` de un muro a `pitch` celdas sobre la rejilla, en vertical sin
 * torcer. `squash` encoge solo la altura (la línea del suelo no se mueve).
 */
export function footing(far: Point, near: Point, pitch: number, side: WallSide, squash = 1): Matrix {
  const [dx, dy] = [near[0] - far[0], near[1] - far[1]];
  const scale = ((TILE_WIDTH / 2) * pitch) / Math.abs(dx);
  // Oeste: j crece hacia abajo-izquierda. Norte: i crece hacia abajo-derecha (dibujo en espejo).
  const tx = (side === 'west' ? -1 : 1) * (TILE_WIDTH / 2) * pitch;
  const ty = (TILE_HEIGHT / 2) * pitch;
  return [tx / dx, 0, (ty - scale * squash * dy) / dx, scale * squash];
}
