import { describe, expect, it } from 'vitest';
import {
  neutralInput, type GameId, type MatchConfig, type MatchResult, type MinigameDef,
} from '@/core/contracts';
import { Flow } from '@/core/session/flow';
import { Session } from '@/core/session/session';
import { CHARACTER_IDS } from '@/data/characters';
import { SceneKeys } from '@/scenes/sceneKeys';

function def(id: GameId, maxPlayers: number): MinigameDef {
  return {
    id, title: id, tagline: '', description: '', rules: [], controls: [], minPlayers: 1, maxPlayers,
    kind: 'versus', settings: [], sceneKey: `Scene_${id}`, previewKey: '', musicKey: '', supportsBots: true,
  };
}
const DEFS: Partial<Record<GameId, MinigameDef>> = {
  'bomb-squad': def('bomb-squad', 4),
  'bridge-brawl': def('bridge-brawl', 2),
};

function setup(humans: number) {
  const calls: { key: string; data: unknown }[] = [];
  const session = new Session({ characterIds: CHARACTER_IDS, sample: () => neutralInput() });
  for (let i = 0; i < humans; i++) session.join(`dev${i}`);
  let seed = 10;
  const flow = new Flow({
    session,
    getDef: (id) => DEFS[id]!,
    startScene: (key, data) => calls.push({ key, data }),
    nextSeed: () => seed++,
    text: (key) => key,
  });
  const keys = () => calls.map((c) => c.key);
  const last = () => calls[calls.length - 1];
  const play = (order?: number[]) => {
    const cfg = last().data as MatchConfig;
    const ranked = order ?? cfg.players.map((p) => p.index);
    const r: MatchResult = {
      gameId: cfg.gameId, durationMs: 1,
      placements: ranked.map((p, i) => ({ playerIndex: p, rank: i + 1, score: 0 })),
    };
    flow.matchFinished(r);
  };
  return { flow, session, calls, keys, last, play };
}

describe('flow: tournament', () => {
  it('runs setup -> lobby -> heroes -> next up -> match -> results -> standings -> ... -> podium', () => {
    const { flow, keys, play, last } = setup(2);
    flow.startTournament();
    expect(flow.mode).toBe('tournament');
    flow.tournamentSetupDone({ games: ['bomb-squad', 'bridge-brawl'], order: 'manual', length: 3 });
    flow.lobbyDone();
    flow.charactersDone();
    expect(last().key).toBe(SceneKeys.NextUp);
    expect(flow.tournament?.total).toBe(3);

    flow.tournamentPlay();
    expect(last().key).toBe('Scene_bomb-squad');
    expect((last().data as MatchConfig).context).toBe('tournament');
    play();
    expect(last().key).toBe(SceneKeys.Results);
    flow.rematch(); // A on Results means continue in a tournament
    expect(last().key).toBe(SceneKeys.TournamentStandings);
    flow.tournamentAdvance();
    expect(last().key).toBe(SceneKeys.NextUp);

    flow.tournamentPlay(); // Bridge Brawl with 2 seats: no heats
    expect(last().key).toBe('Scene_bridge-brawl');
    play([1, 0]);
    flow.back(); // B on Results also continues
    flow.tournamentAdvance();
    flow.tournamentPlay();
    play();
    flow.charactersDone();
    expect(last().key).toBe(SceneKeys.TournamentStandings);
    flow.tournamentAdvance();
    expect(last().key).toBe(SceneKeys.TournamentPodium);
    expect(flow.tournament?.done).toBe(true);
    expect(keys().filter((k) => k === SceneKeys.Results)).toHaveLength(3);
  });

  it('adds a CPU rival for a lone human', () => {
    const { flow, session } = setup(1);
    flow.startTournament();
    flow.tournamentSetupDone({ games: ['bomb-squad'], order: 'random', length: 3 });
    flow.charactersDone();
    expect(session.size).toBe(2);
    expect(session.bots()).toHaveLength(1);
    expect(flow.tournament?.players).toHaveLength(2);
  });

  it('plays Bridge Brawl heats and converts them to the same points', () => {
    const { flow, last, play } = setup(3);
    flow.startTournament();
    flow.tournamentSetupDone({ games: ['bridge-brawl'], order: 'manual', length: 3 });
    flow.charactersDone();
    flow.tournamentPlay();
    // 3 players, 3 duels. Lower seat index always wins.
    for (let i = 0; i < 3; i++) {
      expect(last().key).toBe('Scene_bridge-brawl');
      const cfg = last().data as MatchConfig;
      play([...cfg.players.map((p) => p.index)].sort((a, b) => a - b));
    }
    expect(last().key).toBe(SceneKeys.Results);
    const [row0, row1, row2] = flow.tournament!.standings();
    expect([row0.playerIndex, row1.playerIndex, row2.playerIndex]).toEqual([0, 1, 2]);
    expect([row0.gained, row1.gained, row2.gained]).toEqual([10, 6, 3]);
  });

  it('rematch keeps the seats and rolls a new schedule; quit clears the run', () => {
    const { flow, last, play, session } = setup(2);
    flow.startTournament();
    flow.tournamentSetupDone({ games: ['bomb-squad'], order: 'random', length: 3 });
    flow.charactersDone();
    for (let i = 0; i < 3; i++) {
      flow.tournamentPlay();
      play();
      flow.rematch();
      flow.tournamentAdvance();
    }
    expect(last().key).toBe(SceneKeys.TournamentPodium);
    const heroes = session.seats.map((s) => s.characterId);
    flow.rematchTournament();
    expect(last().key).toBe(SceneKeys.NextUp);
    expect(flow.tournament?.played).toBe(0);
    expect(session.seats.map((s) => s.characterId)).toEqual(heroes);
    flow.quitTournament();
    expect(flow.tournament).toBeNull();
    expect(last().key).toBe(SceneKeys.MainMenu);
  });

  it('lobby rules ask for 2-4 players with CPUs allowed', () => {
    const { flow } = setup(1);
    flow.startTournament();
    const d = flow.lobbyDef();
    expect([d.minPlayers, d.maxPlayers, d.supportsBots]).toEqual([2, 4, true]);
  });
});
