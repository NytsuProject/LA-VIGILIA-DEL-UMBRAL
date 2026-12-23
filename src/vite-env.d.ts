/// <reference types="vite/client" />

declare module 'virtual:asset-index' {
  /** Rutas relativas a public/assets de todos los archivos reales presentes. */
  const files: readonly string[];
  export default files;
}

/** Manija de QA (?qa=1 o ?bot=): solo lectura, para las pruebas e2e. */
interface LvduQaHandle {
  /** Para avanzar fotogramas a mano en capturas (game.loop.sleep + game.step). */
  readonly game: import('phaser').Game;
  readonly sim: import('./sim/ArenaSim').ArenaSim;
  readonly paused: boolean;
  readonly debug: boolean;
  readonly sounds: readonly string[];
  /** Música pedida y sonando, y archivos de audio ya descodificados. */
  audio(): { state: string; playing: string[]; loaded: string[] };
  fps(): number;
}

interface Window {
  __lvdu?: LvduQaHandle;
}
