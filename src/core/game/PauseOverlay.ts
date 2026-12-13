/**
 * Pause menu (Resume / Restart / Quit to Menu, "Paused by P2") and the controller-disconnect panel.
 * Lives inside the match scene at depth 90+ so the scene keeps drawing underneath.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W, PLAYER_LABELS } from '@/core/contracts';
import { t } from '@/core/i18n';
import { ButtonHints } from '@/core/ui/ButtonHints';
import { MenuList } from '@/core/ui/MenuList';
import { PAL } from '@/core/ui/palette';
import { Panel } from '@/core/ui/panel';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { text } from '@/core/ui/text';

export type PauseChoice = 'resume' | 'restart' | 'quit';

export class PauseOverlay {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  readonly menu: MenuList;

  constructor(scene: Phaser.Scene, playerIndex: number, deviceId: string, onChoice: (c: PauseChoice) => void) {
    const W = 300;
    const H = 214;
    const x = Math.round((GAME_W - W) / 2);
    const y = Math.round((GAME_H - H) / 2) - 20;
    this.objects.push(scene.add.rectangle(0, 0, GAME_W, GAME_H, PAL.ink, 0.6).setOrigin(0, 0).setDepth(93));
    const p = new Panel(scene, x, y, W, H, { cut: 8 }).setDepth(94);
    this.objects.push(p);
    p.add(text(scene, W / 2, 10, t('pause.title'), 'display', { align: 'center', outline: true, color: PAL.focus }));
    const tag = new PlayerTag(scene, playerIndex, { pointer: false, depth: 95 });
    const by = text(scene, 0, 62, t('pause.paused_by', { player: PLAYER_LABELS[playerIndex] }), 'body', { color: PAL.textDim });
    const rowW = tag.tagWidth + 6 + Math.ceil(by.width);
    tag.setPosition(Math.round((W - rowW) / 2), 61);
    by.x = tag.x + tag.tagWidth + 6;
    p.add([tag, by]);
    this.menu = new MenuList(scene, x + 30, y + 92, [
      { id: 'resume', label: t('pause.resume') },
      { id: 'restart', label: t('pause.restart') },
      { id: 'quit', label: t('pause.quit') },
    ], {
      width: W - 60,
      device: deviceId,
      onSelect: (item) => onChoice(item.id as PauseChoice),
      onBack: () => onChoice('resume'),
      onButton: (b) => {
        if (b === 'start') onChoice('resume');
      },
    });
    this.menu.setDepth(95);
    this.objects.push(this.menu);
    const hints = new ButtonHints(scene, [
      { button: 'a', label: t('hint.select') },
      { button: 'b', label: t('pause.resume') },
    ], { device: deviceId, depth: 95 });
    this.objects.push(hints);
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}

export class DisconnectPanel {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene, playerIndex: number) {
    const W = 460;
    const H = 120;
    const x = Math.round((GAME_W - W) / 2);
    const y = Math.round((GAME_H - H) / 2);
    this.objects.push(scene.add.rectangle(0, 0, GAME_W, GAME_H, PAL.ink, 0.65).setOrigin(0, 0).setDepth(96));
    const p = new Panel(scene, x, y, W, H, { cut: 8, border: PAL.danger }).setDepth(97);
    this.objects.push(p);
    const tag = new PlayerTag(scene, playerIndex, { pointer: false, highContrast: true, depth: 98 });
    tag.setPosition(20, 20);
    p.add(tag);
    p.add(text(scene, 20 + tag.tagWidth + 10, 18, t('input.player_disconnected', { player: PLAYER_LABELS[playerIndex] }), 'title', {
      color: PAL.white,
    }));
    p.add(text(scene, W / 2, 62, t('ui.disconnected_body'), 'body', { align: 'center', color: PAL.textDim, maxWidth: W - 40 }));
    const hints = new ButtonHints(scene, [{ button: 'start', label: t('common.continue') }], {
      bar: false,
      y: y + H - 28,
      depth: 98,
    });
    this.objects.push(hints);
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}
