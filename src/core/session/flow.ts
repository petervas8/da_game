/**
 * The flow between screens: Main Menu -> Game Select -> Lobby -> Character Select -> Match Settings
 * -> Gameplay (or a series of heats) -> Results -> Rematch or Return.
 *
 * Pure state machine. Scene changes go through the injected `startScene(key, data)`, so tests run
 * without Phaser. The Phaser binding (transitions, missing-scene fallback) is `./phaserBinding.ts`.
 */
import type {
  GameId,
  MatchConfig,
  MatchResult,
  MinigameDef,
  PlayerSlot,
  SettingValue,
} from '@/core/contracts';
import { resolveSettings } from '@/core/game/catalog';
import {
  buildSchedule,
  defaultTournamentSetup,
  Tournament,
  type TournamentSetup,
} from '@/core/tournament/tournament';
import { createHeatSchedule, needsHeats, type HeatRecord, type HeatSchedule, type HeatStats } from '@/core/tournament/heats';
import { SceneKeys } from '@/scenes/sceneKeys';
import type { Session } from './session';

export type FlowStep =
  | 'title'
  | 'mainMenu'
  | 'gameSelect'
  | 'lobby'
  | 'characterSelect'
  | 'matchSettings'
  | 'rules'
  | 'match'
  | 'results'
  | 'tournamentSetup'
  | 'tournamentNextUp'
  | 'tournamentStandings'
  | 'tournamentPodium';

export const STEP_SCENES: Record<Exclude<FlowStep, 'match'>, string> = {
  title: SceneKeys.Title,
  mainMenu: SceneKeys.MainMenu,
  gameSelect: SceneKeys.GameSelect,
  lobby: SceneKeys.Lobby,
  characterSelect: SceneKeys.CharacterSelect,
  matchSettings: SceneKeys.MatchSettings,
  rules: SceneKeys.Rules,
  results: SceneKeys.Results,
  tournamentSetup: SceneKeys.TournamentSetup,
  tournamentNextUp: SceneKeys.NextUp,
  tournamentStandings: SceneKeys.TournamentStandings,
  tournamentPodium: SceneKeys.TournamentPodium,
};

/** Data handed to the Results scene. */
export interface ResultsData {
  result: MatchResult;
  /** Config of the last match played (for a heat series: the last heat). */
  config: MatchConfig;
  /** Every seat of the session at the end, including players who sat out a heat. */
  seats: PlayerSlot[];
  mode: 'quickplay' | 'tournament';
  /** Present when the game was played as heats. */
  heats?: { kind: 'round-robin' | 'bracket'; records: HeatRecord[]; labels: string[] };
}

export interface FlowDeps {
  session: Session;
  getDef(id: GameId): MinigameDef;
  startScene(key: string, data?: object): void;
  /** Seed for the next match. Deterministic when `?seed=` is set. */
  nextSeed(): number;
  loadMatchSettings?(id: GameId): Record<string, SettingValue> | undefined;
  saveMatchSettings?(id: GameId, settings: Record<string, SettingValue>): void;
  /** True when the rules card should show before this game's first level. Omitted = never. */
  shouldShowRules?(id: GameId): boolean;
  /** The card was shown once (for the "first time" setting). */
  markRulesSeen?(id: GameId): void;
  /** Turns an i18n key into text (heat labels and details). Defaults to returning the key. */
  text?(key: string, params?: Record<string, string | number>): string;
}

export type FlowListener = (step: FlowStep) => void;

const BACK: Partial<Record<FlowStep, Exclude<FlowStep, 'match'>>> = {
  mainMenu: 'title',
  gameSelect: 'mainMenu',
  characterSelect: 'lobby',
  matchSettings: 'characterSelect',
  results: 'gameSelect',
  tournamentSetup: 'mainMenu',
};

export class Flow {
  mode: 'quickplay' | 'tournament' = 'quickplay';
  gameId: GameId | null = null;
  step: FlowStep = 'title';
  /** Resolved settings of the current or last match. */
  matchSettings: Record<string, SettingValue> | null = null;
  /** Config of the match being played (or last played). */
  currentConfig: MatchConfig | null = null;
  lastResult: MatchResult | null = null;
  /** Active heat series, if the current game needs one. */
  schedule: HeatSchedule | null = null;
  /** Party Tournament: the run in progress, and the setup the player chose (kept between runs). */
  tournament: Tournament | null = null;
  tournamentSetup: TournamentSetup = defaultTournamentSetup();

  private readonly listeners = new Set<FlowListener>();

  constructor(private readonly deps: FlowDeps) {}

  get session(): Session {
    return this.deps.session;
  }

  // ---- menu steps --------------------------------------------------------

  toTitle(): void {
    this.reset();
    this.go('title');
  }

  toMainMenu(): void {
    this.reset();
    this.go('mainMenu');
  }

  startQuickPlay(): void {
    this.mode = 'quickplay';
    this.go('gameSelect');
  }

  startTournament(): void {
    this.mode = 'tournament';
    this.tournament = null;
    this.gameId = null;
    this.go('tournamentSetup');
  }

  /** The Lobby's rules: the chosen game, or for a tournament any game (2-4 players, CPUs allowed). */
  lobbyDef(): MinigameDef {
    if (this.mode !== 'tournament') return this.deps.getDef(this.gameId ?? 'bomb-squad');
    const first = this.deps.getDef(this.tournamentSetup.games[0] ?? 'bomb-squad');
    return {
      ...first,
      title: this.text('menu.tournament'),
      minPlayers: 2,
      maxPlayers: 4,
      supportsBots: true,
      kind: 'versus',
    };
  }

  /** Setup screen done: seats and heroes are picked once, then the games start. */
  tournamentSetupDone(setup: TournamentSetup): void {
    this.tournamentSetup = { ...setup, games: setup.games.slice() };
    this.go('lobby');
  }

  chooseGame(id: GameId): void {
    this.deps.getDef(id); // throws early on an unknown id
    this.gameId = id;
    this.go('lobby');
  }

  lobbyDone(): void {
    if (this.tournamentFromResults()) return;
    this.go('characterSelect');
  }

  charactersDone(): void {
    if (this.tournamentFromResults()) return;
    if (this.mode === 'tournament') this.beginTournament();
    else this.go('matchSettings');
  }

  /** Last-used settings for a game (or its defaults), resolved against the game's SettingDefs. */
  matchSettingsFor(id: GameId): Record<string, SettingValue> {
    return resolveSettings(this.deps.getDef(id), this.deps.loadMatchSettings?.(id));
  }

  settingsDone(settings?: Record<string, SettingValue>): void {
    const id = this.requireGame();
    const def = this.deps.getDef(id);
    const resolved = resolveSettings(def, settings ?? this.deps.loadMatchSettings?.(id));
    this.deps.saveMatchSettings?.(id, resolved);
    this.matchSettings = resolved;
    this.beginSeries();
  }

  /** Dev and test shortcut: skip the menus and start a game with the current seats. */
  launch(id: GameId, settings?: Record<string, SettingValue>): void {
    this.mode = 'quickplay';
    this.gameId = id;
    this.settingsDone(settings);
  }

  // ---- match ----------------------------------------------------------

  /** Called by MatchScene once a match is over (or quit). */
  matchFinished(result: MatchResult): void {
    if (this.step !== 'match') return; // ignore late or duplicate calls
    if (result.aborted) {
      this.schedule = null;
      this.lastResult = result;
      this.toMainMenu();
      return;
    }
    if (this.schedule) {
      this.schedule.record(result);
      if (!this.schedule.done) {
        this.startHeat();
        return;
      }
      const merged = this.schedule.merge(result.gameId, (s) => this.heatDetail(s));
      this.finishSeries(merged);
      return;
    }
    this.finishSeries(result);
  }

  /** Same game, seats, heroes and settings; new seed. In a tournament, A on Results goes on. */
  rematch(): void {
    if (this.tournamentFromResults()) return;
    if (!this.gameId || !this.matchSettings) return;
    this.beginSeries(false); // same players, they just read the card
  }

  /** Rules card: everyone is ready (or someone skipped it). Starts the match. */
  rulesDone(): void {
    if (this.step !== 'rules') return;
    this.deps.markRulesSeen?.(this.requireGame());
    this.runSeries();
  }

  /** One step back in the menu flow. No effect during a match or on the title. */
  back(): void {
    if (this.tournamentFromResults()) return;
    if (this.step === 'rules') {
      this.go(this.mode === 'tournament' ? 'tournamentNextUp' : 'matchSettings');
      return;
    }
    if (this.step === 'lobby') {
      this.go(this.mode === 'tournament' ? 'tournamentSetup' : 'gameSelect');
      return;
    }
    const prev = BACK[this.step];
    if (!prev) return;
    if (prev === 'mainMenu' || prev === 'title') this.reset();
    this.go(prev);
  }

  // ---- tournament --------------------------------------------------------

  /** Start a fresh run with the current seats (also used by "Rematch tournament"). */
  beginTournament(): void {
    while (this.session.size < 2 && this.session.addBot(2)) { /* CPU rivals fill at least one seat */ }
    const games = buildSchedule(this.tournamentSetup, this.deps.nextSeed());
    this.tournament = new Tournament(this.session.seats.map((s) => s.index), games, this.tournamentSetup);
    this.mode = 'tournament';
    this.schedule = null;
    this.go('tournamentNextUp');
  }

  /** Next Up: A. Plays the current game with its last-used settings. */
  tournamentPlay(): void {
    const id = this.tournament?.currentGame;
    if (!id || this.step !== 'tournamentNextUp') return;
    this.gameId = id;
    this.matchSettings = this.matchSettingsFor(id);
    this.beginSeries();
  }

  /** Results -> Standings. */
  tournamentContinue(): void {
    if (this.step !== 'results' || !this.tournament) return;
    this.go('tournamentStandings');
  }

  /** Standings -> next card, or the podium after the last game. */
  tournamentAdvance(): void {
    if (this.step !== 'tournamentStandings' || !this.tournament) return;
    this.go(this.tournament.done ? 'tournamentPodium' : 'tournamentNextUp');
  }

  /** Podium: play the same setup again with the same seats and heroes. */
  rematchTournament(): void {
    if (this.step === 'tournamentPodium') this.beginTournament();
  }

  /** Leave a tournament for the main menu. */
  quitTournament(): void {
    this.toMainMenu();
  }

  onChange(cb: FlowListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  // ---- internals -------------------------------------------------------

  private requireGame(): GameId {
    if (!this.gameId) throw new Error('[flow] no game chosen');
    return this.gameId;
  }

  private reset(): void {
    this.schedule = null;
    this.currentConfig = null;
    this.tournament = null;
  }

  /** On Results in a tournament every button means "continue to the standings". */
  private tournamentFromResults(): boolean {
    if (this.mode !== 'tournament' || this.step !== 'results') return false;
    this.tournamentContinue();
    return true;
  }

  private text(key: string, params?: Record<string, string | number>): string {
    return this.deps.text ? this.deps.text(key, params) : key;
  }

  private heatDetail(s: HeatStats): string {
    return this.text(s.wins === 1 ? 'heat.wins_one' : 'heat.wins', { n: s.wins });
  }

  /** Shows the rules card first when the setting says so, then plays. */
  private beginSeries(withRules = true): void {
    const id = this.requireGame();
    if (withRules && this.deps.shouldShowRules?.(id)) {
      this.go('rules', { gameId: id });
      return;
    }
    this.runSeries();
  }

  private runSeries(): void {
    const id = this.requireGame();
    const def = this.deps.getDef(id);
    const seats = this.session.snapshot();
    this.schedule = needsHeats(seats.length, def.maxPlayers)
      ? createHeatSchedule(seats.map((s) => s.index), def.maxPlayers)
      : null;
    if (this.schedule) this.startHeat();
    else this.startMatch(seats);
  }

  private startHeat(): void {
    const heat = this.schedule!.current()!;
    const seats = this.session.snapshot().filter((s) => heat.players.includes(s.index));
    this.startMatch(seats, this.text(heat.labelKey, heat.labelParams));
  }

  private startMatch(players: PlayerSlot[], heatLabel?: string): void {
    const id = this.requireGame();
    const def = this.deps.getDef(id);
    const config: MatchConfig = {
      gameId: id,
      players,
      settings: { ...(this.matchSettings ?? resolveSettings(def)) },
      seed: this.deps.nextSeed(),
      context: this.mode,
    };
    if (heatLabel) config.heatLabel = heatLabel;
    this.currentConfig = config;
    this.step = 'match';
    this.emit();
    this.deps.startScene(def.sceneKey, config);
  }

  private finishSeries(result: MatchResult): void {
    if (this.mode === 'tournament') this.tournament?.record(result);
    this.showResults(result);
  }

  private showResults(result: MatchResult): void {
    this.lastResult = result;
    const data: ResultsData = {
      result,
      config: this.currentConfig!,
      seats: this.session.snapshot(),
      mode: this.mode,
    };
    if (this.schedule) {
      data.heats = {
        kind: this.schedule.kind,
        records: this.schedule.records.slice(),
        labels: this.schedule.records.map((r) => this.text(r.heat.labelKey, r.heat.labelParams)),
      };
    }
    this.go('results', data);
  }

  private go(step: Exclude<FlowStep, 'match'>, data?: object): void {
    this.step = step;
    this.emit();
    this.deps.startScene(STEP_SCENES[step], data ?? {});
  }

  private emit(): void {
    for (const cb of [...this.listeners]) cb(this.step);
  }
}
