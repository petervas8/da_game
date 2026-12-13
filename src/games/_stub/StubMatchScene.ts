/**
 * Generic "Coming soon" match used for every game that has no real folder yet. It exercises the
 * whole MatchScene lifecycle (intro, countdown, fixed step, bots, pause, finish, hand-over).
 */
import type * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, type GameSim, type InputFrame } from '@/core/contracts';
import { audio } from '@/core/audio';
import { CharacterSprite } from '@/core/characters';
import { MatchScene } from '@/core/game/MatchScene';
import { t } from '@/core/i18n';
import { PAL } from '@/core/ui/palette';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import { createStubBot, createStubSim, STUB_FLOOR_LEFT, STUB_FLOOR_RIGHT, type StubEvent, type StubState } from './sim';

const FLOOR_Y = 420;

export class StubMatchScene extends MatchScene {
  private sim!: GameSim<StubState, StubEvent>;
  private heroes: CharacterSprite[] = [];
  private badges: PlayerBadge[] = [];
  private bots: ((s: StubState, i: number, l: 1 | 2 | 3) => InputFrame)[] = [];
  private landed: boolean[] = [];

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    this.sim = createStubSim({ players: cfg.players.length, settings: cfg.settings, seed: cfg.seed });
    this.bots = cfg.players.map((_, i) => createStubBot(cfg.seed + i * 101));
    this.drawStage();

    this.heroes = cfg.players.map((slot) => new CharacterSprite(this, slot));
    const n = cfg.players.length;
    const bw = 200;
    const gap = 16;
    const total = n * bw + (n - 1) * gap;
    this.badges = cfg.players.map((slot, i) =>
      new PlayerBadge(this, Math.round((GAME_W - total) / 2) + i * (bw + gap), 12, slot, {
        value: `0/${this.sim.state.target}`,
      }));
    this.landed = cfg.players.map(() => true);
  }

  private drawStage(): void {
    const g = this.add.graphics().setDepth(0);
    // far: dim, cool, quiet (ART_BIBLE 6: fogged backgrounds, low contrast)
    g.fillStyle(0x323353, 1).fillRect(0, 0, GAME_W, 540);
    g.fillStyle(0x484a77, 1).fillRect(0, 250, GAME_W, 150);
    g.fillStyle(0x3e3546, 1);
    for (let i = 0; i < 12; i++) g.fillRect(i * 84 - 10, 300 - ((i * 37) % 60), 64, 120);
    // floor: lightest flat area with a 2 px light top edge and an ink line (walkable surface)
    const g2 = this.add.graphics().setDepth(10);
    g2.fillStyle(PAL.ink, 1).fillRect(STUB_FLOOR_LEFT - 40, FLOOR_Y - 1, STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT + 80, 1);
    g2.fillStyle(0xc7dcd0, 1).fillRect(STUB_FLOOR_LEFT - 40, FLOOR_Y, STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT + 80, 2);
    g2.fillStyle(0x7f708a, 1).fillRect(STUB_FLOOR_LEFT - 40, FLOOR_Y + 2, STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT + 80, 40);
    g2.fillStyle(0x625565, 1).fillRect(STUB_FLOOR_LEFT - 40, FLOOR_Y + 42, STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT + 80, 14);
    g2.fillStyle(PAL.ink, 1).fillRect(STUB_FLOOR_LEFT - 40, FLOOR_Y + 56, STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT + 80, 1);
    text(this, GAME_W / 2, 92, `${this.def.title}: ${t('ui.coming_soon')}`, 'title', {
      align: 'center',
      color: PAL.textMuted,
    }).setDepth(5);
    if (this.matchConfig.heatLabel) {
      text(this, GAME_W / 2, 118, this.matchConfig.heatLabel, 'body', { align: 'center', color: PAL.orange }).setDepth(5);
    }
  }

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    return this.bots[simPlayer](this.sim.state, simPlayer, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    const events = this.sim.step(inputs);
    for (const e of events) this.onEvent(e);
    if (this.sim.over) {
      const players = this.matchConfig.players;
      this.finishMatch(this.sim.placements().map((p) => ({
        ...p,
        playerIndex: players[p.playerIndex].index,
        detail: `${p.score} Y`,
      })));
    }
  }

  private onEvent(e: StubEvent): void {
    const hero = this.heroes[e.player];
    const slot = this.matchConfig.players[e.player];
    switch (e.type) {
      case 'hop':
        audio.sfx('jump');
        this.fx.squash(hero.body, 0.8, 1.2, 120);
        break;
      case 'land':
        audio.sfx('land', { volume: 0.6 });
        this.fx.burst(hero.x, FLOOR_Y, 'dust');
        break;
      case 'attack':
        audio.sfx('whoosh');
        hero.play('attack', true);
        this.fx.burst(hero.x + hero.facing * 22, FLOOR_Y - 30, 'hit', { angle: hero.facing > 0 ? 0 : 180 });
        break;
      case 'press':
        audio.sfx('coin');
        this.fx.floatText(hero.x, FLOOR_Y - 70, '+1', PLAYER_COLORS[slot.index]);
        this.badges[e.player].setValue(`${e.count}/${this.sim.state.target}`);
        break;
      case 'win':
        audio.sfx('win');
        audio.voice(slot.characterId, 'victory', { playerIndex: slot.index, priority: 2 });
        this.fx.burst(hero.x, FLOOR_Y - 40, 'confetti');
        this.fx.shake(3, 150);
        break;
    }
  }

  protected draw(_alpha: number, _dtMs: number): void {
    const s = this.sim.state;
    s.players.forEach((p, i) => {
      const hero = this.heroes[i];
      if (!hero) return;
      hero.setPos(p.x, FLOOR_Y).setLift(p.z).setFacing(p.facing);
      if (s.winner !== null) hero.play(s.winner === i ? 'victory' : 'idle');
      else if (p.z > 0) hero.play(p.vz > 0 ? 'jump' : 'fall');
      else if (p.attackTicks > 0) hero.play('attack');
      else hero.play(p.running ? 'run' : 'idle');
      hero.setDepthByY();
      this.landed[i] = p.z === 0;
    });
  }
}

/** One scene class per game key (Phaser needs a class per key). */
export function makeStubScene(sceneKey: string): new () => Phaser.Scene {
  return class extends StubMatchScene {
    constructor() {
      super({ key: sceneKey });
    }
  };
}
