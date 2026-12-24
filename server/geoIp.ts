import net from 'node:net';

export interface GeoIpInfo {
  country: string;
  countryCode: string;
  region: string;
  city: string;
  isp: string;
}

const REGION_NAMES = new Intl.DisplayNames(['id'], { type: 'region' });
const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GEO_CACHE_MAX_SIZE = 1000;

interface CacheEntry {
  info: GeoIpInfo;
  expiresAt: number;
}

const geoCache = new Map<string, CacheEntry>();

export function normalizeIp(raw: string | undefined): string {
  if (!raw) return '127.0.0.1';
  const first = raw.split(',')[0]?.trim() || '';
  const cleaned = first.replace(/^::ffff:/i, '').replace(/^\[|\]$/g, '').trim();
  if (net.isIP(cleaned) !== 0) {
    return cleaned;
  }
  return '127.0.0.1';
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 0) return true;

  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  const lower = ip.toLowerCase();
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:') ||
    lower.startsWith('ff')
  ) {
    return true;
  }
  return false;
}

function countryNameFromCode(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return 'Tidak diketahui';
  try {
    return REGION_NAMES.of(upper) || upper;
  } catch {
    return upper;
  }
}

export async function resolveGeoIp(
  ip: string,
  headers: Record<string, string | string[] | undefined>
): Promise<GeoIpInfo> {
  // 1. Check trusted proxy geo headers first (Cloud Run / Cloudflare / App Engine)
  const headerCodeRaw =
    headers['x-appengine-country'] ||
    headers['cf-ipcountry'] ||
    headers['x-vercel-ip-country'] ||
    headers['x-country-code'];
  const headerCode = Array.isArray(headerCodeRaw) ? headerCodeRaw[0] : headerCodeRaw;
  const headerCityRaw =
    headers['x-appengine-city'] || headers['cf-ipcity'] || headers['x-vercel-ip-city'];
  const headerCity = Array.isArray(headerCityRaw) ? headerCityRaw[0] : headerCityRaw;
  const headerRegionRaw =
    headers['x-appengine-region'] || headers['x-vercel-ip-country-region'];
  const headerRegion = Array.isArray(headerRegionRaw) ? headerRegionRaw[0] : headerRegionRaw;

  if (headerCode && /^[A-Za-z]{2}$/.test(headerCode.trim()) && headerCode.trim().toUpperCase() !== 'ZZ') {
    const code = headerCode.trim().toUpperCase();
    return {
      country: countryNameFromCode(code),
      countryCode: code,
      region: (headerRegion || '').slice(0, 80),
      city: (headerCity || '').slice(0, 80),
      isp: '',
    };
  }

  // 2. Skip external lookup for loopback / private / metadata IPs (SSRF guard)
  if (isPrivateOrReservedIp(ip)) {
    return {
      country: 'Lokal / Jaringan Privat',
      countryCode: 'LO',
      region: '',
      city: 'Localhost',
      isp: 'Jaringan Lokal',
    };
  }

  // 3. Check in-memory cache
  const now = Date.now();
  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > now) {
    return cached.info;
  }

  // 4. Hardcoded HTTPS GeoIP lookup with validated public IP only
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        country?: string;
        country_code?: string;
        region?: string;
        city?: string;
        connection?: { isp?: string; org?: string };
      };
      if (data && data.success !== false && data.country_code) {
        const code = String(data.country_code).toUpperCase().slice(0, 4);
        const info: GeoIpInfo = {
          country: countryNameFromCode(code) || String(data.country || 'Tidak diketahui').slice(0, 80),
          countryCode: code,
          region: String(data.region || '').slice(0, 80),
          city: String(data.city || '').slice(0, 80),
          isp: String(data.connection?.isp || data.connection?.org || '').slice(0, 100),
        };
        if (geoCache.size >= GEO_CACHE_MAX_SIZE) {
          const oldestKey = geoCache.keys().next().value;
          if (oldestKey) geoCache.delete(oldestKey);
        }
        geoCache.set(ip, { info, expiresAt: now + GEO_CACHE_TTL_MS });
        return info;
      }
    }
  } catch {
    // Graceful fallback if outbound GeoIP times out or is unreachable
  }

  return {
    country: 'Tidak diketahui',
    countryCode: 'XX',
    region: '',
    city: '',
    isp: '',
  };
}
