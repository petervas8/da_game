/**
 * Entry point: creates the Phaser game (960x540, pixel art, WebGL with Canvas fallback), wires
 * input, audio, scaling and the flow, and exposes `window.__AA__` for tests (ARCHITECTURE 8).
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { flags } from '@/core/game/flags';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { bindFlowToGame } from '@/core/session/phaserBinding';
import { settings } from '@/core/settings';
import { initTouch, touchEnabled } from '@/core/touch';
import { OverlayScene, setupScreen, toggleFullscreen, ui } from '@/core/ui';
import { applyRenderZoom, bootRenderZoom } from '@/core/ui/screen';
import { allGameScenes } from '@/games/registry';
import { BootScene } from '@/scenes/BootScene';
import { DevLauncherScene } from '@/scenes/DevLauncherScene';
import { PreloadScene } from '@/scenes/PreloadScene';
import { SceneKeys } from '@/scenes/sceneKeys';
import { MENU_SCENE_CLASSES } from '@/scenes/menu/registry';
import { NextUpScene } from '@/scenes/NextUpScene';
import { PodiumScene } from '@/scenes/PodiumScene';
import { RulesCardScene } from '@/scenes/rules/RulesCardScene';
import { StandingsScene } from '@/scenes/StandingsScene';
import { TournamentSetupScene } from '@/scenes/TournamentSetupScene';

/**
 * Menu scenes (Title, MainMenu, GameSelect, Lobby, CharacterSelect, MatchSettings, Results, ...).
 * The menu task adds its scene classes here. Keys must come from `SceneKeys`; until a key is
 * registered, `flow` falls back to the DevLauncher.
 */
const MENU_SCENES: (new () => Phaser.Scene)[] = [
  ...MENU_SCENE_CLASSES,
  TournamentSetupScene,
  NextUpScene,
  RulesCardScene,
  StandingsScene,
  PodiumScene,
];

// Graphics: Pixel renders 960x540 as always. HD renders at a whole multiple and zooms every camera
// (applyRenderZoom), so game code still sees 960x540.
const zoom = bootRenderZoom();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * zoom,
  height: GAME_H * zoom,
  backgroundColor: '#18141f',
  pixelArt: true,
  roundPixels: true,
  // Hard-edged Graphics everywhere: SDF shapes would anti-alias circles and lines.
  render: { sdfShapes: false },
  scale: {
    mode: Phaser.Scale.FIT,
    // Fullscreen the #game element itself, so the HTML touch layer (its child) stays on screen.
    fullscreenTarget: 'game',
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W * zoom,
    height: GAME_H * zoom,
  },
  // Input and audio are our own services (core/input, core/audio), not Phaser's plugins.
  input: { keyboard: false, gamepad: false, mouse: true, touch: true },
  audio: { noAudio: true },
  banner: false,
  scene: [BootScene, PreloadScene, DevLauncherScene, ...MENU_SCENES, ...allGameScenes(), OverlayScene],
});

input.init(game);
audio.init();
if (flags.mute) audio.setMuted(true);
bindFlowToGame(game);
applyRenderZoom(game, zoom);
setupScreen(game);
initTouch(game);

// Browsers only start audio after a user gesture. Gamepad presses are not gestures, but trying
// costs nothing, so the first A/Start on a pad also asks.
const unlock = () => {
  audio.unlock();
  if (audio.unlocked) {
    window.removeEventListener('keydown', unlock);
    window.removeEventListener('pointerdown', unlock);
    game.events.off(Phaser.Core.Events.PRE_STEP, padUnlock);
  }
};
const padUnlock = () => {
  if (input.joinPresses().length > 0) unlock();
};
window.addEventListener('keydown', unlock);
window.addEventListener('pointerdown', unlock);
game.events.on(Phaser.Core.Events.PRE_STEP, padUnlock);

/** Key of the top-most running scene other than the overlay. */
function currentScene(): string {
  const scenes = game.scene.getScenes(true).filter((s) => s.sys.settings.key !== SceneKeys.Overlay);
  return scenes.length ? scenes[scenes.length - 1].sys.settings.key : '';
}

const aa = { input, session, flow, settings, audio, game, ui, flags, toggleFullscreen, touchEnabled, scene: currentScene };
(window as unknown as { __AA__: typeof aa }).__AA__ = aa;

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}
