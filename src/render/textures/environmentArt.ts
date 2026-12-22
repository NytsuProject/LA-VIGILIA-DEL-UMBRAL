/** Placeholders del Atrio: suelo, muros y props, con los nombres del manifiesto. */
import { brushStrokes, createCanvas, ellipse, fillShape, hashSeed, line, PALETTE, polygon, seededRng, type Point } from './canvas';

export interface PlaceholderImage {
  canvas: HTMLCanvasElement;
  /** Punto de anclaje en píxeles (pies/base sobre el suelo). */
  anchor: Point;
}

const DIAMOND: readonly Point[] = [[64, 0], [128, 32], [64, 64], [0, 32]];

function floorTile(variant: string): PlaceholderImage {
  const [canvas, ctx] = createCanvas(128, 64);
  const rng = seededRng(hashSeed(variant));
  const gradient = ctx.createLinearGradient(20, 0, 108, 64);
  gradient.addColorStop(0, variant === 'floor_damp' ? '#33434a' : '#454a55');
  gradient.addColorStop(1, variant === 'floor_damp' ? '#1f2c33' : '#30343d');
  fillShape(ctx, DIAMOND, gradient, null);
  ctx.save();
  polygon(ctx, DIAMOND);
  ctx.clip();
  brushStrokes(ctx, 128, 64, 90, rng, ['rgba(215,205,190,0.05)', 'rgba(8,8,12,0.16)', 'rgba(90,110,130,0.08)'], 9);

  if (variant === 'floor_cracked') {
    for (const start of [[40, 20], [74, 34]] as readonly Point[]) {
      let [x, y] = start;
      for (let i = 0; i < 5; i += 1) {
        const nx = x + 6 + rng() * 6;
        const ny = y + (rng() - 0.4) * 9;
        line(ctx, [x, y], [nx, ny], '#17181d', 1.6);
        line(ctx, [x, y + 1], [nx, ny + 1], 'rgba(200,195,180,0.16)', 1);
        x = nx;
        y = ny;
      }
    }
  }
  if (variant === 'floor_chalk') {
    for (let i = 0; i < 26; i += 1) {
      const x = 44 + rng() * 44 - 10;
      const y = 24 + rng() * 22 - 6;
      ellipse(ctx, x, y, 2 + rng() * 6, 1 + rng() * 3, `rgba(226,219,200,${0.1 + rng() * 0.22})`);
    }
  }
  if (variant === 'floor_damp') {
    for (let i = 0; i < 3; i += 1) {
      const x = 34 + rng() * 60;
      const y = 22 + rng() * 22;
      ellipse(ctx, x, y, 12 + rng() * 10, 5 + rng() * 4, 'rgba(20,52,58,0.55)');
      line(ctx, [x - 8, y - 1], [x + 2, y - 3], 'rgba(150,205,205,0.28)', 1.2);
    }
  }
  const edge = variant.startsWith('floor_edge_') ? variant.slice(-1) : null;
  if (edge) {
    const sides: Record<string, [Point, Point]> = {
      n: [[64, 0], [128, 32]],
      e: [[128, 32], [64, 64]],
      s: [[64, 64], [0, 32]],
      w: [[0, 32], [64, 0]],
    };
    const [a, b] = sides[edge]!;
    line(ctx, a, b, '#1a1b20', 18);
    line(ctx, a, b, '#585b60', 10);
    line(ctx, a, b, 'rgba(214,200,170,0.25)', 2);
  }
  ctx.restore();
  // Junta entre losas.
  polygon(ctx, DIAMOND);
  ctx.strokeStyle = 'rgba(12,12,16,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  line(ctx, [2, 32], [64, 2], 'rgba(190,200,220,0.1)', 1);
  return { canvas, anchor: [64, 0] };
}

function wallTile(broken: boolean): PlaceholderImage {
  const [canvas, ctx] = createCanvas(128, 128);
  const rng = seededRng(broken ? 91 : 17);
  // Huella en el suelo: L, medio L-B, B, medio B-R, R, medio R-T, T, medio T-L.
  const base: readonly Point[] = [[0, 96], [32, 112], [64, 127], [96, 112], [128, 96], [96, 80], [64, 64], [32, 80]];
  const heights = broken ? [30, 38, 26, 42, 30, 20, 34, 22] : [46, 46, 46, 46, 46, 46, 46, 46];
  const top = base.map(([x, y], i): Point => [x, y - heights[i]!]);
  const [L, mLB, B, mBR, R] = base;
  const [tL, tmLB, tB, tmBR, tR, tmRT, tT, tmTL] = top;

  fillShape(ctx, [L!, mLB!, B!, tB!, tmLB!, tL!], '#3f434d');
  fillShape(ctx, [B!, mBR!, R!, tR!, tmBR!, tB!], '#2b2e36');
  fillShape(ctx, [tL!, tmTL!, tT!, tmRT!, tR!, tmBR!, tB!, tmLB!], broken ? '#4d525d' : '#5b606b');

  // Hiladas de sillares (se cortan donde el muro está roto).
  ctx.save();
  polygon(ctx, [L!, B!, R!, tR!, tmBR!, tB!, tmLB!, tL!]);
  ctx.clip();
  for (let row = 1; row <= 3; row += 1) {
    const offset = row * 13;
    line(ctx, [0, 96 - offset], [64, 127 - offset], 'rgba(12,12,16,0.55)', 1.4);
    line(ctx, [64, 127 - offset], [128, 96 - offset], 'rgba(12,12,16,0.55)', 1.4);
  }
  for (const x of [22, 44, 84, 108]) {
    const y = x < 64 ? 96 + x * 0.48 : 127 - (x - 64) * 0.48;
    line(ctx, [x, y - 2], [x, y - 14], 'rgba(12,12,16,0.5)', 1.3);
    line(ctx, [x + 9, y - 16], [x + 9, y - 27], 'rgba(12,12,16,0.4)', 1.2);
  }
  ctx.restore();

  if (broken) {
    for (let i = 0; i < 7; i += 1) {
      const x = 30 + rng() * 64;
      const y = 48 + rng() * 28;
      fillShape(ctx, [[x, y], [x + 6, y - 5], [x + 11, y], [x + 5, y + 4]], rng() > 0.5 ? '#5a5f6a' : '#3b3f48');
    }
    for (let i = 0; i < 5; i += 1) {
      const x = 6 + rng() * 108;
      const y = 112 + rng() * 12;
      fillShape(ctx, [[x, y], [x + 5, y - 4], [x + 9, y + 1], [x + 4, y + 3]], rng() > 0.5 ? '#4a4e58' : '#343741');
    }
  }
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 128, 128, 160, rng);
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, anchor: [64, 64] };
}

function column(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(96, 160);
  const anchor: Point = [48, 138];
  ellipse(ctx, 48, 140, 34, 15, '#2a2d35', PALETTE.outline);
  ellipse(ctx, 48, 132, 34, 15, '#565b66', PALETTE.outline);
  const shaft = ctx.createLinearGradient(24, 0, 72, 0);
  shaft.addColorStop(0, '#6a707c');
  shaft.addColorStop(0.55, '#474b55');
  shaft.addColorStop(1, '#2b2e35');
  fillShape(ctx, [[26, 130], [28, 44], [36, 30], [42, 42], [52, 22], [60, 40], [68, 34], [70, 130], [48, 138]], shaft);
  for (const x of [36, 47, 59]) line(ctx, [x, 50], [x, 130], 'rgba(14,14,18,0.45)', 2);
  ellipse(ctx, 48, 36, 16, 6, '#3a3e47');
  fillShape(ctx, [[60, 144], [76, 137], [86, 146], [70, 152]], '#4a4e58');
  fillShape(ctx, [[10, 142], [20, 137], [24, 146], [14, 149]], '#3b3f48');
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 96, 160, 120, seededRng(5));
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, anchor };
}

function brokenBell(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(144, 120);
  const anchor: Point = [72, 90];
  ellipse(ctx, 72, 94, 46, 18, 'rgba(0,0,0,0.35)');
  const bronze = ctx.createLinearGradient(30, 20, 120, 100);
  bronze.addColorStop(0, '#c29a5d');
  bronze.addColorStop(0.45, '#8a6a3e');
  bronze.addColorStop(1, '#4b3a24');
  // Campana volcada: boca hacia la derecha.
  ctx.beginPath();
  ctx.moveTo(34, 88);
  ctx.bezierCurveTo(24, 58, 44, 30, 70, 30);
  ctx.bezierCurveTo(86, 30, 96, 34, 108, 30);
  ctx.lineTo(118, 96);
  ctx.bezierCurveTo(100, 92, 90, 98, 74, 102);
  ctx.bezierCurveTo(56, 106, 40, 100, 34, 88);
  ctx.closePath();
  ctx.fillStyle = bronze;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.translate(112, 63);
  ctx.rotate(-0.16);
  ellipse(ctx, 0, 0, 14, 34, '#7c5f37', PALETTE.outline);
  ellipse(ctx, 1, 0, 9, 27, '#1b1512');
  ctx.restore();
  line(ctx, [52, 34], [46, 100], 'rgba(30,22,14,0.55)', 2);
  line(ctx, [96, 33], [100, 92], 'rgba(30,22,14,0.55)', 2);
  line(ctx, [68, 32], [76, 52], '#140f0b', 2.5);
  line(ctx, [76, 52], [68, 66], '#140f0b', 2.5);
  line(ctx, [68, 66], [78, 82], '#140f0b', 2);
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 144, 120, 140, seededRng(23), ['rgba(70,140,120,0.28)', 'rgba(255,230,180,0.1)', 'rgba(10,8,6,0.16)']);
  ctx.globalCompositeOperation = 'source-over';
  fillShape(ctx, [[24, 100], [34, 93], [42, 101], [32, 106]], '#7d6038');
  fillShape(ctx, [[120, 104], [128, 99], [133, 106], [126, 109]], '#66502f');
  return { canvas, anchor };
}

function brazier(lit: boolean): PlaceholderImage {
  const [canvas, ctx] = createCanvas(96, 128);
  const anchor: Point = [48, 112];
  ellipse(ctx, 48, 112, 26, 11, 'rgba(0,0,0,0.35)');
  line(ctx, [30, 112], [40, 84], PALETTE.outline, 7);
  line(ctx, [66, 112], [56, 84], PALETTE.outline, 7);
  line(ctx, [48, 118], [48, 88], PALETTE.outline, 7);
  line(ctx, [30, 112], [40, 84], PALETTE.bronzeDark, 4);
  line(ctx, [66, 112], [56, 84], PALETTE.bronzeDark, 4);
  line(ctx, [48, 118], [48, 88], PALETTE.bronzeDark, 4);
  fillShape(ctx, [[22, 72], [74, 72], [64, 90], [32, 90]], '#7b5d37');
  ellipse(ctx, 48, 72, 27, 11, '#9a7745', PALETTE.outline);
  ellipse(ctx, 48, 73, 21, 7.5, '#1d1a18');
  if (lit) {
    const glow = ctx.createRadialGradient(48, 56, 2, 48, 56, 44);
    glow.addColorStop(0, 'rgba(255,190,100,0.55)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 96, 110);
    fillShape(ctx, [[34, 74], [40, 50], [46, 62], [50, 34], [57, 58], [63, 48], [62, 74], [48, 78]], '#d9772f', null);
    fillShape(ctx, [[40, 74], [46, 58], [50, 66], [53, 50], [57, 74], [48, 77]], '#ffd27d', null);
  } else {
    const rng = seededRng(41);
    for (let i = 0; i < 24; i += 1) {
      ellipse(ctx, 34 + rng() * 28, 70 + rng() * 5, 1.5 + rng() * 3, 1 + rng() * 1.5, rng() > 0.5 ? '#8d8a84' : '#55524e');
    }
  }
  return { canvas, anchor };
}

/** Puerta sellada en el muro norte (la cara baja hacia la derecha, pendiente 0,5). */
function sealedDoor(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(168, 200);
  const anchor: Point = [84, 148];
  const base = (x: number): number => 148 + (x - 84) * 0.5;
  const quad = (x0: number, x1: number, h0: number, h1: number): Point[] => [
    [x0, base(x0) - h0], [x1, base(x1) - h0], [x1, base(x1) - h1], [x0, base(x0) - h1],
  ];
  fillShape(ctx, [...quad(10, 158, 0, 0).slice(0, 2), [158, base(158) - 108], [84, base(84) - 124], [10, base(10) - 108]], '#4b4f59');
  fillShape(ctx, quad(24, 83, 0, 100), '#34281f');
  fillShape(ctx, quad(85, 144, 0, 100), '#2c221b');
  for (const h of [22, 58, 92]) {
    line(ctx, [24, base(24) - h], [144, base(144) - h], PALETTE.bronzeDark, 6);
    for (const x of [30, 56, 76, 92, 116, 138]) ellipse(ctx, x, base(x) - h, 2, 2, PALETTE.bronze);
  }
  line(ctx, [84, base(84)], [84, base(84) - 100], '#0c0a08', 3);
  // Sello de cera y cordones.
  line(ctx, [30, base(30) - 88], [138, base(138) - 30], '#8c2f27', 2.5);
  line(ctx, [30, base(30) - 30], [138, base(138) - 88], '#8c2f27', 2.5);
  ellipse(ctx, 84, base(84) - 60, 13, 14, PALETTE.rust, PALETTE.outline);
  fillShape(ctx, [[80, base(84) - 67], [88, base(84) - 67], [91, base(84) - 53], [77, base(84) - 53]], PALETTE.bronze);
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 168, 200, 180, seededRng(61));
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, anchor };
}

/** Inscripción en el muro oeste (la cara baja hacia la izquierda). */
function inscription(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(96, 140);
  const anchor: Point = [48, 112];
  const base = (x: number): number => 112 - (x - 48) * 0.5;
  const quad: Point[] = [[14, base(14) - 24], [82, base(82) - 24], [82, base(82) - 72], [48, base(48) - 84], [14, base(14) - 72]];
  fillShape(ctx, quad, '#6b6e74');
  const rng = seededRng(77);
  for (let row = 0; row < 5; row += 1) {
    for (let x = 20; x < 76; x += 7) {
      if (rng() < 0.2) continue;
      const y = base(x) - 66 + row * 8;
      line(ctx, [x, y], [x + 4, y - 2 + rng() * 3], '#23242a', 1.6);
    }
  }
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 96, 140, 90, rng);
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, anchor };
}

function rubble(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(72, 44);
  const rng = seededRng(13);
  ellipse(ctx, 36, 30, 28, 9, 'rgba(0,0,0,0.3)');
  for (let i = 0; i < 8; i += 1) {
    const x = 12 + rng() * 44;
    const y = 20 + rng() * 14;
    const s = 4 + rng() * 6;
    fillShape(ctx, [[x, y], [x + s * 0.8, y - s], [x + s * 1.6, y - s * 0.3], [x + s, y + s * 0.4]], rng() > 0.5 ? '#565a64' : '#3d414a');
  }
  return { canvas, anchor: [36, 28] };
}

/** Arco roto suspendido (capa Overhead). No figura en el manifiesto: asset propuesto. */
function overheadArch(): PlaceholderImage {
  const [canvas, ctx] = createCanvas(224, 150);
  const anchor: Point = [112, 140];
  const beam: Point[] = [[4, 74], [26, 56], [76, 40], [112, 36], [150, 40], [196, 58], [218, 78], [204, 86], [178, 70], [150, 60], [126, 62], [112, 54], [98, 60], [70, 58], [40, 70], [18, 88]];
  fillShape(ctx, beam, '#525762', PALETTE.outline, 2);
  line(ctx, [26, 62], [196, 66], 'rgba(12,12,16,0.45)', 2);
  for (const [x, y, length] of [[64, 58, 34], [118, 56, 50], [168, 64, 26]] as const) {
    line(ctx, [x, y], [x + 2, y + length], '#8c2f27', 1.8);
    fillShape(ctx, [[x - 2, y + length], [x + 6, y + length], [x + 9, y + length + 10], [x - 5, y + length + 10]], PALETTE.bronze);
  }
  ctx.globalCompositeOperation = 'source-atop';
  brushStrokes(ctx, 224, 150, 140, seededRng(29));
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, anchor };
}

export const ENVIRONMENT_PLACEHOLDERS: Record<string, () => PlaceholderImage> = {
  env_atrium_floor_intact: () => floorTile('floor_intact'),
  env_atrium_floor_cracked: () => floorTile('floor_cracked'),
  env_atrium_floor_chalk: () => floorTile('floor_chalk'),
  env_atrium_floor_damp: () => floorTile('floor_damp'),
  env_atrium_floor_edge_n: () => floorTile('floor_edge_n'),
  env_atrium_floor_edge_s: () => floorTile('floor_edge_s'),
  env_atrium_floor_edge_e: () => floorTile('floor_edge_e'),
  env_atrium_floor_edge_w: () => floorTile('floor_edge_w'),
  env_atrium_wall_low: () => wallTile(false),
  env_atrium_wall_broken: () => wallTile(true),
  env_atrium_overhead_arch: overheadArch,
  prop_atrium_column_broken: column,
  prop_atrium_broken_bell: brokenBell,
  prop_atrium_brazier: () => brazier(false),
  prop_atrium_checkpoint_brazier_lit: () => brazier(true),
  prop_atrium_sealed_door: sealedDoor,
  prop_atrium_monastery_inscription: inscription,
  prop_atrium_rubble_small: rubble,
};
