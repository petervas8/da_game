/**
 * Loading screen in the game's panel style. Loads every hero atlas (and variants, portraits,
 * icons), then every game's own assets via GameModule.preload, registers hero animations, and
 * goes to the first screen: Title, or the DevLauncher with `?dev=1` (or while Title is missing).
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { loadCharacterAssets, registerCharacterAnims } from '@/core/characters';
import { flags } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { PAL } from '@/core/ui/palette';
import { drawPanel, fillCutRect } from '@/core/ui/panel';
import { goToScene } from '@/core/ui/overlay';
import { text } from '@/core/ui/text';
import { GAMES } from '@/games/registry';
import { SceneKeys } from './sceneKeys';

const BAR_W = 400;
const BAR_H = 20;

export class PreloadScene extends Phaser.Scene {
  private bar!: Phaser.GameObjects.Graphics;
  private pct!: Phaser.GameObjects.BitmapText;
  private missing = 0;

  constructor() {
    super({ key: SceneKeys.Preload });
  }

  preload(): void {
    this.missing = 0;
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    const frame = this.add.graphics();
    drawPanel(frame, cx - 240, cy - 70, 480, 140, { cut: 8 });
    text(this, cx, cy - 56, 'ACTION ARCADE', 'display', { align: 'center', outline: true, color: PAL.focus });
    text(this, cx - BAR_W / 2, cy + 34, t('common.loading'), 'body', { color: PAL.textDim });
    this.pct = text(this, cx + BAR_W / 2, cy + 34, '0%', 'body', { align: 'right', color: PAL.textDim });
    // bar trough
    fillCutRect(frame, cx - BAR_W / 2 - 2, cy + 6, BAR_W + 4, BAR_H + 4, 3, PAL.ink);
    this.bar = this.add.graphics();

    this.load.on(Phaser.Loader.Events.PROGRESS, this.onProgress, this);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {
      this.missing++;
    });

    loadCharacterAssets(this.load);
    for (const g of GAMES) g.preload(this);
  }

  private onProgress(v: number): void {
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    // fill in 4 px blocks so the bar moves in visible pixel steps
    const w = Math.floor((BAR_W * v) / 4) * 4;
    this.bar.clear();
    if (w > 0) {
      fillCutRect(this.bar, cx - BAR_W / 2, cy + 8, w, BAR_H, 2, PAL.focusDark);
      this.bar.fillStyle(PAL.focus, 1).fillRect(cx - BAR_W / 2 + 2, cy + 8, Math.max(0, w - 4), 2);
    }
    this.pct.setText(`${Math.round(v * 100)}%`);
  }

  create(): void {
    if (this.missing > 0) {
      console.info(`[preload] ${this.missing} asset files are not shipped yet; stand-ins are used.`);
    }
    registerCharacterAnims(this);
    const title = this.game.scene.getScene(SceneKeys.Title);
    goToScene(this.game, flags.dev || !title ? SceneKeys.DevLauncher : SceneKeys.Title);
  }
}
