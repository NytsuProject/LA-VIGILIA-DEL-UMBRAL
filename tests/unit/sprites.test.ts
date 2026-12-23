/**
 * El código pide fotogramas por nombre: los atlas generados (`npm run sprites`) y el mapa tienen
 * que coincidir con lo que declara `src/animation/spec.ts`.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { frameName, SHEETS, type SheetId } from '../../src/animation/spec';
import { DIRECTIONS8 } from '../../src/world/Direction';

interface Atlas {
  textures: { image: string; frames: { filename: string; sourceSize: { w: number; h: number } }[] }[];
  meta: { clips?: Record<string, number> };
}

const read = (path: string): string => readFileSync(new URL(`../../public/assets/${path}`, import.meta.url), 'utf8');
const atlas = (name: string): Atlas => JSON.parse(read(`sprites/${name}.json`)) as Atlas;
const framesOf = (sheet: Atlas): Map<string, { w: number; h: number }> =>
  new Map(sheet.textures.flatMap((t) => t.frames).map((f) => [f.filename, f.sourceSize]));

describe('atlas generados', () => {
  it.each(Object.keys(SHEETS) as SheetId[])('%s tiene los clips declarados en las 8 direcciones', (id) => {
    const { clips, size } = SHEETS[id];
    const sheet = atlas(id);
    expect(sheet.meta.clips).toEqual(clips);
    const frames = framesOf(sheet);
    for (const [clip, count] of Object.entries(clips)) {
      for (const direction of DIRECTIONS8) {
        for (let index = 0; index < count; index += 1) {
          expect(frames.get(frameName(clip, direction, index)), `${clip} ${direction} ${index}`).toEqual({ w: size, h: size });
        }
      }
    }
  });

  it('la mazmorra tiene las piezas que usan el mapa y la distribución', () => {
    const frames = framesOf(atlas('dungeon'));
    const map = JSON.parse(read('maps/claustro.tmj')) as {
      layers: { objects?: { properties?: { name: string; value: unknown }[] }[] }[];
    };
    const fromMap = map.layers
      .flatMap((layer) => layer.objects ?? [])
      .flatMap((object) => object.properties ?? [])
      .filter((property) => property.name === 'frame')
      .map((property) => String(property.value));
    expect(fromMap.length).toBeGreaterThan(0);
    const fromCode = ['tile_01a', 'tile_01b', 'tile_02a_wall_w', 'tile_02a_wall_n', 'tile_02b_wall_w', 'tile_02b_wall_n', 'tile_02d_wall_w', 'tile_02d_wall_n', 'tile_04a_wall', 'pillar'];
    for (const frame of [...fromMap, ...fromCode]) expect(frames.has(frame), frame).toBe(true);
  });
});
