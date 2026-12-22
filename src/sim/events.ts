/**
 * La simulación no dibuja ni suena: emite eventos que la escena, el HUD y el audio consumen.
 * Se emiten DESPUÉS de resolver el daño, así un VFX nunca puede duplicar un impacto.
 */
import type { Vec2 } from '../core/math';
import type { AttackKind, EnemyAttackId, PlayerAttackId } from '../data/types';
import type { ActorId } from '../combat/Swing';

export type SimEvent =
  | { type: 'playerAttack'; attack: PlayerAttackId; kind: AttackKind; at: Vec2; facing: Vec2 }
  | { type: 'enemyTelegraph'; attack: EnemyAttackId; durationMs: number; at: Vec2 }
  | { type: 'enemyAttack'; attack: EnemyAttackId; at: Vec2; facing: Vec2 }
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
  | { type: 'denied'; reason: 'stamina' | 'echo' | 'vial' | 'fullHealth' | 'sprint' }
  | { type: 'lockOn'; active: boolean };

export type SimEventType = SimEvent['type'];
export type EventSink = (event: SimEvent) => void;
