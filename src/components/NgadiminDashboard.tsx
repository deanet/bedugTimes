import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';

interface DownloadEventItem {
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

interface BreakdownRow {
  label: string;
  count: number;
}

interface AnalyticsResponse {
  adminUser: string;
  credentialSource: 'env' | 'setup' | 'none';
  summary: {
    totalDownloads: number;
    periodDownloads: number;
    uniqueIps: number;
    periodUniqueIps: number;
    macSharePct: number;
    topCountry: string;
    topCountryCount: number;
  };
  dailySeries: Array<{ date: string; count: number }>;
  breakdowns: {
    countries: BreakdownRow[];
    browsers: BreakdownRow[];
    os: BreakdownRow[];
    referrers: BreakdownRow[];
    versions: BreakdownRow[];
  };
  events: DownloadEventItem[];
}

export interface AdminSessionState {
  authenticated: boolean;
  token: string | null;
  username: string;
}

interface NgadiminDashboardProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateHome: () => void;
  session: AdminSessionState | null;
  onSessionChange: (next: AdminSessionState | null) => void;
}

function formatDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function formatShortDayId(ymd: string): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3) return ymd;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

function BreakdownList({
  title,
  rows,
  total,
  emptyLabel,
}: {
  title: string;
  rows: BreakdownRow[];
  total: number;
  emptyLabel: string;
}) {
  const maxVal = rows.length > 0 ? Math.max(...rows.map((r) => r.count), 1) : 1;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#12161C]">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800/80">
        <h3 className="text-sm font-semibold text-slate-950 dark:text-white">{title}</h3>
        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {rows.length} kategori
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">{emptyLabel}</p>
      ) : (
        <div className="mt-3.5 space-y-3">
          {rows.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            const barWidth = Math.max(4, Math.round((row.count / maxVal) * 100));
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {row.label}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const NgadiminDashboard: React.FC<NgadiminDashboardProps> = ({
  theme,
  onToggleTheme,
  onNavigateHome,
  session,
  onSessionChange,
}) => {
  const isAuthenticated = Boolean(session?.authenticated);
  const token = session?.token ?? null;
  const adminUser = session?.username ?? '';
  const [configStatus, setConfigStatus] = useState<{
    loading: boolean;
    configured: boolean;
    source: 'env' | 'setup' | 'none';
  }>({ loading: true, configured: true, source: 'none' });

  // Auth form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Analytics state
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [osFilter, setOsFilter] = useState<'all' | 'macOS' | 'other'>('all');
  const [secondaryTab, setSecondaryTab] = useState<'referrers' | 'versions'>('referrers');
  const [hoveredDay, setHoveredDay] = useState<{ date: string; count: number } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (includeJson) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      return headers;
    },
    [token]
  );

  // Prevent search engines from indexing /ngadimin
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Analitik Unduhan | bedugTimes';
    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const prevRobots = robotsMeta?.content || '';
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = 'noindex, nofollow';

    return () => {
      document.title = prevTitle;
      if (robotsMeta && prevRobots) {
        robotsMeta.content = prevRobots;
      }
    };
  }, []);

  // Load initial admin configuration state and restore HttpOnly cookie session if present
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/ngadimin/status', { cache: 'no-store', credentials: 'same-origin' }).then((r) =>
        r.json()
      ),
      isAuthenticated
        ? Promise.resolve(null)
        : fetch('/api/ngadimin/session', {
            cache: 'no-store',
            credentials: 'same-origin',
          }).then((r) => r.json()),
    ])
      .then(
        ([statusData, sessionData]: [
          { configured?: boolean; source?: 'env' | 'setup' | 'none' },
          { authenticated?: boolean; username?: string } | null
        ]) => {
          if (cancelled) return;
          setConfigStatus({
            loading: false,
            configured: Boolean(statusData?.configured),
            source: statusData?.source || 'none',
          });
          if (sessionData?.authenticated && sessionData.username) {
            onSessionChange({
              authenticated: true,
              token: null,
              username: sessionData.username,
            });
          }
        }
      )
      .catch(() => {
        if (!cancelled) {
          setConfigStatus({ loading: false, configured: true, source: 'none' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, onSessionChange]);

  const fetchAnalytics = useCallback(
    async (rangeDays: 7 | 14 | 30) => {
      setLoadingData(true);
      setDataError(null);
      try {
        const res = await fetch(`/api/ngadimin/analytics?days=${rangeDays}`, {
          headers: buildAuthHeaders(),
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (res.status === 401) {
          onSessionChange(null);
          setAnalytics(null);
          setAuthError('Sesi admin sudah berakhir. Silakan masuk kembali.');
          return;
        }
        if (!res.ok) {
          throw new Error('Gagal memuat data analitik.');
        }
        const payload = (await res.json()) as AnalyticsResponse;
        setAnalytics(payload);
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Gagal memuat data analitik.');
      } finally {
        setLoadingData(false);
      }
    },
    [buildAuthHeaders, onSessionChange]
  );

  useEffect(() => {
    if (isAuthenticated) {
      void fetchAnalytics(days);
    }
  }, [isAuthenticated, days, fetchAnalytics]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password !== confirmPassword) {
      setAuthError('Konfirmasi kata sandi tidak sama.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/ngadimin/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        source?: 'env' | 'setup';
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Gagal menyimpan akun admin.');
        return;
      }
      setConfigStatus({ loading: false, configured: true, source: data.source || 'setup' });
      onSessionChange({
        authenticated: true,
        token: data.token,
        username: data.username || username.trim(),
      });
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Tidak dapat terhubung ke server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/ngadimin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Username atau kata sandi salah.');
        return;
      }
      onSessionChange({
        authenticated: true,
        token: data.token,
        username: data.username || username.trim(),
      });
      setPassword('');
    } catch {
      setAuthError('Tidak dapat terhubung ke server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const headers = buildAuthHeaders();
    onSessionChange(null);
    setAnalytics(null);
    try {
      await fetch('/api/ngadimin/logout', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
      });
    } catch {
      // ignore network error on logout
    }
  };

  const handleExportCsv = async () => {
    if (!isAuthenticated || exportingCsv) return;
    setExportingCsv(true);
    try {
      const res = await fetch('/api/ngadimin/export.csv', {
        headers: buildAuthHeaders(),
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('Gagal mengekspor CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bedugtimes-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setDataError('Gagal mengekspor file CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleDeleteRow = async (id: string) => {
    if (!isAuthenticated) return;
    try {
      const res = await fetch(`/api/ngadimin/events/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
        credentials: 'same-origin',
      });
      if (res.ok) {
        void fetchAnalytics(days);
      }
    } catch {
      setDataError('Gagal menghapus log.');
    }
  };

  const handleClearAllLogs = async () => {
    if (!isAuthenticated) return;
    setConfirmClearOpen(false);
    try {
      const res = await fetch('/api/ngadimin/clear', {
        method: 'POST',
        headers: buildAuthHeaders(),
        credentials: 'same-origin',
      });
      if (res.ok) {
        void fetchAnalytics(days);
      }
    } catch {
      setDataError('Gagal membersihkan log.');
    }
  };

  const filteredEvents = useMemo(() => {
    if (!analytics) return [];
    const q = searchQuery.trim().toLowerCase();
    return analytics.events.filter((item) => {
      if (osFilter === 'macOS' && item.os !== 'macOS') return false;
      if (osFilter === 'other' && item.os === 'macOS') return false;
      if (!q) return true;
      const haystack = [
        item.ip,
        item.country,
        item.city,
        item.region,
        item.isp,
        item.os,
        item.osVersion,
        item.browser,
        item.browserVersion,
        item.version,
        item.referrer,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [analytics, searchQuery, osFilter]);

  const maxDailyCount = useMemo(() => {
    if (!analytics || analytics.dailySeries.length === 0) return 1;
    return Math.max(...analytics.dailySeries.map((d) => d.count), 1);
  }, [analytics]);

  // Auth Gate (Setup or Login)
  if (!isAuthenticated) {
    const isFirstRunSetup = !configStatus.loading && !configStatus.configured;

    return (
      <div className="min-h-screen bg-[#F6F7F8] text-slate-900 transition-colors dark:bg-[#0B0E11] dark:text-slate-100">
        <header className="border-b border-slate-200/80 bg-[#F6F7F8]/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0E11]/90">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-6 py-4">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke bedugTimes</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#12161C] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto flex max-w-md flex-col justify-center px-6 py-16">
          <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-[#12161C]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-700/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                {isFirstRunSetup ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  {isFirstRunSetup ? 'Pengaturan Awal Admin' : 'Panel Analitik Unduhan'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  bedugTimes · Akses terbatas /ngadimin
                </p>
              </div>
            </div>

            {configStatus.loading ? (
              <div className="mt-6 space-y-3">
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : (
              <form
                onSubmit={isFirstRunSetup ? handleSetupSubmit : handleLoginSubmit}
                className="mt-6 space-y-4"
              >
                {isFirstRunSetup && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#0D1117] dark:text-slate-400">
                    Buat username dan kata sandi admin pertama kali. Kata sandi dienkripsi dengan
                    scrypt di server lokal dan tidak tersimpan di repositori GitHub. Anda juga
                    dapat menimpanya kapan saja lewat variabel{' '}
                    <span className="font-mono text-slate-900 dark:text-slate-200">
                      ADMIN_USERNAME
                    </span>{' '}
                    dan{' '}
                    <span className="font-mono text-slate-900 dark:text-slate-200">
                      ADMIN_PASSWORD
                    </span>{' '}
                    di Secrets server.
                  </p>
                )}

                <div>
                  <label
                    htmlFor="ngadimin-user"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Username
                  </label>
                  <input
                    id="ngadimin-user"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={32}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username admin"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-950 outline-none transition-colors focus:border-emerald-700 dark:border-slate-700 dark:bg-[#0D1117] dark:text-white dark:focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ngadimin-pass"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="ngadimin-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                      required
                      minLength={isFirstRunSetup ? 8 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        isFirstRunSetup ? 'Minimal 8 karakter' : 'Masukkan kata sandi'
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-950 outline-none transition-colors focus:border-emerald-700 dark:border-slate-700 dark:bg-[#0D1117] dark:text-white dark:focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {isFirstRunSetup && (
                  <div>
                    <label
                      htmlFor="ngadimin-confirm"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <input
                      id="ngadimin-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-950 outline-none transition-colors focus:border-emerald-700 dark:border-slate-700 dark:bg-[#0D1117] dark:text-white dark:focus:border-emerald-500"
                    />
                  </div>
                )}

                {authError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {authSubmitting
                    ? 'Memverifikasi...'
                    : isFirstRunSetup
                    ? 'Simpan & Buka Dashboard'
                    : 'Masuk'}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Authenticated Analytics Dashboard
  const summary = analytics?.summary;

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-slate-900 transition-colors dark:bg-[#0B0E11] dark:text-slate-100">
      {/* Top Bar: Breadcrumbs on Left, Actions on Right */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#F6F7F8]/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0E11]/95">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 font-bold tracking-tight text-slate-950 transition-colors hover:text-emerald-700 whitespace-nowrap shrink-0 dark:text-white dark:hover:text-emerald-400"
            >
              <img src="/favicon.svg" alt="" width={24} height={24} className="h-6 w-6 shrink-0" />
              <span>bedugTimes</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="truncate font-medium text-slate-600 dark:text-slate-400">
              Analitik Unduhan
            </span>
            <span className="hidden md:inline text-slate-300 dark:text-slate-700">·</span>
            <span className="hidden md:inline font-mono text-xs text-slate-500 dark:text-slate-400">
              {adminUser}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => isAuthenticated && void fetchAnalytics(days)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-[#12161C] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exportingCsv || !analytics || analytics.events.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#12161C] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#12161C] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-6 px-6 py-7">
        {/* Heading & Period Filter */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Ringkasan Pengunduh DMG
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Data dicatat di server khusus secara terpisah dari counter publik · Autentikasi{' '}
              {analytics?.credentialSource === 'env'
                ? 'variabel Secrets server'
                : 'hash scrypt lokal server'}
            </p>
          </div>

          <div
            role="group"
            aria-label="Rentang waktu grafik"
            className="flex items-center gap-1 rounded-lg bg-slate-200/75 p-1 dark:bg-slate-800/80"
          >
            {([7, 14, 30] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setDays(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  days === option
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-[#12161C] dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {option} Hari
              </button>
            ))}
          </div>
        </div>

        {dataError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {dataError}
          </div>
        )}

        {/* 4-Column Flat KPI Strip */}
        <section className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-[#12161C]">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Unduhan</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
              {loadingData && !summary ? '...' : summary?.totalDownloads ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {summary?.periodDownloads ?? 0} dalam {days} hari terakhir
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pengunjung Unik (IP)
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
              {loadingData && !summary ? '...' : summary?.uniqueIps ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {summary?.periodUniqueIps ?? 0} IP unik ({days} hari)
            </p>
          </div>

          <div className="p-5 sm:border-t sm:border-slate-200 lg:border-t-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Negara Teratas</p>
            <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              {loadingData && !summary ? '...' : summary?.topCountry || '-'}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {summary?.topCountryCount ?? 0} unduhan tercatat
            </p>
          </div>

          <div className="p-5 sm:border-t sm:border-l sm:border-slate-200 lg:border-t-0 lg:border-l-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pengguna macOS
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {loadingData && !summary ? '...' : `${summary?.macSharePct ?? 0}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Dari seluruh log unduhan DMG
            </p>
          </div>
        </section>

        {/* Daily Trend Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#12161C]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Tren Unduhan Harian ({days} Hari Terakhir)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Arahkan kursor ke batang grafik untuk melihat jumlah unduhan per tanggal.
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {hoveredDay
                ? `${formatShortDayId(hoveredDay.date)}: ${hoveredDay.count} unduhan`
                : `Total periode: ${summary?.periodDownloads ?? 0} unduhan`}
            </div>
          </div>

          {loadingData && !analytics ? (
            <div className="mt-6 flex h-44 items-end gap-2">
              {Array.from({ length: 14 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex-1 animate-pulse rounded-t bg-slate-100 dark:bg-slate-800"
                  style={{ height: `${25 + ((idx * 17) % 65)}%` }}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex h-44 items-end gap-1.5 sm:gap-2">
                {(analytics?.dailySeries || []).map((point) => {
                  const pct =
                    point.count > 0 ? Math.max(8, Math.round((point.count / maxDailyCount) * 100)) : 3;
                  const isActive = hoveredDay?.date === point.date;
                  return (
                    <div
                      key={point.date}
                      onMouseEnter={() => setHoveredDay(point)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="group flex h-full flex-1 flex-col items-center justify-end"
                    >
                      <div
                        className={`w-full rounded-t transition-colors ${
                          point.count === 0
                            ? 'bg-slate-100 dark:bg-slate-800/70'
                            : isActive
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-emerald-700/85 hover:bg-emerald-600 dark:bg-emerald-500/85 dark:hover:bg-emerald-400'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${formatShortDayId(point.date)}: ${point.count} unduhan`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                <span>
                  {analytics?.dailySeries?.[0]
                    ? formatShortDayId(analytics.dailySeries[0].date)
                    : ''}
                </span>
                <span>
                  {analytics?.dailySeries?.length
                    ? formatShortDayId(
                        analytics.dailySeries[Math.floor(analytics.dailySeries.length / 2)].date
                      )
                    : ''}
                </span>
                <span>
                  {analytics?.dailySeries?.length
                    ? formatShortDayId(
                        analytics.dailySeries[analytics.dailySeries.length - 1].date
                      )
                    : ''}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Breakdowns Grid (Country, OS, Browser, Referrer/Version) */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <BreakdownList
            title="Negara Pengunduh"
            rows={analytics?.breakdowns.countries || []}
            total={summary?.totalDownloads || 0}
            emptyLabel="Belum ada data negara."
          />

          <BreakdownList
            title="Sistem Operasi (OS)"
            rows={analytics?.breakdowns.os || []}
            total={summary?.totalDownloads || 0}
            emptyLabel="Belum ada data sistem operasi."
          />

          <BreakdownList
            title="Browser"
            rows={analytics?.breakdowns.browsers || []}
            total={summary?.totalDownloads || 0}
            emptyLabel="Belum ada data browser."
          />

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#12161C]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                {secondaryTab === 'referrers' ? 'Sumber Kunjungan (Referrer)' : 'Versi DMG'}
              </h3>
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setSecondaryTab('referrers')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    secondaryTab === 'referrers'
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-[#12161C] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Referrer
                </button>
                <button
                  type="button"
                  onClick={() => setSecondaryTab('versions')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    secondaryTab === 'versions'
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-[#12161C] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Versi
                </button>
              </div>
            </div>

            {(() => {
              const rows =
                secondaryTab === 'referrers'
                  ? analytics?.breakdowns.referrers || []
                  : analytics?.breakdowns.versions || [];
              const total = summary?.totalDownloads || 0;
              const maxVal = rows.length > 0 ? Math.max(...rows.map((r) => r.count), 1) : 1;

              if (rows.length === 0) {
                return (
                  <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada data tercatat.
                  </p>
                );
              }
              return (
                <div className="mt-3.5 space-y-3">
                  {rows.map((row) => {
                    const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
                    const barWidth = Math.max(4, Math.round((row.count / maxVal) * 100));
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {row.label}
                          </span>
                          <span className="shrink-0 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500"
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </section>

        {/* Detailed Download Logs Table */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#12161C]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Log Pengunduh Terbaru
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menampilkan {filteredEvents.length} dari {analytics?.events.length ?? 0} catatan
                unduhan terakhir
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari IP, negara, browser, OS..."
                  className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-700 focus:bg-white dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100 dark:focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'macOS', label: 'macOS' },
                    { id: 'other', label: 'Lainnya' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOsFilter(opt.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      osFilter === opt.id
                        ? 'bg-white text-slate-950 shadow-xs dark:bg-[#12161C] dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {analytics && analytics.events.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Bersihkan</span>
                </button>
              )}
            </div>
          </div>

          {loadingData && !analytics ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {analytics && analytics.events.length > 0
                  ? 'Tidak ada log yang cocok dengan filter pencarian.'
                  : 'Belum ada aktivitas unduhan DMG tercatat.'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Setiap klik tombol Unduh bedugTimes.dmg di halaman utama akan otomatis muncul di
                sini lengkap dengan IP, negara, browser, dan sistem operasi.
              </p>
              {(!analytics || analytics.events.length === 0) && (
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <span>Buka Halaman Unduhan</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-3 font-medium">Waktu</th>
                    <th className="px-4 py-3 font-medium">Alamat IP</th>
                    <th className="px-4 py-3 font-medium">Negara &amp; Lokasi</th>
                    <th className="px-4 py-3 font-medium">Sistem Operasi</th>
                    <th className="px-4 py-3 font-medium">Browser</th>
                    <th className="px-4 py-3 font-medium">Versi</th>
                    <th className="px-4 py-3 font-medium">Referrer</th>
                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredEvents.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/35"
                    >
                      <td className="px-5 py-2.5 font-mono whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {formatDateTimeId(row.timestamp)}
                      </td>
                      <td className="px-4 py-2.5 font-mono whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                        {row.ip}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {row.country}
                          {row.city ? ` · ${row.city}` : ''}
                        </p>
                        {row.isp && (
                          <p className="truncate max-w-[200px] text-[11px] text-slate-500 dark:text-slate-400">
                            {row.isp}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-800 dark:text-slate-200">
                        {row.os}
                        {row.osVersion ? ` ${row.osVersion}` : ''} · {row.deviceType}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-800 dark:text-slate-200">
                        {row.browser}
                        {row.browserVersion ? ` ${row.browserVersion}` : ''}
                      </td>
                      <td className="px-4 py-2.5 font-mono whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        v{row.version}
                      </td>
                      <td className="px-4 py-2.5 max-w-[160px] truncate text-slate-600 dark:text-slate-400">
                        {row.referrer}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteRow(row.id)}
                          aria-label="Hapus catatan unduhan"
                          className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Inline Clear Confirmation Modal (no window.confirm) */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-logs-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmClearOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#12161C]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="clear-logs-title"
              className="text-base font-bold text-slate-950 dark:text-white"
            >
              Bersihkan Semua Log Unduhan?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Seluruh catatan IP, negara, browser, dan OS di dashboard analitik ini akan dihapus.
              Angka counter publik di halaman utama tidak ikut berubah.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleClearAllLogs()}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Hapus Semua Log
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
