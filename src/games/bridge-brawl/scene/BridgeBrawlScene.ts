/**
 * Bridge Brawl match scene. The sim (`../sim`) owns every rule; this class feeds it inputs at the
 * fixed step, turns its events into FX, sound, voices and announcer cues, and draws its state:
 * the bridge strip with both heroes on top (`StripView`), the field below (`FieldView`), the HUD
 * (`Hud`) and the between-levels score card (`ScoreCardView`).
 *
 * Seats: sim player i is `matchConfig.players[i]` (0 = left shield). Colours, tags and placements
 * use `players[i].index`.
 */
import { neutralInput, PLAYER_COLORS, PLAYER_LABELS, type InputFrame, type PlayerSlot } from '@/core/contracts';
import { audio } from '@/core/audio';
import { session } from '@/core/session';
import { MatchScene } from '@/core/game/MatchScene';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { progress } from '@/core/progress';
import { Banner } from '@/core/ui/Banner';
import { PAL } from '@/core/ui/palette';
import { bridgeBrawlDef } from '../def';
import { TUNING } from '../data/tuning';
import { bridgeBot, cellCenter, createBridgeSim } from '../sim';
import type { BridgeEvent, BridgeState } from '../sim/types';
import { FieldView } from './Field';
import { Frames } from './frames';
import { Hud } from './Hud';
import { ScoreCardView } from './ScoreCard';
import { registerBridgeSfx } from './sfx';
import { StripView } from './Strip';

type Sim = ReturnType<typeof createBridgeSim>;

/** A CPU waits this long on the score card before it may close it (all-CPU matches only). */
const CPU_CARD_HOLD = 150;
const HURRY_TICKS = 15 * 60;

export class BridgeBrawlScene extends MatchScene {
  private sim!: Sim;
  private frames!: Frames;
  private field!: FieldView;
  private strip!: StripView;
  private hud!: Hud;
  private card: ScoreCardView | null = null;
  private seats: PlayerSlot[] = [];
  private builtLevel = 0;
  private hurried = false;
  private humanSeated = false;
  private introVoiced = false;

  constructor() {
    super({ key: bridgeBrawlDef.sceneKey });
  }

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    // Direct launches bypass the lobby's auto-fill. Keep the CPU in the session
    // so the results screen and rematch see the same two players.
    if (cfg.players.length === 1) {
      const rival = session.addBot(2);
      if (rival) cfg.players.push({ ...rival });
    }
    this.seats = cfg.players;
    this.sim = createBridgeSim({ players: 2, settings: cfg.settings, seed: cfg.seed });
    this.humanSeated = this.seats.some((s) => !s.isBot);
    this.card = null;
    this.builtLevel = 0;
    this.hurried = false;
    this.introVoiced = false;
    registerBridgeSfx();
    this.frames = new Frames(this);
    this.field = new FieldView(this, this.frames, this.fx, this.seats);
    this.strip = new StripView(this, this.frames, this.fx, this.seats);
    this.hud = new Hud(this, this.frames, this.seats);
    this.buildLevel(this.sim.state);
  }

  private get state(): BridgeState {
    return this.sim.state;
  }

  private buildLevel(s: BridgeState): void {
    this.builtLevel = s.level;
    this.hurried = false;
    this.field.build(s);
    this.strip.build(s.arena, s.stepsToTrophy);
  }

  // ---- input -----------------------------------------------------------------------------------

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    if (simPlayer > 1) return neutralInput();
    const f = bridgeBot(this.state, simPlayer, level);
    if (this.state.phase === 'card' && f.pressed.a) {
      // Let people read the card: a CPU never closes it for a human, and waits in CPU-only games.
      if (this.humanSeated || this.state.phaseTimer < CPU_CARD_HOLD) {
        return { ...f, pressed: { ...f.pressed, a: false }, held: { ...f.held, a: false } };
      }
    }
    return f;
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    this.field.capture(this.state);
    const events = this.sim.step(inputs);
    this.field.afterStep(this.state);
    for (const e of events) this.onEvent(e);
    this.checkCard();
    this.checkHurry();
    if (this.sim.over) this.endMatch();
  }

  private endMatch(): void {
    const players = this.seats;
    this.finishMatch(this.sim.placements().map((p) => {
      const pl = this.state.players[p.playerIndex];
      return {
        playerIndex: players[p.playerIndex].index,
        rank: p.rank,
        score: p.score,
        detail: t(pl.trophies === 1 ? 'bb.trophies_one' : 'bb.trophies', { n: pl.trophies }),
      };
    }));
  }

  private checkCard(): void {
    const s = this.state;
    if (s.phase === 'card' && !this.card && s.card) {
      const last = s.level >= s.levels;
      this.card = new ScoreCardView(this, this.frames, s.card, this.seats, s.levels, last, this.cardTitle(s));
    } else if (s.phase !== 'card' && this.card) {
      this.card.destroy();
      this.card = null;
    }
  }

  /** Card header: the ladder level and its name when the ladder picked the level. */
  private cardTitle(s: BridgeState): string | undefined {
    const row = this.ladderRow(s.ladderId);
    return row ? t('bb.card_title_ladder', { n: s.ladderNumber, total: s.ladderTotal, name: row.name }) : undefined;
  }

  private ladderRow(id: string) {
    return id ? bridgeBrawlDef.ladder?.find((l) => l.id === id) : undefined;
  }

  private checkHurry(): void {
    const s = this.state;
    if (!this.hurried && s.phase === 'playing' && s.safetyLeft <= HURRY_TICKS) {
      this.hurried = true;
      audio.announce('hurry_up', { priority: 1 });
      audio.sfx('alarm', { volume: 0.5 });
    }
  }

  // ---- events ----------------------------------------------------------------------------------

  private colorOf(side: number): number {
    return PLAYER_COLORS[this.seats[side].index];
  }

  private rumble(side: number, strength: number, ms: number): void {
    const slot = this.seats[side];
    if (!slot.isBot && slot.deviceId) input.rumble(slot.deviceId, strength, ms);
  }

  private onEvent(e: BridgeEvent): void {
    const s = this.state;
    switch (e.type) {
      case 'level_start':
        this.onLevelStart(e.level, e.levels, e.name);
        break;
      case 'drone_hit':
        audio.sfx('bounce', { volume: 0.8, rate: 1.5 });
        this.field.droneHit(e.drone);
        this.fx.burst(e.x, e.y, 'spark', { count: 5 });
        break;
      case 'row_shift':
        this.field.shiftRow(e.row, e.c0, e.c1, e.dir);
        break;
      case 'launch':
        audio.sfx('whoosh', { volume: 0.45, pan: e.owner === 0 ? -0.6 : 0.6 });
        this.fx.ring(e.x, e.y, this.colorOf(e.owner), 12, 220);
        break;
      case 'paddle_hit': {
        const k = Math.max(0, Math.min(1, (e.speed - TUNING.ball.baseSpeed) / (TUNING.ball.speedCap - TUNING.ball.baseSpeed)));
        audio.sfx('bb_paddle', { rate: 0.9 + k * 0.6, pan: e.paddle === 0 ? -0.6 : 0.6 });
        this.field.paddleHit(e.paddle);
        this.fx.burst(e.x, e.y, 'spark', { angle: e.paddle === 0 ? 0 : 180, count: k > 0.8 ? 8 : 5 });
        this.rumble(e.paddle, 0.25 + k * 0.3, 50);
        if (k >= 0.95) this.hitStop(2);
        break;
      }
      case 'wall_bounce':
        audio.sfx('bb_wall', { volume: 0.7 });
        this.fx.burst(e.x, e.y, 'spark', { count: 2, angle: e.wall === 'top' ? 90 : 270 });
        break;
      case 'bumper_hit':
        audio.sfx('bounce', { volume: 0.8 });
        this.field.bumperHit(e.bumper);
        this.fx.burst(e.x, e.y, 'hit', { count: 5 });
        break;
      case 'ball_bounce':
        audio.sfx('hit_light', { volume: 0.6 });
        this.fx.ring(e.x, e.y, 0xffffff, 9, 180);
        break;
      case 'brick_hit':
        if (e.hpLeft === 0 && e.brick !== 'stone') break; // brick_broken supplies the hit feedback
        this.field.brickHit(s, e.col, e.row);
        audio.sfx(e.brick === 'stone' ? 'bb_stone' : 'bb_brick_heavy');
        break;
      case 'brick_broken': {
        this.field.brickBroken(s, e.col, e.row, e.brick, e.viaTnt);
        if (!e.viaTnt) audio.sfx(e.brick === 'plank' ? 'bb_plank' : 'bb_brick', { rate: e.brick === 'big' ? 0.8 : 1 });
        const c = cellCenter(e.col, e.row);
        if (e.points > 0 && (!e.viaTnt || e.brick === 'plank')) this.fx.floatText(c.x, c.y - 4, `+${e.points}`, this.colorOf(e.owner));
        break;
      }
      case 'step': {
        const c = cellCenter(e.col, e.row);
        this.strip.flyPlank(e.player, c.x, c.y);
        break;
      }
      case 'special':
        this.onSpecial(e.player, e.kind, e.col, e.row);
        break;
      case 'special_expired':
        audio.sfx('ui_back', { volume: 0.6 });
        break;
      case 'twin_spawn':
        audio.sfx('powerup', { volume: 0.6 });
        this.fx.ring(e.x, e.y, this.colorOf(e.owner), 16, 300);
        this.fx.burst(e.x, e.y, 'sparkle');
        break;
      case 'tnt_explode':
        this.field.tntExplode(e.col, e.row);
        audio.sfx('explosion', { volume: e.chain ? 0.6 : 0.9 });
        this.fx.shake(e.chain ? 3 : 4, 160);
        if (!e.chain) this.hitStop(3);
        break;
      case 'goal': {
        const side = e.x < 480 ? 0 : 1;
        this.field.goalFlash(side);
        const x = side === 0 ? 46 : 914;
        this.fx.floatText(x, Math.max(110, Math.min(520, e.y)), `+${e.points}`, this.colorOf(e.player));
        this.fx.burst(side === 0 ? 8 : 952, e.y, 'hit', { angle: side === 0 ? 0 : 180 });
        audio.sfx('bb_goal');
        this.fx.shake(3, 140);
        this.hitStop(3);
        const scorer = this.seats[e.player];
        const rival = 1 - e.player;
        audio.voice(scorer.characterId, 'taunt', { playerIndex: scorer.index, priority: 0 });
        this.strip.pose(rival, 'hurt', 500);
        this.rumble(rival, 0.6, 140);
        break;
      }
      case 'lost_ball': {
        const side = e.x < 480 ? 0 : 1;
        const x = side === 0 ? 46 : 914;
        if (e.points !== 0) this.fx.floatText(x, Math.max(110, Math.min(520, e.y)), `${e.points}`, PAL.danger);
        this.fx.burst(side === 0 ? 8 : 952, e.y, 'smoke', { count: 4 });
        audio.sfx('bb_lost', { volume: e.twin ? 0.5 : 0.9 });
        if (!e.twin) {
          const slot = this.seats[e.player];
          audio.voice(slot.characterId, 'surprise', { playerIndex: slot.index, priority: 0 });
          this.strip.pose(e.player, 'hurt', 450);
          this.rumble(e.player, 0.4, 120);
        }
        break;
      }
      case 'ball_return': {
        this.field.ballReturn(e.ball);
        const p = s.players[e.owner].paddle;
        this.fx.ring(p.x + (e.owner === 0 ? 13 : -13), p.y, this.colorOf(e.owner), 10, 200);
        audio.sfx('pickup', { volume: 0.35, rate: 1.3 });
        break;
      }
      case 'planks_spawned':
        this.field.planksSpawned(s, e.cells);
        audio.sfx('powerup', { volume: 0.4, rate: 0.8 });
        break;
      case 'dash':
        this.field.dash(s.players[e.player].paddle, e.dir);
        audio.sfx('dash', { volume: 0.6, pan: e.player === 0 ? -0.6 : 0.6 });
        break;
      case 'level_end':
        this.onLevelEnd(e.reason, e.winner);
        break;
      case 'card_closed':
        audio.sfx('ui_confirm');
        break;
      case 'nudge':
      case 'match_end':
        break;
    }
  }

  private onLevelStart(level: number, levels: number, layoutName: string): void {
    const s = this.state;
    if (level !== this.builtLevel) this.buildLevel(s);
    const arena = t(`bb.arena_${s.arena}`);
    const row = this.ladderRow(s.ladderId);
    let title = level === levels && levels > 1 ? t('bb.final_level') : t('bb.level', { n: level, total: levels });
    let sub = t('bb.arena_layout', { arena, layout: layoutName });
    if (row) {
      // Ladder level: its number on the ladder, its name, and one honest line about what is new.
      title = t('bb.ladder_title', { level: t('bb.ladder_level', { n: s.ladderNumber, total: s.ladderTotal }), name: row.name });
      sub = t('bb.ladder_sub', { arena, intro: row.intro ?? '' });
    }
    if (level === 1 && this.matchConfig.heatLabel) sub = `${this.matchConfig.heatLabel}  -  ${sub}`;
    new Banner(this, title, {
      subtitle: sub, ms: row ? 2400 : level === 1 ? 1300 : 1600, y: level === 1 ? 400 : 300, sfx: level === 1 ? null : 'whoosh',
    });
    const key = level === levels && levels > 1 ? 'final_round' : `round_${Math.min(5, level)}`;
    if (level > 1 || levels > 1) audio.announce(key, { priority: 1 });
    if (!this.introVoiced) {
      this.introVoiced = true;
      const [a, b] = this.seats;
      audio.voice(a.characterId, 'intro', { playerIndex: a.index, priority: 1 });
      this.time.delayedCall(1100, () => audio.voice(b.characterId, 'intro', { playerIndex: b.index, priority: 1 }));
    }
  }

  private onSpecial(player: number, kind: 'x2' | 'x3' | 'jinx' | 'wide' | 'twin', col: number, row: number): void {
    const c = cellCenter(col, row);
    const slot = this.seats[player];
    switch (kind) {
      case 'x2':
      case 'x3':
        this.fx.floatText(c.x, c.y - 12, t('bb.mult', { n: kind === 'x3' ? 3 : 2 }) + '!', 0xf9c22b);
        this.fx.burst(c.x, c.y, 'sparkle', { count: 10 });
        audio.sfx('bb_mult', { rate: kind === 'x3' ? 1.12 : 1 });
        audio.voice(slot.characterId, 'pickup', { playerIndex: slot.index, priority: 0 });
        break;
      case 'jinx': {
        this.fx.floatText(c.x, c.y - 12, t('bb.jinx'), 0xa884f3);
        this.fx.burst(c.x, c.y, 'smoke', { count: 6 });
        audio.sfx('bb_jinx');
        audio.voice(slot.characterId, 'hurt', { playerIndex: slot.index, priority: 0 });
        this.strip.pose(player, 'hurt', 500);
        break;
      }
      case 'wide':
        this.fx.floatText(c.x, c.y - 12, t('bb.wide'), 0x8ff8e2);
        audio.sfx('powerup');
        audio.voice(slot.characterId, 'pickup', { playerIndex: slot.index, priority: 0 });
        break;
      case 'twin':
        this.fx.floatText(c.x, c.y - 12, t('bb.twin'), 0xffffff);
        audio.sfx('powerup', { rate: 1.1 });
        audio.voice(slot.characterId, 'pickup', { playerIndex: slot.index, priority: 0 });
        break;
    }
  }

  private onLevelEnd(reason: 'trophy' | 'timeout' | 'timeout_tie', winner: number | null): void {
    // A finished ladder level counts for the player's saved progress (not when the match is quit).
    const id = this.state.ladderId;
    if (id && this.humanSeated && bridgeBrawlDef.ladder) progress.recordFinished(bridgeBrawlDef.id, bridgeBrawlDef.ladder, id);
    this.strip.finishRace(winner, reason === 'trophy');
    const name = winner !== null ? PLAYER_LABELS[this.seats[winner].index] : '';
    const title = reason === 'trophy' ? t('bb.trophy') : reason === 'timeout' ? t('bb.time_up') : t('bb.tie');
    const sub = reason === 'trophy'
      ? t('bb.reaches_trophy', { player: name })
      : reason === 'timeout' ? t('bb.leads_at_time', { player: name }) : t('bb.nobody_leads');
    new Banner(this, title, { subtitle: sub, ms: 1400, y: 300, sfx: null, color: winner !== null ? this.colorOf(winner) : PAL.focus });
    audio.sfx(reason === 'trophy' ? 'win' : 'alarm');
    audio.sfx('cheer', { volume: 0.7 });
    this.fx.shake(2, 120);
    if (winner !== null) this.rumble(winner, 0.5, 200);
  }

  // ---- frame -----------------------------------------------------------------------------------

  protected draw(alpha: number, dtMs: number): void {
    if (!this.sim) return;
    const dt = this.phase === 'paused' ? 0 : dtMs;
    const s = this.state;
    this.field.draw(s, alpha, dt);
    this.strip.update(dt);
    this.hud.update(s, dt, this.strip.heroes);
    this.card?.update(dt, s.phase === 'card' && s.phaseTimer >= TUNING.timing.cardMinTicks);
  }
}
