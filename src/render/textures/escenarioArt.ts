/**
 * Texturas del Atrio a partir de las ilustraciones de public/assets/escenario/.
 *
 * Los PNG no se tocan: al cargar se recortan, se reducen y, en suelo, muros y portón, se ajustan
 * a la proyección 2:1 del juego. Las medidas son píxeles de un PNG de tamaño `size`; el mismo
 * encuadre a otra resolución también sirve. Si cambia el encuadre, hay que volver a medir.
 */
import type Phaser from 'phaser';
import { TILE_HEIGHT, TILE_WIDTH } from '../../world/IsometricCoordinates';
import { DOOR_PITCH, WALL_PITCH, type Quadrant, type WallKind, type WallSide } from '../escenarioLayout';
import { createCanvas, ellipse, hashSeed, line, polygon, seededRng, type Point } from './canvas';

interface Sheet {
  key: string;
  size: Point;
}

interface FloorSheet extends Sheet {
  /** Esquinas de la cara superior del bloque de cuatro losas. */
  top: Point;
  left: Point;
  right: Point;
  /** Alto del canto. */
  side: number;
}

interface WallSheet extends Sheet {
  /** Esquina delantera, sobre el suelo, del pilar lejano (derecha del dibujo) y del cercano. */
  far: Point;
  near: Point;
  /**
   * Recorte de un tramo: pilar lejano y paño (el pilar cercano lo pone el tramo siguiente). Junto a
   * este sigue el borde de su capitel: la reja y los sillares que se apoyan encima son del paño.
   */
  body: readonly Point[];
  /** Recorte del remate: además, el pilar cercano y los sillares caídos. */
  end: readonly Point[];
}

interface PropSheet extends Sheet {
  /** Punto del dibujo que se apoya en la posición del mapa. */
  base: Point;
  scale: number;
}

const FLOORS: readonly FloorSheet[] = [
  { key: 'Piso_1', size: [1408, 704], top: [704, 78], left: [223, 346], right: [1183, 347], side: 40 },
  { key: 'Piso_2', size: [1408, 704], top: [703, 39], left: [179, 338], right: [1228, 336], side: 44 },
  { key: 'Piso_3', size: [1024, 1024], top: [511, 240], left: [55, 505], right: [969, 505], side: 40 },
  { key: 'Piso_4', size: [1024, 1024], top: [512, 241], left: [52, 506], right: [971, 506], side: 42 },
];

const WALLS: Record<WallKind, WallSheet> = {
  intact: {
    key: 'muro_2',
    size: [1024, 1024],
    far: [697, 548],
    near: [312, 735],
    body: [
      [338, 150], [338, 438], [364, 450], [400, 468], [395, 500], [395, 736], [817, 535], [772, 515], [775, 440], [778, 303],
      [690, 255], [690, 150],
    ],
    end: [
      [690, 150], [690, 255], [778, 303], [775, 440], [772, 515], [817, 535], [283, 794], [135, 720], [137, 685],
      [160, 678], [163, 625], [188, 600], [190, 562], [215, 555], [220, 505], [232, 505], [232, 465], [320, 428], [320, 150],
    ],
  },
  broken: {
    key: 'muro_1',
    size: [1024, 1024],
    far: [672, 520],
    near: [345, 682],
    body: [
      [348, 150], [348, 438], [374, 450], [408, 468], [402, 505], [402, 744], [822, 536], [732, 487], [735, 420], [732, 317],
      [657, 277], [657, 150],
    ],
    end: [
      [657, 150], [657, 277], [732, 317], [735, 420], [732, 487], [822, 536], [347, 771], [185, 690], [185, 650],
      [200, 610], [222, 600], [228, 560], [255, 520], [258, 500], [265, 465], [335, 432], [335, 150],
    ],
  },
};
/** Muñón de muro dentro de la arena: el pilar cercano del muro roto con sus sillares. */
const BUTTRESS: readonly Point[] = [
  [265, 465], [335, 432], [412, 468], [412, 500], [402, 510], [402, 654], [447, 676], [347, 771], [185, 690],
  [185, 650], [200, 610], [222, 600], [228, 560], [255, 520], [258, 500],
];
const BUTTRESS_SIZE = 0.8;

const DOOR = { key: 'puerta_1', size: [1152, 864], far: [760, 580], near: [347, 773] } as const;
const COLUMN: PropSheet = { key: 'columna_1', size: [864, 1152], base: [430, 925], scale: 0.17 };
const BELL: PropSheet = { key: 'campana_1', size: [1152, 864], base: [574, 590], scale: 0.24 };
const BRAZIER: PropSheet = { key: 'farol_1', size: [864, 1152], base: [432, 895], scale: 0.11 };
/** Versión apagada, derivada de farol_1 (mismo encuadre). */
const BRAZIER_UNLIT: PropSheet = { ...BRAZIER, key: 'farol_1_apagado' };
const FLAME_Y = 430;
/** Campana para el fondo del menú: escala propia para no ampliar la textura pequeña del juego. */
const MENU_BELL = { crop: [[168, 40], [980, 40], [980, 830], [168, 830]] as readonly Point[], scale: 0.48 };

const SHEETS: readonly Sheet[] = [...FLOORS, WALLS.intact, WALLS.broken, DOOR, COLUMN, BELL, BRAZIER, BRAZIER_UNLIT];
export const ESCENARIO_SHEETS = SHEETS.map(({ key, size }) => ({ key, size }));

export const slabKey = (sheet: number, quadrant: Quadrant): string => `esc_slab_${sheet}_${quadrant}`;
export const wallKey = (kind: WallKind, end: boolean, side: WallSide): string => `esc_wall_${kind}${end ? '_end' : ''}_${side}`;
export const buttressKey = (side: WallSide): string => `esc_buttress_${side}`;
export const DOOR_KEY = 'esc_door';
export const INSCRIPTION_KEY = 'esc_inscription';
export const CHALK_KEY = 'esc_chalk_dust';
export const MENU_BELL_KEY = 'esc_menu_bell';

export interface EscenarioArt {
  /** Claves con PNG final del manifiesto: mandan sobre las ilustraciones. */
  finals: ReadonlySet<string>;
  /** Claves del mapa que no se colocan: las sustituye el suelo o no tienen ilustración que encaje. */
  hidden: ReadonlySet<string>;
  /** Altura de la llama sobre la base del brasero. */
  glowHeight: number;
}

interface Stamp {
  canvas: HTMLCanvasElement;
  /** Dónde queda el punto de referencia dentro del lienzo. */
  anchor: Point;
}

type Matrix = readonly [m11: number, m12: number, m21: number, m22: number];
const uniform = (scale: number): Matrix => [scale, 0, 0, scale];

/**
 * Dibuja `source` transformado: el píxel `pivot` queda en el ancla y lo demás, donde diga
 * `matrix`. `pivot` y `clip` van en píxeles de `sheet.size`.
 */
function stamp(source: HTMLImageElement, sheet: Sheet, pivot: Point, matrix: Matrix, clip?: readonly Point[]): Stamp {
  const [m11, m12, m21, m22] = matrix;
  const scale = Math.sqrt(Math.abs(m11 * m22 - m12 * m21));
  let image: HTMLImageElement | HTMLCanvasElement = source;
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

/** Lleva los apoyos `far` → `near` de un muro a `pitch` celdas sobre la rejilla, en vertical sin torcer. */
function footing(far: Point, near: Point, pitch: number, side: WallSide): Matrix {
  const [dx, dy] = [near[0] - far[0], near[1] - far[1]];
  const scale = ((TILE_WIDTH / 2) * pitch) / Math.abs(dx);
  // Oeste: j crece hacia abajo-izquierda. Norte: i crece hacia abajo-derecha (dibujo en espejo).
  const tx = (side === 'west' ? -1 : 1) * (TILE_WIDTH / 2) * pitch;
  const ty = (TILE_HEIGHT / 2) * pitch;
  return [tx / dx, 0, (ty - scale * dy) / dx, scale];
}

const half = (from: Point, to: Point): Point => [(to[0] - from[0]) / 2, (to[1] - from[1]) / 2];
const at = (p: Point, u: Point, a: number, v: Point, b: number): Point => [p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b];

/** Las dos direcciones de la cara superior, del tamaño de una losa. */
const slabAxes = (sheet: FloorSheet): { u: Point; v: Point } => ({ u: half(sheet.top, sheet.right), v: half(sheet.top, sheet.left) });
const CORNER: Record<Quadrant, readonly [number, number]> = { top: [0, 0], right: [1, 0], left: [0, 1], bottom: [1, 1] };

/** Una losa de las cuatro, ajustada al rombo de una celda; el ancla es su esquina superior. */
function slabStamp(source: HTMLImageElement, sheet: FloorSheet, quadrant: Quadrant): Stamp {
  const { u, v } = slabAxes(sheet);
  const [a, b] = CORNER[quadrant];
  const top = at(sheet.top, u, a, v, b);
  const down = ([x, y]: Point): Point => [x, y + sheet.side];
  const right = at(top, u, 1, v, 0);
  const bottom = at(top, u, 1, v, 1);
  const left = at(top, u, 0, v, 1);
  // u → (64, 32) y v → (−64, 32): la matriz que cumple ambas.
  const det = u[0] * v[1] - v[0] * u[1];
  const [w, h] = [TILE_WIDTH / 2, TILE_HEIGHT / 2];
  const matrix: Matrix = [(w * v[1] + w * u[1]) / det, (-w * v[0] - w * u[0]) / det, (h * v[1] - h * u[1]) / det, (-h * v[0] + h * u[0]) / det];
  return stamp(source, sheet, top, matrix, [top, right, down(right), down(bottom), down(left), left]);
}

/** Placa grabada: una losa del suelo puesta de pie sobre la cara del muro oeste. */
function plaqueStamp(source: HTMLImageElement, sheet: FloorSheet): Stamp {
  const { u, v } = slabAxes(sheet);
  const corner = at(sheet.top, u, 1, v, 1);
  const [length, height, lift] = [44, 30, 22];
  // A lo largo de esa cara se sube 1 px por cada 2; el alto es vertical.
  const run: Point = [length, -length / 2];
  const det = u[0] * v[1] - v[0] * u[1];
  const matrix: Matrix = [
    (run[0] * v[1]) / det,
    (-run[0] * v[0]) / det,
    (run[1] * v[1] - height * u[1]) / det,
    (-run[1] * v[0] + height * u[0]) / det,
  ];
  const face = stamp(source, sheet, corner, matrix, [corner, at(corner, u, 1, v, 0), at(corner, u, 1, v, 1), at(corner, u, 0, v, 1)]);
  // La referencia pasa a ser el suelo bajo el centro de la placa.
  const start: Point = [-run[0] / 2, -lift - height - run[1] / 2];
  const anchor: Point = [face.anchor[0] - start[0], face.anchor[1] - start[1]];
  const [canvas, ctx] = createCanvas(face.canvas.width + 4, Math.ceil(anchor[1]) + 4);
  ctx.drawImage(face.canvas, 2, 2);
  const spot = (along: number, down: number): Point => [
    anchor[0] + 2 + start[0] + run[0] * along,
    anchor[1] + 2 + start[1] + run[1] * along + height * down,
  ];
  const panel = (inset: number): Point[] => [
    spot(inset, inset * 1.4),
    spot(1 - inset, inset * 1.4),
    spot(1 - inset, 1 - inset * 1.4),
    spot(inset, 1 - inset * 1.4),
  ];
  // Piedra clara enmarcada, con la luz arriba a la izquierda como en las ilustraciones.
  polygon(ctx, panel(0));
  ctx.fillStyle = 'rgba(176,166,142,0.34)';
  ctx.fill();
  ctx.strokeStyle = '#17181d';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const [a, b, c, d] = panel(0.07) as [Point, Point, Point, Point];
  line(ctx, d, a, 'rgba(226,218,196,0.45)', 1);
  line(ctx, a, b, 'rgba(226,218,196,0.45)', 1);
  line(ctx, b, c, 'rgba(10,10,14,0.55)', 1);
  line(ctx, c, d, 'rgba(10,10,14,0.55)', 1);
  const rng = seededRng(hashSeed('inscripcion'));
  for (let row = 0; row < 3; row += 1) {
    const down = 0.28 + row * 0.22;
    for (let along = 0.16; along < 0.82; along += 0.09) {
      if (rng() < 0.16) continue;
      const lean = (rng() - 0.5) * 0.12;
      line(ctx, spot(along, down - 0.06), spot(along + 0.035, down + 0.06 + lean), '#1d1d22', 1.3);
      line(ctx, spot(along + 0.012, down - 0.05), spot(along + 0.047, down + 0.07 + lean), 'rgba(232,224,202,0.3)', 0.8);
    }
  }
  return { canvas, anchor: [anchor[0] + 2, anchor[1] + 2] };
}

/** Polvo de cal de la capa de decoración (no hay ilustración: una losa encima de otra no serviría). */
function chalkDust(): Stamp {
  const [canvas, ctx] = createCanvas(TILE_WIDTH, TILE_HEIGHT);
  const rng = seededRng(hashSeed('cal'));
  // La capa del mapa la pinta al 45 %: de ahí las opacidades altas.
  for (const [x, y, rx] of [[52, 34, 22], [76, 29, 20], [66, 38, 24]] as const) ellipse(ctx, x, y, rx, rx * 0.4, 'rgba(226,219,200,0.1)');
  for (let i = 0; i < 48; i += 1) {
    const x = 28 + rng() * 72;
    const y = 17 + rng() * 30;
    ellipse(ctx, x, y, 1 + rng() * 5, 0.6 + rng() * 2.2, `rgba(232,226,208,${0.3 + rng() * 0.4})`);
  }
  return { canvas, anchor: [TILE_WIDTH / 2, 0] };
}

/**
 * Genera las texturas del escenario y libera los PNG originales. Devuelve null si no hay
 * ilustraciones (se usan los placeholders) y falla si el juego de PNG está incompleto.
 */
export function createEscenarioArt(
  scene: Phaser.Scene,
  origins: Map<string, { originX: number; originY: number }>,
  finals: ReadonlySet<string>,
): EscenarioArt | null {
  const missing = SHEETS.filter(({ key }) => !scene.textures.exists(key));
  if (missing.length === SHEETS.length) return null;
  if (missing.length > 0) {
    throw new Error(`Faltan ilustraciones en public/assets/escenario: ${missing.map(({ key }) => `${key}.png`).join(', ')}`);
  }
  const image = (sheet: Sheet): HTMLImageElement => scene.textures.get(sheet.key).getSourceImage() as HTMLImageElement;
  const register = (key: string, { canvas, anchor }: Stamp): void => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
    origins.set(key, { originX: anchor[0] / canvas.width, originY: anchor[1] / canvas.height });
  };
  const prop = (key: string, sheet: PropSheet): void => {
    if (!finals.has(key)) register(key, stamp(image(sheet), sheet, sheet.base, uniform(sheet.scale)));
  };

  FLOORS.forEach((sheet, index) => {
    for (const quadrant of Object.keys(CORNER) as Quadrant[]) register(slabKey(index, quadrant), slabStamp(image(sheet), sheet, quadrant));
  });
  for (const side of ['west', 'north'] as const) {
    for (const kind of ['intact', 'broken'] as const) {
      const sheet = WALLS[kind];
      const matrix = footing(sheet.far, sheet.near, WALL_PITCH, side);
      register(wallKey(kind, false, side), stamp(image(sheet), sheet, sheet.far, matrix, sheet.body));
      register(wallKey(kind, true, side), stamp(image(sheet), sheet, sheet.far, matrix, sheet.end));
    }
    const broken = WALLS.broken;
    const small = footing(broken.far, broken.near, WALL_PITCH * BUTTRESS_SIZE, side);
    register(buttressKey(side), stamp(image(broken), broken, broken.near, small, BUTTRESS));
  }
  register(DOOR_KEY, stamp(image(DOOR), DOOR, DOOR.far, footing(DOOR.far, DOOR.near, DOOR_PITCH, 'north')));
  register(INSCRIPTION_KEY, plaqueStamp(image(FLOORS[0]!), FLOORS[0]!));
  register(CHALK_KEY, chalkDust());
  register(MENU_BELL_KEY, stamp(image(BELL), BELL, BELL.base, uniform(MENU_BELL.scale), MENU_BELL.crop));
  prop('prop_atrium_column_broken', COLUMN);
  prop('prop_atrium_broken_bell', BELL);
  prop('prop_atrium_brazier', BRAZIER_UNLIT);
  prop('prop_atrium_checkpoint_brazier_lit', BRAZIER);

  for (const { key } of SHEETS) scene.textures.remove(key);
  return {
    finals,
    hidden: new Set(['prop_atrium_rubble_small', 'env_atrium_overhead_arch'].filter((key) => !finals.has(key))),
    glowHeight: Math.round((BRAZIER.base[1] - FLAME_Y) * BRAZIER.scale),
  };
}
