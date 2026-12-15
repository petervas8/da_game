export { CharacterSprite } from './CharacterSprite';
export type { CharacterSpriteOptions } from './CharacterSprite';
export {
  CHARACTER_SCALES, animKey, atlasKeyAt, hasRealArt, loadCharacterAssets, loadMiniCharacterAssets,
  miniAtlasKeyFor, registerCharacterAnims, registerMiniCharacterAnims,
} from './anims';
export type { CharacterAnim, CharacterScale, ScaleSpec } from './anims';
export {
  COMBAT_FRAME_FALLBACK, characterFrame, hasCombatFrames, isCombatFrame, resolveCharacterFrame,
} from './frames';
