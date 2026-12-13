/**
 * HUD card for one seat: hero icon, player tag, hero name and a value (score, lives, time...).
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { getCharacter } from '@/data/characters';
import { t } from '@/core/i18n';
import { PAL } from './palette';
import { drawPanel } from './panel';
import { PlayerTag } from './PlayerTag';
import { fontKey } from './fonts';
import { text } from './text';
import { cutRectMask, ensureTexture } from './pixelTex';

export interface PlayerBadgeOptions {
  /** Card width. Default 200 (four fit across the 960 px screen). */
  width?: number;
  /** 36 px tall card with a 32 px icon crop instead of 56 / 48. */
  compact?: boolean;
  value?: string;
  depth?: number;
}

/** Hero icon, or a tidy placeholder (accent square) while the art is missing. */
export function heroIconKey(scene: Phaser.Scene, characterId: string): string {
  const def = getCharacter(characterId);
  if (scene.textures.exists(def.iconKey)) return def.iconKey;
  return ensureTexture(scene, `aa_icon_ph_${def.id}`, 48, 48, (p) => {
    p.mask(cutRectMask(48, 48, 6), def.accent, PAL.ink);
  });
}

export class PlayerBadge extends Phaser.GameObjects.Container {
  slot: PlayerSlot;
  readonly cardWidth: number;
  readonly cardHeight: number;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly initial: Phaser.GameObjects.BitmapText;
  private readonly tag: PlayerTag;
  private readonly nameText: Phaser.GameObjects.BitmapText;
  private readonly valueText: Phaser.GameObjects.BitmapText;
  private readonly chipGfx: Phaser.GameObjects.Graphics;
  private readonly cpuText: Phaser.GameObjects.BitmapText;
  private readonly compact: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, slot: PlayerSlot, opts: PlayerBadgeOptions = {}) {
    super(scene, Math.round(x), Math.round(y));
    this.slot = { ...slot };
    this.compact = opts.compact ?? false;
    this.cardWidth = opts.width ?? 200;
    this.cardHeight = this.compact ? 36 : 56;
    const iconSize = this.compact ? 32 : 48;
    const pad = Math.floor((this.cardHeight - iconSize) / 2);

    this.gfx = scene.make.graphics({}, false);
    this.icon = scene.make.image({ x: pad + 2, y: pad, key: heroIconKey(scene, slot.characterId) }, false).setOrigin(0, 0);
    this.initial = text(scene, pad + 2 + iconSize / 2, pad + iconSize / 2, '', 'title', { align: 'center', valign: 'middle', outline: true });
    const tx = pad + 2 + iconSize + 6;
    this.tag = new PlayerTag(scene, slot.index, { pointer: false });
    this.tag.setPosition(tx, this.compact ? 3 : 5);
    this.nameText = text(scene, tx + this.tag.tagWidth + 3, this.compact ? 4 : 6, '', 'body', { color: PAL.textDim });
    this.valueText = text(scene, this.cardWidth - 8, this.compact ? 18 : 26, opts.value ?? '', 'title', { align: 'right' });
    // CPU chip sits on the icon's bottom-left corner, so it costs the name no width.
    this.chipGfx = scene.make.graphics({}, false);
    this.cpuText = text(scene, 0, 0, t('common.cpu'), 'small', { color: PAL.ink, shadow: false });
    this.add([this.gfx, this.icon, this.initial, this.chipGfx, this.cpuText, this.tag, this.nameText, this.valueText]);
    if (this.compact) this.icon.setCrop(8, 4, 32, 32).setPosition(pad + 2 - 8, pad - 4);
    this.setDepth(opts.depth ?? 80);
    this.redraw();
    scene.add.existing(this);
  }

  setValue(value: string | number): this {
    this.valueText.setText(String(value));
    return this;
  }

  setSlot(slot: PlayerSlot): this {
    this.slot = { ...slot };
    return this.redraw();
  }

  /** Greyed out (eliminated, sitting out a heat). */
  setDim(dim: boolean): this {
    this.setAlpha(dim ? 0.5 : 1);
    return this;
  }

  private redraw(): this {
    const def = getCharacter(this.slot.characterId);
    const color = PLAYER_COLORS[this.slot.index] ?? PAL.white;
    const g = this.gfx;
    g.clear();
    drawPanel(g, 0, 0, this.cardWidth, this.cardHeight, { cut: 4 });
    // player-colour band on the left edge (with the tag, colour is never the only signal)
    g.fillStyle(color, 1);
    g.fillRect(3, 4, 2, this.cardHeight - 8);
    const iconSize = this.compact ? 32 : 48;
    const pad = Math.floor((this.cardHeight - iconSize) / 2);
    g.fillStyle(PAL.ink, 1);
    g.fillRect(pad + 1, pad - 1, iconSize + 2, iconSize + 2);
    const key = heroIconKey(this.scene, this.slot.characterId);
    this.icon.setTexture(key);
    if (this.compact) this.icon.setCrop(8, 4, 32, 32);
    const placeholder = key.startsWith('aa_icon_ph_');
    this.initial.setText(placeholder ? def.name.charAt(0) : '');
    const name = def.name;
    // Long names: body font first, then the small font (centred on the tag), then an ellipsis.
    const maxW = this.cardWidth - this.nameText.x - 3;
    const bodyY = this.compact ? 4 : 6;
    this.nameText.setFont(fontKey('body')).setText(name).setY(bodyY);
    if (this.nameText.width > maxW) this.nameText.setFont(fontKey('small')).setText(name).setY(bodyY + 3);
    // still too wide: drop trailing words ("Runaway Bride" -> "Runaway"), a whole word reads better than "Runaway Br..."
    const words = name.split(' ');
    while (this.nameText.width > maxW && words.length > 1) {
      words.pop();
      this.nameText.setText(words.join(' '));
    }
    if (this.nameText.width > maxW) {
      let s = words.join(' ');
      while (this.nameText.width > maxW && s.length > 3) {
        s = s.slice(0, -1);
        this.nameText.setText(`${s.trimEnd()}...`);
      }
    }
    const cg = this.chipGfx;
    cg.clear();
    this.cpuText.setVisible(this.slot.isBot);
    if (this.slot.isBot) {
      const w = this.cpuText.width + 3;
      const cx = pad + 1;
      const cy = pad + iconSize - 10;
      cg.fillStyle(PAL.ink, 1);
      cg.fillRect(cx, cy, w + 2, 11);
      cg.fillStyle(PAL.capLight, 1);
      cg.fillRect(cx + 1, cy + 1, w, 9);
      this.cpuText.setPosition(cx + 2, cy + 1);
    }
    return this;
  }
}

export function playerBadge(scene: Phaser.Scene, x: number, y: number, slot: PlayerSlot, opts?: PlayerBadgeOptions): PlayerBadge {
  return new PlayerBadge(scene, x, y, slot, opts);
}
