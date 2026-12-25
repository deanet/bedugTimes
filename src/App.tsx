import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Coffee,
  Download,
  Moon,
  QrCode,
  Sun,
  X,
} from 'lucide-react';
import { MacOSPreview } from './components/MacOSPreview';
import { NgadiminDashboard, type AdminSessionState } from './components/NgadiminDashboard';
import {
  DEFAULT_RELEASE,
  fetchLatestGithubRelease,
  type LatestReleaseInfo,
} from './lib/githubRelease';
import { incrementDownloadCount, subscribeDownloadCount } from './lib/firebase';

const QRIS_IMAGE_PATH = '/assets/aistudio/Kode_a7e40cd8.png';
const PAYPAL_ME_URL = 'https://paypal.me/dgprasetya';
const THEME_STORAGE_KEY = 'bedugtimes_theme';

const CAPABILITIES = [
  {
    number: '01.',
    title: 'Menu Bar Native Tanpa Ikon Dock',
    description:
      'Tetap rapi di panel bar atas macOS tanpa memenuhi Dock. Anda bisa menampilkan nama sholat berikutnya, hitung mundur, tanggal Hijriyah, atau ikon saja, lalu buka panel kapan saja lewat pintasan ⌥A.',
    detail: 'Native macOS 14+ · Apple Silicon & Intel · Pintasan Global ⌥A',
    span: 'lg:col-span-7',
  },
  {
    number: '02.',
    title: 'Presisi Area Kecamatan & Metode Kemenag RI',
    description:
      'Cari ribuan Kecamatan di seluruh Indonesia berdasarkan koordinat akurat, metode perhitungan Kemenag RI (setara Prayer Times Android), pilihan Madzhab Syafi’i atau Hanafi, serta koreksi menit manual per waktu sholat.',
    detail: 'Area Kecamatan · Kemenag RI · Koreksi Menit · Cache Offline 1 Bulan',
    span: 'lg:col-span-5',
  },
  {
    number: '03.',
    title: 'Tanggalan Hijriyah Bulanan Interaktif',
    description:
      'Lihat kalender Hijriyah berdampingan dengan tanggal Masehi, lengkap dengan penanda Puasa Ayyamul Bidh, hari besar Islam, koreksi ±2 hari, dan jadwal sholat untuk setiap tanggal yang dipilih.',
    detail: 'Kalender Hijriyah · Ayyamul Bidh · Koreksi ±2 Hari',
    span: 'lg:col-span-5',
  },
  {
    number: '04.',
    title: 'Adzan Subuh (Fajr), Adzan Mesir & Sholawat Tarhim',
    description:
      'Dilengkapi pengaturan audio terpisah untuk Adzan Subuh (Fajr), Adzan Mesir untuk waktu Dzuhur sampai Isya, serta Sholawat Tarhim yang bisa diatur 5, 10, atau 15 menit sebelum adzan. Mendukung mode bisu dan file .mp3/.m4a lokal.',
    detail: 'Adzan Subuh · Adzan Mesir · Sholawat Tarhim · File .mp3 / .m4a',
    span: 'lg:col-span-7',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Apakah bedugTimes menggunakan standar jadwal sholat Kemenag RI?',
    answer:
      'Ya. bedugTimes menghitung jadwal sholat berdasarkan koordinat area Kecamatan memakai standar Kemenag RI (Subuh 20 derajat dan Isya 18 derajat), lengkap dengan opsi Ihtiyat +2 menit, pilihan Madzhab Syafi’i atau Hanafi, dan koreksi menit manual per waktu sholat.',
  },
  {
    question: 'Apakah tersedia suara Adzan Subuh (Fajr) terpisah dan Sholawat Tarhim?',
    answer:
      'Ya. bedugTimes menyertakan pengaturan audio khusus Adzan Subuh (Fajr), Adzan Mesir untuk waktu Dzuhur hingga Isya, serta Sholawat Tarhim yang bisa diatur 5, 10, atau 15 menit sebelum adzan. Setiap bagian juga mendukung file audio .mp3/.m4a pilihan Anda sendiri.',
  },
  {
    question: 'Apakah bedugTimes mendukung Apple Silicon dan Intel Mac?',
    answer:
      'Ya. bedugTimes dibangun secara native dengan Swift untuk macOS 14 Sonoma ke atas, mendukung Mac Apple Silicon (M1, M2, M3, M4) maupun Intel dengan pemakaian RAM dan CPU yang ringan.',
  },
  {
    question: 'Apakah jadwal sholat tetap berjalan saat Mac sedang offline?',
    answer:
      'Ya. bedugTimes menyimpan cache jadwal sholat 1 bulan secara lokal di Mac Anda dan memiliki perhitungan falak offline sehingga waktu sholat dan pengingat tetap aktif tanpa koneksi internet.',
  },
  {
    question: 'Apakah bedugTimes bisa menampilkan Tanggalan Hijriyah di Menu Bar?',
    answer:
      'Ya. Anda bisa menyalakan tampilan tanggal Hijriyah langsung di Menu Bar maupun di dalam popup, lalu membuka kalender Hijriyah bulanan yang dilengkapi penanda Puasa Ayyamul Bidh dan koreksi ±2 hari.',
  },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // ignore
    }
    return 'light';
  });
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [adminSession, setAdminSession] = useState<AdminSessionState | null>(null);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'done'>('idle');
  const [downloadCount, setDownloadCount] = useState<number | null>(null);
  const [justIncremented, setJustIncremented] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [release, setRelease] = useState<LatestReleaseInfo>(DEFAULT_RELEASE);

  const isNgadiminRoute = pathname === '/ngadimin' || pathname.startsWith('/ngadimin/');

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setPathname('/');
  };

  useEffect(() => {
    if (isNgadiminRoute) return;
    const controller = new AbortController();
    fetchLatestGithubRelease(controller.signal).then((latest) => {
      setRelease(latest);
    });
    return () => controller.abort();
  }, [isNgadiminRoute]);

  // Sync light/dark class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Sync canonical URL & og:url dynamically for Cloud Run / custom domain SEO
  useEffect(() => {
    if (isNgadiminRoute) return;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;
  }, [isNgadiminRoute]);

  // Close QRIS modal on Escape key
  useEffect(() => {
    if (!qrisModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQrisModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qrisModalOpen]);

  useEffect(() => {
    if (isNgadiminRoute) return;
    const unsubscribe = subscribeDownloadCount(
      (count) => {
        setDownloadCount(count);
      },
      () => {
        setDownloadCount((prev) => prev ?? 0);
      }
    );
    return unsubscribe;
  }, [isNgadiminRoute]);

  const handleDownloadDmg = async () => {
    setDownloadState('downloading');

    // Optimistic UI bump while Firestore transaction commits
    setDownloadCount((prev) => (prev === null ? 1 : prev + 1));
    setJustIncremented(true);
    window.setTimeout(() => setJustIncremented(false), 1800);

    // Record server-side download telemetry (IP, country, browser, OS) independently of Firebase client config
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      void fetch('/api/analytics/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          version: release.version,
          filename: release.filename,
          referrer: document.referrer || '',
          language: navigator.language || '',
          timezone: tz,
          screen: `${window.screen.width}x${window.screen.height}`,
        }),
      });
    } catch {
      // Do not block download if telemetry request fails
    }

    try {
      await incrementDownloadCount();
    } catch {
      // Snapshot listener or local optimistic count keeps UI responsive
    }

    window.setTimeout(() => {
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 4500);
    }, 350);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  if (isNgadiminRoute) {
    return (
      <NgadiminDashboard
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigateHome={navigateHome}
        session={adminSession}
        onSessionChange={setAdminSession}
      />
    );
  }

  const handleSaveQris = async () => {
    try {
      const res = await fetch(QRIS_IMAGE_PATH, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('QRIS fetch failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'QRIS-bedugTimes.png';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setQrisModalOpen(true);
    }
  };

  const formattedCount =
    downloadCount === null ? '-' : new Intl.NumberFormat('id-ID').format(downloadCount);

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-slate-900 transition-colors duration-200 dark:bg-[#0B0E11] dark:text-slate-100">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#F6F7F8]/90 backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-[#0B0E11]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-6 py-4">
          <a
            href="#pratinjau"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 dark:text-white"
          >
            <img
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0"
            />
            <span>bedugTimes</span>
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#pratinjau"
              className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              Pratinjau
            </a>
            <a
              href="#fitur"
              className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              Fitur
            </a>
            <a
              href="#faq"
              className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={() => setQrisModalOpen(true)}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-amber-700 whitespace-nowrap shrink-0 dark:hover:text-amber-400"
            >
              <Coffee className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Donasi</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700/80 dark:bg-[#161B22] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <a
              href={release.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDownloadDmg}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {downloadState === 'done' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{downloadState === 'done' ? 'Mengunduh .dmg' : 'Unduh Mac (.dmg)'}</span>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero & Live macOS Menu Bar Preview Stage */}
        <section
          id="pratinjau"
          aria-labelledby="hero-heading"
          className="mx-auto max-w-[1200px] px-6 pt-12 pb-16 lg:pt-16 lg:pb-24"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left Editorial Proposition */}
            <div className="lg:col-span-5 lg:pt-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                bedugTimes v{release.version} · Area Kecamatan · Kemenag RI · macOS 14+
              </p>

              <h1
                id="hero-heading"
                className="mt-3 text-[clamp(2.15rem,3.6vw,3.15rem)] font-bold leading-[1.12] tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Aplikasi Jadwal Sholat macOS di Menu Bar
              </h1>

              <p className="mt-5 text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">bedugTimes</strong> menampilkan
                jadwal sholat macOS yang akurat hingga tingkat{' '}
                <strong className="text-slate-900 dark:text-white">Kecamatan</strong> sesuai standar
                Kemenag RI. Lengkap dengan audio khusus{' '}
                <strong className="text-slate-900 dark:text-white">Adzan Subuh (Fajr)</strong>,{' '}
                <strong className="text-slate-900 dark:text-white">Adzan Mesir</strong>,{' '}
                <strong className="text-slate-900 dark:text-white">Sholawat Tarhim</strong> sebelum
                adzan, dan <strong className="text-slate-900 dark:text-white">Tanggalan Hijriyah</strong>.
                Cukup unduh{' '}
                <span className="font-mono text-sm text-slate-800 dark:text-slate-200">
                  {release.filename}
                </span>
                , pasang, lalu langsung pakai.
              </p>

              {/* Primary Download Action + Buy Me a Coffee (QRIS & PayPal) */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href={release.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleDownloadDmg}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {downloadState === 'done' ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>
                    {downloadState === 'done'
                      ? `${release.filename} Diunduh`
                      : `Unduh ${release.filename}`}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => setQrisModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-300/90 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-950 whitespace-nowrap transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:border-amber-500/35 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20"
                >
                  <Coffee className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                  <span>Buy Me a Coffee</span>
                </button>
              </div>

              {/* Simple Live Download Counter & File Metadata */}
              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                    justIncremented
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Download className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span className="font-mono tabular-nums font-semibold">{formattedCount}</span>
                  <span>kali diunduh</span>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span>macOS 14+ (Apple Silicon &amp; Intel)</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="font-mono tabular-nums">{release.fileSizeLabel}</span>
              </div>

              {downloadState === 'done' && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-200"
                >
                  Berkas <span className="font-mono font-medium">{release.filename}</span> sedang
                  diunduh. Buka file DMG dari folder Downloads, lalu seret{' '}
                  <strong>bedugTimes.app</strong> ke folder <strong>Applications</strong>.
                </div>
              )}

              <div className="mt-10 border-t border-slate-200 pt-6 grid grid-cols-3 gap-4 dark:border-slate-800">
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                    7.000+
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Area Kecamatan</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                    Fajr
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Adzan &amp; Tarhim
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                    Gratis
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Ringan &amp; offline
                  </p>
                </div>
              </div>
            </div>

            {/* Right Dominant Focal Anchor: Interactive macOS Menu Bar + Panel */}
            <div className="lg:col-span-7">
              <MacOSPreview siteTheme={theme} />
            </div>
          </div>
        </section>

        {/* Native Capabilities */}
        <section
          id="fitur"
          aria-labelledby="fitur-heading"
          className="border-t border-slate-200 bg-white py-16 lg:py-24 dark:border-slate-800/80 dark:bg-[#11151B]"
        >
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Fitur Utama bedugTimes
              </p>
              <h2
                id="fitur-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Dirancang khusus untuk kenyamanan jadwal sholat macOS sehari-hari
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {CAPABILITIES.map((item) => (
                <article
                  key={item.number}
                  className={`${item.span} flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F9FAFB] p-6 sm:p-7 dark:border-slate-800 dark:bg-[#161B22]`}
                >
                  <div>
                    <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                      <span className="mr-2 font-mono text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        {item.number}
                      </span>
                      {item.title}
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.description}
                    </p>
                  </div>
                  <p className="mt-6 border-t border-slate-200/80 pt-3.5 font-mono text-[11.5px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Semantic FAQ Section (Aligned 1:1 with FAQPage JSON-LD for Yoast/Google & AI Search) */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-slate-200 bg-[#F6F7F8] py-16 lg:py-20 dark:border-slate-800/80 dark:bg-[#0B0E11]"
        >
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pertanyaan Umum
                </p>
                <h2
                  id="faq-heading"
                  className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
                  style={{ textWrap: 'balance' }}
                >
                  Tentang bedugTimes untuk macOS
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Jawaban singkat mengenai standar Kemenag RI, audio Adzan Subuh (Fajr), Adzan
                  Mesir, Sholawat Tarhim, serta kompatibilitas perangkat Mac.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#11151B]">
                {FAQ_ITEMS.map((item, idx) => (
                  <details key={item.question} open={idx === 0} className="group p-5 sm:p-6">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-950 marker:content-none dark:text-white">
                      <span>{item.question}</span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180 dark:text-slate-500" />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Support / Buy Me a Coffee via QRIS & PayPal.me */}
        <section
          id="dukungan"
          aria-labelledby="dukungan-heading"
          className="border-t border-slate-200 bg-white py-14 lg:py-16 dark:border-slate-800/80 dark:bg-[#11151B]"
        >
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-[#F9FAFB] p-6 sm:p-8 lg:grid-cols-12 lg:items-center dark:border-slate-800 dark:bg-[#161B22]">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <Coffee className="h-4 w-4" />
                  <span>Dukung Pengembangan bedugTimes</span>
                </div>
                <h2
                  id="dukungan-heading"
                  className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white"
                >
                  Merasa terbantu dengan bedugTimes? Traktir secangkir kopi.
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  bedugTimes dibagikan gratis tanpa iklan. Anda dapat mendukung pemeliharaan
                  aplikasi melalui <strong className="text-slate-900 dark:text-white">QRIS</strong>{' '}
                  (GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BNI, BRI) atau{' '}
                  <strong className="text-slate-900 dark:text-white">PayPal.me</strong> untuk
                  donasi internasional.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Donasi QRIS</span>
                  </button>

                  <a
                    href={PAYPAL_ME_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300/90 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-950 whitespace-nowrap transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-sky-500/35 dark:bg-sky-500/12 dark:text-sky-200 dark:hover:bg-sky-500/20"
                  >
                    <span>PayPal.me/dgprasetya</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>

                  <button
                    type="button"
                    onClick={handleSaveQris}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-950 dark:border-slate-700 dark:bg-[#0B0E11] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Simpan QRIS</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex justify-start lg:justify-end">
                <button
                  type="button"
                  onClick={() => setQrisModalOpen(true)}
                  aria-label="Perbesar kode QRIS donasi bedugTimes"
                  className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-amber-500 dark:border-slate-700/80 dark:bg-[#0F141B] dark:hover:border-amber-500/50"
                >
                  <div className="rounded-lg bg-white p-1 border border-slate-100">
                    <img
                      src={QRIS_IMAGE_PATH}
                      alt="QRIS Donasi bedugTimes DG STORE KANDANG IT"
                      loading="lazy"
                      className="h-36 w-28 rounded object-cover"
                    />
                  </div>
                  <div className="pr-2">
                    <p className="text-xs font-semibold text-slate-950 dark:text-white">
                      Scan QRIS
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-slate-600 dark:text-slate-300">
                      DG STORE KANDANG IT
                    </p>
                    <p className="mt-2 text-[11px] font-medium text-amber-700 group-hover:underline dark:text-amber-400">
                      Klik untuk perbesar
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer with Clickable Credits */}
      <footer className="border-t border-slate-200 bg-[#F6F7F8] py-8 dark:border-slate-800/80 dark:bg-[#0B0E11]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-slate-800 dark:text-slate-200">bedugTimes</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span>
              Developed by{' '}
              <a
                href="https://dgprasetya.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-emerald-700 hover:decoration-emerald-600 dark:text-slate-200 dark:decoration-slate-600 dark:hover:text-emerald-400 dark:hover:decoration-emerald-400"
              >
                <span>dgprasetya.com</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>{' '}
              - 2026
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href="#pratinjau"
              className="hover:text-slate-900 transition-colors dark:hover:text-white"
            >
              Pratinjau
            </a>
            <a
              href="#fitur"
              className="hover:text-slate-900 transition-colors dark:hover:text-white"
            >
              Fitur
            </a>
            <a
              href="#faq"
              className="hover:text-slate-900 transition-colors dark:hover:text-white"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={() => setQrisModalOpen(true)}
              className="inline-flex items-center gap-1 font-medium text-amber-700 hover:text-amber-800 transition-colors dark:text-amber-400 dark:hover:text-amber-300"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>QRIS</span>
            </button>
            <a
              href={PAYPAL_ME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-sky-700 hover:text-sky-800 transition-colors dark:text-sky-400 dark:hover:text-sky-300"
            >
              <span>PayPal</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
            <a
              href={release.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDownloadDmg}
              className="font-semibold text-emerald-700 hover:text-emerald-800 transition-colors dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Unduh {release.filename}
            </a>
          </div>
        </div>
      </footer>

      {/* Buy Me a Coffee Modal (QRIS + PayPal.me) */}
      {qrisModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qris-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setQrisModalOpen(false)}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#161B22]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <h3
                  id="qris-modal-title"
                  className="text-sm font-semibold text-slate-950 dark:text-white"
                >
                  Buy Me a Coffee (bedugTimes)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrisModalOpen(false)}
                aria-label="Tutup jendela donasi"
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {/* Crisp white framing so QRIS remains 100% scannable in dark mode */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700">
                <img
                  src={QRIS_IMAGE_PATH}
                  alt="Kode QRIS Resmi Donasi bedugTimes DG STORE KANDANG IT"
                  className="mx-auto max-h-[390px] w-full object-contain"
                />
              </div>

              <p className="mt-3 text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Pindai QRIS dengan GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BNI, BRI, atau
                gunakan tautan PayPal di bawah ini.
              </p>

              <div className="mt-4 flex flex-col gap-2">
                <a
                  href={PAYPAL_ME_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <span>Donasi via PayPal.me/dgprasetya</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveQris}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Simpan QRIS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
