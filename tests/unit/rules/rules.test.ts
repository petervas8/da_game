import { describe, expect, it } from 'vitest';
import { neutralInput, type GameId, type MatchConfig, type MinigameDef, type PlayerSlot } from '@/core/contracts';
import { Flow } from '@/core/session/flow';
import { Session } from '@/core/session/session';
import { CHARACTER_IDS } from '@/data/characters';
import { actionArenaDef } from '@/games/action-arena/def';
import { bombSquadDef } from '@/games/bomb-squad/def';
import { bridgeBrawlDef } from '@/games/bridge-brawl/def';
import { chaosCrewDef } from '@/games/chaos-crew/def';
import { mazeMayhemDef } from '@/games/maze-mayhem/def';
import { triggerFrenzyDef } from '@/games/trigger-frenzy/def';
import { everyoneReady, iconScale, initialReady, shouldShowRules } from '@/scenes/rules/logic';
import { PICTOGRAMS } from '@/scenes/rules/pictograms';
import { SceneKeys } from '@/scenes/sceneKeys';

const slot = (index: number, bot: boolean): PlayerSlot => ({
  index, deviceId: bot ? null : `dev${index}`, characterId: 'mcpain', variant: 0, isBot: bot, botLevel: 2, connected: true,
});

describe('when the card shows', () => {
  const base = { mode: 'always' as const, hasHowTo: true, seen: {}, gameId: 'trigger-frenzy', fast: false };
  it('Always: every time', () => {
    expect(shouldShowRules(base)).toBe(true);
    expect(shouldShowRules({ ...base, seen: { 'trigger-frenzy': true } })).toBe(true);
  });
  it('First time: only until seen, per game', () => {
    expect(shouldShowRules({ ...base, mode: 'first' })).toBe(true);
    expect(shouldShowRules({ ...base, mode: 'first', seen: { 'trigger-frenzy': true } })).toBe(false);
    expect(shouldShowRules({ ...base, mode: 'first', seen: { 'bomb-squad': true } })).toBe(true);
  });
  it('Off, ?fast=1 and a game without a card never show it', () => {
    expect(shouldShowRules({ ...base, mode: 'off' })).toBe(false);
    expect(shouldShowRules({ ...base, fast: true })).toBe(false);
    expect(shouldShowRules({ ...base, hasHowTo: false })).toBe(false);
  });
});

describe('ready ticks', () => {
  it('CPUs are ready at once, humans are not', () => {
    const seats = [slot(0, false), slot(1, true), slot(2, false)];
    expect(initialReady(seats)).toEqual({ 0: false, 1: true, 2: false });
  });
  it('everyone ready means every seat, not just the first', () => {
    const seats = [slot(0, false), slot(1, false)];
    expect(everyoneReady(seats, { 0: true, 1: false })).toBe(false);
    expect(everyoneReady(seats, { 0: true, 1: true })).toBe(true);
    expect(everyoneReady([], {})).toBe(true);
  });
});

describe('icon size', () => {
  it('uses whole-number scales only, and at least 1', () => {
    expect(iconScale(16, 16, 56, 52)).toBe(3);
    expect(iconScale(24, 24, 56, 52)).toBe(2);
    expect(iconScale(48, 48, 56, 52)).toBe(1);
    expect(iconScale(112, 112, 56, 52)).toBe(1);
    expect(Number.isInteger(iconScale(17, 31, 56, 52))).toBe(true);
  });
});

describe('howTo data of the six games', () => {
  const defs = [triggerFrenzyDef, mazeMayhemDef, bombSquadDef, bridgeBrawlDef, chaosCrewDef, actionArenaDef];
  it('every game has a card', () => {
    expect(defs).toHaveLength(6);
    for (const d of defs) expect(d.howTo, d.id).toBeDefined();
  });
  it('each card has a goal, at least two Do and one Don\'t, at most four of each', () => {
    for (const d of defs) {
      const c = d.howTo!;
      expect(c.goal.length, d.id).toBeGreaterThan(5);
      expect(c.do.length, d.id).toBeGreaterThanOrEqual(2);
      expect(c.dont.length, d.id).toBeGreaterThanOrEqual(1);
      expect(c.do.length, d.id).toBeLessThanOrEqual(4);
      expect(c.dont.length, d.id).toBeLessThanOrEqual(4);
    }
  });
  it('short lines, every line has an icon, and every pictogram it names exists', () => {
    for (const d of defs) {
      for (const it of [...d.howTo!.do, ...d.howTo!.dont]) {
        expect(it.text.length, `${d.id}: ${it.text}`).toBeLessThanOrEqual(64);
        expect(it.icon, d.id).toBeTruthy();
        for (const ref of [it.icon, it.fallback]) {
          if (ref?.startsWith('pg:')) expect(PICTOGRAMS[ref.slice(3)], `${d.id}: ${ref}`).toBeDefined();
        }
      }
    }
  });
  it('Trigger Frenzy: bandits, targets and the crate to do; director, stunt double, cat and wasted shots not', () => {
    const c = defs.find((d) => d.id === 'trigger-frenzy')!.howTo!;
    const text = (items: { text: string }[]) => items.map((i) => i.text.toLowerCase()).join(' | ');
    expect(text(c.do)).toMatch(/raccoon bandits 3 times/);
    expect(text(c.do)).toMatch(/targets/);
    expect(text(c.do)).toMatch(/ammo crate/);
    expect(text(c.dont)).toMatch(/director/);
    expect(text(c.dont)).toMatch(/stunt double/);
    expect(text(c.dont)).toMatch(/cat/);
    expect(text(c.dont)).toMatch(/waste shots/);
    expect(text(c.dont)).toMatch(/-100/);
  });
});

function flowRig(show: boolean, withCard = true) {
  const calls: { key: string; data: unknown }[] = [];
  const seen: string[] = [];
  const session = new Session({ characterIds: CHARACTER_IDS, sample: () => neutralInput() });
  session.join('dev0');
  const d: MinigameDef = {
    id: 'bomb-squad', title: 'x', tagline: '', description: '', rules: [], controls: [], minPlayers: 1, maxPlayers: 4,
    kind: 'versus', settings: [], sceneKey: 'Scene_bomb', previewKey: '', musicKey: '', supportsBots: true,
    ...(withCard ? { howTo: { goal: 'g', do: [], dont: [] } } : {}),
  };
  let want = show;
  const flow = new Flow({
    session,
    getDef: () => d,
    startScene: (key, data) => calls.push({ key, data }),
    nextSeed: () => 1,
    shouldShowRules: () => want,
    markRulesSeen: (id) => seen.push(id),
  });
  return { flow, calls, seen, last: () => calls[calls.length - 1], setShow: (v: boolean) => (want = v) };
}

describe('flow and the rules card', () => {
  it('shows the card first, then the match when it is done', () => {
    const r = flowRig(true);
    r.flow.launch('bomb-squad');
    expect(r.flow.step).toBe('rules');
    expect(r.last().key).toBe(SceneKeys.Rules);
    r.flow.rulesDone();
    expect(r.flow.step).toBe('match');
    expect(r.last().key).toBe('Scene_bomb');
    expect((r.last().data as MatchConfig).gameId).toBe('bomb-squad');
    expect(r.seen).toEqual(['bomb-squad']);
  });

  it('goes straight to the match when the card is off', () => {
    const r = flowRig(false);
    r.flow.launch('bomb-squad');
    expect(r.flow.step).toBe('match');
    expect(r.calls.some((c) => c.key === SceneKeys.Rules)).toBe(false);
  });

  it('rulesDone outside the card does nothing', () => {
    const r = flowRig(true);
    r.flow.rulesDone();
    expect(r.calls).toHaveLength(0);
  });

  it('B on the card goes back to match settings (quick play)', () => {
    const r = flowRig(true);
    r.flow.launch('bomb-squad');
    r.flow.back();
    expect(r.flow.step).toBe('matchSettings');
  });

  it('a rematch does not show the card again', () => {
    const r = flowRig(true);
    r.flow.launch('bomb-squad');
    r.flow.rulesDone();
    r.flow.matchFinished({
      gameId: 'bomb-squad' as GameId,
      placements: [{ playerIndex: 0, rank: 1, score: 1 }],
    } as never);
    expect(r.flow.step).toBe('results');
    r.flow.rematch();
    expect(r.flow.step).toBe('match');
  });
});
