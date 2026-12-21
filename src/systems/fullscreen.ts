/**
 * Fullscreen on laptops, Android and iPad uses the browser Fullscreen API
 * (Phaser wraps it). iPhone Safari does not allow it for web pages, so there
 * we suggest "Add to Home Screen", which opens the game fullscreen as an app
 * (see the web manifest and apple-mobile-web-app meta tags in index.html).
 */
import type Phaser from 'phaser';

export function canFullscreen(scene: Phaser.Scene): boolean {
  return scene.scale.fullscreen.available;
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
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

export function fullscreenLabel(scene: Phaser.Scene): string {
  if (isStandalone()) return 'FULLSCREEN: ON (APP)';
  if (!canFullscreen(scene)) return 'FULLSCREEN: ADD TO HOME SCREEN';
  return scene.scale.isFullscreen ? 'FULLSCREEN: ON' : 'FULLSCREEN: OFF';
}
