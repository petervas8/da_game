/**
 * Pre-match card: title, tagline, heat label, rules, control hints and the seated players.
 */
import * as Phaser from 'phaser';
import { GAME_W, type MatchConfig, type MinigameDef } from '@/core/contracts';
import { t } from '@/core/i18n';
import { ButtonHints } from '@/core/ui/ButtonHints';
import { FONT_LINE } from '@/core/ui/fonts';
import { PAL } from '@/core/ui/palette';
import { Panel } from '@/core/ui/panel';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';

const MIN_W = 560;
const BADGE_W = 200;
const BADGE_GAP = 8;
const BADGE_ROW = 36 + 12;
const PROMPT_ROW = FONT_LINE.title + 14;

export class IntroCard {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly prompt: Phaser.GameObjects.BitmapText;

  constructor(private readonly scene: Phaser.Scene, def: MinigameDef, config: MatchConfig) {
    const rules = def.rules.slice(0, 5);
    const ruleLines = rules.length;
    const n = config.players.length;
    const total = n * BADGE_W + (n - 1) * BADGE_GAP;
    // Badges and prompt live inside the card so they never sit on top of the heroes' name tags.
    const W = Math.max(MIN_W, total + 32);
    const h = 120 + ruleLines * (FONT_LINE.body + 4) + (config.heatLabel ? 26 : 0) + 34 + BADGE_ROW + PROMPT_ROW;
    const x = Math.round((GAME_W - W) / 2);
    const y = 78; // below the HUD badge row
    const dim = scene.add.rectangle(0, 0, GAME_W, 540, PAL.ink, 0.55).setOrigin(0, 0).setDepth(88);
    const p = new Panel(scene, x, y, W, h, { cut: 8 }).setDepth(89);
    this.objects.push(dim, p);

    let cy = 12;
    p.add(text(scene, W / 2, cy, def.title, 'display', { align: 'center', outline: true, color: PAL.focus }));
    cy += 46;
    p.add(text(scene, W / 2, cy, def.tagline, 'title', { align: 'center', color: PAL.textDim }));
    cy += 30;
    if (config.heatLabel) {
      p.add(text(scene, W / 2, cy, config.heatLabel, 'title', { align: 'center', color: PAL.orange }));
      cy += 26;
    }
    p.add(text(scene, 24, cy, t('ui.rules'), 'body', { color: PAL.textMuted }));
    cy += FONT_LINE.body + 4;
    for (const r of rules) {
      p.add(text(scene, 24, cy, `-  ${r}`, 'body', { maxWidth: W - 48 }));
      cy += FONT_LINE.body + 4;
    }
    // control hints row inside the panel
    const hintsY = y + h - 30 - BADGE_ROW - PROMPT_ROW;
    const hints = new ButtonHints(scene, def.controls, { bar: false, y: hintsY, depth: 90 });
    this.objects.push(hints);

    const badgeY = hintsY + 30;
    const bx = Math.round((GAME_W - total) / 2);
    config.players.forEach((slot, i) => {
      const b = new PlayerBadge(scene, bx + i * (BADGE_W + BADGE_GAP), badgeY, slot, { compact: true });
      b.setDepth(90);
      this.objects.push(b);
    });

    this.prompt = text(scene, GAME_W / 2, badgeY + BADGE_ROW + 2, t('ui.press_to_continue'), 'title', {
      align: 'center',
      outline: true,
    }).setDepth(90);
    this.objects.push(this.prompt);
  }

  /** Slow pulse of the prompt (well under 3 Hz). */
  update(timeMs: number, still: boolean): void {
    this.prompt.setAlpha(still ? 1 : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((timeMs / 1000) * Math.PI * 2 * 0.8)));
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}
