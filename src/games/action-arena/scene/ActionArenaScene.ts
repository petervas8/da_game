/**
 * Action Arena match scene. Feeds inputs to the pure sim, draws its state and turns its events into
 * FX, SFX, voices and announcer cues. Never writes sim state. Sim player i is `matchConfig.players[i]`;
 * the sim reports placements by `PlayerSlot.index` (we pass it as `slotIndex`).
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W, PLAYER_COLORS, type InputFrame, type Placement, type PlayerSlot, type VoiceEvent } from '@/core/contracts';
import { audio } from '@/core/audio';
import { MatchScene } from '@/core/game/MatchScene';
import { BURST_PRESETS } from '@/core/fx';
import { flags } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { progress } from '@/core/progress';
import { settings } from '@/core/settings';
import { Banner } from '@/core/ui/Banner';
import { PAL } from '@/core/ui/palette';
import { text } from '@/core/ui/text';
import { heroIconKey } from '@/core/ui/PlayerBadge';
import { chooseHdPortrait, setPortraitCrop } from '@/core/characters';
import { getCharacter } from '@/data/characters';
import type { MenuItem } from '@/core/ui/MenuList';
import {
  ComboTracker, DEFAULT_TRAINING, InputLog, applyTrainingRules, createDummyMemory, cycleDummy, dummyInput,
  type DummyMemory, type TrainingSettings, type TrainingToggle,
} from '../training';
import { TrainingHud } from './TrainingHud';
import { HeroPicker, MoveListPanel } from './TrainingPanels';
import { actionArenaDef } from '../def';
import { arenaBot, createArenaSim, type ArenaEvent, type ArenaSim } from '../sim';
import { EntityViews } from './EntityViews';
import { FighterViews } from './FighterViews';
import { Hud } from './Hud';
import { registerArenaSfx, SFX_ALIAS } from './sfx';
import { StageView } from './StageView';
import { ArenaTextures } from './textures';

/** Ticks between the end of the match and the hand-over (victory pose). */
const OVER_HOLD = 170;
/** Final-hit freeze frame (ticks). */
const FINAL_FREEZE = 26;
/** A hero speaks at most once per this many ms. */
const VOICE_GAP_MS = 2000;

/** Bespoke hero FX by cue name (data, not per-hero code). Offsets in facing space from the feet. */
interface CueFx { frames: string; ms: number; ox: number; oy: number; follow?: boolean; originX?: number; originY?: number; quake?: boolean }
const CUE_FX: Record<string, CueFx> = {
  tux_root_access: { frames: 'arena_fx_root', ms: 900, ox: 0, oy: -36, follow: true },
  tux_sudo_punch: { frames: 'arena_fx_sudo', ms: 200, ox: 26, oy: -34 },
  tux_slide: { frames: 'arena_fx_ice_trail', ms: 420, ox: -16, oy: -4, follow: true },
  tux_reboot: { frames: 'arena_fx_reboot', ms: 320, ox: 0, oy: -6 },
  tux_kernel_panic: { frames: '', ms: 0, ox: 0, oy: 0, quake: true },
  mcpain_pistol: { frames: 'arena_fx_muzzle', ms: 120, ox: 28, oy: -34 },
  mcpain_haymaker: { frames: 'arena_fx_tape', ms: 300, ox: 18, oy: -38, follow: true },
  bride_candelabra: { frames: 'arena_fx_flame', ms: 320, ox: 24, oy: -42, follow: true },
  bride_glide: { frames: 'arena_fx_veil', ms: 600, ox: 0, oy: -70, follow: true },
  deadfool_spring_glove: { frames: 'arena_fx_spring', ms: 260, ox: 12, oy: -34, originX: 0 },
  deadfool_plot_armor: { frames: 'arena_fx_plot', ms: 420, ox: 0, oy: -40 },
  gov_minigun: { frames: 'arena_fx_spinup', ms: 300, ox: 24, oy: -30, follow: true },
  gov_mud_camo: { frames: 'arena_fx_mud', ms: 900, ox: 0, oy: 2, follow: true, originY: 1 },
  gov_veto_slam: { frames: '', ms: 0, ox: 0, oy: 0, quake: true },
};

/** Training needs a sparring partner: make sure one seat is a CPU dummy (adds a seat when there is room). */
function ensureDummy(players: PlayerSlot[]): void {
  if (players.some((p) => p.isBot)) return;
  const free = [0, 1, 2, 3].find((i) => !players.some((p) => p.index === i));
  const first = players[0];
  if (free !== undefined && first) {
    players.push({ index: free, deviceId: null, characterId: first.characterId, variant: (first.variant + 1) % 4, isBot: true, botLevel: 2, connected: true });
  } else if (players.length > 1) {
    players[players.length - 1].isBot = true;
  }
}

/** Frame-animated FX image (sparks, KO bursts, cue overlays), pooled. */
interface Anim {
  img: Phaser.GameObjects.Image;
  base: string;
  n: number;
  ms: number;
  age: number;
  follow: number;
  ox: number;
  oy: number;
  used: boolean;
}

interface Stamp {
  obj: Phaser.GameObjects.GameObject & { setAlpha(a: number): unknown };
  age: number;
  life: number;
}

export class ActionArenaScene extends MatchScene {
  private sim!: ArenaSim;
  private tex!: ArenaTextures;
  private stage!: StageView;
  private ents!: EntityViews;
  private heroes!: FighterViews;
  private hud!: Hud;
  private tether!: Phaser.GameObjects.Graphics;
  private fxAnims: Anim[] = [];
  private stamps: Stamp[] = [];
  private banner: Banner | null = null;
  private voiceAt: number[] = [];
  private nowMs = 0;
  private overAt = -1;
  private started = false;
  private recorded = false;
  /** Finisher prop (anvil, sack...) and the super cut-in, built on demand. */
  private prop: Phaser.GameObjects.Image | null = null;
  private cutIn: Phaser.GameObjects.Container | null = null;
  /** Training mode state (null in a normal match). */
  private training: {
    set: TrainingSettings;
    mem: DummyMemory[];
    logs: InputLog[];
    combo: ComboTracker;
    hud: TrainingHud | null;
    /** Tick at which a finished round resets (-1 = none). */
    resetAt: number;
  } | null = null;
  private subPanel: { destroy(): void } | null = null;
  /** Voice subtitles sit just above the bottom HUD cards (CARD_Y = 478). */
  protected override subtitleBottom = 474;

  constructor() {
    super({ key: actionArenaDef.sceneKey });
  }

  // ---- build -------------------------------------------------------------------------

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    registerArenaSfx();
    // the scene instance is reused on restart/rematch: reset every field here
    this.fxAnims = [];
    this.stamps = [];
    this.banner = null;
    this.voiceAt = cfg.players.map(() => -VOICE_GAP_MS);
    this.nowMs = 0;
    this.overAt = -1;
    this.started = false;
    this.recorded = false;
    this.prop = null;
    this.cutIn = null;
    this.subPanel = null;
    this.training = null;
    if (cfg.settings.mode === 'training') {
      ensureDummy(cfg.players);
      this.training = {
        set: { ...DEFAULT_TRAINING },
        mem: cfg.players.map(() => createDummyMemory()),
        logs: cfg.players.map(() => new InputLog()),
        combo: new ComboTracker(),
        hud: null,
        resetAt: -1,
      };
    }
    this.tex = new ArenaTextures(this);
    this.buildWorld();
    this.tether = this.add.graphics().setDepth(58);
    if (cfg.heatLabel) text(this, GAME_W / 2, 36, cfg.heatLabel, 'small', { align: 'center', color: PAL.orange }).setDepth(81);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  /** Sim + everything that draws it. Training rebuilds it for reset and hero switch. */
  private buildWorld(): void {
    const cfg = this.matchConfig;
    const tr = this.training;
    // Training: no clock, no items, no hazards, a fixed stage, no entrance pose (you can act at once)
    const settingsIn = tr ? {
      ...cfg.settings, mode: 'deathmatch', timeLimit: 0, items: 'off', hazards: false,
      arena: cfg.settings.arena === 'by_level' || cfg.settings.arena === 'random' ? 'rooftop' : cfg.settings.arena,
    } : cfg.settings;
    this.sim = createArenaSim({
      players: cfg.players.map((p) => ({ kitId: getCharacter(p.characterId).arenaKitId || p.characterId, slotIndex: p.index })),
      settings: settingsIn,
      seed: cfg.seed,
      ...(tr ? { entranceTicks: 0 } : {}),
    });
    if (tr) applyTrainingRules(this.sim.rules, tr.set, cfg.players.map((p) => !p.isBot));
    this.stage = new StageView(this, this.tex, this.fx, this.sim.state);
    this.ents = new EntityViews(this, this.tex, this.fx, this.sim.kits);
    this.heroes = new FighterViews(this, this.tex, this.fx, cfg.players, this.sim.kits);
    this.heroes.snapshot(this.sim.state.fighters);
    this.hud = new Hud(this, cfg.players, this.sim.state, this.sim.kits);
    if (tr) {
      tr.hud?.destroy();
      tr.hud = new TrainingHud(this, cfg.players.map((p, seat) => ({ seat, deviceId: p.deviceId, slot: p.index })).filter((_, seat) => !cfg.players[seat].isBot));
      tr.logs.forEach((l) => l.clear());
      tr.combo.reset();
      tr.resetAt = -1;
    }
  }

  private destroyWorld(): void {
    this.heroes.destroy();
    this.hud.destroy();
    this.stage.destroy();
    this.ents.destroy();
  }

  private onShutdown(): void {
    this.banner?.destroy();
    this.banner = null;
    this.prop?.destroy();
    this.prop = null;
    this.cutIn?.destroy();
    this.cutIn = null;
    this.subPanel?.destroy();
    this.subPanel = null;
    this.training?.hud?.destroy();
    this.destroyWorld();
    this.fxAnims = [];
    this.stamps = [];
  }

  // ---- loop --------------------------------------------------------------------------

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    const tr = this.training;
    if (tr) return dummyInput(this.sim.state, this.sim.kits, simPlayer, tr.set.dummy, tr.mem[simPlayer]);
    return arenaBot(this.sim.state, simPlayer, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    const s = this.sim.state;
    if (!this.started) {
      this.started = true;
      const k = s.seed % this.players.length;
      this.voice(k, 'intro', true);
      this.showLevelCard();
    }
    this.stage.snapshot(s);
    this.heroes.snapshot(s.fighters);
    const tr = this.training;
    if (tr) this.trainingTick(inputs);
    for (const e of this.sim.step(inputs)) {
      this.onEvent(e);
      if (tr && e.type === 'hit') tr.combo.hit(e.attacker, e.damage, e.combo);
    }
    this.heroes.tick(s.fighters, s.tick);
    if (tr) {
      // a KO or a time out never ends a training session: wait a moment, then stand everyone up again
      if (this.sim.over && tr.resetAt < 0) tr.resetAt = this.tick + 70;
      if (tr.resetAt >= 0 && this.tick >= tr.resetAt) this.resetTraining();
      return;
    }
    if (this.sim.over) {
      if (this.overAt < 0) this.overAt = this.tick;
      const hold = flags.fast ? 50 : OVER_HOLD;
      if (this.tick - this.overAt >= hold) this.finish();
    }
  }

  // ---- training ---------------------------------------------------------------------

  private trainingTick(inputs: InputFrame[]): void {
    const tr = this.training!;
    this.players.forEach((p, i) => {
      if (!p.isBot) tr.logs[i].push(inputs[i]);
    });
    tr.combo.tick();
  }

  /** Stand everyone up at the start positions with fresh meters. Settings and heroes stay. */
  private resetTraining(): void {
    const tr = this.training;
    if (!tr) return;
    this.destroyWorld();
    tr.mem.forEach((m, i) => { tr.mem[i] = createDummyMemory(); void m; });
    this.buildWorld();
    input.clearLatches();
  }

  private kitIdOf(seat: number): string {
    const slot = this.players[seat];
    return getCharacter(slot.characterId).arenaKitId || slot.characterId;
  }

  protected override pauseItems(): MenuItem[] {
    const on = (b: boolean) => t(b ? 'pause.on' : 'pause.off');
    const tr = this.training;
    if (!tr) {
      return [
        { id: 'resume', label: t('pause.resume') },
        { id: 'moves', label: t('pause.move_list') },
        { id: 'restart', label: t('pause.restart') },
        { id: 'quit', label: t('pause.quit') },
      ];
    }
    return [
      { id: 'resume', label: t('pause.resume') },
      { id: 'moves', label: t('pause.move_list') },
      { id: 'dummy', label: t('training.dummy'), value: t(`training.dummy.${tr.set.dummy}`) },
      { id: 'refill', label: t('training.refill'), value: on(tr.set.refill) },
      { id: 'meter', label: t('training.meter'), value: on(tr.set.meter) },
      { id: 'ammo', label: t('training.ammo'), value: on(tr.set.ammo) },
      { id: 'hitboxes', label: t('training.hitboxes'), value: on(tr.set.hitboxes) },
      { id: 'hero', label: t('pause.switch_hero') },
      { id: 'reset', label: t('pause.reset') },
      { id: 'quit', label: t('pause.quit') },
    ];
  }

  protected override onPauseChange(id: string, dir: -1 | 1): void {
    const tr = this.training;
    if (!tr) return;
    if (id === 'dummy') tr.set.dummy = cycleDummy(tr.set.dummy, dir);
    else if (id === 'refill' || id === 'meter' || id === 'ammo' || id === 'hitboxes') {
      const k: TrainingToggle = id;
      tr.set[k] = !tr.set[k];
    }
    applyTrainingRules(this.sim.rules, tr.set, this.players.map((p) => !p.isBot));
  }

  protected override onPauseItem(id: string, who: { playerIndex: number; deviceId: string }): boolean {
    const seat = Math.max(0, this.players.findIndex((p) => p.index === who.playerIndex));
    if (id === 'moves') {
      this.hidePauseMenu();
      const name = getCharacter(this.players[seat].characterId).name;
      this.openPanel(new MoveListPanel(this, this.kitIdOf(seat), name, who.deviceId, () => this.closePanel()));
      return false;
    }
    if (id === 'hero' && this.training) {
      this.hidePauseMenu();
      this.openPanel(new HeroPicker(this, this.players[seat].characterId, who.deviceId, (hero) => {
        this.players[seat].characterId = hero as typeof this.players[number]['characterId'];
        this.closePanel();
        this.resetTraining();
        this.resumeFromSubPanel();
      }, () => this.closePanel()));
      return false;
    }
    if (id === 'reset') {
      this.resetTraining();
      return true;
    }
    return false;
  }

  private openPanel(p: { destroy(): void }): void {
    this.subPanel?.destroy();
    this.subPanel = p;
  }

  private closePanel(): void {
    // destroy next frame: the panel is mid-update when it asks to close
    const p = this.subPanel;
    this.subPanel = null;
    this.time.delayedCall(0, () => {
      p?.destroy();
      this.showPauseMenu();
    });
  }

  /** Ladder level title and its one honest "what is new" line, at the top for a few seconds. */
  private showLevelCard(): void {
    const row = this.ladderRow();
    if (!row) return;
    const n = this.sim.state.settings.ladderLevel;
    const total = actionArenaDef.ladder?.length ?? 0;
    const head = text(this, GAME_W / 2, 66, t('arena.level_card', { n, total, name: row.name.toUpperCase() }), 'title', { align: 'center', color: PAL.focus, outline: true }).setDepth(81);
    this.stamp(head, 4200);
    if (row.intro) this.stamp(text(this, GAME_W / 2, 96, row.intro, 'body', { align: 'center', color: PAL.text, outline: true }).setDepth(81), 4200);
  }

  private ladderRow() {
    const id = this.sim.state.settings.ladderId;
    return id ? actionArenaDef.ladder?.find((l) => l.id === id) : undefined;
  }

  private finish(): void {
    const s = this.sim.state;
    // A finished ladder level counts for the player's saved progress (not when the match is quit).
    const id = s.settings.ladderId;
    if (id && !this.recorded && actionArenaDef.ladder && this.players.some((p) => !p.isBot)) {
      this.recorded = true;
      progress.recordFinished(actionArenaDef.id, actionArenaDef.ladder, id);
    }
    const placements: Placement[] = this.sim.placements().map((p) => {
      const i = this.players.findIndex((slot) => slot.index === p.playerIndex);
      const st = s.fighters[i]?.stats;
      if (!st) return p;
      const parts = [p.detail ?? `${st.kos} KO`];
      if (st.falls > 0) parts.push(`${st.falls} ${st.falls === 1 ? 'fall' : 'falls'}`);
      if (st.longestCombo >= 2) parts.push(`${st.longestCombo}-hit combo`);
      return { ...p, detail: parts.join(' · ') };
    });
    this.finishMatch(placements);
  }

  protected draw(alpha: number, dtMs: number): void {
    if (this.phase === 'paused') return;
    this.nowMs += dtMs;
    const s = this.sim.state;
    this.stage.sync(s, alpha, this.nowMs);
    this.ents.sync(s, alpha, this.nowMs);
    this.heroes.draw(s.fighters, alpha, dtMs, this.nowMs);
    this.hud.update(s, dtMs, this.nowMs);
    if (this.training?.hud) this.training.hud.update(s, this.sim.kits, this.training.logs, this.training.combo, this.training.set);
    this.drawTethers();
    this.updateAnims(dtMs);
    this.updateStamps(dtMs);
  }

  /** Hose / rope ladder from a hero to the ledge corner it is pulling toward. */
  private drawTethers(): void {
    const g = this.tether;
    g.clear();
    for (const f of this.sim.state.fighters) {
      if (!Number.isFinite(f.tetherX) || f.act !== 'attack') continue;
      const c = this.heroes.centre(f.index);
      g.lineStyle(3, 0x18141f, 1).lineBetween(c.x, c.y, Math.round(f.tetherX), Math.round(f.tetherY));
      g.lineStyle(1, 0xe6904e, 1).lineBetween(c.x, c.y, Math.round(f.tetherX), Math.round(f.tetherY));
      g.fillStyle(0xc7dcd0, 1).fillRect(Math.round(f.tetherX) - 2, Math.round(f.tetherY) - 2, 4, 4);
    }
  }

  // ---- helpers ---------------------------------------------------------------------------

  private color(i: number): number {
    return PLAYER_COLORS[this.players[i]?.index ?? 0];
  }

  private pan(x: number): number {
    return Math.max(-0.7, Math.min(0.7, (x / GAME_W) * 2 - 1));
  }

  private rumble(i: number, strength: number, ms: number): void {
    const slot = this.players[i];
    if (slot && !slot.isBot && slot.deviceId) input.rumble(slot.deviceId, strength, ms);
  }

  /** Hero line, at most one per hero per 2 s (victory always plays). */
  private voice(i: number, event: VoiceEvent, force = false): void {
    const slot = this.players[i];
    if (!slot) return;
    if (!force && this.nowMs - (this.voiceAt[i] ?? -VOICE_GAP_MS) < VOICE_GAP_MS) return;
    if (audio.voice(slot.characterId, event, { playerIndex: slot.index, priority: event === 'victory' || event === 'ko' ? 2 : undefined })) this.voiceAt[i] = this.nowMs;
  }

  private play(base: string, x: number, y: number, ms: number, opts: { angle?: number; follow?: number; ox?: number; oy?: number; originX?: number; originY?: number; flip?: boolean; tint?: number; depth?: number } = {}): void {
    const n = this.tex.count(base);
    const first = n > 0 ? this.tex.frame(`${base}_0`) : this.tex.frame(base);
    if (!first) return;
    let a = this.fxAnims.find((k) => !k.used);
    if (!a) {
      a = { img: this.add.image(0, 0, first.key, first.frame), base, n: 0, ms: 0, age: 0, follow: -1, ox: 0, oy: 0, used: true };
      this.fxAnims.push(a);
    }
    this.tex.set(a.img, first);
    Object.assign(a, { base, n: Math.max(1, n), ms, age: 0, follow: opts.follow ?? -1, ox: opts.ox ?? 0, oy: opts.oy ?? 0, used: true });
    a.img.setPosition(Math.round(x), Math.round(y)).setAngle(opts.angle ?? 0).setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5)
      .setFlipX(opts.flip ?? false).setDepth(opts.depth ?? 62).setAlpha(1).setVisible(true);
    if (opts.tint !== undefined) a.img.setTint(opts.tint);
    else a.img.clearTint();
  }

  private updateAnims(dtMs: number): void {
    const fs = this.sim.state.fighters;
    for (const a of this.fxAnims) {
      if (!a.used) continue;
      a.age += dtMs;
      if (a.age >= a.ms) {
        a.used = false;
        a.img.setVisible(false);
        continue;
      }
      const i = Math.min(a.n - 1, Math.floor((a.age / a.ms) * a.n));
      const ref = a.n > 1 ? this.tex.frame(`${a.base}_${i}`) : null;
      if (ref) this.tex.set(a.img, ref);
      if (a.follow >= 0) {
        const f = fs[a.follow];
        const v = this.heroes.views[a.follow];
        if (f && v) {
          a.img.setPosition(Math.round(v.cs.x + a.ox * f.facing), Math.round(v.cs.y + a.oy)).setFlipX(f.facing < 0);
          a.img.setVisible(v.cs.body.visible);
        }
      }
    }
  }

  private stamp(obj: Stamp['obj'], life: number): void {
    this.stamps.push({ obj, age: 0, life });
  }

  private updateStamps(dtMs: number): void {
    for (let i = this.stamps.length - 1; i >= 0; i--) {
      const s = this.stamps[i];
      s.age += dtMs;
      const k = s.age / s.life;
      if (k >= 1) {
        s.obj.destroy();
        this.stamps.splice(i, 1);
      } else if (k > 0.7) s.obj.setAlpha((1 - k) / 0.3);
    }
  }

  private showBanner(label: string, opts: { subtitle?: string; ms: number; color?: number; sfx?: string | null }): void {
    this.banner?.destroy();
    this.banner = new Banner(this, label, { ...opts, y: 170, depth: 88 });
  }

  /** Big centred number / word that pops (countdowns, GO). */
  private bigText(label: string, y: number, color: number = PAL.focus, life = 700): void {
    const tx = text(this, GAME_W / 2, y, label, 'display', { align: 'center', valign: 'middle', outline: true, color }).setDepth(87);
    this.fx.squash(tx, 1.6, 1.6, 200);
    this.stamp(tx, life);
  }

  // ---- events ----------------------------------------------------------------------------

  private onEvent(e: ArenaEvent): void {
    const s = this.sim.state;
    switch (e.type) {
      case 'hit':
        this.onHit(e);
        break;
      case 'block':
        audio.sfx('aa_shield_hit', { pan: this.pan(e.x), rate: e.chip > 0 ? 0.85 : 1 });
        this.play('arena_fx_clank', e.x, e.y, 90, { tint: this.color(e.victim) });
        this.rumble(e.victim, 0.15, 40);
        break;
      case 'guardCrush':
        audio.sfx('aa_shield_break', { pan: this.pan(e.x) });
        this.play('arena_fx_shield_crack', e.x, e.y, 360, { tint: this.color(e.victim) });
        this.fx.shake(4, 180);
        this.fx.floatText(e.x, e.y - 50, t('arena.guard_crush'), PAL.danger);
        this.rumble(e.victim, 0.6, 200);
        break;
      case 'throwBreak':
        audio.sfx('aa_clash', { pan: this.pan(e.x) });
        this.play('arena_fx_clash', e.x, e.y, 200);
        this.fx.floatText(e.x, e.y - 30, t('arena.throw_break'), this.color(e.victim));
        break;
      case 'string':
        if (e.step === 1) {
          const f = s.fighters[e.player];
          if (f) this.fx.floatText(f.x, f.y - 96, e.name, this.color(e.player));
        }
        break;
      case 'super':
        this.onSuper(e);
        break;
      case 'meterFull': {
        const a = this.hud.anchor(e.player);
        this.fx.floatText(a.x - 60, a.y - 10, t('arena.super_ready'), 0x8fd3ff);
        audio.sfx('powerup', { volume: 0.35, rate: 1.3 });
        break;
      }
      case 'weaponEmpty': {
        const f = s.fighters[e.player];
        audio.sfx('step', { rate: 1.6, volume: 0.6 });
        if (f) this.fx.floatText(f.x, f.y - 80, t('arena.ammo_empty'), PAL.textMuted);
        break;
      }
      case 'finishWindow':
        this.showBanner(t('arena.finish_em'), { subtitle: t('arena.finish_hint'), ms: Math.round((e.ticks * 1000) / 60), color: PAL.danger, sfx: 'drumroll' });
        this.voice(e.winner, 'taunt', true);
        break;
      case 'finisher':
        this.banner?.destroy();
        this.banner = null;
        this.bigText(t('arena.finisher'), 120, this.color(e.player), 1400);
        this.fx.floatText(GAME_W / 2, 160, e.name, PAL.text);
        break;
      case 'finisherStep':
        this.onFinisherStep(e);
        break;
      case 'finisherMissed':
        this.banner?.destroy();
        this.banner = null;
        this.fx.floatText(GAME_W / 2, 150, t('arena.finisher_missed'), PAL.textMuted);
        break;
      case 'noScratch':
        this.time.delayedCall(flags.fast ? 50 : 700, () => this.bigText(t('arena.no_scratch'), 250, PAL.good, 1600));
        break;
      case 'clash':
        audio.sfx('aa_clash', { pan: this.pan(e.x) });
        this.play('arena_fx_clash', e.x, e.y, 200);
        this.fx.burst(e.x, e.y, 'spark', { count: 8 });
        this.fx.shake(2, 100);
        break;
      case 'counter':
        audio.sfx('aa_counter', { pan: this.pan(e.x) });
        this.play('arena_fx_counter', e.x, e.y, 260);
        this.fx.floatText(e.x, e.y - 46, t('arena.counter'), this.color(e.player));
        break;
      case 'reflect':
        audio.sfx('block', { pan: this.pan(e.x), rate: 1.4 });
        this.play('arena_fx_reflect', e.x, e.y, 200);
        break;
      case 'bubblePop':
        audio.sfx('splash', { pan: this.pan(e.x) });
        this.fx.burst(e.x, e.y, 'splash', { count: 10 });
        this.fx.ring(e.x, e.y, 0x8fd3ff, 30, 260);
        break;
      case 'status':
        if (e.kind === 'freeze') audio.sfx('freeze');
        break;
      case 'grab':
        audio.sfx('whoosh', { rate: 0.7, volume: 0.6, pan: this.pan(e.x) });
        this.fx.burst(e.x, e.y, 'hit', { count: 4 });
        break;
      case 'ko':
        this.onKo(e);
        break;
      case 'eliminated': {
        const a = this.hud.anchor(e.player);
        this.fx.floatText(a.x, a.y, t('arena.out'), PAL.danger);
        break;
      }
      case 'respawn':
        audio.sfx('powerup', { volume: 0.4, pan: this.pan(e.x) });
        this.fx.ring(e.x, e.y + 6, this.color(e.player), 34, 400);
        this.fx.burst(e.x, e.y, 'sparkle', { count: 6 });
        break;
      case 'move':
        if (e.slot === 'special' || e.slot === 'signature') this.voice(e.player, 'special');
        break;
      case 'cue':
        this.onCue(e);
        break;
      case 'voice':
        this.voice(e.player, e.event, e.event === 'ko' || e.event === 'victory');
        break;
      case 'motion':
        this.onMotion(e);
        break;
      case 'entitySpawn':
        if (e.kind === 'blast') {
          this.fx.shake(3, 140);
          this.fx.burst(e.x, e.y, 'smoke', { count: 4 });
        }
        break;
      case 'entityEnd':
        this.ents.onEnd(e.reason, e.x, e.y);
        break;
      case 'trapTriggered':
        if (e.effect === 'slip') audio.sfx('bounce', { pan: this.pan(e.x) });
        else this.fx.burst(e.x, e.y, 'spark', { count: 5 });
        break;
      case 'craneStart':
        audio.sfx('aa_crane', { pan: this.pan(e.targetX) });
        break;
      case 'itemPickup': {
        const f = s.fighters[e.player];
        audio.sfx(e.kind === 'drink' || e.kind === 'bubble' ? 'powerup' : 'pickup', { pan: this.pan(f?.x ?? 480) });
        if (f) {
          this.fx.burst(f.x, f.y - 30, 'sparkle', { count: 6 });
          if (e.kind === 'burger') this.fx.floatText(f.x, f.y - 70, '+HP', PAL.good);
        }
        this.voice(e.player, 'pickup');
        break;
      }
      case 'itemThrow':
        audio.sfx('whoosh', { volume: 0.7 });
        break;
      case 'itemExplode':
        audio.sfx('explosion', { pan: this.pan(e.x) });
        this.fx.shake(5, 200);
        break;
      case 'hazardWarning':
        audio.sfx('alarm', { volume: 0.5, pan: this.pan(e.x) });
        break;
      case 'hazardActive':
        audio.sfx('whoosh', { rate: 0.6 });
        break;
      case 'platform':
        this.stage.onPlatform(e.id, e.state, s);
        if (e.state === 'gone') audio.sfx('break', { volume: 0.7 });
        else if (e.state === 'shake') audio.sfx('step', { rate: 0.6 });
        break;
      case 'countdown':
        this.onCountdown(e.n);
        break;
      case 'timeWarning':
        this.fx.floatText(GAME_W / 2, 60, t('arena.time_warning', { s: e.seconds }), e.seconds <= 10 ? PAL.danger : PAL.focus);
        if (e.seconds <= 30) audio.announce('hurry_up', { priority: 1 });
        audio.sfx('alarm', { volume: 0.4 });
        break;
      case 'suddenDeath':
        this.showBanner(t('arena.sudden_death'), {
          subtitle: t(s.settings.mode === 'deathmatch' ? 'arena.sudden_death_sub_hp' : 'arena.sudden_death_sub'),
          ms: 2200, color: PAL.danger, sfx: 'drumroll',
        });
        audio.announce('sudden_death', { priority: 2 });
        audio.music('arena_alt', { fadeMs: 400 });
        break;
      case 'matchEnd':
        this.onMatchEnd(e.winner, e.reason);
        break;
      default:
        break;
    }
  }

  private onHit(e: Extract<ArenaEvent, { type: 'hit' }>): void {
    const pan = this.pan(e.x);
    if (e.armored) {
      audio.sfx('block', { pan, rate: 0.8 });
      this.play('arena_fx_clank', e.x, e.y, 120);
      return;
    }
    this.heroes.flash(e.victim);
    this.hud.bump(e.victim);
    switch (e.strength) {
      case 'light':
        this.play('arena_fx_spark_l', e.x, e.y, 120);
        this.fx.burst(e.x, e.y, 'hit', { count: 5 });
        audio.sfx('hit_light', { pan, rate: 1.1 });
        break;
      case 'medium':
        this.play('arena_fx_spark_m', e.x, e.y, 160);
        this.fx.burst(e.x, e.y, 'hit', { count: 8 });
        audio.sfx('hit_light', { pan, rate: 0.85 });
        audio.sfx('hit_heavy', { pan, volume: 0.5 });
        break;
      default:
        this.play('arena_fx_spark_h', e.x, e.y, 220);
        this.fx.burst(e.x, e.y, 'hit', { count: 10 });
        this.fx.burst(e.x, e.y, 'spark', { count: 6 });
        this.fx.ring(e.x, e.y, 0xffffff, 26, 200);
        audio.sfx('hit_heavy', { pan });
        break;
    }
    // shake by knockback (Fx caps it at 6 px / 250 ms and applies the settings)
    if (e.kb >= 28) this.fx.shake(Math.min(6, e.kb / 14), Math.min(250, 60 + e.kb * 2));
    this.rumble(e.victim, Math.min(1, 0.2 + e.kb / 120), 80 + Math.min(160, e.kb * 2));
    if (e.attacker >= 0) this.rumble(e.attacker, 0.15, 50);
    if (e.combo >= 2 && e.attacker >= 0) {
      this.fx.floatText(Phaser.Math.Clamp(e.x, 40, GAME_W - 40), Math.max(30, e.y - 64), t('arena.combo', { n: e.combo }), this.color(e.attacker));
    }
    if (e.move === 'super') this.fx.burst(e.x, e.y, 'spark', { count: 4 });
    if (e.strength !== 'light') this.voice(e.victim, 'hurt');
  }

  private onKo(e: Extract<ArenaEvent, { type: 'ko' }>): void {
    const angle = { left: 0, right: 180, top: 90, bottom: 270 }[e.dir];
    const x = Phaser.Math.Clamp(e.x, 0, GAME_W);
    const y = Phaser.Math.Clamp(e.y, 0, e.dir === 'bottom' ? GAME_H - 70 : GAME_H);
    const ex = e.dir === 'left' ? 0 : e.dir === 'right' ? GAME_W : x;
    const ey = e.dir === 'top' ? 0 : e.dir === 'bottom' ? GAME_H - 70 : y;
    const col = this.color(e.victim);
    // blast line burst pointing inward + a streak in the victim's colour
    this.play('arena_fx_ko', ex, ey, 420, { angle, originX: 8 / 96, depth: 64 });
    const streak = this.add.rectangle(ex, ey, 260, 8, col).setOrigin(0, 0.5).setAngle(angle).setDepth(63);
    this.stamp(streak, 420);
    this.fx.flash(0xffffff, 33);
    this.fx.shake(6, 250);
    audio.sfx('aa_ko_blast', { pan: this.pan(ex) });
    audio.sfx('ko');
    audio.announce('ko', { priority: 1 });
    this.rumble(e.victim, 1, 350);
    // big KO! stamp a little inside the exit point
    const inX = Phaser.Math.Clamp(ex + Math.cos((angle * Math.PI) / 180) * 150, 110, GAME_W - 110);
    const inY = Phaser.Math.Clamp(ey + Math.sin((angle * Math.PI) / 180) * 150, 90, 380);
    const stamp = text(this, inX, inY, t('arena.ko'), 'display', { align: 'center', valign: 'middle', outline: true, color: col }).setDepth(86);
    this.fx.squash(stamp, 1.8, 1.8, 220);
    this.stamp(stamp, 900);
    if (e.by >= 0 && e.by !== e.victim) {
      const a = this.hud.anchor(e.by);
      this.fx.floatText(a.x, a.y, '+1 KO', this.color(e.by));
    } else {
      const a = this.hud.anchor(e.victim);
      this.fx.floatText(a.x, a.y, t('arena.self_destruct'), PAL.textMuted);
    }
  }

  private onCue(e: Extract<ArenaEvent, { type: 'cue' }>): void {
    if (e.sfx) audio.sfx(SFX_ALIAS[e.sfx] ?? e.sfx, { pan: this.pan(e.x) });
    const f = this.sim.state.fighters[e.player];
    const facing = f?.facing ?? 1;
    switch (e.fx) {
      case 'quake':
        this.quake(e.x, e.y);
        break;
      case 'blast':
        this.fx.burst(e.x, e.y - 20, 'explosion', { count: 10 });
        break;
      case 'armor_on':
        this.fx.ring(e.x, e.y - 30, 0xf79617, 32, 300);
        break;
      case 'counter':
        this.play('arena_fx_counter', e.x, e.y - 30, 220);
        break;
      default:
        break;
    }
    if (!e.cue) return;
    const c = CUE_FX[e.cue];
    if (!c) {
      this.fx.burst(e.x, e.y, 'dust', { count: 3 });
      return;
    }
    if (c.quake) this.quake(e.x, e.y);
    if (c.frames) {
      this.play(c.frames, e.x + c.ox * facing, e.y + c.oy, c.ms, {
        follow: c.follow ? e.player : -1, ox: c.ox, oy: c.oy, flip: facing < 0,
        originX: c.originX !== undefined ? (facing < 0 ? 1 - c.originX : c.originX) : 0.5, originY: c.originY ?? 0.5,
      });
    }
  }

  private quake(x: number, y: number): void {
    this.fx.shake(4, 200);
    this.fx.burst(x - 20, y, 'dust', { count: 4 });
    this.fx.burst(x + 20, y, 'dust', { count: 4 });
    this.fx.burst(x, y, 'debris', { count: 5 });
  }

  private onMotion(e: Extract<ArenaEvent, { type: 'motion' }>): void {
    const pan = this.pan(e.x);
    switch (e.kind) {
      case 'jump':
        this.fx.burst(e.x, e.y, 'dust', { count: 3 });
        audio.sfx('jump', { pan, volume: 0.5 });
        break;
      case 'doubleJump':
        this.fx.ring(e.x, e.y, 0xc7dcd0, 14, 200);
        audio.sfx('jump', { pan, volume: 0.45, rate: 1.25 });
        break;
      case 'land': {
        this.fx.burst(e.x, e.y, 'dust', { count: 4 });
        audio.sfx('land', { pan, volume: 0.4 });
        this.heroes.squash(e.player);
        break;
      }
      case 'roll':
      case 'airDodge':
        audio.sfx('dash', { pan, volume: 0.5 });
        this.fx.burst(e.x, e.y, 'dust', { count: 3 });
        break;
      case 'knockdown':
        this.fx.burst(e.x, e.y, 'dust', { count: 6 });
        audio.sfx('land', { pan, rate: 0.7 });
        break;
      case 'getup':
        this.fx.burst(e.x, e.y, 'dust', { count: 3 });
        break;
      default:
        break;
    }
  }

  private onCountdown(n: number): void {
    const words = ['go', 'one', 'two', 'three', 'four', 'five'];
    if (n === 0) {
      this.bigText(t('match.go'), 210, PAL.focus, 600);
      audio.sfx('go');
      audio.announce('go', { priority: 2 });
      return;
    }
    this.bigText(String(n), 120, n <= 3 ? PAL.danger : PAL.focus, 650);
    audio.sfx('countdown');
    if (n <= 3) audio.announce(words[n], { priority: 1 });
  }

  /**
   * Super: the sim holds still for `ticks` (freeze-frame); a dark band slides in with the hero's
   * portrait and the super's name. Reduced motion: no slide, just the band.
   */
  private onSuper(e: Extract<ArenaEvent, { type: 'super' }>): void {
    const slot = this.players[e.player];
    if (!slot) return;
    this.cutIn?.destroy();
    const ms = Math.round((e.ticks * 1000) / 60);
    const fromLeft = e.x >= GAME_W / 2;
    const c = this.add.container(0, 150).setDepth(86);
    const band = this.add.rectangle(0, 0, GAME_W, 96, PAL.ink, 0.85).setOrigin(0, 0);
    const stripe = this.add.rectangle(0, 92, GAME_W, 4, this.color(e.player)).setOrigin(0, 0);
    const def = getCharacter(slot.characterId);
    const big = this.textures.exists(def.portraitKey);
    const face = this.add.image(fromLeft ? 120 : GAME_W - 120, 48, big ? chooseHdPortrait(this, def.portraitKey) : heroIconKey(this, slot.characterId));
    if (big) setPortraitCrop(face, 0, 30, 160, 96).setY(48 - 30 + 48 - 48);
    else face.setScale(2);
    face.setFlipX(!fromLeft);
    const label = text(this, fromLeft ? 230 : GAME_W - 230, 30, e.name.toUpperCase(), 'title', {
      align: fromLeft ? 'left' : 'right', outline: true, color: this.color(e.player),
    });
    const tag = text(this, fromLeft ? 230 : GAME_W - 230, 58, t('arena.super'), 'body', { align: fromLeft ? 'left' : 'right', color: PAL.focus });
    c.add([band, stripe, face, label, tag]);
    this.cutIn = c;
    if (!settings.get('reducedMotion')) {
      c.x = fromLeft ? -GAME_W : GAME_W;
      this.tweens.add({ targets: c, x: 0, duration: 160, ease: 'Cubic.easeOut' });
    }
    this.time.delayedCall(Math.max(200, ms), () => {
      if (this.cutIn !== c) return;
      this.cutIn = null;
      c.destroy();
    });
    this.fx.flash(0xffffff, 33);
    audio.sfx('powerup', { pan: this.pan(e.x) });
    this.voice(e.player, 'special', true);
    this.rumble(e.player, 0.5, 200);
  }

  /** One finisher gag step from kit data: forced frames, prop, FX, sound, shake. */
  private onFinisherStep(e: Extract<ArenaEvent, { type: 'finisherStep' }>): void {
    const s = this.sim.state;
    const fin = this.sim.kits[e.player]?.finisher;
    const st = fin?.steps[e.step];
    if (!st) return;
    this.heroes.setFrame(e.player, st.winner ?? null);
    this.heroes.setFrame(e.victim, st.loser ?? null);
    const v = s.fighters[e.victim];
    const w = s.fighters[e.player];
    if (st.sfx) audio.sfx(SFX_ALIAS[st.sfx] ?? st.sfx, { pan: this.pan(v.x) });
    if (st.shake) this.fx.shake(5, 220);
    const burst = BURST_PRESETS.find((b) => b === st.fx);
    if (burst) this.fx.burst(v.x, v.y - 20, burst, { count: 10 });
    if (!st.prop) {
      this.prop?.setVisible(false);
      return;
    }
    const ref = this.tex.frame(st.prop);
    if (!ref) return;
    // A new image starts hidden, so the first step places the prop instead of tweening it in from (0, 0).
    if (!this.prop) this.prop = this.add.image(0, 0, ref.key, ref.frame).setOrigin(0.5, 1).setDepth(57).setVisible(false);
    this.tex.set(this.prop, ref);
    const at = st.propAt ?? 'loser';
    const target = at === 'winner' ? w : v;
    const x = Math.round(target.x);
    const y = Math.round(at === 'above' ? v.y - 150 : target.y);
    const wasVisible = this.prop.visible;
    this.prop.setVisible(true);
    if (wasVisible && at !== 'above' && !settings.get('reducedMotion')) {
      this.tweens.add({ targets: this.prop, x, y, duration: 140, ease: 'Quad.easeIn' });
    } else {
      this.prop.setPosition(x, y);
    }
  }

  private onMatchEnd(winner: number, reason: string): void {
    // Final hit: freeze-frame and a flash (no zoom: fixed camera), then the victory pose.
    this.hitStop(flags.fast ? 4 : FINAL_FREEZE);
    this.fx.flash(0xffffff, 40);
    const fin = winner >= 0 && reason === 'finisher' ? this.sim.kits[winner]?.finisher : undefined;
    this.showBanner(t('arena.game'), { ms: fin ? 2200 : 1300, color: PAL.focus, sfx: 'whoosh', subtitle: fin ? t(fin.caption) : undefined });
    audio.announce('game_over', { priority: 2 });
    if (winner >= 0) {
      if (!fin) this.heroes.setPose(winner, 'victory');
      this.voice(winner, 'victory', true);
      const slot = this.players[winner];
      this.time.delayedCall(flags.fast ? 100 : 900, () => audio.announce(`player_${slot.index + 1}_wins`, { priority: 2 }));
      const c = this.heroes.centre(winner);
      this.fx.burst(c.x, c.y - 20, 'confetti');
    } else {
      audio.announce('draw', { priority: 2 });
    }
    if (settings.get('reducedMotion')) return;
  }
}
