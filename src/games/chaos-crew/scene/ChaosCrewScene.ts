import { audio } from '@/core/audio';
import type { InputFrame, VoiceEvent } from '@/core/contracts';
import { MatchScene } from '@/core/game/MatchScene';
import { t } from '@/core/i18n';
import { progress } from '@/core/progress';
import { settings } from '@/core/settings';
import { PAL } from '@/core/ui';
import { ensureArt } from '../assets';
import { GUESTS, POWER_UPS } from '../data/guests';
import { chaosCrewDef } from '../def';
import { chaosBot, createChaosSim, type ChaosEvent, type ChaosSim } from '../sim';
import { Cards } from './Cards';
import { FloorView } from './FloorView';
import { Hud } from './Hud';

audio.registerSfx('chaos_sting', {
  layers: [
    { wave: 'triangle', freq: 440, arp: { semis: [0, 3, 7, 12], step: 0.065 }, attack: 0.002, hold: 0.24, decay: 0.18, volume: 0.47 },
    { wave: 'pulse', duty: 0.25, freq: 880, arp: { semis: [0, 3, 7, 12], step: 0.065 }, attack: 0.002, hold: 0.24, decay: 0.1, volume: 0.19, filter: { type: 'lowpass', freq: 4500 } },
  ],
  throttleMs: 120,
});
audio.registerSfx('chaos_bonk', {
  layers: [
    { wave: 'sine', freq: 550, freqEnd: 105, attack: 0.001, decay: 0.19, volume: 0.7 },
    { wave: 'triangle', freq: 138, freqEnd: 350, attack: 0.002, decay: 0.17, volume: 0.36 },
  ],
});

export class ChaosCrewScene extends MatchScene {
  private sim!: ChaosSim;
  private floor!: FloorView;
  private hud!: Hud;
  private cards!: Cards;
  private catches: number[] = [];

  constructor() {
    super({ key: chaosCrewDef.sceneKey });
  }

  protected buildMatch(): void {
    ensureArt(this);
    const { players, settings, seed } = this.matchConfig;
    this.sim = createChaosSim({ players: players.length, settings, seed, slotIndices: players.map(p => p.index) });
    this.floor = new FloorView(this, players, this.sim.state);
    this.hud = new Hud(this, players);
    this.cards = new Cards(this, players);
    this.catches = players.map(() => 0);
    audio.announce('game_chaos_crew');
  }

  protected override botInput(i: number, level: 1 | 2 | 3): InputFrame {
    return chaosBot(this.sim.state, i, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    const s = this.sim.state;
    if (s.phase === 'play' || s.phase === 'intro') this.floor.beforeStep();
    const events = this.sim.step(inputs);
    this.catches.fill(0);
    for (const e of events) this.react(e);
    if (s.phase === 'play' && !settings.get('reducedMotion')) {
      for (const d of s.dancers) {
        if (d.trait === 'speedy' && !d.frozen && !d.dazed && (d.id + s.tick) % 18 === 0) {
          this.fx.burst(d.x, d.y, 'dust', { count: 2 });
        }
      }
    }
    if (this.sim.over) {
      this.finishMatch(this.sim.placements().map(p => {
        const seat = this.players.findIndex(slot => slot.index === p.playerIndex);
        return { ...p, detail: t('chaos.best', { n: s.matchStats.bestLine[seat] }) };
      }));
    }
  }

  private voice(i: number, event: VoiceEvent, priority: 0 | 1 | 2 = 1): void {
    const slot = this.players[i];
    audio.voice(slot.characterId, event, { playerIndex: slot.index, priority });
  }

  private react(e: ChaosEvent): void {
    const s = this.sim.state;
    switch (e.type) {
      case 'level_intro':
        if (e.level > 1) audio.announce('round_' + e.level);
        this.voice((e.level - 1) % this.players.length, 'intro');
        if (e.bonus) {
          audio.sfx('chaos_sting');
          this.fx.burst(480, 148, 'confetti');
        }
        break;
      case 'play_start':
        audio.sfx('go', { volume: 0.6 });
        break;
      case 'catch': {
        const hero = this.floor.heroes[e.player];
        const count = ++this.catches[e.player];
        this.fx.squash(hero.body.setScale(1), 1.12, 0.9, 115);
        this.fx.burst(e.x, e.y - 10, 'sparkle', { count: 5 });
        audio.sfx('pickup', { rate: 1 + Math.min(5, e.run - 1) * 0.09, volume: 0.62 });
        if (e.bonus) this.fx.floatText(e.x, Math.max(100, e.y - 25), t('chaos.bonus', { n: e.bonus }), PAL.focus);
        if (e.isVip || count === 5) {
          this.fx.burst(e.x, e.y - 22, 'confetti', { count: 16 });
          audio.sfx('chaos_sting');
          this.voice(e.player, 'pickup', 0);
        } else if (e.run === 3) this.voice(e.player, 'taunt');
        break;
      }
      case 'crash': {
        const hero = this.floor.heroes[e.player];
        if (settings.get('flashes')) hero.hitFlash();
        this.fx.squash(hero.body.setScale(1), 1.22, 0.78);
        this.voice(e.player, e.lost >= 5 ? 'ko' : 'hurt');
        for (const f of e.freed) this.fx.burst(f.x, f.y, 'dust', { count: 3 });
        // A head-on collision emits one crash per leader but has only one impact.
        if (e.kind === 'leader' && e.player > e.other) break;
        const cut = e.kind === 'self' || e.kind === 'line' || e.kind === 'bouncer';
        const point = e.kind === 'self' ? e.freed[0] ?? e : e;
        this.fx.burst(point.x, point.y, cut ? 'spark' : 'hit');
        if (cut) {
          this.fx.ring(point.x, point.y, PAL.focus, 26, 180);
          audio.sfx('break');
          if (e.kind === 'line') this.voice(e.other, 'laugh', 0);
        } else {
          this.fx.burst(e.x, e.y, 'dust');
          this.fx.shake(e.kind === 'leader' ? 3 : 2, 100);
          audio.sfx(e.kind === 'leader' ? 'chaos_bonk' : 'hit_heavy');
        }
        if (cut || e.kind === 'leader') {
          const label = e.kind === 'leader' ? 'bonk' : 'crash_' + e.kind;
          this.fx.floatText(Math.max(60, Math.min(900, e.x)), Math.max(100, e.y - 25), t('chaos.' + label));
        }
        if (e.kind === 'leader' || e.lost >= 5) this.hitStop(2);
        break;
      }
      case 'bounce':
        this.fx.burst(e.x, e.y, 'dust');
        audio.sfx('bounce', { volume: 0.45 });
        break;
      case 'powerup_spawn':
        this.fx.burst(e.x, e.y, 'sparkle');
        audio.sfx('coin', { volume: 0.45 });
        break;
      case 'powerup_pickup':
        this.fx.ring(e.x, e.y, POWER_UPS[e.kind].color, 38);
        this.fx.floatText(Math.max(90, Math.min(870, e.x)), Math.max(104, e.y - 27), t('chaos.' + POWER_UPS[e.kind].nameKey));
        this.voice(e.player, 'pickup');
        audio.sfx(e.kind === 'freeze_frame' ? 'freeze' : 'powerup');
        break;
      case 'powerup_expire':
        if (e.reason === 'effect_end') audio.sfx('ui_back', { volume: 0.35 });
        break;
      case 'heart_lost':
        this.hud.lost(s.tick);
        if (e.heartsLeft === 5) audio.announce('hurry_up');
        audio.sfx(e.heartsLeft <= 5 ? 'countdown' : 'ui_tick');
        break;
      case 'quota_reached': {
        const l = s.leaders[e.player];
        this.fx.burst(l.x, l.y, 'confetti');
        this.fx.floatText(Math.max(110, Math.min(850, l.x)), Math.max(104, l.y - 27), t('chaos.quota_pass'), PAL.focus);
        audio.sfx('cheer');
        break;
      }
      case 'time_up':
        audio.sfx('alarm');
        break;
      case 'level_end': {
        // A level counts as finished unless a solo run missed its quota (UPDATE_2 ladder progress).
        if (!e.runFailed && chaosCrewDef.ladder) progress.recordFinished(chaosCrewDef.id, chaosCrewDef.ladder, s.plan.ladderId);
        const best = Math.max(...s.totals);
        if (s.runFailed) audio.announce('game_over');
        s.leaders.forEach(l => this.voice(l.index, !s.runFailed && s.totals[l.index] === best ? 'victory' : 'defeat', 2));
        break;
      }
      case 'intermission':
        audio.sfx('ui_confirm');
        break;
      case 'elevator': {
        this.floor.elevatorOpen = 90;
        audio.sfx('coin', { rate: 1.5, volume: 0.6 });
        const x = e.x < 480 ? 90 : 870;
        this.fx.floatText(x, e.y - 40, t('chaos.elevator', { n: e.count }) + '  ' + t('chaos.' + GUESTS[e.guest].nameKey), PAL.focus);
        break;
      }
      case 'lights':
        audio.sfx(e.on ? 'ui_confirm' : 'whoosh', { volume: 0.5 });
        if (!e.on) this.fx.floatText(480, 100, t('chaos.lights_out'));
        break;
      case 'spotlight_dance':
        this.fx.burst(e.x, e.y - 24, 'sparkle', { count: 4 });
        break;
    }
  }

  protected draw(alpha: number): void {
    const s = this.sim.state;
    const active = this.phase === 'playing' && (s.phase === 'play' || s.phase === 'intro');
    this.floor.draw(active ? alpha : 1, this.phase === 'paused');
    this.hud.draw(s);
    if (this.tick > 0) this.cards.draw(s);
  }
}
