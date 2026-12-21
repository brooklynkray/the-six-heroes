/**
 * What kind of phone and browser the game is running in, so we can help
 * people get to fullscreen. Pure functions of the user agent, for testing.
 */

/** Apps that open links in their own built-in browser, which cannot go fullscreen. */
const IN_APP: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, 'Facebook'],
  [/Messenger|MESSENGER/, 'Messenger'],
  [/musical_ly|BytedanceWebview|TikTok|ByteLocale/i, 'TikTok'],
  [/Snapchat/i, 'Snapchat'],
  [/WhatsApp/i, 'WhatsApp'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/\bLine\//, 'LINE'],
  [/Twitter|TwitterAndroid/i, 'X'],
  [/GSA\//, 'the Google app'],
];

export function inAppBrowser(ua: string): string | null {
  for (const [re, name] of IN_APP) if (re.test(ua)) return name;
  // Android WebViews mark themselves with "; wv)"
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return 'this app';
  return null;
}

export function isIPhone(ua: string): boolean {
  return /iPhone|iPod/.test(ua);
}

/** iPads from iPadOS 13 on pretend to be Macs, but have touch. */
export function isIPad(ua: string, maxTouchPoints: number): boolean {
  return /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}

export function isAndroid(ua: string): boolean {
  return /Android/.test(ua);
}

/**
 * A link that leaves an in-app browser for the real one:
 * Safari on iPhone/iPad (iOS 17 and newer), the default browser on Android.
 */
export function openInBrowserUrl(href: string, ua: string, maxTouchPoints = 0): string | null {
  const u = new URL(href);
  if (isIPhone(ua) || isIPad(ua, maxTouchPoints)) return `x-safari-${u.protocol.replace(':', '')}://${u.host}${u.pathname}${u.search}`;
  if (isAndroid(ua)) return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(':', '')};action=android.intent.action.VIEW;end`;
  return null;
}

/** The name of the real browser to suggest. */
export function browserName(ua: string, maxTouchPoints = 0): string {
  return isIPhone(ua) || isIPad(ua, maxTouchPoints) ? 'Safari' : 'your browser';
}

/** Running from the home screen as an app (already fullscreen). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}
