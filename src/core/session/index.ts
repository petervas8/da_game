/**
 * Session and flow singletons, wired to input, settings and the game catalog.
 * `import { session, flow } from '@/core/session'`.
 */
import type { GameId, SettingValue } from '@/core/contracts';
import { getGameDef } from '@/core/game/catalog';
import { flags } from '@/core/game/flags';
import { registerStrings, t } from '@/core/i18n';
import { input } from '@/core/input';
import { challengeStartLevel, DEFAULT_CHALLENGE, progress, withStartLevel } from '@/core/progress';
import { Rng } from '@/core/rng';
import { shouldShowRules } from '@/scenes/rules/logic';
import { settings } from '@/core/settings';
import { CHARACTER_IDS } from '@/data/characters';
import { Flow } from './flow';
import { Session } from './session';

export { Session, DEFAULT_PICKS, VARIANT_COUNT } from './session';
export type { SessionDeps } from './session';
export { Flow, STEP_SCENES } from './flow';
export type { FlowDeps, FlowStep, ResultsData } from './flow';

registerStrings('heat', {
  duel: 'Duel {n} of {m}',
  match: 'Match {n} of {m}',
  semi: 'Semi-final {n}',
  third: 'Third-place duel',
  final: 'Final',
  wins: '{n} wins',
  wins_one: '1 win',
});

// Seeds: `?seed=` makes the whole sequence repeatable; otherwise each page load differs.
// Math.random/Date.now are fine here: this is shell code, not a sim.
const seedRng = new Rng(flags.seed ?? ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0));
const botRng = new Rng((flags.seed ?? Date.now()) + 7919);

export const session: Session = new Session({
  sample: (id) => input.sample(id),
  characterIds: CHARACTER_IDS,
  getLastCharacter: (deviceId) => settings.get('lastCharacterByDevice')[deviceId],
  setLastCharacter: (deviceId, id) => {
    const map = settings.get('lastCharacterByDevice');
    if (map[deviceId] === id) return;
    map[deviceId] = id;
    settings.set('lastCharacterByDevice', map);
  },
  random: () => botRng.next(),
});

let startSceneImpl: (key: string, data?: object) => void = (key) => {
  console.warn(`[flow] no scene binding yet, cannot start ${key}`);
};

/** Called once by the Phaser binding (see phaserBinding.ts). Tests inject their own via `new Flow`. */
export function setFlowSceneStarter(fn: (key: string, data?: object) => void): void {
  startSceneImpl = fn;
}

export const flow: Flow = new Flow({
  session,
  getDef: (id: GameId) => getGameDef(id),
  startScene: (key, data) => startSceneImpl(key, data),
  nextSeed: () => seedRng.int(0x7fffffff),
  // The ladder start level is filled in here, not saved: Quick Play defaults to the level after the
  // last one finished; a tournament uses its Challenge (src/core/progress, UPDATE_2 section 1).
  loadMatchSettings: (id) => {
    const def = getGameDef(id);
    const saved = settings.get('lastMatchSettings')[id] ?? {};
    const ladder = def.ladder ?? [];
    const start = flow.mode === 'tournament'
      ? challengeStartLevel(ladder.length, flow.tournamentSetup.challenge ?? DEFAULT_CHALLENGE)
      : progress.defaultStartLevel(id, ladder);
    return withStartLevel(def, saved, start);
  },
  saveMatchSettings: (id: GameId, s: Record<string, SettingValue>) => {
    const all = settings.get('lastMatchSettings');
    all[id] = s;
    settings.set('lastMatchSettings', all);
  },
  text: t,
  shouldShowRules: (id) =>
    shouldShowRules({
      mode: settings.get('rulesCard'),
      hasHowTo: !!getGameDef(id).howTo,
      seen: settings.get('rulesSeen'),
      gameId: id,
      fast: flags.fast,
    }),
  markRulesSeen: (id) => {
    const seen = settings.get('rulesSeen');
    if (seen[id]) return;
    seen[id] = true;
    settings.set('rulesSeen', seen);
  },
});

// Seats follow their controller: unplugging marks the seat disconnected (MatchScene auto-pauses).
input.on('disconnected', (id) => session.setConnected(id, false));
input.on('connected', (id) => session.setConnected(id, true));
