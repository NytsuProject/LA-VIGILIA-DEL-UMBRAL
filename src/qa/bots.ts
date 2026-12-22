/**
 * Pilotos automáticos para repetir encuentros (pruebas headless y `?bot=` en el navegador).
 * Solo producen InputFrame: juegan con las mismas reglas que un jugador.
 */
import { distance, normalize, sub, type Vec2 } from '../core/math';
import { createRng } from '../core/rng';
import type { ButtonAction, InputFrame } from '../input/InputMap';
import type { ArenaSim } from '../sim/ArenaSim';
import { steerTowards } from '../ai/steering';
import { worldToScreen } from '../world/IsometricCoordinates';

export const BOT_STYLES = ['aggressive', 'dodger', 'parrier', 'turtle', 'idle'] as const;
export type BotStyle = (typeof BOT_STYLES)[number];

export const isBotStyle = (value: string): value is BotStyle => (BOT_STYLES as readonly string[]).includes(value);

export type Bot = (sim: ArenaSim) => InputFrame;

const screenDirection = (worldDirection: Vec2): Vec2 => normalize(worldToScreen(worldDirection));
const STOP: Vec2 = { x: 0, y: 0 };

export function createBot(style: BotStyle, seed = 7): Bot {
  const rng = createRng(seed);
  let respondedSwing = -1;
  let nextPressAt = 0;

  return (sim) => {
    const pressed: ButtonAction[] = [];
    let move: Vec2 = STOP;
    let guardHeld = false;
    const { player, warden } = sim;
    if (sim.status !== 'fighting') return { move, guardHeld, pressed };

    const approach = (): void => {
      move = screenDirection(steerTowards(player.pos, warden.pos, player.data.radius, sim.arena.obstacles));
    };
    // El jugador empieza fuera del radio de detección: todos se acercan hasta despertarlo.
    if (warden.state === 'Dormant') {
      approach();
      return { move, guardHeld, pressed };
    }
    if (style === 'idle') return { move, guardHeld, pressed };

    const dist = distance(player.pos, warden.pos);
    const toWarden = sub(warden.pos, player.pos);
    const press = (action: ButtonAction, cooldownMs = 120): void => {
      if (sim.timeMs < nextPressAt) return;
      pressed.push(action);
      nextPressAt = sim.timeMs + cooldownMs;
      // Reapunta al atacar, como haría un jugador sin objetivo fijado.
      if (action === 'light' || action === 'heavy') move = screenDirection(toWarden);
    };
    const attack = warden.currentAttack;
    const swingId = warden.attack?.swing.id ?? -1;
    const msToImpact = attack && warden.state === 'Telegraph' ? attack.telegraphMs - warden.stateTime : null;
    const punishable = warden.state === 'Recovery' || warden.state === 'Stagger' || warden.state === 'Hitstun';
    // Ventana segura para comprometer un ataque: no hay nada anunciado ni a punto de anunciarse.
    const exposed = warden.state === 'Recovery' || warden.state === 'Reposition' || warden.state === 'Stagger';

    switch (style) {
      case 'turtle':
        guardHeld = true;
        break;

      case 'aggressive':
        if (dist > 84) approach();
        else if (player.stamina.current >= 40) press(rng() < 0.25 ? 'heavy' : 'light', 300);
        break;

      case 'dodger':
        // Pulsa justo antes del impacto para que los 120 ms de i-frames cubran la ventana activa.
        if (msToImpact !== null && msToImpact <= (warden.attack?.id === 'slash' ? 5 : 10) && respondedSwing !== swingId) {
          respondedSwing = swingId;
          pressed.push('dodge');
          // Atrás ante el corte ancho; de lado ante la estocada estrecha.
          const away = warden.attack?.id === 'slash';
          move = screenDirection(away ? { x: -toWarden.x, y: -toWarden.y } : { x: -toWarden.y, y: toWarden.x });
        } else if (exposed) {
          if (dist > 90) approach();
          // Reserva Aliento para la siguiente esquiva.
          else if (player.stamina.current >= player.data.dodge.staminaCost + 14) press('light', 200);
        } else if (dist > 110 && warden.state !== 'Telegraph') {
          approach();
        }
        break;

      case 'parrier':
        if (msToImpact !== null && msToImpact <= 50 && respondedSwing !== swingId) {
          respondedSwing = swingId;
          pressed.push('guard');
          guardHeld = true;
        } else if (respondedSwing === swingId && warden.state === 'Telegraph') {
          guardHeld = true;
        } else if (punishable) {
          if (dist > 90) approach();
          else press(player.stamina.current >= 40 ? 'heavy' : 'light', 250);
        } else if (dist > 100 && warden.state !== 'Telegraph' && warden.state !== 'Attack') {
          approach();
        }
        break;
    }

    // Curarse si está herido y el enemigo no amenaza.
    if (player.health.current <= 45 && player.vialCharges > 0 && dist > 200 && msToImpact === null) press('vial', 900);
    if (player.echo >= player.data.tanido.cost && dist < 120) press('tanido', 600);
    return { move, guardHeld, pressed };
  };
}
