import type * as Phaser from 'phaser';
import { assetUrl, hasAsset, loadAtlasIfPresent, loadImageIfPresent, loadSheetIfPresent } from '@/core/assets';
import { ensureTexture } from '@/core/ui/pixelTex';
import { ARENA_IDS, ARENAS } from './data/arenas';
import { GUEST_TYPES } from './data/guests';
import { floor, obstacleFrames } from './scene/arenaArt';
import { fxFrames, hudFrames, powerupFrames } from './scene/fxArt';
import { guestFrames, sashFrames, vipFrame } from './scene/guestArt';
import { buildAtlas, buildImage, type FrameDef } from './scene/pix';
import type { ArenaId } from './sim';

const dir = 'games/chaos-crew/';
export const props: Record<ArenaId, string> = {
  wedding_hall: 'obs_wedding', rooftop_party: 'obs_rooftop', street_parade: 'obs_street',
};

// FrameDef is also the size manifest for mixed-size atlases. Keep local accents
// separate so that installing a painted atlas never removes a code-only frame.
const accents: FrameDef[] = [];
function split(frames: FrameDef[], local: RegExp): FrameDef[] {
  return frames.filter(f => {
    if (!local.test(f.name)) return true;
    accents.push(f);
    return false;
  });
}
const atlases: Record<string, FrameDef[]> = {
  guests: guestFrames(GUEST_TYPES),
  guest_sash: sashFrames(GUEST_TYPES),
  fx_chaos: split(fxFrames(), /^(line_|guest_|tail_|catch_|fx_flame|fx_note)/),
  hud_chaos: split(hudFrames(GUEST_TYPES), /^(head_|tick|heart_warn)/),
  powerups: powerupFrames(),
  obs_wedding: obstacleFrames.wedding_hall,
  obs_rooftop: obstacleFrames.rooftop_party,
  obs_street: obstacleFrames.street_parade,
  chaos_accents: accents,
};
const images: FrameDef[] = [
  ...GUEST_TYPES.map(vipFrame),
  ...ARENA_IDS.map(id => ({ name: ARENAS[id].floorKey, w: 960, h: 540, paint: p => floor(p, id) } satisfies FrameDef)),
];

export function preload(scene: Phaser.Scene): void {
  for (const key of Object.keys(atlases)) loadAtlasIfPresent(scene, key, dir + key + '.png');
  for (const f of images) loadImageIfPresent(scene, f.name, dir + f.name + '.png');
  const anchors = dir + 'guest_sash_anchors.json';
  if (hasAsset(anchors)) scene.load.json('guest_sash_anchors', assetUrl(anchors));
  loadImageIfPresent(scene, 'freeze_border', dir + 'freeze_border.png');
  // The shared Game Select emblem is available before the first match.
  loadImageIfPresent(scene, 'preview_chaos_crew', dir + 'preview_chaos_crew.png');
  loadSheetIfPresent(scene, 'vip_sparkle', dir + 'vip_sparkle.png', 64, 64);
}

export function ensureArt(scene: Phaser.Scene): void {
  for (const [key, frames] of Object.entries(atlases)) buildAtlas(scene, key, frames);
  for (const f of images) buildImage(scene, f.name, f.w, f.h, f.paint);
  ensureTexture(scene, 'freeze_border', 960, 540, p => {
    p.rect(0, 48, 960, 3, 0x8ff8e2);
    p.rect(0, 537, 960, 3, 0x8ff8e2);
    for (const x of [0, 957]) p.rect(x, 48, 3, 492, 0x8ff8e2);
  });
  ensureTexture(scene, 'vip_sparkle', 256, 64, p => {
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + [9, 49, 56, 12][i], y = [16, 8, 41, 54][i];
      p.rect(x - 4, y, 9, 1, 0xffffff);
      p.rect(x, y - 4, 1, 9, 0xffffff);
    }
  });
  const sparkle = scene.textures.get('vip_sparkle');
  if (!sparkle.has('0')) for (let i = 0; i < 4; i++) sparkle.add(i, 0, i * 64, 0, 64, 64);
}
