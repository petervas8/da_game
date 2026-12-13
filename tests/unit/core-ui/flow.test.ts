import { describe, expect, it } from 'vitest';
import { neutralInput, type GameId, type MatchConfig, type MatchResult, type MinigameDef, type SettingValue } from '@/core/contracts';
import { Flow, type ResultsData } from '@/core/session/flow';
import { Session } from '@/core/session/session';
import { CHARACTER_IDS } from '@/data/characters';
import { SceneKeys } from '@/scenes/sceneKeys';

function def(id: GameId, maxPlayers: number): MinigameDef {
  return {
    id,
    title: id,
    tagline: '',
    description: '',
    rules: [],
    controls: [],
    minPlayers: 1,
    maxPlayers,
    kind: 'versus',
    settings: [
      { id: 'rounds', label: 'Rounds', default: 3, choices: [{ value: 1, label: '1' }, { value: 3, label: '3' }, { value: 5, label: '5' }] },
    ],
    sceneKey: `Scene_${id}`,
    previewKey: '',
    musicKey: '',
    supportsBots: true,
  };
}

const DEFS: Partial<Record<GameId, MinigameDef>> = {
  'bomb-squad': def('bomb-squad', 4),
  'bridge-brawl': def('bridge-brawl', 2),
};

function setup(players = 2) {
  const calls: { key: string; data: unknown }[] = [];
  const stored: Partial<Record<GameId, Record<string, SettingValue>>> = {};
  const session = new Session({ characterIds: CHARACTER_IDS, sample: () => neutralInput() });
  for (let i = 0; i < players; i++) session.join(`dev${i}`);
  let seed = 100;
  const flow = new Flow({
    session,
    getDef: (id) => {
      const d = DEFS[id];
      if (!d) throw new Error(`unknown ${id}`);
      return d;
    },
    startScene: (key, data) => calls.push({ key, data }),
    nextSeed: () => seed++,
    loadMatchSettings: (id) => stored[id],
    saveMatchSettings: (id, s) => {
      stored[id] = s;
    },
    text: (key, p) => (p && Object.keys(p).length ? `${key}:${JSON.stringify(p)}` : key),
  });
  const last = () => calls[calls.length - 1];
  return { flow, session, calls, last, stored };
}

/** Result where players win in the given order. */
function result(gameId: GameId, cfg: MatchConfig, order = cfg.players.map((p) => p.index)): MatchResult {
  return {
    gameId,
    durationMs: 500,
    placements: order.map((p, i) => ({ playerIndex: p, rank: i + 1, score: 10 - i })),
  };
}

describe('flow: quick play path', () => {
  it('walks Main Menu -> ... -> Results -> Rematch', () => {
    const { flow, calls, last, stored } = setup(2);
    flow.toMainMenu();
    expect(last().key).toBe(SceneKeys.MainMenu);
    flow.startQuickPlay();
    expect(flow.mode).toBe('quickplay');
    expect(last().key).toBe(SceneKeys.GameSelect);
    flow.chooseGame('bomb-squad');
    expect(flow.gameId).toBe('bomb-squad');
    expect(last().key).toBe(SceneKeys.Lobby);
    flow.lobbyDone();
    expect(last().key).toBe(SceneKeys.CharacterSelect);
    flow.charactersDone();
    expect(last().key).toBe(SceneKeys.MatchSettings);
    flow.settingsDone({ rounds: 5, junk: 'x' });
    expect(stored['bomb-squad']).toEqual({ rounds: 5 });
    const match = last();
    expect(match.key).toBe('Scene_bomb-squad');
    const cfg = match.data as MatchConfig;
    expect(cfg.players.map((p) => p.index)).toEqual([0, 1]);
    expect(cfg.settings).toEqual({ rounds: 5 });
    expect(cfg.context).toBe('quickplay');
    expect(flow.step).toBe('match');

    flow.matchFinished(result('bomb-squad', cfg, [1, 0]));
    expect(last().key).toBe(SceneKeys.Results);
    const rd = last().data as ResultsData;
    expect(rd.result.placements[0].playerIndex).toBe(1);
    expect(rd.config).toBe(cfg);
    expect(rd.heats).toBeUndefined();

    flow.rematch();
    const again = last().data as MatchConfig;
    expect(last().key).toBe('Scene_bomb-squad');
    expect(again.seed).not.toBe(cfg.seed);
    expect(again.settings).toEqual({ rounds: 5 });
    expect(calls.length).toBe(8);
  });

  it('uses last-used settings when none are given and fills defaults', () => {
    const { flow, last, stored } = setup(2);
    expect(flow.matchSettingsFor('bomb-squad')).toEqual({ rounds: 3 });
    stored['bomb-squad'] = { rounds: 1 };
    expect(flow.matchSettingsFor('bomb-squad')).toEqual({ rounds: 1 });
    stored['bomb-squad'] = { rounds: 99 }; // invalid stored value -> default
    flow.launch('bomb-squad');
    expect((last().data as MatchConfig).settings).toEqual({ rounds: 3 });
  });

  it('a match config is a snapshot: seat changes later do not leak in', () => {
    const { flow, session, last } = setup(2);
    flow.launch('bomb-squad');
    const cfg = last().data as MatchConfig;
    session.setCharacter(0, 'yeti');
    expect(cfg.players[0].characterId).not.toBe('yeti');
  });

  it('ignores matchFinished outside a match and duplicate calls', () => {
    const { flow, calls, last } = setup(2);
    flow.matchFinished({ gameId: 'bomb-squad', placements: [], durationMs: 0 });
    expect(calls.length).toBe(0);
    flow.launch('bomb-squad');
    const cfg = last().data as MatchConfig;
    flow.matchFinished(result('bomb-squad', cfg));
    const n = calls.length;
    flow.matchFinished(result('bomb-squad', cfg));
    expect(calls.length).toBe(n);
  });

  it('quitting a match goes to the main menu', () => {
    const { flow, last } = setup(2);
    flow.launch('bomb-squad');
    flow.matchFinished({ gameId: 'bomb-squad', placements: [], durationMs: 10, aborted: true });
    expect(last().key).toBe(SceneKeys.MainMenu);
    expect(flow.step).toBe('mainMenu');
  });
});

describe('flow: back steps', () => {
  it('steps back one screen at a time', () => {
    const { flow, last } = setup(1);
    flow.toMainMenu();
    flow.startQuickPlay();
    flow.chooseGame('bomb-squad');
    flow.lobbyDone();
    flow.charactersDone();
    flow.back();
    expect(last().key).toBe(SceneKeys.CharacterSelect);
    flow.back();
    expect(last().key).toBe(SceneKeys.Lobby);
    flow.back();
    expect(last().key).toBe(SceneKeys.GameSelect);
    flow.back();
    expect(last().key).toBe(SceneKeys.MainMenu);
    flow.back();
    expect(last().key).toBe(SceneKeys.Title);
    const n = flow.step;
    flow.back(); // nothing before the title
    expect(flow.step).toBe(n);
  });

  it('back does nothing during a match; from results goes to game select', () => {
    const { flow, calls, last } = setup(2);
    flow.launch('bomb-squad');
    const n = calls.length;
    flow.back();
    expect(calls.length).toBe(n);
    flow.matchFinished(result('bomb-squad', last().data as MatchConfig));
    flow.back();
    expect(last().key).toBe(SceneKeys.GameSelect);
  });

  it('tournament: lobby goes back to setup', () => {
    const { flow, last } = setup(2);
    flow.startTournament();
    expect(last().key).toBe(SceneKeys.TournamentSetup);
    flow.chooseGame('bomb-squad');
    flow.back();
    expect(last().key).toBe(SceneKeys.TournamentSetup);
    flow.back();
    expect(last().key).toBe(SceneKeys.MainMenu);
  });
});

describe('flow: heats', () => {
  it('3 players in a 2-seat game play a round robin and get one merged result', () => {
    const { flow, last } = setup(3);
    flow.launch('bridge-brawl');
    const played: number[][] = [];
    for (let i = 0; i < 3; i++) {
      const { key, data } = last();
      expect(key).toBe('Scene_bridge-brawl');
      const cfg = data as MatchConfig;
      expect(cfg.players.length).toBe(2);
      expect(cfg.heatLabel).toBe(`heat.duel:${JSON.stringify({ n: i + 1, m: 3 })}`);
      played.push(cfg.players.map((p) => p.index));
      // lower seat index always wins
      flow.matchFinished(result('bridge-brawl', cfg));
    }
    expect(played).toEqual([[0, 1], [0, 2], [1, 2]]);
    expect(last().key).toBe(SceneKeys.Results);
    const rd = last().data as ResultsData;
    expect(rd.heats?.kind).toBe('round-robin');
    expect(rd.heats?.records.length).toBe(3);
    expect(rd.seats.length).toBe(3);
    expect(rd.result.placements.map((p) => [p.playerIndex, p.rank])).toEqual([[0, 1], [1, 2], [2, 3]]);
    expect(rd.result.placements[0].detail).toBe('heat.wins:{"n":2}');
    expect(rd.result.placements[1].detail).toBe('heat.wins_one:{"n":1}');
  });

  it('4 players play semis, third place and final; rank by the bracket', () => {
    const { flow, last } = setup(4);
    flow.launch('bridge-brawl');
    const winners: Record<string, number> = {};
    const stages: string[] = [];
    for (let i = 0; i < 4; i++) {
      const cfg = last().data as MatchConfig;
      stages.push(cfg.heatLabel!);
      // higher seat index wins every duel
      const order = cfg.players.map((p) => p.index).sort((a, b) => b - a);
      winners[cfg.heatLabel!] = order[0];
      flow.matchFinished(result('bridge-brawl', cfg, order));
    }
    expect(stages).toEqual(['heat.semi:{"n":1}', 'heat.semi:{"n":2}', 'heat.third', 'heat.final']);
    const rd = last().data as ResultsData;
    // semis: 3 beats 0, 2 beats 1; third: 1 beats 0; final: 3 beats 2
    expect(rd.result.placements.map((p) => p.playerIndex)).toEqual([3, 2, 1, 0]);
    expect(rd.result.placements.map((p) => p.rank)).toEqual([1, 2, 3, 4]);
  });

  it('rematch restarts the heat series from the first heat', () => {
    const { flow, last } = setup(3);
    flow.launch('bridge-brawl');
    flow.matchFinished(result('bridge-brawl', last().data as MatchConfig));
    flow.rematch();
    const cfg = last().data as MatchConfig;
    expect(cfg.players.map((p) => p.index)).toEqual([0, 1]);
    expect(flow.schedule?.records.length).toBe(0);
  });

  it('quitting during heats aborts the series', () => {
    const { flow, last } = setup(3);
    flow.launch('bridge-brawl');
    flow.matchFinished({ gameId: 'bridge-brawl', placements: [], durationMs: 0, aborted: true });
    expect(last().key).toBe(SceneKeys.MainMenu);
    expect(flow.schedule).toBeNull();
  });

  it('2 players in a 2-seat game play one normal match', () => {
    const { flow, last } = setup(2);
    flow.launch('bridge-brawl');
    const cfg = last().data as MatchConfig;
    expect(cfg.heatLabel).toBeUndefined();
    flow.matchFinished(result('bridge-brawl', cfg));
    expect(last().key).toBe(SceneKeys.Results);
  });
});
