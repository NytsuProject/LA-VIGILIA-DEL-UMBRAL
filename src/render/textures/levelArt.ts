/**
 * Piezas del nivel compuestas a partir de las ilustraciones del escenario: parapetos, pilastras,
 * columnas cortadas, escombros, campana caída, estandartes, portón del atajo y pedestales. La
 * alberca, la tranca y las reliquias no tienen ilustración: se pintan con la misma paleta.
 *
 * Los recortes son polígonos en píxeles lógicos de cada PNG (ver `ESCENARIO_SHEETS`).
 */
import type { RewardId } from '../../world/TilemapLoader';
import { WALL_PITCH, type WallSide } from '../escenarioLayout';
import { PARAPET_LENGTHS } from '../levelLayout';
import { brushStrokes, createCanvas, ellipse, fillShape, hashSeed, line, polygon, seededRng, type Point } from './canvas';
import { footing, stamp, uniform, type Sheet, type Stamp } from './stamp';

export const parapetKey = (side: WallSide, end: boolean, length: number): string =>
  `esc_parapet_${side}${end ? '_end' : ''}_${Math.round(length * 100)}`;
export const SHORTCUT_GATE_KEY = 'esc_shortcut_gate';
export const SHORTCUT_OPEN_KEY = 'esc_shortcut_open';
export const LEVER_KEY = 'esc_lever';
export const LEVER_PULLED_KEY = 'esc_lever_pulled';
export const PLAQUE_NORTH_KEY = 'esc_plaque_north';
export const PEDESTAL_KEY = 'esc_pedestal';
export const POOL_KEY = 'esc_pool';
export const relicKey = (reward: RewardId): string => `esc_relic_${reward}`;
/** Cuánto ocupa la puerta del atajo (celdas), pensada para un paso de dos. */
export const SHORTCUT_PITCH = 1.9;
/** Lado de la alberca (celdas). */
export const POOL_SIZE = 2.4;

interface Source {
  image: HTMLImageElement;
  spec: Sheet;
}

export interface LevelSources {
  intact: Source;
  broken: Source;
  column: Source;
  bell: Source;
  door: Source;
}

export interface LevelAnchors {
  /** Muro entero (`muro_2`): apoyos del pilar lejano y del cercano. */
  wall: { far: Point; near: Point };
  door: { far: Point; near: Point };
  columnBase: Point;
}

type Register = (key: string, stamp: Stamp) => void;
type Box = { minX: number; minY: number; maxX: number; maxY: number };

const boxOf = (points: readonly Point[], [dx, dy]: Point = [0, 0]): Box => ({
  minX: Math.min(...points.map(([x]) => x + dx)),
  minY: Math.min(...points.map(([, y]) => y + dy)),
  maxX: Math.max(...points.map(([x]) => x + dx)),
  maxY: Math.max(...points.map(([, y]) => y + dy)),
});
const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX),
  minY: Math.min(a.minY, b.minY),
  maxX: Math.max(a.maxX, b.maxX),
  maxY: Math.max(a.maxY, b.maxY),
});
const rect = ({ minX, minY, maxX, maxY }: Box): Point[] => [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];

/** Lienzo en píxeles lógicos donde pegar recortes de una ilustración, desplazados. */
function composer({ image, spec }: Source, size: Point = spec.size) {
  const [canvas, ctx] = createCanvas(...size);
  ctx.imageSmoothingQuality = 'high';
  let box: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const paste = (clip: readonly Point[], offset: Point = [0, 0]): void => {
    ctx.save();
    ctx.translate(offset[0], offset[1]);
    polygon(ctx, clip);
    ctx.clip();
    ctx.drawImage(image, 0, 0, spec.size[0], spec.size[1]);
    ctx.restore();
    box = union(box, boxOf(clip, offset));
  };
  return { canvas, ctx, paste, bounds: (): Box => box };
}

const sheetOf = (canvas: HTMLCanvasElement): Sheet => ({ key: 'compuesta', size: [canvas.width, canvas.height] });

// --- Parapeto: el muro entero, con dos hiladas, albardilla y pilares bajos ---

/** Del apoyo cercano al lejano de un tramo (píxeles de muro_2). */
const PITCH: Point = [385, -187];
const ground = (x: number): number => 650 - 0.485 * (x - 450);
const copingBottom = (x: number): number => 487 - 0.485 * (x - 450);
const copingTop = (x: number): number => 433 - 0.485 * (x - 450);
/** Los dos sillares bajos del pilar cercano. */
const SHAFT: readonly Point[] = [
  [303, 602], [328, 612], [393, 582], [398, 588], [398, 641], [405, 650], [405, 697], [335, 737], [322, 733], [308, 721], [303, 690],
];
/** Su capitel, que se baja hasta apoyarse sobre ellos. */
const CAP: readonly Point[] = [
  [233, 477], [240, 463], [282, 440], [303, 433], [340, 445], [362, 456], [388, 462], [398, 472], [402, 485], [401, 509], [372, 523],
  [330, 545], [318, 542], [270, 513], [240, 499], [233, 490],
];
const CAP_DROP = 70;
const COPING_DROP = 73;

function parapet(wall: Source, anchors: LevelAnchors['wall'], length: number, end: boolean, side: WallSide): Stamp {
  const f = length / WALL_PITCH;
  const piece = composer(wall);
  // Paño y albardilla llegan hasta debajo del pilar lejano (que los remata).
  const paneEnd = Math.min(690, 303 + 385 * f + 12);
  const copingEnd = Math.min(696, 303 + 385 * f + 18);
  piece.paste([[396, ground(396) - 90], [paneEnd, ground(paneEnd) - 90], [paneEnd, ground(paneEnd) + 4], [396, ground(396) + 4]]);
  piece.paste(
    [[392, copingTop(392)], [copingEnd, copingTop(copingEnd)], [copingEnd, copingBottom(copingEnd) + 3], [392, copingBottom(392) + 3]],
    [0, COPING_DROP],
  );
  const far: Point = [PITCH[0] * f, PITCH[1] * f];
  const pillar = ([dx, dy]: Point): void => {
    piece.paste(SHAFT, [dx, dy]);
    piece.paste(CAP, [dx, dy + CAP_DROP]);
  };
  pillar(far);
  if (end) pillar([0, 0]);
  const pivot: Point = [anchors.near[0] + far[0], anchors.near[1] + far[1]];
  return stamp(piece.canvas, sheetOf(piece.canvas), pivot, footing(anchors.far, anchors.near, WALL_PITCH, side), rect(piece.bounds()));
}

// --- Pilastra y columnas ---

/** Pilar cercano de muro_2 con los sillares caídos que le hacen de contrafuerte. */
const PILASTER: readonly Point[] = [
  [320, 428], [404, 470], [403, 505], [395, 512], [395, 640], [403, 648], [402, 700], [335, 735], [283, 794], [135, 720], [137, 685],
  [160, 678], [163, 625], [188, 600], [190, 562], [215, 555], [220, 505], [232, 505], [232, 465],
];
const PILASTER_BASE: Point = [300, 712];
const PILASTER_SCALE = 0.3;

/** La columna rota acortada: la base hasta `cut` y el remate roto bajado `shift`. */
function column(source: Source, base: Point, cut: number, shift: number): Stamp {
  const piece = composer(source);
  piece.paste([[150, cut], [760, cut], [760, 1152], [150, 1152]]);
  piece.paste([[150, 0], [760, 0], [760, 338], [150, 338]], [0, shift]);
  return stamp(piece.canvas, sheetOf(piece.canvas), base, uniform(0.17), rect({ minX: 150, minY: shift, maxX: 760, maxY: 1100 }));
}

/** Basa de columna con su tambor cortado: peana de las reliquias. */
function pedestal(source: Source, base: Point): Stamp {
  const piece = composer(source);
  piece.paste([[150, 846], [760, 846], [760, 1152], [150, 1152]]);
  ellipse(piece.ctx, 432, 850, 140, 40, '#6d7176', '#15161a');
  ellipse(piece.ctx, 426, 846, 112, 28, '#7e8288');
  return stamp(piece.canvas, sheetOf(piece.canvas), base, uniform(0.11), rect({ minX: 150, minY: 790, maxX: 760, maxY: 1100 }));
}

// --- Escombros y campana caída ---

/** Sillares sueltos de muro_1. */
const STONES = {
  cube: [[427, 622], [446, 608], [470, 606], [497, 630], [496, 660], [470, 668], [440, 655], [428, 640]],
  block: [[645, 555], [665, 537], [700, 535], [712, 548], [712, 585], [690, 592], [650, 585]],
  tall: [[590, 500], [605, 495], [640, 530], [652, 548], [648, 570], [610, 572], [595, 548]],
  mid: [[550, 585], [560, 555], [590, 550], [603, 560], [600, 600], [575, 612], [552, 600]],
  low: [[597, 590], [610, 585], [643, 590], [640, 625], [620, 632], [598, 622]],
  pebble: [[307, 690], [320, 678], [345, 682], [360, 700], [350, 718], [318, 716], [308, 706]],
  chip: [[385, 668], [398, 662], [424, 668], [424, 688], [402, 692], [386, 684]],
} satisfies Record<string, Point[]>;
type Stone = keyof typeof STONES;

/** Un sillar con su esquina superior izquierda en `at`. */
function placeStone(piece: ReturnType<typeof composer>, stone: Stone, [x, y]: Point): void {
  const box = boxOf(STONES[stone]);
  piece.paste(STONES[stone], [x - box.minX, y - box.minY]);
}

const HEAPS: Readonly<Record<string, readonly (readonly [Stone, number, number])[]>> = {
  esc_heap_a: [['tall', 120, 20], ['block', 50, 70], ['cube', 140, 80], ['mid', 95, 60], ['pebble', 210, 135], ['chip', 40, 140], ['low', 190, 95]],
  esc_heap_b: [['mid', 60, 40], ['cube', 90, 70], ['pebble', 40, 110], ['chip', 175, 115], ['pebble', 185, 80]],
  esc_heap_c: [['chip', 40, 60], ['pebble', 120, 40], ['chip', 140, 90], ['pebble', 60, 110]],
};

function heap(wall: Source, stones: (typeof HEAPS)[string]): Stamp {
  const piece = composer(wall, [320, 200]);
  for (const [stone, x, y] of stones) placeStone(piece, stone, [x, y]);
  const box = piece.bounds();
  const pivot: Point = [(box.minX + box.maxX) / 2, box.maxY - (box.maxY - box.minY) * 0.3];
  return stamp(piece.canvas, sheetOf(piece.canvas), pivot, uniform(0.31), rect(box));
}

/** La campana de la ilustración, sola (sin su peana). */
const BELL_ONLY: readonly Point[] = [
  [532, 280], [552, 252], [607, 252], [617, 273], [637, 297], [642, 340], [652, 370], [670, 393], [680, 418], [663, 448], [648, 462],
  [580, 473], [523, 464], [503, 456], [478, 420], [483, 397], [503, 380], [517, 333], [520, 300],
];
const BELL_TILT = (102 * Math.PI) / 180;

/** La campana volcada sobre su sombra, entre sillares: el hito del campanario. */
function fallenBell(bell: Source, broken: Source): Stamp {
  const cut = composer(bell);
  cut.paste(BELL_ONLY);
  const from = cut.bounds();
  const centre: Point = [(from.minX + from.maxX) / 2, (from.minY + from.maxY) / 2];
  const turned = BELL_ONLY.map(([x, y]): Point => {
    const [dx, dy] = [x - centre[0], y - centre[1]];
    return [centre[0] + dx * Math.cos(BELL_TILT) - dy * Math.sin(BELL_TILT), centre[1] + dx * Math.sin(BELL_TILT) + dy * Math.cos(BELL_TILT)];
  });
  const box = boxOf(turned);
  const [w, h] = [Math.ceil(box.maxX - box.minX), Math.ceil(box.maxY - box.minY)];
  const piece = composer(broken, [w + 200, h + 140]);
  const { ctx } = piece;
  const shadow: Point = [w / 2 + 100, h + 30];
  ellipse(ctx, shadow[0], shadow[1], (w + 80) / 2, 40, 'rgba(0,0,0,0.43)');
  placeStone(piece, 'cube', [20, h - 20]);
  ctx.save();
  ctx.translate(90 - box.minX + centre[0], 30 - box.minY + centre[1]);
  ctx.rotate(BELL_TILT);
  ctx.drawImage(cut.canvas, -centre[0], -centre[1]);
  ctx.restore();
  placeStone(piece, 'pebble', [w + 110, h + 20]);
  placeStone(piece, 'chip', [w + 60, h + 50]);
  placeStone(piece, 'mid', [w + 80, h - 60]);
  return stamp(piece.canvas, sheetOf(piece.canvas), shadow, uniform(0.42));
}

// --- Estandartes y puerta del atajo (puerta_1) ---

const PENNANTS = {
  left: [
    [[422, 237], [437, 229], [446, 226], [461, 229], [485, 242], [486, 246], [487, 300], [486, 316], [482, 300], [480, 291], [476, 298],
      [476, 262], [473, 262], [474, 300], [475, 345], [475, 364], [470, 344], [465, 355], [461, 383], [458, 372], [457, 300], [456, 262],
      [446, 256], [430, 247]],
    [[415, 250], [421, 246], [434, 256], [441, 263], [442, 268], [443, 310], [439, 330], [436, 340], [433, 322], [431, 300], [429, 270],
      [425, 265], [416, 258]],
  ],
  right: [
    [[632, 141], [647, 136], [658, 140], [668, 144], [683, 151], [686, 155], [685, 180], [688, 225], [689, 284], [685, 275], [679, 251],
      [676, 264], [674, 260], [672, 230], [668, 175], [665, 165], [655, 158], [636, 147]],
    [[680, 124], [693, 119], [710, 128], [722, 136], [725, 141], [725, 200], [724, 220], [721, 210], [719, 206], [716, 215], [715, 216],
      [714, 170], [713, 148], [706, 145], [690, 135]],
  ],
} satisfies Record<string, Point[][]>;
/** Hueco que dejan las hojas al abrirse. */
const DOORWAY: readonly Point[] = [
  [403, 338], [430, 325], [520, 282], [560, 268], [620, 240], [690, 207], [712, 196], [742, 200], [742, 560], [722, 566], [403, 716],
];
const BANNER_SCALE = 0.45;
/** Altura en pantalla de la parte alta del estandarte sobre el suelo. */
const BANNER_HEIGHT = 96;

/** Cuelga de la cara de un muro: el apoyo es el suelo justo debajo. */
function banner(door: Source, which: keyof typeof PENNANTS, mirrored: boolean): Stamp {
  const piece = composer(door);
  for (const cloth of PENNANTS[which]) piece.paste(cloth);
  const box = piece.bounds();
  const pivot: Point = [(box.minX + box.maxX) / 2, box.minY + BANNER_HEIGHT / BANNER_SCALE];
  const sign = mirrored ? -1 : 1;
  return stamp(piece.canvas, sheetOf(piece.canvas), pivot, [sign * BANNER_SCALE, 0, 0, BANNER_SCALE], rect(box));
}

function shortcutGate(door: Source, anchors: LevelAnchors['door'], open: boolean): Stamp {
  const [canvas, ctx] = createCanvas(...door.spec.size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(door.image, 0, 0, ...door.spec.size);
  if (open) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    polygon(ctx, DOORWAY);
    ctx.fill();
    ctx.restore();
    for (const cloth of [...PENNANTS.left, ...PENNANTS.right]) {
      ctx.save();
      polygon(ctx, cloth);
      ctx.clip();
      ctx.drawImage(door.image, 0, 0, ...door.spec.size);
      ctx.restore();
    }
  }
  // Más baja que el portón del jefe: separa salas y no debe tapar media galería.
  return stamp(canvas, door.spec, anchors.far, footing(anchors.far, anchors.near, SHORTCUT_PITCH, 'west', 0.6));
}

// --- Piezas pintadas ---

/** Agua inmóvil en un brocal de piedra: el hito del claustro. */
function pool(): Stamp {
  const half = (POOL_SIZE / 2) * 64;
  const inner = half - 0.2 * 64;
  const lift = 9;
  const [canvas, ctx] = createCanvas(half * 4 + 4, half * 2 + lift + 6);
  const cx = half * 2 + 2;
  const cy = half + lift + 2;
  const diamond = (r: number, dy = 0): Point[] => [[cx, cy - r / 2 + dy], [cx + r, cy + dy], [cx, cy + r / 2 + dy], [cx - r, cy + dy]];
  const outer = half * 2;
  const water = inner * 2;
  const [, right, bottom, left] = diamond(outer, -lift) as [Point, Point, Point, Point];
  const down = ([x, y]: Point): Point => [x, y + lift];
  // Canto exterior de los dos lados delanteros: el brocal está en alto.
  fillShape(ctx, [left, bottom, down(bottom), down(left)], '#444a54', '#141519', 1.6);
  fillShape(ctx, [bottom, right, down(right), down(bottom)], '#323741', '#141519', 1.6);
  fillShape(ctx, diamond(outer, -lift), '#737880', '#141519', 1.8);
  // Pared interior y, encima, el agua algo más abajo: solo asoma en los lados del fondo.
  fillShape(ctx, diamond(water, -lift), '#2a2e35', '#101115', 1.6);
  ctx.save();
  polygon(ctx, diamond(water, -lift));
  ctx.clip();
  const depth = ctx.createLinearGradient(cx, cy - water / 4, cx, cy + water / 4);
  depth.addColorStop(0, '#132527');
  depth.addColorStop(1, '#285250');
  polygon(ctx, diamond(water, -lift + 7));
  ctx.fillStyle = depth;
  ctx.fill();
  const rng = seededRng(hashSeed('alberca'));
  ellipse(ctx, cx - water * 0.16, cy - 8, 26, 9, 'rgba(196,224,214,0.16)');
  for (let i = 0; i < 26; i += 1) {
    const x = cx + (rng() - 0.5) * water * 1.4;
    const y = cy - lift + (rng() - 0.5) * water * 0.7;
    line(ctx, [x, y], [x + 6 + rng() * 22, y], `rgba(160,214,204,${0.08 + rng() * 0.16})`, 1 + rng());
  }
  for (const [x, y, r] of [[cx + 30, cy + 4, 14], [cx + 30, cy + 4, 24]] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(190,226,216,0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
  // Juntas y luz del brocal.
  const rim = diamond(outer, -lift);
  const lip = diamond(water, -lift);
  for (let side = 0; side < 4; side += 1) {
    for (let k = 1; k < 4; k += 1) {
      const t = k / 4 + (rng() - 0.5) * 0.06;
      const lerp = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      line(ctx, lerp(rim[side]!, rim[(side + 1) % 4]!), lerp(lip[side]!, lip[(side + 1) % 4]!), '#24262d', 1.6);
    }
  }
  line(ctx, rim[3]!, rim[0]!, 'rgba(232,226,210,0.45)', 1.4);
  line(ctx, rim[0]!, rim[1]!, 'rgba(232,226,210,0.25)', 1.4);
  ctx.save();
  polygon(ctx, diamond(outer, -lift));
  ctx.clip();
  brushStrokes(ctx, canvas.width, canvas.height, 90, rng);
  ctx.restore();
  return { canvas, anchor: [cx, cy] };
}

/** La tranca: un brazo de madera con pomo de bronce sobre un bloque de piedra. */
function lever(pulled: boolean): Stamp {
  const [canvas, ctx] = createCanvas(56, 56);
  const top: Point[] = [[28, 26], [42, 33], [28, 40], [14, 33]];
  fillShape(ctx, [[14, 33], [28, 40], [28, 50], [14, 43]], '#4a5059');
  fillShape(ctx, [[28, 40], [42, 33], [42, 43], [28, 50]], '#363b44');
  fillShape(ctx, top, '#6b7078');
  line(ctx, [21, 33], [35, 33], '#141519', 4);
  const tip: Point = pulled ? [48, 36] : [14, 6];
  line(ctx, [28, 33], tip, '#141519', 7);
  line(ctx, [28, 33], tip, '#7a5638', 4.5);
  line(ctx, [28, 32], [tip[0], tip[1] - 1], 'rgba(255,230,190,0.35)', 1);
  ellipse(ctx, tip[0], tip[1], 5, 5, '#b08a52', '#141519');
  ellipse(ctx, tip[0] - 1.5, tip[1] - 1.5, 1.6, 1.6, '#f1d69a');
  return { canvas, anchor: [28, 44] };
}

/** La recompensa que flota sobre su peana. */
function relicIcon(reward: RewardId): Stamp {
  const [canvas, ctx] = createCanvas(34, 36);
  if (reward === 'vial') {
    // Ampolla de ceniza, hermana del Vial del HUD.
    fillShape(ctx, [[13, 4], [21, 4], [21, 12], [13, 12]], '#6f5433', '#141014', 1.4);
    fillShape(ctx, [[14, 11], [20, 11], [27, 22], [25, 30], [17, 33], [9, 30], [7, 22]], '#2f615d', '#141014', 1.6);
    fillShape(ctx, [[10, 22], [24, 22], [23, 29], [17, 31], [11, 29]], '#d9d2bf', null);
    line(ctx, [11, 19], [15, 15], 'rgba(235,255,250,0.65)', 1.6);
    fillShape(ctx, [[14, 2], [20, 2], [20, 5], [14, 5]], '#b08a52', '#141014', 1);
  } else if (reward === 'health') {
    // Sello de cera con la marca de la campana.
    const wax: Point[] = [];
    const rng = seededRng(hashSeed('sello'));
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r = 13 + rng() * 3;
      wax.push([17 + Math.cos(a) * r, 19 + Math.sin(a) * r]);
    }
    fillShape(ctx, wax, '#9e3b2e', '#1c0d0b', 1.6);
    ellipse(ctx, 17, 19, 9, 9, '#87302a', '#4d1813');
    fillShape(ctx, [[17, 12], [21, 16], [22, 23], [24, 25], [10, 25], [12, 23], [13, 16]], '#d8a24f', '#3a1a10', 1);
    ellipse(ctx, 17, 27, 2, 2, '#d8a24f');
    line(ctx, [11, 12], [15, 9], 'rgba(255,220,200,0.6)', 1.6);
  } else {
    // Cordón del campanero, anudado.
    const loop = (x: number, y: number, rx: number, ry: number, width: number, color: string): void => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    for (const [color, width] of [['#1d1712', 6], ['#cbbd97', 3.4]] as const) {
      loop(13, 17, 7, 9, width, color);
      loop(22, 17, 7, 9, width, color);
      line(ctx, [17, 22], [12, 33], color, width);
      line(ctx, [18, 22], [24, 33], color, width);
    }
    ellipse(ctx, 17.5, 22, 4, 4, '#b08a52', '#1d1712');
  }
  return { canvas, anchor: [17, 34] };
}

export function createLevelArt(sources: LevelSources, anchors: LevelAnchors, register: Register): void {
  for (const side of ['west', 'north'] as const) {
    for (const length of PARAPET_LENGTHS) {
      register(parapetKey(side, false, length), parapet(sources.intact, anchors.wall, length, false, side));
      register(parapetKey(side, true, length), parapet(sources.intact, anchors.wall, length, true, side));
    }
  }
  const pilaster = (scale: number): Stamp => {
    const piece = composer(sources.intact);
    piece.paste(PILASTER);
    return stamp(piece.canvas, sheetOf(piece.canvas), PILASTER_BASE, [scale, 0, 0, Math.abs(scale)], rect(piece.bounds()));
  };
  register('esc_pilaster', pilaster(PILASTER_SCALE));
  register('esc_pilaster_flip', pilaster(-PILASTER_SCALE));
  register('esc_column_mid', column(sources.column, anchors.columnBase, 490, 170));
  register('esc_column_stump', column(sources.column, anchors.columnBase, 660, 340));
  register(PEDESTAL_KEY, pedestal(sources.column, anchors.columnBase));
  for (const [key, stones] of Object.entries(HEAPS)) register(key, heap(sources.broken, stones));
  register('esc_fallen_bell', fallenBell(sources.bell, sources.broken));
  register('esc_banner_a', banner(sources.door, 'left', false));
  register('esc_banner_b', banner(sources.door, 'right', false));
  register('esc_banner_a_north', banner(sources.door, 'left', true));
  register('esc_banner_b_north', banner(sources.door, 'right', true));
  register(SHORTCUT_GATE_KEY, shortcutGate(sources.door, anchors.door, false));
  register(SHORTCUT_OPEN_KEY, shortcutGate(sources.door, anchors.door, true));
  register(POOL_KEY, pool());
  register(LEVER_KEY, lever(false));
  register(LEVER_PULLED_KEY, lever(true));
  for (const reward of ['vial', 'health', 'stamina'] as const) register(relicKey(reward), relicIcon(reward));
}
