/**
 * Carga el mapa y los PNG finales presentes en public/assets; genera placeholders para el resto.
 * Cualquier asset roto o dato inválido se muestra en pantalla como error de desarrollo.
 */
import Phaser from 'phaser';
import assetIndex from 'virtual:asset-index';
import { assetUrl, imageKey } from '../app/assets';
import { GAME_HEIGHT, GAME_WIDTH, MAP_KEY, MAP_PATH } from '../app/constants';
import { getServices } from '../app/services';
import { CHALK_WARDEN_DATA, PLAYER_DATA, validateBalance } from '../data';
import { createCharacterAtlas, createEnvironmentTextures, createFxTextures, createUiAndVfxTextures } from '../render/textures';
import { createEscenarioArt } from '../render/textures/escenarioArt';
import { parseTiledMap, type ArenaModel } from '../world/TilemapLoader';

export class PreloadScene extends Phaser.Scene {
  private readonly errors: string[] = [];

  constructor() {
    super('Preload');
  }

  preload(): void {
    this.errors.length = 0;
    const text = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Cargando el Atrio…', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#d6ccb4' })
      .setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => text.setText(`Cargando el Atrio… ${Math.round(value * 100)} %`));
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      this.errors.push(`No se pudo cargar "${file.key}" (${String(file.url)})`);
    });

    this.load.json(MAP_KEY, assetUrl(MAP_PATH));
    for (const path of assetIndex) {
      if (/\.(png|webp|jpg)$/i.test(path)) this.load.image(imageKey(path), assetUrl(path));
    }
  }

  create(): void {
    const services = getServices(this);
    let arena: ArenaModel | undefined;
    try {
      this.errors.push(...validateBalance(PLAYER_DATA, CHALK_WARDEN_DATA));
      createCharacterAtlas(this, 'watcher');
      createCharacterAtlas(this, 'chalkwarden');
      const origins = createEnvironmentTextures(this);
      const pngs = assetIndex.filter((path) => /\.(png|webp|jpg)$/i.test(path));
      services.escenario = createEscenarioArt(this, origins, new Set(pngs.map(imageKey)));
      services.origins = origins;
      createUiAndVfxTextures(this);
      createFxTextures(this, GAME_WIDTH, GAME_HEIGHT);

      const map = this.cache.json.get(MAP_KEY) as unknown;
      if (!map) throw new Error(`Falta el mapa ${MAP_PATH}`);
      arena = parseTiledMap(map);
      const used = [...arena.ground, ...arena.decor, ...arena.walls, ...arena.props, ...arena.overhead].map((item) => item.key);
      for (const key of new Set(used)) {
        if (!this.textures.exists(key)) this.errors.push(`Falta el asset "${key}" usado por el mapa (sin PNG ni placeholder)`);
      }
    } catch (error) {
      this.errors.push(error instanceof Error ? error.message : String(error));
    }

    if (this.errors.length > 0 || !arena) {
      this.showErrors();
      return;
    }
    services.arena = arena;
    this.scene.start(services.params.bot ? 'Arena' : 'Menu');
  }

  private showErrors(): void {
    for (const error of this.errors) console.error(`[assets] ${error}`);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1a0b0b).setOrigin(0);
    this.add.text(48, 48, `ERROR DE ASSETS O DATOS\n\n${this.errors.join('\n')}`, {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ffd5cc',
      wordWrap: { width: GAME_WIDTH - 96 },
    });
  }
}
