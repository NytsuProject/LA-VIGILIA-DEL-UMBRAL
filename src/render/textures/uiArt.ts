/** Marcos de HUD placeholder (ui_hud_<nombre>), sin texto incrustado. */
import { brushStrokes, createCanvas, ellipse, fillShape, PALETTE, seededRng, type Point } from './canvas';

/** Zona interior donde se pinta el relleno de cada barra: [x, y, ancho, alto]. */
export const BAR_INNER = {
  ui_hud_health_frame: [14, 7, 300, 16],
  ui_hud_stamina_frame: [14, 6, 250, 12],
  ui_hud_echo_frame: [14, 6, 200, 10],
  ui_hud_target_health_frame: [14, 6, 360, 14],
  ui_hud_target_temple_frame: [14, 4, 300, 7],
} as const;

function barFrame(key: keyof typeof BAR_INNER, accent: string): HTMLCanvasElement {
  const [x, y, width, height] = BAR_INNER[key];
  const [canvas, ctx] = createCanvas(width + x * 2, height + y * 2);
  const w = canvas.width;
  const h = canvas.height;
  const frame: Point[] = [[x - 8, h / 2], [x - 1, y - 4], [w - x + 1, y - 4], [w - x + 8, h / 2], [w - x + 1, h - y + 4], [x - 1, h - y + 4]];
  fillShape(ctx, frame, 'rgba(12,11,14,0.82)', PALETTE.bronzeDark, 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 1.5, y - 1.5, width + 3, height + 3);
  fillShape(ctx, [[x - 12, h / 2], [x - 7, h / 2 - 5], [x - 2, h / 2], [x - 7, h / 2 + 5]], accent, PALETTE.outline, 1);
  fillShape(ctx, [[w - x + 12, h / 2], [w - x + 7, h / 2 - 5], [w - x + 2, h / 2], [w - x + 7, h / 2 + 5]], accent, PALETTE.outline, 1);
  brushStrokes(ctx, w, h, 30, seededRng(width), ['rgba(255,240,210,0.05)', 'rgba(0,0,0,0.12)']);
  return canvas;
}

function vialIcon(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(28, 36);
  fillShape(ctx, [[11, 3], [17, 3], [17, 11], [23, 20], [23, 30], [19, 34], [9, 34], [5, 30], [5, 20], [11, 11]], '#3a3330', PALETTE.bone, 1.5);
  fillShape(ctx, [[7, 21], [21, 21], [21, 29], [18, 32], [10, 32], [7, 29]], '#b9c2b0', null);
  ellipse(ctx, 11, 25, 2, 3, 'rgba(255,255,255,0.6)');
  fillShape(ctx, [[10, 1], [18, 1], [18, 5], [10, 5]], PALETTE.bronze, PALETTE.outline, 1);
  return canvas;
}

function panel(width: number, height: number, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(width, height);
  const cut = Math.min(18, height / 3);
  const shape: Point[] = [[cut, 1], [width - cut, 1], [width - 1, cut], [width - 1, height - cut], [width - cut, height - 1], [cut, height - 1], [1, height - cut], [1, cut]];
  fillShape(ctx, shape, 'rgba(16,14,18,0.92)', PALETTE.bronzeDark, 2.5);
  fillShape(ctx, shape.map(([x, y]) => [x * ((width - 12) / width) + 6, y * ((height - 12) / height) + 6] as Point), 'rgba(0,0,0,0)', 'rgba(176,138,82,0.45)', 1);
  brushStrokes(ctx, width, height, Math.round((width * height) / 900), seededRng(seed), ['rgba(255,240,210,0.03)', 'rgba(0,0,0,0.14)'], 14);
  return canvas;
}

export const UI_PLACEHOLDERS: Record<string, () => HTMLCanvasElement> = {
  ui_hud_health_frame: () => barFrame('ui_hud_health_frame', '#b5523f'),
  ui_hud_stamina_frame: () => barFrame('ui_hud_stamina_frame', '#6f9e6a'),
  ui_hud_echo_frame: () => barFrame('ui_hud_echo_frame', '#c7a45c'),
  ui_hud_target_health_frame: () => barFrame('ui_hud_target_health_frame', '#b9b19d'),
  ui_hud_target_temple_frame: () => barFrame('ui_hud_target_temple_frame', '#c7a45c'),
  ui_hud_vial_icon: vialIcon,
  ui_hud_interaction_prompt: () => panel(340, 48, 71),
  ui_hud_pause_panel: () => panel(560, 560, 72),
};
