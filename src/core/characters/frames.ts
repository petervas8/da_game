/**
 * Frame fallback for the optional combat sheet (Action Arena v2).
 *
 * A hero atlas always has the 18 CHARACTER_FRAMES. The six COMBAT_FRAMES only exist once the art
 * for that hero is drawn. Ask for a frame through `resolveCharacterFrame` (or `characterFrame` with a
 * scene) and you get the real one when it exists, else the closest base frame, so nothing breaks
 * while the art is in progress. Mini atlases and generated stand-ins never have combat frames.
 */
import type * as Phaser from 'phaser';
import { COMBAT_FRAMES, type CharacterFrame, type CombatFrame, type HeroFrame } from '@/core/contracts';

/**
 * Closest base pose per combat pose. Data, not logic: change a row to change the stand-in.
 * Strikes borrow the punch poses; the crouch borrows the low guard; the uppercut borrows the
 * special release (a big committed swing); the throw borrows the arm-out action pose.
 */
export const COMBAT_FRAME_FALLBACK: Readonly<Record<CombatFrame, CharacterFrame>> = {
  crouch_0: 'guard_0',
  low_0: 'attack_0',
  kick_0: 'attack_0',
  kick_1: 'attack_1',
  uppercut_0: 'special_1',
  throw_0: 'action_0',
};

export function isCombatFrame(frame: string): frame is CombatFrame {
  return (COMBAT_FRAMES as readonly string[]).includes(frame);
}

/** The frame to draw: `frame` itself when `has(frame)`, else its base fallback (base frames never change). */
export function resolveCharacterFrame(frame: HeroFrame, has: (name: string) => boolean): HeroFrame {
  if (!isCombatFrame(frame) || has(frame)) return frame;
  return COMBAT_FRAME_FALLBACK[frame];
}

/** Same, asking a loaded hero texture (`mcpain`, `mcpain_v2`...). */
export function characterFrame(scene: Phaser.Scene, textureKey: string, frame: HeroFrame): HeroFrame {
  if (!scene.textures.exists(textureKey)) return resolveCharacterFrame(frame, () => false);
  const texture = scene.textures.get(textureKey);
  return resolveCharacterFrame(frame, (name) => texture.has(name));
}

/** True when the hero's atlas carries the full combat sheet. */
export function hasCombatFrames(scene: Phaser.Scene, textureKey: string): boolean {
  if (!scene.textures.exists(textureKey)) return false;
  const texture = scene.textures.get(textureKey);
  return COMBAT_FRAMES.every((f) => texture.has(f));
}
