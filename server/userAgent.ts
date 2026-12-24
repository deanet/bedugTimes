export interface ParsedAgent {
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot';
}

function cleanVersion(raw: string | undefined): string {
  if (!raw) return '';
  return raw.replace(/_/g, '.').split('.').slice(0, 2).join('.');
}

export function parseUserAgent(
  uaRaw: string | undefined,
  chPlatformRaw?: string | undefined
): ParsedAgent {
  const ua = (uaRaw || '').slice(0, 512);
  const chPlatform = (chPlatformRaw || '').replace(/"/g, '').trim();

  // Bot detection
  if (/bot|crawler|spider|curl|wget|python-requests|headless/i.test(ua)) {
    return {
      browser: 'Bot / CLI',
      browserVersion: '',
      os: 'Otomatis',
      osVersion: '',
      deviceType: 'Bot',
    };
  }

  // Device type
  let deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot' = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android|Windows Phone/i.test(ua)) {
    deviceType = 'Mobile';
  }

  // OS detection
  let os = 'Tidak diketahui';
  let osVersion = '';

  if (/iPhone|iPad|iPod/i.test(ua)) {
    os = /iPad/i.test(ua) ? 'iPadOS' : 'iOS';
    osVersion = cleanVersion(ua.match(/OS (\d+[_\d]*)/i)?.[1]);
  } else if (/Android/i.test(ua)) {
    os = 'Android';
    osVersion = cleanVersion(ua.match(/Android\s+([\d.]+)/i)?.[1]);
  } else if (/Mac OS X|Macintosh/i.test(ua) || chPlatform.toLowerCase() === 'macos') {
    os = 'macOS';
    osVersion = cleanVersion(ua.match(/Mac OS X\s+([\d_]+)/i)?.[1]);
  } else if (/Windows NT/i.test(ua) || chPlatform.toLowerCase() === 'windows') {
    os = 'Windows';
    const nt = ua.match(/Windows NT\s+([\d.]+)/i)?.[1];
    if (nt === '10.0') osVersion = '10/11';
    else if (nt === '6.3') osVersion = '8.1';
    else if (nt === '6.2') osVersion = '8';
    else if (nt === '6.1') osVersion = '7';
    else osVersion = cleanVersion(nt);
  } else if (/CrOS/i.test(ua) || chPlatform.toLowerCase() === 'chrome os') {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua) || chPlatform.toLowerCase() === 'linux') {
    os = 'Linux';
  }

  // Browser detection (order matters)
  let browser = 'Lainnya';
  let browserVersion = '';

  if (/EdgA?\/([\d.]+)/i.test(ua)) {
    browser = 'Edge';
    browserVersion = cleanVersion(ua.match(/EdgA?\/([\d.]+)/i)?.[1]);
  } else if (/OPR\/([\d.]+)/i.test(ua) || /Opera\/([\d.]+)/i.test(ua)) {
    browser = 'Opera';
    browserVersion = cleanVersion((ua.match(/OPR\/([\d.]+)/i) || ua.match(/Opera\/([\d.]+)/i))?.[1]);
  } else if (/SamsungBrowser\/([\d.]+)/i.test(ua)) {
    browser = 'Samsung Internet';
    browserVersion = cleanVersion(ua.match(/SamsungBrowser\/([\d.]+)/i)?.[1]);
  } else if (/Firefox\/([\d.]+)/i.test(ua) || /FxiOS\/([\d.]+)/i.test(ua)) {
    browser = 'Firefox';
    browserVersion = cleanVersion((ua.match(/Firefox\/([\d.]+)/i) || ua.match(/FxiOS\/([\d.]+)/i))?.[1]);
  } else if (/Brave/i.test(ua)) {
    browser = 'Brave';
    browserVersion = cleanVersion(ua.match(/Chrome\/([\d.]+)/i)?.[1]);
  } else if (/Arc\//i.test(ua)) {
    browser = 'Arc';
    browserVersion = cleanVersion(ua.match(/Chrome\/([\d.]+)/i)?.[1]);
  } else if (/CriOS\/([\d.]+)/i.test(ua)) {
    browser = 'Chrome';
    browserVersion = cleanVersion(ua.match(/CriOS\/([\d.]+)/i)?.[1]);
  } else if (/Chrome\/([\d.]+)/i.test(ua) && !/Chromium/i.test(ua)) {
    browser = 'Chrome';
    browserVersion = cleanVersion(ua.match(/Chrome\/([\d.]+)/i)?.[1]);
  } else if (/Version\/([\d.]+).*Safari/i.test(ua)) {
    browser = 'Safari';
    browserVersion = cleanVersion(ua.match(/Version\/([\d.]+)/i)?.[1]);
  } else if (/Safari\//i.test(ua)) {
    browser = 'Safari';
  }

  return { browser, browserVersion, os, osVersion, deviceType };
}
