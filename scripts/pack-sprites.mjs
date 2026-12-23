/**
 * Empaqueta el arte usado por el juego en atlas (`public/assets/sprites/`).
 *
 *   npm run sprites
 *
 * Las fuentes (`Personaje/`, `Personaje_2/`, `Escenario_2/`) no se cargan en el navegador: son
 * cientos de hojas con mucho aire. Aquí se recorta cada fotograma a su contenido y solo se
 * incluyen las animaciones que se usan. Si cambia el arte, se vuelve a ejecutar y se guarda el
 * resultado. Las listas de animaciones deben coincidir con `src/animation/spec.ts` (lo
 * comprueba `tests/unit/sprites.test.ts`).
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets');
const OUT = path.join(ASSETS, 'sprites');
const PAGE = 2048;
const PADDING = 2;
/** Alfa por debajo del cual un píxel cuenta como vacío al recortar. */
const EMPTY_ALPHA = 4;

const ACTORS = {
  knight: {
    folder: 'Personaje',
    prefix: 'Knight',
    clips: [
      'Idle', 'Run', 'Walk', 'WalkBack', 'WalkLeft', 'WalkRight', 'StrafeLeft', 'StrafeRight', 'StrafeBack',
      'Attack', 'Kick', 'SpinAttack', 'JumpAttack', 'Slide', 'Block', 'Block2', 'Impact', 'Knock', 'Die',
      'CastSky', 'PowerUp', 'Crouch',
    ],
  },
  greatsword: {
    folder: 'Personaje_2',
    prefix: 'GreatSwordKnight',
    clips: ['2hIdle5', '2hWalk', 'Slash'],
    // El celeste original chirría con la piedra: menos saturado y algo más cálido.
    grade: { saturation: 0.55, tint: [1, 0.96, 0.9] },
  },
};

/**
 * Cada tile de la mazmorra cubre 2 × 2 casillas (así los muros miden 1,5 veces un personaje):
 * los de 512 px se reducen a 256, con buen filtrado.
 */
const TILE_SCALE = 2;
const DUNGEON = path.join(ASSETS, 'Escenario_2', 'Dungeon Pry');
const FLOOR_TILES = ['tile_01a', 'tile_01b', 'tile_01c', 'tile_01d'];
/** Tiles con muro: solo se usa la parte vertical (el suelo lo ponen las losas). */
const WALL_TILES = ['tile_02a', 'tile_02b', 'tile_02c', 'tile_02d', 'tile_02e'];
const CORNER_TILES = ['tile_04a', 'tile_04b'];

const readPng = (file) => PNG.sync.read(readFileSync(file));

/** Copia un rectángulo de una imagen RGBA. */
function crop(image, x, y, w, h) {
  const data = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row += 1) {
    const from = ((y + row) * image.width + x) * 4;
    image.data.copy(data, row * w * 4, from, from + w * 4);
  }
  return { width: w, height: h, data };
}

/** Recorta al contenido. Devuelve la imagen recortada y su posición dentro de la original. */
function trim(image) {
  let minX = image.width;
  let minY = image.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] <= EMPTY_ALPHA) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return { image: crop(image, 0, 0, 1, 1), x: 0, y: 0 };
  return { image: crop(image, minX, minY, maxX - minX + 1, maxY - minY + 1), x: minX, y: minY };
}

/** Reducción por promedio de bloques, con alfa premultiplicado (sin halos en los bordes). */
function shrink(image, factor) {
  const width = Math.floor(image.width / factor);
  const height = Math.floor(image.height / factor);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < factor; dy += 1) {
        for (let dx = 0; dx < factor; dx += 1) {
          const i = ((y * factor + dy) * image.width + x * factor + dx) * 4;
          const alpha = image.data[i + 3];
          r += image.data[i] * alpha;
          g += image.data[i + 1] * alpha;
          b += image.data[i + 2] * alpha;
          a += alpha;
        }
      }
      const o = (y * width + x) * 4;
      if (a > 0) {
        data[o] = Math.round(r / a);
        data[o + 1] = Math.round(g / a);
        data[o + 2] = Math.round(b / a);
        data[o + 3] = Math.round(a / (factor * factor));
      }
    }
  }
  return { width, height, data };
}

/** Deja visibles solo los píxeles que cumplen `keep` (coordenadas de la imagen). */
function mask(image, keep) {
  const data = Buffer.from(image.data);
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) if (!keep(x + 0.5, y + 0.5)) data[(y * image.width + x) * 4 + 3] = 0;
  }
  return { width: image.width, height: image.height, data };
}

function mirror(image) {
  const data = Buffer.alloc(image.data.length);
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const from = (y * image.width + x) * 4;
      image.data.copy(data, (y * image.width + image.width - 1 - x) * 4, from, from + 4);
    }
  }
  return { width: image.width, height: image.height, data };
}

/** Un fotograma de atlas a partir de una imagen de tamaño `source`. */
function frameOf(name, image) {
  const trimmed = trim(image);
  return { name, image: trimmed.image, offset: { x: trimmed.x, y: trimmed.y }, source: { w: image.width, h: image.height } };
}

/** Coloca los fotogramas en estanterías (de más altos a más bajos) repartidos en páginas. */
function pack(frames) {
  const order = [...frames].sort((a, b) => b.image.height - a.image.height || b.image.width - a.image.width || a.name.localeCompare(b.name));
  const pages = [];
  let page = null;
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const frame of order) {
    const { width, height } = frame.image;
    if (width > PAGE || height > PAGE) throw new Error(`Fotograma demasiado grande: ${frame.name}`);
    if (page && x + width > PAGE) {
      x = 0;
      y += shelf + PADDING;
      shelf = 0;
    }
    if (!page || y + height > PAGE) {
      page = { frames: [], width: 0, height: 0 };
      pages.push(page);
      x = 0;
      y = 0;
      shelf = 0;
    }
    page.frames.push({ ...frame, x, y });
    page.width = Math.max(page.width, x + width);
    page.height = Math.max(page.height, y + height);
    shelf = Math.max(shelf, height);
    x += width + PADDING;
  }
  return pages;
}

/** Escribe el atlas en formato «multiatlas» de TexturePacker (el que entiende Phaser). */
function writeAtlas(name, frames, meta) {
  const textures = pack(frames).map((page, index) => {
    const png = new PNG({ width: page.width, height: page.height });
    png.data.fill(0);
    for (const frame of page.frames) {
      const { width, height, data } = frame.image;
      for (let row = 0; row < height; row += 1) {
        data.copy(png.data, ((frame.y + row) * page.width + frame.x) * 4, row * width * 4, (row + 1) * width * 4);
      }
    }
    const image = `${name}-${index}.png`;
    writeFileSync(path.join(OUT, image), PNG.sync.write(png, { deflateLevel: 9 }));
    const entries = page.frames
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
      .map((frame) => ({
        filename: frame.name,
        rotated: false,
        trimmed: true,
        sourceSize: frame.source,
        spriteSourceSize: { ...frame.offset, w: frame.image.width, h: frame.image.height },
        frame: { x: frame.x, y: frame.y, w: frame.image.width, h: frame.image.height },
      }));
    return { image, format: 'RGBA8888', size: { w: page.width, h: page.height }, scale: 1, frames: entries };
  });
  writeFileSync(path.join(OUT, `${name}.json`), `${JSON.stringify({ textures, meta })}\n`);
  console.log(`${name}: ${frames.length} fotogramas en ${textures.length} página(s)`);
}

/** Ajuste de color en el sitio (no toca la transparencia). */
function regrade(image, { saturation, tint }) {
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    for (let c = 0; c < 3; c += 1) data[i + c] = Math.min(255, Math.round((luma + (data[i + c] - luma) * saturation) * tint[c]));
  }
  return image;
}

function packActor(name, { folder, prefix, clips, grade }) {
  const frames = [];
  const counts = {};
  for (const clip of clips) {
    for (let dir = 1; dir <= 8; dir += 1) {
      const base = path.join(ASSETS, folder, clip, `${prefix}_${clip}_dir${dir}`);
      const sheet = grade ? regrade(readPng(`${base}.png`), grade) : readPng(`${base}.png`);
      const { frames: cells } = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
      if (counts[clip] !== undefined && counts[clip] !== cells.length) throw new Error(`${clip}: fotogramas distintos según la dirección`);
      counts[clip] = cells.length;
      cells.forEach(({ frame }, index) => {
        frames.push(frameOf(`${clip}/${dir}/${index}`, crop(sheet, frame.x, frame.y, frame.w, frame.h)));
      });
    }
  }
  writeAtlas(name, frames, { clips: counts });
}

function packDungeon() {
  const tile = (name) => readPng(path.join(DUNGEON, 'Tiles', `${name}.png`));
  const small = (image) => shrink(image, TILE_SCALE);
  const frames = FLOOR_TILES.map((name) => frameOf(name, small(tile(name))));

  // Base del muro en el tile de 512 px: paralela al borde del rombo y algo por dentro de la casilla.
  // Pasada la esquina superior solo queda la pilastra.
  const westWall = (x, y) => (x <= 256 ? y <= 414 - x / 2 : x <= 290 && y <= 300);
  const cornerWall = (x, y) => y <= 414 - Math.min(x, 512 - x) / 2;
  for (const name of WALL_TILES) {
    const wall = small(mask(tile(name), westWall));
    frames.push(frameOf(`${name}_wall_w`, wall), frameOf(`${name}_wall_n`, mirror(wall)));
  }
  for (const name of CORNER_TILES) frames.push(frameOf(`${name}_wall`, small(mask(tile(name), cornerWall))));
  // La pilastra del tile de columna, suelta, para usarla como pilar exento.
  frames.push(frameOf('pillar', small(mask(tile('tile_03a'), (x, y) => x >= 222 && x <= 292 && y < 300))));

  const placeables = path.join(DUNGEON, 'Placeables');
  for (const file of readdirSync(placeables).filter((entry) => entry.endsWith('.png')).sort()) {
    frames.push(frameOf(file.replace('.png', ''), small(readPng(path.join(placeables, file)))));
  }
  writeAtlas('dungeon', frames, {});
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [name, actor] of Object.entries(ACTORS)) packActor(name, actor);
packDungeon();
