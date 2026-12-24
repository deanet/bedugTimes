import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface DownloadEventRecord {
  id: string;
  timestamp: string;
  ip: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  isp: string;
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot';
  version: string;
  filename: string;
  referrer: string;
  language: string;
  timezone: string;
  screen: string;
}

export interface AdminCredentialRecord {
  username: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoreData {
  admin: AdminCredentialRecord | null;
  events: DownloadEventRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'ngadimin-store.json');
const MAX_EVENTS = 5000;

function ensureStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { admin: null, events: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      admin: parsed.admin && typeof parsed.admin === 'object' ? parsed.admin : null,
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  } catch {
    return { admin: null, events: [] };
  }
}

function writeStore(data: StoreData): void {
  ensureStoreDir();
  const tempPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), { mode: 0o600, encoding: 'utf8' });
  fs.renameSync(tempPath, STORE_PATH);
}

export function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function getEnvCredentials(): { username: string; password: string } | null {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (username.length >= 3 && password.length >= 6) {
    return { username, password };
  }
  return null;
}

export function getAdminConfigStatus(): { configured: boolean; source: 'env' | 'setup' | 'none' } {
  if (getEnvCredentials()) {
    return { configured: true, source: 'env' };
  }
  const store = readStore();
  if (store.admin && store.admin.username && store.admin.passwordHash && store.admin.salt) {
    return { configured: true, source: 'setup' };
  }
  return { configured: false, source: 'none' };
}

export function claimFirstRunAdmin(username: string, password: string): { ok: boolean; error?: string } {
  if (getEnvCredentials()) {
    return { ok: false, error: 'Kredensial admin sudah dikonfigurasi di environment server.' };
  }
  const store = readStore();
  if (store.admin) {
    return { ok: false, error: 'Akun admin sudah pernah dibuat dan terkunci.' };
  }
  const { salt, hash } = hashPasswordScrypt(password);
  store.admin = {
    username,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  writeStore(store);
  return { ok: true };
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const envCreds = getEnvCredentials();
  if (envCreds) {
    const userMatch = timingSafeStringEqual(username, envCreds.username);
    const passMatch = timingSafeStringEqual(password, envCreds.password);
    return userMatch && passMatch;
  }

  const store = readStore();
  if (!store.admin) return false;
  const userMatch = timingSafeStringEqual(username, store.admin.username);
  const computed = hashPasswordScrypt(password, store.admin.salt).hash;
  const passMatch = timingSafeStringEqual(computed, store.admin.passwordHash);
  return userMatch && passMatch;
}

export function recordDownloadEvent(event: Omit<DownloadEventRecord, 'id' | 'timestamp'>): DownloadEventRecord {
  const store = readStore();
  const entry: DownloadEventRecord = {
    id: crypto.randomBytes(8).toString('hex'),
    timestamp: new Date().toISOString(),
    ...event,
  };
  store.events.unshift(entry);
  if (store.events.length > MAX_EVENTS) {
    store.events = store.events.slice(0, MAX_EVENTS);
  }
  writeStore(store);
  return entry;
}

export function listDownloadEvents(): DownloadEventRecord[] {
  return readStore().events;
}

export function deleteDownloadEvent(id: string): boolean {
  const store = readStore();
  const before = store.events.length;
  store.events = store.events.filter((e) => e.id !== id);
  if (store.events.length === before) return false;
  writeStore(store);
  return true;
}

export function clearDownloadEvents(): number {
  const store = readStore();
  const count = store.events.length;
  store.events = [];
  writeStore(store);
  return count;
}
