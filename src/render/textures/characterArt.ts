/**
 * Dibuja un fotograma placeholder (128×128, pies en 64,116 = equivalente 256×256 con pivote
 * 128,232). No es arte final: solo comunica silueta, facing y estado.
 */
import type { Direction8 } from '../../world/Direction';
import { brushStrokes, createCanvas, ellipse, fillShape, line, PALETTE, seededRng, type Point } from './canvas';
import type { Pose, Vec3 } from './poses';

export const FRAME_SIZE = 128;
export const FOOT_X = 64;
export const FOOT_Y = 116;

interface Facing {
  forward: Point;
  right: Point;
  /** Mayor = más cerca de la cámara. */
  depth: (a: number, b: number) => number;
}

/** Diagonal proyectada con la misma cámara que los cardinales (no es un espejo de ellos). */
function diagonal(screenX: 1 | -1, screenY: 1 | -1): Facing {
  // Dirección de suelo cuya proyección 2:1 queda a 45° en pantalla.
  const gx = screenX / Math.sqrt(5);
  const gy = (2 * screenY) / Math.sqrt(5);
  return { forward: [gx, gy / 2], right: [-gy, gx / 2], depth: (a, b) => a * gy + b * gx };
}

const FACINGS: Record<Direction8, Facing> = {
  E: { forward: [1, 0], right: [0, 0.45], depth: (_a, b) => b },
  SE: diagonal(1, 1),
  S: { forward: [0, 0.5], right: [-1, 0], depth: (a) => a },
  SW: diagonal(-1, 1),
  W: { forward: [-1, 0], right: [0, -0.45], depth: (_a, b) => -b },
  NW: diagonal(-1, -1),
  N: { forward: [0, -0.5], right: [1, 0], depth: (a) => -a },
  NE: diagonal(1, -1),
};

/** Ancho visible de la cara o la máscara según el giro respecto a la cámara (N: de espaldas). */
const FACE_HALF_WIDTH: Record<Direction8, number> = { S: 6.5, SE: 5.5, SW: 5.5, E: 4, W: 4, NE: 2.5, NW: 2.5, N: 0 };

export type CharacterKind = 'watcher' | 'warden';

interface Part {
  depth: number;
  draw: () => void;
}

export function drawCharacterFrame(kind: CharacterKind, pose: Pose, direction: Direction8, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(FRAME_SIZE, FRAME_SIZE);
  const facing = FACINGS[direction];
  const warden = kind === 'warden';
  const fall = pose.fall;

  /** Proyección local → fotograma, aplicando desplome y rebote. */
  const project = ([a, b, c]: Vec3): Point => {
    const forward = a - fall * c * 0.75;
    const up = c * (1 - fall * 0.84) - (c > 4 ? pose.bob : 0);
    return [
      FOOT_X + forward * facing.forward[0] + b * facing.right[0],
      FOOT_Y + forward * facing.forward[1] + b * facing.right[1] - up,
    ];
  };

  const lean = pose.lean;
  const c = pose.crouch;
  const shoulderHalf = warden ? 13 : 10;
  const chestUp = (warden ? 56 : 58) - c;
  const hipUp = 31 - c * 0.7;
  const headUp = (warden ? 65 : 70) - c;
  const headForward = warden ? lean * 1.5 + 3 : lean * 1.15;

  const parts: Part[] = [];
  const add = (depth: number, draw: () => void) => parts.push({ depth, draw });
  const poly = (points: Vec3[], fill: string, outline: string | null = PALETTE.outline) =>
    fillShape(ctx, points.map(project), fill, outline);

  // Piernas
  for (const [side, foot] of [[-1, pose.footLeft], [1, pose.footRight]] as const) {
    const hip: Vec3 = [lean * 0.2, side * 5, hipUp];
    const knee: Vec3 = [(foot[0] + lean * 0.3) / 2 + c * 0.35, side * 6, (hipUp + foot[1]) / 2];
    const end: Vec3 = [foot[0], side * 7, foot[1] + 2];
    add(facing.depth(foot[0], side * 7) - 4, () => {
      line(ctx, project(hip), project(knee), PALETTE.outline, warden ? 10 : 8.5);
      line(ctx, project(knee), project(end), PALETTE.outline, warden ? 9 : 7.5);
      line(ctx, project(hip), project(knee), warden ? '#34323a' : PALETTE.leather, warden ? 7.5 : 6);
      line(ctx, project(knee), project(end), warden ? '#4a4650' : '#2c231e', warden ? 6.5 : 5);
      const [x, y] = project([foot[0] + 3, side * 7, foot[1] + 1]);
      ellipse(ctx, x, y, 5, 3, '#1c1716', PALETTE.outline);
    });
  }

  // Capa / faldón trasero (agachado, el borde se apoya en el suelo sin atravesarlo).
  const hem = (up: number): number => Math.max(2, up - c);
  add(facing.depth(-9, 0) - 1, () => {
    if (warden) {
      poly([[lean, -shoulderHalf, chestUp], [lean, shoulderHalf, chestUp], [lean - 9, 11, hem(20)], [lean - 3, 3, hem(24)], [lean - 8, -12, hem(17)]], '#2b2a30');
    } else {
      poly([[lean, -shoulderHalf, chestUp + 1], [lean, shoulderHalf, chestUp + 1], [lean - 12, 12, hem(17)], [lean - 8, 1, hem(27)], [lean - 13, -11, hem(15)]], PALETTE.cloak);
    }
  });

  // Torso
  add(facing.depth(0, 0), () => {
    poly(
      [[lean, -shoulderHalf, chestUp], [lean, shoulderHalf, chestUp], [lean * 0.35, 8, hipUp - 2], [lean * 0.35, -8, hipUp - 2]],
      warden ? '#3a373d' : PALETTE.cloakLight,
    );
    if (warden) {
      // Vendas oscuras y depósitos de cal.
      for (const up of [chestUp - 7, chestUp - 14, chestUp - 20]) {
        line(ctx, project([lean * 0.7, -shoulderHalf + 2, up]), project([lean * 0.7, shoulderHalf - 3, up - 4]), '#211f25', 2.4);
      }
      poly([[lean * 0.6, -9, chestUp - 10], [lean * 0.6, -3, chestUp - 16], [lean * 0.6, -8, chestUp - 22]], PALETTE.chalkShade, null);
    } else {
      line(ctx, project([lean * 0.5, -8, hipUp + 3]), project([lean * 0.5, 8, hipUp + 3]), PALETTE.leather, 4);
      line(ctx, project([lean * 0.8, -9, chestUp - 2]), project([lean * 0.5, 6, hipUp + 4]), PALETTE.ash, 2.5);
    }
  });

  // Fragmento de campana (pecho del Vigía) o campanilla rota (cinturón del Custodio)
  const bellAt: Vec3 = warden ? [lean * 0.4 + 7, 6, hipUp - 3] : [lean * 0.85 + 6, 1, chestUp - 13];
  add(facing.depth(bellAt[0], bellAt[1]) + 1, () => {
    // Colgante del pecho: de espaldas (N, NE, NW) no se ve.
    if (facing.forward[1] < 0) return;
    const [x, y] = project(bellAt);
    fillShape(ctx, [[x - 2, y - 3], [x + 2, y - 3], [x + 4, y + 4], [x + 1, y + 2], [x - 4, y + 4]], PALETTE.bronze);
  });

  // Cabeza
  add(facing.depth(headForward * 0.4, 0) + 2, () => {
    const [x, y] = project([headForward, 0, headUp]);
    if (warden) {
      ellipse(ctx, x, y - 1, 10.5, 11, '#2f2c33', PALETTE.outline);
      fillShape(ctx, [[x - 8, y - 6], [x, y - 15], [x + 8, y - 6]], '#2f2c33');
      if (direction !== 'N') {
        const [fx, fy] = project([headForward + 6, 0, headUp - 2]);
        ellipse(ctx, fx, fy, direction === 'S' ? 6 : 3.5, 6.5, '#141116');
        line(ctx, [fx - 2, fy - 1], [fx + 2, fy - 1], PALETTE.chalkShade, 1.2);
      }
      return;
    }
    ellipse(ctx, x, y, 9, 9.5, '#c9b9a5', PALETTE.outline);
    ellipse(ctx, x - facing.forward[0] * 2, y - 3, 10, 8, PALETTE.charcoal);
    if (direction !== 'N') {
      // Máscara de bronce partida en la parte superior del rostro.
      const [mx, my] = project([headForward + 5, 0, headUp + 1]);
      const half = FACE_HALF_WIDTH[direction];
      fillShape(ctx, [[mx - half, my - 4], [mx + half, my - 4], [mx + half - 1, my + 1], [mx + 1, my - 0.5], [mx - 1, my + 2], [mx - half, my + 1]], PALETTE.bronze);
      line(ctx, [mx + 1, my - 4], [mx - 0.5, my + 0.5], PALETTE.bronzeDark, 1);
    }
  });

  // Hombrera / costra mineral en el hombro IZQUIERDO (asimetría: sin espejado)
  const shoulder: Vec3 = [lean, -shoulderHalf - 2, chestUp + 1];
  add(facing.depth(0, -shoulderHalf) + 3, () => {
    const [x, y] = project(shoulder);
    if (warden) {
      fillShape(ctx, [[x - 11, y + 4], [x - 9, y - 6], [x - 2, y - 12], [x + 5, y - 7], [x + 11, y - 8], [x + 10, y + 3], [x + 1, y + 8]], PALETTE.chalk);
      fillShape(ctx, [[x - 6, y + 1], [x, y - 5], [x + 4, y + 2]], PALETTE.chalkShade, null);
    } else {
      ellipse(ctx, x, y, 8.5, 7, PALETTE.bronze, PALETTE.outline);
      line(ctx, [x - 6, y + 1], [x + 6, y + 1], PALETTE.bronzeDark, 2);
    }
  });

  // Brazo libre (izquierdo)
  const leftShoulder: Vec3 = [lean, -shoulderHalf, chestUp - 3];
  const elbowL: Vec3 = [(leftShoulder[0] + pose.offHand[0]) / 2 - 2, (leftShoulder[1] + pose.offHand[1]) / 2 - 3, (leftShoulder[2] + pose.offHand[2]) / 2 - 3];
  add(facing.depth(pose.offHand[0], pose.offHand[1]) + 0.5, () => {
    const cloth = warden ? '#4d4852' : PALETTE.cloakLight;
    line(ctx, project(leftShoulder), project(elbowL), PALETTE.outline, 8);
    line(ctx, project(elbowL), project(pose.offHand), PALETTE.outline, warden ? 9 : 7);
    line(ctx, project(leftShoulder), project(elbowL), cloth, 5.5);
    line(ctx, project(elbowL), project(pose.offHand), warden ? PALETTE.chalk : PALETTE.leather, warden ? 6 : 4.5);
    const [x, y] = project(pose.offHand);
    ellipse(ctx, x, y, 3, 3, '#c9b9a5', PALETTE.outline);
    if (pose.vial) {
      fillShape(ctx, [[x - 3, y - 2], [x - 2, y - 8], [x + 2, y - 8], [x + 3, y - 2]], PALETTE.tealLight);
      line(ctx, [x, y - 8], [x, y - 10], PALETTE.bone, 2);
    }
  });

  // Brazo armado y espada de una mano
  const rightShoulder: Vec3 = [lean, shoulderHalf, chestUp - 3];
  const elbow: Vec3 = [(rightShoulder[0] + pose.hand[0]) / 2 - 3, (rightShoulder[1] + pose.hand[1]) / 2 + 3, (rightShoulder[2] + pose.hand[2]) / 2 - 3];
  const [ba, bb, bc] = pose.blade;
  const norm = Math.hypot(ba, bb, bc) || 1;
  const swordLength = warden ? 36 : 30;
  const along = (d: number): Vec3 => [pose.hand[0] + (ba / norm) * d, pose.hand[1] + (bb / norm) * d, pose.hand[2] + (bc / norm) * d];
  const tip = along(swordLength);
  const middle = along(swordLength / 2);

  add(facing.depth(pose.hand[0], pose.hand[1]) + 0.6, () => {
    const cloth = warden ? '#4d4852' : PALETTE.cloakLight;
    line(ctx, project(rightShoulder), project(elbow), PALETTE.outline, 8);
    line(ctx, project(elbow), project(pose.hand), PALETTE.outline, 7);
    line(ctx, project(rightShoulder), project(elbow), cloth, 5.5);
    line(ctx, project(elbow), project(pose.hand), warden ? '#2b272e' : PALETTE.leather, 4.5);
  });

  add(facing.depth(middle[0], middle[1]) + 0.7, () => {
    const from = project(along(3));
    const to = project(tip);
    line(ctx, from, to, PALETTE.outline, warden ? 6.5 : 7);
    line(ctx, from, to, warden ? '#aaa69a' : PALETTE.steel, warden ? 3.6 : 4.2);
    line(ctx, from, to, 'rgba(255,255,255,0.35)', 1);
    // Guarda en gancho y empuñadura.
    const [gx, gy] = project(along(3));
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    line(ctx, [gx - (dy / len) * 5, gy + (dx / len) * 5], [gx + (dy / len) * 5, gy - (dx / len) * 5], PALETTE.bronzeDark, 2.5);
    const [hx, hy] = project(pose.hand);
    line(ctx, [hx, hy], project(along(-5)), PALETTE.leather, 3);
    ellipse(ctx, hx, hy, 3, 3, warden ? PALETTE.chalkShade : '#c9b9a5', PALETTE.outline);
    if (pose.flash) ellipse(ctx, to[0], to[1], 2.5, 2.5, '#fff1cf');
  });

  parts.sort((a, b) => a.depth - b.depth);
  for (const part of parts) part.draw();

  // Luz fría superior izquierda y textura de pincel, solo sobre la silueta.
  ctx.globalCompositeOperation = 'source-atop';
  const light = ctx.createLinearGradient(20, 10, 110, 120);
  light.addColorStop(0, 'rgba(170,195,235,0.24)');
  light.addColorStop(0.5, 'rgba(170,195,235,0)');
  light.addColorStop(1, 'rgba(8,5,12,0.3)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, FRAME_SIZE, FRAME_SIZE);
  brushStrokes(ctx, FRAME_SIZE, FRAME_SIZE, 110, seededRng(seed), undefined, 5);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}
