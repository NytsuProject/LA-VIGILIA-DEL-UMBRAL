/**
 * Pilotos automáticos para repetir encuentros (pruebas headless y `?bot=` en el navegador).
 * Solo producen InputFrame: juegan con las mismas reglas que un jugador (apuntan con el
 * "cursor" al Custodio).
 */
import { add, clamp, cross, distance, dot, fromAngle, length, normalize, scale, sub, type Vec2 } from '../core/math';
import { hitboxOverlaps, type Hitbox } from '../combat/Hitbox';
import { createRng } from '../core/rng';
import type { ButtonAction, InputFrame } from '../input/InputMap';
import type { ArenaSim } from '../sim/ArenaSim';
import { steerTowards } from '../ai/steering';
import { resolveCircle } from '../world/CollisionLayer';
import { worldToScreen } from '../world/IsometricCoordinates';

export const BOT_STYLES = [
  'aggressive',
  'dodger',
  'parrier',
  'turtle',
  'idle',
  // Estrategias a vigilar: moverse sin usar defensas (castigando las recuperaciones) o pegarse al jefe.
  'walker',
  'circler_cw',
  'circler_ccw',
  'hugger',
  'punisher',
  // Jugador competente con reflejos humanos: percibe los avisos con retraso y a veces falla.
  'competent',
] as const;
export type BotStyle = (typeof BOT_STYLES)[number];

export const isBotStyle = (value: string): value is BotStyle => (BOT_STYLES as readonly string[]).includes(value);

export type Bot = (sim: ArenaSim) => InputFrame;

const screenDirection = (worldDirection: Vec2): Vec2 => normalize(worldToScreen(worldDirection));
const STOP: Vec2 = { x: 0, y: 0 };

/** Hacia dónde rodar para salir del área anunciada (dirección de mundo). */
export function escapeDirection(area: Hitbox, player: Vec2, warden: Vec2): Vec2 {
  const forward = normalize(sub(warden, player));
  const away = scale(forward, -1);
  if (area.kind === 'circle') {
    const fromCentre = sub(player, area.origin);
    return Math.hypot(fromCentre.x, fromCentre.y) > 8 ? normalize(fromCentre) : away;
  }
  if (area.kind !== 'line' && area.arcRad > Math.PI) return away;
  // Franjas y abanicos: al lado en el que ya está; contra un corte ancho, en diagonal hacia él.
  const sign = cross(area.direction, sub(player, area.origin)) >= 0 ? 1 : -1;
  const side = { x: -area.direction.y * sign, y: area.direction.x * sign };
  return area.kind !== 'line' && area.arcRad > Math.PI / 2 ? normalize(add(forward, side)) : side;
}

/** Alejarse andando: de 16 rumbos, el que deja más lejos al Custodio contando muros y columnas. */
function retreatDirection(sim: ArenaSim, previous: Vec2): Vec2 {
  const { player, warden, arena } = sim;
  let best = previous;
  let bestScore = -Infinity;
  for (let i = 0; i < 16; i += 1) {
    const direction = fromAngle((i / 16) * Math.PI * 2);
    const spot = resolveCircle(add(player.pos, scale(direction, 120)), player.data.radius, arena.obstacles, arena.bounds);
    const midway = scale(add(player.pos, spot), 0.5);
    const throughEnemy = distance(midway, warden.pos) < 60 ? 150 : 0;
    const score = distance(spot, warden.pos) + distance(spot, player.pos) * 0.6 + dot(direction, previous) * 15 - throughEnemy;
    if (score > bestScore) {
      bestScore = score;
      best = direction;
    }
  }
  return best;
}

/** Rodear al Custodio a `radius`, en sentido horario o antihorario tal como se ve en pantalla. */
function orbitDirection(player: Vec2, warden: Vec2, clockwise: boolean, radius = 95): Vec2 {
  const radial = sub(player, warden);
  const dist = length(radial);
  const out = dist > 1e-6 ? scale(radial, 1 / dist) : { x: 1, y: 0 };
  // La proyección conserva la orientación y la pantalla tiene la y hacia abajo: +90° es horario.
  const tangent = clockwise ? { x: -out.y, y: out.x } : { x: out.y, y: -out.x };
  return normalize(add(tangent, scale(out, clamp((radius - dist) / 35, -1, 1))));
}

/** Reflejos del jugador competente: reacción (ms), su variación y la probabilidad de fallar. */
export interface Skill {
  reactMs: number;
  spreadMs: number;
  slip: number;
}

export const COMPETENT: Skill = { reactMs: 220, spreadMs: 100, slip: 0.1 };

/** Cómo piensa responder el jugador competente a un golpe anunciado. */
interface Answer {
  swing: number;
  reactMs: number;
  kind: 'roll' | 'parry' | 'walk' | 'none';
  /** Cuánto antes del impacto pulsa (con su imprecisión). */
  leadMs: number;
}

export function createBot(style: BotStyle, seed = 7, skill: Skill = COMPETENT): Bot {
  const rng = createRng(seed);
  let respondedSwing = -1;
  let nextPressAt = 0;
  let heading: Vec2 = { x: 1, y: 0 };
  let answer: Answer | null = null;

  return (sim) => {
    const pressed: ButtonAction[] = [];
    let move: Vec2 = STOP;
    let guardHeld = false;
    const sprintHeld = false;
    const { player, warden } = sim;
    const frame = (): InputFrame => ({ move, guardHeld, sprintHeld, pressed, aimWorld: warden.pos });
    if (sim.status !== 'fighting') return frame();

    const approach = (): void => {
      move = screenDirection(steerTowards(player.pos, warden.pos, player.data.radius, sim.arena.obstacles));
    };
    // El jugador empieza fuera del radio de detección: todos se acercan hasta despertarlo.
    if (warden.state === 'Dormant') {
      approach();
      return frame();
    }
    if (style === 'idle') return frame();

    const dist = distance(player.pos, warden.pos);
    const toWarden = sub(warden.pos, player.pos);
    const press = (action: ButtonAction, cooldownMs = 120): void => {
      if (sim.timeMs < nextPressAt) return;
      pressed.push(action);
      nextPressAt = sim.timeMs + cooldownMs;
      // WASD hacia el Custodio al atacar: cancela antes la recuperación (P2). Apunta el cursor.
      if (action === 'light' || action === 'heavy') move = screenDirection(toWarden);
    };
    const swingId = warden.attack?.swing.id ?? -1;
    const msToImpact = warden.attack && warden.state === 'Telegraph' ? warden.attack.windupMs - warden.stateTime : null;
    // La pausa entre golpes no es una ventana: el aviso anterior ya indicó que seguía.
    const recovering = warden.state === 'Recovery' && !warden.linking;
    const punishable = recovering || warden.state === 'Stagger' || warden.state === 'Hitstun';
    // Ventana segura para comprometer un ataque: no hay nada anunciado ni a punto de anunciarse.
    const exposed = recovering || warden.state === 'Reposition' || warden.state === 'Stagger';

    const { costs } = player.data.stamina;
    /** ¿El área anunciada toca al jugador (con un margen)? */
    const threatened = (): boolean =>
      !!warden.attack && hitboxOverlaps(warden.attack.area, { center: player.pos, radius: player.data.hurtRadius + 6 });
    /** Castigo de oportunidad para quien solo se mueve. */
    const punishNearby = (): boolean => {
      if (!(recovering || warden.state === 'Stagger') || dist > 150) return false;
      if (dist > 90) approach();
      else if (player.stamina.current >= costs.light) press('light', 200);
      return true;
    };

    switch (style) {
      case 'turtle':
        guardHeld = true;
        break;

      case 'aggressive':
        if (dist > 84) approach();
        else if (player.stamina.current >= 40) press(rng() < 0.25 ? 'heavy' : 'light', 300);
        break;

      case 'dodger': {
        // Pulsa para que la ventana central de i-frames empiece justo al llegar el golpe.
        const lead = player.data.dodge.iframesStartMs + 10;
        if (msToImpact !== null && player.stamina.current < player.data.stamina.costs.dodge) {
          // Sin Aliento para rodar: sale del área andando.
          move = screenDirection(escapeDirection(warden.attack!.area, player.pos, warden.pos));
        } else if (msToImpact !== null && msToImpact <= lead && respondedSwing !== swingId) {
          respondedSwing = swingId;
          pressed.push('dodge');
          move = screenDirection(escapeDirection(warden.attack!.area, player.pos, warden.pos));
        } else if (exposed) {
          if (dist > 90) approach();
          // Castiga solo si después aún le queda Aliento para rodar.
          else if (player.stamina.current >= player.data.stamina.costs.light + player.data.stamina.costs.dodge) press('light', 200);
        } else if (dist > 110 && warden.state !== 'Telegraph') {
          approach();
        }
        break;
      }

      case 'walker':
        if (!punishNearby()) move = screenDirection((heading = retreatDirection(sim, heading)));
        break;

      case 'circler_cw':
      case 'circler_ccw':
        if (!punishNearby()) move = screenDirection(orbitDirection(player.pos, warden.pos, style === 'circler_cw'));
        break;

      case 'hugger':
        if (dist > 60) approach();
        else if ((recovering || warden.state === 'Stagger') && player.stamina.current >= costs.light) press('light', 220);
        break;

      case 'punisher':
        if (msToImpact !== null && threatened()) {
          if (msToImpact <= player.data.dodge.iframesStartMs + 10 && respondedSwing !== swingId) {
            respondedSwing = swingId;
            pressed.push('dodge');
            move = screenDirection(escapeDirection(warden.attack!.area, player.pos, warden.pos));
          }
        } else if (recovering || warden.state === 'Stagger') {
          if (dist > 90) approach();
          else press(player.stamina.current >= costs.heavy && rng() < 0.3 ? 'heavy' : 'light', 100);
        } else if (dist > 110 && warden.state !== 'Telegraph') {
          approach();
        }
        break;

      case 'competent': {
        const attack = warden.attack;
        if (attack && warden.state === 'Telegraph' && answer?.swing !== attack.swing.id) {
          const slip = rng() < skill.slip;
          const choice = rng();
          const kind = slip && rng() < 0.5 ? 'none' : choice < 0.2 ? 'parry' : choice < 0.35 && attack.windupMs >= 700 ? 'walk' : 'roll';
          // Apunta al centro de cada ventana (i-frames de la esquiva, o los 100 ms del parry).
          const aimMs = kind === 'parry' ? 50 : player.data.dodge.iframesStartMs + 70;
          const reactMs = skill.reactMs + rng() * skill.spreadMs + (slip ? 250 : 0);
          answer = { swing: attack.swing.id, reactMs, kind, leadMs: aimMs + (rng() - 0.5) * 90 };
        }
        const mine = attack && answer?.swing === attack.swing.id ? answer : null;
        if (mine && (warden.state === 'Telegraph' || warden.state === 'Attack') && threatened()) {
          if (warden.stateTime < mine.reactMs && warden.state === 'Telegraph') break;
          const escape = screenDirection(escapeDirection(attack!.area, player.pos, warden.pos));
          const due = msToImpact !== null && msToImpact <= mine.leadMs && respondedSwing !== swingId;
          if (mine.kind === 'parry') {
            guardHeld = respondedSwing === swingId;
            if (due) {
              respondedSwing = swingId;
              pressed.push('guard');
              guardHeld = true;
            }
          } else if (mine.kind === 'walk' || player.stamina.current < costs.dodge) {
            if (mine.kind !== 'none') move = escape;
          } else if (mine.kind === 'roll' && due) {
            respondedSwing = swingId;
            pressed.push('dodge');
            move = escape;
          }
        } else if (recovering && player.health.current <= 55 && player.vialCharges > 0 && warden.recoveryMs - warden.stateTime > 650) {
          // Cura en una recuperación larga en lugar de castigar.
          press('vial', 900);
        } else if ((recovering && warden.stateTime >= 80) || warden.state === 'Stagger') {
          if (dist > 90) approach();
          else if (player.stamina.current >= costs.light + costs.dodge) {
            press(player.stamina.current >= costs.heavy + costs.dodge && rng() < 0.2 ? 'heavy' : 'light', 200);
          }
        } else if ((warden.state === 'Reposition' || warden.state === 'Approach') && dist <= 100) {
          if (player.stamina.current >= 60) press('light', 600);
        } else if (dist > 110 && warden.state !== 'Telegraph' && warden.state !== 'Attack') {
          approach();
        }
        break;
      }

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
    return frame();
  };
}
