import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Entry {
  path: string;
  source_raw: string[];
  prompt_file: string;
  tool: string;
}

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const isSetA = ({ path }: Entry) => /nakatomato|doomas_manor|\/chaos-crew\/(guests|guest_sash)\./.test(path);
const manifest: Entry[] = read('ASSET_MANIFEST.json').filter(isSetA);
const paths = new Set(manifest.map(e => e.path));

function image(stem: string, width: number, height: number) {
  const path = `public/assets/${stem}.png`;
  expect(paths.has(path), path).toBe(true);
  const png = readFileSync(path);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)], path).toEqual([width, height]);
}

function atlas(stem: string) {
  const path = `public/assets/${stem}.json`;
  expect(paths.has(path), path).toBe(true);
  const { frames, meta } = read(path);
  image(stem, meta.size.w, meta.size.h);
  return frames as Record<string, { frame: { w: number; h: number } }>;
}

describe('Story art set A', () => {
  it('keeps both manifests in sync with all source files and exports', () => {
    expect(read('art_src/manifest.d/assets.json').filter(isSetA)).toEqual(manifest);
    expect(paths.size).toBe(manifest.length);
    for (const entry of manifest) {
      expect(entry.tool).toBe('tools/asset_pipeline.py');
      for (const path of [entry.path, entry.prompt_file, ...entry.source_raw]) {
        expect(existsSync(path), path).toBe(true);
      }
    }
  });

  it('pairs each guest with eight dance poses and a sash for each conga step', () => {
    const guests = atlas('games/chaos-crew/guests');
    const sashes = atlas('games/chaos-crew/guest_sash');
    const cell = { w: 64, h: 64 };
    for (const type of ['waiter', 'granny', 'dj', 'flower_kid', 'dog']) {
      for (const [anim, count] of Object.entries({ walk: 4, run: 4, dance: 8, conga: 4, dazed: 2, pose: 1, sash: 4 })) {
        const frames = anim === 'sash' ? sashes : guests;
        for (let i = 0; i < count; i++) {
          const key = `${type}_${anim}_${i}`;
          expect(frames[key]?.frame, key).toMatchObject(cell);
        }
      }
    }
  });

  it.each(['nakatomato', 'doomas_manor'])('%s has every maze exit, rail layer and shared prop', place => {
    const manor = place === 'doomas_manor';
    const maze = 'games/maze-mayhem/';
    image(maze + 'bg_' + place, 960, 540);
    for (const dir of ['up', 'right', 'down', 'left']) {
      for (let i = 0; i < 5; i++) image(`${maze}gate_${place}_${dir}_${i}`, 48, 48);
    }
    const props = manor ? ['bookcase', 'dumbwaiter', 'goat', 'portrait'] : ['vent', 'cubicle', 'glass', 'elevator'];
    for (const key of ['cart_full', 'cart_empty', 'crate', ...props]) image(maze + key + '_' + place, 48, 48);
    for (const layer of ['far', 'mid', 'play', 'front']) {
      image(`env/${place}/${layer}`, 960, layer === 'front' ? 120 : 540);
    }
    const extra = manor ? ['cake', 'candles', 'trophy', 'chandelier', 'hideout']
      : ['tree', 'copier', 'tomato', 'gifts', 'ac_unit', 'helipad'];
    const frames = atlas(`env/${place}/props`);
    for (const key of [...props, ...extra]) expect(frames[key]?.frame, key).toMatchObject({ w: 48, h: 48 });
    image('games/chaos-crew/floor_' + place, 960, 540);
    const obstacles = atlas('games/chaos-crew/obs_' + place);
    const names = manor ? ['cake', 'candles', 'bookcase', 'goat'] : ['tree', 'copier', 'cubicle', 'gifts'];
    expect(Object.keys(obstacles).sort()).toEqual(names.map(name => 'obs_' + name).sort());
  });

  it('matches the Manor platforms and the Plaza tile and race strip sizes', () => {
    const arena = 'games/action-arena/arena_doomas_manor_';
    image(arena + 'floor', 860, 140);
    image(arena + 'step', 150, 10);
    image(arena + 'lift', 100, 12);
    image(arena + 'chandelier', 120, 12);
    for (const game of ['bomb-squad', 'bridge-brawl']) {
      for (const layer of ['far', 'mid']) image(`games/${game}/bg_nakatomato_${layer}`, 960, 540);
    }
    const tiles = Object.values(atlas('games/bomb-squad/tiles_nakatomato'));
    expect(tiles).toHaveLength(17);
    for (const tile of tiles) expect(tile.frame).toMatchObject({ w: 48, h: 48 });
    image('games/bridge-brawl/floor_nakatomato', 960, 460);
    image('games/bridge-brawl/strip_nakatomato_bg', 960, 80);
    const strip = atlas('games/bridge-brawl/strip_nakatomato');
    expect(strip.strip_nakatomato_ledge.frame).toMatchObject({ w: 36, h: 8 });
    expect(strip.strip_nakatomato_ledge_end.frame).toMatchObject({ w: 12, h: 16 });
    expect(strip.strip_nakatomato_rock.frame).toMatchObject({ w: 48, h: 24 });
  });
});
