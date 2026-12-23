/**
 * Genera placeholders solo para los assets de entorno y HUD que no existan en public/assets.
 * Las claves siguen el manifiesto, por lo que el arte final los sustituye sin tocar código.
 */
import type Phaser from 'phaser';
import { createCanvas } from './canvas';
import { ENVIRONMENT_PLACEHOLDERS } from './environmentArt';
import { UI_PLACEHOLDERS } from './uiArt';
import { VFX_PLACEHOLDERS } from './vfxArt';

/**
 * Un PNG final puede llegar a cualquier resolución: se reescala una vez al ancho de su
 * placeholder (conservando la proporción), así tamaño y pivote coinciden sin tocar código.
 */
function addPlaceholderOrFit(scene: Phaser.Scene, key: string, placeholder: HTMLCanvasElement): void {
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, placeholder);
    return;
  }
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  if (source.width === placeholder.width) return;
  const [canvas, ctx] = createCanvas(placeholder.width, Math.round((source.height * placeholder.width) / source.width));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

/** Origen normalizado de cada imagen de entorno (pie/base sobre el suelo). */
export function createEnvironmentTextures(scene: Phaser.Scene): Map<string, { originX: number; originY: number }> {
  const origins = new Map<string, { originX: number; originY: number }>();
  for (const [key, make] of Object.entries(ENVIRONMENT_PLACEHOLDERS)) {
    const image = make();
    origins.set(key, { originX: image.anchor[0] / image.canvas.width, originY: image.anchor[1] / image.canvas.height });
    addPlaceholderOrFit(scene, key, image.canvas);
  }
  return origins;
}

/** VFX y marcos de HUD que falten en public/assets. */
export function createUiAndVfxTextures(scene: Phaser.Scene): void {
  for (const [key, make] of Object.entries({ ...VFX_PLACEHOLDERS, ...UI_PLACEHOLDERS })) {
    addPlaceholderOrFit(scene, key, make());
  }
}

/** Viñeta de daño y halo suave para luces. */
export function createFxTextures(scene: Phaser.Scene, width: number, height: number): void {
  if (!scene.textures.exists('fx_vignette')) {
    const [canvas, ctx] = createCanvas(width, height);
    const gradient = ctx.createRadialGradient(width / 2, height / 2, height * 0.32, width / 2, height / 2, width * 0.62);
    gradient.addColorStop(0, 'rgba(150,30,20,0)');
    gradient.addColorStop(1, 'rgba(150,30,20,0.85)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    scene.textures.addCanvas('fx_vignette', canvas);
  }
  if (!scene.textures.exists('fx_glow')) {
    const [canvas, ctx] = createCanvas(128, 128);
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,230,190,0.9)');
    gradient.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    scene.textures.addCanvas('fx_glow', canvas);
  }
}
