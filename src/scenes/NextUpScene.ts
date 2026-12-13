/**
 * Next Up: the card shown before every tournament game. Game name, preview, tagline, three rule
 * bullets, controls and a mini standings table. A starts the game; B opens "Quit the tournament?".
 */
import type * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { getGameDef } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { needsHeats } from '@/core/tournament/heats';
import { PAL, drawPanel, familyFor, fitText, ui, type GlyphFamily } from '@/core/ui';
import { MenuScene } from './menu/MenuScene';
import { GAME_ACCENT } from './menu/emblems';
import { playersRange } from './menu/logic';
import { glyphRow, header } from './menu/widgets';
import { SceneKeys } from './sceneKeys';
import { addRules, heroName, openQuitDialog, previewImage, type QuitDialog } from './TournamentWidgets';

const LEFT = { x: 24, y: 84, w: 512, h: 388 };
const RIGHT_X = 552;
const RIGHT_W = 384;

export class NextUpScene extends MenuScene {
  private leaving = false;
  private dialog: QuitDialog | null = null;
  private controls: Phaser.GameObjects.Container | null = null;
  private family: GlyphFamily | null = null;
  private defId = '';

  constructor() {
    super({ key: SceneKeys.NextUp });
  }

  create(): void {
    this.leaving = false;
    this.dialog = null;
    const run = flow.tournament;
    const id = run?.currentGame;
    if (!run || !id) {
      flow.toMainMenu();
      return;
    }
    const def = getGameDef(id);
    this.defId = id;
    this.setupMenu({
      music: 'menu',
      backdrop: { dim: 0.15 },
      hints: [{ button: 'a', label: t('hint.go') }, { button: 'b', label: t('hint.quit') }],
    });
    header(this, t('tournament.next_up'));
    ui.text(this, 480, 59, t('tournament.game_n_of_m', { n: run.played + 1, m: run.total }).toUpperCase(), 'title',
      { align: 'center', outline: true, color: PAL.textDim }).setDepth(40);
    this.buildCard(def);
    this.buildRules(def);
    this.buildMini();
    audio.announce(`game_${id}`);
  }

  private buildCard(def: ReturnType<typeof getGameDef>): void {
    const panel = ui.panel(this, LEFT.x, LEFT.y, LEFT.w, LEFT.h, { cut: 10 }).setDepth(20);
    const title = ui.text(this, LEFT.w / 2, 10, def.title.toUpperCase(), 'display', { align: 'center', color: PAL.focus });
    fitText(title, LEFT.w - 24);
    panel.add(title);
    panel.add(ui.text(this, LEFT.w / 2, 46, def.tagline, 'body', { align: 'center', color: PAL.textDim, maxWidth: LEFT.w - 24 }));
    // 480x270 preview with a dark frame; the preview sits at whole pixels inside the panel.
    const frame = this.make.graphics({}, false);
    drawPanel(frame, 12, 66, 488, 278, { cut: 4, fill: PAL.ink, border: GAME_ACCENT[def.id] ?? PAL.focus });
    panel.add(frame);
    const img = previewImage(this, def, 0, 0, true).setDepth(0);
    panel.add(img);
    img.setPosition(16, 70);

    const players = playersRange(def.minPlayers, def.maxPlayers);
    const kind = def.kind === 'co-op' ? t('gameselect.coop') : def.kind === 'versus/co-op' ? t('gameselect.versus_coop') : t('gameselect.versus');
    let line = `${players}P  -  ${kind}`.toUpperCase();
    const heats = needsHeats(session.size, def.maxPlayers);
    if (heats) line += `  -  ${t('matchsettings.heats_help')}`.toUpperCase();
    const info = ui.text(this, LEFT.w / 2, 354, line, 'body', { align: 'center', color: PAL.white, maxWidth: LEFT.w - 24 });
    panel.add(info);
    if (heats) info.setTint(PAL.orange);
    // the press-A prompt pulses gently
    const go = ui.text(this, LEFT.w / 2, 372, t('ui.press_to_continue'), 'body', { align: 'center', color: PAL.focus });
    panel.add(go);
  }

  private buildRules(def: ReturnType<typeof getGameDef>): void {
    const c = ui.panel(this, RIGHT_X, LEFT.y, RIGHT_W, 232, { cut: 10 }).setDepth(20);
    c.add(ui.text(this, 14, 10, t('gameselect.how_to_play').toUpperCase(), 'body', { color: PAL.textMuted }));
    let y = addRules(this, c, def, 14, 30, RIGHT_W - 28) + 2;
    const line = this.make.graphics({}, false);
    line.fillStyle(PAL.panelBorder, 1).fillRect(12, y, RIGHT_W - 24, 2);
    c.add(line);
    y += 8;
    c.add(ui.text(this, 14, y, t('ui.controls').toUpperCase(), 'body', { color: PAL.textMuted }));
    this.controls = this.add.container(RIGHT_X + 14, LEFT.y + y + 20).setDepth(21);
    this.controlRows = def.controls;
    this.drawControls();
  }

  private controlRows: ReturnType<typeof getGameDef>['controls'] = [];

  private drawControls(): void {
    this.family = familyFor(input.lastActiveDevice());
    this.controls?.removeAll(true);
    this.controlRows.forEach((h, i) => {
      // two columns keep four to six controls inside the panel
      const col = i % 2;
      const row = Math.floor(i / 2);
      this.controls!.add(glyphRow(this, col * 178, row * 21, [h], this.family!));
    });
  }

  private buildMini(): void {
    const run = flow.tournament!;
    const y0 = LEFT.y + 242;
    const c = ui.panel(this, RIGHT_X, y0, RIGHT_W, LEFT.y + LEFT.h - y0, { cut: 10 }).setDepth(20);
    c.add(ui.text(this, 14, 8, t('tournament.mini_standings').toUpperCase(), 'body', { color: PAL.textMuted }));
    const rows = run.standings();
    const pitch = rows.length > 3 ? 26 : 30;
    rows.forEach((row, i) => {
      const slot = session.slot(row.playerIndex);
      if (!slot) return;
      const y = 28 + i * pitch;
      const lead = run.played > 0 && row.rank === 1;
      c.add(ui.text(this, 22, y + 2, run.played > 0 ? String(row.rank) : '-', 'title', { align: 'center', color: lead ? PAL.focus : PAL.white }));
      c.add(ui.playerTag(this, row.playerIndex, { pointer: false }).setPos(40, y + 1));
      const name = ui.text(this, 84, y + 2, heroName(slot), 'body');
      fitText(name, 190);
      c.add(name);
      c.add(ui.text(this, RIGHT_W - 16, y + 1, String(row.total), 'title', { align: 'right', color: lead ? PAL.focus : PAL.white }));
    });
  }

  override update(): void {
    if (familyFor(input.lastActiveDevice()) !== this.family && this.controls) this.drawControls();
    if (this.leaving || this.dialog?.open || !this.canAct()) return;
    const m = input.menu('any');
    if (m.confirm || m.start) {
      this.leaving = true;
      audio.sfx('ui_confirm');
      flow.tournamentPlay();
    } else if (m.back) {
      audio.sfx('ui_back');
      this.dialog = openQuitDialog(this, () => {
        this.leaving = true;
        flow.quitTournament();
      }, () => this.rearm());
    }
  }
}
