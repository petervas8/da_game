/**
 * Base class of every gameplay scene (ARCHITECTURE 4.6).
 *
 * The base owns: intro card, 3-2-1-GO, the fixed-step loop (SIM_DT ticks, max 5 per frame),
 * hit-stop, input sampling per seat (bots call `botInput`), Start-button pause (Resume / Restart /
 * Quit, shows who paused), auto-pause on controller disconnect, the finish banner, music, and the
 * hand-over to `flow.matchFinished`. Game scenes never start other scenes themselves.
 *
 * Subclass contract: implement `buildMatch`, `fixedUpdate`, `draw` (and `botInput` if CPU players
 * are supported). If you override `init`, `create` or `update`, call `super.<method>(...)` first.
 */
import * as Phaser from 'phaser';
import {
  GAME_H,
  SIM_DT,
  neutralInput,
  type InputFrame,
  type MatchConfig,
  type MatchResult,
  type MinigameDef,
  type Placement,
} from '@/core/contracts';
import { audio } from '@/core/audio';
import { Fx } from '@/core/fx';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { settings } from '@/core/settings';
import { Banner } from '@/core/ui/Banner';
import type { MenuItem } from '@/core/ui/MenuList';
import { Countdown } from '@/core/ui/Countdown';
import { transition } from '@/core/ui/overlay';
import { subtitleBar } from '@/core/ui/subtitleBar';
import { SceneKeys } from '@/scenes/sceneKeys';
import { getGameDef } from './catalog';
import { fastMs, flags } from './flags';
import { IntroCard } from './IntroCard';
import { DisconnectPanel, PauseOverlay, type PauseChoice, type PauseExtras } from './PauseOverlay';

export type MatchPhase = 'intro' | 'countdown' | 'playing' | 'paused' | 'finished';

const STEP_MS = SIM_DT * 1000;
const MAX_STEPS_PER_FRAME = 5;
const INTRO_MIN_MS = 400;
const INTRO_AUTO_MS = 6000;
const FINISH_HOLD_MS = 1700;

export abstract class MatchScene extends Phaser.Scene {
  protected matchConfig!: MatchConfig;
  protected def!: MinigameDef;
  protected phase: MatchPhase = 'intro';
  /** Sim ticks played. */
  protected tick = 0;
  protected fx!: Fx;
  /** Bottom edge of the in-match subtitle line. Override in a game whose HUD sits at the bottom. */
  protected subtitleBottom = GAME_H - 2;

  private acc = 0;
  private hitStopTicks = 0;
  private finished = false;
  private handedOver = false;
  private inputs: InputFrame[] = [];
  private readonly neutral = neutralInput();
  private resumePhase: MatchPhase = 'playing';
  private introCard: IntroCard | null = null;
  private introT = 0;
  private countdown: Countdown | null = null;
  private pauseUi: PauseOverlay | null = null;
  private disconnectUi: DisconnectPanel | null = null;
  private readonly missing = new Set<string>();
  private finishT = 0;
  private finishBanner: Banner | null = null;

  constructor(config: string | Phaser.Types.Scenes.SettingsConfig) {
    super(config);
  }

  // ---- lifecycle -------------------------------------------------------------

  init(data: MatchConfig): void {
    this.matchConfig = data;
    this.def = getGameDef(data.gameId);
    this.phase = 'intro';
    this.tick = 0;
    this.acc = 0;
    this.hitStopTicks = 0;
    this.finished = false;
    this.handedOver = false;
    this.inputs = data.players.map(() => this.neutral);
    this.resumePhase = 'playing';
    this.introT = 0;
    this.finishT = 0;
    this.missing.clear();
    this.introCard = null;
    this.countdown = null;
    this.pauseUi = null;
    this.disconnectUi = null;
    this.finishBanner = null;
  }

  create(): void {
    this.fx = new Fx(this);
    subtitleBar(this, { compact: true, bottom: this.subtitleBottom });
    this.buildMatch();
    this.introCard = new IntroCard(this, this.def, this.matchConfig);
    this.countdown = new Countdown(this, { onGo: () => this.startPlaying() });
    if (this.def.musicKey) audio.music(this.def.musicKey);

    input.on('disconnected', this.onDisconnected);
    input.on('connected', this.onConnected);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  override update(time: number, delta: number): void {
    const dt = Math.min(delta, 100);
    switch (this.phase) {
      case 'intro':
        this.updateIntro(time, dt);
        this.checkPause();
        break;
      case 'countdown':
        this.countdown?.update(dt);
        this.checkPause();
        break;
      case 'playing':
        this.countdown?.update(dt); // "GO!" fades while play has started
        this.checkPause();
        if (this.phase === 'playing') this.stepSim(dt);
        break;
      case 'finished':
        this.updateFinished(dt);
        break;
      case 'paused':
        break;
    }
    this.draw(this.phase === 'playing' ? this.acc / STEP_MS : 0, delta);
  }

  // ---- for subclasses --------------------------------------------------------

  protected abstract buildMatch(): void;
  protected abstract fixedUpdate(inputs: InputFrame[]): void;
  protected abstract draw(alpha: number, dtMs: number): void;

  /** CPU input for sim player `simPlayer`. Default: stand still. */
  protected botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    void simPlayer;
    void level;
    return this.neutral;
  }

  /**
   * Own pause rows (null = Resume / Restart / Quit Match). A game that returns rows must include
   * 'resume' and 'quit'. Rows with `value` cycle with left / right; `onPauseChange` handles it.
   */
  protected pauseItems(): MenuItem[] | null {
    return null;
  }

  /** A custom pause row was chosen. Return true to resume play; false keeps the pause open. */
  protected onPauseItem(id: string, seat: { playerIndex: number; deviceId: string }): boolean {
    void id;
    void seat;
    return false;
  }

  /** Left / right on a custom pause row with a value. The rows are rebuilt from `pauseItems()` after. */
  protected onPauseChange(id: string, dir: -1 | 1): void {
    void id;
    void dir;
  }

  /** For a game's own pause sub-panel: hide the pause menu (the match stays paused). */
  protected hidePauseMenu(): void {
    this.closePause();
  }

  /** Bring the pause menu back after a sub-panel closed. */
  protected showPauseMenu(): void {
    if (this.phase !== 'paused' || this.pauseUi || !this.pauseWho) return;
    this.pauseUi = this.makePause(this.pauseWho.playerIndex, this.pauseWho.deviceId);
  }

  /** Resume play from a sub-panel. */
  protected resumeFromSubPanel(): void {
    this.resume();
  }

  /** Call once when the sim is over. Placements use PlayerSlot.index. */
  protected finishMatch(placements: Placement[]): void {
    if (this.finished) return;
    this.finished = true;
    this.phase = 'finished';
    this.finishT = 0;
    this.closePause();
    this.result = { gameId: this.matchConfig.gameId, placements, durationMs: Math.round(this.tick * STEP_MS) };
    this.finishBanner = new Banner(this, t('match.finish'), { ms: FINISH_HOLD_MS - 200, sfx: 'whoosh' });
    audio.announce('finish', { priority: 2 });
    audio.music(null, { fadeMs: 600 });
  }

  /** Freeze the sim for n ticks (drawing continues). */
  protected hitStop(ticks: number): void {
    this.hitStopTicks = Math.max(this.hitStopTicks, Math.floor(ticks));
  }

  protected get players() {
    return this.matchConfig.players;
  }

  // ---- internals -------------------------------------------------------------

  private result: MatchResult | null = null;

  private updateIntro(time: number, dt: number): void {
    this.introT += dt;
    this.introCard?.update(time, settings.get('reducedMotion'));
    const minMs = flags.fast ? 0 : INTRO_MIN_MS;
    let go = this.introT >= fastMs(INTRO_AUTO_MS) || (flags.fast && this.introT >= 300);
    if (!go && this.introT >= minMs) {
      for (const p of this.matchConfig.players) {
        if (!p.isBot && p.deviceId && input.menu(p.deviceId).confirm) {
          go = true;
          break;
        }
      }
    }
    if (go) {
      this.introCard?.destroy();
      this.introCard = null;
      this.phase = 'countdown';
      audio.sfx('ui_confirm');
      this.countdown?.start();
    }
  }

  private startPlaying(): void {
    this.phase = 'playing';
    this.acc = 0;
    // Presses made during the intro and countdown must not leak into the first tick.
    input.clearLatches();
  }

  private stepSim(dt: number): void {
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      this.acc -= STEP_MS;
      steps++;
      if (this.hitStopTicks > 0) {
        this.hitStopTicks--;
        continue;
      }
      this.gatherInputs();
      this.fixedUpdate(this.inputs);
      this.tick++;
      if (this.phase !== 'playing') return;
    }
    // Too far behind (tab hitch): drop the backlog instead of spiralling.
    if (this.acc >= STEP_MS) this.acc = this.acc % STEP_MS;
  }

  private gatherInputs(): void {
    const players = this.matchConfig.players;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.isBot) this.inputs[i] = this.botInput(i, p.botLevel);
      else if (!p.deviceId || this.missing.has(p.deviceId)) this.inputs[i] = this.neutral;
      else this.inputs[i] = session.inputFor(p);
    }
  }

  private checkPause(): void {
    for (const p of this.matchConfig.players) {
      if (p.isBot || !p.deviceId || this.missing.has(p.deviceId)) continue;
      if (input.menu(p.deviceId).start) {
        this.openPause(p.index, p.deviceId);
        return;
      }
    }
  }

  private pauseWho: { playerIndex: number; deviceId: string } | null = null;

  private openPause(playerIndex: number, deviceId: string): void {
    if (this.phase === 'paused' || this.phase === 'finished') return;
    this.resumePhase = this.phase;
    this.phase = 'paused';
    this.tweens.pauseAll();
    audio.sfx('pause');
    this.pauseWho = { playerIndex, deviceId };
    this.pauseUi = this.makePause(playerIndex, deviceId);
  }

  private makePause(playerIndex: number, deviceId: string): PauseOverlay {
    const rows = this.pauseItems();
    let extras: PauseExtras | undefined;
    if (rows) {
      extras = {
        items: rows,
        onChange: (item, dir) => {
          this.onPauseChange(item.id, dir);
          this.pauseUi?.menu.setItems(this.pauseItems() ?? rows);
        },
      };
    }
    return new PauseOverlay(this, playerIndex, deviceId, (c) => this.onPauseChoice(c), extras);
  }

  private onPauseChoice(choice: PauseChoice): void {
    switch (choice) {
      case 'resume':
        this.resume();
        break;
      case 'restart':
        this.closePause();
        transition(this, this.scene.key, { ...this.matchConfig });
        break;
      case 'quit':
        this.closePause();
        audio.music(null, { fadeMs: 300 });
        this.handOver({
          gameId: this.matchConfig.gameId,
          placements: [],
          durationMs: Math.round(this.tick * STEP_MS),
          aborted: true,
        });
        break;
      default:
        if (this.pauseWho && this.onPauseItem(choice, this.pauseWho)) this.resume();
        break;
    }
  }

  private closePause(): void {
    this.pauseUi?.destroy();
    this.pauseUi = null;
  }

  private resume(): void {
    this.closePause();
    if (this.missing.size > 0) return; // still waiting for a controller
    if (this.phase !== 'paused') return;
    this.phase = this.resumePhase;
    this.tweens.resumeAll();
    input.clearLatches();
  }

  private readonly onDisconnected = (deviceId: string): void => {
    const seat = this.matchConfig.players.find((p) => !p.isBot && p.deviceId === deviceId);
    if (!seat || this.finished) return;
    this.missing.add(deviceId);
    if (this.phase !== 'paused') {
      this.resumePhase = this.phase;
      this.phase = 'paused';
      this.tweens.pauseAll();
    }
    this.closePause();
    this.disconnectUi?.destroy();
    this.disconnectUi = new DisconnectPanel(this, seat.index);
    this.events.on(Phaser.Scenes.Events.UPDATE, this.waitForReconnect, this);
  };

  private readonly onConnected = (deviceId: string): void => {
    for (const p of this.matchConfig.players) if (p.deviceId === deviceId) p.connected = true;
    if (!this.missing.delete(deviceId)) return;
    if (this.missing.size === 0) this.clearDisconnect();
  };

  /** While the disconnect panel shows, Start on any seated, connected device plays on without them. */
  private waitForReconnect(): void {
    if (!this.disconnectUi) return;
    for (const p of this.matchConfig.players) {
      if (p.isBot || !p.deviceId || this.missing.has(p.deviceId)) continue;
      if (input.menu(p.deviceId).start || input.menu(p.deviceId).confirm) {
        // keep the missing devices neutral; the match goes on
        this.clearDisconnect(true);
        return;
      }
    }
  }

  private clearDisconnect(playOn = false): void {
    this.events.off(Phaser.Scenes.Events.UPDATE, this.waitForReconnect, this);
    this.disconnectUi?.destroy();
    this.disconnectUi = null;
    if (playOn) {
      // Missing seats stay neutral (gatherInputs checks `missing`); forget them so the panel
      // does not come back, but keep sampling neutral until they reconnect.
      for (const id of this.missing) this.matchConfig.players.forEach((p) => {
        if (p.deviceId === id) p.connected = false;
      });
      this.missing.clear();
    }
    if (this.phase === 'paused' && !this.pauseUi) {
      this.phase = this.resumePhase;
      this.tweens.resumeAll();
      input.clearLatches();
    }
  }

  private updateFinished(dt: number): void {
    this.finishT += dt;
    if (this.finishT >= fastMs(FINISH_HOLD_MS) && this.result) this.handOver(this.result);
  }

  private handOver(result: MatchResult): void {
    if (this.handedOver) return;
    this.handedOver = true;
    if (flow.step === 'match') flow.matchFinished(result);
    else transition(this, SceneKeys.DevLauncher, { lastResult: result }); // started outside the flow
  }

  private cleanup(): void {
    input.off('disconnected', this.onDisconnected);
    input.off('connected', this.onConnected);
    this.events.off(Phaser.Scenes.Events.UPDATE, this.waitForReconnect, this);
    this.countdown?.destroy();
    this.introCard?.destroy();
    this.pauseUi?.destroy();
    this.disconnectUi?.destroy();
    this.finishBanner?.destroy();
    this.countdown = null;
    this.introCard = null;
    this.pauseUi = null;
    this.disconnectUi = null;
    this.finishBanner = null;
    this.tweens.resumeAll();
  }
}
