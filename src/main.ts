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
import { ResultScene } from './scenes/ResultScene';
import { audio } from './audio/Audio';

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
  scene: [BootScene, TitleScene, SelectScene, GameScene, HudScene, PauseScene, ResultScene],
});

// Pause sound when the tab is hidden (phones, tab switches).
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.suspend();
  else audio.resume();
});

// Exposed for automated checks in a headless browser.
(window as unknown as { __game: Phaser.Game }).__game = game;
