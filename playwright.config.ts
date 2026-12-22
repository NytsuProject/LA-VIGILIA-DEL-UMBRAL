/**
 * e2e sobre el build de producción, servido desde una subruta (requisito del handoff).
 *
 * Normalmente basta `npx playwright install chromium`. Para usar otro Chromium:
 * CHROMIUM_PATH=/ruta/al/binario y, si hace falta, CHROMIUM_ARGS="--flag1 --flag2".
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;
const BASE_PATH = '/vigilia/';
const BASE_URL = `http://127.0.0.1:${PORT}${BASE_PATH}`;
const extraArgs = process.env.CHROMIUM_ARGS?.split(/\s+/).filter(Boolean) ?? [];

export default defineConfig({
  testDir: 'tests/e2e',
  // Sin GPU el render es lento; la simulación sigue en tiempo real, pero conviene margen.
  timeout: 120_000,
  expect: { timeout: 60_000 },
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 720 },
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      // Permite WebGL por software en máquinas sin GPU (CI).
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...extraArgs],
    },
  },
  webServer: {
    command: `npm run build && npx vite preview --base ${BASE_PATH} --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
