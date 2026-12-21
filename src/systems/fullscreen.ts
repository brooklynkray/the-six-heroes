/**
 * Fullscreen on laptops, Android and iPad uses the browser Fullscreen API
 * (Phaser wraps it). iPhone Safari does not allow it for web pages, so there
 * we show a guide to "Add to Home Screen", which opens the game fullscreen as
 * an app (see the web manifest and apple-mobile-web-app tags in index.html).
 * Apps' built-in browsers (Instagram, TikTok...) can't do it at all, so there
 * we offer to open the game in the real browser. See ui/fullscreenGuide.ts.
 */
import type Phaser from 'phaser';
import { isStandalone } from './platform';
import { fullscreenHelp, showGuide } from '../ui/fullscreenGuide';

export { isStandalone };

export function canFullscreen(scene: Phaser.Scene): boolean {
  return scene.scale.fullscreen.available;
}

export function toggleFullscreen(scene: Phaser.Scene): void {
  if (!canFullscreen(scene)) return;
  if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
  else {
    scene.scale.startFullscreen();
    // landscape on phones and tablets, where the browser allows it
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o?.lock?.('landscape').catch(() => undefined);
  }
}

/** What the FULLSCREEN menu option does: go fullscreen, or show how to. */
export function fullscreenAction(scene: Phaser.Scene): void {
  const help = fullscreenHelp();
  if (help) showGuide(help);
  else toggleFullscreen(scene);
}

export function fullscreenLabel(scene: Phaser.Scene): string {
  if (isStandalone()) return 'FULLSCREEN: ON (APP)';
  const help = fullscreenHelp();
  if (help === 'inapp') return 'FULLSCREEN: OPEN IN BROWSER';
  if (help === 'iphone' || !canFullscreen(scene)) return 'FULLSCREEN: HOW TO';
  return scene.scale.isFullscreen ? 'FULLSCREEN: ON' : 'FULLSCREEN: OFF';
}

/**
 * On phones and tablets, go fullscreen on a tap (browsers only allow it in
 * response to a tap). Does nothing on computers, when already fullscreen,
 * when installed as a home-screen app, inside apps' built-in browsers, or
 * where fullscreen is unsupported. Call it from a 'pointerup' handler.
 */
export function autoFullscreen(scene: Phaser.Scene): void {
  if (!isTouchScreen() || isStandalone() || fullscreenHelp() || !canFullscreen(scene) || scene.scale.isFullscreen) return;
  toggleFullscreen(scene);
}

function isTouchScreen(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/** A one-line tip for the title screen, or null if fullscreen just works here. */
export function fullscreenTip(scene: Phaser.Scene): string | null {
  if (!isTouchScreen() || isStandalone()) return null;
  const help = fullscreenHelp();
  if (help === 'inapp') return 'TIP: OPEN IN YOUR BROWSER TO PLAY FULLSCREEN';
  if (help === 'iphone' || !canFullscreen(scene)) return 'TIP: ADD TO HOME SCREEN TO PLAY FULLSCREEN';
  return null;
}
