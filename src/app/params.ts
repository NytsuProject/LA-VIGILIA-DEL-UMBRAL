/** Parámetros de URL para pruebas: ?bot=parrier&seed=3&debug=1&qa=1 */
import { isBotStyle, type BotStyle } from '../qa/bots';

export interface LaunchParams {
  /** Piloto automático (salta el menú). */
  bot: BotStyle | null;
  seed: number;
  debug: boolean;
  /** Expone window.__lvdu para las pruebas e2e. */
  qa: boolean;
}

export function parseParams(search: string): LaunchParams {
  const query = new URLSearchParams(search);
  const bot = query.get('bot');
  const seed = Number.parseInt(query.get('seed') ?? '', 10);
  return {
    bot: bot && isBotStyle(bot) ? bot : null,
    seed: Number.isFinite(seed) ? seed : 1,
    debug: query.get('debug') === '1',
    qa: query.get('qa') === '1' || bot !== null,
  };
}
