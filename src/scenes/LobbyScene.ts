/**
 * Lobby: four seats. A on any free device joins, B leaves, X adds a CPU, Y changes that CPU's
 * level, R removes it. A on a seated device toggles ready. Start (or everyone ready) continues
 * via flow.lobbyDone(). The game's player limits are checked with a clear message; a lone player
 * in a game without a solo mode gets a CPU rival with a toast. Device (dis)connects show live.
 */
import * as Phaser from 'phaser';
import {
  MAX_PLAYERS,
  PLAYER_COLORS,
  PLAYER_LABELS,
  type ControlHint,
  type MinigameDef,
  type PlayerSlot,
} from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { settings } from '@/core/settings';
import {
  PAL,
  drawPanel,
  familyFor,
  fitText,
  glyphSpec,
  makeGlyph,
  arrowTexture,
  strokeCutRect,
  ui,
} from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { checkLobby, nextBotLevel } from './menu/logic';
import { MenuScene } from './menu/MenuScene';
import { badgeLabelY, bigBadgeKey, cpuArtKey, gamepadArtKey, keyboardArtKey, plusArtKey } from './menu/deviceArt';
import { header, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

// mock-up: four equal seats in (40,110,880,340)
const CARD_W = 214;
const CARD_H = 340;
const CARD_Y = 110;
const CARD_X0 = 40;
const CARD_GAP = 8;
const STATUS_Y = 458;

/** Which device added each CPU seat (seat index -> device id). Kept across lobby visits. */
const cpuOwner = new Map<number, string>();

interface SeatView {
  c: Phaser.GameObjects.Container;
  x: number;
}

export class LobbyScene extends MenuScene {
  private def!: MinigameDef;
  private seats: SeatView[] = [];
  private ready = new Set<number>();
  private joinedFrame = new Map<string, number>();
  private status!: Phaser.GameObjects.BitmapText;
  private focusGfx!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Image;
  private joinSeat = -1;
  private dirty = true;
  private leaving = false;
  private offSession: (() => void) | null = null;
  private hintKey = '';

  constructor() {
    super({ key: SceneKeys.Lobby });
  }

  create(): void {
    this.def = flow.lobbyDef();
    this.seats = [];
    this.ready = new Set();
    this.joinedFrame = new Map();
    this.joinSeat = -1;
    this.dirty = true;
    this.leaving = false;
    this.hintKey = '';
    this.setupMenu({ music: 'lobby', backdrop: { dim: 0.2 } });
    header(this, t('lobby.heading'));
    ui.text(this, 480, 64, `${this.def.title.toUpperCase()}  -  ${this.def.maxPlayers === 2 ? t('lobby.duel') : t('gameselect.players', {
      min: this.def.minPlayers,
      max: this.def.maxPlayers,
    })}`, 'title', { align: 'center', color: PAL.textDim }).setDepth(40);

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const x = CARD_X0 + i * (CARD_W + CARD_GAP);
      this.seats.push({ c: this.add.container(x, CARD_Y).setDepth(20), x });
    }
    this.focusGfx = this.add.graphics().setDepth(25);
    this.marker = this.add.image(0, 0, arrowTexture(this, 'right')).setOrigin(0, 0).setScale(2).setDepth(25);
    this.status = ui.text(this, 480, STATUS_Y, '', 'title', { align: 'center', outline: true }).setDepth(40);
    // cleaned seats: forget owners of CPUs that no longer exist
    for (const idx of [...cpuOwner.keys()]) if (!session.slot(idx)?.isBot) cpuOwner.delete(idx);
    this.offSession = session.onChange(() => {
      this.dirty = true;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.offSession?.());
  }

  protected override onDeviceChange(): void {
    this.dirty = true;
  }

  // ---- input -----------------------------------------------------------------

  override update(): void {
    if (this.dirty) {
      this.dirty = false;
      this.renderSeats();
    }
    this.updateStatus();
    this.updateHints();
    if (this.leaving || !this.canAct()) return;
    const frame = this.game.loop.frame;

    for (const dev of input.joinPresses()) {
      if (session.isSeated(dev)) continue;
      const slot = session.join(dev);
      if (slot) {
        this.joinedFrame.set(dev, frame);
        audio.sfx('join');
        audio.voice(slot.characterId, 'select', { playerIndex: slot.index });
        ui.toast(this, t('lobby.joined', { player: PLAYER_LABELS[slot.index] }), 1200, true);
        this.popSeat(slot.index);
      } else {
        audio.sfx('ui_error');
        ui.toast(this, t('lobby.full'), 1200, true);
      }
    }

    // free (unseated) devices: B goes back to game select
    for (const d of input.devices()) {
      if (!d.connected || session.isSeated(d.id)) continue;
      if (input.menu(d.id).back) {
        this.leaving = true;
        audio.sfx('ui_back');
        flow.back();
        return;
      }
    }

    for (const slot of [...session.humans()]) {
      if (!slot.deviceId) continue;
      const m = input.menu(slot.deviceId);
      const justJoined = this.joinedFrame.get(slot.deviceId) === frame;
      if (m.confirm && !justJoined) this.toggleReady(slot);
      if (m.back) {
        this.leaveSeat(slot);
        continue;
      }
      if (m.x) this.addCpu(slot.deviceId);
      if (m.y) this.cycleCpu(slot.deviceId);
      if (m.r) this.removeCpu(slot.deviceId);
      if (m.start && !justJoined) {
        this.tryContinue();
        return;
      }
    }

    const humans = session.humans().filter((s) => s.connected);
    if (humans.length > 0 && humans.every((s) => this.ready.has(s.index))) this.tryContinue();
  }

  private toggleReady(slot: PlayerSlot): void {
    if (this.ready.has(slot.index)) {
      this.ready.delete(slot.index);
      audio.sfx('ui_back');
    } else {
      this.ready.add(slot.index);
      audio.sfx('ready');
      this.popSeat(slot.index);
    }
    this.dirty = true;
  }

  private leaveSeat(slot: PlayerSlot): void {
    this.ready.delete(slot.index);
    session.leave(slot.index);
    audio.sfx('leave');
    ui.toast(this, t('lobby.left', { player: PLAYER_LABELS[slot.index] }), 1200, true);
  }

  private addCpu(deviceId: string): void {
    if (!this.def.supportsBots) return;
    const slot = session.addBot(2);
    if (!slot) {
      audio.sfx('ui_error');
      ui.toast(this, t('lobby.full'), 1200, true);
      return;
    }
    cpuOwner.set(slot.index, deviceId);
    audio.sfx('join');
    this.popSeat(slot.index);
  }

  /** The CPU this device added last, or else the last CPU seat. */
  private cpuFor(deviceId: string): PlayerSlot | undefined {
    const bots = session.bots();
    const own = bots.filter((b) => cpuOwner.get(b.index) === deviceId);
    return own[own.length - 1] ?? bots[bots.length - 1];
  }

  private cycleCpu(deviceId: string): void {
    const bot = this.cpuFor(deviceId);
    if (!bot) {
      audio.sfx('ui_error');
      return;
    }
    session.setBotLevel(bot.index, nextBotLevel(bot.botLevel));
    audio.sfx('ui_move');
  }

  private removeCpu(deviceId: string): void {
    const bot = this.cpuFor(deviceId);
    if (!bot) {
      audio.sfx('ui_error');
      return;
    }
    cpuOwner.delete(bot.index);
    session.leave(bot.index);
    audio.sfx('leave');
  }

  private tryContinue(): void {
    // seats whose controller is unplugged are dropped now
    for (const s of [...session.seats]) {
      if (!s.isBot && !s.connected) {
        session.leave(s.index);
        this.ready.delete(s.index);
        ui.toast(this, t('lobby.dropped', { player: PLAYER_LABELS[s.index] }), 2000, true);
      }
    }
    const check = checkLobby(this.def, session.seats);
    if (check.issue === 'need_humans' || check.issue === 'empty') {
      this.failContinue(t('lobby.need_human'));
      return;
    }
    if (check.issue === 'need_players') {
      this.failContinue(t('lobby.need_players', { n: this.def.minPlayers }));
      return;
    }
    for (let i = 0; i < check.autoBots; i++) {
      const bot = session.addBot(2);
      if (bot) ui.toast(this, t('lobby.cpu_added', { player: PLAYER_LABELS[bot.index] }), 2200, true);
    }
    this.leaving = true;
    audio.sfx('ui_confirm');
    flow.lobbyDone();
  }

  private failContinue(msg: string): void {
    audio.sfx('ui_error');
    ui.toast(this, msg, 1800, true);
    this.ready.clear();
    this.dirty = true;
  }

  // ---- drawing ---------------------------------------------------------------

  private popSeat(index: number): void {
    if (settings.get('reducedMotion')) return;
    const c = this.seats[index]?.c;
    if (!c) return;
    this.tweens.killTweensOf(c);
    c.y = CARD_Y - 6;
    this.tweens.add({ targets: c, y: CARD_Y, duration: 160, ease: 'Back.easeOut', onUpdate: () => c.setY(Math.round(c.y)) });
  }

  private renderSeats(): void {
    // the first open seat is where the next player lands: it gets the focus frame and arrow
    this.joinSeat = -1;
    for (let i = 0; i < MAX_PLAYERS; i++) if (!session.slot(i)) { this.joinSeat = i; break; }
    this.seats.forEach((view, i) => {
      view.c.removeAll(true);
      view.c.setData('pulse', null);
      const slot = session.slot(i);
      if (!slot) this.drawEmpty(view, i);
      else this.drawSeat(view, slot);
    });
    this.focusGfx.clear();
    this.marker.setVisible(this.joinSeat >= 0);
    if (this.joinSeat >= 0) {
      const x = this.seats[this.joinSeat].x;
      strokeCutRect(this.focusGfx, x - 2, CARD_Y - 2, CARD_W + 4, CARD_H + 4, 10, PAL.focus, 2);
      this.marker.setPosition(x - 15, CARD_Y + CARD_H / 2 - 9);
    }
  }

  private card(c: Phaser.GameObjects.Container, opts: { border?: number; fill?: number } = {}): void {
    const g = this.make.graphics({}, false);
    drawPanel(g, 0, 0, CARD_W, CARD_H, { cut: 10, alpha: 0.95, ...opts });
    g.fillStyle(PAL.panelBorder, 1).fillRect(16, 252, CARD_W - 32, 2);
    c.add(g);
  }

  private badge(c: Phaser.GameObjects.Container, i: number): void {
    c.add(this.make.image({ x: CARD_W / 2 - 28, y: 14, key: bigBadgeKey(this, i) }, false).setOrigin(0, 0));
    c.add(ui.text(this, CARD_W / 2, 14 + badgeLabelY(i), PLAYER_LABELS[i], 'title', { align: 'center', outline: true }));
  }

  private art(c: Phaser.GameObjects.Container, key: string, alpha = 1): Phaser.GameObjects.Image {
    const img = this.make.image({ x: CARD_W / 2, y: 140, key }, false).setAlpha(alpha);
    c.add(img);
    return img;
  }

  private drawEmpty(view: SeatView, i: number): void {
    const c = view.c;
    const focus = i === this.joinSeat;
    this.card(c, { fill: focus ? PAL.panel : 0x251d29 });
    this.badge(c, i);
    const plus = this.art(c, plusArtKey(this), focus ? 1 : 0.35);
    if (focus) c.setData('pulse', plus);
    const color = focus ? PAL.white : PAL.textMuted;
    c.add(ui.text(this, CARD_W / 2, 262, t('lobby.join_prompt').toUpperCase(), 'title', { align: 'center', color }));
    // Controllers sharing the same glyph only need one invitation.
    const free = new Set(input.devices().filter(d => d.connected && !session.isSeated(d.id)).map(d => d.glyphs));
    const row = this.add.container(0, 298);
    let x = 0;
    for (const fam of free) {
      const glyph = makeGlyph(this, x, 0, glyphSpec(fam, 'a'));
      row.add(glyph);
      x += Number(glyph.getData('w')) + 8;
    }
    row.x = Math.round((CARD_W - x + 8) / 2);
    c.add(row);
    if (!free.size) c.add(ui.text(this, CARD_W / 2, 292, t('lobby.no_devices'), 'body', {
      align: 'center', color: PAL.textDim, maxWidth: CARD_W - 16,
    }));
  }

  private drawSeat(view: SeatView, slot: PlayerSlot): void {
    const c = view.c;
    const i = slot.index;
    const ready = this.ready.has(i);
    this.card(c, { border: PLAYER_COLORS[i] });
    this.badge(c, i);

    if (slot.isBot) {
      this.art(c, cpuArtKey(this, i));
      c.add(ui.text(this, CARD_W / 2, 214, t('common.cpu'), 'title', { align: 'center' }));
      const lvl = ui.text(this, CARD_W / 2, 266, t(`common.cpu_level.${slot.botLevel}`), 'title', { align: 'center', color: PAL.focus });
      c.add(lvl);
      const pips = this.make.graphics({}, false);
      for (let k = 0; k < 3; k++) {
        pips.fillStyle(PAL.ink, 1).fillRect(CARD_W / 2 - 28 + k * 20, 300, 16, 8);
        pips.fillStyle(k < slot.botLevel ? PLAYER_COLORS[i] : PAL.panelBorder, 1).fillRect(CARD_W / 2 - 27 + k * 20, 301, 14, 6);
      }
      c.add(pips);
      const owner = cpuOwner.get(i);
      const ownerSlot = owner ? session.slotOfDevice(owner) : undefined;
      if (ownerSlot) c.add(ui.text(this, CARD_W / 2, 314, t('lobby.cpu_by', { player: PLAYER_LABELS[ownerSlot.index] }), 'body', { align: 'center', color: PAL.textMuted }));
      return;
    }

    const dev = slot.deviceId ?? '';
    const info = input.device(dev);
    const fam = familyFor(dev);
    const art = info?.kind === 'keyboard'
      ? keyboardArtKey(this, dev === 'kb2' ? 'kb2' : 'kb1', i)
      : gamepadArtKey(this, i);
    this.art(c, art, slot.connected ? 1 : 0.35);
    const name = ui.text(this, CARD_W / 2, 214, info?.label ?? dev, 'title', { align: 'center' });
    fitText(name, CARD_W - 16);
    c.add(name);

    if (!slot.connected) {
      c.add(ui.text(this, CARD_W / 2, 264, t('lobby.disconnected'), 'title', { align: 'center', color: PAL.danger }));
      c.add(ui.text(this, CARD_W / 2, 292, t('lobby.reconnect_hint'), 'body', { align: 'center', color: PAL.textDim, maxWidth: CARD_W - 20 }));
      return;
    }
    if (ready) {
      const g = this.make.graphics({}, false);
      // check mark, 2 px strokes
      const cx = CARD_W / 2 - 52;
      for (let k = 0; k < 5; k++) g.fillStyle(PAL.good, 1).fillRect(cx + k, 276 + k, 3, 3);
      for (let k = 0; k < 10; k++) g.fillRect(cx + 5 + k, 280 - k, 3, 3);
      c.add(g);
      c.add(ui.text(this, CARD_W / 2 + 12, 266, t('charselect.ready'), 'title', { align: 'center', color: 0x91db69 }));
    } else {
      const glyph = makeGlyph(this, 0, 0, glyphSpec(fam, 'a'));
      const label = ui.text(this, 0, 0, t('hint.ready'), 'title');
      const gw = (glyph.getData('w') as number) + 8 + Math.ceil(label.width);
      const gx = Math.round((CARD_W - gw) / 2);
      glyph.setPosition(gx, 271);
      label.setPosition(gx + (glyph.getData('w') as number) + 8, 266);
      c.add([glyph, label]);
    }
    c.add(ui.text(this, CARD_W / 2, 304, getCharacter(slot.characterId).name, 'body', { align: 'center', color: PAL.textMuted }));
  }

  private updateStatus(): void {
    const check = checkLobby(this.def, session.seats);
    const humans = session.humans().filter((s) => s.connected);
    let msg: string;
    let color: number = PAL.white;
    if (check.issue === 'empty' || check.issue === 'need_humans') {
      msg = t('lobby.join_first');
      color = PAL.textDim;
    } else if (check.issue === 'need_players') {
      msg = t('lobby.need_players', { n: this.def.minPlayers });
      color = PAL.danger;
    } else if (check.autoBots) {
      msg = t('lobby.versus');
    } else if (check.heats) {
      msg = t('lobby.heats', { n: session.size + check.autoBots, max: this.def.maxPlayers });
      color = PAL.orange;
    } else {
      const n = humans.filter((s) => this.ready.has(s.index)).length;
      msg = n > 0 ? `${t('lobby.press_start')}  (${t('lobby.ready_count', { n, m: humans.length })})` : t('lobby.press_start');
      color = PAL.focus;
    }
    if (this.status.text !== msg) this.status.setText(msg);
    this.status.clearTint();
    this.status.setTint(color);
    // empty seats breathe so "press A" reads as an invitation
    const a = pulse(this, 0.7, 0.5);
    for (const s of this.seats) (s.c.getData('pulse') as Phaser.GameObjects.Image | undefined)?.setAlpha(a);
  }

  private updateHints(): void {
    const dev = input.lastActiveDevice();
    const seated = !!dev && session.isSeated(dev);
    const hasCpu = session.bots().length > 0;
    const key = `${seated}${hasCpu}`;
    if (key === this.hintKey) return;
    this.hintKey = key;
    const hints: ControlHint[] = seated
      ? [
          { button: 'a', label: t('hint.join_ready') },
          { button: 'b', label: t('hint.leave') },
          { button: 'x', label: t('hint.add_cpu') },
          ...(hasCpu ? [{ button: 'y', label: t('hint.cpu_level') }, { button: 'r', label: t('hint.remove_cpu') }] as ControlHint[] : []),
          { button: 'start', label: t('hint.continue') },
        ]
      : [
          { button: 'a', label: t('hint.join') },
          { button: 'b', label: t('hint.back') },
        ];
    this.setHints(hints);
  }
}
