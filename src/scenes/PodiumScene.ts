/**
 * Tournament podium: heroes on 1st / 2nd / 3rd steps (4th stands beside them), revealed from the
 * bottom up. Victory pose and confetti for the champion, defeat poses for the rest, the announcer
 * and the podium music. Then: Rematch tournament, New tournament, Main menu.
 */
import { PLAYER_LABELS } from '@/core/contracts';
import { audio } from '@/core/audio';
import { Fx } from '@/core/fx';
import { fastMs } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import type { StandingRow } from '@/core/tournament/tournament';
import { settings } from '@/core/settings';
import { PAL, drawPanel, fitText, ui, type MenuList } from '@/core/ui';
import type { CharacterAnim } from '@/core/characters';
import { MenuScene } from './menu/MenuScene';
import { HeroFigure, header, starburstKey } from './menu/widgets';
import { SceneKeys } from './sceneKeys';
import { heroName } from './TournamentWidgets';

interface Step {
  /** Standing group shown on this step: 0 gold, 1 silver, 2 bronze, 3 floor. */
  group: number;
  cx: number;
  top: number;
  w: number;
  fill: number;
  border: number;
  scale: number;
  pose: CharacterAnim;
}

const BOTTOM = 440;
const STEPS: Step[] = [
  { group: 0, cx: 480, top: 280, w: 200, fill: PAL.orange, border: PAL.focus, scale: 3, pose: 'victory' },
  { group: 1, cx: 280, top: 326, w: 200, fill: 0x8a9aa2, border: 0xc7dcd0, scale: 2, pose: 'idle' },
  { group: 2, cx: 680, top: 360, w: 200, fill: 0xb5593a, border: 0xf79617, scale: 2, pose: 'hurt' },
];
const FLOOR: Step = { group: 3, cx: 858, top: BOTTOM, w: 160, fill: PAL.panel, border: PAL.panelBorder, scale: 2, pose: 'ko' };

export class PodiumScene extends MenuScene {
  private reveals: (() => void)[] = [];
  private nextReveal = 0;
  private done = false;
  private menu: MenuList | null = null;
  private fx!: Fx;
  private leaving = false;

  constructor() {
    super({ key: SceneKeys.TournamentPodium });
  }

  create(): void {
    this.reveals = [];
    this.nextReveal = 0;
    this.done = false;
    this.leaving = false;
    this.menu = null;
    const run = flow.tournament;
    if (!run) {
      flow.toMainMenu();
      return;
    }
    this.setupMenu({
      music: 'podium',
      backdrop: { dim: 0.1 },
      hints: [{ button: 'move', label: t('hint.navigate') }, { button: 'a', label: t('hint.select') }],
    });
    this.fx = new Fx(this);
    header(this, t('tournament.podium'));
    const rows = run.standings();
    const groups = [...new Set(rows.map((r) => r.rank))].sort((a, b) => a - b).map((rank) => rows.filter((r) => r.rank === rank));
    const champs = groups[0] ?? [];
    this.add.image(480, 250, starburstKey(this, 380, 0x6b3e75, 0x905ea9)).setDepth(10);
    const champSeat = session.slot(champs[0].playerIndex);
    const title = champs.length > 1 || !champSeat
      ? t('tournament.champions_tie')
      : t('tournament.champion', { name: heroName(champSeat) });
    const banner = ui.text(this, 480, 60, title.toUpperCase(), 'title', { align: 'center', outline: true, color: PAL.focus })
      .setDepth(40).setAlpha(0);

    // 4th place and beyond share the floor spot; a longer tail is not possible with four seats.
    const floor = groups.slice(3).flat();
    const plan: { step: Step; players: StandingRow[] }[] = [
      ...groups.slice(0, 3).map((g, i) => ({ step: STEPS[i], players: g })),
      ...(floor.length ? [{ step: FLOOR, players: floor }] : []),
    ];
    // reveal order: last place first, champion last
    const order = [...plan].reverse();
    order.forEach(({ step, players }) => this.reveals.push(() => this.reveal(step, players, step.group === 0, champs.length > 1)));
    this.reveals.push(() => {
      banner.setAlpha(1);
      this.showMenu();
    });

    if (settings.get('reducedMotion')) {
      this.skip();
      return;
    }
    const gap = fastMs(900);
    this.reveals.forEach((fn, i) => {
      if (i < this.reveals.length - 1) this.time.delayedCall(fastMs(500) + i * gap, () => this.step(fn));
      else this.time.delayedCall(fastMs(500) + i * gap + fastMs(700), () => this.step(fn));
    });
  }

  private step(fn: () => void): void {
    const i = this.reveals.indexOf(fn);
    if (i < this.nextReveal) return; // already shown by a skip
    this.nextReveal = i + 1;
    fn();
  }

  private skip(): void {
    this.time.removeAllEvents();
    for (; this.nextReveal < this.reveals.length; this.nextReveal++) this.reveals[this.nextReveal]();
  }

  private reveal(step: Step, players: StandingRow[], champion: boolean, tie: boolean): void {
    const animate = !settings.get('reducedMotion') && !this.done;
    const stepH = BOTTOM - step.top;
    const g = this.add.graphics().setDepth(15);
    if (step.group === 3) {
      drawPanel(g, step.cx - step.w / 2, step.top + 4, step.w, 26, { cut: 4, fill: PAL.ink, border: PAL.panelBorder });
    } else {
      drawPanel(g, step.cx - step.w / 2, step.top, step.w, stepH, { cut: 8, fill: step.fill, border: step.border });
    }
    const first = players[0];
    const rank = step.group + 1;
    const ordinal = t(`tournament.podium_place.${Math.min(4, rank)}`).toUpperCase();
    const faceY = step.group === 3 ? step.top + 8 : step.top + 4;
    const labels: Phaser.GameObjects.GameObject[] = [g];
    if (step.group === 3) {
      labels.push(ui.text(this, step.cx, faceY, `${ordinal}  ${t('tournament.points', { n: first.total })}`.toUpperCase(), 'body',
        { align: 'center', color: PAL.textDim }).setDepth(16));
    } else {
      labels.push(ui.text(this, step.cx, faceY, ordinal, 'display', { align: 'center', outline: true }).setDepth(16));
      const n = players.length > 1 ? players.map((p) => PLAYER_LABELS[p.playerIndex]).join(' + ') : heroName(session.slot(first.playerIndex)!);
      const name = ui.text(this, step.cx, faceY + 36, n, 'title', { align: 'center', outline: true }).setDepth(16);
      fitText(name, step.w - 16);
      labels.push(name);
      labels.push(ui.text(this, step.cx, faceY + 58, t('tournament.points', { n: first.total }).toUpperCase(), 'body',
        { align: 'center', color: step.group === 0 ? PAL.ink : PAL.white, shadow: false }).setDepth(16));
    }
    const scale = players.length > 1 ? Math.min(2, step.scale) : step.scale;
    const spread = players.length > 1 ? 52 : 0;
    const feetY = step.group === 3 ? step.top : step.top;
    const figures: HeroFigure[] = [];
    players.forEach((p, i) => {
      const seat = session.slot(p.playerIndex);
      if (!seat) return;
      const x = step.cx + (players.length > 1 ? (i - (players.length - 1) / 2) * spread * 2 : 0);
      const fig = new HeroFigure(this, x, feetY, seat.characterId, seat.variant, {
        scale, depth: 22, facing: step.group === 2 ? -1 : 1,
      }).play(step.pose);
      const tag = ui.playerTag(this, seat.index, { pointer: false }).setPos(x - 16, feetY - scale * 59 - 14);
      figures.push(fig);
      labels.push(tag);
      if (champion && !tie && i === 0) {
        this.time.delayedCall(fastMs(350), () => audio.voice(seat.characterId, 'victory', { playerIndex: seat.index, force: true }));
      }
    });
    if (animate) {
      // Rise from below the step. Hero sprites tween through their own setPos.
      for (const o of labels) {
        const d = o as unknown as { y: number; setAlpha(a: number): void };
        if (o === g) continue;
        d.setAlpha(0);
        this.tweens.add({ targets: o, alpha: 1, duration: fastMs(250) });
      }
      g.setAlpha(0);
      this.tweens.add({ targets: g, alpha: 1, duration: fastMs(250) });
      figures.forEach((f) => {
        const k = { v: 0 };
        f.sprite.setAlpha(0);
        this.tweens.add({
          targets: k, v: 1, duration: fastMs(350), ease: 'Bounce.easeOut',
          onUpdate: () => {
            f.setPos(f.sprite.x, feetY - Math.round((1 - k.v) * 60));
            f.setAlpha(Math.min(1, k.v * 2));
          },
        });
      });
    }
    audio.sfx(champion ? 'win' : 'ui_confirm');
    if (champion) {
      if (!settings.get('reducedMotion')) {
        this.fx.burst(300, 140, 'confetti');
        this.fx.burst(660, 140, 'confetti');
        this.time.delayedCall(fastMs(500), () => this.fx.burst(480, 120, 'confetti'));
      }
      audio.announce(tie ? 'draw' : 'champion', { priority: 2 });
      if (!tie) this.time.delayedCall(fastMs(1400), () => audio.announce(`player_${first.playerIndex + 1}_wins`, { priority: 1 }));
    }
  }

  private showMenu(): void {
    this.done = true;
    this.menu = ui.menu(this, 108, 450, [
      { id: 'rematch', label: t('tournament.rematch') },
      { id: 'new', label: t('tournament.new') },
      { id: 'menu', label: t('tournament.main_menu') },
    ], {
      layout: 'grid', columns: 3, width: 244, itemHeight: 36, gap: 12, font: 'title', rowFill: true,
      onSelect: (item) => {
        if (this.leaving) return;
        this.leaving = true;
        this.menu?.setInputEnabled(false);
        audio.sfx('ui_confirm');
        if (item.id === 'rematch') flow.rematchTournament();
        else if (item.id === 'new') flow.startTournament();
        else flow.toMainMenu();
      },
    }).setDepth(40);
  }

  override update(): void {
    if (this.done || this.leaving || !this.canAct()) return;
    const m = input.menu('any');
    if (m.confirm || m.start || m.back) this.skip();
  }
}
