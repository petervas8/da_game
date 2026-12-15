import { describe, expect, it } from 'vitest';
import type { LadderLevel, MinigameDef } from '@/core/contracts';
import { registerGameDefs, resolveSettings } from '@/core/game/catalog';
import {
  challengeStartLevel,
  clampLevel,
  levelsToPlay,
  PROGRESS_STORAGE_KEY,
  ProgressStore,
  START_LEVEL_KEY,
  startLevelFrom,
  withStartLevel,
  type StorageLike,
} from '@/core/progress';
import { Flow } from '@/core/session/flow';
import { Session } from '@/core/session/session';

function ladder(n: number, prefix = 'lvl'): LadderLevel[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}_${String(i + 1).padStart(2, '0')}`,
    name: `Level ${i + 1}`,
    location: 'test',
    stars: (Math.min(5, 1 + Math.floor((i * 5) / n)) as LadderLevel['stars']),
  }));
}

function memStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

describe('ladder helpers', () => {
  it('clamps levels to the ladder', () => {
    expect(clampLevel(0, 10)).toBe(1);
    expect(clampLevel(11, 10)).toBe(10);
    expect(clampLevel(3.7, 10)).toBe(3);
    expect(clampLevel(NaN, 10)).toBe(1);
    expect(clampLevel(5, 0)).toBe(1);
  });

  it('maps the tournament challenge to about 0, 1/3 and 2/3 of the ladder', () => {
    expect([40, 15, 12, 10].map((n) => challengeStartLevel(n, 'gentle'))).toEqual([1, 1, 1, 1]);
    expect([40, 15, 12, 10].map((n) => challengeStartLevel(n, 'normal'))).toEqual([14, 6, 5, 4]);
    expect([40, 15, 12, 10].map((n) => challengeStartLevel(n, 'tough'))).toEqual([27, 11, 9, 7]);
    expect(challengeStartLevel(1, 'tough')).toBe(1);
    expect(challengeStartLevel(0, 'tough')).toBe(1);
  });

  it('reads the start level from match settings, safely', () => {
    expect(startLevelFrom({ [START_LEVEL_KEY]: 7 }, 12)).toBe(7);
    expect(startLevelFrom({ [START_LEVEL_KEY]: 99 }, 12)).toBe(12);
    expect(startLevelFrom({}, 12)).toBe(1);
    expect(startLevelFrom({ [START_LEVEL_KEY]: 'x' }, 12)).toBe(1);
  });

  it('plays N levels from the start, clamped at the end of the ladder', () => {
    const l = ladder(10);
    expect(levelsToPlay(l, 3, 3).map((x) => x.id)).toEqual(['lvl_03', 'lvl_04', 'lvl_05']);
    expect(levelsToPlay(l, 9, 5).map((x) => x.id)).toEqual(['lvl_09', 'lvl_10']);
    expect(levelsToPlay(l, 50, 0).map((x) => x.id)).toEqual(['lvl_10']);
    expect(levelsToPlay([], 1, 3)).toEqual([]);
  });

  it('sets or removes the start level depending on the ladder', () => {
    expect(withStartLevel({ ladder: ladder(5) }, { a: 1 }, 9)).toEqual({ a: 1, [START_LEVEL_KEY]: 5 });
    expect(withStartLevel({}, { a: 1, [START_LEVEL_KEY]: 3 }, 2)).toEqual({ a: 1 });
  });
});

describe('progress store', () => {
  const l = ladder(40, 'maze');

  it('defaults to level 1 and then to the level after the last one finished', () => {
    const store = new ProgressStore(memStorage());
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(1);
    store.recordFinished('maze-mayhem', l, 1);
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(2);
    store.recordFinished('maze-mayhem', l, 'maze_12');
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(13);
    // replaying an easier level moves the default back after it: "after the LAST one finished"
    store.recordFinished('maze-mayhem', l, 3);
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(4);
    expect(store.get('maze-mayhem').finished).toEqual(['maze_01', 'maze_12', 'maze_03']);
  });

  it('stays on the last level once the ladder is finished', () => {
    const store = new ProgressStore(memStorage());
    store.recordFinished('maze-mayhem', l, 40);
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(40);
  });

  it('keeps games apart and ignores unknown levels', () => {
    const store = new ProgressStore(memStorage());
    store.recordFinished('bomb-squad', ladder(10, 'bomb'), 4);
    store.recordFinished('maze-mayhem', l, 'nope');
    store.recordFinished('maze-mayhem', l, 41);
    expect(store.defaultStartLevel('bomb-squad', ladder(10, 'bomb'))).toBe(5);
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(1);
    expect(store.isFinished('bomb-squad', 'bomb_04')).toBe(true);
  });

  it('saves to storage and loads it back', () => {
    const storage = memStorage();
    new ProgressStore(storage).recordFinished('chaos-crew', ladder(12, 'cc'), 6);
    expect(storage.map.has(PROGRESS_STORAGE_KEY)).toBe(true);
    expect(new ProgressStore(storage).defaultStartLevel('chaos-crew', ladder(12, 'cc'))).toBe(7);
  });

  it('falls back to level 1 when a saved id left the ladder', () => {
    const storage = memStorage();
    new ProgressStore(storage).recordFinished('chaos-crew', ladder(12, 'old'), 6);
    expect(new ProgressStore(storage).defaultStartLevel('chaos-crew', ladder(12, 'new'))).toBe(1);
  });

  it('works with no storage, broken storage and junk data', () => {
    const none = new ProgressStore(null);
    none.recordFinished('maze-mayhem', l, 2);
    expect(none.defaultStartLevel('maze-mayhem', l)).toBe(3);

    const throwing: StorageLike = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota'); },
    };
    const store = new ProgressStore(throwing);
    expect(() => store.recordFinished('maze-mayhem', l, 2)).not.toThrow();
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(3);

    for (const junk of ['{', 'null', '{"v":2}', '{"v":1,"games":{"maze-mayhem":{"last":5,"finished":"x"}}}']) {
      const s = memStorage();
      s.map.set(PROGRESS_STORAGE_KEY, junk);
      expect(new ProgressStore(s).defaultStartLevel('maze-mayhem', l)).toBe(1);
    }
  });

  it('reset forgets one game or everything', () => {
    const store = new ProgressStore(memStorage());
    store.recordFinished('maze-mayhem', l, 5);
    store.recordFinished('bomb-squad', ladder(10, 'bomb'), 2);
    store.reset('maze-mayhem');
    expect(store.defaultStartLevel('maze-mayhem', l)).toBe(1);
    expect(store.defaultStartLevel('bomb-squad', ladder(10, 'bomb'))).toBe(3);
    store.reset();
    expect(store.defaultStartLevel('bomb-squad', ladder(10, 'bomb'))).toBe(1);
  });
});

function def(id: MinigameDef['id'], withLadder: boolean): MinigameDef {
  return {
    id, title: id, tagline: '', description: '', rules: [], controls: [],
    minPlayers: 1, maxPlayers: 4, kind: 'versus', sceneKey: `scene_${id}`, previewKey: '', musicKey: '',
    supportsBots: true,
    settings: [{ id: 'levels', label: 'Levels', default: 3, choices: [{ value: 1, label: '1' }, { value: 3, label: '3' }] }],
    ...(withLadder ? { ladder: ladder(12, id) } : {}),
  };
}

describe('start level reaches the match config', () => {
  it('resolveSettings keeps a valid start level only for games with a ladder', () => {
    const withL = def('chaos-crew', true);
    const without = def('bomb-squad', false);
    expect(resolveSettings(withL, { levels: 1, [START_LEVEL_KEY]: 4 })).toEqual({ levels: 1, [START_LEVEL_KEY]: 4 });
    expect(resolveSettings(withL, { [START_LEVEL_KEY]: 13 })).toEqual({ levels: 3 });
    expect(resolveSettings(withL, { [START_LEVEL_KEY]: 2.5 })).toEqual({ levels: 3 });
    expect(resolveSettings(without, { [START_LEVEL_KEY]: 4 })).toEqual({ levels: 3 });
  });

  it('Quick Play: the chosen start level is in MatchConfig.settings', () => {
    const d = def('chaos-crew', true);
    registerGameDefs([d]);
    const started: { key: string; data?: { settings: Record<string, unknown> } }[] = [];
    const session = new Session({ sample: () => { throw new Error('no input'); }, characterIds: ['a', 'b'] });
    session.addBot(2);
    const flow = new Flow({
      session,
      getDef: () => d,
      startScene: (key, data) => started.push({ key, data: data as never }),
      nextSeed: () => 1,
    });
    flow.launch('chaos-crew', { levels: 1, [START_LEVEL_KEY]: 6 });
    expect(started.at(-1)?.key).toBe('scene_chaos-crew');
    expect(started.at(-1)?.data?.settings[START_LEVEL_KEY]).toBe(6);
  });

  it('Tournament: a loadMatchSettings hook can supply the challenge start level', () => {
    const d = def('chaos-crew', true);
    const started: { settings: Record<string, unknown> }[] = [];
    const session = new Session({ sample: () => { throw new Error('no input'); }, characterIds: ['a', 'b'] });
    session.addBot(2);
    session.addBot(2);
    const flow: Flow = new Flow({
      session,
      getDef: () => d,
      startScene: (_key, data) => { if (data && 'settings' in data) started.push(data as never); },
      nextSeed: () => 1,
      // mirrors src/core/session/index.ts
      loadMatchSettings: () => withStartLevel(d, {}, challengeStartLevel(12, flow.tournamentSetup.challenge ?? 'normal')),
    });
    flow.tournamentSetupDone({ games: ['chaos-crew'], order: 'manual', length: 3, challenge: 'tough' });
    flow.beginTournament();
    flow.tournamentPlay();
    expect(started.at(-1)?.settings[START_LEVEL_KEY]).toBe(9);
  });
});
