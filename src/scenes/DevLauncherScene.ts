/**
 * Dev and test entry (also the first screen until the Title scene exists). Keyboard and gamepad only.
 *
 * Pages (L / R): Launcher, UI Kit, FX, Heroes, Audio.
 * Launcher: A on any free device joins a seat; seated players change hero with left/right and
 * leave with B; X adds a CPU, Y removes the last CPU; up/down picks a game, A (seated) starts it.
 */
import * as Phaser from 'phaser';
import {
  GAME_H,
  GAME_W,
  MAX_PLAYERS,
  PLAYER_COLORS,
  PLAYER_LABELS,
  type MatchResult,
  type PlayerSlot,
} from '@/core/contracts';
import { audio, audioDebug } from '@/core/audio';
import { CharacterSprite, type CharacterAnim } from '@/core/characters';
import { BURST_PRESETS, Fx } from '@/core/fx';
import { allGameDefs } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { settings } from '@/core/settings';
import {
  Banner,
  ButtonHints,
  Countdown,
  MenuList,
  PAL,
  Panel,
  PlayerBadge,
  PlayerTag,
  drawPanel,
  glyphSpec,
  heroIconKey,
  makeGlyph,
  ui,
  type GlyphFamily,
  type HintButton,
  type MenuItem,
} from '@/core/ui';
import { CHARACTERS, getCharacter } from '@/data/characters';
import { SceneKeys } from './sceneKeys';

type PageId = 'launcher' | 'kit' | 'fx' | 'heroes' | 'audio';
const PAGES: PageId[] = ['launcher', 'kit', 'fx', 'heroes', 'audio'];
const PAGE_LABEL: Record<PageId, string> = {
  launcher: 'Launcher', kit: 'UI Kit', fx: 'FX', heroes: 'Heroes', audio: 'Audio',
};

interface LauncherData {
  fallbackFrom?: string;
  result?: MatchResult;
  lastResult?: MatchResult;
}

const CARD_W = 300;
const CARD_H = 200;

export class DevLauncherScene extends Phaser.Scene {
  private page: PageId = 'launcher';
  private pageObjects: Phaser.GameObjects.GameObject[] = [];
  private tabs: Phaser.GameObjects.BitmapText[] = [];
  private hintsBar!: ButtonHints;
  private menu: MenuList | null = null;
  private help: Phaser.GameObjects.BitmapText | null = null;
  private cards: Phaser.GameObjects.Container[] = [];
  private cardHeroes: (CharacterSprite | null)[] = [];
  private fx!: Fx;
  private heroes: CharacterSprite[] = [];
  private heroAnim = 0;
  private stageHero: CharacterSprite | null = null;
  private offSession: (() => void) | null = null;
  private data_: LauncherData = {};
  private seatsDirty = true;

  constructor() {
    super({ key: SceneKeys.DevLauncher });
  }

  init(data: LauncherData): void {
    this.data_ = data ?? {};
    this.page = 'launcher';
    this.pageObjects = [];
    this.tabs = [];
    this.menu = null;
    this.help = null;
    this.cards = [];
    this.cardHeroes = [];
    this.heroes = [];
    this.stageHero = null;
    this.seatsDirty = true;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x211c2b);
    this.fx = new Fx(this);
    ui.subtitleBar(this);
    const bg = this.add.graphics().setDepth(0);
    // quiet backdrop stripes (decoration: no outline, low contrast)
    bg.fillStyle(0x261f30, 1);
    for (let y = 0; y < GAME_H; y += 24) bg.fillRect(0, y, GAME_W, 12);
    ui.text(this, 16, 8, 'ACTION ARCADE', 'title', { outline: true, color: PAL.focus });
    ui.text(this, 178, 14, 'dev launcher', 'body', { color: PAL.textMuted });
    this.buildTabs();
    this.hintsBar = new ButtonHints(this, []);
    this.offSession = session.onChange(() => {
      this.seatsDirty = true;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.offSession?.();
      this.offSession = null;
    });
    audio.music(null, { fadeMs: 300 });
    this.showPage('launcher');

    const d = this.data_;
    const res = d.result ?? d.lastResult;
    if (d.fallbackFrom) {
      ui.toast(this, `"${d.fallbackFrom}" screen is not built yet`, 2500);
    }
    if (res && !res.aborted) {
      const w = res.placements.find((p) => p.rank === 1);
      if (w) ui.toast(this, `Last match: ${PLAYER_LABELS[w.playerIndex]} won`, 3000);
    }
  }

  // ---- tabs and pages --------------------------------------------------------

  private buildTabs(): void {
    let x = GAME_W - 16;
    const tabs: Phaser.GameObjects.BitmapText[] = [];
    for (let i = PAGES.length - 1; i >= 0; i--) {
      const label = ui.text(this, x, 12, PAGE_LABEL[PAGES[i]], 'body', { align: 'right' });
      x -= Math.ceil(label.width) + 14;
      tabs.unshift(label);
    }
    this.tabs = tabs;
  }

  private refreshTabs(): void {
    this.tabs.forEach((tab, i) => {
      tab.clearTint();
      tab.setTint(PAGES[i] === this.page ? PAL.focus : PAL.textMuted);
    });
  }

  private clearPage(): void {
    for (const o of this.pageObjects) o.destroy();
    // CharacterSprites are not single game objects: destroy them explicitly
    for (const h of this.cardHeroes) h?.destroy();
    for (const h of this.heroes) h.destroy();
    this.stageHero?.destroy();
    this.pageObjects = [];
    this.menu = null;
    this.help = null;
    this.cards = [];
    this.cardHeroes = [];
    this.heroes = [];
    this.stageHero = null;
  }

  private keep<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.pageObjects.push(o);
    return o;
  }

  private showPage(id: PageId): void {
    this.clearPage();
    this.page = id;
    this.refreshTabs();
    switch (id) {
      case 'launcher':
        this.buildLauncher();
        break;
      case 'kit':
        this.buildKit();
        break;
      case 'fx':
        this.buildFxPage();
        break;
      case 'heroes':
        this.buildHeroes();
        break;
      case 'audio':
        this.buildAudio();
        break;
    }
  }

  override update(): void {
    const any = input.menu('any');
    if (any.l || any.r) {
      const i = PAGES.indexOf(this.page);
      const next = PAGES[(i + (any.r ? 1 : -1) + PAGES.length) % PAGES.length];
      audio.sfx('ui_move');
      this.showPage(next);
      return;
    }
    if (this.page === 'launcher') this.updateLauncher();
    if (this.page === 'heroes') this.updateHeroes(any);
  }

  // ---- launcher --------------------------------------------------------------

  private buildLauncher(): void {
    const defs = allGameDefs();
    const left = this.keep(new Panel(this, 16, 40, 300, 446, { cut: 8 }));
    left.add(ui.text(this, 16, 10, 'Games', 'title', { color: PAL.white }));
    const items: MenuItem[] = defs.map((d) => ({ id: d.id, label: d.title, help: d.description }));
    this.menu = this.keep(new MenuList(this, 40, 84, items, {
      width: 260,
      font: 'body',
      onFocus: () => this.refreshHelp(),
      onSelect: (item) => this.tryStart(item.id),
      onButton: (b, item) => {
        if (b === 'start') this.tryStart(item.id);
      },
    }));
    this.help = this.keep(ui.text(this, 34, 84 + defs.length * 26 + 16, '', 'body', {
      color: PAL.textDim,
      maxWidth: 264,
    }));
    this.refreshHelp();
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const c = this.keep(this.add.container(332 + (i % 2) * (CARD_W + 12), 40 + Math.floor(i / 2) * (CARD_H + 8)));
      this.cards.push(c);
      this.cardHeroes.push(null);
    }
    this.seatsDirty = true;
    this.hintsBar.setHints([
      { button: 'a', label: 'Join / Start' },
      { button: 'left', label: 'Hero' },
      { button: 'x', label: 'Add CPU' },
      { button: 'y', label: 'Remove CPU' },
      { button: 'b', label: 'Leave' },
      { button: 'r', label: 'Next page' },
    ]);
  }

  private refreshHelp(): void {
    if (!this.menu || !this.help) return;
    const id = this.menu.focused?.id;
    const def = allGameDefs().find((d) => d.id === id);
    if (!def) return;
    const players = def.minPlayers === def.maxPlayers ? `${def.minPlayers} players` : `${def.minPlayers}-${def.maxPlayers} players`;
    const heats = session.size > def.maxPlayers ? `\nHeats: ${session.size} players take turns.` : '';
    this.help.setText(`${def.tagline}\n${players}\n\n${def.description}${heats}`);
  }

  private tryStart(id: string): void {
    // Only a seated player starts: the A press of a free device joins instead.
    const dev = input.lastActiveDevice();
    if (dev && !session.isSeated(dev)) return;
    const def = allGameDefs().find((d) => d.id === id);
    if (!def) return;
    if (session.size < def.minPlayers || session.size === 0) {
      audio.sfx('ui_error');
      ui.toast(this, t('lobby.need_players', { n: Math.max(1, def.minPlayers) }));
      return;
    }
    flow.launch(def.id);
  }

  private updateLauncher(): void {
    for (const dev of input.joinPresses()) {
      if (session.isSeated(dev)) continue;
      const slot = session.join(dev);
      if (slot) {
        audio.sfx('join');
        audio.voice(slot.characterId, 'select', { playerIndex: slot.index });
        ui.toast(this, t('lobby.joined', { player: PLAYER_LABELS[slot.index] }), 1200);
      } else {
        audio.sfx('ui_error');
        ui.toast(this, t('lobby.full'), 1200);
      }
    }
    for (const slot of session.humans()) {
      if (!slot.deviceId) continue;
      const m = input.menu(slot.deviceId);
      if (m.left || m.right) {
        session.cycleCharacter(slot.index, m.right ? 1 : -1);
        audio.sfx('ui_move');
        const s = session.slot(slot.index);
        if (s) audio.voice(s.characterId, 'select', { playerIndex: s.index });
      }
      if (m.back) {
        session.leave(slot.index);
        audio.sfx('leave');
        ui.toast(this, t('lobby.left', { player: PLAYER_LABELS[slot.index] }), 1200);
      }
    }
    const any = input.menu('any');
    if (any.x) {
      if (session.addBot(2)) audio.sfx('join');
      else audio.sfx('ui_error');
    }
    if (any.y) {
      const bots = session.bots();
      if (bots.length) {
        session.leave(bots[bots.length - 1].index);
        audio.sfx('leave');
      }
    }
    if (this.seatsDirty) {
      this.seatsDirty = false;
      this.renderCards();
      this.refreshHelp();
    }
  }

  private renderCards(): void {
    this.cards.forEach((c, i) => {
      c.removeAll(true);
      this.cardHeroes[i]?.destroy();
      this.cardHeroes[i] = null;
      const slot = session.slot(i);
      const g = this.make.graphics({}, false);
      drawPanel(g, 0, 0, CARD_W, CARD_H, {
        cut: 8,
        border: slot ? PLAYER_COLORS[i] : PAL.panelBorder,
        fill: slot ? PAL.panel : 0x251d29,
      });
      c.add(g);
      const tag = new PlayerTag(this, i, { pointer: false });
      tag.setPosition(12, 12);
      c.add(tag);
      if (!slot) {
        c.add(ui.text(this, CARD_W / 2, 80, t('lobby.press_to_join'), 'title', { align: 'center', color: PAL.textMuted }));
        c.add(ui.text(this, CARD_W / 2, 112, 'X adds a CPU', 'body', { align: 'center', color: PAL.disabled }));
        return;
      }
      this.fillCard(c, slot, i);
    });
  }

  private fillCard(c: Phaser.GameObjects.Container, slot: PlayerSlot, i: number): void {
    const def = getCharacter(slot.characterId);
    const who = slot.isBot
      ? `${t('common.cpu')} (${t(`common.cpu_level.${slot.botLevel}`)})`
      : input.device(slot.deviceId ?? '')?.label ?? slot.deviceId ?? '';
    c.add(ui.text(this, 50, 14, who, 'body', { color: PAL.textDim }));
    c.add(ui.text(this, 12, 150, def.name, 'title'));
    c.add(ui.text(this, 12, 174, slot.variant > 0 ? `${def.title}  (colour ${slot.variant + 1})` : def.title, 'body', { color: PAL.textMuted }));
    const icon = this.make.image({ x: CARD_W - 60, y: 12, key: heroIconKey(this, slot.characterId) }, false).setOrigin(0, 0);
    c.add(icon);
    // hero preview standing on a small pad
    const pad = this.make.graphics({}, false);
    pad.fillStyle(PAL.ink, 1).fillRect(90, 133, 120, 1);
    pad.fillStyle(PAL.panelLight, 1).fillRect(90, 134, 120, 2);
    c.add(pad);
    const hero = new CharacterSprite(this, slot, { tag: false, depthBase: 30 });
    hero.setPos(c.x + 150, c.y + 134);
    hero.body.setDepth(30);
    this.cardHeroes[i] = hero;
    if (!slot.isBot) {
      c.add(this.make.image({ x: 70, y: 82, key: 'aa_arrow_left' }, false).setOrigin(0, 0));
      c.add(this.make.image({ x: 224, y: 82, key: 'aa_arrow_right' }, false).setOrigin(0, 0));
    }
  }

  // ---- UI kit ------------------------------------------------------------------

  private buildKit(): void {
    const k = <T extends Phaser.GameObjects.GameObject>(o: T) => this.keep(o);
    // fonts
    const fonts = k(new Panel(this, 16, 40, 444, 196, { cut: 8 }));
    fonts.add(ui.text(this, 12, 6, 'Display 44', 'display', { outline: true, color: PAL.focus }));
    fonts.add(ui.text(this, 12, 56, 'Title font 24 - KO! 1234', 'title'));
    fonts.add(ui.text(this, 12, 84, 'Body font 16: the quick brown fox jumps. 0123456789', 'body', { color: PAL.textDim }));
    fonts.add(ui.text(this, 12, 104, 'SMALL FONT 9 - BUTTON HINTS AND TAGS', 'small'));
    fonts.add(ui.text(this, 12, 118, 'Outlined body over a busy background', 'body', { outline: true }));
    fonts.add(ui.text(this, 12, 140, 'Wrapped body text keeps to its max width and never scales a glyph.', 'body', {
      maxWidth: 300,
      color: PAL.textMuted,
    }));
    // panels
    k(new Panel(this, 472, 40, 150, 56, { cut: 8 }));
    k(new Panel(this, 630, 40, 150, 56, { cut: 4, border: PAL.danger }));
    k(new Panel(this, 788, 40, 156, 56, { cut: 12, alpha: 0.7 }));
    k(ui.text(this, 484, 52, 'cut 8', 'body', { color: PAL.textMuted }));
    k(ui.text(this, 642, 52, 'danger border', 'body', { color: PAL.textMuted }));
    k(ui.text(this, 800, 52, 'translucent', 'body', { color: PAL.textMuted }));
    // menu with value rows
    const vol = { v: 80 };
    const menu = this.menu = k(new MenuList(this, 488, 110, [
      { id: 'resume', label: 'Resume' },
      { id: 'volume', label: 'Volume', value: '80%' },
      { id: 'shake', label: 'Screen shake', value: settings.get('screenShake') > 0 ? 'On' : 'Off' },
      { id: 'locked', label: 'Locked option', disabled: true },
      { id: 'quit', label: 'Quit' },
    ], {
      width: 220,
      onChange: (item, dir) => {
        if (item.id === 'volume') {
          vol.v = Math.max(0, Math.min(100, vol.v + dir * 10));
          menu.setValue('volume', `${vol.v}%`);
        } else if (item.id === 'shake') {
          const on = settings.get('screenShake') > 0;
          settings.set('screenShake', on ? 0 : 1);
          menu.setValue('shake', on ? 'Off' : 'On');
        }
      },
      onSelect: (item) => ui.toast(this, `Selected: ${item.label}`, 1000),
    }));
    // tags and badges
    for (let i = 0; i < 4; i++) {
      const a = k(new PlayerTag(this, i, { highContrast: false }));
      a.setPosition(764 + i * 46, 146);
      const b = k(new PlayerTag(this, i, { highContrast: true }));
      b.setPosition(764 + i * 46, 196);
    }
    k(ui.text(this, 744, 112, 'Tags (normal / high contrast)', 'body', { color: PAL.textMuted }));
    const demo = [...session.seats];
    for (let i = 0; i < 4; i++) {
      const slot: PlayerSlot = demo[i] ?? {
        index: i, deviceId: null, characterId: CHARACTERS[i * 5].id, variant: 0, isBot: i > 1, botLevel: 2, connected: true,
      };
      k(new PlayerBadge(this, 16 + i * 236, 252, slot, { width: 228, value: String((i + 1) * 120) }));
    }
    // glyph families
    const fam: GlyphFamily[] = ['kb1', 'kb2', 'xbox', 'playstation', 'generic'];
    const btns: HintButton[] = ['a', 'b', 'x', 'y', 'l', 'r', 'start', 'select', 'move', 'aim', 'up'];
    const gp = k(new Panel(this, 16, 314, 928, 172, { cut: 8 }));
    fam.forEach((f, r) => {
      gp.add(ui.text(this, 12, 12 + r * 31, f, 'body', { color: PAL.textMuted }));
      let x = 120;
      for (const b of btns) {
        const g = makeGlyph(this, x, 11 + r * 31, glyphSpec(f, b));
        gp.add(g);
        x += Math.max(48, (g.getData('w') as number) + 22);
      }
    });
    this.hintsBar.setHints([
      { button: 'move', label: t('hint.navigate') },
      { button: 'a', label: t('hint.select') },
      { button: 'left', label: t('hint.change') },
      { button: 'l', label: 'Pages' },
    ]);
  }

  // ---- FX ----------------------------------------------------------------------

  private buildFxPage(): void {
    const items: MenuItem[] = [
      ...BURST_PRESETS.map((p) => ({ id: `burst:${p}`, label: `burst ${p}` })),
      { id: 'shake', label: 'shake 6 px' },
      { id: 'flash', label: 'flash' },
      { id: 'float', label: 'float text' },
      { id: 'squash', label: 'squash' },
      { id: 'ring', label: 'ring' },
      { id: 'hitflash', label: 'hero hit flash' },
      { id: 'banner', label: 'banner FINISH!' },
      { id: 'countdown', label: 'countdown 3-2-1' },
      { id: 'toast', label: 'toast' },
    ];
    this.keep(new Panel(this, 16, 40, 300, 446, { cut: 8 }));
    this.menu = this.keep(new MenuList(this, 30, 52, items, {
      layout: 'grid',
      columns: 2,
      width: 132,
      itemHeight: 22,
      gap: 4,
      rowFill: true,
      onSelect: (item) => this.fireFx(item.id),
    }));
    const stage = this.keep(this.add.graphics());
    stage.fillStyle(0x323353, 1).fillRect(332, 40, 612, 446);
    stage.fillStyle(PAL.ink, 1).fillRect(332, 399, 612, 1);
    stage.fillStyle(PAL.textDim, 1).fillRect(332, 400, 612, 2);
    stage.fillStyle(0x7f708a, 1).fillRect(332, 402, 612, 84);
    const slot = session.seats[0] ?? { characterId: 'tuxinator', variant: 0 };
    this.stageHero = new CharacterSprite(this, slot);
    this.stageHero.setPos(638, 400);
    this.keep(ui.text(this, 638, 60, 'A fires the focused effect', 'body', { align: 'center', color: PAL.textMuted }));
    this.keep(ui.text(this, 638, 80, `shake ${Math.round(settings.get('screenShake') * 100)}%   flashes ${settings.get('flashes') ? 'on' : 'off'}   reduced motion ${settings.get('reducedMotion') ? 'on' : 'off'}`, 'body', { align: 'center', color: PAL.textMuted }));
    this.hintsBar.setHints([
      { button: 'move', label: t('hint.navigate') },
      { button: 'a', label: 'Fire' },
      { button: 'l', label: 'Pages' },
    ]);
  }

  private fireFx(id: string): void {
    const x = 638;
    const y = 360;
    const hero = this.stageHero;
    if (id.startsWith('burst:')) {
      this.fx.burst(x, y, id.slice(6) as (typeof BURST_PRESETS)[number]);
      return;
    }
    switch (id) {
      case 'shake': this.fx.shake(6, 250); break;
      case 'flash': this.fx.flash(); break;
      case 'float': this.fx.floatText(x, y - 30, '+100', PAL.focus); break;
      case 'squash': if (hero) this.fx.squash(hero.body, 1.3, 0.7); break;
      case 'ring': this.fx.ring(x, 400, PLAYER_COLORS[0], 60, 400); break;
      case 'hitflash': hero?.hitFlash(); hero?.play('hurt', true); this.time.delayedCall(300, () => hero?.play('idle')); break;
      case 'banner': new Banner(this, t('match.finish')); break;
      case 'countdown': {
        const cd = new Countdown(this, { onDone: () => cd.destroy() });
        const tick = (_t: number, d: number) => cd.update(d);
        this.events.on(Phaser.Scenes.Events.UPDATE, tick);
        cd.start();
        this.time.delayedCall(4000, () => this.events.off(Phaser.Scenes.Events.UPDATE, tick));
        break;
      }
      case 'toast': ui.toast(this, 'P2 joined the party'); break;
    }
  }

  // ---- heroes --------------------------------------------------------------------

  private readonly heroAnims: CharacterAnim[] = ['idle', 'run', 'attack', 'victory', 'jump', 'hurt', 'guard', 'ko'];

  private buildHeroes(): void {
    this.heroAnim = 0;
    const g = this.keep(this.add.graphics().setDepth(1));
    for (let r = 0; r < 2; r++) {
      const fy = 200 + r * 210;
      g.fillStyle(PAL.ink, 1).fillRect(0, fy - 1, GAME_W, 1);
      g.fillStyle(PAL.panelLight, 1).fillRect(0, fy, GAME_W, 2);
    }
    // 12 per row: two rows hold the whole roster (23 heroes)
    CHARACTERS.forEach((c, i) => {
      const col = i % 12;
      const row = Math.floor(i / 12);
      const x = 40 + col * 80;
      const fy = 200 + row * 210;
      const hero = new CharacterSprite(this, { characterId: c.id }, { tag: false });
      hero.setPos(x, fy).setDepthByY();
      this.heroes.push(hero);
      this.keep(ui.text(this, x, fy + 8 + (col % 2) * 16, c.name, 'body', { align: 'center', color: PAL.textDim }));
    });
    this.help = this.keep(ui.text(this, GAME_W / 2, 52, '', 'title', { align: 'center' }));
    this.setHeroAnim();
    this.hintsBar.setHints([
      { button: 'left', label: 'Animation' },
      { button: 'a', label: 'Flip' },
      { button: 'l', label: 'Pages' },
    ]);
  }

  private setHeroAnim(): void {
    const a = this.heroAnims[this.heroAnim];
    for (const h of this.heroes) h.play(a, true);
    this.help?.setText(`Animation: ${a}`);
  }

  private updateHeroes(any: ReturnType<typeof input.menu>): void {
    if (any.left || any.right) {
      this.heroAnim = (this.heroAnim + (any.right ? 1 : -1) + this.heroAnims.length) % this.heroAnims.length;
      audio.sfx('ui_move');
      this.setHeroAnim();
    }
    if (any.confirm) for (const h of this.heroes) h.setFacing(h.facing === 1 ? -1 : 1);
  }

  // ---- audio ---------------------------------------------------------------------

  private buildAudio(): void {
    const dbg = audioDebug as typeof audioDebug | undefined;
    if (!dbg) {
      this.keep(ui.text(this, GAME_W / 2, 200, 'audioDebug is not available', 'title', { align: 'center' }));
      return;
    }
    const sfx = dbg.listSfx();
    const tracks = dbg.listTracks();
    const jingles = dbg.listJingles();
    const items: MenuItem[] = [
      { id: 'stop', label: '[stop music]' },
      ...tracks.map((tr) => ({ id: `track:${tr.id}`, label: `> ${tr.title || tr.id}` })),
      ...jingles.map((j) => ({ id: `jingle:${j}`, label: `* ${j}` })),
      ...sfx.map((s) => ({ id: `sfx:${s}`, label: s })),
    ];
    this.keep(new Panel(this, 16, 40, 928, 446, { cut: 8 }));
    const cols = 5;
    const maxRows = 17;
    const visible = items.slice(0, cols * maxRows);
    this.menu = this.keep(new MenuList(this, 30, 52, visible, {
      layout: 'grid',
      columns: cols,
      width: 176,
      itemHeight: 20,
      gap: 4,
      rowFill: true,
      onSelect: (item) => {
        const [kind, id] = item.id.split(':');
        if (kind === 'stop') audio.music(null, { fadeMs: 200 });
        else if (kind === 'track') dbg.play(id);
        else if (kind === 'jingle') audio.jingle(id);
        else audio.sfx(id);
      },
    }));
    if (items.length > visible.length) {
      this.keep(ui.text(this, 30, 464, `+${items.length - visible.length} more not shown`, 'body', { color: PAL.textMuted }));
    }
    this.hintsBar.setHints([
      { button: 'move', label: t('hint.navigate') },
      { button: 'a', label: 'Play' },
      { button: 'l', label: 'Pages' },
    ]);
  }
}
