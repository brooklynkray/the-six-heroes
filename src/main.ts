/**
 * Entry point. A fixed 640x360 canvas scaled to fit any screen (FIT keeps the
 * 16:9 frame and letterboxes the rest), pixel-art filtering, arcade physics.
 */
import Phaser from 'phaser';
import { VIEW_W, VIEW_H, PHYSICS } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { SelectScene } from './scenes/SelectScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { PauseScene } from './scenes/PauseScene';
import { EndingScene } from './scenes/EndingScene';
import { ResultScene } from './scenes/ResultScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { ComicScene } from './scenes/ComicScene';
import { MovieScene } from './scenes/MovieScene';
import { ShopScene } from './scenes/ShopScene';
import { PartyScene } from './scenes/PartyScene';
import { PartyResultScene } from './scenes/PartyResultScene';
import { StoryScene } from './scenes/StoryScene';
import { audio } from './audio/Audio';
import { Party } from './net/party';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W,
  height: VIEW_H,
  backgroundColor: '#0b0d26',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    fullscreenTarget: 'app',
  },
  input: { gamepad: true, activePointers: 5 },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: PHYSICS.gravity }, tileBias: 20, debug: new URLSearchParams(location.search).has('debug') },
  },
  scene: [BootScene, MovieScene, TitleScene, SelectScene, LevelSelectScene, ShopScene, StoryScene, GameScene, HudScene, ComicScene, PauseScene, EndingScene, ResultScene, PartyScene, PartyResultScene],
});

// Sound starts on the first tap, click or key press (browsers require one).
audio.installUnlockListeners();

// Pause sound when the tab is hidden (phones, tab switches).
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.suspend();
  else audio.resume();
});

// Phones report their new size late after going fullscreen or rotating, so
// measure again a few times; otherwise the game can be sized for the old
// screen and have its top cut off.
const remeasure = () => {
  for (const ms of [50, 250, 600, 1200]) window.setTimeout(() => game.scale.refresh(), ms);
};
document.addEventListener('fullscreenchange', remeasure);
document.addEventListener('webkitfullscreenchange', remeasure);
window.addEventListener('orientationchange', remeasure);
window.addEventListener('resize', remeasure);
window.visualViewport?.addEventListener('resize', remeasure);

// Exposed for automated checks in a headless browser.
(window as unknown as { __game: Phaser.Game; __audio: typeof audio }).__game = game;
(window as unknown as { __party: () => Party | null }).__party = () => Party.current;
(window as unknown as { __audio: typeof audio }).__audio = audio;
