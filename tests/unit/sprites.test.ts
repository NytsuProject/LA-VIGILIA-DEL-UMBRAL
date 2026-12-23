/**
 * El código pide fotogramas por nombre: los atlas generados (`npm run sprites`) tienen que
 * coincidir con lo que declara `src/animation/spec.ts`.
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

});
