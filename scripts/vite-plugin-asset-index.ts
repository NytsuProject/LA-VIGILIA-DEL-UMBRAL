import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:asset-index';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

function listFiles(root: string, dir = root): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return listFiles(root, full);
    return name.startsWith('.') ? [] : [path.relative(root, full).split(path.sep).join('/')];
  });
}

/**
 * Expone la lista de archivos reales de public/assets como módulo virtual.
 * Así el juego carga el PNG/audio final si existe y genera un placeholder si no,
 * sin peticiones 404 y sin tocar código al añadir arte.
 */
export function assetIndexPlugin(assetsDir: string): Plugin {
  let root = path.resolve(assetsDir);
  return {
    name: 'lvdu-asset-index',
    configResolved(config) {
      root = path.resolve(config.root, assetsDir);
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      return id === RESOLVED_ID ? `export default ${JSON.stringify(listFiles(root))};` : null;
    },
    configureServer(server) {
      const refresh = (file: string): void => {
        if (!file.startsWith(root)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(root);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}
