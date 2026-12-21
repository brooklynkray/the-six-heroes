/** Which kind of controller the player is using (no Phaser, so tests can load it). */
export type InputMode = 'keys' | 'touch' | 'pad';

let mode: InputMode | null = null;

export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
}

/** The kind of controller used most recently, for on-screen hints. */
export function inputMode(): InputMode {
  return mode ?? (isTouchDevice() ? 'touch' : 'keys');
}

export function setInputMode(m: InputMode): void {
  mode = m;
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => setInputMode('keys'), true);
  window.addEventListener('touchstart', () => setInputMode('touch'), { capture: true, passive: true });
}
