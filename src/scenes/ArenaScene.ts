/**
 * La vigilia: avanza la simulación a paso fijo y la representa. La escena no decide reglas:
 * entrada → ArenaSim.step → eventos → vistas, audio y HUD.
 */
import Phaser from 'phaser';
import { DEATH_ANIM_MS, enemyFrame, playerFrame, STRIDE_CYCLE_PX } from '../animation/resolve';
import type { Frame } from '../animation/spec';
import { GAME_HEIGHT, GAME_WIDTH, SIM_STEP_MS } from '../app/constants';
import { getServices, type Services } from '../app/services';
import { CombatSession } from '../app/session';
import { footstepGain, FootstepTracker } from '../audio/footsteps';
import { musicStateFor } from '../audio/music';
import { CameraRig, type CameraFocus } from '../camera/CameraRig';
import { FixedStepClock } from '../core/FixedStepClock';
import { distance, lerp, rotate, type Vec2 } from '../core/math';
import { CHALK_WARDEN_DATA, ELDER_DATA, GUARD_DATA, PLAYER_DATA } from '../data';
import type { EnemyRank } from '../data/types';
import { aimPointFromView } from '../input/aim';
import type { InputFrame } from '../input/InputMap';
import { createBot, type Bot } from '../qa/bots';
import { ActorView, type ActorSkin } from '../render/ActorView';
import { ArenaView } from '../render/ArenaView';
import { DebugOverlay } from '../render/DebugOverlay';
import { EffectsView } from '../render/EffectsView';
import { BOSS_SKIN, ELDER_SKIN, GUARD_SKIN, PLAYER_SKIN } from '../render/skins';
import { TelegraphView } from '../render/TelegraphView';
import type { ChalkWarden } from '../entities/ChalkWarden';
import { ArenaSim } from '../sim/ArenaSim';
import type { SimEvent } from '../sim/events';
import { worldToScreen } from '../world/IsometricCoordinates';

/** Distancia en pantalla a la que la cámara encuadra también a quien te amenaza. */
const FRAMING_RANGE_PX = 640;

/** Piel y altura del icono de aviso según la talla del enemigo. */
const LOOKS: Readonly<Record<EnemyRank, { skin: ActorSkin; iconHeight: number }>> = {
  boss: { skin: BOSS_SKIN, iconHeight: 132 },
  elite: { skin: ELDER_SKIN, iconHeight: 122 },
  normal: { skin: GUARD_SKIN, iconHeight: 102 },
};

/** Vista de un enemigo. */
interface Foe {
  view: ActorView;
  telegraph: TelegraphView;
}

export class ArenaScene extends Phaser.Scene {
  private services!: Services;
  private session!: CombatSession;
  private clock!: FixedStepClock;
  private bot: Bot | null = null;
  private arenaView!: ArenaView;
  private playerView!: ActorView;
  /** Por `uid`: al descansar o reintentar los enemigos se reponen y el élite vencido ya no está. */
  private readonly foes = new Map<number, Foe>();
  private effects!: EffectsView;
  private debug!: DebugOverlay;
  private rig!: CameraRig;
  /** Medios ciclos de zancada ya marcados con polvo al correr (null: no se está corriendo). */
  private sprintSteps: number | null = null;
  private readonly footsteps = new FootstepTracker();

  constructor() {
    super('Arena');
  }

  create(): void {
    this.services = getServices(this);
    const { arena, origins, params, controller } = this.services;
    if (!arena || !origins) throw new Error('El mapa no se cargó');

    this.session = new CombatSession(
      (seed, progress) =>
        new ArenaSim(arena, {
          playerData: PLAYER_DATA,
          enemyData: CHALK_WARDEN_DATA,
          minions: [GUARD_DATA, ELDER_DATA],
          seed,
          progress,
          start: params.start,
        }),
      params.seed,
      params.bot,
    );
    const { sim } = this.session;
    this.clock = new FixedStepClock(SIM_STEP_MS);
    this.bot = params.bot ? createBot(params.bot, params.seed) : null;
    this.sprintSteps = null;

    this.cameras.main.setBackgroundColor('#0b0c0e');
    this.arenaView = new ArenaView(this, arena, origins, this.services.escenario);
    this.arenaView.setCheckpointLit(sim.progress.rested);
    this.playerView = new ActorView(this, PLAYER_SKIN, 'N');
    // Los objetos de la escena anterior ya se destruyeron con ella.
    this.foes.clear();
    this.effects = new EffectsView(this);
    this.debug = new DebugOverlay(this);
    this.debug.setEnabled(params.debug);

    // Extensión en pantalla del suelo, con margen para muros, props y HUD.
    const { width, height } = arena;
    const spawn = worldToScreen(sim.player.pos);
    this.rig = new CameraRig(
      { width: GAME_WIDTH, height: GAME_HEIGHT },
      { minX: -height * 64 - 64, maxX: width * 64 + 64, minY: -180, maxY: (width + height) * 32 + 96 },
      spawn,
    );
    this.rig.snap(this.cameraFocus(spawn));

    controller.releaseAll();
    this.services.audio.reset();
    this.bindSession();
    this.scene.launch('UI', { session: this.session });
    this.exposeForQa();
    this.render(0);
  }

  private foe(enemy: ChalkWarden): Foe {
    let foe = this.foes.get(enemy.uid);
    if (!foe) {
      const { skin, iconHeight } = LOOKS[enemy.data.rank];
      foe = { view: new ActorView(this, skin), telegraph: new TelegraphView(this, iconHeight) };
      this.foes.set(enemy.uid, foe);
    }
    return foe;
  }

  private dropGoneFoes(): void {
    const present = new Set(this.session.sim.enemies.map((enemy) => enemy.uid));
    for (const [uid, { view, telegraph }] of this.foes) {
      if (present.has(uid)) continue;
      view.destroy();
      telegraph.destroy();
      this.foes.delete(uid);
    }
  }

  override update(_time: number, delta: number): void {
    const { controller, audio, save } = this.services;
    for (const action of controller.takeSystem()) {
      if (action === 'debug') this.debug.setEnabled(!this.debug.visible);
      if (action === 'pause') this.togglePause();
    }

    const events: SimEvent[] = [];
    if (this.session.paused) {
      controller.clearPresses();
      this.clock.reset();
    } else {
      const { sim } = this.session;
      sim.hitstopScale = save.data.settings.hitstop;
      // El cursor se lee con la cámara del último fotograma dibujado: lo que ve quien apunta.
      const aimWorld = this.readAim();
      this.clock.advance(delta, () => {
        let input: InputFrame = { ...controller.frame(), aimWorld };
        if (this.bot) input = this.bot(sim);
        events.push(...sim.step(input));
      });
    }

    for (const event of events) {
      audio.handle(event);
      this.react(event);
    }
    if (events.length > 0) this.session.bus.emit('sim', events);
    audio.setMusicState(musicStateFor(this.session.sim));
    audio.setDucked(this.session.paused);
    this.render(this.session.paused ? 0 : delta);
  }

  private render(dtMs: number): void {
    const { sim } = this.session;
    const { player, enemies } = sim;
    const alpha = this.session.paused ? 1 : this.clock.alpha;

    const playerFeet = worldToScreen(lerp(player.prevPos, player.pos, alpha));
    this.sprintDust(playerFeet);
    this.playerView.update(dtMs, playerFeet, worldToScreen(player.facing), playerFrame(player), player.invulnerable ? 0.55 : 1);

    this.dropGoneFoes();
    const enemyFeet = enemies.map((enemy) => worldToScreen(lerp(enemy.prevPos, enemy.pos, alpha)));
    enemies.forEach((enemy, index) => {
      const { view, telegraph } = this.foe(enemy);
      const feet = enemyFeet[index]!;
      const frame = enemyFrame(enemy);
      // Los golpes en redondo giran el cuerpo entero.
      const facing = frame.turn === undefined ? enemy.facing : rotate(enemy.facing, frame.turn);
      const lying = enemy.lurking === 'fallen' && enemy.state === 'Dormant';
      view.setFallen(lying || (enemy.isDead && enemy.stateTime >= DEATH_ANIM_MS));
      view.update(dtMs, feet, worldToScreen(facing), frame);
      telegraph.update(enemy, feet);
      if (enemy.isBoss) this.bossStep(frame);
    });
    this.effects.update(player, playerFeet, enemies, enemyFeet, dtMs);

    this.arenaView.setGate(sim.gateClosed);
    for (const relic of sim.arena.relics) this.arenaView.setRelicTaken(relic.id, sim.hasRelic(relic.id));
    for (const shortcut of sim.arena.shortcuts) this.arenaView.setShortcutOpen(shortcut.id, sim.isShortcutOpen(shortcut.id));
    // Lo que se desvanece para no tapar a nadie no delata a un emboscado que aún espera.
    const seen = enemyFeet.filter((_, index) => {
      const enemy = enemies[index]!;
      return !enemy.isDead && !(enemy.lurking && enemy.state === 'Dormant');
    });
    this.arenaView.update(dtMs, [playerFeet, ...seen]);

    const center = this.rig.update(dtMs, this.cameraFocus(playerFeet, enemyFeet));
    this.cameras.main.centerOn(Math.round(center.x), Math.round(center.y));
    this.debug.draw(sim);
  }

  /** Una nube de polvo pequeña en cada apoyo mientras se corre. */
  private sprintDust(feet: Vec2): void {
    const { player } = this.session.sim;
    if (player.state !== 'Sprint') {
      this.sprintSteps = null;
      return;
    }
    const steps = Math.floor(player.stride / ((STRIDE_CYCLE_PX.Run ?? 120) / 2));
    if (steps !== this.sprintSteps) this.effects.dust(feet, 0.45);
    this.sprintSteps = steps;
  }

  private bossStep(frame: Frame): void {
    const { player, warden } = this.session.sim;
    if (this.footsteps.step(frame.clip, frame.index, distance(warden.pos, warden.prevPos))) {
      this.services.audio.play('boss_footstep', { gain: footstepGain(distance(player.pos, warden.pos)) });
    }
  }

  /** Encuadra al jefe en su sala, o a quien te esté persiguiendo cerca. */
  private cameraFocus(playerFeet: Vec2, enemyFeet?: readonly Vec2[]): CameraFocus {
    const { sim } = this.session;
    const room = sim.arena.bossRoom;
    const { x, y } = sim.player.pos;
    const inBossRoom = !room || (x >= room.minX && x <= room.maxX && y >= room.minY && y <= room.maxY);
    for (const [index, enemy] of sim.enemies.entries()) {
      if (enemy.isDead || !(enemy.isHunting || (enemy.isBoss && inBossRoom))) continue;
      const feet = enemyFeet?.[index] ?? worldToScreen(enemy.pos);
      if (distance(playerFeet, feet) < FRAMING_RANGE_PX) return { player: playerFeet, threat: feet };
    }
    return { player: playerFeet, threat: null };
  }

  /**
   * Punto de mundo bajo el cursor, o null si aún no hay ratón o está fuera del juego (el Vigía
   * conserva la última dirección). Usa el desplazamiento de la cámara sin la sacudida: el
   * temblor es visual y no debe desviar la puntería.
   */
  private readAim(): Vec2 | null {
    const pointer = this.input.mousePointer;
    // `isOver` nace en true: además se exige haber recibido algún evento de ratón.
    if (!this.input.isOver || (pointer.moveTime === 0 && pointer.downTime === 0)) return null;
    const { scrollX, scrollY } = this.cameras.main;
    return aimPointFromView({ x: pointer.x + scrollX, y: pointer.y + scrollY });
  }

  private react(event: SimEvent): void {
    const { sim } = this.session;
    const playerFeet = worldToScreen(sim.player.pos);
    // El enemigo del que habla el evento (sin marca, el jefe).
    const uid = 'enemy' in event ? event.enemy : undefined;
    const source = sim.enemies.find((enemy) => enemy.uid === uid) ?? sim.warden;
    const foe = this.foe(source).view;
    const foeFeet = worldToScreen(source.pos);
    const between = { x: (playerFeet.x + foeFeet.x) / 2, y: (playerFeet.y + foeFeet.y) / 2 - 48 };
    switch (event.type) {
      case 'damage':
        if (event.target === 'player') {
          this.playerView.flash(0xffa494, 110);
          this.effects.impact(playerFeet, event.heavy);
          this.shake(event.heavy ? 0.007 : 0.003, 170);
        } else {
          foe.flash(0xf4efe2, 80);
          this.effects.impact(foeFeet, event.heavy);
          this.shake(event.heavy ? 0.0045 : 0.0022, event.heavy ? 130 : 90);
        }
        break;
      case 'parry':
        this.effects.spark(between, 1.2);
        this.effects.label(playerFeet, '¡Parry!', '#ffe2a0');
        this.shake(0.004, 120);
        break;
      case 'block':
        this.effects.spark(between, 0.6);
        break;
      case 'guardBreak':
        this.effects.label(playerFeet, '¡Guardia rota!', '#ff8a70');
        this.shake(0.008, 220);
        break;
      case 'enemyAttack':
        this.effects.strikeArea(event.area);
        if (event.area.kind === 'circle') this.shake(0.006, 200);
        break;
      case 'enemyFeint':
        this.effects.dust(foeFeet, 0.6);
        break;
      case 'enemyPhase':
        foe.flash(0xf4efe2, 260);
        this.effects.shockwave(foeFeet, 150);
        this.effects.shockwave(foeFeet, 90);
        this.effects.label(foeFeet, `El Custodio: ${event.name}`, '#f4efe2');
        this.shake(0.007, 420);
        break;
      case 'deflected':
        this.effects.spark(between, 0.5);
        break;
      case 'poiseBreak':
        this.effects.spark(foeFeet, 1.1);
        this.effects.label(foeFeet, '¡Temple roto!', '#ffe2a0');
        this.shake(0.005, 180);
        break;
      case 'perfectDodge': {
        this.effects.fadeOut(this.playerView.ghost(0x8fd6cc));
        this.effects.label(playerFeet, 'Esquiva perfecta', '#a8e6dc');
        break;
      }
      case 'punishBonus':
        this.effects.label(foeFeet, `+${event.amount} Eco`, '#ffd98a');
        break;
      case 'dodge':
        this.effects.dust(playerFeet);
        break;
      case 'exhausted':
        this.effects.label(playerFeet, 'Sin Aliento', '#ff8a70');
        break;
      case 'tanido':
        this.effects.pulse(worldToScreen(event.at), event.radius);
        this.shake(0.005, 260);
        break;
      case 'heal':
        this.effects.motes(playerFeet, 0x9fd8c8);
        break;
      case 'rest':
        this.arenaView.setCheckpointLit(true);
        this.services.save.lightCheckpoint();
        this.effects.motes(worldToScreen(sim.arena.brazier ?? sim.player.pos), 0xffc27a, 18);
        this.effects.label(playerFeet, 'El brasero vela por ti', '#ffd98a');
        break;
      case 'relic':
        this.effects.motes(worldToScreen(event.at), 0xe6c27a, 14);
        break;
      case 'shortcut':
        this.effects.dust(worldToScreen(event.at), 0.8);
        this.shake(0.003, 220);
        break;
      case 'gate':
        if (event.closed) {
          this.effects.label(worldToScreen(event.at), 'El umbral se sella', '#e9e2cc');
          this.shake(0.004, 200);
        }
        break;
      default:
        break;
    }
  }

  private shake(intensity: number, duration: number): void {
    const scale = this.services.save.data.settings.screenShake;
    if (scale > 0) this.cameras.main.shake(duration, intensity * scale);
  }

  private togglePause(): void {
    const { session } = this;
    if (!session.paused && session.sim.status === 'lost') return;
    this.services.controller.clearPresses();
    session.setPaused(!session.paused);
  }

  private bindSession(): void {
    const { session, services } = this;
    session.bus.on('command', (command: 'resume' | 'retry' | 'quit') => {
      services.controller.clearPresses();
      if (command === 'resume') session.setPaused(false);
      if (command === 'retry') {
        this.clock.reset();
        services.audio.reset();
        if (services.params.bot) this.bot = createBot(services.params.bot, services.params.seed + session.attempt + 1);
        session.retry();
        this.arenaView.setCheckpointLit(session.sim.progress.rested);
        // Se vuelve a otro sitio: la cámara salta, no recorre el mapa.
        this.rig.snap(this.cameraFocus(worldToScreen(session.sim.player.pos)));
      }
      if (command === 'quit') {
        this.scene.stop('UI');
        this.scene.start('Menu');
      }
    });

    // Pausa al perder el foco o cambiar de pestaña (handoff).
    const onBlur = (): void => {
      if (session.sim.status === 'fighting' && !session.botStyle) session.setPaused(true);
      services.audio.suspend();
    };
    const onFocus = (): void => services.audio.resume();
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.game.events.on(Phaser.Core.Events.HIDDEN, onBlur);
    this.game.events.on(Phaser.Core.Events.FOCUS, onFocus);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      this.game.events.off(Phaser.Core.Events.HIDDEN, onBlur);
      this.game.events.off(Phaser.Core.Events.FOCUS, onFocus);
      session.bus.removeAllListeners();
      delete window.__lvdu;
    });
  }

  private exposeForQa(): void {
    if (!this.services.params.qa) return;
    const session = this.session;
    const debug = this.debug;
    window.__lvdu = {
      game: this.game,
      get sim() {
        return session.sim;
      },
      get paused() {
        return session.paused;
      },
      get debug() {
        return debug.visible;
      },
      sounds: this.services.audio.history,
      audio: () => ({ ...this.services.audio.musicStatus, loaded: this.services.audio.loaded }),
      fps: () => this.game.loop.actualFps,
    };
  }
}
