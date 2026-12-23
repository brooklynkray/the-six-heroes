/**
 * Friendly help for getting the game fullscreen on phones, drawn in HTML on
 * top of the game so the text is crisp and easy to read.
 *
 *  - In an app's built-in browser (Instagram, Facebook, TikTok...), which can
 *    never go fullscreen: one big button that opens the game in the real
 *    browser, plus "copy link" and "play here anyway".
 *  - In iPhone Safari, where Apple does not let web pages go fullscreen: a
 *    simple illustrated "Add to Home Screen" guide, shown once.
 *
 * Android phones and iPads need none of this: the first tap goes fullscreen.
 */
import { inAppBrowser, isIPhone, openInBrowserUrl, browserName, isStandalone } from '../systems/platform';

export type GuideKind = 'inapp' | 'iphone';

const SEEN_KEY = 'five-heroes-fullscreen-guide-v1';
let open: HTMLElement | null = null;
let closedWaiters: (() => void)[] = [];

const SHARE_ICON = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="#4aa3ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="#4aa3ff" stroke-width="2" stroke-linecap="round"/></svg>`;
const ADD_ICON = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;

function ua(): string {
  return navigator.userAgent;
}

/** Which guide (if any) this device should see when the game starts. */
export function guideNeeded(): GuideKind | null {
  if (inAppBrowser(ua())) return sessionStorage.getItem(SEEN_KEY) ? null : 'inapp';
  if (isIPhone(ua()) && !isStandalone()) return localStorage.getItem(SEEN_KEY) ? null : 'iphone';
  return null;
}

/** Which guide the "fullscreen" menu option should open instead of going fullscreen. */
export function fullscreenHelp(): GuideKind | null {
  if (inAppBrowser(ua())) return 'inapp';
  if (isIPhone(ua()) && !isStandalone()) return 'iphone';
  return null;
}

export function guideOpen(): boolean {
  return open !== null;
}

/** Resolves when no guide is showing. */
export function whenGuideClosed(): Promise<void> {
  if (!open) return Promise.resolve();
  return new Promise((r) => closedWaiters.push(r));
}

const CSS = `
.fh-guide { position: fixed; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center;
  background: rgba(5, 4, 12, 0.82); padding: max(env(safe-area-inset-top), 10px) max(env(safe-area-inset-right), 10px)
  max(env(safe-area-inset-bottom), 10px) max(env(safe-area-inset-left), 10px); box-sizing: border-box;
  font: bold 15px/1.35 ui-monospace, Menlo, Consolas, monospace; color: #e8eefc; text-align: center;
  -webkit-user-select: none; user-select: none; touch-action: manipulation; }
.fh-panel { background: #141633; border: 3px solid #f4c542; box-shadow: 0 0 0 3px #120c18, 0 10px 40px #000;
  padding: 14px 18px; max-width: 560px; width: 100%; max-height: 100%; overflow: auto; box-sizing: border-box; }
.fh-title { color: #ffd86a; font-size: 20px; letter-spacing: 1px; margin: 0 0 6px; text-shadow: 2px 2px 0 #5a2a10; }
.fh-text { margin: 6px 0; color: #bfe8ff; }
.fh-steps { text-align: left; margin: 10px auto; padding: 0; list-style: none; display: inline-block; }
.fh-steps li { display: flex; align-items: center; gap: 10px; margin: 8px 0; }
.fh-num { flex: none; width: 26px; height: 26px; border-radius: 50%; background: #f4c542; color: #141633;
  display: inline-flex; align-items: center; justify-content: center; }
.fh-icon { flex: none; display: inline-flex; background: #2b2f5c; border-radius: 6px; padding: 3px; }
.fh-buttons { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 12px; }
.fh-btn { font: inherit; font-size: 16px; padding: 12px 18px; min-height: 48px; border: 3px solid #120c18; cursor: pointer;
  background: #f4c542; color: #141633; box-shadow: inset 0 -4px 0 #c08a1e; }
.fh-btn.secondary { background: #2b2f5c; color: #e8eefc; box-shadow: inset 0 -4px 0 #1b1d3a; }
.fh-input { font: inherit; font-size: 22px; letter-spacing: 2px; text-align: center; width: 100%; max-width: 360px; box-sizing: border-box; padding: 10px 12px;
  border: 3px solid #f4c542; background: #0b0d26; color: #fff; text-transform: uppercase; -webkit-user-select: text; user-select: text; outline: none; }
.fh-small { font-size: 12px; color: #8fa2cc; margin-top: 10px; }
`;

export function ensureCss(): void {
  if (document.getElementById('fh-guide-css')) return;
  const s = document.createElement('style');
  s.id = 'fh-guide-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}

function close(kind: GuideKind): void {
  if (!open) return;
  open.remove();
  open = null;
  if (kind === 'iphone') localStorage.setItem(SEEN_KEY, '1');
  else sessionStorage.setItem(SEEN_KEY, '1');
  const w = closedWaiters;
  closedWaiters = [];
  w.forEach((f) => f());
}

/** The address of the game, and of the party if this is an invitation to one. */
function shareable(): string {
  const code = new URLSearchParams(location.search).get('join');
  return location.href.split(/[?#]/)[0] + (code ? `?join=${encodeURIComponent(code)}` : '');
}

function button(label: string, secondary: boolean, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = secondary ? 'fh-btn secondary' : 'fh-btn';
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

export function showGuide(kind: GuideKind): void {
  if (open) return;
  ensureCss();
  const root = document.createElement('div');
  root.className = 'fh-guide';
  root.setAttribute('role', 'dialog');
  // taps on the guide must not reach the game underneath
  for (const t of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup']) root.addEventListener(t, (e) => e.stopPropagation());
  const panel = document.createElement('div');
  panel.className = 'fh-panel';
  root.appendChild(panel);
  const buttons = document.createElement('div');
  buttons.className = 'fh-buttons';

  if (kind === 'inapp') {
    const app = inAppBrowser(ua()) ?? 'this app';
    const browser = browserName(ua(), navigator.maxTouchPoints);
    panel.innerHTML = `
      <p class="fh-title">PLAY IT FULL SCREEN</p>
      <p class="fh-text">You opened the game inside ${app}.<br>Its browser can't do full screen.</p>
      <p class="fh-text">Open it in ${browser} for the full game, with sound and full screen.</p>`;
    const url = openInBrowserUrl(location.href, ua(), navigator.maxTouchPoints);
    if (url) buttons.appendChild(button(`OPEN IN ${browser.toUpperCase()}`, false, () => (location.href = url)));
    const copy = button('COPY LINK', true, () => {
      void navigator.clipboard?.writeText(shareable()).then(
        () => (copy.textContent = 'LINK COPIED!'),
        () => (copy.textContent = 'COPY FAILED'),
      );
    });
    buttons.appendChild(copy);
    buttons.appendChild(button('PLAY HERE ANYWAY', true, () => close(kind)));
    panel.appendChild(buttons);
    const tip = document.createElement('p');
    tip.className = 'fh-small';
    tip.textContent = `If the button doesn't work: tap the ••• or share menu at the top or bottom of the screen, then "Open in ${browser === 'Safari' ? 'Safari' : 'browser'}".`;
    panel.appendChild(tip);
  } else {
    panel.innerHTML = `
      <p class="fh-title">PLAY IT FULL SCREEN</p>
      <p class="fh-text">On iPhone it takes one quick step, and you only do it once:</p>
      <ol class="fh-steps">
        <li><span class="fh-num">1</span><span>Tap the Share button</span><span class="fh-icon">${SHARE_ICON}</span><span>in Safari<br><small>(or tap ••• first)</small></span></li>
        <li><span class="fh-num">2</span><span>Tap</span><span class="fh-icon">${ADD_ICON}</span><span>"Add to Home Screen"</span></li>
        <li><span class="fh-num">3</span><span>Open THE SIX HEROES from your home screen. It plays full screen, like an app!</span></li>
      </ol>`;
    buttons.appendChild(button('PLAY NOW', false, () => close(kind)));
    panel.appendChild(buttons);
  }
  document.body.appendChild(root);
  open = root;
}
