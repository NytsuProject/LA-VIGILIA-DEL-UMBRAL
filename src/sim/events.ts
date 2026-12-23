/**
 * La simulación no dibuja ni suena: emite eventos que la escena, el HUD y el audio consumen.
 * Se emiten DESPUÉS de resolver el daño, así un VFX nunca puede duplicar un impacto.
 */
import type { Hitbox } from '../combat/Hitbox';
import type { Vec2 } from '../core/math';
import type { AttackKind, EnemyAttackId, PhaseId, PlayerAttackId } from '../data/types';
import type { ActorId } from '../combat/Swing';

export type SimEvent =
  | { type: 'playerAttack'; attack: PlayerAttackId; kind: AttackKind; at: Vec2; facing: Vec2 }
  /** El golpe del jugador entra en su ventana activa (una vez por golpe). */
  | { type: 'playerStrike'; attack: PlayerAttackId; kind: AttackKind; at: Vec2 }
  /** Aviso de un golpe. `durationMs` es lo que ve el jugador (también en un amago). */
  | { type: 'enemyTelegraph'; attack: EnemyAttackId; durationMs: number; at: Vec2; area: Hitbox; pattern: string | null; step: number }
  | { type: 'enemyAttack'; attack: EnemyAttackId; at: Vec2; facing: Vec2; area: Hitbox }
  /** El aviso se corta sin golpe. */
  | { type: 'enemyFeint'; attack: EnemyAttackId; at: Vec2 }
  /** El Custodio pasa de fase (no ataca mientras dura). */
  | { type: 'enemyPhase'; phase: PhaseId; name: string; durationMs: number; at: Vec2 }
  /** Golpe del jugador contra el Custodio invulnerable (transición). */
  | { type: 'deflected'; at: Vec2 }
  | { type: 'damage'; target: ActorId; amount: number; at: Vec2; heavy: boolean }
  | { type: 'block'; at: Vec2 }
  | { type: 'parry'; at: Vec2 }
  | { type: 'guardBreak'; at: Vec2 }
  | { type: 'perfectDodge'; at: Vec2 }
  | { type: 'punishBonus'; amount: number; at: Vec2 }
  | { type: 'poiseBreak'; at: Vec2 }
  | { type: 'dodge'; at: Vec2 }
  | { type: 'death'; actor: ActorId; at: Vec2 }
  | { type: 'enemyAlert'; at: Vec2 }
  | { type: 'tanido'; at: Vec2; radius: number; hit: boolean }
  | { type: 'heal'; amount: number; at: Vec2 }
  | { type: 'rest'; at: Vec2 }
  /** El sprint se cortó porque no queda Aliento. */
  | { type: 'exhausted'; at: Vec2 }
  | { type: 'denied'; reason: 'stamina' | 'echo' | 'vial' | 'fullHealth' | 'sprint' };

export type SimEventType = SimEvent['type'];
export type EventSink = (event: SimEvent) => void;
