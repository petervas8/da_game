import * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow } from '@/core/session';
import { settings, GRAPHICS_VALUES, RULES_CARD_VALUES, TOUCH_CONTROLS_VALUES } from '@/core/settings';
import { isFullscreen, MenuList, PAL, toggleFullscreen, ui } from '@/core/ui';
import { SceneKeys } from './sceneKeys';
import { MenuScene } from './menu/MenuScene';
import { stepUnit } from './menu/logic';
import { header } from './menu/widgets';
import { menuIconKey } from './menu/emblems';

const KEYS = [
  'masterVolume', 'musicVolume', 'sfxVolume', 'voiceVolume', 'subtitles', 'screenShake',
  'flashes', 'reducedMotion', 'highContrastTags', 'graphics', 'integerScaling', 'fullscreen', 'rumble', 'touchControls', 'rulesCard', 'reset',
] as const;
type Key = typeof KEYS[number];

export class SettingsScene extends MenuScene {
  private list!: MenuList;
  private info!: Phaser.GameObjects.Container;
  private confirming = false;

  constructor() {
    super({ key: SceneKeys.Settings });
  }

  create(): void {
    this.confirming = false;
    this.setupMenu({ music: 'menu' });
    header(this, t('settings.title'));
    ui.panel(this, 66, 70, 490, 412, { cut: 10 }).setDepth(10);
    this.info = this.add.container(576, 70).setDepth(10);
    this.list = ui.menu(this, 90, 82, this.items(), {
      // gap 1 (was 2) so the 16th row (Graphics) still fits the panel
      width: 444, itemHeight: 24, gap: 1, font: 'title',
      onBack: () => flow.toMainMenu(),
      onFocus: () => this.describe(),
      onSelect: (_, i) => this.change(KEYS[i], 1),
      onChange: (_, dir, i) => this.change(KEYS[i], dir),
    }).setDepth(11);
    this.describe();
    const refresh = () => this.refresh();
    document.addEventListener('fullscreenchange', refresh);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('fullscreenchange', refresh));
  }

  private items() {
    return KEYS.map(id => {
      const label = t(id === 'flashes' ? 'settings.reduce_flashes' : `settings.${id}`);
      if (id === 'reset') return { id, label };
      if (id === 'touchControls' || id === 'rulesCard' || id === 'graphics') return { id, label, value: t(`settings.value.${settings.get(id)}`) };
      const v = id === 'fullscreen' ? isFullscreen() : id === 'flashes' ? !settings.get(id) : settings.get(id);
      const value = typeof v === 'number' ? t('settings.percent', { value: Math.round(v * 100) }) : t(v ? 'common.on' : 'common.off');
      return { id, label, value };
    });
  }

  private refresh(): void {
    this.list.setItems(this.items());
    this.describe();
  }

  private describe(): void {
    const id = KEYS[this.list.index];
    const c = this.info;
    c.removeAll(true);
    c.add(ui.panel(this, 0, 0, 316, 412, { cut: 10 }));
    const icon = id === 'rumble' || id === 'touchControls' ? 'controls' : 'settings';
    c.add(this.add.image(158, 95, menuIconKey(this, icon)).setScale(6));
    c.add(ui.text(this, 158, 174, this.confirming ? t('settings.reset_confirm') : this.list.focused!.label, 'title',
      { align: 'center', color: PAL.focus, maxWidth: 284 }));
    const help = this.confirming ? 'settings.reset_warning' : id === 'flashes' ? 'settings.reduce_help' : `settings.help.${id}`;
    c.add(ui.text(this, 158, 226, t(help), 'title', { align: 'center', color: PAL.textDim, maxWidth: 274 }));
    const value = id !== 'reset' && id !== 'fullscreen' && id !== 'touchControls' && id !== 'rulesCard' && id !== 'graphics' ? settings.get(id) : null;
    if (typeof value === 'number') {
      const g = this.make.graphics({}, false);
      for (let i = 0; i < 10; i++) {
        g.fillStyle(i < Math.round(value * 10) ? PAL.focusDark : PAL.panelLight);
        g.fillRect(40 + i * 24, 356 - i * 4, 20, 12 + i * 4);
      }
      c.add(g);
    }
    this.setHints(this.confirming ? [
      { button: 'a', label: t('hint.confirm') }, { button: 'b', label: t('hint.cancel') },
    ] : [
      { button: 'move', label: t('hint.change') }, { button: 'a', label: t('hint.select') },
      { button: 'b', label: t('hint.back') },
    ]);
  }

  private change(id: Key, dir: -1 | 1): void {
    if (id === 'reset') {
      this.confirming = true;
      this.list.setInputEnabled(false);
      this.rearm();
      this.describe();
      return;
    }
    if (id === 'fullscreen') {
      const before = isFullscreen();
      toggleFullscreen();
      this.time.delayedCall(600, () => {
        if (before === isFullscreen()) ui.toast(this, t('settings.fullscreen_hint'));
        this.refresh();
      });
      return;
    }
    if (id === 'graphics') {
      // The render size is fixed when the game boots, so a switch saves and reloads.
      const next = GRAPHICS_VALUES[(GRAPHICS_VALUES.indexOf(settings.get(id)) + dir + GRAPHICS_VALUES.length) % GRAPHICS_VALUES.length];
      settings.set(id, next);
      audio.sfx('ui_confirm');
      this.refresh();
      this.list.setInputEnabled(false);
      ui.toast(this, t('settings.graphics_reload'));
      this.time.delayedCall(450, () => window.location.reload());
      return;
    }
    if (id === 'touchControls' || id === 'rulesCard') {
      const all: readonly string[] = id === 'touchControls' ? TOUCH_CONTROLS_VALUES : RULES_CARD_VALUES;
      const next = all[(all.indexOf(settings.get(id)) + dir + all.length) % all.length];
      settings.set(id, next as never);
      audio.sfx('ui_tick');
      this.refresh();
      return;
    }
    const value = settings.get(id);
    if (typeof value === 'number') {
      const next = stepUnit(value, dir);
      settings.set(id, next);
      if (id === 'voiceVolume') audio.voice('tuxinator', 'select', { force: true });
      else audio.sfx('ui_tick', { rate: 0.8 + next * 0.5 });
    } else {
      settings.set(id, !value);
      if (id === 'rumble' && !value) input.rumble(input.lastActiveDevice() ?? '', 0.5, 180);
    }
    this.refresh();
  }

  override update(): void {
    if (!this.confirming || !this.canAct()) return;
    const m = input.menu('any');
    if (!m.back && !m.confirm) return;
    if (m.confirm) {
      const hadGraphics = settings.get('graphics');
      settings.reset();
      if (settings.get('graphics') !== hadGraphics) {
        // The render size is fixed at boot, so a changed Graphics value needs a reload (like the row itself).
        audio.sfx('ui_confirm');
        this.confirming = false;
        this.list.setInputEnabled(false);
        ui.toast(this, t('settings.graphics_reload'));
        this.time.delayedCall(450, () => window.location.reload());
        return;
      }
      ui.toast(this, t('settings.reset_done'));
    }
    audio.sfx(m.confirm ? 'ui_confirm' : 'ui_back');
    this.confirming = false;
    this.list.setInputEnabled(true);
    this.refresh();
  }
}
