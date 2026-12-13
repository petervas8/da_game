/**
 * Paint every Trigger Frenzy texture that no shipped file provided (ARCHITECTURE 4.10 step 3).
 * Sheets are painted once per game (texture manager), not once per scene.
 */
import type * as Phaser from 'phaser';
import type { ThemeId } from '../data/themes';
import { banditFrames, friendlySheetFrames, propSheetFrames } from './art/actors';
import { buildSheet } from './art/pix';
import { hudFrames, playerFrames } from './art/player';
import { ensureStage } from './art/stage';
import { targetFrames } from './art/targets';

export const SHEET = {
  targets: 'tf_targets',
  bandit: 'tf_bandit',
  friendlies: 'tf_friendlies',
  props: 'tf_props',
  player: 'tf_player',
  hud: 'tf_hud',
} as const;

export function ensureTriggerTextures(scene: Phaser.Scene): void {
  buildSheet(scene, SHEET.targets, targetFrames());
  buildSheet(scene, SHEET.bandit, banditFrames());
  buildSheet(scene, SHEET.friendlies, friendlySheetFrames());
  buildSheet(scene, SHEET.props, propSheetFrames());
  buildSheet(scene, SHEET.player, playerFrames());
  buildSheet(scene, SHEET.hud, hudFrames());
}

export function ensureThemeTextures(scene: Phaser.Scene, theme: ThemeId): void {
  ensureStage(scene, theme);
}
