/**
 * Combat Lab: avanza la simulación a paso fijo y la representa. La escena no decide reglas:
 * entrada → ArenaSim.step → eventos → vistas, audio y HUD.
 */
import Phaser from 'phaser';
import { playerFrame, STRIDE_CYCLE_PX, wardenFrame } from '../animation/resolve';
import type { Frame, WardenAnim } from '../animation/spec';
import { GAME_HEIGHT, GAME_WIDTH, SIM_STEP_MS } from '../app/constants';
import { getServices, type Services } from '../app/services';
import { CombatSession } from '../app/session';
import { footstepGain, FootstepTracker } from '../audio/footsteps';
import { musicStateFor } from '../audio/music';
import { CameraRig, type CameraFocus } from '../camera/CameraRig';
import { FixedStepClock } from '../core/FixedStepClock';
import { distance, lerp, type Vec2 } from '../core/math';
import { CHALK_WARDEN_DATA, PLAYER_DATA } from '../data';
import { aimPointFromView } from '../input/aim';
import type { InputFrame } from '../input/InputMap';
import { createBot, type Bot } from '../qa/bots';
import { ActorView } from '../render/ActorView';
import { ArenaView } from '../render/ArenaView';
import { DebugOverlay } from '../render/DebugOverlay';
import { EffectsView } from '../render/EffectsView';
import { TelegraphView } from '../render/TelegraphView';
import { ArenaSim } from '../sim/ArenaSim';
import type { SimEvent } from '../sim/events';
import { worldToScreen } from '../world/IsometricCoordinates';

/** Distancia en pantalla a la que la cámara encuadra también al Custodio. */
const FRAMING_RANGE_PX = 640;

export class ArenaScene extends Phaser.Scene {
  private services!: Services;
  private session!: CombatSession;
  private clock!: FixedStepClock;
  private bot: Bot | null = null;
  private arenaView!: ArenaView;
  private playerView!: ActorView;
  private wardenView!: ActorView;
  private telegraph!: TelegraphView;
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
    const { arena, origins, params, controller, save } = this.services;
    if (!arena || !origins) throw new Error('El Atrio no se cargó');

    this.session = new CombatSession(
      (seed) => new ArenaSim(arena, { playerData: PLAYER_DATA, enemyData: CHALK_WARDEN_DATA, seed }),
      params.seed,
      params.bot,
    );
    this.clock = new FixedStepClock(SIM_STEP_MS);
    this.bot = params.bot ? createBot(params.bot, params.seed) : null;
    this.sprintSteps = null;

    this.cameras.main.setBackgroundColor('#0b0c0e');
    this.arenaView = new ArenaView(this, arena, origins, this.services.escenario);
    this.arenaView.setCheckpointLit(save.data.checkpointLit);
    this.playerView = new ActorView(this, 'watcher', 'N', PLAYER_DATA.radius);
    this.wardenView = new ActorView(this, 'chalkwarden', 'S', CHALK_WARDEN_DATA.radius);
    this.telegraph = new TelegraphView(this);
    this.effects = new EffectsView(this);
    this.debug = new DebugOverlay(this);
    this.debug.setEnabled(params.debug);

    // Extensión en pantalla del suelo, con margen para muros, props y HUD.
    const { width, height } = arena;
    this.rig = new CameraRig(
      { width: GAME_WIDTH, height: GAME_HEIGHT },
      { minX: -height * 64 - 64, maxX: width * 64 + 64, minY: -180, maxY: (width + height) * 32 + 96 },
      worldToScreen(arena.playerSpawn),
    );
    this.rig.snap(this.cameraFocus(worldToScreen(arena.playerSpawn), worldToScreen(arena.enemySpawn)));

    controller.releaseAll();
    this.services.audio.reset();
    this.bindSession();
    this.scene.launch('UI', { session: this.session });
    this.exposeForQa();
    this.render(0);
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
    const { player, warden } = sim;
    const alpha = this.session.paused ? 1 : this.clock.alpha;

    const playerFeet = worldToScreen(lerp(player.prevPos, player.pos, alpha));
    const wardenFeet = worldToScreen(lerp(warden.prevPos, warden.pos, alpha));
    const pose = playerFrame(player);
    const enemyPose = wardenFrame(warden);
    this.sprintDust(playerFeet);
    this.wardenStep(enemyPose);

    this.playerView.update(dtMs, playerFeet, worldToScreen(player.facing), pose.anim, pose.index, player.invulnerable ? 0.55 : 1);
    this.wardenView.update(dtMs, wardenFeet, worldToScreen(warden.facing), enemyPose.anim, enemyPose.index);
    this.telegraph.update(warden, wardenFeet);
    this.effects.update(player, playerFeet, warden, wardenFeet, dtMs);
    this.arenaView.update(dtMs, [playerFeet, wardenFeet]);

    const center = this.rig.update(dtMs, this.cameraFocus(playerFeet, wardenFeet));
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
    const steps = Math.floor(player.stride / (STRIDE_CYCLE_PX.sprint / 2));
    if (steps !== this.sprintSteps) this.effects.dust(feet, 0.45);
    this.sprintSteps = steps;
  }

  private wardenStep(pose: Frame<WardenAnim>): void {
    const { player, warden } = this.session.sim;
    if (this.footsteps.step(pose.anim, pose.index, distance(warden.pos, warden.prevPos))) {
      this.services.audio.play('boss_footstep', { gain: footstepGain(distance(player.pos, warden.pos)) });
    }
  }

  private cameraFocus(playerFeet: Vec2, wardenFeet: Vec2): CameraFocus {
    const { warden } = this.session.sim;
    const near = !warden.isDead && distance(playerFeet, wardenFeet) < FRAMING_RANGE_PX;
    return { player: playerFeet, threat: near ? wardenFeet : null };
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
    const wardenFeet = worldToScreen(sim.warden.pos);
    const between = { x: (playerFeet.x + wardenFeet.x) / 2, y: (playerFeet.y + wardenFeet.y) / 2 - 48 };
    switch (event.type) {
      case 'damage':
        if (event.target === 'player') {
          this.playerView.flash(0xffa494, 110);
          this.effects.impact(playerFeet, event.heavy);
          this.shake(event.heavy ? 0.007 : 0.003, 170);
        } else {
          this.wardenView.flash(0xf4efe2, 80);
          this.effects.impact(wardenFeet, event.heavy);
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
        this.effects.dust(wardenFeet, 0.6);
        break;
      case 'enemyPhase':
        this.wardenView.flash(0xf4efe2, 260);
        this.effects.shockwave(wardenFeet, 150);
        this.effects.shockwave(wardenFeet, 90);
        this.effects.label(wardenFeet, `El Custodio: ${event.name}`, '#f4efe2');
        this.shake(0.007, 420);
        break;
      case 'deflected':
        this.effects.spark({ x: between.x, y: between.y }, 0.5);
        break;
      case 'poiseBreak':
        this.effects.spark(wardenFeet, 1.1);
        this.effects.label(wardenFeet, '¡Temple roto!', '#ffe2a0');
        this.shake(0.005, 180);
        break;
      case 'perfectDodge': {
        this.effects.fadeOut(this.playerView.ghost(0x8fd6cc));
        this.effects.label(playerFeet, 'Esquiva perfecta', '#a8e6dc');
        break;
      }
      case 'punishBonus':
        this.effects.label(wardenFeet, `+${event.amount} Eco`, '#ffd98a');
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
        this.arenaView.setCheckpointLit(services.save.data.checkpointLit);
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
