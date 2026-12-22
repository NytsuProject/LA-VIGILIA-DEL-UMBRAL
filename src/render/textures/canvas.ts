/** Utilidades de dibujo para los placeholders painterly. */
import { createRng, type Rng } from '../../core/rng';

export const PALETTE = {
  outline: '#0e0d12',
  charcoal: '#22232b',
  slate: '#3b414d',
  slateLight: '#5a6271',
  slateDark: '#2a2e37',
  bone: '#d8cfb8',
  chalk: '#e6e0d0',
  chalkShade: '#b9b19d',
  bronze: '#b08a52',
  bronzeDark: '#6f5433',
  teal: '#2f615d',
  tealLight: '#5fa49c',
  rust: '#9e3b2e',
  leather: '#3d3029',
  cloak: '#2e3037',
  cloakLight: '#454852',
  ash: '#8a8983',
  steel: '#c3c2bb',
} as const;

export type Point = readonly [number, number];

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  return [canvas, ctx];
}

export function polygon(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

export function fillShape(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  fill: string | CanvasGradient,
  outline: string | null = PALETTE.outline,
  width = 1.4,
): void {
  polygon(ctx, points);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  outline: string | null = null,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function line(ctx: CanvasRenderingContext2D, from: Point, to: Point, color: string, width: number): void {
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Pinceladas cortas semitransparentes para romper el aspecto vectorial. */
export function brushStrokes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  count: number,
  rng: Rng,
  colors: readonly string[] = ['rgba(255,250,235,0.07)', 'rgba(10,8,14,0.12)'],
  length = 6,
): void {
  for (let i = 0; i < count; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const angle = -0.6 + rng() * 0.5;
    const l = length * (0.5 + rng());
    line(ctx, [x, y], [x + Math.cos(angle) * l, y + Math.sin(angle) * l], colors[Math.floor(rng() * colors.length)]!, 1 + rng() * 1.6);
  }
}

export const seededRng = (seed: number): Rng => createRng(seed);

export function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
