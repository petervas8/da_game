import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Entry {
  path: string;
  source_raw: string[];
  prompt_file: string;
  tool: string;
}

const prompt = 'art_src/prompts/story_b.md';
const specs = 'art_src/specs/assets';
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const manifest: Entry[] = read('ASSET_MANIFEST.json');
const assets: Entry[] = read('art_src/manifest.d/assets.json');
const entries = manifest.filter(e => e.prompt_file === prompt);

describe('Story art set B', () => {
  it('links each output to its source, spec and both manifests', () => {
    const outputs = readdirSync(specs)
      .filter(name => name.endsWith('.json') && /nostromop|incontinental|volcano_lair|thunderdump/.test(name))
      .map(name => read(`${specs}/${name}`))
      .filter(spec => spec.prompt_file === prompt)
      .flatMap(spec => {
        const png = `public/assets/${spec.output}`;
        // A mini spec (`mini_of`) is an atlas when its full-size twin is one.
        const rows = spec.rows ?? (spec.mini_of && read(`${specs}/${spec.mini_of}.json`).rows);
        return rows ? [png, png.replace(/\.png$/, '.json')] : [png];
      });
    expect(outputs.sort()).toEqual(entries.map(e => e.path).sort());
    expect(assets.filter(e => e.prompt_file === prompt)).toEqual(entries);
    expect(existsSync(prompt)).toBe(true);
    for (const entry of entries) {
      expect(entry.tool).toBe('tools/asset_pipeline.py');
      for (const path of [entry.path, ...entry.source_raw]) expect(existsSync(path), path).toBe(true);
    }
  });

  it.each(['nostromop', 'incontinental', 'volcano_lair', 'thunderdump'])(
    '%s has both background layers and a named prop atlas',
    place => {
      const dir = `public/assets/env/${place}/`;
      for (const name of ['far.png', 'mid.png', 'props.png', 'props.json']) {
        expect(entries.filter(e => e.path === dir + name)).toHaveLength(1);
      }
      const atlas = read(dir + 'props.json');
      expect(atlas.meta.image).toBe('props.png');
      expect(Object.keys(atlas.frames).length).toBeGreaterThan(0);
    },
  );
});
