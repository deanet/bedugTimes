import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  claimFirstRunAdmin,
  clearDownloadEvents,
  deleteDownloadEvent,
  getAdminConfigStatus,
  listDownloadEvents,
  recordDownloadEvent,
  verifyAdminCredentials,
} from './server/analyticsStore.ts';
import type { DownloadEventRecord } from './server/analyticsStore.ts';
import { normalizeIp, resolveGeoIp } from './server/geoIp.ts';
import { parseUserAgent } from './server/userAgent.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral HMAC key fallback when SESSION_SECRET is unset (never stored in files or .env.example)
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 24
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const revokedTokens = new Set<string>();

interface SessionPayload {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

function signSessionToken(username: string): { token: string; expiresAt: number } {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: username,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(body).digest('base64url');
  return { token: `${body}.${sig}`, expiresAt: payload.exp };
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.jti !== 'string') return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Simple in-memory rate limiters
interface RateBucket {
  count: number;
  resetAt: number;
}

const loginRateMap = new Map<string, RateBucket>();
const downloadRateMap = new Map<string, RateBucket>();

function consumeRateLimit(
  map: Map<string, RateBucket>,
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const current = map.get(key);
  if (!current || current.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff || req.socket.remoteAddress || '';
  return normalizeIp(raw);
}

function sanitizeShortText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeReferrer(raw: unknown): string {
  const text = sanitizeShortText(raw, 240);
  if (!text) return 'Langsung (Direct)';
  try {
    const parsed = new URL(text);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname.slice(0, 120);
    }
  } catch {
    // ignore malformed referrer
  }
  return 'Langsung (Direct)';
}

function csvSafeCell(value: string): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function aggregateCount(items: DownloadEventRecord[], getter: (e: DownloadEventRecord) => string) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = getter(item) || 'Tidak diketahui';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function buildDailySeries(items: DownloadEventRecord[], days: number) {
  const now = new Date();
  const buckets = new Map<string, number>();
  const labels: string[] = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, 0);
    labels.push(key);
  }

  for (const item of items) {
    const key = item.timestamp.slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
  }

  return labels.map((date) => ({
    date,
    count: buckets.get(date) || 0,
  }));
}

const SESSION_COOKIE_NAME = 'ngadimin_session';

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = val;
  }
  return result;
}

function isSecureRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  const protoStr = Array.isArray(proto) ? proto[0] : proto || '';
  return req.secure || protoStr.toLowerCase().includes('https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(TOKEN_TTL_MS / 1000);
  if (isSecureRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/ngadimin; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/ngadimin; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isSecureRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/api/ngadimin; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/api/ngadimin; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

function passesCsrfCheck(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const expectedHost = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  if (typeof origin === 'string' && expectedHost) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === expectedHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function extractSessionFromRequest(req: Request): { payload: SessionPayload; viaCookie: boolean } | null {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) return { payload, viaCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieRaw = cookies[SESSION_COOKIE_NAME];
  if (cookieRaw) {
    try {
      const decoded = decodeURIComponent(cookieRaw);
      const payload = verifySessionToken(decoded);
      if (payload) return { payload, viaCookie: true };
    } catch {
      // ignore malformed cookie
    }
  }
  return null;
}

interface AuthedRequest extends Request {
  adminSession?: SessionPayload;
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  const extracted = extractSessionFromRequest(req);
  if (!extracted) {
    res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir.' });
    return;
  }

  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (extracted.viaCookie && isMutating && !passesCsrfCheck(req)) {
    res.status(403).json({ error: 'Permintaan ditolak oleh validasi asal.' });
    return;
  }

  req.adminSession = extracted.payload;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Prevent search engine indexing of /ngadimin HTML and API endpoints
  app.use(['/ngadimin', '/api/ngadimin'], (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public download telemetry endpoint (called when visitor clicks Unduh bedugTimes.dmg)
  app.post('/api/analytics/download', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = consumeRateLimit(downloadRateMap, ip, 25, 10 * 60 * 1000);
    if (!rate.allowed) {
      res.status(429).json({ ok: false, error: 'Terlalu banyak permintaan.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const uaHeader = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
    const chPlatform =
      typeof req.headers['sec-ch-ua-platform'] === 'string' ? req.headers['sec-ch-ua-platform'] : '';
    const acceptLang =
      typeof req.headers['accept-language'] === 'string'
        ? req.headers['accept-language'].split(',')[0]
        : '';

    const parsedAgent = parseUserAgent(uaHeader, chPlatform);
    const geo = await resolveGeoIp(ip, req.headers);

    const record = recordDownloadEvent({
      ip,
      country: geo.country,
      countryCode: geo.countryCode,
      region: geo.region,
      city: geo.city,
      isp: geo.isp,
      browser: parsedAgent.browser,
      browserVersion: parsedAgent.browserVersion,
      os: parsedAgent.os,
      osVersion: parsedAgent.osVersion,
      deviceType: parsedAgent.deviceType,
      version: sanitizeShortText(body.version, 32, 'latest'),
      filename: sanitizeShortText(body.filename, 64, 'bedugTimes.dmg'),
      referrer: sanitizeReferrer(body.referrer || req.headers.referer),
      language: sanitizeShortText(body.language || acceptLang, 32, '-'),
      timezone: sanitizeShortText(body.timezone, 64, '-'),
      screen: sanitizeShortText(body.screen, 32, '-'),
    });

    res.status(201).json({ ok: true, id: record.id });
  });

  // Check whether /ngadimin admin credentials are configured (env vs first-run claim vs unconfigured)
  app.get('/api/ngadimin/status', (_req: Request, res: Response) => {
    const status = getAdminConfigStatus();
    res.json(status);
  });

  // Check if the caller already has a valid HttpOnly session cookie or Bearer token
  app.get('/api/ngadimin/session', (req: Request, res: Response) => {
    const extracted = extractSessionFromRequest(req);
    if (!extracted) {
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      username: extracted.payload.sub,
      expiresAt: extracted.payload.exp,
      source: getAdminConfigStatus().source,
    });
  });

  // One-time first-run setup when ADMIN_USERNAME & ADMIN_PASSWORD env vars are not set yet
  app.post('/api/ngadimin/setup', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = consumeRateLimit(loginRateMap, `setup:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const username = sanitizeShortText(body.username, 32);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username harus 3 sampai 32 karakter (huruf, angka, titik, garis bawah, atau strip).',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      return;
    }

    const result = claimFirstRunAdmin(username, password);
    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }

    const session = signSessionToken(username);
    setSessionCookie(req, res, session.token);
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      username,
      source: 'setup',
    });
  });

  // Admin login endpoint
  app.post('/api/ngadimin/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = consumeRateLimit(loginRateMap, `login:${ip}`, 8, 15 * 60 * 1000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan login. Coba lagi dalam ${rate.retryAfterSec} detik.`,
      });
      return;
    }

    const status = getAdminConfigStatus();
    if (!status.configured) {
      res.status(409).json({ error: 'Akun admin belum diatur. Lakukan pengaturan awal terlebih dahulu.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const username = sanitizeShortText(body.username, 64);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password || !verifyAdminCredentials(username, password)) {
      res.status(401).json({ error: 'Username atau kata sandi salah.' });
      return;
    }

    const session = signSessionToken(username);
    setSessionCookie(req, res, session.token);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      username,
      source: status.source,
    });
  });

  // Admin logout endpoint
  app.post('/api/ngadimin/logout', requireAdminAuth, (req: AuthedRequest, res: Response) => {
    if (req.adminSession?.jti) {
      revokedTokens.add(req.adminSession.jti);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Protected analytics dashboard summary + event logs
  app.get('/api/ngadimin/analytics', requireAdminAuth, (req: AuthedRequest, res: Response) => {
    const daysParam = Number(req.query.days || 14);
    const days = [7, 14, 30].includes(daysParam) ? daysParam : 14;
    const allEvents = listDownloadEvents();

    const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
    const periodEvents = allEvents.filter((e) => {
      const ts = Date.parse(e.timestamp);
      return Number.isFinite(ts) && ts >= cutoffMs;
    });

    const uniqueIpsAll = new Set(allEvents.map((e) => e.ip)).size;
    const uniqueIpsPeriod = new Set(periodEvents.map((e) => e.ip)).size;
    const macCount = allEvents.filter((e) => e.os === 'macOS').length;
    const macSharePct = allEvents.length > 0 ? Math.round((macCount / allEvents.length) * 100) : 0;

    const byCountry = aggregateCount(allEvents, (e) => e.country).slice(0, 8);
    const byBrowser = aggregateCount(allEvents, (e) => e.browser).slice(0, 8);
    const byOs = aggregateCount(allEvents, (e) => e.os).slice(0, 8);
    const byReferrer = aggregateCount(allEvents, (e) => e.referrer).slice(0, 8);
    const byVersion = aggregateCount(allEvents, (e) => e.version).slice(0, 8);
    const dailySeries = buildDailySeries(allEvents, days);

    res.json({
      adminUser: req.adminSession?.sub || 'admin',
      credentialSource: getAdminConfigStatus().source,
      summary: {
        totalDownloads: allEvents.length,
        periodDownloads: periodEvents.length,
        uniqueIps: uniqueIpsAll,
        periodUniqueIps: uniqueIpsPeriod,
        macSharePct,
        topCountry: byCountry[0]?.label || '-',
        topCountryCount: byCountry[0]?.count || 0,
      },
      dailySeries,
      breakdowns: {
        countries: byCountry,
        browsers: byBrowser,
        os: byOs,
        referrers: byReferrer,
        versions: byVersion,
      },
      events: allEvents.slice(0, 250),
    });
  });

  // Protected CSV export
  app.get('/api/ngadimin/export.csv', requireAdminAuth, (_req: AuthedRequest, res: Response) => {
    const events = listDownloadEvents();
    const header = [
      'Waktu (UTC)',
      'IP',
      'Negara',
      'Kode Negara',
      'Wilayah',
      'Kota',
      'ISP',
      'OS',
      'Versi OS',
      'Browser',
      'Versi Browser',
      'Perangkat',
      'Versi App',
      'File',
      'Referrer',
      'Bahasa',
      'Zona Waktu',
      'Layar',
    ];
    const lines = [
      header.map(csvSafeCell).join(','),
      ...events.map((e) =>
        [
          e.timestamp,
          e.ip,
          e.country,
          e.countryCode,
          e.region,
          e.city,
          e.isp,
          e.os,
          e.osVersion,
          e.browser,
          e.browserVersion,
          e.deviceType,
          e.version,
          e.filename,
          e.referrer,
          e.language,
          e.timezone,
          e.screen,
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bedugtimes-download-logs.csv"');
    res.send(lines.join('\n'));
  });

  // Delete single log row
  app.delete('/api/ngadimin/events/:id', requireAdminAuth, (req: AuthedRequest, res: Response) => {
    const id = sanitizeShortText(req.params.id, 64);
    if (!/^[a-f0-9]{16}$/i.test(id)) {
      res.status(400).json({ error: 'ID log tidak valid.' });
      return;
    }
    const deleted = deleteDownloadEvent(id);
    if (!deleted) {
      res.status(404).json({ error: 'Log tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  // Clear all log rows
  app.post('/api/ngadimin/clear', requireAdminAuth, (_req: AuthedRequest, res: Response) => {
    const removed = clearDownloadEvents();
    res.json({ ok: true, removed });
  });

  // Mount Vite dev middleware in development, or serve dist/ static build in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`bedugTimes server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
