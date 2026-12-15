/**
 * Hero textures and animations. Every hero atlas (and palette variant) gets the shared animation
 * table from CHARACTER_ANIMS, keyed `<textureKey>:<anim>` (e.g. `mcpain_v1:run`).
 *
 * Missing art (heroes the art team has not shipped yet) gets a generated stand-in atlas with the
 * same 18 frame names, so every screen and game works with every roster id from day one.
 * The mini atlases (`<id>_mini`, 64 px cell) follow the same rules; see CHARACTER_SCALES.
 */
import type * as Phaser from 'phaser';
import {
  CHAR_CELL, CHAR_FEET_X, CHAR_FEET_Y, CHAR_MINI_CELL, CHAR_MINI_FEET_X, CHAR_MINI_FEET_Y,
  CHARACTER_ANIMS, CHARACTER_FRAMES, type CharacterFrame,
} from '@/core/contracts';
import { hasAsset } from '@/core/assets';
import { loadHdPortraits } from './hdPortrait';
import { CHARACTERS, CHARACTER_VARIANTS, atlasKeyFor, getCharacter } from '@/data/characters';
import { PAL } from '@/core/ui/palette';
import { ensureTexture } from '@/core/ui/pixelTex';

export type CharacterAnim = keyof typeof CHARACTER_ANIMS;

export function animKey(textureKey: string, anim: string): string {
  return `${textureKey}:${anim}`;
}

/** `full` is the 96 px hero; `mini` is the 64 px hero made offline for Maze Mayhem and Chaos Crew. */
export type CharacterScale = 'full' | 'mini';

export interface ScaleSpec {
  cell: number;
  feetX: number;
  feetY: number;
  /** File and key infix: `mcpain` vs `mcpain_mini`, `mcpain_v1` vs `mcpain_mini_v1`. */
  infix: string;
}

export const CHARACTER_SCALES: Record<CharacterScale, ScaleSpec> = {
  full: { cell: CHAR_CELL, feetX: CHAR_FEET_X, feetY: CHAR_FEET_Y, infix: '' },
  mini: { cell: CHAR_MINI_CELL, feetX: CHAR_MINI_FEET_X, feetY: CHAR_MINI_FEET_Y, infix: '_mini' },
};

/** Atlas key of a hero at a scale. `miniAtlasKeyFor('mcpain', 1)` is `mcpain_mini_v1`. */
export function atlasKeyAt(scale: CharacterScale, id: string, variant = 0): string {
  const base = `${atlasKeyFor(id, 0)}${CHARACTER_SCALES[scale].infix}`;
  return variant > 0 ? `${base}_v${variant}` : base;
}

/** Texture key of the mini hero sprite sheet (Maze Mayhem, Chaos Crew). */
export function miniAtlasKeyFor(id: string, variant = 0): string {
  return atlasKeyAt('mini', id, variant);
}

/** Queue all hero atlases, variants, portraits and icons (PreloadScene). Missing files are tolerated. */
export function loadCharacterAssets(load: Phaser.Loader.LoaderPlugin, base = 'assets/'): void {
  for (const c of CHARACTERS) {
    // Art arrives in batches: request only files that are shipped (no 404 noise); the rest gets stand-ins.
    const json = `${base}characters/${c.id}.json`;
    if (hasAsset(`characters/${c.id}.png`) && hasAsset(`characters/${c.id}.json`)) {
      load.atlas(c.atlasKey, `${base}characters/${c.id}.png`, json);
      for (let v = 1; v < CHARACTER_VARIANTS; v++) {
        if (hasAsset(`characters/${c.id}_v${v}.png`)) load.atlas(atlasKeyFor(c.id, v), `${base}characters/${c.id}_v${v}.png`, json);
      }
    }
    if (hasAsset(`portraits/${c.id}.png`)) load.image(c.portraitKey, `${base}portraits/${c.id}.png`);
    if (hasAsset(`icons/${c.id}.png`)) load.image(c.iconKey, `${base}icons/${c.id}.png`);
  }
  loadHdPortraits(load, base);
}

/**
 * Queue every mini hero atlas and its palette variants (a game's preload). Missing files are tolerated:
 * a hero without a shipped mini atlas gets a stand-in from registerMiniCharacterAnims.
 */
export function loadMiniCharacterAssets(load: Phaser.Loader.LoaderPlugin, base = 'assets/'): void {
  for (const c of CHARACTERS) {
    if (!hasAsset(`characters/${c.id}_mini.png`) || !hasAsset(`characters/${c.id}_mini.json`)) continue;
    const json = `${base}characters/${c.id}_mini.json`;
    load.atlas(miniAtlasKeyFor(c.id), `${base}characters/${c.id}_mini.png`, json);
    for (let v = 1; v < CHARACTER_VARIANTS; v++) {
      if (hasAsset(`characters/${c.id}_mini_v${v}.png`)) load.atlas(miniAtlasKeyFor(c.id, v), `${base}characters/${c.id}_mini_v${v}.png`, json);
    }
  }
}

/** A texture is usable as a hero atlas only if it has the frames we need. */
function isHeroAtlas(scene: Phaser.Scene, key: string): boolean {
  if (!scene.textures.exists(key)) return false;
  return scene.textures.get(key).has('idle_0');
}

// ---------------------------------------------------------------------------
// Stand-in art
// ---------------------------------------------------------------------------

const VARIANT_SHIFT = [0, 0x4d9be6, 0x1ebc73, 0xa884f3];

/** Pose offsets per frame for the stand-in: [bodyDy, leftLegDx, rightLegDx, armDy, lean]. */
const POSE: Record<CharacterFrame, [number, number, number, number, number]> = {
  idle_0: [0, 0, 0, 0, 0], idle_1: [1, 0, 0, 1, 0],
  run_0: [0, -4, 4, 0, 2], run_1: [-1, 0, 0, -1, 2], run_2: [0, 4, -4, 0, 2], run_3: [-1, 0, 0, -1, 2],
  jump_0: [-6, -2, 2, -6, 0], fall_0: [-4, -3, 3, -2, 0],
  attack_0: [0, -2, 2, -3, -2], attack_1: [0, -2, 3, 0, 4],
  special_0: [1, -3, 3, -5, -2], special_1: [0, -3, 3, -1, 4],
  hurt_0: [2, -1, 1, 3, -4], guard_0: [3, -3, 3, 1, 0], ko_0: [14, -6, 6, 6, 0],
  victory_0: [0, -2, 2, -8, 0], victory_1: [-2, -2, 2, -10, 0],
  action_0: [0, -2, 2, -2, 3],
};

function ensureStandIn(scene: Phaser.Scene, id: string, variant: number, scale: CharacterScale): string {
  const key = atlasKeyAt(scale, id, variant);
  if (isHeroAtlas(scene, key)) return key;
  if (scene.textures.exists(key)) scene.textures.remove(key); // a broken load (e.g. HTML 404 page)
  const def = getCharacter(id);
  const costume = variant === 0 ? def.accent : VARIANT_SHIFT[variant];
  const skin = 0xfdcbb0;
  const n = CHARACTER_FRAMES.length;
  const { cell, feetX, feetY } = CHARACTER_SCALES[scale];
  // The stand-in is drawn in the 96 px layout. For the mini cell every edge is moved about the feet
  // anchor and rounded to a whole pixel, so the stand-in keeps the same pixel density as real mini art.
  const k = cell / CHAR_CELL;
  ensureTexture(scene, key, cell * n, cell, (px) => {
    let at = 0;
    const p = {
      rect(x: number, y: number, w: number, h: number, c: number, a?: number): void {
        const edge = (v: number, origin: number, anchor: number): number => anchor + Math.round((v - origin) * k);
        const x0 = edge(x, at * CHAR_CELL + CHAR_FEET_X, at * cell + feetX);
        const y0 = edge(y, CHAR_FEET_Y, feetY);
        const x1 = edge(x + w, at * CHAR_CELL + CHAR_FEET_X, at * cell + feetX);
        const y1 = edge(y + h, CHAR_FEET_Y, feetY);
        px.rect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0), c, a);
      },
    };
    CHARACTER_FRAMES.forEach((f, i) => {
      at = i;
      const [dy, ll, rl, ady, lean] = POSE[f];
      const ox = i * CHAR_CELL;
      const fx = ox + CHAR_FEET_X;
      const fy = CHAR_FEET_Y;
      if (f === 'ko_0') {
        // lying flat
        p.rect(fx - 26, fy - 12, 52, 12, PAL.ink);
        p.rect(fx - 25, fy - 11, 30, 10, costume);
        p.rect(fx + 6, fy - 11, 18, 10, skin);
        return;
      }
      // legs
      p.rect(fx - 9 + ll, fy - 16, 8, 16, PAL.ink);
      p.rect(fx - 8 + ll, fy - 15, 6, 14, 0x3e3546);
      p.rect(fx + 1 + rl, fy - 16, 8, 16, PAL.ink);
      p.rect(fx + 2 + rl, fy - 15, 6, 14, 0x3e3546);
      // torso
      const tx = fx - 13 + lean;
      const ty = fy - 38 + dy;
      p.rect(tx, ty, 26, 24, PAL.ink);
      p.rect(tx + 1, ty + 1, 24, 22, costume);
      p.rect(tx + 1, ty + 1, 24, 2, 0xffffff, 1);
      p.rect(tx + 1, ty + 1, 24, 1, costume);
      // fists
      p.rect(tx - 6, ty + 8 + ady, 7, 7, PAL.ink);
      p.rect(tx - 5, ty + 9 + ady, 5, 5, skin);
      p.rect(tx + 25, ty + 8 + ady, 7, 7, PAL.ink);
      p.rect(tx + 26, ty + 9 + ady, 5, 5, skin);
      // head with eyes (facing right)
      const hx = fx - 11 + lean;
      const hy = ty - 21;
      p.rect(hx, hy, 22, 22, PAL.ink);
      p.rect(hx + 1, hy + 1, 20, 20, skin);
      p.rect(hx + 1, hy + 1, 20, 5, costume);
      const shut = f === 'hurt_0';
      p.rect(hx + 12, hy + 9, 2, shut ? 1 : 3, PAL.ink);
      p.rect(hx + 17, hy + 9, 2, shut ? 1 : 3, PAL.ink);
      p.rect(hx + 13, hy + 16, 5, 1, PAL.ink);
    });
  });
  const tex = scene.textures.get(key);
  CHARACTER_FRAMES.forEach((f, i) => tex.add(f, 0, i * cell, 0, cell, cell));
  return key;
}

/**
 * Register every hero animation once per game (the anim manager is global). Call from Preload's
 * create(); later calls are cheap no-ops. Also builds stand-ins for missing atlases.
 */
export function registerCharacterAnims(scene: Phaser.Scene, scale: CharacterScale = 'full'): void {
  for (const c of CHARACTERS) {
    for (let v = 0; v < CHARACTER_VARIANTS; v++) {
      const key = atlasKeyAt(scale, c.id, v);
      const tex = isHeroAtlas(scene, key) ? key : ensureStandIn(scene, c.id, v, scale);
      for (const [name, a] of Object.entries(CHARACTER_ANIMS)) {
        const key = animKey(tex, name);
        if (scene.anims.exists(key)) continue;
        scene.anims.create({
          key,
          frames: a.frames.map((frame) => ({ key: tex, frame })),
          frameRate: a.fps,
          repeat: a.loop ? -1 : 0,
        });
      }
    }
  }
}

/** Same as registerCharacterAnims for the mini atlases (`<id>_mini`). */
export function registerMiniCharacterAnims(scene: Phaser.Scene): void {
  registerCharacterAnims(scene, 'mini');
}

/** True when the hero has real (shipped) art rather than the generated stand-in. */
export function hasRealArt(scene: Phaser.Scene, id: string, scale: CharacterScale = 'full'): boolean {
  const key = atlasKeyAt(scale, id, 0);
  if (!scene.textures.exists(key)) return false;
  const src = scene.textures.get(key).getSourceImage() as unknown as { tagName?: string };
  return src?.tagName !== 'CANVAS';
}
