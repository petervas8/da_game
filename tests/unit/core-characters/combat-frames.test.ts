import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_FRAMES, COMBAT_FRAMES, type HeroFrame } from '@/core/contracts';
import {
  COMBAT_FRAME_FALLBACK, characterFrame, hasCombatFrames, isCombatFrame, resolveCharacterFrame,
} from '@/core/characters/frames';
import { CHARACTERS } from '@/data/characters';

/** A fake Phaser scene with one texture holding the given frame names. */
function sceneWith(key: string, frames: readonly string[]): never {
  const set = new Set(frames);
  return {
    textures: { exists: (k: string) => k === key, get: () => ({ has: (f: string) => set.has(f) }) },
  } as never;
}

describe('combat frame contract', () => {
  it('lists the six combat frames after the 18 required ones, without overlap', () => {
    expect(CHARACTER_FRAMES).toHaveLength(18);
    expect([...COMBAT_FRAMES]).toEqual(['crouch_0', 'low_0', 'kick_0', 'kick_1', 'uppercut_0', 'throw_0']);
    for (const f of COMBAT_FRAMES) expect(CHARACTER_FRAMES as readonly string[]).not.toContain(f);
  });

  it('maps every combat frame to a required base frame', () => {
    for (const f of COMBAT_FRAMES) expect(CHARACTER_FRAMES).toContain(COMBAT_FRAME_FALLBACK[f]);
    expect(Object.keys(COMBAT_FRAME_FALLBACK).sort()).toEqual([...COMBAT_FRAMES].sort());
  });
});

describe('resolveCharacterFrame', () => {
  it('returns the real combat frame when the atlas has it', () => {
    expect(resolveCharacterFrame('kick_1', () => true)).toBe('kick_1');
  });

  it('falls back to a base frame when the hero has no combat sheet', () => {
    const base = (name: string) => (CHARACTER_FRAMES as readonly string[]).includes(name);
    expect(resolveCharacterFrame('kick_1', base)).toBe('attack_1');
    for (const f of COMBAT_FRAMES) expect(base(resolveCharacterFrame(f, base))).toBe(true);
  });

  it('never rewrites a base frame, even one the atlas lacks', () => {
    expect(resolveCharacterFrame('attack_0', () => false)).toBe('attack_0');
    expect(isCombatFrame('attack_0')).toBe(false);
    expect(isCombatFrame('throw_0')).toBe(true);
  });

  it('uses the combat frame for a partial sheet only where it exists', () => {
    const has = (n: string) => n === 'kick_0';
    expect(resolveCharacterFrame('kick_0', has)).toBe('kick_0');
    expect(resolveCharacterFrame('kick_1', has)).toBe('attack_1');
  });
});

describe('characterFrame (scene texture)', () => {
  it('reads the frames of a loaded texture', () => {
    const base = [...CHARACTER_FRAMES];
    const old = sceneWith('mcpain', base);
    const full = sceneWith('mcpain', [...base, ...COMBAT_FRAMES]);
    expect(characterFrame(old, 'mcpain', 'uppercut_0')).toBe('special_1');
    expect(characterFrame(full, 'mcpain', 'uppercut_0')).toBe('uppercut_0');
    expect(hasCombatFrames(old, 'mcpain')).toBe(false);
    expect(hasCombatFrames(full, 'mcpain')).toBe(true);
  });

  it('falls back when the texture is missing', () => {
    const scene = sceneWith('other', []);
    expect(characterFrame(scene, 'mcpain', 'kick_1' as HeroFrame)).toBe('attack_1');
    expect(hasCombatFrames(scene, 'mcpain')).toBe(false);
  });
});

describe('shipped hero atlases', () => {
  it('are either base-only (18 frames) or carry all six combat frames', () => {
    for (const c of CHARACTERS) {
      const path = `public/assets/characters/${c.id}.json`;
      if (!existsSync(path)) continue;
      const names = Object.keys(JSON.parse(readFileSync(path, 'utf8')).frames);
      const combat = names.filter(isCombatFrame);
      expect([0, COMBAT_FRAMES.length], c.id).toContain(combat.length);
      expect(names.slice(0, CHARACTER_FRAMES.length), c.id).toEqual([...CHARACTER_FRAMES]);
    }
  });
});
