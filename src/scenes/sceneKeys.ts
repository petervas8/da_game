/**
 * Every Phaser scene key used by the shell. `flow` starts scenes only through these keys.
 *
 * The menu scenes (Title ... Credits) are built by a later task. Until a key is registered with the
 * game, the flow binding falls back to the DevLauncher instead of crashing (see
 * `src/core/session/phaserBinding.ts`).
 */
export const SceneKeys = {
  Boot: 'Boot',
  Preload: 'Preload',
  /** Always-on-top scene for transitions and toasts. */
  Overlay: 'Overlay',
  DevLauncher: 'DevLauncher',
  Title: 'Title',
  MainMenu: 'MainMenu',
  GameSelect: 'GameSelect',
  Lobby: 'Lobby',
  CharacterSelect: 'CharacterSelect',
  MatchSettings: 'MatchSettings',
  /** Rules card shown before the first level of a match. */
  Rules: 'Rules',
  Results: 'Results',
  TournamentSetup: 'TournamentSetup',
  NextUp: 'NextUp',
  TournamentStandings: 'TournamentStandings',
  TournamentPodium: 'TournamentPodium',
  Gallery: 'Gallery',
  Settings: 'Settings',
  Controls: 'Controls',
  Credits: 'Credits',
} as const;

export type SceneKey = (typeof SceneKeys)[keyof typeof SceneKeys];

/** Menu scenes that the menu task will create. */
export const MENU_SCENE_KEYS: readonly string[] = [
  SceneKeys.Title,
  SceneKeys.MainMenu,
  SceneKeys.GameSelect,
  SceneKeys.Lobby,
  SceneKeys.CharacterSelect,
  SceneKeys.MatchSettings,
  SceneKeys.Rules,
  SceneKeys.Results,
  SceneKeys.TournamentSetup,
  SceneKeys.NextUp,
  SceneKeys.TournamentStandings,
  SceneKeys.TournamentPodium,
  SceneKeys.Gallery,
  SceneKeys.Settings,
  SceneKeys.Controls,
  SceneKeys.Credits,
];
