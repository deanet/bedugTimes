export interface AreaLocation {
  id: string;
  name: string;      // e.g. "Kebayoran Baru"
  region: string;    // e.g. "Jakarta Selatan"
  province: string;  // e.g. "DKI Jakarta"
  lat: number;
  lon: number;
  timezone: string;  // e.g. "Asia/Jakarta"
}

export type CalculationMethodId =
  | 'kemenag_android'
  | 'kemenag_ihtiyat'
  | 'muis'
  | 'mwl'
  | 'makkah'
  | 'isna';

export type AsrSchool = 'shafi' | 'hanafi';

export interface PrayerAdjustments {
  subuh: number;
  terbit: number;
  dzuhur: number;
  ashar: number;
  maghrib: number;
  isya: number;
}

export const DEFAULT_ADJUSTMENTS: PrayerAdjustments = {
  subuh: 0,
  terbit: 0,
  dzuhur: 0,
  ashar: 0,
  maghrib: 0,
  isya: 0,
};

export interface CalculationMethodOption {
  id: CalculationMethodId;
  label: string;
  shortLabel: string;
  aladhanMethod: number;
  fajrAngle: number;
  ishaAngle: number;
  ishaMinutesAfterMaghrib?: number;
  ihtiyatObligatory: number;
  ihtiyatSunrise: number;
}

export const CALCULATION_METHODS: CalculationMethodOption[] = [
  {
    id: 'kemenag_android',
    label: 'Kemenag RI (Prayer Times)',
    shortLabel: 'Kemenag · Aladhan',
    aladhanMethod: 20,
    fajrAngle: 20,
    ishaAngle: 18,
    ihtiyatObligatory: 0,
    ihtiyatSunrise: 0,
  },
  {
    id: 'kemenag_ihtiyat',
    label: 'Kemenag RI + Ihtiyat (+2m)',
    shortLabel: 'Kemenag +2m',
    aladhanMethod: 20,
    fajrAngle: 20,
    ishaAngle: 18,
    ihtiyatObligatory: 2,
    ihtiyatSunrise: -2,
  },
  {
    id: 'muis',
    label: 'MUIS Singapura (20° / 18°)',
    shortLabel: 'MUIS',
    aladhanMethod: 11,
    fajrAngle: 20,
    ishaAngle: 18,
    ihtiyatObligatory: 0,
    ihtiyatSunrise: 0,
  },
  {
    id: 'mwl',
    label: 'Muslim World League (18° / 17°)',
    shortLabel: 'MWL',
    aladhanMethod: 3,
    fajrAngle: 18,
    ishaAngle: 17,
    ihtiyatObligatory: 0,
    ihtiyatSunrise: 0,
  },
  {
    id: 'makkah',
    label: 'Umm Al-Qura, Makkah',
    shortLabel: 'Umm Al-Qura',
    aladhanMethod: 4,
    fajrAngle: 18.5,
    ishaAngle: 0,
    ishaMinutesAfterMaghrib: 90,
    ihtiyatObligatory: 0,
    ihtiyatSunrise: 0,
  },
  {
    id: 'isna',
    label: 'ISNA (15° / 15°)',
    shortLabel: 'ISNA',
    aladhanMethod: 2,
    fajrAngle: 15,
    ishaAngle: 15,
    ihtiyatObligatory: 0,
    ihtiyatSunrise: 0,
  },
];

export interface DailySchedule {
  date: string; // YYYY-MM-DD
  imsak: string;
  subuh: string;
  terbit: string;
  dhuha: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
}

export interface PrayerRow {
  key: 'imsak' | 'subuh' | 'terbit' | 'dhuha' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';
  label: string;
  time: string;
  isObligatory: boolean;
}

export interface NextPrayerInfo {
  key: PrayerRow['key'];
  label: string;
  time: string;
  remainingSeconds: number;
  shortCountdown: string;
  fullCountdown: string;
  isTomorrow: boolean;
}

export interface MonthlyCachePayload {
  locationId: string;
  locationName: string;
  year: number;
  month: number;
  methodId: CalculationMethodId;
  school: AsrSchool;
  fetchedAt: string;
  source: 'aladhan' | 'offline';
  days: Record<string, DailySchedule>;
}

export interface HijriDateParts {
  day: number;
  month: number; // 1..12
  monthName: string;
  year: number;
  formatted: string;
  isAyyamulBidh: boolean;
  holiday?: string;
}

export interface CalendarCell {
  date: Date;
  dateKey: string;
  inCurrentMonth: boolean;
  gregorianDay: number;
  hijri: HijriDateParts;
}

export const INDONESIAN_HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadhan',
  'Syawal',
  'Zulkaidah',
  'Zulhijah',
];

export const PRESET_KECAMATAN: AreaLocation[] = [
  { id: 'kec-sedayu', name: 'Sedayu', region: 'Kab. Bantul', province: 'DI Yogyakarta', lat: -7.8136, lon: 110.2583, timezone: 'Asia/Jakarta' },
  { id: 'kec-menteng', name: 'Menteng', region: 'Jakarta Pusat', province: 'DKI Jakarta', lat: -6.1950, lon: 106.8322, timezone: 'Asia/Jakarta' },
  { id: 'kec-kebayoran-baru', name: 'Kebayoran Baru', region: 'Jakarta Selatan', province: 'DKI Jakarta', lat: -6.2428, lon: 106.8046, timezone: 'Asia/Jakarta' },
  { id: 'kec-cibubur', name: 'Cibubur', region: 'Jakarta Timur', province: 'DKI Jakarta', lat: -6.3510, lon: 106.8765, timezone: 'Asia/Jakarta' },
  { id: 'kec-kelapa-gading', name: 'Kelapa Gading', region: 'Jakarta Utara', province: 'DKI Jakarta', lat: -6.1604, lon: 106.9058, timezone: 'Asia/Jakarta' },
  { id: 'kec-kembangan', name: 'Kembangan', region: 'Jakarta Barat', province: 'DKI Jakarta', lat: -6.1912, lon: 106.7426, timezone: 'Asia/Jakarta' },
  { id: 'kec-serpong', name: 'Serpong', region: 'Tangerang Selatan', province: 'Banten', lat: -6.3169, lon: 106.6642, timezone: 'Asia/Jakarta' },
  { id: 'kec-bintaro', name: 'Pondok Aren', region: 'Tangerang Selatan', province: 'Banten', lat: -6.2654, lon: 106.7161, timezone: 'Asia/Jakarta' },
  { id: 'kec-beji', name: 'Beji', region: 'Kota Depok', province: 'Jawa Barat', lat: -6.3734, lon: 106.8172, timezone: 'Asia/Jakarta' },
  { id: 'kec-bekasi-selatan', name: 'Bekasi Selatan', region: 'Kota Bekasi', province: 'Jawa Barat', lat: -6.2588, lon: 106.9886, timezone: 'Asia/Jakarta' },
  { id: 'kec-bogor-tengah', name: 'Bogor Tengah', region: 'Kota Bogor', province: 'Jawa Barat', lat: -6.5971, lon: 106.7996, timezone: 'Asia/Jakarta' },
  { id: 'kec-coblong', name: 'Coblong', region: 'Kota Bandung', province: 'Jawa Barat', lat: -6.8899, lon: 107.6152, timezone: 'Asia/Jakarta' },
  { id: 'kec-cicendo', name: 'Cicendo', region: 'Kota Bandung', province: 'Jawa Barat', lat: -6.9042, lon: 107.5892, timezone: 'Asia/Jakarta' },
  { id: 'kec-cimahi-tengah', name: 'Cimahi Tengah', region: 'Kota Cimahi', province: 'Jawa Barat', lat: -6.8722, lon: 107.5425, timezone: 'Asia/Jakarta' },
  { id: 'kec-tembalang', name: 'Tembalang', region: 'Kota Semarang', province: 'Jawa Tengah', lat: -7.0545, lon: 110.4400, timezone: 'Asia/Jakarta' },
  { id: 'kec-laweyan', name: 'Laweyan', region: 'Kota Surakarta', province: 'Jawa Tengah', lat: -7.5698, lon: 110.7938, timezone: 'Asia/Jakarta' },
  { id: 'kec-depok-sleman', name: 'Depok', region: 'Kab. Sleman', province: 'DI Yogyakarta', lat: -7.7634, lon: 110.3982, timezone: 'Asia/Jakarta' },
  { id: 'kec-gondokusuman', name: 'Gondokusuman', region: 'Kota Yogyakarta', province: 'DI Yogyakarta', lat: -7.7852, lon: 110.3821, timezone: 'Asia/Jakarta' },
  { id: 'kec-gubeng', name: 'Gubeng', region: 'Kota Surabaya', province: 'Jawa Timur', lat: -7.2749, lon: 112.7536, timezone: 'Asia/Jakarta' },
  { id: 'kec-lowokwaru', name: 'Lowokwaru', region: 'Kota Malang', province: 'Jawa Timur', lat: -7.9438, lon: 112.6177, timezone: 'Asia/Jakarta' },
  { id: 'kec-medan-baru', name: 'Medan Baru', region: 'Kota Medan', province: 'Sumatera Utara', lat: 3.5728, lon: 98.6594, timezone: 'Asia/Jakarta' },
  { id: 'kec-ilir-timur', name: 'Ilir Timur I', region: 'Kota Palembang', province: 'Sumatera Selatan', lat: -2.9761, lon: 104.7565, timezone: 'Asia/Jakarta' },
  { id: 'kec-denpasar-selatan', name: 'Denpasar Selatan', region: 'Kota Denpasar', province: 'Bali', lat: -8.6989, lon: 115.2286, timezone: 'Asia/Makassar' },
  { id: 'kec-panakkukang', name: 'Panakkukang', region: 'Kota Makassar', province: 'Sulawesi Selatan', lat: -5.1544, lon: 119.4496, timezone: 'Asia/Makassar' },
  { id: 'kec-balikpapan-kota', name: 'Balikpapan Kota', region: 'Kota Balikpapan', province: 'Kalimantan Timur', lat: -1.2720, lon: 116.8350, timezone: 'Asia/Makassar' },
  { id: 'kec-jayapura-selatan', name: 'Jayapura Selatan', region: 'Kota Jayapura', province: 'Papua', lat: -2.5670, lon: 140.7130, timezone: 'Asia/Jayapura' },
];

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatLocalYMD(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTimezoneOffsetHours(timezone: string): number {
  if (timezone === 'Asia/Makassar' || timezone === 'Asia/Ujung_Pandang') return 8;
  if (timezone === 'Asia/Jayapura') return 9;
  if (timezone === 'Asia/Jakarta' || timezone === 'Asia/Pontianak') return 7;
  return 7;
}

export function getTimezoneShortLabel(timezone: string): string {
  const offset = getTimezoneOffsetHours(timezone);
  if (offset === 8) return 'WITA';
  if (offset === 9) return 'WIT';
  return 'WIB';
}

export function getMethodOption(id: CalculationMethodId): CalculationMethodOption {
  return CALCULATION_METHODS.find((m) => m.id === id) ?? CALCULATION_METHODS[0];
}

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function parseHHMMToMinutes(hhmm: string): number {
  const clean = hhmm.split(' ')[0] ?? '00:00';
  const [hStr, mStr] = clean.split(':');
  return (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
}

export function shiftHHMM(hhmm: string, deltaMinutes: number): string {
  return formatMinutesToHHMM(parseHHMMToMinutes(hhmm) + deltaMinutes);
}

export function applyAdjustmentsToSchedule(
  base: DailySchedule,
  methodId: CalculationMethodId,
  adjustments: PrayerAdjustments
): DailySchedule {
  const method = getMethodOption(methodId);
  const subuh = shiftHHMM(base.subuh, method.ihtiyatObligatory + adjustments.subuh);
  const imsak = shiftHHMM(subuh, -10);
  const terbit = shiftHHMM(base.terbit, method.ihtiyatSunrise + adjustments.terbit);
  const dhuha = shiftHHMM(terbit, 28);
  const dzuhur = shiftHHMM(base.dzuhur, method.ihtiyatObligatory + adjustments.dzuhur);
  const ashar = shiftHHMM(base.ashar, method.ihtiyatObligatory + adjustments.ashar);
  const maghrib = shiftHHMM(base.maghrib, method.ihtiyatObligatory + adjustments.maghrib);
  const isya = shiftHHMM(base.isya, method.ihtiyatObligatory + adjustments.isya);

  return {
    date: base.date,
    imsak,
    subuh,
    terbit,
    dhuha,
    dzuhur,
    ashar,
    maghrib,
    isya,
  };
}

/**
 * Offline astronomical prayer time calculator calibrated to exact Kecamatan lat/lon/tz,
 * selected method angles, and Asr madzhab (Syafi'i / Hanafi).
 * Returns raw base times (before ihtiyat/manual adjustments so applyAdjustmentsToSchedule is uniform).
 */
export function calculateOfflineBaseDay(
  date: Date,
  location: AreaLocation,
  methodId: CalculationMethodId,
  school: AsrSchool
): DailySchedule {
  const method = getMethodOption(methodId);
  const tz = getTimezoneOffsetHours(location.timezone);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const jd = julianDay(year, month, day) - location.lon / 360;
  const d = jd - 2451545.0;

  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const l = (q + 1.915 * Math.sin(degToRad(g)) + 0.02 * Math.sin(degToRad(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * d;

  const ra = radToDeg(Math.atan2(Math.cos(degToRad(e)) * Math.sin(degToRad(l)), Math.cos(degToRad(l)))) / 15;
  const decl = radToDeg(Math.asin(Math.sin(degToRad(e)) * Math.sin(degToRad(l))));
  const raNormalized = ((ra % 24) + 24) % 24;
  let eqTime = q / 15 - raNormalized;
  if (eqTime > 12) eqTime -= 24;
  if (eqTime < -12) eqTime += 24;

  const noon = 12 + tz - location.lon / 15 - eqTime;

  const hourAngleForAltitude = (altDeg: number): number => {
    const cosH =
      (Math.sin(degToRad(altDeg)) - Math.sin(degToRad(location.lat)) * Math.sin(degToRad(decl))) /
      (Math.cos(degToRad(location.lat)) * Math.cos(degToRad(decl)));
    const clamped = Math.max(-1, Math.min(1, cosH));
    return radToDeg(Math.acos(clamped)) / 15;
  };

  const subuhHour = noon - hourAngleForAltitude(-method.fajrAngle);
  const terbitHour = noon - hourAngleForAltitude(-0.833);
  const maghribHour = noon + hourAngleForAltitude(-0.833);
  const isyaHour = method.ishaMinutesAfterMaghrib
    ? maghribHour + method.ishaMinutesAfterMaghrib / 60
    : noon + hourAngleForAltitude(-method.ishaAngle);

  const shadowFactor = school === 'hanafi' ? 2 : 1;
  const asrAlt = radToDeg(Math.atan(1 / (shadowFactor + Math.tan(degToRad(Math.abs(location.lat - decl))))));
  const asharHour = noon + hourAngleForAltitude(asrAlt);

  const subuhMin = subuhHour * 60;
  const imsakMin = subuhMin - 10;
  const terbitMin = terbitHour * 60;
  const dhuhaMin = terbitMin + 28;
  const dzuhurMin = noon * 60;
  const asharMin = asharHour * 60;
  const maghribMin = maghribHour * 60;
  const isyaMin = isyaHour * 60;

  return {
    date: formatLocalYMD(date),
    imsak: formatMinutesToHHMM(imsakMin),
    subuh: formatMinutesToHHMM(subuhMin),
    terbit: formatMinutesToHHMM(terbitMin),
    dhuha: formatMinutesToHHMM(dhuhaMin),
    dzuhur: formatMinutesToHHMM(dzuhurMin),
    ashar: formatMinutesToHHMM(asharMin),
    maghrib: formatMinutesToHHMM(maghribMin),
    isya: formatMinutesToHHMM(isyaMin),
  };
}

export function buildOfflineMonthlySchedule(
  location: AreaLocation,
  year: number,
  month: number,
  methodId: CalculationMethodId,
  school: AsrSchool
): MonthlyCachePayload {
  const daysInMonth = new Date(year, month, 0).getDate();
  const days: Record<string, DailySchedule> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month - 1, d);
    const sched = calculateOfflineBaseDay(dt, location, methodId, school);
    days[sched.date] = sched;
  }

  return {
    locationId: location.id,
    locationName: location.name,
    year,
    month,
    methodId,
    school,
    fetchedAt: new Date().toISOString(),
    source: 'offline',
    days,
  };
}

/**
 * Search any Kecamatan / Kelurahan / Kota across Indonesia with exact coordinates & timezone
 * using Open-Meteo Geocoding API (fast, free, Indonesian coverage) with preset fallback.
 */
export async function searchIndonesianKecamatan(rawQuery: string): Promise<AreaLocation[]> {
  const cleaned = rawQuery
    .trim()
    .replace(/^(kecamatan|kec\.?|kelurahan|kel\.?|desa)\s+/i, '')
    .trim();

  if (cleaned.length < 2) {
    return PRESET_KECAMATAN;
  }

  const localMatches = PRESET_KECAMATAN.filter(
    (loc) =>
      loc.name.toLowerCase().includes(cleaned.toLowerCase()) ||
      loc.region.toLowerCase().includes(cleaned.toLowerCase()) ||
      loc.province.toLowerCase().includes(cleaned.toLowerCase())
  );

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5500);
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      cleaned
    )}&count=15&language=id&format=json&countryCode=ID`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.results) && json.results.length > 0) {
        const mapped: AreaLocation[] = json.results.map(
          (item: {
            id: number;
            name: string;
            admin2?: string;
            admin1?: string;
            latitude: number;
            longitude: number;
            timezone?: string;
          }) => ({
            id: `om-${item.id}`,
            name: String(item.name),
            region: String(item.admin2 ?? item.admin1 ?? 'Indonesia').replace(/^Kotamadya\s+/i, ''),
            province: String(item.admin1 ?? 'Indonesia').replace(/^Provinsi\s+/i, ''),
            lat: Number(item.latitude),
            lon: Number(item.longitude),
            timezone: String(item.timezone ?? 'Asia/Jakarta'),
          })
        );
        return mapped;
      }
    }
  } catch {
    // Fallback to local matches
  }

  return localMatches;
}

/**
 * Fetch exact monthly prayer times from Aladhan API (method=20 Kemenag RI / selectable)
 * using the exact Kecamatan lat/lon/timezone, cached locally per month in localStorage.
 */
export async function fetchMonthlyAreaSchedule(
  location: AreaLocation,
  year: number,
  month: number,
  methodId: CalculationMethodId,
  school: AsrSchool,
  forceRefresh = false
): Promise<MonthlyCachePayload> {
  const method = getMethodOption(methodId);
  const schoolInt = school === 'hanafi' ? 1 : 0;
  const cacheKey = `adzan_area_v2_${location.id}_${year}_${pad2(month)}_m${method.aladhanMethod}_s${schoolInt}`;

  if (!forceRefresh) {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as MonthlyCachePayload;
        if (parsed && parsed.days && Object.keys(parsed.days).length >= 28) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7500);
    const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${location.lat.toFixed(
      5
    )}&longitude=${location.lon.toFixed(5)}&method=${method.aladhanMethod}&school=${schoolInt}&timezonestring=${encodeURIComponent(
      location.timezone
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      if (json?.code === 200 && Array.isArray(json.data) && json.data.length > 0) {
        const days: Record<string, DailySchedule> = {};
        for (const item of json.data) {
          const gDate: string | undefined = item?.date?.gregorian?.date; // DD-MM-YYYY
          const t = item?.timings;
          if (!gDate || !t) continue;
          const [dd, mm, yyyy] = gDate.split('-');
          const ymd = `${yyyy}-${mm}-${dd}`;
          const stripTz = (val: unknown, fallback: string) =>
            String(val ?? fallback).split(' ')[0] ?? fallback;

          const subuh = stripTz(t.Fajr, '04:15');
          const terbit = stripTz(t.Sunrise, '05:35');
          days[ymd] = {
            date: ymd,
            imsak: shiftHHMM(subuh, -10),
            subuh,
            terbit,
            dhuha: shiftHHMM(terbit, 28),
            dzuhur: stripTz(t.Dhuhr, '11:52'),
            ashar: stripTz(t.Asr, '15:15'),
            maghrib: stripTz(t.Maghrib, '18:02'),
            isya: stripTz(t.Isha, '19:16'),
          };
        }

        if (Object.keys(days).length >= 28) {
          const payload: MonthlyCachePayload = {
            locationId: location.id,
            locationName: location.name,
            year,
            month,
            methodId,
            school,
            fetchedAt: new Date().toISOString(),
            source: 'aladhan',
            days,
          };
          try {
            localStorage.setItem(cacheKey, JSON.stringify(payload));
          } catch {
            // ignore quota
          }
          return payload;
        }
      }
    }
  } catch {
    // fallback to offline Falak engine below
  }

  return buildOfflineMonthlySchedule(location, year, month, methodId, school);
}

export function getPrayerRows(schedule: DailySchedule): PrayerRow[] {
  return [
    { key: 'imsak', label: 'Imsak', time: schedule.imsak, isObligatory: false },
    { key: 'subuh', label: 'Subuh', time: schedule.subuh, isObligatory: true },
    { key: 'terbit', label: 'Terbit', time: schedule.terbit, isObligatory: false },
    { key: 'dhuha', label: 'Dhuha', time: schedule.dhuha, isObligatory: false },
    { key: 'dzuhur', label: 'Dzuhur', time: schedule.dzuhur, isObligatory: true },
    { key: 'ashar', label: 'Ashar', time: schedule.ashar, isObligatory: true },
    { key: 'maghrib', label: 'Maghrib', time: schedule.maghrib, isObligatory: true },
    { key: 'isya', label: 'Isya', time: schedule.isya, isObligatory: true },
  ];
}

function parseTimeOnDate(base: Date, hhmm: string): Date {
  const [hStr, mStr] = hhmm.split(':');
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), Number(hStr) || 0, Number(mStr) || 0, 0, 0);
}

export function resolveNextPrayer(
  now: Date,
  todaySchedule: DailySchedule,
  tomorrowSchedule?: DailySchedule
): NextPrayerInfo {
  const obligatoryKeys: Array<{ key: PrayerRow['key']; label: string }> = [
    { key: 'subuh', label: 'Subuh' },
    { key: 'dzuhur', label: 'Dzuhur' },
    { key: 'ashar', label: 'Ashar' },
    { key: 'maghrib', label: 'Maghrib' },
    { key: 'isya', label: 'Isya' },
  ];

  for (const item of obligatoryKeys) {
    const timeStr = todaySchedule[item.key];
    const target = parseTimeOnDate(now, timeStr);
    const diffSec = Math.floor((target.getTime() - now.getTime()) / 1000);
    if (diffSec > 0) {
      return formatCountdownInfo(item.key, item.label, timeStr, diffSec, false);
    }
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const subuhTime = tomorrowSchedule?.subuh ?? todaySchedule.subuh;
  const target = parseTimeOnDate(tomorrow, subuhTime);
  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return formatCountdownInfo('subuh', 'Subuh', subuhTime, diffSec, true);
}

function formatCountdownInfo(
  key: PrayerRow['key'],
  label: string,
  time: string,
  remainingSeconds: number,
  isTomorrow: boolean
): NextPrayerInfo {
  const hrs = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);
  const secs = remainingSeconds % 60;
  return {
    key,
    label,
    time,
    remainingSeconds,
    shortCountdown: `-${pad2(hrs)}:${pad2(mins)}`,
    fullCountdown: `-${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`,
    isTomorrow,
  };
}

export function formatIndonesianGregorian(date: Date): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function formatIndonesianMonthYear(year: number, month: number): string {
  const dt = new Date(year, month - 1, 1);
  try {
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return `${month}/${year}`;
  }
}

function getIslamicHoliday(day: number, month: number): string | undefined {
  if (month === 1 && day === 1) return 'Tahun Baru Islam';
  if (month === 1 && day === 10) return 'Hari Asyura';
  if (month === 3 && day === 12) return 'Maulid Nabi SAW';
  if (month === 7 && day === 27) return 'Isra Mikraj';
  if (month === 8 && day === 15) return 'Nisfu Syaban';
  if (month === 9 && day === 1) return 'Awal Ramadhan';
  if (month === 9 && day === 17) return 'Nuzulul Quran';
  if (month === 10 && day === 1) return 'Idul Fitri';
  if (month === 12 && day === 9) return 'Hari Arafah';
  if (month === 12 && day === 10) return 'Idul Adha';
  return undefined;
}

export function getHijriDateParts(date: Date, hijriDayOffset = 0): HijriDateParts {
  const adjusted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + hijriDayOffset);
  try {
    const fmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(adjusted);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const month = Math.max(1, Math.min(12, Number(parts.find((p) => p.type === 'month')?.value ?? 1)));
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1448);
    const monthName = INDONESIAN_HIJRI_MONTHS[month - 1] ?? 'Muharram';
    return {
      day,
      month,
      monthName,
      year,
      formatted: `${day} ${monthName} ${year} H`,
      isAyyamulBidh: day === 13 || day === 14 || day === 15,
      holiday: getIslamicHoliday(day, month),
    };
  } catch {
    return {
      day: 1,
      month: 1,
      monthName: 'Muharram',
      year: 1448,
      formatted: '1 Muharram 1448 H',
      isAyyamulBidh: false,
    };
  }
}

export function buildHijriCalendarGrid(year: number, month: number, hijriDayOffset = 0): CalendarCell[] {
  const firstDay = new Date(year, month - 1, 1);
  // Monday-first grid (Sen=0 .. Min=6)
  const startDow = (firstDay.getDay() + 6) % 7;
  const cells: CalendarCell[] = [];
  const startDate = new Date(year, month - 1, 1 - startDow);

  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    cells.push({
      date: d,
      dateKey: formatLocalYMD(d),
      inCurrentMonth: d.getMonth() === month - 1 && d.getFullYear() === year,
      gregorianDay: d.getDate(),
      hijri: getHijriDateParts(d, hijriDayOffset),
    });
  }

  // Trim last row if completely in next month
  const lastRowInMonth = cells.slice(35).some((c) => c.inCurrentMonth);
  return lastRowInMonth ? cells : cells.slice(0, 35);
}
