import type { MinigameDef, SettingValue } from '@/core/contracts';
import { audio } from '@/core/audio';
import { getGameDef, resolveSettings } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { flow, session } from '@/core/session';
import { MenuList, PAL, ui } from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { SceneKeys } from './sceneKeys';
import { MenuScene } from './menu/MenuScene';
import { cycleChoice } from './menu/logic';
import { header } from './menu/widgets';

export class MatchSettingsScene extends MenuScene {
  private def!: MinigameDef;
  private values!: Record<string, SettingValue>;
  private options!: MenuList;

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
    left.add(help);
    const rows = this.def.settings.length + 1;
    const pitch = Math.min(46, Math.floor(270 / rows));
    this.options = ui.menu(this, 72, 136, this.items(), {
      width: 482, itemHeight: pitch - 4, gap: 4, font: pitch >= 28 ? 'title' : 'body',
      onFocus: item => help.setText(item.help || this.def.tagline),
      onChange: (item, dir) => this.change(item.id, dir),
      onSelect: item => item.id === 'play' ? this.start() : this.change(item.id, 1),
      onBack: () => flow.back(),
      onButton: button => {
        if (button === 'start') this.start();
        if (button === 'x') {
          this.values = resolveSettings(this.def);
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
      team.add(this.add.image(42, y + 24, hero.iconKey));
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
      ...this.def.settings.map(def => ({
        id: def.id, label: def.label, help: def.help,
        value: def.choices.find(c => c.value === this.values[def.id])?.label,
      })),
      { id: 'play', label: t('matchsettings.start').toUpperCase(), help: t('matchsettings.play_help') },
    ];
  }

  private change(id: string, dir: -1 | 1): void {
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
