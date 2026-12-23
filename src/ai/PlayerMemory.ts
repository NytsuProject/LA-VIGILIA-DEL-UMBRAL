/**
 * Lo que el Custodio "aprende" del jugador: solo conducta visible (posición, guardia, ataques y
 * rodamientos), con memoria corta que se olvida. Nunca lee el input. Los hábitos solo cambian
 * qué patrón elegirá la próxima vez; la trayectoria reciente sirve para perseguirlo y para
 * apuntar algunos golpes por delante de él (antes de anunciarlos, nunca después).
 */
import { add, angleBetween, clamp, cross, degToRad, distance, dot, length, normalize, scale, sub, type Vec2 } from '../core/math';
import type { EnemyData, HabitId } from '../data/types';

/** Lo que se ve del jugador en un instante. */
export interface ObservedPlayer {
  position: Vec2;
  alive: boolean;
  /** Guardia o parry levantados. */
  guarding: boolean;
  attacking: boolean;
  /** Dirección del rodamiento en curso, o null. */
  roll: Vec2 | null;
}

export interface ObserverState {
  position: Vec2;
  facing: Vec2;
  /** Atacando o recuperándose: la orientación está fijada, así que moverse al flanco cuenta. */
  committed: boolean;
  /** Recuperación completa en curso (la ventana de castigo). */
  punishable: boolean;
}

export type Habits = Record<HabitId, number>;

/** Trayectoria reciente del jugador vista desde el Custodio. */
export interface Motion {
  /** Velocidad de alejamiento (px/s; negativa si se acerca). */
  radial: number;
  /** Velocidad angular alrededor del Custodio (rad/s; el signo es el sentido). */
  angular: number;
}

/** Separación entre posiciones muestreadas. */
const SAMPLE_MS = 25;

/** Un rodamiento casi frontal (hacia él o alejándose) no tiene lado. */
const SIDE_THRESHOLD = 0.35;

export class PlayerMemory {
  private guarding = 0;
  private close = 0;
  private far = 0;
  private front = 0;
  private flank = 0;
  private punishes: boolean[] = [];
  private rollSides: number[] = [];
  private punishable = false;
  private punishedThis = false;
  private rolling = false;
  private orbiting = 0;
  private retreating = 0;
  private clock = 0;
  private trail: { at: number; pos: Vec2 }[] = [];

  constructor(
    private readonly rules: EnemyData['memory'],
    private readonly sight: EnemyData['anticipation'],
  ) {}

  observe(dtMs: number, self: ObserverState, player: ObservedPlayer): void {
    this.track(dtMs, player.position);
    const toPlayer = sub(player.position, self.position);
    const dist = distance(player.position, self.position);
    const alpha = 1 - 0.5 ** (dtMs / this.rules.halfLifeMs);
    const blend = (value: number, sample: boolean): number => value + ((sample ? 1 : 0) - value) * alpha;

    const motion = this.motion(self.position);
    const orbit = degToRad(this.sight.orbitDegPerSec);
    this.orbiting = blend(this.orbiting, !!motion && Math.abs(motion.angular) >= orbit && dist <= this.rules.farRange);
    this.retreating = blend(this.retreating, !!motion && motion.radial >= this.sight.retreatSpeed);
    this.guarding = blend(this.guarding, player.guarding && dist <= this.rules.guardRange);
    this.close = blend(this.close, dist <= this.rules.closeRange);
    this.far = blend(this.far, dist >= this.rules.farRange);
    if (self.committed) {
      const angle = angleBetween(self.facing, toPlayer);
      this.front = blend(this.front, angle <= degToRad(this.rules.frontDeg));
      this.flank = blend(this.flank, angle >= degToRad(this.rules.flankDeg) && dist <= this.rules.farRange);
    }

    if (self.punishable) {
      this.punishedThis ||= player.attacking && dist <= this.rules.farRange;
    } else if (this.punishable) {
      this.punishes = [...this.punishes, this.punishedThis].slice(-this.rules.recoveries);
      this.punishedThis = false;
    }
    this.punishable = self.punishable;

    if (player.roll && !this.rolling) {
      const side = cross(normalize(toPlayer), player.roll);
      if (Math.abs(side) >= SIDE_THRESHOLD) this.rollSides = [...this.rollSides, Math.sign(side)].slice(-this.rules.rolls);
    }
    this.rolling = player.roll !== null;
  }

  /** Cada hábito entre 0 (no observado) y 1 (constante). */
  habits(): Habits {
    return {
      guarding: this.guarding,
      close: this.close,
      far: this.far,
      front: this.front,
      flank: this.flank,
      greedy: this.punishes.filter(Boolean).length / this.rules.recoveries,
      sameSideRoll: Math.abs(this.rollSides.reduce((sum, side) => sum + side, 0)) / this.rules.rolls,
      orbiting: this.orbiting,
      retreating: this.retreating,
    };
  }

  /** Trayectoria de la última ventana, o null si está quieto, va a tirones o aún no hay datos. */
  motion(self: Vec2): Motion | null {
    const first = this.trail[0];
    const last = this.trail[this.trail.length - 1];
    if (!first || !last) return null;
    const seconds = (last.at - first.at) / 1000;
    if (seconds * 1000 < this.sight.trackMs * 0.75) return null;
    let path = 0;
    for (let i = 1; i < this.trail.length; i += 1) path += distance(this.trail[i - 1]!.pos, this.trail[i]!.pos);
    const chord = distance(first.pos, last.pos);
    if (chord / seconds < this.sight.minSpeed || chord < path * this.sight.straightness) return null;
    const from = sub(first.pos, self);
    const to = sub(last.pos, self);
    return {
      radial: (length(to) - length(from)) / seconds,
      angular: Math.atan2(cross(from, to), dot(from, to)) / seconds,
    };
  }

  /**
   * Dónde estará el jugador dentro de `leadMs` si mantiene giro y distancia respecto al
   * Custodio. Sin trayectoria clara, es donde está; nunca se adelanta más que los topes.
   */
  predict(self: Vec2, current: Vec2, leadMs: number): Vec2 {
    const motion = this.motion(self);
    const offset = sub(current, self);
    const radius = length(offset);
    if (!motion || radius < 1e-6) return current;
    const seconds = leadMs / 1000;
    const maxTurn = degToRad(this.sight.maxLeadDeg);
    const turn = clamp(motion.angular * seconds, -maxTurn, maxTurn);
    const reach = Math.max(0, radius + clamp(motion.radial * seconds, -this.sight.maxLeadPx, this.sight.maxLeadPx));
    const out = scale(offset, 1 / radius);
    const turned = { x: out.x * Math.cos(turn) - out.y * Math.sin(turn), y: out.x * Math.sin(turn) + out.y * Math.cos(turn) };
    const predicted = add(self, scale(turned, reach));
    const ahead = sub(predicted, current);
    const far = length(ahead);
    return far > this.sight.maxLeadPx ? add(current, scale(ahead, this.sight.maxLeadPx / far)) : predicted;
  }

  private track(dtMs: number, position: Vec2): void {
    this.clock += dtMs;
    const newest = this.trail[this.trail.length - 1];
    if (newest && this.clock - newest.at < SAMPLE_MS) return;
    this.trail.push({ at: this.clock, pos: position });
    while (this.trail.length > 2 && this.clock - this.trail[1]!.at >= this.sight.trackMs) this.trail.shift();
  }
}
