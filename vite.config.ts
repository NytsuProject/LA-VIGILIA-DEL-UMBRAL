import { defineConfig } from 'vite';
import { assetIndexPlugin } from './scripts/vite-plugin-asset-index.ts';

// base './' => el build estático funciona desde cualquier subruta (requisito del handoff).
const allowedHosts = ['.e2b.app'];

export default defineConfig({
  base: './',
  plugins: [
    assetIndexPlugin('public/assets', {
      // Hojas originales: el juego usa los atlas de `sprites/` (npm run sprites).
      sources: ['Personaje', 'Personaje_2', 'Escenario_2', 'Mas recursos'],
      explicit: ['sprites'],
    }),
  ],
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true, allowedHosts },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
