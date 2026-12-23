/**
 * Telegraphs de un enemigo sobre el suelo (forma + movimiento, no solo color): el contorno marca
 * el área exacta que dañará, el relleno crece hasta el impacto y un icono sobre la cabeza
 * distingue cada ataque. Los puntos bajo el icono avisan de que habrá más golpes.
 */
import Phaser from 'phaser';
import type { Hitbox } from '../combat/Hitbox';
import { fromAngle, type Vec2 } from '../core/math';
import type { EnemyPose } from '../data/types';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { DEPTH } from '../world/DepthSorter';
import { worldToScreen } from '../world/IsometricCoordinates';
import { areaPoints, localToScreen } from './projection';
import { VFX_RADIUS } from './textures/vfxArt';

/** Transforma una imagen dibujada en el plano del suelo (apuntando a +x) a la vista isométrica. */
export class GroundDecal {
  readonly container: Phaser.GameObjects.Container;
  readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, key: string, depth: number) {
    this.image = scene.add.image(0, 0, key);
    this.container = scene.add.container(0, 0, [this.image]).setDepth(depth).setVisible(false);
  }

  show(center: Vec2, worldAngle: number, radius: number, alpha: number): void {
    const size = radius / VFX_RADIUS;
    this.image.setRotation(worldAngle + Math.PI / 4).setAlpha(alpha);
    this.container.setPosition(center.x, center.y).setScale(size, size * 0.5).setVisible(true);
  }

  hide(): void {
    this.container.setVisible(false);
  }
}

/** Color del área y del icono. La forma ya distingue los ataques sin él. */
const STYLES: Readonly<Record<EnemyPose, number>> = {
  slash: 0xffc47a,
  backslash: 0xffc47a,
  thrust: 0xff9cb0,
  cleave: 0xff9cb0,
  overhead: 0xfff0c8,
  sweep: 0xffa45c,
  burst: 0xf4f1e6,
  eruption: 0xe8e2cf,
};

/** Ataques con textura propia del manifiesto (vfx_combat_enemy_telegraph_*). */
const DECALS = { slash: 'vfx_combat_enemy_telegraph_slash', thrust: 'vfx_combat_enemy_telegraph_thrust' } as const;

type Points = Phaser.Math.Vector2[];

export class TelegraphView {
  private readonly decals: Record<keyof typeof DECALS, { outline: GroundDecal; fill: GroundDecal }>;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Graphics;

  /** `iconHeight`: a cuánto sobre los pies flota el icono (según la talla del actor). */
  constructor(
    scene: Phaser.Scene,
    private readonly iconHeight = 102,
  ) {
    const make = (key: string) => ({
      outline: new GroundDecal(scene, key, DEPTH.GROUND_FX + 2),
      fill: new GroundDecal(scene, key, DEPTH.GROUND_FX + 3),
    });
    this.decals = { slash: make(DECALS.slash), thrust: make(DECALS.thrust) };
    this.ground = scene.add.graphics().setDepth(DEPTH.GROUND_FX + 4);
    this.icon = scene.add.graphics().setDepth(DEPTH.FX);
  }

  destroy(): void {
    for (const { outline, fill } of Object.values(this.decals)) {
      outline.container.destroy();
      fill.container.destroy();
    }
    this.ground.destroy();
    this.icon.destroy();
  }

  update(warden: ChalkWarden, feet: Vec2): void {
    for (const { outline, fill } of Object.values(this.decals)) {
      outline.hide();
      fill.hide();
    }
    this.ground.clear();
    this.icon.clear();
    const attack = warden.attack;
    if (!attack || (warden.state !== 'Telegraph' && warden.state !== 'Attack')) return;

    const { pose } = warden.data.attacks[attack.id];
    const active = warden.state === 'Attack';
    const progress = active ? 1 : Math.min(1, warden.stateTime / attack.windupMs);
    const color = STYLES[pose];
    const { area } = attack;
    const g = this.ground;

    const decal = attack.id === 'slash' || attack.id === 'thrust' ? this.decals[attack.id] : null;
    if (decal && area.kind !== 'line' && area.kind !== 'circle') {
      const centre = worldToScreen(area.origin);
      const angle = Math.atan2(area.direction.y, area.direction.x);
      decal.outline.show(centre, angle, area.reach, active ? 1 : 0.55 + progress * 0.35);
      decal.fill.show(centre, angle, area.reach * progress, active ? 0.9 : 0.55);
    } else {
      g.fillStyle(color, active ? 0.42 : 0.16).fillPoints(areaPoints(area) as Points, true);
      g.fillStyle(color, active ? 0.3 : 0.26).fillPoints(areaPoints(area, progress) as Points, true);
    }
    // Contorno exacto, también sobre las texturas: lo que se ve es lo que golpea.
    g.lineStyle(active ? 3 : 2, color, active ? 1 : 0.6 + progress * 0.4).strokePoints(areaPoints(area) as Points, true, true);
    this.drawMarks(pose, area, progress);
    if (!active) this.drawIcon(pose, feet, progress, attack.chains, pose === 'sweep' && area.kind === 'circle');
  }

  /** Marcas propias de cada forma, con movimiento hacia el impacto. */
  private drawMarks(pose: EnemyPose, area: Hitbox, progress: number): void {
    const g = this.ground;
    const color = STYLES[pose];
    const line = (from: Vec2, to: Vec2, width = 2, alpha = 0.95): void => {
      g.lineStyle(width, color, alpha).lineBetween(from.x, from.y, to.x, to.y);
    };

    if (area.kind === 'line') {
      const local = (forward: number, side: number): Vec2 => localToScreen(area.origin, area.direction, forward, side);
      if (pose === 'thrust') {
        // Avance: puntas de flecha que corren hacia el extremo.
        for (let i = 0; i < 4; i += 1) {
          const at = ((i + progress * 2) / 4.5) % 1;
          const forward = 24 + at * (area.length - 40);
          line(local(forward - 12, -area.width / 2 + 5), local(forward, 0), 3);
          line(local(forward, 0), local(forward - 12, area.width / 2 - 5), 3);
        }
      } else {
        // Hendidura: una grieta quebrada que avanza.
        const end = area.length * progress;
        for (let f = 0, i = 0; f < end; f += 18, i += 1) {
          line(local(f, i % 2 ? 6 : -6), local(Math.min(end, f + 18), i % 2 ? -6 : 6), 3);
        }
      }
      return;
    }

    if (area.kind === 'circle') {
      const at = (angle: number, radius: number): Vec2 => {
        const dir = fromAngle(angle);
        return worldToScreen({ x: area.origin.x + dir.x * radius, y: area.origin.y + dir.y * radius });
      };
      if (pose === 'overhead') {
        // Caída: aspa en el punto de impacto y un anillo que se cierra sobre él.
        const r = area.radius * 0.45;
        line(at(Math.PI / 4, r), at((5 * Math.PI) / 4, r), 3);
        line(at((3 * Math.PI) / 4, r), at((7 * Math.PI) / 4, r), 3);
        g.lineStyle(2, color, 0.9).strokePoints(areaPoints(area, 1.35 - 0.9 * progress) as Points, true, true);
      } else if (pose === 'sweep') {
        // Molinete: dos filos que giran por todo el círculo.
        for (const start of [0, Math.PI]) {
          const from = start + progress * Math.PI;
          const radius = area.radius * 0.72;
          for (let i = 0; i < 14; i += 1) line(at(from + i * 0.15, radius), at(from + (i + 1) * 0.15, radius), 3);
          line(at(from + 2.1, radius), at(from + 1.9, radius + 14), 3);
          line(at(from + 2.1, radius), at(from + 1.9, radius - 14), 3);
        }
      } else if (pose === 'burst') {
        for (let i = 0; i < 12; i += 1) {
          const angle = (i / 12) * Math.PI * 2;
          line(at(angle, 30 + (area.radius - 30) * progress * 0.5), at(angle, 30 + (area.radius - 30) * progress), 3);
        }
      } else {
        // Brote: corona de esquirlas que crecen hacia dentro.
        for (let i = 0; i < 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2 + 0.2;
          const tip = at(angle, area.radius * (1 - 0.6 * progress));
          line(at(angle - 0.16, area.radius), tip, 2);
          line(tip, at(angle + 0.16, area.radius), 2);
        }
      }
      return;
    }

    // Abanicos: el barrido y el revés indican hacia dónde va el filo.
    if (pose === 'sweep' || pose === 'backslash') {
      const facing = Math.atan2(area.direction.y, area.direction.x);
      const half = area.arcRad / 2;
      const way = pose === 'sweep' ? 1 : -1;
      const radius = area.reach * 0.72;
      const at = (angle: number, r: number): Vec2 => {
        const dir = fromAngle(angle);
        return worldToScreen({ x: area.origin.x + dir.x * r, y: area.origin.y + dir.y * r });
      };
      const start = facing - way * half * 0.85;
      const end = start + way * half * 1.7 * Math.max(0.15, progress);
      const steps = 24;
      for (let i = 0; i < steps; i += 1) {
        line(at(start + ((end - start) * i) / steps, radius), at(start + ((end - start) * (i + 1)) / steps, radius), 3);
      }
      line(at(end, radius), at(end - way * 0.22, radius + 14), 3);
      line(at(end, radius), at(end - way * 0.22, radius - 14), 3);
    }
  }

  private drawIcon(pose: EnemyPose, feet: Vec2, progress: number, chains: boolean, spin: boolean): void {
    const g = this.icon;
    const x = feet.x;
    const y = feet.y - this.iconHeight - Math.sin(progress * Math.PI) * 4;
    const color = STYLES[pose];
    g.fillStyle(0x100c10, 0.75).fillCircle(x, y, 13);
    g.lineStyle(3, color, 1);
    const arc = (cx: number, cy: number, r: number, from: number, to: number): void => {
      g.beginPath();
      g.arc(cx, cy, r, Phaser.Math.DegToRad(from), Phaser.Math.DegToRad(to), false);
      g.strokePath();
    };
    switch (pose) {
      case 'slash':
        arc(x, y + 3, 9, 200, 340);
        g.lineBetween(x - 8, y + 1, x - 10, y - 4);
        break;
      case 'backslash':
        arc(x, y - 3, 9, 20, 160);
        g.lineBetween(x + 8, y - 1, x + 10, y + 4);
        break;
      case 'thrust':
        g.fillStyle(color, 1).fillTriangle(x, y - 9, x - 6, y + 1, x + 6, y + 1);
        g.lineBetween(x, y, x, y + 9);
        break;
      case 'cleave':
        g.lineBetween(x, y - 9, x, y + 5);
        g.lineBetween(x - 6, y, x, y + 8);
        g.lineBetween(x + 6, y, x, y + 8);
        break;
      case 'overhead':
        g.fillStyle(color, 1).fillTriangle(x, y + 5, x - 7, y - 5, x + 7, y - 5);
        g.lineBetween(x - 8, y + 8, x + 8, y + 8);
        break;
      case 'sweep':
        if (spin) {
          // Dos flechas en círculo: golpea alrededor, no solo delante.
          arc(x, y, 8, 30, 160);
          arc(x, y, 8, 210, 340);
          g.fillStyle(color, 1).fillTriangle(x - 11, y + 1, x - 4, y + 3, x - 9, y + 8);
          g.fillTriangle(x + 11, y - 1, x + 4, y - 3, x + 9, y - 8);
          break;
        }
        arc(x, y, 8, 40, 320);
        g.fillStyle(color, 1).fillTriangle(x + 9, y - 1, x + 2, y - 5, x + 8, y - 9);
        break;
      case 'burst':
        for (let i = 0; i < 8; i += 1) {
          const dir = fromAngle((i / 8) * Math.PI * 2);
          g.lineBetween(x + dir.x * 3, y + dir.y * 3, x + dir.x * 10, y + dir.y * 10);
        }
        break;
      case 'eruption':
        for (const dx of [-6, 0, 6]) g.lineBetween(x + dx, y + 8, x + dx * 0.4, y - (dx === 0 ? 9 : 4));
        break;
    }
    if (chains) g.fillStyle(color, 1).fillCircle(x - 5, y + 18, 2.5).fillCircle(x + 5, y + 18, 2.5);
  }
}
