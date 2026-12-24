import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Minus,
  Moon,
  Play,
  Plus,
  Power,
  RefreshCw,
  Search,
  Settings,
  Square,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import {
  AreaLocation,
  AsrSchool,
  CALCULATION_METHODS,
  CalculationMethodId,
  DEFAULT_ADJUSTMENTS,
  DailySchedule,
  MonthlyCachePayload,
  PRESET_KECAMATAN,
  PrayerAdjustments,
  applyAdjustmentsToSchedule,
  buildHijriCalendarGrid,
  calculateOfflineBaseDay,
  fetchMonthlyAreaSchedule,
  formatIndonesianGregorian,
  formatIndonesianMonthYear,
  formatLocalYMD,
  getHijriDateParts,
  getMethodOption,
  getPrayerRows,
  getTimezoneShortLabel,
  resolveNextPrayer,
  searchIndonesianKecamatan,
} from '../lib/kemenag';
import {
  ADZAN_FAJR_URL,
  ADZAN_REGULAR_URL,
  AudioMode,
  FajrAudioMode,
  MacSystemSound,
  SHOLAWAT_TARHIM_URL,
  TarhimMode,
  soundController,
} from '../lib/sound';

const LIGHT_WALLPAPER = '/src/assets/images/macos_wallpaper_light_1797939600085.jpg';
const DARK_WALLPAPER = '/src/assets/images/macos_wallpaper_dark_1797939601056.jpg';

type PopoverTab = 'schedule' | 'hijri' | 'area' | 'settings';
type HotKeyId = 'optionA' | 'optionS' | 'controlOptionA' | 'commandShiftA';

const HOTKEY_OPTIONS: Array<{ id: HotKeyId; label: string }> = [
  { id: 'optionA', label: '⌥A' },
  { id: 'optionS', label: '⌥S' },
  { id: 'controlOptionA', label: '⌃⌥A' },
  { id: 'commandShiftA', label: '⌘⇧A' },
];

const SYSTEM_SOUNDS: MacSystemSound[] = ['Glass', 'Ping', 'Hero', 'Purr', 'Sosumi'];
const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const ADJUSTMENT_KEYS: Array<{ key: keyof PrayerAdjustments; label: string }> = [
  { key: 'subuh', label: 'Subuh' },
  { key: 'terbit', label: 'Terbit' },
  { key: 'dzuhur', label: 'Dzuhur' },
  { key: 'ashar', label: 'Ashar' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isya', label: 'Isya' },
];

interface NotificationBanner {
  title: string;
  body: string;
  timeLabel: string;
}

interface MacOSPreviewProps {
  siteTheme?: 'light' | 'dark';
}

export const MacOSPreview: React.FC<MacOSPreviewProps> = ({ siteTheme }) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [macTheme, setMacTheme] = useState<'light' | 'dark'>(siteTheme ?? 'light');
  const [popoverOpen, setPopoverOpen] = useState<boolean>(true);
  const [appQuit, setAppQuit] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<PopoverTab>('schedule');

  useEffect(() => {
    if (siteTheme) {
      setMacTheme(siteTheme);
    }
  }, [siteTheme]);

  // Area Kecamatan state
  const [selectedLocation, setSelectedLocation] = useState<AreaLocation>(() => {
    try {
      const saved = localStorage.getItem('bedugtimes_preview_area_v3');
      if (saved) return JSON.parse(saved) as AreaLocation;
    } catch {
      // ignore
    }
    return PRESET_KECAMATAN[0];
  });
  const [areaQuery, setAreaQuery] = useState('');
  const [areaResults, setAreaResults] = useState<AreaLocation[]>(PRESET_KECAMATAN);
  const [isSearchingArea, setIsSearchingArea] = useState(false);

  // Calculation settings (matching Prayer Times Android App)
  const [calcMethod, setCalcMethod] = useState<CalculationMethodId>('kemenag_android');
  const [asrSchool, setAsrSchool] = useState<AsrSchool>('shafi');
  const [adjustments, setAdjustments] = useState<PrayerAdjustments>(DEFAULT_ADJUSTMENTS);
  const [hijriOffset, setHijriOffset] = useState<number>(0);

  // Schedule cache state
  const [monthlyCache, setMonthlyCache] = useState<MonthlyCachePayload | null>(null);
  const [todayBase, setTodayBase] = useState<DailySchedule>(() =>
    calculateOfflineBaseDay(new Date(), PRESET_KECAMATAN[0], 'kemenag_android', 'shafi')
  );
  const [tomorrowBase, setTomorrowBase] = useState<DailySchedule | undefined>(() => {
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    return calculateOfflineBaseDay(tmr, PRESET_KECAMATAN[0], 'kemenag_android', 'shafi');
  });
  const [isLoading, setIsLoading] = useState(false);

  // Hijri calendar tab state
  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedCalDate, setSelectedCalDate] = useState<Date>(() => new Date());

  // Menu bar & Audio settings
  const [showNextPrayerInMenuBar, setShowNextPrayerInMenuBar] = useState(true);
  const [showCountdownInMenuBar, setShowCountdownInMenuBar] = useState(true);
  const [showHijriInMenuBar, setShowHijriInMenuBar] = useState(false);
  const [showHijriInPopover, setShowHijriInPopover] = useState(true);
  const [hotKey, setHotKey] = useState<HotKeyId>('optionA');
  const [preReminderMinutes, setPreReminderMinutes] = useState<number>(10);
  const [audioMode, setAudioMode] = useState<AudioMode>('adzanDefault');
  const [systemSound, setSystemSound] = useState<MacSystemSound>('Glass');
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [fajrAudioMode, setFajrAudioMode] = useState<FajrAudioMode>('defaultFajr');
  const [customFajrAudioName, setCustomFajrAudioName] = useState<string | null>(null);
  const [customFajrAudioUrl, setCustomFajrAudioUrl] = useState<string | null>(null);
  const [tarhimMode, setTarhimMode] = useState<TarhimMode>('defaultTarhim');
  const [tarhimMinutes, setTarhimMinutes] = useState<number>(5);
  const [customTarhimName, setCustomTarhimName] = useState<string | null>(null);
  const [customTarhimUrl, setCustomTarhimUrl] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playingTrackLabel, setPlayingTrackLabel] = useState<string | null>(null);

  // Notification banner preview
  const [notification, setNotification] = useState<NotificationBanner | null>(null);
  const notifTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fajrFileInputRef = useRef<HTMLInputElement | null>(null);
  const tarhimFileInputRef = useRef<HTMLInputElement | null>(null);

  // 1-second clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Debounced Kecamatan search across Indonesia
  useEffect(() => {
    let cancelled = false;
    const trimmed = areaQuery.trim();
    if (trimmed.length < 2) {
      setAreaResults(PRESET_KECAMATAN);
      setIsSearchingArea(false);
      return;
    }

    setIsSearchingArea(true);
    const timer = window.setTimeout(async () => {
      const results = await searchIndonesianKecamatan(trimmed);
      if (!cancelled) {
        setAreaResults(results);
        setIsSearchingArea(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [areaQuery]);

  // Load monthly schedule for selected Kecamatan + Method + School
  const loadSchedule = useCallback(
    async (
      loc: AreaLocation,
      method: CalculationMethodId,
      school: AsrSchool,
      forceRefresh = false
    ) => {
      setIsLoading(true);
      try {
        const currentDate = new Date();
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth() + 1;
        const payload = await fetchMonthlyAreaSchedule(loc, year, month, method, school, forceRefresh);
        setMonthlyCache(payload);

        const todayKey = formatLocalYMD(currentDate);
        const tomorrowDate = new Date(year, month - 1, currentDate.getDate() + 1);
        const tomorrowKey = formatLocalYMD(tomorrowDate);

        setTodayBase(
          payload.days[todayKey] ?? calculateOfflineBaseDay(currentDate, loc, method, school)
        );
        setTomorrowBase(
          payload.days[tomorrowKey] ?? calculateOfflineBaseDay(tomorrowDate, loc, method, school)
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadSchedule(selectedLocation, calcMethod, asrSchool, false);
  }, [selectedLocation, calcMethod, asrSchool, loadSchedule]);

  // Live global keyboard shortcut inside web preview
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (appQuit) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const key = e.code;
      const matches =
        (hotKey === 'optionA' && e.altKey && !e.ctrlKey && !e.metaKey && key === 'KeyA') ||
        (hotKey === 'optionS' && e.altKey && !e.ctrlKey && !e.metaKey && key === 'KeyS') ||
        (hotKey === 'controlOptionA' && e.ctrlKey && e.altKey && key === 'KeyA') ||
        (hotKey === 'commandShiftA' && e.metaKey && e.shiftKey && key === 'KeyA');

      if (matches) {
        e.preventDefault();
        setPopoverOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hotKey, appQuit]);

  useEffect(() => {
    return () => {
      soundController.stop();
      if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
      if (customFajrAudioUrl) URL.revokeObjectURL(customFajrAudioUrl);
      if (customTarhimUrl) URL.revokeObjectURL(customTarhimUrl);
      if (notifTimerRef.current) window.clearTimeout(notifTimerRef.current);
    };
  }, [customAudioUrl, customFajrAudioUrl, customTarhimUrl]);

  // Adjusted schedules (applies method ihtiyat + manual per-prayer minute corrections instantly)
  const todaySchedule = useMemo(
    () => applyAdjustmentsToSchedule(todayBase, calcMethod, adjustments),
    [todayBase, calcMethod, adjustments]
  );

  const tomorrowSchedule = useMemo(
    () => (tomorrowBase ? applyAdjustmentsToSchedule(tomorrowBase, calcMethod, adjustments) : undefined),
    [tomorrowBase, calcMethod, adjustments]
  );

  const nextPrayer = useMemo(
    () => resolveNextPrayer(now, todaySchedule, tomorrowSchedule),
    [now, todaySchedule, tomorrowSchedule]
  );

  const prayerRows = useMemo(() => getPrayerRows(todaySchedule), [todaySchedule]);
  const todayHijri = useMemo(() => getHijriDateParts(now, hijriOffset), [now, hijriOffset]);
  const methodOption = useMemo(() => getMethodOption(calcMethod), [calcMethod]);
  const tzShort = useMemo(() => getTimezoneShortLabel(selectedLocation.timezone), [selectedLocation.timezone]);

  const menuBarDisplayText = useMemo(() => {
    const parts: string[] = [];
    if (showHijriInMenuBar) {
      parts.push(`${todayHijri.day} ${todayHijri.monthName}`);
    }
    if (showNextPrayerInMenuBar && showCountdownInMenuBar) {
      parts.push(`${nextPrayer.label} ${nextPrayer.time} (${nextPrayer.shortCountdown})`);
    } else if (showNextPrayerInMenuBar) {
      parts.push(`${nextPrayer.label} ${nextPrayer.time}`);
    } else if (showCountdownInMenuBar) {
      parts.push(`${nextPrayer.label} ${nextPrayer.shortCountdown}`);
    }
    return parts.join(' · ');
  }, [showHijriInMenuBar, showNextPrayerInMenuBar, showCountdownInMenuBar, todayHijri, nextPrayer]);

  // Hijri calendar computed values
  const calendarCells = useMemo(
    () => buildHijriCalendarGrid(calYear, calMonth, hijriOffset),
    [calYear, calMonth, hijriOffset]
  );

  const hijriMonthRangeTitle = useMemo(() => {
    const first = new Date(calYear, calMonth - 1, 1);
    const last = new Date(calYear, calMonth, 0);
    const h1 = getHijriDateParts(first, hijriOffset);
    const h2 = getHijriDateParts(last, hijriOffset);
    if (h1.month === h2.month) return `${h1.monthName} ${h1.year} H`;
    return `${h1.monthName} - ${h2.monthName} ${h2.year} H`;
  }, [calYear, calMonth, hijriOffset]);

  const selectedCalHijri = useMemo(
    () => getHijriDateParts(selectedCalDate, hijriOffset),
    [selectedCalDate, hijriOffset]
  );

  const selectedCalSchedule = useMemo(() => {
    const key = formatLocalYMD(selectedCalDate);
    const base =
      monthlyCache?.days[key] ??
      calculateOfflineBaseDay(selectedCalDate, selectedLocation, calcMethod, asrSchool);
    return applyAdjustmentsToSchedule(base, calcMethod, adjustments);
  }, [selectedCalDate, monthlyCache, selectedLocation, calcMethod, asrSchool, adjustments]);

  const activeHotKeyLabel = HOTKEY_OPTIONS.find((o) => o.id === hotKey)?.label ?? '⌥A';

  const hasCustomAdjustments = Object.values(adjustments).some((v) => v !== 0);

  const handleSelectLocation = (loc: AreaLocation) => {
    setSelectedLocation(loc);
    try {
      localStorage.setItem('bedugtimes_preview_area_v3', JSON.stringify(loc));
    } catch {
      // ignore
    }
    setAreaQuery('');
    setActiveTab('schedule');
  };

  const updateAdjustment = (key: keyof PrayerAdjustments, delta: number) => {
    setAdjustments((prev) => ({
      ...prev,
      [key]: Math.max(-10, Math.min(10, prev[key] + delta)),
    }));
  };

  const shiftCalendarMonth = (delta: number) => {
    const d = new Date(calYear, calMonth - 1 + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth() + 1);
  };

  const handleTestSound = () => {
    if (audioMode === 'mute') return;
    setIsPlayingAudio(true);
    const onDone = () => {
      setIsPlayingAudio(false);
      setPlayingTrackLabel(null);
    };
    if (audioMode === 'adzanDefault') {
      setPlayingTrackLabel('Adzan Mesir');
      soundController.playAudioUrl(ADZAN_REGULAR_URL, onDone);
    } else if (audioMode === 'custom' && customAudioUrl) {
      setPlayingTrackLabel('Adzan Lokal');
      soundController.playAudioUrl(customAudioUrl, onDone);
    } else {
      setPlayingTrackLabel(systemSound);
      soundController.playSystemSound(systemSound, onDone);
    }
  };

  const handleTestFajrSound = () => {
    if (fajrAudioMode === 'mute') return;
    if (fajrAudioMode === 'followRegular') {
      handleTestSound();
      return;
    }
    setIsPlayingAudio(true);
    const onDone = () => {
      setIsPlayingAudio(false);
      setPlayingTrackLabel(null);
    };
    if (fajrAudioMode === 'custom' && customFajrAudioUrl) {
      setPlayingTrackLabel('Adzan Subuh Lokal');
      soundController.playAudioUrl(customFajrAudioUrl, onDone);
    } else {
      setPlayingTrackLabel('Adzan Subuh (Fajr)');
      soundController.playAudioUrl(ADZAN_FAJR_URL, onDone);
    }
  };

  const handleTestTarhim = () => {
    if (tarhimMode === 'off') return;
    setIsPlayingAudio(true);
    const onDone = () => {
      setIsPlayingAudio(false);
      setPlayingTrackLabel(null);
    };
    if (tarhimMode === 'custom' && customTarhimUrl) {
      setPlayingTrackLabel('Tarhim Lokal');
      soundController.playAudioUrl(customTarhimUrl, onDone);
    } else {
      setPlayingTrackLabel('Sholawat Tarhim');
      soundController.playAudioUrl(SHOLAWAT_TARHIM_URL, onDone);
    }
  };

  const handleStopSound = () => {
    soundController.stop();
    setIsPlayingAudio(false);
    setPlayingTrackLabel(null);
  };

  const handleCustomAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    const url = URL.createObjectURL(file);
    setCustomAudioUrl(url);
    setCustomAudioName(file.name);
    setAudioMode('custom');
  };

  const handleCustomFajrAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customFajrAudioUrl) URL.revokeObjectURL(customFajrAudioUrl);
    const url = URL.createObjectURL(file);
    setCustomFajrAudioUrl(url);
    setCustomFajrAudioName(file.name);
    setFajrAudioMode('custom');
  };

  const handleCustomTarhimChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customTarhimUrl) URL.revokeObjectURL(customTarhimUrl);
    const url = URL.createObjectURL(file);
    setCustomTarhimUrl(url);
    setCustomTarhimName(file.name);
    setTarhimMode('custom');
  };

  const triggerPreviewNotification = () => {
    if (notifTimerRef.current) window.clearTimeout(notifTimerRef.current);
    setNotification({
      title: `Masuk Waktu ${nextPrayer.label}`,
      body: `Jadwal ${nextPrayer.label} untuk Kec. ${selectedLocation.name} pukul ${nextPrayer.time} ${tzShort}.`,
      timeLabel: 'Baru saja',
    });
    if (nextPrayer.key === 'subuh') {
      if (fajrAudioMode !== 'mute') handleTestFajrSound();
    } else if (audioMode !== 'mute') {
      handleTestSound();
    }
    notifTimerRef.current = window.setTimeout(() => setNotification(null), 5500);
  };

  const macClock = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(now);
    } catch {
      return now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }
  }, [now]);

  const isDark = macTheme === 'dark';
  const todayKey = formatLocalYMD(now);
  const selectedCalKey = formatLocalYMD(selectedCalDate);

  return (
    <div className="w-full">
      {/* Interactive Preview Controls Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/75 p-1 dark:bg-slate-800/85">
          <button
            type="button"
            onClick={() => setMacTheme('light')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              !isDark
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>macOS Terang</span>
          </button>
          <button
            type="button"
            onClick={() => setMacTheme('dark')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              isDark
                ? 'bg-slate-900 text-white shadow-xs dark:bg-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>macOS Gelap</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHijriInMenuBar((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700/80 dark:bg-[#161B22] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>{showHijriInMenuBar ? 'Menu Bar: Tgl Hijriyah Aktif' : 'Tampilkan Hijriyah di Bar'}</span>
          </button>

          <button
            type="button"
            onClick={triggerPreviewNotification}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700/80 dark:bg-[#161B22] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Bell className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Simulasikan Notifikasi</span>
          </button>
        </div>
      </div>

      {/* macOS Desktop Viewport Frame */}
      <div
        className={`relative w-full overflow-hidden rounded-2xl border shadow-xl transition-colors duration-200 ${
          isDark
            ? 'border-slate-800 bg-slate-950 shadow-slate-950/30'
            : 'border-slate-200/90 bg-slate-100 shadow-slate-900/10'
        }`}
        style={{ minHeight: '616px' }}
      >
        <img
          src={isDark ? DARK_WALLPAPER : LIGHT_WALLPAPER}
          alt={isDark ? 'Latar desktop macOS mode gelap' : 'Latar desktop macOS mode terang'}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
        />
        <div
          className={`pointer-events-none absolute inset-0 ${
            isDark
              ? 'bg-gradient-to-b from-black/25 via-transparent to-black/35'
              : 'bg-gradient-to-b from-white/10 via-transparent to-slate-900/10'
          }`}
        />

        {/* Authentic macOS Top Menu Bar */}
        <div
          className={`relative z-20 flex h-8 w-full items-center justify-between px-3.5 text-[12px] backdrop-blur-xl select-none border-b ${
            isDark
              ? 'bg-neutral-950/65 text-white/90 border-white/10'
              : 'bg-white/65 text-slate-900 border-black/8'
          }`}
        >
          <div className="flex items-center gap-4">
            <span className="font-semibold tracking-tight"></span>
            <span className="font-semibold hidden sm:inline">Finder</span>
            <span className="hidden md:inline opacity-80">File</span>
            <span className="hidden md:inline opacity-80">Edit</span>
            <span className="hidden lg:inline opacity-80">View</span>
          </div>

          <div className="flex items-center gap-2.5">
            {!appQuit && (
              <button
                type="button"
                onClick={() => setPopoverOpen((prev) => !prev)}
                aria-expanded={popoverOpen}
                aria-label="Buka jadwal bedugTimes di Menu Bar"
                className={`inline-flex h-6 items-center gap-1.5 rounded px-2 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
                  popoverOpen
                    ? isDark
                      ? 'bg-white/20 text-white'
                      : 'bg-black/12 text-slate-950'
                    : isDark
                    ? 'hover:bg-white/12 text-white'
                    : 'hover:bg-black/8 text-slate-900'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0 fill-current" />
                {menuBarDisplayText && (
                  <span className="font-mono tabular-nums tracking-tight text-[11.5px]">
                    {menuBarDisplayText}
                  </span>
                )}
              </button>
            )}

            <Wifi className="hidden sm:block h-3.5 w-3.5 opacity-85" />
            <span className="hidden sm:inline font-mono text-[11.5px] tabular-nums opacity-90 whitespace-nowrap">
              {macClock}
            </span>
          </div>
        </div>

        {/* Simulated macOS Notification Banner */}
        {notification && (
          <div
            role="status"
            className={`animate-popover-in absolute top-11 left-4 z-30 flex w-[308px] items-start gap-3 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-2xl ${
              isDark
                ? 'border-white/15 bg-neutral-900/85 text-white'
                : 'border-black/10 bg-white/88 text-slate-900'
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Moon className="h-4.5 w-4.5 fill-current" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold">{notification.title}</p>
                <span className={`text-[10.5px] shrink-0 ${isDark ? 'text-white/50' : 'text-slate-500'}`}>
                  {notification.timeLabel}
                </span>
              </div>
              <p className={`mt-0.5 text-[11.5px] leading-snug ${isDark ? 'text-white/75' : 'text-slate-600'}`}>
                {notification.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label="Tutup notifikasi"
              className={`rounded p-0.5 transition-colors ${
                isDark ? 'text-white/50 hover:text-white' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Desktop Stage Area */}
        <div className="relative z-10 flex min-h-[584px] w-full flex-col items-end px-4 pt-2 pb-6 sm:px-6">
          {appQuit ? (
            <div className="m-auto flex flex-col items-center text-center">
              <div
                className={`rounded-2xl border px-6 py-5 backdrop-blur-xl shadow-lg ${
                  isDark
                    ? 'border-white/12 bg-neutral-900/80 text-white'
                    : 'border-black/10 bg-white/85 text-slate-900'
                }`}
              >
                <p className="text-sm font-semibold">bedugTimes telah ditutup dari Menu Bar</p>
                <p className={`mt-1 text-xs ${isDark ? 'text-white/65' : 'text-slate-600'}`}>
                  Klik tombol di bawah untuk menjalankan kembali pratinjau aplikasi.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAppQuit(false);
                    setPopoverOpen(true);
                    setActiveTab('schedule');
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  <Moon className="h-3.5 w-3.5 fill-current" />
                  <span>Buka Kembali bedugTimes</span>
                </button>
              </div>
            </div>
          ) : popoverOpen ? (
            <div className="animate-popover-in relative mr-0 sm:mr-14 w-full max-w-[342px]">
              <div
                aria-hidden="true"
                className={`ml-auto mr-12 h-2.5 w-2.5 -mb-1.5 rotate-45 border-t border-l ${
                  isDark ? 'border-white/15 bg-neutral-900/90' : 'border-black/10 bg-white/92'
                }`}
              />

              <div
                className={`overflow-hidden rounded-xl border shadow-2xl backdrop-blur-2xl ${
                  isDark
                    ? 'border-white/15 bg-neutral-900/88 text-slate-100 shadow-black/60'
                    : 'border-black/10 bg-white/90 text-slate-900 shadow-slate-900/20'
                }`}
              >
                {/* Popover Header */}
                <div
                  className={`flex items-start justify-between gap-2 px-3.5 py-2.5 border-b ${
                    isDark ? 'border-white/10' : 'border-black/8'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold leading-tight">
                      Kec. {selectedLocation.name}
                    </p>
                    <p
                      className={`mt-0.5 truncate text-[11px] ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {selectedLocation.region}, {selectedLocation.province} · {tzShort}
                    </p>
                    {showHijriInPopover ? (
                      <p
                        className={`mt-0.5 truncate text-[11px] font-medium ${
                          isDark ? 'text-emerald-400' : 'text-emerald-700'
                        }`}
                      >
                        {formatIndonesianGregorian(now)} · {todayHijri.formatted}
                      </p>
                    ) : (
                      <p
                        className={`mt-0.5 truncate text-[11px] ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {formatIndonesianGregorian(now)}
                      </p>
                    )}
                  </div>

                  {isPlayingAudio ? (
                    <button
                      type="button"
                      onClick={handleStopSound}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-500/15 px-2 py-1 text-[11px] font-medium text-red-600 transition-colors hover:bg-red-500/25 dark:text-red-400"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>Hentikan</span>
                    </button>
                  ) : (
                    <span
                      className={`shrink-0 pt-0.5 text-[10.5px] font-medium whitespace-nowrap ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {methodOption.shortLabel}
                    </span>
                  )}
                </div>

                {/* TAB 1: Jadwal Sholat */}
                {activeTab === 'schedule' && (
                  <div>
                    <div
                      className={`flex items-center justify-between px-3.5 py-2.5 border-b ${
                        isDark ? 'bg-emerald-500/12 border-white/8' : 'bg-emerald-600/8 border-black/6'
                      }`}
                    >
                      <div>
                        <p className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {nextPrayer.isTomorrow ? 'Sholat Berikutnya (Besok)' : 'Sholat Berikutnya'}
                        </p>
                        <div className="mt-0.5 flex items-baseline gap-2">
                          <span className="text-[18px] font-semibold tracking-tight">{nextPrayer.label}</span>
                          <span
                            className={`font-mono text-[13.5px] font-medium tabular-nums ${
                              isDark ? 'text-emerald-400' : 'text-emerald-700'
                            }`}
                          >
                            {nextPrayer.time}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span
                          className={`font-mono text-[15px] font-semibold tabular-nums ${
                            isDark ? 'text-emerald-400' : 'text-emerald-700'
                          }`}
                        >
                          {nextPrayer.fullCountdown}
                        </span>
                      </div>
                    </div>

                    <div className="px-2 py-2 space-y-0.5">
                      {prayerRows.map((row) => {
                        const isNext =
                          (!nextPrayer.isTomorrow && nextPrayer.key === row.key) ||
                          (nextPrayer.isTomorrow && row.key === 'subuh');
                        return (
                          <div
                            key={row.key}
                            className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors duration-100 ${
                              isNext
                                ? isDark
                                  ? 'bg-emerald-500/18 text-emerald-300 font-semibold'
                                  : 'bg-emerald-600/12 text-emerald-800 font-semibold'
                                : isDark
                                ? 'hover:bg-white/7 text-slate-200'
                                : 'hover:bg-black/5 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  isNext
                                    ? ''
                                    : row.isObligatory
                                    ? 'font-medium'
                                    : isDark
                                    ? 'text-slate-400'
                                    : 'text-slate-500'
                                }
                              >
                                {row.label}
                              </span>
                              {isNext && (
                                <span
                                  className={`text-[10.5px] font-medium ${
                                    isDark ? 'text-emerald-400' : 'text-emerald-700'
                                  }`}
                                >
                                  Berikutnya
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-mono tabular-nums ${
                                isNext
                                  ? ''
                                  : row.isObligatory
                                  ? ''
                                  : isDark
                                  ? 'text-slate-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {row.time}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TAB 2: Tanggalan Hijriyah Interaktif */}
                {activeTab === 'hijri' && (
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2 pb-2.5">
                      <div className="min-w-0">
                        <p
                          className={`truncate text-xs font-semibold ${
                            isDark ? 'text-emerald-400' : 'text-emerald-700'
                          }`}
                        >
                          {hijriMonthRangeTitle}
                        </p>
                        <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {formatIndonesianMonthYear(calYear, calMonth)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(-1)}
                          aria-label="Bulan sebelumnya"
                          className={`rounded-md p-1 transition-colors ${
                            isDark ? 'hover:bg-white/10' : 'hover:bg-black/6'
                          }`}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCalYear(now.getFullYear());
                            setCalMonth(now.getMonth() + 1);
                            setSelectedCalDate(now);
                          }}
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                            isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-black/6 text-slate-700'
                          }`}
                        >
                          Hari Ini
                        </button>
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(1)}
                          aria-label="Bulan berikutnya"
                          className={`rounded-md p-1 transition-colors ${
                            isDark ? 'hover:bg-white/10' : 'hover:bg-black/6'
                          }`}
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-0.5 text-center">
                      {DAY_HEADERS.map((h) => (
                        <div
                          key={h}
                          className={`pb-1 text-[10px] font-medium ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {h}
                        </div>
                      ))}

                      {calendarCells.map((cell) => {
                        const isToday = cell.dateKey === todayKey;
                        const isSelected = cell.dateKey === selectedCalKey;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            onClick={() => setSelectedCalDate(cell.date)}
                            className={`flex flex-col items-center justify-center rounded-md py-1 transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white'
                                : isToday
                                ? isDark
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-emerald-600/14 text-emerald-800'
                                : isDark
                                ? 'hover:bg-white/8'
                                : 'hover:bg-black/5'
                            } ${!cell.inCurrentMonth && !isSelected ? 'opacity-35' : ''}`}
                          >
                            <span className="font-mono text-[11px] font-medium leading-tight tabular-nums">
                              {cell.gregorianDay}
                            </span>
                            <span
                              className={`font-mono text-[9px] leading-tight tabular-nums ${
                                isSelected
                                  ? 'text-white/85'
                                  : cell.hijri.isAyyamulBidh
                                  ? isDark
                                    ? 'text-emerald-400 font-semibold'
                                    : 'text-emerald-700 font-semibold'
                                  : isDark
                                  ? 'text-slate-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {cell.hijri.day}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected date Hijri detail + 5 obligatory prayer times */}
                    <div
                      className={`mt-2.5 border-t pt-2.5 ${
                        isDark ? 'border-white/10' : 'border-black/8'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold truncate">{selectedCalHijri.formatted}</span>
                        {selectedCalHijri.holiday ? (
                          <span className={`shrink-0 font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                            {selectedCalHijri.holiday}
                          </span>
                        ) : selectedCalHijri.isAyyamulBidh ? (
                          <span className={`shrink-0 font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                            Puasa Ayyamul Bidh
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-2 grid grid-cols-5 gap-1 text-center">
                        {(
                          [
                            { label: 'Subuh', time: selectedCalSchedule.subuh },
                            { label: 'Dzuhur', time: selectedCalSchedule.dzuhur },
                            { label: 'Ashar', time: selectedCalSchedule.ashar },
                            { label: 'Maghrib', time: selectedCalSchedule.maghrib },
                            { label: 'Isya', time: selectedCalSchedule.isya },
                          ] as const
                        ).map((p) => (
                          <div key={p.label}>
                            <p className={`text-[9.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {p.label}
                            </p>
                            <p className="font-mono text-[11px] font-medium tabular-nums">{p.time}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: Area Kecamatan Picker */}
                {activeTab === 'area' && (
                  <div className="p-3">
                    <div
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 border ${
                        isDark
                          ? 'border-white/12 bg-white/6 text-white'
                          : 'border-black/10 bg-black/4 text-slate-900'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      <input
                        type="text"
                        value={areaQuery}
                        onChange={(e) => setAreaQuery(e.target.value)}
                        placeholder="Cari Kecamatan / Kelurahan (mis. Serpong)..."
                        className="w-full bg-transparent text-xs outline-none placeholder:opacity-55"
                        autoFocus
                      />
                      {isSearchingArea ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin opacity-60" />
                      ) : areaQuery ? (
                        <button
                          type="button"
                          onClick={() => setAreaQuery('')}
                          aria-label="Hapus pencarian"
                          className="opacity-60 hover:opacity-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-2 max-h-[272px] overflow-y-auto pr-0.5 space-y-0.5">
                      {areaResults.length === 0 ? (
                        <p className="py-8 text-center text-xs opacity-60">
                          Kecamatan tidak ditemukan. Coba nama kecamatan lain.
                        </p>
                      ) : (
                        areaResults.map((loc) => {
                          const isSelected = loc.id === selectedLocation.id;
                          return (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() => handleSelectLocation(loc)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                                isSelected
                                  ? isDark
                                    ? 'bg-emerald-500/18 text-emerald-300'
                                    : 'bg-emerald-600/12 text-emerald-800'
                                  : isDark
                                  ? 'hover:bg-white/8 text-slate-200'
                                  : 'hover:bg-black/5 text-slate-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className={`truncate text-[12.5px] ${isSelected ? 'font-semibold' : 'font-medium'}`}>
                                  {loc.name}
                                </p>
                                <p className={`truncate text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  {loc.region}, {loc.province} · {getTimezoneShortLabel(loc.timezone)}
                                </p>
                              </div>
                              {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 4: Pengaturan (Menu Bar, Hijriyah, Metode, Madzhab, Koreksi Menit, Suara) */}
                {activeTab === 'settings' && (
                  <div className="max-h-[330px] overflow-y-auto p-3.5 space-y-3 text-xs">
                    <div className="space-y-2">
                      <p className={`text-[10.5px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Tampilan Menu Bar &amp; Hijriyah
                      </p>

                      {(
                        [
                          {
                            label: 'Tampilkan Sholat Berikutnya',
                            checked: showNextPrayerInMenuBar,
                            toggle: () => setShowNextPrayerInMenuBar((v) => !v),
                          },
                          {
                            label: 'Tampilkan Hitung Mundur',
                            checked: showCountdownInMenuBar,
                            toggle: () => setShowCountdownInMenuBar((v) => !v),
                          },
                          {
                            label: 'Tampilkan Tgl Hijriyah di Menu Bar',
                            checked: showHijriInMenuBar,
                            toggle: () => setShowHijriInMenuBar((v) => !v),
                          },
                          {
                            label: 'Tampilkan Tgl Hijriyah di Popup',
                            checked: showHijriInPopover,
                            toggle: () => setShowHijriInPopover((v) => !v),
                          },
                        ] as const
                      ).map((item) => (
                        <div key={item.label} className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[11.5px]">{item.label}</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.checked}
                            onClick={item.toggle}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              item.checked ? 'bg-emerald-600' : isDark ? 'bg-white/20' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                                item.checked ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>
                      ))}

                      <div
                        className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-mono tabular-nums ${
                          isDark ? 'bg-white/6 text-slate-200' : 'bg-black/4 text-slate-800'
                        }`}
                      >
                        <Moon className="h-3 w-3 shrink-0 fill-current text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate">
                          {menuBarDisplayText || 'Ikon saja di Menu Bar'}
                        </span>
                      </div>
                    </div>

                    <div className={`border-t pt-2.5 ${isDark ? 'border-white/10' : 'border-black/8'}`} />

                    {/* Calculation Method */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium shrink-0">Metode</span>
                      <select
                        value={calcMethod}
                        onChange={(e) => setCalcMethod(e.target.value as CalculationMethodId)}
                        aria-label="Metode perhitungan sholat"
                        className={`max-w-[188px] rounded-md border px-2 py-1 text-[11px] outline-none ${
                          isDark
                            ? 'border-white/15 bg-neutral-800 text-white'
                            : 'border-black/12 bg-white text-slate-900'
                        }`}
                      >
                        {CALCULATION_METHODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Asr Madzhab */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">Madzhab Ashar</span>
                      <select
                        value={asrSchool}
                        onChange={(e) => setAsrSchool(e.target.value as AsrSchool)}
                        aria-label="Madzhab waktu Ashar"
                        className={`rounded-md border px-2 py-1 text-[11px] outline-none ${
                          isDark
                            ? 'border-white/15 bg-neutral-800 text-white'
                            : 'border-black/12 bg-white text-slate-900'
                        }`}
                      >
                        <option value="shafi">Syafi&apos;i (Standar)</option>
                        <option value="hanafi">Hanafi</option>
                      </select>
                    </div>

                    {/* Hijri Day Offset */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">Koreksi Hijriyah</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHijriOffset((v) => Math.max(-2, v - 1))}
                          aria-label="Kurangi 1 hari Hijriyah"
                          className={`rounded border p-1 ${
                            isDark ? 'border-white/15 hover:bg-white/10' : 'border-black/12 hover:bg-black/5'
                          }`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-12 text-center font-mono text-[11px] tabular-nums">
                          {hijriOffset === 0 ? '0 hari' : `${hijriOffset > 0 ? '+' : ''}${hijriOffset} hari`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setHijriOffset((v) => Math.min(2, v + 1))}
                          aria-label="Tambah 1 hari Hijriyah"
                          className={`rounded border p-1 ${
                            isDark ? 'border-white/15 hover:bg-white/10' : 'border-black/12 hover:bg-black/5'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Per-prayer Manual Minute Corrections */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Koreksi Manual (Menit)</span>
                        {hasCustomAdjustments && (
                          <button
                            type="button"
                            onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                            className={`text-[10.5px] font-medium ${
                              isDark ? 'text-emerald-400' : 'text-emerald-700'
                            }`}
                          >
                            Reset 0
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ADJUSTMENT_KEYS.map(({ key, label }) => {
                          const val = adjustments[key];
                          return (
                            <div
                              key={key}
                              className={`flex items-center justify-between rounded-md px-2 py-1 ${
                                isDark ? 'bg-white/6' : 'bg-black/4'
                              }`}
                            >
                              <span className={`text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                                {label}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateAdjustment(key, -1)}
                                  aria-label={`Kurangi menit ${label}`}
                                  className={`rounded p-0.5 ${isDark ? 'hover:bg-white/12' : 'hover:bg-black/8'}`}
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                                <span className="w-6 text-center font-mono text-[10.5px] tabular-nums">
                                  {val === 0 ? '0' : `${val > 0 ? '+' : ''}${val}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateAdjustment(key, 1)}
                                  aria-label={`Tambah menit ${label}`}
                                  className={`rounded p-0.5 ${isDark ? 'hover:bg-white/12' : 'hover:bg-black/8'}`}
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className={`border-t pt-2.5 space-y-2.5 ${isDark ? 'border-white/10' : 'border-black/8'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Pintasan Global</span>
                        <select
                          value={hotKey}
                          onChange={(e) => setHotKey(e.target.value as HotKeyId)}
                          aria-label="Pilih pintasan keyboard global"
                          className={`rounded-md border px-2 py-1 font-mono text-[11px] outline-none ${
                            isDark
                              ? 'border-white/15 bg-neutral-800 text-white'
                              : 'border-black/12 bg-white text-slate-900'
                          }`}
                        >
                          {HOTKEY_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Pengingat Pra-Adzan</span>
                        <select
                          value={preReminderMinutes}
                          onChange={(e) => setPreReminderMinutes(Number(e.target.value))}
                          aria-label="Waktu pengingat sebelum adzan"
                          className={`rounded-md border px-2 py-1 text-[11px] outline-none ${
                            isDark
                              ? 'border-white/15 bg-neutral-800 text-white'
                              : 'border-black/12 bg-white text-slate-900'
                          }`}
                        >
                          <option value={0}>Mati</option>
                          <option value={5}>5 menit</option>
                          <option value={10}>10 menit</option>
                          <option value={15}>15 menit</option>
                        </select>
                      </div>

                      {/* Suara Adzan (Dzuhur, Ashar, Maghrib, Isya) */}
                      <div className="space-y-2">
                        <span className="block font-medium">Suara Adzan (Dzuhur - Isya)</span>
                        <div className={`grid grid-cols-4 gap-1 rounded-lg p-0.5 ${isDark ? 'bg-white/8' : 'bg-black/6'}`}>
                          {(
                            [
                              { id: 'adzanDefault', label: 'Mesir' },
                              { id: 'system', label: 'macOS' },
                              { id: 'custom', label: 'File' },
                              { id: 'mute', label: 'Bisu' },
                            ] as Array<{ id: AudioMode; label: string }>
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setAudioMode(mode.id)}
                              className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                                audioMode === mode.id
                                  ? isDark
                                    ? 'bg-neutral-700 text-white shadow-xs'
                                    : 'bg-white text-slate-900 shadow-xs'
                                  : isDark
                                  ? 'text-slate-300 hover:text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        {audioMode === 'adzanDefault' && (
                          <p className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Default: Adzan Mesir untuk waktu Dzuhur, Ashar, Maghrib, dan Isya.
                          </p>
                        )}

                        {audioMode === 'system' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Nada bawaan</span>
                            <select
                              value={systemSound}
                              onChange={(e) => setSystemSound(e.target.value as MacSystemSound)}
                              aria-label="Pilih nada bawaan macOS"
                              className={`rounded-md border px-2 py-1 text-[11px] outline-none ${
                                isDark
                                  ? 'border-white/15 bg-neutral-800 text-white'
                                  : 'border-black/12 bg-white text-slate-900'
                              }`}
                            >
                              {SYSTEM_SOUNDS.map((snd) => (
                                <option key={snd} value={snd}>
                                  {snd}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {audioMode === 'custom' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {customAudioName ?? 'Belum ada file .mp3/.m4a'}
                            </span>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".mp3,.m4a,.wav,audio/*"
                              onChange={handleCustomAudioChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                                isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <Upload className="h-3 w-3" />
                              <span>Pilih File</span>
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={handleTestSound}
                            disabled={audioMode === 'mute'}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            {audioMode === 'mute' ? (
                              <VolumeX className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3 w-3 fill-current" />
                            )}
                            <span>Tes Adzan</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleStopSound}
                            disabled={!isPlayingAudio}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <Square className="h-3 w-3 fill-current" />
                            <span>Hentikan</span>
                          </button>
                        </div>
                      </div>

                      {/* Suara Adzan Subuh (Fajr) */}
                      <div className={`border-t pt-2.5 space-y-2 ${isDark ? 'border-white/10' : 'border-black/8'}`}>
                        <span className="block font-medium">Suara Adzan Subuh (Fajr)</span>
                        <div className={`grid grid-cols-4 gap-1 rounded-lg p-0.5 ${isDark ? 'bg-white/8' : 'bg-black/6'}`}>
                          {(
                            [
                              { id: 'defaultFajr', label: 'Subuh' },
                              { id: 'custom', label: 'File' },
                              { id: 'followRegular', label: 'Sama' },
                              { id: 'mute', label: 'Bisu' },
                            ] as Array<{ id: FajrAudioMode; label: string }>
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setFajrAudioMode(mode.id)}
                              className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                                fajrAudioMode === mode.id
                                  ? isDark
                                    ? 'bg-neutral-700 text-white shadow-xs'
                                    : 'bg-white text-slate-900 shadow-xs'
                                  : isDark
                                  ? 'text-slate-300 hover:text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        {fajrAudioMode === 'defaultFajr' && (
                          <p className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Default: Adzan Subuh (Fajr) khusus saat masuk waktu Subuh.
                          </p>
                        )}

                        {fajrAudioMode === 'followRegular' && (
                          <p className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Mengikuti pengaturan Suara Adzan reguler di atas.
                          </p>
                        )}

                        {fajrAudioMode === 'custom' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {customFajrAudioName ?? 'Belum ada file adzan Subuh'}
                            </span>
                            <input
                              ref={fajrFileInputRef}
                              type="file"
                              accept=".mp3,.m4a,.wav,audio/*"
                              onChange={handleCustomFajrAudioChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => fajrFileInputRef.current?.click()}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                                isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <Upload className="h-3 w-3" />
                              <span>Pilih File</span>
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={handleTestFajrSound}
                            disabled={
                              fajrAudioMode === 'mute' ||
                              (fajrAudioMode === 'followRegular' && audioMode === 'mute')
                            }
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            {fajrAudioMode === 'mute' ? (
                              <VolumeX className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3 w-3 fill-current" />
                            )}
                            <span>Tes Subuh</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleStopSound}
                            disabled={!isPlayingAudio}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <Square className="h-3 w-3 fill-current" />
                            <span>Hentikan</span>
                          </button>
                        </div>
                      </div>

                      {/* Sholawat Tarhim (Menjelang Waktu Sholat) */}
                      <div className={`border-t pt-2.5 space-y-2 ${isDark ? 'border-white/10' : 'border-black/8'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">Sholawat Tarhim</span>
                          <select
                            value={tarhimMinutes}
                            onChange={(e) => setTarhimMinutes(Number(e.target.value))}
                            disabled={tarhimMode === 'off'}
                            aria-label="Waktu putar sholawat tarhim sebelum adzan"
                            className={`rounded-md border px-2 py-0.5 text-[10.5px] outline-none disabled:opacity-40 ${
                              isDark
                                ? 'border-white/15 bg-neutral-800 text-white'
                                : 'border-black/12 bg-white text-slate-900'
                            }`}
                          >
                            <option value={5}>5 mnt sebelum</option>
                            <option value={10}>10 mnt sebelum</option>
                            <option value={15}>15 mnt sebelum</option>
                          </select>
                        </div>

                        <div className={`grid grid-cols-3 gap-1 rounded-lg p-0.5 ${isDark ? 'bg-white/8' : 'bg-black/6'}`}>
                          {(
                            [
                              { id: 'defaultTarhim', label: 'Tarhim Klasik' },
                              { id: 'custom', label: 'File Lokal' },
                              { id: 'off', label: 'Mati' },
                            ] as Array<{ id: TarhimMode; label: string }>
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setTarhimMode(mode.id)}
                              className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                                tarhimMode === mode.id
                                  ? isDark
                                    ? 'bg-neutral-700 text-white shadow-xs'
                                    : 'bg-white text-slate-900 shadow-xs'
                                  : isDark
                                  ? 'text-slate-300 hover:text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        {tarhimMode === 'custom' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {customTarhimName ?? 'Belum ada file tarhim'}
                            </span>
                            <input
                              ref={tarhimFileInputRef}
                              type="file"
                              accept=".mp3,.m4a,.wav,audio/*"
                              onChange={handleCustomTarhimChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => tarhimFileInputRef.current?.click()}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                                isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <Upload className="h-3 w-3" />
                              <span>Pilih File</span>
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={handleTestTarhim}
                            disabled={tarhimMode === 'off'}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Tes Tarhim</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleStopSound}
                            disabled={!isPlayingAudio}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                              isDark ? 'border-white/15 bg-white/8 hover:bg-white/14' : 'border-black/12 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <Square className="h-3 w-3 fill-current" />
                            <span>Hentikan</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Popover Footer Bar */}
                <div
                  className={`flex items-center justify-between gap-0.5 border-t px-1.5 py-1.5 ${
                    isDark ? 'border-white/10 bg-white/[0.02]' : 'border-black/8 bg-black/[0.015]'
                  }`}
                >
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => loadSchedule(selectedLocation, calcMethod, asrSchool, true)}
                      title="Segarkan jadwal"
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                        isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-black/6 text-slate-700'
                      }`}
                    >
                      <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                      <span>Segar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab((t) => (t === 'hijri' ? 'schedule' : 'hijri'))}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                        activeTab === 'hijri'
                          ? isDark
                            ? 'bg-emerald-500/20 text-emerald-300 font-medium'
                            : 'bg-emerald-600/12 text-emerald-800 font-medium'
                          : isDark
                          ? 'hover:bg-white/10 text-slate-200'
                          : 'hover:bg-black/6 text-slate-700'
                      }`}
                    >
                      <Calendar className="h-3 w-3" />
                      <span>Hijriyah</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab((t) => (t === 'area' ? 'schedule' : 'area'))}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                        activeTab === 'area'
                          ? isDark
                            ? 'bg-emerald-500/20 text-emerald-300 font-medium'
                            : 'bg-emerald-600/12 text-emerald-800 font-medium'
                          : isDark
                          ? 'hover:bg-white/10 text-slate-200'
                          : 'hover:bg-black/6 text-slate-700'
                      }`}
                    >
                      <MapPin className="h-3 w-3" />
                      <span>Area</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab((t) => (t === 'settings' ? 'schedule' : 'settings'))}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                        activeTab === 'settings'
                          ? isDark
                            ? 'bg-emerald-500/20 text-emerald-300 font-medium'
                            : 'bg-emerald-600/12 text-emerald-800 font-medium'
                          : isDark
                          ? 'hover:bg-white/10 text-slate-200'
                          : 'hover:bg-black/6 text-slate-700'
                      }`}
                    >
                      <Settings className="h-3 w-3" />
                      <span>Atur</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleStopSound();
                      setPopoverOpen(false);
                      setAppQuit(true);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                      isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-black/6 text-slate-600'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="m-auto flex flex-col items-center text-center">
              <div
                className={`rounded-xl border px-5 py-3.5 backdrop-blur-xl shadow-lg ${
                  isDark ? 'border-white/12 bg-neutral-900/75 text-white' : 'border-black/10 bg-white/82 text-slate-900'
                }`}
              >
                <p className="text-xs font-medium">
                  Klik waktu sholat di Menu Bar atas atau tekan{' '}
                  <span className="font-mono font-semibold">{activeHotKeyLabel}</span> untuk membuka popup.
                </p>
              </div>
            </div>
          )}

          {!appQuit && (
            <div
              className={`mt-auto self-start rounded-lg px-2.5 py-1 text-[11px] backdrop-blur-md ${
                isDark ? 'bg-black/45 text-white/80' : 'bg-white/75 text-slate-800'
              }`}
            >
              Pintasan: <span className="font-mono font-medium">{activeHotKeyLabel}</span>
              <span className="mx-1.5 opacity-50">·</span>
              Koordinat:{' '}
              <span className="font-mono tabular-nums">
                {selectedLocation.lat.toFixed(3)}, {selectedLocation.lon.toFixed(3)}
              </span>
              {isPlayingAudio && (
                <>
                  <span className="mx-1.5 opacity-50">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                    <Volume2 className="h-3 w-3" />
                    {playingTrackLabel ?? 'Memutar'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
