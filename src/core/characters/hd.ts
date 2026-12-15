/**
 * HD hero textures (Graphics: HD). The one place that decides which hero texture to draw.
 *
 * `tools/sprite_pipeline.py --hd` writes `characters/hd/<id>[_mini][_vN].png` with the same frame
 * names and layout as the pixel atlas, HD_SCALE times bigger, plus `<id>[_mini]_rim.png` (the pop rim,
 * baked offline). When an HD texture arrives we set its source resolution to HD_SCALE and give every
 * frame a logical source size (96 or 64 px). Phaser 4's WebGL renderer divides the quad by the
 * resolution, so the sprite is drawn at its logical size with no scale on the game object: game code
 * that calls `setScale(1)`, squashes, flips or reads the size keeps working unchanged.
 *
 * Only heroes in play are loaded (`requestHdHeroes`), never all of them at boot. Until an HD texture
 * is ready, or for a hero without one, or on the Canvas renderer (it ignores source resolution), the
 * pixel atlas is used.
 */
import * as Phaser from 'phaser';
import { CHARACTER_ANIMS } from '@/core/contracts';
import { setPrebakedRim } from '@/core/fx/pop';
import { settings } from '@/core/settings';
import { CHARACTER_VARIANTS } from '@/data/characters';
import { animKey, atlasKeyAt, type CharacterScale } from './anims';
import { HD_SCALE, HD_SUFFIX, chooseHeroTexture, hdKeyOf, hdShipped, hdStems } from './hdChoice';

export { HD_SCALE, chooseHeroTexture, hdKeyOf, hdShipped } from './hdChoice';
export type { HeroTextureChoice } from './hdChoice';

/** Game event fired with the texture key when an HD hero texture is ready to draw. */
export const HD_READY_EVENT = 'aa-hd-hero-ready';

function isWebGL(scene: Phaser.Scene): boolean {
  return scene.sys.game.renderer?.type === Phaser.WEBGL;
}

/** True when the game should try HD hero art at all. */
export function hdWanted(scene: Phaser.Scene): boolean {
  return settings.get('graphics') === 'hd' && isWebGL(scene);
}

const prepared = new Set<string>();

/** A hero texture is drawable once it and its rim are both prepared (else pop would bake a huge rim). */
function isReady(scene: Phaser.Scene, key: string): boolean {
  const rim = rimOf.get(key);
  return prepared.has(key) && !!rim && prepared.has(rim) && scene.textures.exists(key) && scene.textures.exists(rim);
}

/**
 * Texture key to draw a hero with, at a scale. Every hero view (CharacterSprite, menu figures) asks
 * here, so there is no per-game or per-hero branch anywhere else.
 */
export function heroTextureKey(scene: Phaser.Scene, scale: CharacterScale, id: string, variant = 0): string {
  return chooseHeroTexture(atlasKeyAt(scale, id, variant), {
    graphics: settings.get('graphics'),
    webgl: isWebGL(scene),
    ready: (k) => isReady(scene, k),
  });
}

/** Make a loaded HD texture draw at its logical size (see the file comment). */
function prepare(scene: Phaser.Scene, key: string): void {
  const tex = scene.textures.get(key);
  for (const src of tex.source) src.resolution = HD_SCALE;
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  for (const name of tex.getFrameNames(false)) {
    const f = tex.get(name);
    const w = f.cutWidth / HD_SCALE;
    const h = f.cutHeight / HD_SCALE;
    // Logical source size; the cut (UVs) stays the full HD cell.
    f.setTrim(w, h, 0, 0, w, h);
  }
}

function registerAnims(scene: Phaser.Scene, key: string): void {
  for (const [name, a] of Object.entries(CHARACTER_ANIMS)) {
    const k = animKey(key, name);
    if (scene.anims.exists(k)) continue;
    scene.anims.create({ key: k, frames: a.frames.map((frame) => ({ key, frame })), frameRate: a.fps, repeat: a.loop ? -1 : 0 });
  }
}

const pendingByKey = new Set<string>();
const rimPending = new Set<string>();

function onFileDone(scene: Phaser.Scene, key: string): void {
  if (prepared.has(key) || !scene.textures.exists(key)) return;
  if (!pendingByKey.has(key) && !rimPending.has(key)) return;
  prepare(scene, key);
  prepared.add(key);
  if (pendingByKey.has(key)) registerAnims(scene, key);
  pendingByKey.delete(key);
  rimPending.delete(key);
  // Announce every hero texture that just became drawable (this texture, or the ones sharing this rim).
  for (const [hero, rim] of rimOf) {
    if ((hero === key || rim === key) && isReady(scene, hero)) {
      setPrebakedRim(hero, rim);
      scene.sys.game.events.emit(HD_READY_EVENT, hero);
    }
  }
}

function hdRimKey(scale: CharacterScale, id: string): string {
  return `${atlasKeyAt(scale, id, 0)}_rim${HD_SUFFIX}`;
}

/** HD hero texture key -> its rim texture key. */
const rimOf = new Map<string, string>();

/**
 * Queue the HD atlases (and their rim) for these heroes, at these scales, on the scene's loader and
 * start it if the scene is past preload. Cheap to call again: shipped, loaded or queued keys are
 * skipped. Views listen for HD_READY_EVENT and swap their texture when it fires.
 */
export function requestHdHeroes(
  scene: Phaser.Scene,
  heroes: readonly { characterId: string; variant?: number }[],
  scales: readonly CharacterScale[] = ['full'],
  base = 'assets/',
): void {
  if (!hdWanted(scene)) return;
  const load = scene.load;
  let queued = 0;
  for (const h of heroes) {
    const variant = h.variant ?? 0;
    if (variant < 0 || variant >= CHARACTER_VARIANTS) continue;
    for (const scale of scales) {
      if (!hdShipped(scale, h.characterId, variant)) continue;
      const s = hdStems(scale, h.characterId, variant);
      const key = hdKeyOf(atlasKeyAt(scale, h.characterId, variant));
      const rimKey = hdRimKey(scale, h.characterId);
      rimOf.set(key, rimKey);
      if (!scene.textures.exists(rimKey) && !rimPending.has(rimKey)) {
        rimPending.add(rimKey);
        load.atlas(rimKey, base + s.rim, base + s.json);
        queued++;
      }
      if (!scene.textures.exists(key) && !pendingByKey.has(key)) {
        pendingByKey.add(key);
        load.atlas(key, base + s.png, base + s.json);
        queued++;
      }
    }
  }
  if (!queued) return;
  // One listener on the (game-wide) texture manager: prepare each HD texture as it is added.
  const textures = scene.textures as Phaser.Textures.TextureManager & { __aaHd?: boolean };
  if (!textures.__aaHd) {
    textures.__aaHd = true;
    textures.on(Phaser.Textures.Events.ADD, (key: string) => onFileDone(scene, key));
  }
  if (!load.isLoading()) load.start();
}

/** Listen for HD textures becoming ready; removed on scene shutdown. */
export function onHdReady(scene: Phaser.Scene, cb: (key: string) => void): void {
  const events = scene.sys.game.events;
  events.on(HD_READY_EVENT, cb);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(HD_READY_EVENT, cb));
}

/** Test hook: forget prepared state (unit tests only). */
export function resetHdForTests(): void {
  prepared.clear();
  pendingByKey.clear();
  rimPending.clear();
  rimOf.clear();
}
