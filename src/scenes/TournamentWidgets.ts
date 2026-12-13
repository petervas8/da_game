/**
 * Small pieces shared by the tournament screens: the game preview, rule bullets, a pause-style quit
 * confirmation and hero lookups. Everything else (panels, text, hints, backdrop) is the menus' own kit.
 */
import type * as Phaser from 'phaser';
import type { MinigameDef, PlayerSlot } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { PAL, ui, type MenuList } from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { hasTexture } from './menu/assets';
import { GAME_ACCENT, emblemKey } from './menu/emblems';

export function heroName(slot: Pick<PlayerSlot, 'characterId'>): string {
  return getCharacter(slot.characterId).name.toUpperCase();
}

/**
 * The game's preview with its top-left corner at (x, y). Large = 480x270, small = 240x135. A shipped
 * preview is 480x270; the code-drawn emblem is 240x135 (doubled for large), so scales stay clean.
 */
export function previewImage(scene: Phaser.Scene, def: MinigameDef, x: number, y: number, large: boolean): Phaser.GameObjects.Image {
  const shipped = hasTexture(scene, def.previewKey);
  const scale = shipped ? (large ? 1 : 0.5) : large ? 2 : 1;
  return scene.add.image(x, y, shipped ? def.previewKey : emblemKey(scene, def.id)).setOrigin(0).setScale(scale);
}

/** Rule bullets (accent square + wrapped text) into a container; returns the y after the last one. */
export function addRules(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  def: MinigameDef,
  x: number,
  y: number,
  width: number,
): number {
  const accent = GAME_ACCENT[def.id] ?? PAL.focus;
  for (const rule of def.rules.slice(0, 3)) {
    const dot = scene.make.graphics({}, false);
    dot.fillStyle(PAL.ink, 1).fillRect(x, y + 5, 6, 6);
    dot.fillStyle(accent, 1).fillRect(x + 1, y + 6, 4, 4);
    const tx = ui.text(scene, x + 14, y, rule, 'body', { maxWidth: width - 14 });
    parent.add([dot, tx]);
    y += Math.max(16, Math.ceil(tx.height)) + 4;
  }
  return y;
}

export interface QuitDialog {
  /** True while the dialog is on screen (the scene should ignore its own input). */
  readonly open: boolean;
  destroy(): void;
}

/** Pause-style "Quit the tournament?" confirmation. B or "Keep playing" closes it. */
export function openQuitDialog(scene: Phaser.Scene, onQuit: () => void, onClose: () => void): QuitDialog {
  const dim = scene.add.rectangle(0, 0, 960, 540, PAL.ink, 0.72).setOrigin(0).setDepth(100);
  const box = ui.panel(scene, 240, 150, 480, 220, { cut: 10, border: PAL.focusDark }).setDepth(101);
  box.add(ui.text(scene, 240, 20, t('tournament.quit_title').toUpperCase(), 'title', { align: 'center', color: PAL.focus }));
  box.add(ui.text(scene, 240, 52, t('tournament.quit_body'), 'body', { align: 'center', color: PAL.textDim }));
  let open = true;
  const close = (): void => {
    if (!open) return;
    open = false;
    menu.destroy();
    box.destroy();
    dim.destroy();
    onClose();
  };
  const menu: MenuList = ui.menu(scene, 300, 250, [
    { id: 'keep', label: t('tournament.keep_playing') },
    { id: 'quit', label: t('tournament.quit') },
  ], {
    width: 360,
    itemHeight: 38,
    gap: 6,
    font: 'title',
    onSelect: (item) => {
      if (item.id === 'quit') {
        open = false;
        audio.sfx('ui_back');
        onQuit();
      } else close();
    },
    onBack: close,
  }).setDepth(102);
  return {
    get open() {
      return open;
    },
    destroy: close,
  };
}
