/**
 * Bomb Squad match scene. Feeds inputs to the pure sim, draws its state, and turns its events into
 * FX, SFX, voices and announcer cues. Never writes sim state. Sim player i is
 * `matchConfig.players[i]`; tags, colours and placements use `players[i].index`.
 */
import * as Phaser from 'phaser';
import { GAME_W, PLAYER_LABELS, type InputFrame } from '@/core/contracts';
import { audio } from '@/core/audio';
import { MatchScene } from '@/core/game/MatchScene';
import { prebakeRims, quietBackdrop } from '@/core/fx';
import { progress } from '@/core/progress';
import { flags } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { settings } from '@/core/settings';
import { Banner } from '@/core/ui/Banner';
import { PAL } from '@/core/ui/palette';
import { getCharacter } from '@/data/characters';
import { bombSquadDef } from '../def';
import { createBombSquadSim, bombBot, type BombEvent, type BombSquadSim, type PowerUpKind } from '../sim';
import type { ArenaId } from '../data/arenas';
import { bgKey, ensureArenaTextures, ensureBombTextures, SPRITES } from '../assets';
import { LAMPS } from './art/backdrop';
import { Actors } from './Actors';
import { Field, OX, OY, tileX, tileY } from './Field';
import { Hud } from './Hud';
import { registerBombSfx } from './sfx';

/** Ticks from `match_end` until the hand-over (round banner + victory pose first). */
const MATCH_HOLD_TICKS = 150;

const PU_SFX: Record<PowerUpKind, string> = { bomb: 'powerup', range: 'powerup', speed: 'powerup', kick: 'powerup', shield: 'bs_shield_up' };
const PU_COLOR: Record<PowerUpKind, number> = { bomb: PAL.white, range: PAL.focusDark, speed: 0x8fd3ff, kick: 0xf68181, shield: 0x8fd3ff };

export class BombSquadScene extends MatchScene {
  private sim!: BombSquadSim;
  private field!: Field;
  private actors!: Actors;
  private hud!: Hud;
  private banner: Banner | null = null;
  private bg: Phaser.GameObjects.Image[] = [];
  private lamps: { r: Phaser.GameObjects.Rectangle; period: number }[] = [];
  private arena: ArenaId | null = null;
  private nowMs = 0;
  private overAt = -1;
  private hurryMusic = false;
  private kosThisTick = 0;

  constructor() {
    super({ key: bombSquadDef.sceneKey });
  }

  // ---- build -----------------------------------------------------------------

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    registerBombSfx();
    ensureBombTextures(this);
    // the scene instance is reused on restart/rematch: reset every field here
    this.banner = null;
    this.bg = [];
    this.lamps = [];
    this.arena = null;
    this.nowMs = 0;
    this.overAt = -1;
    this.hurryMusic = false;
    this.sim = createBombSquadSim({ players: cfg.players, settings: cfg.settings, seed: cfg.seed });
    // Blend the set against cool stage fog without drawing a second full-screen layer.
    this.cameras.main.setBackgroundColor(0x9babb2);
    this.field = new Field(this);
    this.actors = new Actors(this, this.fx, cfg.players);
    this.hud = new Hud(this, cfg.players, this.sim.state.winsNeeded, cfg.heatLabel);
    // round 1 is laid out at creation; show it under the intro card and countdown
    const s = this.sim.state;
    this.setArena(s.arena);
    this.field.build(s, s.players.map((p) => p.corner), this.seatIndices());
    this.actors.reset(s);
    this.actors.snapshot(s);
    // UPDATE_2 pop: the stage behind the board recedes; the board floor steps down a little so
    // heroes, bombs and power-ups (rimmed in Actors / Field) read first.
    quietBackdrop(this, { depth: 7, amount: 0.36 });
    quietBackdrop(this, { depth: 11, amount: 0.2, x: OX, y: OY, w: 15 * 48, h: 11 * 48 });
    prebakeRims(this, [SPRITES]);
    this.draw(0, 0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  private onShutdown(): void {
    this.banner?.destroy();
    this.banner = null;
    this.actors?.destroy();
  }

  private seatIndices(): number[] {
    return this.matchConfig.players.map((p) => p.index);
  }

  private setArena(arena: ArenaId): void {
    if (this.arena === arena) return;
    this.arena = arena;
    ensureArenaTextures(this, arena);
    for (const img of this.bg) img.destroy();
    for (const l of this.lamps) l.r.destroy();
    this.bg = [this.add.image(0, 0, bgKey(arena, 'far')).setOrigin(0, 0).setAlpha(0.82).setDepth(0)];
    if (this.textures.exists(bgKey(arena, 'mid'))) this.bg.push(this.add.image(0, 0, bgKey(arena, 'mid')).setOrigin(0, 0).setDepth(5));
    this.lamps = LAMPS[arena].map((l) => ({ r: this.add.rectangle(l.x, l.y, l.w, l.h, l.c).setOrigin(0, 0).setDepth(6), period: l.period }));
  }

  // ---- loop --------------------------------------------------------------------

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    return bombBot(this.sim.state, simPlayer, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    this.actors.snapshot(this.sim.state);
    this.kosThisTick = 0;
    for (const e of this.sim.step(inputs)) this.onEvent(e);
    if (this.kosThisTick >= 2) audio.announce('double_ko', { priority: 1 });
    if (this.sim.over && this.overAt >= 0) {
      const hold = flags.fast ? 60 : MATCH_HOLD_TICKS;
      if (this.tick - this.overAt >= hold) this.finish();
    }
  }

  private finish(): void {
    // slots were passed to the sim, so placements already carry PlayerSlot.index
    this.finishMatch(this.sim.placements());
  }

  protected draw(alpha: number, dtMs: number): void {
    if (this.phase === 'paused') return;
    this.nowMs += dtMs;
    const now = this.nowMs;
    const s = this.sim.state;
    this.field.sync(s, now);
    this.actors.draw(s, alpha, now);
    this.hud.update(s, now);
    const still = settings.get('reducedMotion');
    for (const l of this.lamps) l.r.setAlpha(still ? 0.3 : 0.15 + 0.24 * (0.5 + 0.5 * Math.sin((now / l.period) * Math.PI * 2)));
  }

  // ---- events ------------------------------------------------------------------

  private slot(i: number) {
    return this.matchConfig.players[i];
  }

  private voice(i: number, event: Parameters<typeof audio.voice>[1], priority: 0 | 1 | 2 = 1): void {
    const slot = this.slot(i);
    if (slot) audio.voice(slot.characterId, event, { playerIndex: slot.index, priority });
  }

  private pan(tx: number): number {
    return Math.max(-0.7, Math.min(0.7, ((OX + tx * 48 + 24) / GAME_W) * 2 - 1));
  }

  private rumble(i: number, strength: number, ms: number): void {
    const slot = this.slot(i);
    if (slot && !slot.isBot && slot.deviceId) input.rumble(slot.deviceId, strength, ms);
  }

  private onEvent(e: BombEvent): void {
    const now = this.nowMs;
    const s = this.sim.state;
    switch (e.type) {
      case 'round_start': {
        this.setArena(e.arena);
        this.field.build(s, e.corners, this.seatIndices());
        this.actors.reset(s);
        if (this.hurryMusic) {
          this.hurryMusic = false;
          audio.music('bomb', { fadeMs: 400 });
        }
        const row = e.levelId ? bombSquadDef.ladder?.find((l) => l.id === e.levelId) : undefined;
        if (row) {
          // Ladder: every round, round 1 too, says which level it is and what is new about it.
          this.showBanner(t('bomb.level', { n: e.level, total: s.ladderTotal, name: row.name }), {
            subtitle: e.round > 1 ? t('bomb.level_round', { n: e.round, intro: row.intro ?? '' }) : row.intro ?? '', ms: e.round > 1 ? 1400 : 1500,
            sfx: e.round > 1 ? 'drumroll' : undefined, y: 200,
          });
        }
        if (e.round > 1) {
          const last = s.players.every((p) => p.wins === s.winsNeeded - 1);
          if (!row) {
            this.showBanner(last ? t('bomb.final_round') : t('bomb.round', { n: e.round }), {
              subtitle: this.arenaLine(e.arena), ms: 1000, sfx: 'drumroll', y: 200,
            });
          }
          if (last) audio.announce('final_round', { priority: 1 });
          else if (e.round <= 5) audio.announce(`round_${e.round}`, { priority: 1 });
        }
        break;
      }
      case 'round_go':
        if (e.round > 1) {
          audio.sfx('go', { volume: 0.7 });
          audio.announce('go', { priority: 1 });
        } else {
          this.voice(s.seed % s.players.length, 'intro', 1);
        }
        break;
      case 'bomb_placed':
        audio.sfx('bs_drop', { pan: this.pan(e.x) });
        this.actors.action(e.player, now);
        this.fx.burst(tileX(e.x), tileY(e.y) + 16, 'dust', { count: 4 });
        break;
      case 'bomb_exploded':
        this.onExplode(e, now);
        break;
      case 'chain_lit':
        break;
      case 'block_destroyed':
        audio.sfx('bs_crate', { pan: this.pan(e.x), volume: 0.8 });
        this.fx.burst(tileX(e.x), tileY(e.y), 'debris', { tint: 0xcd683d, count: 8 });
        this.fx.burst(tileX(e.x), tileY(e.y) - 6, 'debris', { tint: 0x9e4539, count: 4 });
        break;
      case 'powerup_spawned':
        this.fx.burst(tileX(e.x), tileY(e.y), 'sparkle', { count: 6 });
        break;
      case 'powerup_collected': {
        const x = tileX(e.x);
        const y = tileY(e.y);
        if (e.capped) {
          audio.sfx('bs_capped', { pan: this.pan(e.x) });
          this.fx.floatText(x, y - 30, t('bomb.pu_max'), PAL.textMuted);
        } else {
          audio.sfx(PU_SFX[e.kind], { pan: this.pan(e.x) });
          this.fx.floatText(x, y - 30, t(`bomb.pu_${e.kind}`), PU_COLOR[e.kind]);
          this.fx.burst(x, y, 'sparkle', { count: 8 });
          this.fx.ring(x, y, PAL.focus, 22, 220);
          this.voice(e.player, 'pickup', 0);
          this.rumble(e.player, 0.2, 40);
        }
        break;
      }
      case 'powerup_burned':
        audio.sfx('bs_pu_burn', { pan: this.pan(e.x), volume: 0.7 });
        this.field.burnGhost(e.x, e.y, e.kind);
        this.fx.burst(tileX(e.x), tileY(e.y), 'smoke', { count: 5 });
        break;
      case 'player_died':
        this.onDied(e, now);
        break;
      case 'shield_popped': {
        const b = this.actors.bodyAt(e.player);
        audio.sfx('bs_shield_pop');
        this.fx.ring(b.x, b.y, 0x8fd3ff, 34, 260);
        this.fx.burst(b.x, b.y, 'spark', { tint: 0x8fd3ff, count: 10 });
        this.voice(e.player, 'nearmiss', 1);
        this.rumble(e.player, 0.5, 120);
        break;
      }
      case 'shield_expired': {
        const b = this.actors.bodyAt(e.player);
        this.fx.burst(b.x, b.y, 'sparkle', { tint: 0x8fd3ff, count: 4 });
        break;
      }
      case 'kick': {
        const b = s.bombs.find((x) => x.id === e.bomb);
        audio.sfx('bs_kick');
        if (b) this.fx.burst(OX + b.x, OY + b.y, 'hit', { count: 5 });
        this.actors.action(e.player, now);
        break;
      }
      case 'bomb_stopped':
        audio.sfx('bs_stop', { pan: this.pan(e.x), volume: 0.7 });
        this.fx.burst(tileX(e.x), tileY(e.y) + 14, 'dust', { count: 3 });
        break;
      case 'teleport': {
        audio.sfx('bs_teleport');
        for (const [x, y] of [[e.fromX, e.fromY], [e.toX, e.toY]]) this.warp(OX + x, OY + y);
        if (e.who === 'player') this.actors.snapHero(e.id);
        else this.actors.snapBomb(e.id);
        break;
      }
      case 'hurry_up':
        audio.sfx('bs_siren');
        audio.announce('hurry_up', { priority: 1 });
        audio.music('bomb_hurry', { fadeMs: 300 });
        this.hurryMusic = true;
        break;
      case 'time_up':
        if (!s.sdEnabled) this.showBanner(t('bomb.time_up'), { ms: 1100, sfx: 'whoosh', color: PAL.danger });
        break;
      case 'sudden_death':
        audio.sfx('bs_sudden_death');
        audio.announce('sudden_death', { priority: 2 });
        this.fx.shake(3, 200);
        break;
      case 'sd_block': {
        const x = tileX(e.x);
        const y = tileY(e.y);
        audio.sfx('bs_steel_slam', { pan: this.pan(e.x) });
        this.fx.burst(x - 14, y + 18, 'dust', { count: 5, angle: 200 });
        this.fx.burst(x + 14, y + 18, 'dust', { count: 5, angle: 340 });
        this.fx.shake(2, 90);
        break;
      }
      case 'vent_push': {
        audio.sfx('whoosh', { pan: this.pan(e.x), volume: 0.5 });
        this.fx.burst(tileX(e.x), tileY(e.y), 'dust', { count: 4 });
        break;
      }
      case 'lava_erupt': {
        audio.sfx('bs_boom', { pan: this.pan(e.x), volume: 0.45, rate: 0.75 });
        this.fx.burst(tileX(e.x), tileY(e.y), 'smoke', { count: 4 });
        this.fx.burst(tileX(e.x), tileY(e.y), 'spark', { tint: 0xf79617, count: 6 });
        this.fx.shake(1, 80);
        break;
      }
      case 'round_end':
        this.recordLevel(s.levelId);
        this.onRoundEnd(e.winner);
        break;
      case 'match_end':
        this.onMatchEnd(e.winner);
        break;
      default:
        break;
    }
  }

  /** A finished ladder round counts for the saved progress when a human played it (never when quit). */
  private recordLevel(levelId: string): void {
    const ladder = bombSquadDef.ladder;
    if (!levelId || !ladder || !this.matchConfig.players.some((p) => !p.isBot)) return;
    progress.recordFinished(bombSquadDef.id, ladder, levelId);
  }

  private arenaLine(arena: ArenaId): string {
    return t(arena === 'server_farm' ? 'bomb.arena_server_farm_sub' : `bomb.arena_${arena}`);
  }

  private onExplode(e: Extract<BombEvent, { type: 'bomb_exploded' }>, now: number): void {
    const x = tileX(e.x);
    const y = tileY(e.y);
    const reach = e.flames.length;
    audio.sfx('bs_boom', { pan: this.pan(e.x), rate: e.chained ? 1.12 : reach >= 12 ? 0.9 : 1 });
    this.field.flashTiles(e.flames, now);
    this.fx.burst(x, y, 'explosion');
    this.fx.ring(x, y, 0xfbff86, 30, 200);
    // arm tips throw a little smoke and the crates they hit throw debris (block_destroyed)
    for (const f of e.flames) {
      if (f.x === e.x && f.y === e.y) continue;
      const tip = (f.shape & (f.shape - 1)) === 0;
      if (tip) this.fx.burst(tileX(f.x), tileY(f.y), 'smoke', { count: 2 });
    }
    this.fx.shake(e.chained ? 2 : 3, 140);
    this.rumble(e.player, 0.35, 90);
  }

  private onDied(e: Extract<BombEvent, { type: 'player_died' }>, now: number): void {
    const x = OX + e.x;
    const y = OY + e.y;
    this.kosThisTick++;
    this.actors.died(e.player, now);
    this.fx.burst(x, y - 6, 'smoke', { count: 10 });
    this.fx.burst(x, y - 10, 'hit');
    this.fx.floatText(x, y - 44, t('bomb.ko'), PAL.danger);
    this.fx.shake(4, 180);
    this.hitStop(4);
    audio.sfx('ko');
    this.rumble(e.player, 0.8, 220);
    if (e.cause === 'crush') audio.sfx('bs_steel_slam');
    this.voice(e.player, e.self ? 'hurt' : 'defeat', 1);
    if (e.killer >= 0 && !e.self) this.voice(e.killer, 'ko', 1);
  }

  private onRoundEnd(winner: number): void {
    if (winner >= 0) {
      const slot = this.slot(winner);
      const name = getCharacter(slot.characterId).name;
      this.actors.setWinner(winner);
      this.showBanner(t('bomb.round_win', { player: PLAYER_LABELS[slot.index] }), { subtitle: name, ms: 1700, sfx: 'cheer', y: 200 });
      this.voice(winner, 'taunt', 1);
      const b = this.actors.bodyAt(winner);
      this.fx.burst(b.x, b.y - 10, 'confetti');
    } else {
      this.showBanner(t('bomb.draw'), { subtitle: t('bomb.draw_sub'), ms: 1600, sfx: 'lose', y: 200, color: PAL.textDim });
      audio.announce('draw', { priority: 1 });
    }
  }

  private onMatchEnd(winner: number): void {
    this.overAt = this.tick;
    const players = this.matchConfig.players;
    players.forEach((_, i) => {
      if (i === winner) this.voice(i, 'victory', 2);
      else if (this.sim.state.players[i].alive) this.voice(i, 'defeat', 0);
    });
    if (winner >= 0) audio.announce(`player_${players[winner].index + 1}_wins`, { priority: 2 });
  }

  // ---- small FX helpers -------------------------------------------------------

  private showBanner(label: string, opts: { subtitle?: string; ms: number; sfx?: string; y?: number; color?: number }): void {
    this.banner?.destroy();
    this.banner = new Banner(this, label, { ...opts, depth: 79 });
  }

  private warp(x: number, y: number): void {
    this.fx.ring(x, y, 0x30e1b9, 26, 260);
    this.fx.burst(x, y, 'sparkle', { tint: 0x8ff8e2, count: 6 });
    if (settings.get('reducedMotion')) return;
    const beam = this.add.image(Math.round(x), Math.round(y) + 18, 'bs_sprites', 'fx_warp').setOrigin(0.5, 1).setDepth(62);
    this.tweens.add({ targets: beam, alpha: 0, scaleX: 0.3, duration: 320, ease: 'Quad.easeIn', onComplete: () => beam.destroy() });
  }
}
