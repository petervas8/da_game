/**
 * Every menu scene class, registered with the game in `src/main.ts` (MENU_SCENES).
 * Tournament scenes are a later task and are not listed here.
 */
import { CharacterSelectScene } from '../CharacterSelectScene';
import { MatchSettingsScene } from '../MatchSettingsScene';
import { ResultsScene } from '../ResultsScene';
import { SettingsScene } from '../SettingsScene';
import { GalleryScene } from '../GalleryScene';
import { CreditsScene } from '../CreditsScene';
import { ControlsScene } from '../ControlsScene';
import type * as Phaser from 'phaser';
import { GameSelectScene } from '../GameSelectScene';
import { LobbyScene } from '../LobbyScene';
import { MainMenuScene } from '../MainMenuScene';
import { TitleScene } from '../TitleScene';

export const MENU_SCENE_CLASSES: (new () => Phaser.Scene)[] = [
  TitleScene,
  MainMenuScene,
  GameSelectScene,
  LobbyScene,
  CharacterSelectScene,
  MatchSettingsScene,
  ResultsScene,
  SettingsScene,
  GalleryScene,
  CreditsScene,
  ControlsScene,
];
