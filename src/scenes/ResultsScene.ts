import { audio } from '@/core/audio';
import { PLAYER_LABELS, type PlayerSlot, type Placement } from '@/core/contracts';
import { Fx } from '@/core/fx';
import { getGameDef } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, type ResultsData } from '@/core/session';
import { settings } from '@/core/settings';
import { drawPanel, fitText, PAL, ui } from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { SceneKeys } from './sceneKeys';
import { MenuScene } from './menu/MenuScene';
import { menuIconKey } from './menu/emblems';
import { formatDuration, sortPlacements } from './menu/logic';
import { header, HeroFigure, starburstKey } from './menu/widgets';

export class ResultsScene extends MenuScene {
  constructor() {
    super({ key: SceneKeys.Results });
  }

  create(data: ResultsData): void {
    this.setupMenu({ music: 'results', hints: data.mode === 'tournament' ? [{ button: 'a', label: t('hint.continue') }] : [
      { button: 'a', label: t('hint.rematch') }, { button: 'x', label: t('hint.heroes') },
      { button: 'y', label: t('hint.settings') }, { button: 'b', label: t('hint.games') },
    ] });
    header(this, t('results.title'));
    ui.text(this, 480, 59, getGameDef(data.result.gameId).title, 'title',
      { align: 'center', outline: true, color: PAL.textDim }).setDepth(10);
    const ranks = sortPlacements(data.result.placements);
    const winners = ranks.filter(p => p.rank === 1).map(p => data.seats.find(s => s.index === p.playerIndex)!);
    this.podium(winners);
    ranks.forEach((place, i) => {
      const seat = data.seats.find(s => s.index === place.playerIndex);
      if (seat) this.rankRow(seat, place, 110 + i * 70);
    });
    this.summary(data, ranks);
  }

  private podium(winners: PlayerSlot[]): void {
    if (!winners.length) return;
    const tie = winners.length > 1;
    const winner = winners[0];
    const g = this.add.graphics().setDepth(12);
    this.add.image(205, 255, starburstKey(this, 320, 0x6b3e75, 0x905ea9)).setDepth(10);
    drawPanel(g, 50, 418, 310, 46, { cut: 8, fill: 0x9e4539, border: PAL.orange });
    drawPanel(g, 72, 399, 266, 42, { cut: 8, fill: 0xcd683d, border: PAL.focusDark });
    drawPanel(g, 94, 378, 222, 86, { cut: 8, fill: PAL.orange, border: PAL.focus });
    ui.text(this, 205, 395, t('results.place.1'), 'display', { align: 'center', outline: true }).setDepth(14);
    const label = tie ? t('results.tie') : t('results.wins', { name: getCharacter(winner.characterId).name });
    ui.text(this, 205, 100, label.toUpperCase(), 'title', { align: 'center', outline: true, color: PAL.focus }).setDepth(14);
    winners.forEach((slot, i) => {
      const x = tie ? 132 + (i % 2) * 146 : 205;
      const y = winners.length > 2 && i < 2 ? 248 : 378;
      const scale = tie ? 2 : 4;
      new HeroFigure(this, x, y, slot.characterId, slot.variant, { scale, facing: i % 2 ? -1 : 1 }).play('victory');
      ui.playerTag(this, slot.index, { pointer: false }).setPos(x - 16, y - scale * 59);
    });
    if (!settings.get('reducedMotion')) {
      const fx = new Fx(this);
      fx.burst(110, 150, 'confetti');
      fx.burst(303, 150, 'confetti');
    }
    audio.sfx('win');
    audio.announce(tie ? 'draw' : `player_${winner.index + 1}_wins`, { priority: 2 });
    if (!tie) this.time.delayedCall(1400, () => audio.voice(winner.characterId, 'victory', {
      playerIndex: winner.index, force: true,
    }));
  }

  private rankRow(seat: PlayerSlot, place: Placement, y: number): void {
    const first = place.rank === 1;
    const row = ui.panel(this, 390, y, 536, 64, { cut: 10, border: first ? PAL.focusDark : PAL.panelBorder }).setDepth(15);
    if (first) row.add(this.add.image(36, 32, menuIconKey(this, 'tournament')).setScale(2));
    else row.add(ui.text(this, 36, 10, String(place.rank), 'display', { align: 'center', outline: true }));
    new HeroFigure(this, 390 + 96, y + 60, seat.characterId, seat.variant, { depth: 20, shadow: false }).play(first ? 'victory' : 'ko');
    row.add(ui.playerTag(this, seat.index, { pointer: false }).setPos(144, 24));
    const name = ui.text(this, 192, place.detail ? 10 : 20, getCharacter(seat.characterId).name.toUpperCase(), 'title');
    fitText(name, 225);
    row.add(name);
    if (place.detail) {
      const detail = ui.text(this, 192, 37, place.detail, 'body', { color: PAL.textDim });
      fitText(detail, 245);
      row.add(detail);
    }
    const score = String(place.score);
    row.add(ui.text(this, 514, 32, score, score.length > 5 ? 'title' : 'display', {
      align: 'right', valign: 'middle', color: first ? PAL.focus : PAL.white,
    }));
  }

  private summary(data: ResultsData, ranks: Placement[]): void {
    const strip = ui.panel(this, 390, 402, 536, 58, { cut: 10 }).setDepth(15);
    const heats = data.heats;
    if (heats) {
      heats.records.forEach(({ result }, i) => {
        const [a, b] = result.placements;
        const line = t('results.heat_score', { label: heats.labels[i], p1: PLAYER_LABELS[a.playerIndex],
          p2: PLAYER_LABELS[b.playerIndex], a: a.score, b: b.score });
        strip.add(ui.text(this, 16 + (i % 2) * 260, 10 + Math.floor(i / 2) * 21, line, 'body'));
      });
      return;
    }
    strip.add(this.add.image(36, 29, menuIconKey(this, 'quickplay')).setScale(2));
    const stat = ranks.find(p => p.detail);
    const summary = stat ? t('results.detail', { player: PLAYER_LABELS[stat.playerIndex], detail: stat.detail! })
      : t('results.time', { time: formatDuration(data.result.durationMs) });
    strip.add(ui.text(this, 70, 29, summary, summary.length < 36 ? 'title' : 'body',
      { valign: 'middle', maxWidth: 450, color: PAL.focus }));
  }

  override update(): void {
    if (!this.canAct()) return;
    const m = input.menu('any');
    if (!m.confirm && !m.x && !m.y && !m.back) return;
    audio.sfx(m.back ? 'ui_back' : 'ui_confirm');
    if (m.back) flow.back();
    else if (m.x) flow.lobbyDone();
    else if (m.y) flow.charactersDone();
    else flow.rematch();
  }
}
