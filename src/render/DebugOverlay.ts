/** Overlay de depuración (F2): colliders, pies, hurtbox, hitbox activa, dirección y estado. */
import type Phaser from 'phaser';
import { CHEST_HEIGHT_PX } from '../app/constants';
import { length, normalize, type Vec2 } from '../core/math';
import type { ArenaSim } from '../sim/ArenaSim';
import { DEPTH } from '../world/DepthSorter';
import { worldToScreen } from '../world/IsometricCoordinates';
import { areaPoints, strokeGroundCircle } from './projection';

export class DebugOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly playerText: Phaser.GameObjects.Text;
  private readonly wardenText: Phaser.GameObjects.Text;
  private enabled = false;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(DEPTH.DEBUG);
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#d7fbe0',
      backgroundColor: 'rgba(8,10,12,0.72)',
      padding: { x: 4, y: 2 },
      align: 'center',
    };
    this.playerText = scene.add.text(0, 0, '', style).setOrigin(0.5, 0).setDepth(DEPTH.DEBUG + 1);
    this.wardenText = scene.add.text(0, 0, '', style).setOrigin(0.5, 0).setDepth(DEPTH.DEBUG + 1);
    this.setEnabled(false);
  }

  get visible(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const object of [this.graphics, this.playerText, this.wardenText]) object.setVisible(enabled);
    if (!enabled) this.graphics.clear();
  }

  draw(sim: ArenaSim): void {
    if (!this.enabled) return;
    const g = this.graphics;
    const { arena, player, warden } = sim;
    g.clear();

    const corners = (minX: number, minY: number, maxX: number, maxY: number): Vec2[] =>
      [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ].map((p) => worldToScreen(p));
    const outline = (points: Vec2[]): void => {
      g.beginPath();
      points.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.closePath();
      g.strokePath();
    };

    g.lineStyle(1.5, 0x5fd3ff, 0.8);
    outline(corners(arena.bounds.minX, arena.bounds.minY, arena.bounds.maxX, arena.bounds.maxY));
    g.lineStyle(1.5, 0xffd35f, 0.9);
    for (const obstacle of sim.obstacles) {
      if (obstacle.kind === 'circle') strokeGroundCircle(g, obstacle, obstacle.r);
      else outline(corners(obstacle.minX, obstacle.minY, obstacle.maxX, obstacle.maxY));
    }

    for (const actor of [player, ...sim.enemies]) {
      if (actor !== player && actor.isDead) continue;
      const feet = worldToScreen(actor.pos);
      g.lineStyle(1.5, 0x7dff8a, 0.95);
      strokeGroundCircle(g, actor.pos, actor.data.radius);
      g.lineStyle(1, 0xff7de0, 0.7);
      strokeGroundCircle(g, actor.pos, actor.data.hurtRadius);
      g.lineStyle(2, 0xffffff, 1).lineBetween(feet.x - 5, feet.y, feet.x + 5, feet.y).lineBetween(feet.x, feet.y - 5, feet.x, feet.y + 5);
      const ahead = worldToScreen({ x: actor.pos.x + actor.facing.x * 48, y: actor.pos.y + actor.facing.y * 48 });
      g.lineStyle(2, 0x7dff8a, 1).lineBetween(feet.x, feet.y, ahead.x, ahead.y);

      const strike = actor.activeStrike();
      if (strike) {
        const points = areaPoints(strike.hitbox);
        g.fillStyle(0xff3040, 0.35).fillPoints(points as Phaser.Math.Vector2[], true);
        g.lineStyle(2, 0xff3040, 1).strokePoints(points as Phaser.Math.Vector2[], true, true);
      }
    }
    // Apuntado: desde el pecho, donde se interpreta el cursor.
    if (player.aim) {
      const feet = worldToScreen(player.pos);
      const chest = { x: feet.x, y: feet.y - CHEST_HEIGHT_PX };
      const to = normalize(worldToScreen(player.aim));
      g.lineStyle(1.5, 0xffd35f, 1).lineBetween(chest.x, chest.y, chest.x + to.x * 56, chest.y + to.y * 56);
    }
    // Radio de detección y área prevista del ataque anunciado.
    for (const enemy of sim.enemies) {
      if (enemy.isDead) continue;
      g.lineStyle(1, 0x9aa0ff, 0.3);
      strokeGroundCircle(g, enemy.pos, enemy.data.detectionRadius);
      if (enemy.state === 'Telegraph' && enemy.attack) {
        g.lineStyle(1, 0xff9040, 1).strokePoints(areaPoints(enemy.attack.area) as Phaser.Math.Vector2[], true, true);
      }
    }

    const playerFeet = worldToScreen(player.pos);
    const phase = player.attackPhase ? ` ${player.attackPhase}` : '';
    const cancels = (['dodge', 'guard', 'move'] as const).filter((into) => player.canCancelAttack(into));
    this.playerText
      .setPosition(playerFeet.x, playerFeet.y + 16)
      .setText(
        `${player.state} ${Math.round(player.stateTime)}ms${phase}${player.invulnerable ? ' i-frames' : ''}\n` +
          `v ${length(player.velocity).toFixed(0)} px/s · buffer ${player.bufferedAction ?? '—'}\n` +
          (player.attack ? `cancela: ${cancels.join(' ') || '—'}\n` : '') +
          `Aliento ${player.stamina.current.toFixed(0)} Eco ${player.echo}`,
      );
    const wardenFeet = worldToScreen(warden.pos);
    const ai = sim.aiSnapshot;
    const combo = warden.combo
      ? `${warden.combo.pattern.id} ${warden.combo.step + 1}/${warden.combo.pattern.steps.length}`
      : ai?.plan
        ? `→ ${ai.plan}`
        : '—';
    const habits = ai
      ? Object.entries(ai.habits)
          .filter(([, value]) => value >= 0.2)
          .map(([habit, value]) => `${habit} ${value.toFixed(1)}`)
          .join(' · ')
      : '';
    this.wardenText
      .setPosition(wardenFeet.x, wardenFeet.y + 16)
      .setText(
        `${warden.state} ${Math.round(warden.stateTime)}ms${warden.attack ? ` (${warden.attack.id})` : ''}${warden.linking ? ' enlace' : ''}\n` +
          `Temple ${warden.poise.current.toFixed(0)} PV ${warden.health.current} · ${warden.phaseData.name}\n` +
          `patrón ${combo}\n` +
          (habits || 'sin hábitos'),
      );
  }
}
