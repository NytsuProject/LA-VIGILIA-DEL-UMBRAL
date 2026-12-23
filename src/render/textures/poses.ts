/**
 * Poses de los placeholders en coordenadas locales (adelante, derecha, arriba), en píxeles
 * de un fotograma de 128×128. Cada animación sigue los conteos del manifiesto.
 */
import { STRIDE_AMPLITUDE, type WardenAnim, type WatcherAnim } from '../../animation/spec';

export type Vec3 = readonly [forward: number, right: number, up: number];

export interface Pose {
  crouch: number;
  lean: number;
  bob: number;
  /** [avance, altura] de cada pie. */
  footLeft: readonly [number, number];
  footRight: readonly [number, number];
  /** Mano del arma. */
  hand: Vec3;
  /** Dirección de la hoja (no hace falta normalizar). */
  blade: Vec3;
  offHand: Vec3;
  /** 0..1: desplome. */
  fall: number;
  vial?: boolean;
  flash?: boolean;
}

type Partial_ = Partial<Pose>;

const WATCHER_REST: Pose = {
  crouch: 0, lean: 1, bob: 0, footLeft: [2, 0], footRight: [-2, 0],
  hand: [5, 14, 35], blade: [0.6, 0.2, -0.78], offHand: [2, -14, 36], fall: 0,
};

const WARDEN_REST: Pose = {
  crouch: 3, lean: 8, bob: 0, footLeft: [4, 0], footRight: [-4, 0],
  hand: [8, 17, 33], blade: [0.55, 0.18, -0.82], offHand: [10, -16, 31], fall: 0,
};

const walkCycle = (index: number, count: number, stride: number): Partial_ => {
  const phase = (index / count) * Math.PI * 2;
  return {
    footLeft: [Math.sin(phase) * stride, Math.max(0, Math.cos(phase)) * 5],
    footRight: [-Math.sin(phase) * stride, Math.max(0, -Math.cos(phase)) * 5],
    bob: Math.abs(Math.cos(phase)) * 1.8,
  };
};

const seq = (items: readonly Partial_[], index: number): Partial_ => items[Math.min(index, items.length - 1)] ?? {};

const WATCHER_LIGHT: readonly Partial_[] = [
  { lean: -1, crouch: 3, hand: [-3, 17, 50], blade: [-0.45, 0.75, 0.48] },
  { lean: -3, crouch: 4, hand: [-8, 15, 56], blade: [-0.75, 0.35, 0.55], footRight: [-7, 0] },
  { lean: 7, hand: [12, 13, 50], blade: [0.6, 0.8, 0.05], footLeft: [9, 0] },
  { lean: 10, hand: [18, -3, 44], blade: [0.95, -0.3, -0.05], footLeft: [11, 0] },
  { lean: 7, hand: [11, -10, 39], blade: [0.25, -0.95, -0.2], footLeft: [9, 0] },
  { lean: 3, hand: [7, 6, 36], blade: [0.6, 0.1, -0.8], footLeft: [5, 0] },
];

const WATCHER_HEAVY: readonly Partial_[] = [
  { crouch: 4, hand: [0, 13, 50], blade: [-0.2, 0.4, 0.9] },
  { crouch: 6, lean: -4, hand: [-4, 9, 66], blade: [-0.5, 0.1, 0.86], footRight: [-7, 0] },
  { crouch: 7, lean: -6, hand: [-6, 5, 73], blade: [-0.75, 0, 0.66], footRight: [-9, 0] },
  { crouch: 8, lean: -7, hand: [-7, 4, 75], blade: [-0.85, 0, 0.52], footRight: [-9, 0], flash: true },
  { lean: 8, hand: [12, 4, 62], blade: [0.72, 0, 0.68], footLeft: [11, 0] },
  { crouch: 9, lean: 15, hand: [21, 4, 30], blade: [0.86, 0, -0.5], footLeft: [13, 0] },
  { crouch: 8, lean: 13, hand: [20, 4, 29], blade: [0.8, 0, -0.6], footLeft: [13, 0] },
  { crouch: 3, lean: 5, hand: [10, 13, 34], blade: [0.6, 0.1, -0.8], footLeft: [6, 0] },
];

// 0–4: hecho un ovillo mientras viaja (nunca erguido); 5: se levanta.
const WATCHER_DODGE: readonly Partial_[] = [
  { crouch: 17, lean: 13 },
  { crouch: 27, lean: 17 },
  { crouch: 31, lean: 18 },
  { crouch: 28, lean: 16 },
  { crouch: 20, lean: 12 },
  { crouch: 8, lean: 4 },
].map((p) => ({ ...p, hand: [-6, 13, 32 - p.crouch * 0.4] as Vec3, blade: [-0.85, 0.3, -0.3] as Vec3, footLeft: [9, 0] as const, footRight: [-9, 0] as const }));

/** Carrera: tronco adelantado, zancada larga y hoja arrastrada detrás. */
const sprintPose = (index: number): Partial_ => {
  const cycle = walkCycle(index, 6, STRIDE_AMPLITUDE.sprint);
  const swing = Math.sin((index / 6) * Math.PI * 2);
  const [left, right] = [cycle.footLeft!, cycle.footRight!];
  return {
    ...cycle,
    footLeft: [left[0], left[1] * 1.7],
    footRight: [right[0], right[1] * 1.7],
    bob: (cycle.bob ?? 0) * 1.6,
    crouch: 5,
    lean: 13,
    hand: [-5 - swing * 3, 15, 36],
    blade: [-0.9, 0.3, -0.3],
    offHand: [3 + swing * 9, -13, 40 + Math.abs(swing) * 3],
  };
};

const WATCHER_HEAL: readonly Partial_[] = [
  { offHand: [6, -12, 44] },
  { offHand: [9, -8, 55], vial: true },
  { offHand: [9, -3, 66], vial: true, lean: -2 },
  { offHand: [8, -2, 68], vial: true, lean: -3 },
  { offHand: [9, -4, 60], vial: true },
  { offHand: [5, -11, 45] },
];

export function watcherPose(anim: WatcherAnim, index: number): Pose {
  const base = WATCHER_REST;
  switch (anim) {
    case 'idle':
      return { ...base, bob: [0, 0.8, 1.6, 0.8][index] ?? 0 };
    case 'walk': {
      const cycle = walkCycle(index, 6, STRIDE_AMPLITUDE.walk);
      const swing = Math.sin((index / 6) * Math.PI * 2) * 3;
      return { ...base, ...cycle, lean: 4, hand: [5 - swing, 14, 36], offHand: [2 + swing * 2, -14, 37] };
    }
    case 'sprint':
      return { ...base, ...sprintPose(index) };
    case 'guard_walk': {
      // Parte superior de la guardia sobre un paso corto.
      const step = walkCycle(index, 4, STRIDE_AMPLITUDE.guard_walk);
      return { ...watcherPose('guard', 0), footLeft: step.footLeft!, footRight: step.footRight!, bob: step.bob! };
    }
    case 'light_attack':
      return { ...base, ...seq(WATCHER_LIGHT, index) };
    case 'heavy_attack':
      return { ...base, ...seq(WATCHER_HEAVY, index) };
    case 'dodge':
      return { ...base, ...seq(WATCHER_DODGE, index) };
    case 'guard':
      return index === 0
        ? { ...base, crouch: 4, lean: 3, hand: [13, 8, 47], blade: [0.05, -0.72, 0.69], offHand: [13, -6, 45], footLeft: [7, 0] }
        : { ...base, crouch: 6, lean: -3, hand: [9, 8, 46], blade: [0.05, -0.72, 0.69], offHand: [9, -6, 44], footLeft: [6, 0] };
    case 'parry':
      return index === 0
        ? { ...base, crouch: 3, lean: 5, hand: [15, 7, 55], blade: [0.15, -0.85, 0.5], footLeft: [8, 0], flash: true }
        : { ...base, crouch: 2, lean: 6, hand: [19, 2, 57], blade: [0.35, -0.9, 0.28], footLeft: [9, 0] };
    case 'hit':
      return { ...base, lean: index === 0 ? -10 : -6, crouch: 2, hand: [-6, 17, 40], blade: [-0.2, 0.6, -0.77], offHand: [-4, -18, 44] };
    case 'death':
      return { ...base, fall: [0.12, 0.3, 0.5, 0.72, 0.92, 1][index] ?? 1, lean: -4, hand: [2, 20, 30], blade: [0.7, 0.6, -0.4] };
    case 'heal':
      return { ...base, ...seq(WATCHER_HEAL, index) };
  }
}

const WARDEN_SLASH_TELEGRAPH: readonly Partial_[] = [
  { lean: 6, crouch: 4, hand: [-3, 19, 46], blade: [-0.35, 0.9, 0.25] },
  { lean: 2, crouch: 6, hand: [-10, 21, 52], blade: [-0.7, 0.65, 0.3], footRight: [-8, 0] },
  { lean: -2, crouch: 8, hand: [-13, 21, 57], blade: [-0.85, 0.45, 0.3], footRight: [-10, 0], flash: true },
];

const WARDEN_SLASH: readonly Partial_[] = [
  { lean: 9, hand: [11, 19, 46], blade: [0.45, 0.9, 0.05], footLeft: [9, 0] },
  { lean: 15, hand: [20, -2, 43], blade: [0.97, -0.2, 0], footLeft: [12, 0] },
  { lean: 13, hand: [9, -18, 40], blade: [0.15, -0.98, -0.1], footLeft: [11, 0] },
  { lean: 11, hand: [7, -15, 33], blade: [0.2, -0.7, -0.7], footLeft: [9, 0] },
  { lean: 9, hand: [7, 4, 31], blade: [0.45, 0, -0.9], footLeft: [7, 0] },
];

const WARDEN_THRUST_TELEGRAPH: readonly Partial_[] = [
  { lean: 4, crouch: 5, hand: [-6, 13, 45], blade: [0.98, 0, 0.12] },
  { lean: -4, crouch: 9, hand: [-14, 11, 47], blade: [1, -0.05, 0.06], footRight: [-10, 0] },
  { lean: -6, crouch: 11, hand: [-18, 10, 47], blade: [1, -0.08, 0.02], footRight: [-12, 0], flash: true },
];

const WARDEN_THRUST: readonly Partial_[] = [
  { lean: 16, hand: [24, 8, 47], blade: [1, -0.05, 0], footLeft: [15, 0] },
  { lean: 17, hand: [26, 8, 45], blade: [1, -0.05, -0.02], footLeft: [15, 0] },
  { lean: 15, hand: [20, 9, 42], blade: [0.95, 0, -0.2], footLeft: [13, 0] },
  { lean: 12, hand: [11, 13, 36], blade: [0.7, 0.1, -0.7], footLeft: [9, 0] },
  {},
];

/** Ataques del jefe: aviso (3) y golpe (5). Cada uno con una silueta de preparación distinta. */
const WARDEN_ATTACKS: Partial<Record<WardenAnim, readonly Partial_[]>> = {
  // Revés: el filo carga a la izquierda, al contrario que el corte.
  telegraph_backslash: [
    { lean: 6, crouch: 4, hand: [4, -8, 46], blade: [-0.2, -0.95, 0.2] },
    { lean: 3, crouch: 6, hand: [-4, -14, 52], blade: [-0.6, -0.75, 0.28], footLeft: [-6, 0] },
    { lean: -1, crouch: 8, hand: [-8, -16, 55], blade: [-0.8, -0.55, 0.3], footLeft: [-8, 0], flash: true },
  ],
  attack_backslash: [
    { lean: 9, hand: [9, -18, 46], blade: [0.35, -0.93, 0.05], footRight: [9, 0] },
    { lean: 15, hand: [20, 3, 43], blade: [0.97, 0.22, 0], footRight: [12, 0] },
    { lean: 13, hand: [12, 20, 40], blade: [0.2, 0.98, -0.1], footRight: [11, 0] },
    { lean: 11, hand: [9, 21, 34], blade: [0.3, 0.75, -0.6], footRight: [9, 0] },
    { lean: 9, footRight: [6, 0] },
  ],
  // Hendidura: a dos manos, hoja vertical.
  telegraph_cleave: [
    { lean: 4, crouch: 4, hand: [4, 10, 58], blade: [-0.1, 0.1, 0.99] },
    { lean: -3, crouch: 5, hand: [0, 8, 66], blade: [-0.5, 0.05, 0.86], offHand: [2, -6, 62], footRight: [-8, 0] },
    { lean: -6, crouch: 6, hand: [-3, 7, 68], blade: [-0.72, 0.05, 0.69], offHand: [-1, -5, 64], footRight: [-10, 0], flash: true },
  ],
  attack_cleave: [
    { lean: 10, hand: [16, 5, 56], blade: [0.75, 0, 0.66], offHand: [13, -5, 52], footLeft: [11, 0] },
    { lean: 18, crouch: 8, hand: [22, 4, 26], blade: [0.8, 0, -0.6], offHand: [19, -5, 26], footLeft: [13, 0] },
    { lean: 17, crouch: 9, hand: [22, 4, 22], blade: [0.75, 0, -0.66], offHand: [19, -5, 22], footLeft: [13, 0] },
    { lean: 12, crouch: 6, hand: [16, 9, 28], blade: [0.7, 0.1, -0.7], footLeft: [9, 0] },
    {},
  ],
  // Caída de cal: se agacha, se alza entero y cae.
  telegraph_overhead: [
    { lean: 10, crouch: 9, hand: [10, 10, 40], blade: [0.3, 0.2, 0.9] },
    { lean: 0, crouch: 1, bob: -3, hand: [-2, 4, 72], blade: [-0.45, 0, 0.89], offHand: [-2, -6, 70] },
    { lean: -8, crouch: 0, bob: -5, hand: [-8, 2, 76], blade: [-0.88, 0, 0.47], offHand: [-8, -5, 72], footRight: [-8, 0], flash: true },
  ],
  attack_overhead: [
    { lean: 6, bob: -6, hand: [10, 2, 70], blade: [0.4, 0, 0.92], offHand: [8, -4, 66] },
    { lean: 20, crouch: 16, hand: [22, 2, 20], blade: [0.85, 0, -0.52], offHand: [18, -6, 22], footLeft: [13, 0] },
    { lean: 19, crouch: 17, hand: [22, 2, 18], blade: [0.85, 0, -0.52], offHand: [18, -6, 20], footLeft: [13, 0] },
    { lean: 13, crouch: 10, hand: [16, 10, 26], blade: [0.7, 0.2, -0.68], footLeft: [9, 0] },
    {},
  ],
  // Barrido: muy bajo y con la hoja atrás del todo.
  telegraph_sweep: [
    { lean: 10, crouch: 9, hand: [2, 20, 34], blade: [-0.2, 0.98, -0.05] },
    { lean: 8, crouch: 13, hand: [-8, 20, 32], blade: [-0.75, 0.66, -0.05], footRight: [-9, 0] },
    { lean: 8, crouch: 15, hand: [-13, 18, 32], blade: [-0.95, 0.3, -0.05], footRight: [-11, 0], flash: true },
  ],
  attack_sweep: [
    { lean: 12, crouch: 12, hand: [6, 22, 36], blade: [0.2, 0.98, 0], footLeft: [10, 0] },
    { lean: 16, crouch: 10, hand: [22, 0, 38], blade: [1, -0.05, 0], footLeft: [12, 0] },
    { lean: 14, crouch: 10, hand: [6, -22, 38], blade: [0, -1, 0], footLeft: [11, 0] },
    { lean: 10, crouch: 8, hand: [-8, -18, 36], blade: [-0.8, -0.6, -0.05], footLeft: [9, 0] },
    { lean: 8, crouch: 5, hand: [4, 0, 32], blade: [0.2, -0.5, -0.85] },
  ],
  // Estallido: se encoge sobre la hoja clavada y abre los brazos.
  telegraph_burst: [
    { lean: 8, crouch: 8, hand: [10, 6, 36], blade: [0, 0, -1], offHand: [10, -6, 36] },
    { lean: 12, crouch: 13, hand: [10, 3, 30], blade: [0, 0, -1], offHand: [10, -3, 32] },
    { lean: 14, crouch: 15, hand: [9, 2, 28], blade: [0, 0, -1], offHand: [9, -2, 30], flash: true },
  ],
  attack_burst: [
    { lean: -6, crouch: 0, bob: -3, hand: [2, 24, 56], blade: [0, 0.75, 0.66], offHand: [2, -24, 56] },
    { lean: -8, crouch: 0, bob: -3, hand: [0, 26, 60], blade: [0, 0.85, 0.53], offHand: [0, -26, 60] },
    { lean: -6, crouch: 1, hand: [2, 24, 52], blade: [0, 0.9, 0.2], offHand: [2, -23, 52] },
    { lean: 2, crouch: 4, hand: [6, 20, 40], blade: [0.2, 0.7, -0.7], offHand: [6, -19, 40] },
    {},
  ],
  // Brote: la mano libre al cielo y abajo.
  telegraph_eruption: [
    { lean: 4, crouch: 4, offHand: [6, -14, 52] },
    { lean: -2, crouch: 3, offHand: [2, -13, 68] },
    { lean: -4, crouch: 2, offHand: [0, -11, 74], blade: [0.3, 0.1, -0.95], flash: true },
  ],
  attack_eruption: [
    { lean: 8, offHand: [16, -10, 55] },
    { lean: 16, crouch: 10, offHand: [22, -6, 24], footLeft: [10, 0] },
    { lean: 15, crouch: 10, offHand: [22, -6, 22], footLeft: [10, 0] },
    { lean: 10, crouch: 6, offHand: [16, -12, 28] },
    {},
  ],
  // Cambio de fase: se encoge y se yergue con los brazos en alto.
  awaken: [
    { lean: 14, crouch: 12, hand: [10, 16, 26], blade: [0.5, 0.3, -0.8], offHand: [10, -14, 26] },
    { lean: 0, crouch: 4, hand: [4, 22, 48], blade: [0.2, 0.8, 0.55], offHand: [4, -22, 46] },
    { lean: -9, crouch: 0, bob: -3, hand: [0, 22, 66], blade: [0, 0.5, 0.86], offHand: [0, -22, 64], flash: true },
  ],
};

export function wardenPose(anim: WardenAnim, index: number): Pose {
  const base = WARDEN_REST;
  switch (anim) {
    case 'idle':
      return { ...base, bob: [0, 1.4, 0.7][index] ?? 0 };
    case 'walk':
      return { ...base, ...walkCycle(index, 4, 9), lean: 10 };
    case 'telegraph_slash':
      return { ...base, ...seq(WARDEN_SLASH_TELEGRAPH, index) };
    case 'attack_slash':
      return { ...base, ...seq(WARDEN_SLASH, index) };
    case 'telegraph_thrust':
      return { ...base, ...seq(WARDEN_THRUST_TELEGRAPH, index) };
    case 'attack_thrust':
      return { ...base, ...seq(WARDEN_THRUST, index) };
    case 'hit':
      return { ...base, lean: index === 0 ? -4 : 1, hand: [-2, 19, 39], blade: [0, 0.7, -0.7], offHand: [0, -20, 40] };
    case 'stagger':
      return {
        ...base,
        lean: [15, 11, 17][index] ?? 14,
        crouch: [11, 9, 12][index] ?? 10,
        hand: [13, 15, 22],
        blade: [0.5, 0.2, -0.85],
        offHand: [12, -14, 20],
      };
    case 'death':
      return { ...base, fall: [0.15, 0.35, 0.56, 0.8, 1][index] ?? 1, lean: 12, hand: [14, 18, 24], blade: [0.8, 0.5, -0.3] };
    default:
      return { ...base, ...seq(WARDEN_ATTACKS[anim] ?? [], index) };
  }
}
