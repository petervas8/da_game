/**
 * Trigger Frenzy match scene. Feeds inputs to the pure sim, draws its state, and turns its events
 * into FX, SFX, voices and announcer cues. Never writes sim state. Sim player i is
 * `matchConfig.players[i]`; tags, colours and placements use `players[i].index`.
 */
import * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, type InputFrame } from '@/core/contracts';
import { audio } from '@/core/audio';
import { MatchScene } from '@/core/game/MatchScene';
import { quietBackdrop } from '@/core/fx';
import { flags } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { progress } from '@/core/progress';
import { settings } from '@/core/settings';
import { Banner } from '@/core/ui/Banner';
import { PAL } from '@/core/ui/palette';
import { text } from '@/core/ui/text';
import { triggerFrenzyDef } from '../def';
import { THEMES, type ThemeId } from '../data/themes';
import { TUNING } from '../data/tuning';
import { createTriggerSim, triggerBot, type TriggerEvent, type TriggerSim } from '../sim';
import { backdropKey } from '../assets';
import { C } from './art/colors';
import { COUNTER_Y, FRONT_Y, STAGE_LAMPS } from './art/stage';
import { BanditViews } from './BanditViews';
import { Hud } from './Hud';
import { PlayerViews } from './PlayerViews';
import { ScoreCard } from './ScoreCard';
import { registerTriggerSfx } from './sfx';
import { ensureThemeTextures, ensureTriggerTextures, SHEET } from './textures';
import { ThingViews } from './ThingViews';

/** Real-time hold of the final card before the FINISH banner (ticks; `?fast=1` shortens it). */
const FINAL_HOLD_TICKS = 200;

interface RowBanner {
  c: Phaser.GameObjects.Container;
  bornMs: number;
}

interface Pop {
  img: Phaser.GameObjects.Image;
  bornMs: number;
  lifeMs: number;
}

export class TriggerFrenzyScene extends MatchScene {
  private sim!: TriggerSim;
  private things!: ThingViews;
  private bandits!: BanditViews;
  private seats!: PlayerViews;
  private hud!: Hud;
  private card: ScoreCard | null = null;
  private bg: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[] = [];
  private lamps: { r: Phaser.GameObjects.Rectangle; period: number }[] = [];
  private slotCrates: Phaser.GameObjects.Image[] = [];
  private slotSteals: number[] = [];
  private rowBanners: RowBanner[] = [];
  private pops: Pop[] = [];
  private banner: Banner | null = null;
  private theme: ThemeId | null = null;
  private overAt = -1;
  private levelId = '';
  private hurried = false;
  private nowMs = 0;
  private xhairPos: { x: number; y: number }[] = [];

  constructor() {
    super({ key: triggerFrenzyDef.sceneKey });
  }

  // ---- build -----------------------------------------------------------------

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    registerTriggerSfx();
    ensureTriggerTextures(this);
    this.sim = createTriggerSim({ players: cfg.players.length, settings: cfg.settings, seed: cfg.seed });
    // the scene instance is reused on restart/rematch: reset every field here
    this.card = null;
    this.bg = [];
    this.lamps = [];
    this.slotCrates = [];
    this.slotSteals = [];
    this.rowBanners = [];
    this.pops = [];
    this.banner = null;
    this.theme = null;
    this.overAt = -1;
    this.levelId = '';
    this.hurried = false;
    this.nowMs = 0;
    this.xhairPos = cfg.players.map(() => ({ x: 0, y: 0 }));

    this.setTheme(this.sim.state.theme);
    this.things = new ThingViews(this);
    this.bandits = new BanditViews(this);
    this.seats = new PlayerViews(this, cfg.players);
    this.seats.resetInterp(this.sim.state.players);
    this.hud = new Hud(this, cfg.players);
    if (cfg.heatLabel) text(this, GAME_W / 2, 46, cfg.heatLabel, 'small', { align: 'center', color: PAL.orange }).setDepth(81);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  private onShutdown(): void {
    this.card?.destroy();
    this.card = null;
    this.banner?.destroy();
    this.banner = null;
  }

  /** Swap the backdrop layers and the counter slot crates to a theme. */
  private setTheme(theme: ThemeId): void {
    if (this.theme === theme) return;
    this.theme = theme;
    ensureThemeTextures(this, theme);
    for (const img of this.bg) img.destroy();
    for (const l of this.lamps) l.r.destroy();
    for (const c of this.slotCrates) c.destroy();
    this.bg = [
      this.add.image(0, 0, backdropKey(theme, 'far')).setOrigin(0, 0).setDepth(0),
      this.add.image(0, 0, backdropKey(theme, 'mid')).setOrigin(0, 0).setDepth(5),
      this.add.image(0, 0, backdropKey(theme, 'play')).setOrigin(0, 0).setDepth(10),
      this.add.image(0, FRONT_Y, backdropKey(theme, 'front')).setOrigin(0, 0).setDepth(50),
      // UPDATE_2 pop: sky and set recede, the lane set a little; targets and bandits keep full strength
      quietBackdrop(this, { depth: 8, amount: 0.3 }),
      quietBackdrop(this, { depth: 12, amount: 0.12, h: FRONT_Y }),
    ];
    this.lamps = STAGE_LAMPS[theme].map((l) => ({ r: this.add.rectangle(l.x, l.y, 3, 3, l.c).setDepth(6), period: l.period }));
    const slots = THEMES[theme].counterSlots;
    this.slotSteals = slots.map(() => 0);
    this.slotCrates = slots.map((s) => this.add.image(s.x + 50, COUNTER_Y + 2, SHEET.hud, 'slot_crate_0').setOrigin(0.5, 1).setDepth(41));
  }

  // ---- loop --------------------------------------------------------------------

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    return triggerBot(this.sim.state, simPlayer, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    const s = this.sim.state;
    this.seats.snapshot(s.players);
    this.things.snapshot(s.things);
    this.bandits.snapshot(s.bandits);
    for (const e of this.sim.step(inputs)) this.onEvent(e);
    if (s.phase === 'play' && !this.hurried && s.timeLeft === 600 && s.banditsChased < s.banditsTotal) {
      this.hurried = true;
      audio.announce('hurry_up', { priority: 1 });
    }
    if (this.sim.over && this.overAt >= 0) {
      const hold = flags.fast ? 40 : FINAL_HOLD_TICKS;
      const skip = this.tick - this.overAt > 60 && this.matchConfig.players.some((p, i) => !p.isBot && (inputs[i]?.pressed.a || inputs[i]?.pressed.y));
      if (this.tick - this.overAt >= hold || skip) this.finish();
    }
  }

  private finish(): void {
    const players = this.matchConfig.players;
    const placements = this.sim.placements().map((p) => ({ ...p, playerIndex: players[p.playerIndex].index }));
    this.finishMatch(placements);
  }

  protected draw(alpha: number, dtMs: number): void {
    if (this.phase === 'paused') return;
    this.nowMs += dtMs;
    const now = this.nowMs;
    const s = this.sim.state;
    this.things.sync(s.things, alpha, now);
    this.bandits.sync(s.bandits, alpha, now, s.tick);
    this.seats.draw(s.players, alpha, now, s.phase === 'play');
    s.players.forEach((p, i) => {
      const seat = this.seats.seats[i];
      this.xhairPos[i].x = Math.round(seat.px + (p.x - seat.px) * alpha);
      this.xhairPos[i].y = Math.round(seat.py + (p.y - seat.py) * alpha);
    });
    this.hud.update(s, this.xhairPos, now);
    const still = settings.get('reducedMotion');
    for (const l of this.lamps) l.r.setAlpha(still ? 0.6 : 0.25 + 0.55 * (Math.floor(now / (l.period / 2)) % 2));
    this.updateRowBanners(now);
    this.updatePops(now);
    this.updateCard(dtMs);
  }

  private updateCard(dtMs: number): void {
    const s = this.sim.state;
    const showFinal = s.phase === 'over' || (s.phase === 'clear' && s.levelIndex + 1 >= s.levelCount && s.phaseTick > 55);
    if (s.phase === 'card' || showFinal) {
      const cards = s.cards[s.cards.length - 1];
      if (!this.card && cards) {
        this.card = new ScoreCard(this, cards, this.matchConfig.players, { last: showFinal, solo: this.matchConfig.players.length === 1 });
      }
      if (this.card) {
        const left = s.phase === 'card' ? Math.max(0, Math.ceil((TUNING.flow.cardTicks - s.phaseTick) / 60)) : null;
        const canSkip = s.phase === 'card' && s.phaseTick >= TUNING.flow.cardSkipAfter && this.matchConfig.players.some((p) => !p.isBot);
        const human = this.matchConfig.players.find((p) => !p.isBot)?.deviceId ?? null;
        this.card.update(dtMs, left, canSkip, human);
      }
    } else if (this.card) {
      this.card.destroy();
      this.card = null;
    }
  }

  // ---- events ------------------------------------------------------------------

  private pan(x: number): number {
    return Math.max(-0.7, Math.min(0.7, (x / GAME_W) * 2 - 1)) * 0.7;
  }

  private slot(i: number) {
    return this.matchConfig.players[i];
  }

  private color(i: number): number {
    return PLAYER_COLORS[this.slot(i).index];
  }

  private onEvent(e: TriggerEvent): void {
    const now = this.nowMs;
    switch (e.type) {
      case 'level_start': {
        this.setTheme(e.theme);
        this.things.clear();
        this.bandits.clear();
        this.seats.resetInterp(this.sim.state.players);
        this.hurried = false;
        this.slotSteals.fill(0);
        this.slotCrates.forEach((c) => c.setFrame('slot_crate_0'));
        this.seats.seats.forEach((_, i) => this.seats.setHeroBase(i, 'idle'));
        const n = e.level;
        const total = this.sim.state.levelCount;
        this.levelId = e.levelId;
        const sub = t('trigger.level_sub', { intro: e.intro, set: t(`trigger.set_${e.theme}`) });
        this.showBanner(t('trigger.level_named', { n: e.ladderLevel, name: e.name.toUpperCase() }), { subtitle: sub, ms: 1500, sfx: 'drumroll', y: 178 });
        if (n === total && total > 1) audio.announce('final_round', { priority: 1 });
        else if (n > 1 && n <= 5) audio.announce(`round_${n}`, { priority: 1 });
        if (n === 1) {
          const k = this.sim.state.seed % this.matchConfig.players.length;
          const slot = this.slot(k);
          audio.voice(slot.characterId, 'intro', { playerIndex: slot.index, priority: 1 });
        }
        break;
      }
      case 'go':
        audio.sfx('go', { volume: 0.7 });
        if (e.level > 1) audio.announce('go', { priority: 1 });
        break;
      case 'spawn':
        if (e.kind === 'friendly') audio.sfx('step', { volume: 0.25, pan: this.pan(e.x) });
        else if (e.kind === 'hose' || e.kind === 'bucket') audio.sfx('pickup', { volume: 0.25, rate: 1.4, pan: this.pan(e.x) });
        break;
      case 'shot': {
        const { mx, my } = this.seats.onShot(e.player, e.x, e.y, now);
        audio.sfx(e.hose ? 'tf_hose' : 'tf_shot', { pan: this.pan(e.x) });
        this.fx.burst(mx, my, 'smoke', { count: 3 });
        this.fx.burst(mx, my, 'splash', { tint: this.color(e.player), count: 3, angle: 270 });
        const dev = this.slot(e.player).deviceId;
        if (dev && !this.slot(e.player).isBot) input.rumble(dev, 0.15, 35);
        break;
      }
      case 'dry':
        this.seats.onDry(e.player, now);
        audio.sfx('tf_dry', { pan: this.pan(e.x) });
        this.fx.floatText(Math.max(42, Math.min(918, e.x)), Math.max(52, e.y - 38), t('trigger.empty'), PAL.textMuted);
        break;
      case 'miss':
        this.seats.splat(e.player, e.x, e.y, this.laneAt(e.y), false, now);
        audio.sfx('tf_splat', { volume: 0.7, pan: this.pan(e.x) });
        break;
      case 'hit':
        this.onHit(e, now);
        break;
      case 'friendly_hit': {
        audio.sfx('tf_trombone');
        audio.sfx('tf_splat', { pan: this.pan(e.x) });
        this.seats.splat(e.player, e.x, e.y, 1, true, now);
        this.fx.floatText(e.x, e.y - 30, String(e.penalty), PAL.danger);
        this.redX(e.x, e.y, now);
        this.seats.heroAct(e.player, 'hurt', now, 700);
        const slot = this.slot(e.player);
        audio.voice(slot.characterId, 'hurt', { playerIndex: slot.index, priority: 1 });
        break;
      }
      case 'row_complete':
        this.rowBanner(e.x, e.y, e.player, e.bonus, now);
        audio.sfx('tf_fanfare');
        this.fx.burst(e.x, e.y, 'confetti');
        this.hitStop(3);
        audio.voice(this.slot(e.player).characterId, 'cheer', { playerIndex: this.slot(e.player).index, priority: 0 });
        break;
      case 'bandit_enter': {
        audio.sfx('tf_chitter', { pan: e.from === 'left' ? -0.6 : 0.6 });
        const x = e.from === 'left' ? 18 : GAME_W - 18;
        this.pop(SHEET.hud, 'alarm_0', x, THEMES[this.sim.state.theme].sneakY - 22, 1100, now);
        break;
      }
      case 'bandit_duck':
        audio.sfx('tf_bonk', { volume: 0.6, pan: this.pan(e.x) });
        this.fx.burst(e.x, e.y, 'hit', { count: 6 });
        break;
      case 'bandit_pop':
        audio.sfx('alarm', { volume: 0.6, pan: this.pan(e.x) });
        audio.sfx('tf_chitter', { pan: this.pan(e.x) });
        this.fx.burst(e.x, COUNTER_Y - 4, 'dust', { count: 6 });
        break;
      case 'bandit_hit':
        audio.sfx('tf_bonk', { pan: this.pan(e.x), rate: 1 + e.stage * 0.08 });
        this.fx.burst(e.x, e.y - 10, 'hit');
        break;
      case 'bandit_chased': {
        audio.sfx('tf_zip', { pan: this.pan(e.x) });
        this.fx.burst(e.x, e.y - 10, 'confetti');
        this.fx.ring(e.x, e.y - 6, C.yellow, 54, 320);
        this.hitStop(3);
        const slot = this.slot(e.player);
        audio.voice(slot.characterId, 'taunt', { playerIndex: slot.index, priority: 1 });
        this.seats.heroAct(e.player, 'victory', now, 700);
        break;
      }
      case 'ammo_stolen':
        this.onStolen(e.id, e.amounts, now);
        break;
      case 'refill': {
        audio.sfx('tf_reload', { pan: e.source === 'drip' ? 0 : this.pan(this.xhairPos[e.player]?.x ?? 480) });
        const label = t('trigger.ammo_plus', { n: e.amount });
        if (e.source === 'drip') {
          const a = this.hud.cardAnchor(e.player);
          this.fx.floatText(a.x, a.y, label, C.te3);
        } else {
          const p = this.sim.state.players[e.player];
          this.fx.floatText(p.x, p.y - 22, label, C.te3);
          this.fx.burst(p.x, p.y, 'sparkle');
          if (e.source === 'crate') audio.voice(this.slot(e.player).characterId, 'pickup', { playerIndex: this.slot(e.player).index, priority: 0 });
        }
        break;
      }
      case 'hose_start': {
        audio.sfx('powerup');
        const p = this.sim.state.players[e.player];
        this.fx.floatText(p.x, p.y - 22, t('trigger.hose'), C.te3);
        audio.voice(this.slot(e.player).characterId, 'battlecry', { playerIndex: this.slot(e.player).index, priority: 1 });
        break;
      }
      case 'hose_end':
        audio.sfx('ui_back', { volume: 0.5 });
        break;
      case 'level_end': {
        const cleared = e.reason === 'cleared';
        // A finished level counts for the ladder only when it was cleared, never on a timeout or a quit.
        if (cleared && this.levelId && triggerFrenzyDef.ladder) progress.recordFinished(triggerFrenzyDef.id, triggerFrenzyDef.ladder, this.levelId);
        this.showBanner(t(cleared ? 'trigger.cleared' : 'trigger.time_up'), { ms: 1100, sfx: cleared ? 'cheer' : 'lose', color: cleared ? PAL.focus : PAL.danger });
        const best = Math.max(...e.cards.map((c) => c.levelTotal));
        e.cards.forEach((c, i) => this.seats.setHeroBase(i, c.levelTotal === best && e.cards.length > 1 ? 'victory' : 'idle'));
        if (e.cards.some((c) => c.shots >= 10 && c.hits === c.shots)) audio.announce('perfect', { priority: 1 });
        break;
      }
      case 'card_end':
        this.card?.destroy();
        this.card = null;
        break;
      case 'match_end':
        this.onMatchEnd(e.placements);
        break;
      default:
        break;
    }
  }

  private onHit(e: Extract<TriggerEvent, { type: 'hit' }>, now: number): void {
    const col = this.color(e.player);
    if (e.points > 0) {
      // Keep scores above the aim label. Offset counter hits so the face and timer stay visible.
      const offset = e.kind === 'bandit' && e.lane === 2 ? (e.player % 2 ? 72 : -72) : 0;
      this.fx.floatText(Math.max(32, Math.min(928, e.x + offset)), Math.max(42, e.y - 40), `+${e.points}`, col);
    }
    const pan = this.pan(e.x);
    this.seats.splat(e.player, e.x, e.y, e.lane, true, now);
    switch (e.kind) {
      case 'disc':
        audio.sfx('tf_crack', { volume: 0.6, pan });
        audio.sfx(e.points >= 50 ? 'tf_ding_hi' : e.points >= 30 ? 'tf_ding_mid' : 'tf_ding_lo', { pan });
        this.fx.burst(e.x, e.y, 'splash', { tint: col, count: 6 });
        break;
      case 'gold':
        audio.sfx('tf_gold', { pan });
        this.fx.burst(e.x, e.y, 'sparkle');
        this.fx.ring(e.x, e.y, C.ol4, 30, 260);
        this.hitStop(2);
        break;
      case 'critter':
        audio.sfx(e.points >= 40 ? 'tf_ding_hi' : e.points >= 25 ? 'tf_ding_mid' : 'tf_ding_lo', { pan });
        audio.sfx('bounce', { volume: 0.5, pan });
        this.fx.burst(e.x, e.y, e.sub === 'pinata' ? 'confetti' : 'splash', { tint: e.sub === 'pinata' ? undefined : col, count: 8 });
        break;
      case 'drone':
        audio.sfx('tf_crack', { pan });
        audio.sfx('tf_ding_hi', { pan });
        this.fx.burst(e.x, e.y, 'debris', { tint: C.orange });
        break;
      case 'crate':
        audio.sfx('tf_crack', { pan });
        this.fx.burst(e.x, e.y, 'debris', { tint: C.br2 });
        break;
      case 'bucket':
        this.fx.burst(e.x, e.y, 'splash', { tint: C.yellow, count: 10 });
        break;
      case 'hose':
        this.fx.burst(e.x, e.y, 'splash', { tint: C.te3, count: 10 });
        break;
      default:
        break;
    }
  }

  private onStolen(id: number, amounts: readonly number[], now: number): void {
    audio.sfx('tf_steal');
    audio.sfx('alarm', { volume: 0.5 });
    this.fx.shake(5, 220);
    this.bandits.markSteal(id, this.sim.state.tick);
    const b = this.sim.state.bandits.find((x) => x.id === id);
    if (b) {
      this.slotSteals[b.slot] = Math.min(2, (this.slotSteals[b.slot] ?? 0) + 1);
      this.slotCrates[b.slot]?.setFrame(`slot_crate_${this.slotSteals[b.slot]}`);
      this.fx.floatText(b.x, b.y - 64, t('trigger.stolen'), PAL.danger);
    }
    let voiced = false;
    amounts.forEach((n, i) => {
      if (n <= 0) return;
      const a = this.hud.cardAnchor(i);
      this.fx.floatText(a.x, a.y, t('trigger.ammo_minus', { n }), PAL.danger);
      this.seats.heroAct(i, 'hurt', now, 500);
      // the loot bag flies from this seat's launcher to the raccoon
      if (b) this.flyBag(this.seats.launcherTop(i), { x: b.x, y: b.y - 10 }, i * 60);
      if (!voiced) {
        voiced = true;
        audio.voice(this.slot(i).characterId, 'surprise', { playerIndex: this.slot(i).index, priority: 1 });
      }
    });
  }

  private onMatchEnd(placements: readonly { playerIndex: number; rank: number }[]): void {
    this.overAt = this.tick;
    const players = this.matchConfig.players;
    const n = players.length;
    const worst = Math.max(...placements.map((p) => p.rank));
    placements.forEach((p) => {
      const slot = players[p.playerIndex];
      const anim = p.rank === 1 ? 'victory' : n > 1 && p.rank === worst ? 'ko' : 'idle';
      this.seats.setHeroBase(p.playerIndex, anim);
      if (p.rank === 1) audio.voice(slot.characterId, 'victory', { playerIndex: slot.index, priority: 2 });
      else if (p.rank === worst) audio.voice(slot.characterId, 'defeat', { playerIndex: slot.index, priority: 0 });
    });
    const winners = placements.filter((p) => p.rank === 1);
    if (n > 1 && winners.length === 1) audio.announce(`player_${players[winners[0].playerIndex].index + 1}_wins`, { priority: 2 });
    else if (n > 1) audio.announce('draw', { priority: 2 });
  }

  // ---- small FX helpers -------------------------------------------------------

  private laneAt(y: number): number {
    return y < 236 ? 0 : y < 350 ? 1 : 2;
  }

  private showBanner(label: string, opts: { subtitle?: string; ms: number; sfx?: string; y?: number; color?: number }): void {
    this.banner?.destroy();
    this.banner = new Banner(this, label, { ...opts, depth: 88 });
  }

  /** Red X over a friendly that got hit (ART_NEEDS: never colour alone: an X shape). */
  private redX(x: number, y: number, now: number): void {
    this.pop(SHEET.hud, 'red_x', x, y, 700, now);
  }

  private pop(key: string, frame: string, x: number, y: number, lifeMs: number, now: number): void {
    const img = this.add.image(Math.round(x), Math.round(y), key, frame).setDepth(64);
    this.pops.push({ img, bornMs: now, lifeMs });
  }

  private updatePops(now: number): void {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      const age = now - p.bornMs;
      if (age >= p.lifeMs) {
        p.img.destroy();
        this.pops.splice(i, 1);
        continue;
      }
      const k = age / p.lifeMs;
      p.img.setAlpha(k > 0.7 ? (1 - k) / 0.3 : 1);
      p.img.setVisible(!settings.get('flashes') || settings.get('reducedMotion') || Math.floor(age / 250) % 2 === 0 || k > 0.5);
    }
  }

  /** "FULL ROW!" plate at the row, in the scorer's colour band. */
  private rowBanner(x: number, y: number, player: number, bonus: number, now: number): void {
    const cx = Math.round(Math.max(80, Math.min(GAME_W - 80, x)));
    const cy = Math.round(Math.max(78, y - 96));
    const c = this.add.container(cx, cy).setDepth(65);
    const plate = this.add.image(0, 0, SHEET.hud, 'banner_full_row');
    const label = text(this, 0, -13, t('trigger.full_row'), 'title', { align: 'center', outline: true, color: PAL.white });
    const pts = text(this, 0, 5, `+${bonus}`, 'body', { align: 'center', color: PAL.ink, shadow: false });
    const band = this.add.rectangle(0, 20, 40, 3, this.color(player));
    c.add([plate, band, label, pts]);
    if (!settings.get('reducedMotion')) {
      this.fx.squash(c, 0.85, 0.7, 160);
    }
    this.rowBanners.push({ c, bornMs: now });
  }

  private updateRowBanners(now: number): void {
    for (let i = this.rowBanners.length - 1; i >= 0; i--) {
      const b = this.rowBanners[i];
      const age = now - b.bornMs;
      if (age > 1100) {
        b.c.destroy();
        this.rowBanners.splice(i, 1);
      } else if (age > 800) b.c.setAlpha(1 - (age - 800) / 300);
    }
  }

  private flyBag(from: { x: number; y: number }, to: { x: number; y: number }, delay: number): void {
    const bag = this.add.image(from.x, from.y, SHEET.bandit, 'bandit_bag_idle').setDepth(63);
    if (settings.get('reducedMotion')) {
      this.time.delayedCall(350, () => bag.destroy());
      return;
    }
    const peak = Math.min(from.y, to.y) - 60;
    const st = { u: 0 };
    this.tweens.add({
      targets: st, u: 1, duration: 420, delay, ease: 'Sine.easeInOut',
      onUpdate: () => {
        const u = st.u;
        bag.setPosition(
          Math.round(from.x + (to.x - from.x) * u),
          Math.round((1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * peak + u * u * to.y),
        );
      },
      onComplete: () => bag.destroy(),
    });
  }
}
