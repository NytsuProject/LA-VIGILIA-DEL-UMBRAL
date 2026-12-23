/**
 * Arranque, menú y combate esencial en un navegador real. Lee el estado de la simulación a
 * través de window.__lvdu (?qa=1 o ?bot=) y espera por estado, nunca por tiempo de pared.
 */
import { expect, test, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';

/** Errores de consola, excepciones y respuestas fallidas (p. ej. rutas rotas en la subruta). */
function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('requestfailed', (request) => problems.push(`${request.failure()?.errorText} ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });
  return problems;
}

const sim = (page: Page) =>
  page.evaluate(() => {
    const handle = window.__lvdu;
    if (!handle) return null;
    const { sim: s } = handle;
    return {
      time: s.timeMs,
      status: s.status,
      hp: s.player.health.current,
      wardenHp: s.warden.health.current,
      pos: { ...s.player.pos },
      facing: { ...s.player.facing },
      state: s.player.state,
      paused: handle.paused,
    };
  });

/**
 * La pelea completa dura unos 3 min; para probar el flujo de victoria se recorta la vida del jefe
 * con el gancho de QA (el cambio de fase sigue ocurriendo porque queda por debajo de la mitad).
 */
const weakenWarden = (page: Page, hp: number) =>
  page.evaluate((target) => {
    const { health } = window.__lvdu!.sim.warden;
    health.damage(health.current - target);
  }, hp);

/** Confirma "Comenzar vigilia" en el menú y espera a que arranque. Por defecto, ante el jefe. */
async function enterFromMenu(page: Page, url = './?qa=1&start=boss'): Promise<void> {
  await page.goto(url);
  await expect(page.locator('canvas')).toBeVisible();
  await expect
    .poll(
      async () => {
        if (await sim(page)) return true;
        await page.keyboard.press('Enter');
        return false;
      },
      { intervals: [1000] },
    )
    .toBe(true);
}

test('arranca en una subruta, entra desde el menú y responde al teclado', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page);
  await expect.poll(async () => (await sim(page))?.time ?? 0).toBeGreaterThan(200);
  const before = (await sim(page))!;
  expect(before).toMatchObject({ status: 'fighting', hp: 100, wardenHp: 900 });

  // W (arriba en pantalla) lleva hacia el norte del mundo.
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await sim(page))!.pos.y).toBeLessThan(before.pos.y - 40);
  await page.keyboard.up('KeyW');

  expect(page.url()).toContain('/vigilia/');
  expect(problems).toEqual([]);
});

test('J, K, ratón, Espacio y F ejecutan ataques, esquiva y guardia', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page);
  const canvas = page.locator('canvas');
  const heard = (id: string) => page.evaluate((cue) => window.__lvdu!.sounds.filter((entry) => entry === cue).length, id);
  const state = async () => (await sim(page))!.state;

  const actions: [() => Promise<void>, string, number][] = [
    [() => page.keyboard.press('KeyJ'), 'sword_light', 1],
    [() => page.keyboard.press('KeyK'), 'sword_heavy', 1],
    [() => canvas.click(), 'sword_light', 2],
    [() => canvas.click({ button: 'right' }), 'sword_heavy', 2],
    [() => page.keyboard.press('Space'), 'dodge', 1],
  ];
  for (const [act, cue, times] of actions) {
    await expect.poll(state).toBe('Idle');
    await act();
    await expect.poll(() => heard(cue)).toBe(times);
  }

  await expect.poll(state).toBe('Idle');
  await page.keyboard.down('KeyF');
  await expect.poll(state).toBe('Guard');
  await page.keyboard.up('KeyF');
  await expect.poll(state).toBe('Idle');
  expect(problems).toEqual([]);
});

test('el Vigía mira al cursor mientras WASD lo mueve, y el golpe sale hacia allí', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page);
  const box = (await page.locator('canvas').boundingBox())!;
  const moveMouse = (x: number) => page.mouse.move(box.x + (x / 1280) * box.width, box.y + box.height / 2);
  /** Dirección a la que mira, en pantalla (misma proyección 2:1 del juego). */
  const screenFacing = async () => {
    const { facing } = (await sim(page))!;
    return { x: facing.x - facing.y, y: (facing.x + facing.y) / 2 };
  };
  const looks = (sign: 1 | -1) => async () => {
    const f = await screenFacing();
    return f.x * sign > Math.abs(f.y);
  };

  await moveMouse(1270);
  await expect.poll(looks(1)).toBe(true);
  const before = (await sim(page))!.pos;
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await sim(page))!.pos.y).toBeLessThan(before.y - 40);
  expect(await looks(1)()).toBe(true);
  await page.keyboard.up('KeyW');

  await moveMouse(10);
  await expect.poll(looks(-1)).toBe(true);
  await expect.poll(async () => (await sim(page))!.state).toBe('Idle');
  await page.keyboard.press('KeyJ');
  await expect.poll(async () => (await sim(page))!.state).toBe('LightAttack');
  expect(await looks(-1)()).toBe(true);
  expect(problems).toEqual([]);
});

test('la barra del jefe aparece sin fijar objetivo, anuncia la segunda fase y se retira al vencer', async ({ page }) => {
  const bossName = () =>
    page.evaluate(() => {
      const ui = window.__lvdu!.game.scene.getScene('UI') as unknown as { boss: { name: { text: string } } };
      return ui.boss.name.text;
    });
  const bossBar = () =>
    page.evaluate(() => {
      const ui = window.__lvdu!.game.scene.getScene('UI') as unknown as { boss: { container: { visible: boolean } } };
      return ui.boss.container.visible;
    });

  await page.goto('./?bot=parrier&seed=3');
  await expect.poll(async () => (await sim(page))?.time ?? 0).toBeGreaterThan(0);
  expect(await bossBar()).toBe(false);
  await expect.poll(bossBar).toBe(true);
  expect(await bossName()).toBe('Custodio de Cal');
  await weakenWarden(page, 240);
  await expect.poll(bossName, { timeout: 90_000 }).toContain('Despertar');
  await expect.poll(async () => (await sim(page))!.status, { timeout: 90_000 }).toBe('won');
  await expect.poll(bossBar).toBe(false);
});

test('Shift corre, Tab no roba el foco y perder el foco no deja teclas pegadas', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page);
  const info = () =>
    page.evaluate(() => {
      const { sim: s, paused } = window.__lvdu!;
      return { state: s.player.state, stamina: s.player.stamina.current, paused };
    });

  await page.keyboard.press('Tab');
  // El foco sigue en el juego: la siguiente tecla llega.
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyS');
  await expect.poll(async () => (await info()).state).toBe('Sprint');
  await expect.poll(async () => (await info()).stamina).toBeLessThan(100);

  // Pérdida de foco con Shift y S pulsadas: pausa y suelta todo.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect.poll(async () => (await info()).paused).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await info()).paused).toBe(false);
  await expect.poll(async () => (await info()).state).toBe('Idle');
  await page.keyboard.up('KeyS');
  await page.keyboard.up('ShiftLeft');
  expect(problems).toEqual([]);
});

test('Esc pausa la simulación y la reanuda', async ({ page }) => {
  await enterFromMenu(page);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await sim(page))!.paused).toBe(true);
  const frozen = (await sim(page))!.time;
  await page.waitForTimeout(800);
  expect((await sim(page))!.time).toBe(frozen);

  await page.keyboard.press('Escape');
  await expect.poll(async () => (await sim(page))!.time).toBeGreaterThan(frozen);
});

test('combate esencial: el parry derrota al Custodio', async ({ page }) => {
  const problems = collectProblems(page);
  await page.goto('./?bot=parrier&seed=3');
  await expect.poll(async () => (await sim(page))?.time ?? 0).toBeGreaterThan(0);
  await weakenWarden(page, 240);
  await expect.poll(async () => (await sim(page))?.status, { timeout: 90_000 }).toBe('won');
  expect((await sim(page))!.hp).toBeGreaterThan(0);
  const sounds = await page.evaluate(() => [...window.__lvdu!.sounds]);
  expect(sounds).toEqual(expect.arrayContaining(['alert', 'boss_intro', 'phase_shift', 'parry', 'boss_death', 'boss_victory']));
  // Qué ataques salen depende del sorteo de patrones; lo que no puede faltar es que suenen distintos.
  expect(new Set(sounds.filter((cue) => cue.startsWith('enemy_telegraph_'))).size).toBeGreaterThan(1);

  // Enter en el cartel de victoria vuelve a empezar.
  await expect
    .poll(
      async () => {
        await page.keyboard.press('Enter');
        return (await sim(page))!.status;
      },
      { intervals: [500] },
    )
    .toBe('fighting');
  expect(problems).toEqual([]);
});

test('audio: se cargan todos los sonidos y la música sigue el combate', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page);
  const files = readdirSync('public/assets/audio').filter((name) => /^aud_sound_.+\.(ogg|mp3|wav)$/i.test(name));
  const audio = () => page.evaluate(() => window.__lvdu!.audio());
  await expect.poll(async () => (await audio()).loaded.length, { timeout: 90_000 }).toBe(files.length);
  await expect.poll(audio).toMatchObject({ state: 'atrium', playing: ['music_atrium'] });

  // Acercarse despierta al Custodio: entra la música de la primera fase.
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await audio()).state).toBe('phase1');
  await page.keyboard.up('KeyW');
  await expect.poll(async () => (await audio()).playing).toEqual(['music_boss_phase1']);

  // Por debajo de la mitad de vida llegan la segunda pista y el ambiente.
  await weakenWarden(page, 300);
  await expect.poll(async () => (await audio()).playing).toEqual(['music_boss_phase2', 'boss_phase2_ambience']);
  expect(problems).toEqual([]);
});

test('morir muestra la pantalla de caída y reintentar deja un estado válido', async ({ page }) => {
  await page.goto('./?bot=idle&seed=2');
  await expect.poll(async () => (await sim(page))?.status, { timeout: 90_000 }).toBe('lost');
  // Enter confirma "Reintentar" en cuanto aparece la pantalla de muerte.
  await expect
    .poll(
      async () => {
        await page.keyboard.press('Enter');
        return (await sim(page))!.status;
      },
      { intervals: [500] },
    )
    .toBe('fighting');
  expect((await sim(page))!).toMatchObject({ hp: 100, wardenHp: 900 });
});

/** Lleva al Vigía junto a un objeto del mapa (gancho de QA): así no hay que recorrerlo andando. */
const teleport = (page: Page, target: 'plaque' | 'relic' | 'lever' | 'brazier' | 'boss') =>
  page.evaluate((key) => {
    const { sim: s } = window.__lvdu!;
    const { arena } = s;
    const beside = (at: { x: number; y: number }, dx: number, dy: number) => ({ x: at.x + dx, y: at.y + dy });
    const spots = {
      plaque: () => beside(arena.plaques.find((p) => p.id === 'porteria')!.world, 60, 0),
      relic: () => beside(arena.relics.find((r) => r.reward === 'vial')!.world, -60, 0),
      lever: () => beside(arena.shortcuts[0]!.lever, 0, -50),
      brazier: () => beside(arena.brazier!, 0, 50),
      // Ante el jefe: a media distancia entre la entrada de su sala y él, donde ya te ve.
      boss: () => ({ x: (arena.bossEntry!.x + arena.enemySpawn.x) / 2, y: (arena.bossEntry!.y + arena.enemySpawn.y) / 2 }),
    };
    s.player.pos = spots[key]();
    s.player.prevPos = s.player.pos;
  }, target);

const exploration = (page: Page) =>
  page.evaluate(() => {
    const { sim: s, game } = window.__lvdu!;
    const ui = game.scene.getScene('UI') as unknown as { plaque?: { visible: boolean } };
    return {
      y: s.player.pos.y,
      atSpawn: Math.hypot(s.player.pos.x - s.arena.playerSpawn.x, s.player.pos.y - s.arena.playerSpawn.y) < 4,
      minions: s.enemies.filter((enemy) => !enemy.isBoss && !enemy.isDead).length,
      boss: s.warden.state,
      gate: s.gateClosed,
      rested: s.progress.rested,
      shortcuts: s.progress.shortcuts.length,
      reading: ui.plaque?.visible ?? false,
      vials: s.player.vialCharges,
      maxVials: s.player.maxVials,
    };
  });

test('la exploración: inscripción, reliquia, atajo, brasero y el portón del jefe', async ({ page }) => {
  const problems = collectProblems(page);
  await enterFromMenu(page, './?qa=1');
  const start = await exploration(page);
  expect(start).toMatchObject({ atSpawn: true, minions: 5, boss: 'Dormant', gate: false, rested: false, shortcuts: 0 });
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await exploration(page)).y).toBeLessThan(start.y - 60);
  await page.keyboard.up('KeyW');

  await teleport(page, 'plaque');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await exploration(page)).reading).toBe(true);

  // Los guardias se apartan (el Guardián Mayor no: queda lejos): aquí se comprueban los objetos,
  // el combate ya lo cubren los demás.
  await page.evaluate(() => {
    for (const enemy of window.__lvdu!.sim.enemies) if (enemy.data.rank === 'normal') enemy.health.damage(enemy.health.current);
  });
  await teleport(page, 'relic');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await exploration(page)).maxVials).toBe(start.maxVials + 1);
  // Al alejarse, la inscripción se cierra.
  await expect.poll(async () => (await exploration(page)).reading).toBe(false);
  await teleport(page, 'lever');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await exploration(page)).shortcuts).toBe(1);
  await teleport(page, 'brazier');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await exploration(page)).rested).toBe(true);
  // Descansar repone a los guardias y rellena los viales.
  expect(await exploration(page)).toMatchObject({ minions: 5, vials: start.maxVials + 1 });

  await teleport(page, 'boss');
  await expect.poll(async () => (await exploration(page)).gate).toBe(true);
  expect((await exploration(page)).boss).not.toBe('Dormant');
  expect(problems).toEqual([]);
});
