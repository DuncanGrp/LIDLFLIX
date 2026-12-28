export type IOSInAppBrowserName =
  | 'WhatsApp'
  | 'Instagram'
  | 'Messenger'
  | 'Facebook'
  | 'Snapchat'
  | 'TikTok'
  | 'Telegram'
  | 'X'
  | 'LinkedIn'
  | 'WeChat'
  | 'Line'
  | 'Google App'
  | 'In-app browser';

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent with touch support.
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}

/**
 * Detects iOS WebViews used by social apps (WhatsApp, Instagram, Messenger, ...),
 * where autoplay and embedded third-party players are heavily restricted.
 * Returns null in regular Safari and on desktop/Android browsers.
 */
export function detectIOSInAppBrowser(): IOSInAppBrowserName | null {
  if (!isIOSDevice()) return null;
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';

  const signatureChecks: Array<[RegExp, IOSInAppBrowserName]> = [
    [/Messenger/i, 'Messenger'],
    [/Instagram/i, 'Instagram'],
    [/WhatsApp/i, 'WhatsApp'],
    [/FBAN|FBAV|FB_IAB/i, 'Facebook'],
    [/Snapchat/i, 'Snapchat'],
    [/TikTok|musical_ly|BytedanceWebview|Trill/i, 'TikTok'],
    [/Telegram/i, 'Telegram'],
    [/Twitter/i, 'X'],
    [/LinkedInApp/i, 'LinkedIn'],
    [/MicroMessenger/i, 'WeChat'],
    [/\bLine\//i, 'Line'],
    [/\bGSA\//i, 'Google App'],
  ];

  for (const [pattern, name] of signatureChecks) {
    if (pattern.test(ua)) return name;
  }

  // Generic iOS WKWebView: WebKit + Mobile token but no Safari/ token and not a known standalone browser.
  if (
    /AppleWebKit/i.test(ua) &&
    /Mobile\//i.test(ua) &&
    !/Safari\//i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  ) {
    return 'In-app browser';
  }

  return null;
}
