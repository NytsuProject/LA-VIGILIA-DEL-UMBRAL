/**
 * VFX placeholder con los nombres del manifiesto (vfx_combat_<nombre>). Los efectos "de suelo"
 * se dibujan en el plano del suelo, apuntando a +x y centrados; la vista los proyecta.
 */
import { createCanvas, fillShape, line, seededRng, type Point } from './canvas';

export const VFX_SIZE = 256;
const C = VFX_SIZE / 2;
export const VFX_RADIUS = 124;

const polar = (angle: number, radius: number): Point => [C + Math.cos(angle) * radius, C + Math.sin(angle) * radius];

function crescent(arcDeg: number, inner: number, color: string, glow: string): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(VFX_SIZE, VFX_SIZE);
  const half = (arcDeg * Math.PI) / 360;
  const steps = 24;
  const outer: Point[] = [];
  const back: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = -half + t * half * 2;
    outer.push(polar(a, VFX_RADIUS));
    // Grosor que crece hacia el final del barrido.
    back.push(polar(a, VFX_RADIUS - (VFX_RADIUS - inner) * Math.sin(t * Math.PI) * (0.35 + 0.65 * t)));
  }
  const gradient = ctx.createLinearGradient(...polar(-half, VFX_RADIUS), ...polar(half, VFX_RADIUS));
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.55, glow);
  gradient.addColorStop(1, color);
  fillShape(ctx, [...outer, ...back.reverse()], gradient, null);
  return canvas;
}

function burst(spikes: number, inner: number, outer: number, core: string, edge: string, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(128, 128);
  const rng = seededRng(seed);
  const points: Point[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? outer * (0.65 + rng() * 0.35) : inner;
    const angle = (i / (spikes * 2)) * Math.PI * 2;
    points.push([64 + Math.cos(angle) * radius, 64 + Math.sin(angle) * radius]);
  }
  fillShape(ctx, points, edge, null);
  fillShape(ctx, points.map(([x, y]) => [64 + (x - 64) * 0.55, 64 + (y - 64) * 0.55] as Point), core, null);
  return canvas;
}

function dust(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(128, 64);
  const rng = seededRng(19);
  for (let i = 0; i < 26; i += 1) {
    const x = 18 + rng() * 92;
    const y = 24 + rng() * 26;
    const r = 4 + rng() * 10;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(196,188,170,0.5)');
    gradient.addColorStop(1, 'rgba(196,188,170,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvas;
}

function pulse(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(VFX_SIZE, VFX_SIZE);
  for (const [radius, width, alpha] of [[VFX_RADIUS - 4, 7, 0.95], [VFX_RADIUS - 22, 3, 0.55], [VFX_RADIUS - 44, 2, 0.3]] as const) {
    ctx.beginPath();
    ctx.arc(C, C, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(236,212,150,${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  return canvas;
}

/** Corte: abanico ancho con borde segmentado y trazos curvos (forma, no solo color). */
function telegraphSlash(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(VFX_SIZE, VFX_SIZE);
  const half = (110 * Math.PI) / 360;
  ctx.beginPath();
  ctx.moveTo(C, C);
  ctx.arc(C, C, VFX_RADIUS, -half, half);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226,142,58,0.30)';
  ctx.fill();
  line(ctx, [C, C], polar(-half, VFX_RADIUS), 'rgba(255,196,120,0.85)', 3);
  line(ctx, [C, C], polar(half, VFX_RADIUS), 'rgba(255,196,120,0.85)', 3);
  ctx.strokeStyle = 'rgba(255,208,140,0.95)';
  ctx.lineCap = 'butt';
  const segments = 7;
  for (let i = 0; i < segments; i += 1) {
    const from = -half + (i / segments) * half * 2 + 0.03;
    ctx.beginPath();
    ctx.lineWidth = 7;
    ctx.arc(C, C, VFX_RADIUS - 5, from, from + (half * 2) / segments - 0.07);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  for (const radius of [60, 90]) {
    ctx.beginPath();
    ctx.arc(C, C, radius, -half * 0.7, half * 0.7);
    ctx.stroke();
  }
  return canvas;
}

/** Estocada: cono estrecho con tres puntas de flecha hacia delante. */
function telegraphThrust(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(VFX_SIZE, VFX_SIZE);
  const half = (35 * Math.PI) / 360;
  fillShape(ctx, [[C, C], polar(-half, VFX_RADIUS), polar(0, VFX_RADIUS), polar(half, VFX_RADIUS)], 'rgba(178,54,82,0.34)', 'rgba(255,128,150,0.95)', 3);
  for (const distance of [40, 68, 96]) {
    const tip = distance + 18;
    const width = distance * Math.tan(half) * 0.75;
    fillShape(ctx, [[C + distance, C - width], [C + tip, C], [C + distance, C + width], [C + distance + 7, C]], 'rgba(255,190,200,0.95)', null);
  }
  return canvas;
}

export const VFX_PLACEHOLDERS: Record<string, () => HTMLCanvasElement> = {
  vfx_combat_slash_light: () => crescent(90, 84, 'rgba(255,246,220,0.95)', 'rgba(214,204,176,0.55)'),
  vfx_combat_slash_heavy: () => crescent(100, 62, 'rgba(255,214,140,0.98)', 'rgba(196,140,70,0.7)'),
  vfx_combat_parry_spark: () => burst(9, 9, 60, '#fffbe8', 'rgba(255,205,110,0.9)', 3),
  vfx_combat_hit_impact: () => burst(7, 11, 46, '#f3e6d2', 'rgba(170,52,40,0.85)', 8),
  vfx_combat_dodge_dust: dust,
  vfx_combat_tañido_pulse: pulse,
  vfx_combat_enemy_telegraph_slash: telegraphSlash,
  vfx_combat_enemy_telegraph_thrust: telegraphThrust,
};
