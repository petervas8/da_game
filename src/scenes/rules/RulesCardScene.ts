/**
 * Rules card: shown by `flow` before the first level of a match (Quick Play and Tournament).
 * Every human presses A to say ready (a tick on their badge); CPUs are ready at once. Start skips
 * the wait, B goes back. When everyone is ready the match starts.
 */
import * as Phaser from 'phaser';
import { GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { getGameDef } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { PAL, familyFor, ui, type PlayerBadge } from '@/core/ui';
import { MenuScene } from '@/scenes/menu/MenuScene';
import { header } from '@/scenes/menu/widgets';
import { SceneKeys } from '@/scenes/sceneKeys';
import { badgeKey, buildRulesCard, type RulesCardView } from './RulesCard';
import { everyoneReady, initialReady } from './logic';

const READY_Y = 450;
const GO_DELAY_MS = 450;

export class RulesCardScene extends MenuScene {
  private view: RulesCardView | null = null;
  private ready: Record<number, boolean> = {};
  private badges = new Map<number, PlayerBadge>();
  private ticks = new Map<number, Phaser.GameObjects.Image>();
  private leaving = false;
  private goAt = 0;
  private family = familyFor(null);

  constructor() {
    super({ key: SceneKeys.Rules });
  }

  create(): void {
    this.leaving = false;
    this.goAt = 0;
    this.badges.clear();
    this.ticks.clear();
    const id = flow.gameId;
    const def = id ? getGameDef(id) : null;
    if (!def?.howTo) {
      // Nothing to show: never trap the player on an empty card.
      this.time.delayedCall(0, () => flow.rulesDone());
      return;
    }
    this.setupMenu({ music: null, backdrop: { dim: 0.2 } });
    this.setHints([
      { button: 'a', label: t('hint.ready') },
      { button: 'start', label: t('hint.skip_all') },
      { button: 'b', label: t('hint.back') },
    ]);
    header(this, t('rules.title'));
    ui.text(this, GAME_W / 2, 56, def.title.toUpperCase(), 'title', { align: 'center', outline: true, color: PAL.focus }).setDepth(40);
    this.view = buildRulesCard(this, def);
    this.buildSeats();
  }

  private buildSeats(): void {
    const seats = session.snapshot();
    this.ready = initialReady(seats);
    const w = 200;
    const gap = 14;
    const total = seats.length * w + (seats.length - 1) * gap;
    const x0 = Math.round((GAME_W - total) / 2);
    seats.forEach((slot, i) => {
      const x = x0 + i * (w + gap);
      const badge = ui.playerBadge(this, x, READY_Y + 2, slot, { width: w, compact: true, depth: 30 });
      this.badges.set(slot.index, badge);
      const tick = this.add.image(x + w - 16, READY_Y + 20, badgeKey(this, 'yes')).setDepth(35);
      this.ticks.set(slot.index, tick);
    });
    this.paintSeats();
  }

  /** Green tick when ready, "waiting" text otherwise. CPUs show ready from the start. */
  private paintSeats(): void {
    for (const slot of session.snapshot()) {
      const ok = this.ready[slot.index] === true;
      this.badges.get(slot.index)?.setValue(ok ? t('rules.ready') : t('rules.waiting')).setDim(!ok);
      this.ticks.get(slot.index)?.setVisible(ok);
    }
  }

  override update(time: number): void {
    if (!this.view) return;
    const fam = familyFor(null);
    if (fam !== this.family) {
      this.family = fam;
      this.view.refreshControls();
    }
    if (this.leaving) return;
    if (this.goAt > 0) {
      if (time >= this.goAt) {
        this.leaving = true;
        flow.rulesDone();
      }
      return;
    }
    if (!this.canAct()) return;

    const any = input.menu('any');
    if (any.back) {
      this.leaving = true;
      audio.sfx('ui_back');
      flow.back();
      return;
    }
    if (any.start) {
      audio.sfx('ui_confirm');
      this.finish();
      return;
    }
    for (const slot of session.snapshot()) {
      if (slot.isBot || !slot.deviceId || this.ready[slot.index]) continue;
      if (input.menu(slot.deviceId).confirm) {
        this.ready[slot.index] = true;
        audio.sfx('ready');
        this.paintSeats();
      }
    }
    if (everyoneReady(session.snapshot(), this.ready)) this.finish();
  }

  private finish(): void {
    for (const s of session.snapshot()) this.ready[s.index] = true;
    this.paintSeats();
    audio.sfx('go');
    this.goAt = this.time.now + GO_DELAY_MS;
  }
}
