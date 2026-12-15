import type * as Phaser from 'phaser';
import type { MinigameDef, SettingValue } from '@/core/contracts';
import { audio } from '@/core/audio';
import { getGameDef, resolveSettings } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { flow, session } from '@/core/session';
import { clampLevel, ladderLength, levelLabel, START_LEVEL_KEY, startLevelFrom } from '@/core/progress';
import { MenuList, PAL, heroIconKey, ui } from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { SceneKeys } from './sceneKeys';
import { MenuScene } from './menu/MenuScene';
import { cycleChoice } from './menu/logic';
import { header } from './menu/widgets';

export class MatchSettingsScene extends MenuScene {
  private def!: MinigameDef;
  private values!: Record<string, SettingValue>;
  private options!: MenuList;
  private help!: Phaser.GameObjects.BitmapText;

  constructor() {
    super({ key: SceneKeys.MatchSettings });
  }

  create(): void {
    this.def = getGameDef(flow.gameId!);
    this.values = flow.matchSettingsFor(this.def.id);
    this.setupMenu({ music: 'lobby', hints: [
      { button: 'move', label: t('hint.change') },
      { button: 'x', label: t('hint.reset') },
      { button: 'start', label: t('hint.start_match') },
      { button: 'b', label: t('hint.back') },
    ] });
    header(this, t('matchsettings.title'));
    const left = ui.panel(this, 48, 82, 530, 388, { cut: 10 }).setDepth(10);
    left.add(ui.text(this, 24, 16, this.def.title.toUpperCase(), 'title', { color: PAL.focus }));
    const help = ui.text(this, 24, 334, '', 'body', { color: PAL.textDim, maxWidth: 480 });
    this.help = help;
    left.add(help);
    const rows = this.def.settings.length + 1 + (ladderLength(this.def) > 0 ? 1 : 0);
    const pitch = Math.min(46, Math.floor(270 / rows));
    this.options = ui.menu(this, 72, 136, this.items(), {
      width: 482, itemHeight: pitch - 4, gap: 4, font: pitch >= 28 ? 'title' : 'body',
      onFocus: item => help.setText(item.help || this.def.tagline),
      onChange: (item, dir) => this.change(item.id, dir),
      onSelect: item => item.id === 'play' ? this.start() : this.change(item.id, 1),
      onBack: () => flow.back(),
      onButton: (button, item) => {
        if (button === 'start') this.start();
        // shoulders jump 5 levels: Maze Mayhem has 40
        if ((button === 'l' || button === 'r') && item.id === START_LEVEL_KEY) this.jumpLevel(button === 'l' ? -5 : 5);
        if (button === 'x') {
          // Reset keeps the start level: it is a choice of where to play, not a rule tweak.
          const start = this.values[START_LEVEL_KEY];
          this.values = resolveSettings(this.def);
          if (start !== undefined) this.values[START_LEVEL_KEY] = start;
          this.options.setItems(this.items());
          audio.sfx('ui_back');
        }
      },
    }).setDepth(11);
    help.setText(this.options.focused?.help || this.def.tagline);

    const team = ui.panel(this, 594, 82, 318, 388, { cut: 10 }).setDepth(10);
    team.add(ui.text(this, 22, 16, t('matchsettings.rivals').toUpperCase(), 'title', { color: PAL.focus }));
    session.seats.forEach((seat, i) => {
      const hero = getCharacter(seat.characterId);
      const y = 55 + i * 67;
      team.add(this.add.image(42, y + 24, heroIconKey(this, hero.id)));
      team.add(ui.playerTag(this, seat.index, { pointer: false }).setPos(78, y + 3));
      const badge = seat.isBot ? t('lobby.cpu_label', { level: t(`common.cpu_level.${seat.botLevel}`) }) : '';
      team.add(ui.text(this, 124, y + 2, badge, 'body', { color: PAL.textDim }));
      team.add(ui.text(this, 78, y + 22, hero.name, 'title'));
    });
    if (session.size > this.def.maxPlayers) {
      team.add(ui.text(this, 22, 334, t('matchsettings.heats_help'), 'body', { color: PAL.focus }));
    }
  }

  private items() {
    return [
      ...this.startLevelItem(),
      ...this.def.settings.map(def => ({
        id: def.id, label: def.label, help: def.help,
        value: def.choices.find(c => c.value === this.values[def.id])?.label,
      })),
      { id: 'play', label: t('matchsettings.start').toUpperCase(), help: t('matchsettings.play_help') },
    ];
  }

  /** "Start at level" row: shown only for games that have a ladder (UPDATE_2 section 1). */
  private startLevelItem(): { id: string; label: string; help: string; value: string }[] {
    const ladder = this.def.ladder ?? [];
    if (ladder.length === 0) return [];
    const n = startLevelFrom(this.values, ladder.length);
    const level = ladder[n - 1];
    const { name, stars } = levelLabel(level, n);
    const short = name.length > 18 ? `${name.slice(0, 17)}…` : name;
    return [{
      id: START_LEVEL_KEY,
      label: t('matchsettings.start_level'),
      help: level.intro ?? t('matchsettings.start_level_help'),
      value: `${n}/${ladder.length} ${short} ${stars}`,
    }];
  }

  private jumpLevel(by: number): void {
    const len = ladderLength(this.def);
    this.values[START_LEVEL_KEY] = clampLevel(startLevelFrom(this.values, len) + by, len);
    this.options.setItems(this.items());
    this.help.setText(this.options.focused?.help || this.def.tagline);
    audio.sfx('ui_move');
  }

  private change(id: string, dir: -1 | 1): void {
    if (id === START_LEVEL_KEY) {
      const len = ladderLength(this.def);
      const n = startLevelFrom(this.values, len);
      // wraps both ways so the last level is one press away from level 1
      this.values[START_LEVEL_KEY] = n + dir < 1 ? len : n + dir > len ? 1 : clampLevel(n + dir, len);
      this.options.setItems(this.items());
      this.help.setText(this.options.focused?.help || this.def.tagline);
      return;
    }
    const def = this.def.settings.find(s => s.id === id);
    if (!def) return;
    this.values[id] = cycleChoice(def.choices, this.values[id], dir);
    this.options.setItems(this.items());
  }

  private start(): void {
    this.options.setInputEnabled(false);
    audio.sfx('ready');
    flow.settingsDone(this.values);
  }
}
