import { describe, it, expect } from 'vitest';
import { inAppBrowser, isIPhone, isIPad, openInBrowserUrl, browserName } from '../src/systems/platform';

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.2.29.97',
  iphoneFacebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0.0.0]',
  ipadSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  androidTikTok: 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36 musical_ly_2023405030',
  androidWebView: 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36',
};

describe('platform detection', () => {
  it('spots in-app browsers', () => {
    expect(inAppBrowser(UA.iphoneInstagram)).toBe('Instagram');
    expect(inAppBrowser(UA.iphoneFacebook)).toBe('Facebook');
    expect(inAppBrowser(UA.androidTikTok)).toBe('TikTok');
    expect(inAppBrowser(UA.androidWebView)).toBe('this app');
  });
  it('leaves real browsers alone', () => {
    expect(inAppBrowser(UA.iphoneSafari)).toBeNull();
    expect(inAppBrowser(UA.androidChrome)).toBeNull();
    expect(inAppBrowser(UA.ipadSafari)).toBeNull();
  });
  it('tells iPhones from iPads', () => {
    expect(isIPhone(UA.iphoneSafari)).toBe(true);
    expect(isIPhone(UA.ipadSafari)).toBe(false);
    expect(isIPad(UA.ipadSafari, 5)).toBe(true);
    expect(isIPad(UA.ipadSafari, 0)).toBe(false); // a real Mac
  });
  it('builds links that leave the in-app browser', () => {
    const href = 'https://brooklynkray.github.io/the-five-heroes/';
    expect(openInBrowserUrl(href, UA.iphoneInstagram)).toBe('x-safari-https://brooklynkray.github.io/the-five-heroes/');
    expect(openInBrowserUrl(href, UA.androidTikTok)).toBe('intent://brooklynkray.github.io/the-five-heroes/#Intent;scheme=https;action=android.intent.action.VIEW;end');
    expect(browserName(UA.iphoneInstagram)).toBe('Safari');
    expect(browserName(UA.androidTikTok)).toBe('your browser');
  });
});
