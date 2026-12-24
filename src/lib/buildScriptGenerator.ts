export const NATIVE_SWIFT_SOURCE = String.raw`import AppKit
import AVFoundation
import Carbon
import Combine
import Foundation
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications

// MARK: - Models

struct AreaLocation: Codable, Identifiable, Equatable, Hashable, Sendable {
    let id: String
    let name: String
    let region: String
    let province: String
    let lat: Double
    let lon: Double
    let timezone: String

    var shortSubtitle: String {
        if region.isEmpty || region.lowercased() == name.lowercased() {
            return province
        }
        return "\(region), \(province)"
    }

    var tzOffsetHours: Double {
        if timezone == "Asia/Makassar" || timezone == "Asia/Ujung_Pandang" { return 8.0 }
        if timezone == "Asia/Jayapura" { return 9.0 }
        if timezone == "Asia/Jakarta" || timezone == "Asia/Pontianak" { return 7.0 }
        return 7.0
    }

    var tzShortLabel: String {
        if tzOffsetHours == 8.0 { return "WITA" }
        if tzOffsetHours == 9.0 { return "WIT" }
        return "WIB"
    }
}

enum CalculationMethodId: String, CaseIterable, Identifiable, Codable, Sendable {
    case kemenagAndroid = "kemenag_android"
    case kemenagIhtiyat = "kemenag_ihtiyat"
    case muis = "muis"
    case mwl = "mwl"
    case makkah = "makkah"
    case isna = "isna"

    var id: String { rawValue }

    var label: String {
        switch self {
        case .kemenagAndroid: return "Kemenag RI (Aladhan)"
        case .kemenagIhtiyat: return "Kemenag RI (+2m)"
        case .muis: return "MUIS Singapura"
        case .mwl: return "Muslim World League"
        case .makkah: return "Umm Al-Qura"
        case .isna: return "ISNA (15°/15°)"
        }
    }

    var shortLabel: String {
        switch self {
        case .kemenagAndroid: return "Kemenag · Aladhan"
        case .kemenagIhtiyat: return "Kemenag +2m"
        case .muis: return "MUIS"
        case .mwl: return "MWL"
        case .makkah: return "Umm Al-Qura"
        case .isna: return "ISNA"
        }
    }

    var aladhanMethod: Int {
        switch self {
        case .kemenagAndroid, .kemenagIhtiyat: return 20
        case .muis: return 11
        case .mwl: return 3
        case .makkah: return 4
        case .isna: return 2
        }
    }

    var fajrAngle: Double {
        switch self {
        case .kemenagAndroid, .kemenagIhtiyat, .muis: return 20.0
        case .mwl: return 18.0
        case .makkah: return 18.5
        case .isna: return 15.0
        }
    }

    var ishaAngle: Double {
        switch self {
        case .kemenagAndroid, .kemenagIhtiyat, .muis: return 18.0
        case .mwl: return 17.0
        case .makkah: return 0.0
        case .isna: return 15.0
        }
    }

    var ishaMinutesAfterMaghrib: Double? {
        self == .makkah ? 90.0 : nil
    }

    var ihtiyatObligatory: Int {
        self == .kemenagIhtiyat ? 2 : 0
    }

    var ihtiyatSunrise: Int {
        self == .kemenagIhtiyat ? -2 : 0
    }
}

enum AsrSchool: String, CaseIterable, Identifiable, Codable, Sendable {
    case shafi = "shafi"
    case hanafi = "hanafi"

    var id: String { rawValue }

    var label: String {
        switch self {
        case .shafi: return "Syafi'i (Standar)"
        case .hanafi: return "Hanafi"
        }
    }

    var aladhanInt: Int {
        self == .hanafi ? 1 : 0
    }
}

struct PrayerAdjustments: Codable, Equatable, Sendable {
    var subuh: Int = 0
    var terbit: Int = 0
    var dzuhur: Int = 0
    var ashar: Int = 0
    var maghrib: Int = 0
    var isya: Int = 0

    static let zero = PrayerAdjustments()
}

struct DailySchedule: Codable, Equatable, Sendable {
    let date: String
    let imsak: String
    let subuh: String
    let terbit: String
    let dhuha: String
    let dzuhur: String
    let ashar: String
    let maghrib: String
    let isya: String

    func time(for key: PrayerKey) -> String {
        switch key {
        case .imsak: return imsak
        case .subuh: return subuh
        case .terbit: return terbit
        case .dhuha: return dhuha
        case .dzuhur: return dzuhur
        case .ashar: return ashar
        case .maghrib: return maghrib
        case .isya: return isya
        }
    }
}

enum PrayerKey: String, CaseIterable, Identifiable, Sendable {
    case imsak, subuh, terbit, dhuha, dzuhur, ashar, maghrib, isya

    var id: String { rawValue }

    var label: String {
        switch self {
        case .imsak: return "Imsak"
        case .subuh: return "Subuh"
        case .terbit: return "Terbit"
        case .dhuha: return "Dhuha"
        case .dzuhur: return "Dzuhur"
        case .ashar: return "Ashar"
        case .maghrib: return "Maghrib"
        case .isya: return "Isya"
        }
    }

    var isObligatory: Bool {
        switch self {
        case .subuh, .dzuhur, .ashar, .maghrib, .isya: return true
        case .imsak, .terbit, .dhuha: return false
        }
    }

    static var obligatoryCases: [PrayerKey] {
        [.subuh, .dzuhur, .ashar, .maghrib, .isya]
    }
}

struct NextPrayerInfo: Equatable, Sendable {
    let key: PrayerKey
    let time: String
    let remainingSeconds: Int
    let isTomorrow: Bool

    var shortCountdown: String {
        let hrs = remainingSeconds / 3600
        let mins = (remainingSeconds % 3600) / 60
        return String(format: "-%02d:%02d", hrs, mins)
    }

    var fullCountdown: String {
        let hrs = remainingSeconds / 3600
        let mins = (remainingSeconds % 3600) / 60
        let secs = remainingSeconds % 60
        return String(format: "-%02d:%02d:%02d", hrs, mins, secs)
    }
}

struct MonthlyScheduleCache: Codable, Sendable {
    let locationId: String
    let locationName: String
    let year: Int
    let month: Int
    let methodId: String
    let school: String
    let source: String
    let days: [String: DailySchedule]
}

struct HijriParts: Equatable, Sendable {
    let day: Int
    let month: Int
    let monthName: String
    let year: Int

    var formatted: String { "\(day) \(monthName) \(year) H" }
    var isAyyamulBidh: Bool { day == 13 || day == 14 || day == 15 }

    var holiday: String? {
        switch (month, day) {
        case (1, 1): return "Tahun Baru Islam"
        case (1, 10): return "Hari Asyura"
        case (3, 12): return "Maulid Nabi SAW"
        case (7, 27): return "Isra Mikraj"
        case (8, 15): return "Nisfu Syaban"
        case (9, 1): return "Awal Ramadhan"
        case (9, 17): return "Nuzulul Quran"
        case (10, 1): return "Idul Fitri"
        case (12, 9): return "Hari Arafah"
        case (12, 10): return "Idul Adha"
        default: return nil
        }
    }
}

struct HijriCalendarCell: Identifiable, Sendable {
    let id: String
    let date: Date
    let inCurrentMonth: Bool
    let gregorianDay: Int
    let hijri: HijriParts
}

enum AudioMode: String, CaseIterable, Identifiable, Sendable {
    case adzanDefault, system, custom, mute
    var id: String { rawValue }

    var label: String {
        switch self {
        case .adzanDefault: return "Mesir"
        case .system: return "macOS"
        case .custom: return "File"
        case .mute: return "Bisu"
        }
    }
}

enum FajrAudioMode: String, CaseIterable, Identifiable, Sendable {
    case defaultFajr, custom, followRegular, mute
    var id: String { rawValue }

    var label: String {
        switch self {
        case .defaultFajr: return "Subuh"
        case .custom: return "File"
        case .followRegular: return "Sama"
        case .mute: return "Bisu"
        }
    }
}

enum TarhimMode: String, CaseIterable, Identifiable, Sendable {
    case defaultTarhim, custom, off
    var id: String { rawValue }

    var label: String {
        switch self {
        case .defaultTarhim: return "Tarhim Klasik"
        case .custom: return "File Lokal"
        case .off: return "Mati"
        }
    }
}

enum HotKeyPreset: String, CaseIterable, Identifiable, Sendable {
    case optionA = "optionA"
    case optionS = "optionS"
    case controlOptionA = "controlOptionA"
    case commandShiftA = "commandShiftA"

    var id: String { rawValue }

    var displayLabel: String {
        switch self {
        case .optionA: return "⌥A"
        case .optionS: return "⌥S"
        case .controlOptionA: return "⌃⌥A"
        case .commandShiftA: return "⌘⇧A"
        }
    }

    var keyCode: UInt32 {
        switch self {
        case .optionA, .controlOptionA, .commandShiftA: return UInt32(kVK_ANSI_A)
        case .optionS: return UInt32(kVK_ANSI_S)
        }
    }

    var modifiers: UInt32 {
        switch self {
        case .optionA, .optionS: return UInt32(optionKey)
        case .controlOptionA: return UInt32(controlKey | optionKey)
        case .commandShiftA: return UInt32(cmdKey | shiftKey)
        }
    }
}

// MARK: - API Responses

private struct OpenMeteoGeoResponse: Decodable {
    struct GeoItem: Decodable {
        let id: Int
        let name: String
        let admin1: String?
        let admin2: String?
        let latitude: Double
        let longitude: Double
        let timezone: String?
    }
    let results: [GeoItem]?
}

private struct AladhanCalendarResponse: Decodable {
    struct DayItem: Decodable {
        struct Timings: Decodable {
            let Fajr: String
            let Sunrise: String
            let Dhuhr: String
            let Asr: String
            let Maghrib: String
            let Isha: String
        }
        struct DateInfo: Decodable {
            struct Gregorian: Decodable {
                let date: String // DD-MM-YYYY
            }
            let gregorian: Gregorian
        }
        let timings: Timings
        let date: DateInfo
    }
    let code: Int
    let data: [DayItem]
}

// MARK: - Hijri & Prayer Astronomical Engine

struct PrayerEngine {
    static let indonesianHijriMonths = [
        "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir",
        "Jumadil Awal", "Jumadil Akhir", "Rajab", "Syaban",
        "Ramadhan", "Syawal", "Zulkaidah", "Zulhijah"
    ]

    static let presetKecamatan: [AreaLocation] = [
        AreaLocation(id: "kec-sedayu", name: "Sedayu", region: "Kab. Bantul", province: "DI Yogyakarta", lat: -7.8136, lon: 110.2583, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-menteng", name: "Menteng", region: "Jakarta Pusat", province: "DKI Jakarta", lat: -6.1950, lon: 106.8322, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-kebayoran-baru", name: "Kebayoran Baru", region: "Jakarta Selatan", province: "DKI Jakarta", lat: -6.2428, lon: 106.8046, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-cibubur", name: "Cibubur", region: "Jakarta Timur", province: "DKI Jakarta", lat: -6.3510, lon: 106.8765, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-kelapa-gading", name: "Kelapa Gading", region: "Jakarta Utara", province: "DKI Jakarta", lat: -6.1604, lon: 106.9058, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-kembangan", name: "Kembangan", region: "Jakarta Barat", province: "DKI Jakarta", lat: -6.1912, lon: 106.7426, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-serpong", name: "Serpong", region: "Tangerang Selatan", province: "Banten", lat: -6.3169, lon: 106.6642, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-pondok-aren", name: "Pondok Aren", region: "Tangerang Selatan", province: "Banten", lat: -6.2654, lon: 106.7161, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-beji", name: "Beji", region: "Kota Depok", province: "Jawa Barat", lat: -6.3734, lon: 106.8172, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-bekasi-selatan", name: "Bekasi Selatan", region: "Kota Bekasi", province: "Jawa Barat", lat: -6.2588, lon: 106.9886, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-bogor-tengah", name: "Bogor Tengah", region: "Kota Bogor", province: "Jawa Barat", lat: -6.5971, lon: 106.7996, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-coblong", name: "Coblong", region: "Kota Bandung", province: "Jawa Barat", lat: -6.8899, lon: 107.6152, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-cicendo", name: "Cicendo", region: "Kota Bandung", province: "Jawa Barat", lat: -6.9042, lon: 107.5892, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-tembalang", name: "Tembalang", region: "Kota Semarang", province: "Jawa Tengah", lat: -7.0545, lon: 110.4400, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-laweyan", name: "Laweyan", region: "Kota Surakarta", province: "Jawa Tengah", lat: -7.5698, lon: 110.7938, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-depok-sleman", name: "Depok", region: "Kab. Sleman", province: "DI Yogyakarta", lat: -7.7634, lon: 110.3982, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-gondokusuman", name: "Gondokusuman", region: "Kota Yogyakarta", province: "DI Yogyakarta", lat: -7.7852, lon: 110.3821, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-gubeng", name: "Gubeng", region: "Kota Surabaya", province: "Jawa Timur", lat: -7.2749, lon: 112.7536, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-lowokwaru", name: "Lowokwaru", region: "Kota Malang", province: "Jawa Timur", lat: -7.9438, lon: 112.6177, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-medan-baru", name: "Medan Baru", region: "Kota Medan", province: "Sumatera Utara", lat: 3.5728, lon: 98.6594, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-ilir-timur", name: "Ilir Timur I", region: "Kota Palembang", province: "Sumatera Selatan", lat: -2.9761, lon: 104.7565, timezone: "Asia/Jakarta"),
        AreaLocation(id: "kec-denpasar-selatan", name: "Denpasar Selatan", region: "Kota Denpasar", province: "Bali", lat: -8.6989, lon: 115.2286, timezone: "Asia/Makassar"),
        AreaLocation(id: "kec-panakkukang", name: "Panakkukang", region: "Kota Makassar", province: "Sulawesi Selatan", lat: -5.1544, lon: 119.4496, timezone: "Asia/Makassar"),
        AreaLocation(id: "kec-balikpapan-kota", name: "Balikpapan Kota", region: "Kota Balikpapan", province: "Kalimantan Timur", lat: -1.2720, lon: 116.8350, timezone: "Asia/Makassar"),
        AreaLocation(id: "kec-jayapura-selatan", name: "Jayapura Selatan", region: "Kota Jayapura", province: "Papua", lat: -2.5670, lon: 140.7130, timezone: "Asia/Jayapura")
    ]

    static func degToRad(_ d: Double) -> Double { d * .pi / 180.0 }
    static func radToDeg(_ r: Double) -> Double { r * 180.0 / .pi }

    static func parseMinutes(_ hhmm: String) -> Int {
        let clean = hhmm.split(separator: " ").first.map(String.init) ?? hhmm
        let parts = clean.split(separator: ":")
        let h = Int(parts.first ?? "0") ?? 0
        let m = parts.count > 1 ? (Int(parts[1]) ?? 0) : 0
        return h * 60 + m
    }

    static func formatMinutes(_ minutes: Double) -> String {
        let total = ((Int(minutes.rounded()) % 1440) + 1440) % 1440
        return String(format: "%02d:%02d", total / 60, total % 60)
    }

    static func shiftHHMM(_ hhmm: String, by deltaMinutes: Int) -> String {
        formatMinutes(Double(parseMinutes(hhmm) + deltaMinutes))
    }

    static func applyAdjustments(
        base: DailySchedule,
        method: CalculationMethodId,
        adjustments: PrayerAdjustments
    ) -> DailySchedule {
        let subuh = shiftHHMM(base.subuh, by: method.ihtiyatObligatory + adjustments.subuh)
        let imsak = shiftHHMM(subuh, by: -10)
        let terbit = shiftHHMM(base.terbit, by: method.ihtiyatSunrise + adjustments.terbit)
        let dhuha = shiftHHMM(terbit, by: 28)
        let dzuhur = shiftHHMM(base.dzuhur, by: method.ihtiyatObligatory + adjustments.dzuhur)
        let ashar = shiftHHMM(base.ashar, by: method.ihtiyatObligatory + adjustments.ashar)
        let maghrib = shiftHHMM(base.maghrib, by: method.ihtiyatObligatory + adjustments.maghrib)
        let isya = shiftHHMM(base.isya, by: method.ihtiyatObligatory + adjustments.isya)
        return DailySchedule(
            date: base.date,
            imsak: imsak,
            subuh: subuh,
            terbit: terbit,
            dhuha: dhuha,
            dzuhur: dzuhur,
            ashar: ashar,
            maghrib: maghrib,
            isya: isya
        )
    }

    static func julianDay(year: Int, month: Int, day: Int) -> Double {
        var y = year
        var m = month
        if m <= 2 {
            y -= 1
            m += 12
        }
        let a = floor(Double(y) / 100.0)
        let b = 2.0 - a + floor(a / 4.0)
        return floor(365.25 * Double(y + 4716)) + floor(30.6001 * Double(m + 1)) + Double(day) + b - 1524.5
    }

    static func calculateBaseDay(
        date: Date,
        location: AreaLocation,
        method: CalculationMethodId,
        school: AsrSchool
    ) -> DailySchedule {
        let cal = Calendar(identifier: .gregorian)
        let comps = cal.dateComponents([.year, .month, .day], from: date)
        let year = comps.year ?? 2026
        let month = comps.month ?? 1
        let day = comps.day ?? 1

        let jd = julianDay(year: year, month: month, day: day) - location.lon / 360.0
        let d = jd - 2451545.0

        let g = (357.529 + 0.98560028 * d).truncatingRemainder(dividingBy: 360.0)
        let q = (280.459 + 0.98564736 * d).truncatingRemainder(dividingBy: 360.0)
        let l = (q + 1.915 * sin(degToRad(g)) + 0.020 * sin(degToRad(2.0 * g))).truncatingRemainder(dividingBy: 360.0)
        let e = 23.439 - 0.00000036 * d

        var ra = radToDeg(atan2(cos(degToRad(e)) * sin(degToRad(l)), cos(degToRad(l)))) / 15.0
        ra = (ra.truncatingRemainder(dividingBy: 24.0) + 24.0).truncatingRemainder(dividingBy: 24.0)
        let decl = radToDeg(asin(sin(degToRad(e)) * sin(degToRad(l))))
        var eqTime = q / 15.0 - ra
        if eqTime > 12.0 { eqTime -= 24.0 }
        if eqTime < -12.0 { eqTime += 24.0 }

        let noon = 12.0 + location.tzOffsetHours - location.lon / 15.0 - eqTime

        func hourAngle(altitudeDeg: Double) -> Double {
            let numerator = sin(degToRad(altitudeDeg)) - sin(degToRad(location.lat)) * sin(degToRad(decl))
            let denominator = cos(degToRad(location.lat)) * cos(degToRad(decl))
            let clamped = max(-1.0, min(1.0, numerator / denominator))
            return radToDeg(acos(clamped)) / 15.0
        }

        let subuhHour = noon - hourAngle(altitudeDeg: -method.fajrAngle)
        let terbitHour = noon - hourAngle(altitudeDeg: -0.833)
        let maghribHour = noon + hourAngle(altitudeDeg: -0.833)
        let isyaHour: Double
        if let fixedMin = method.ishaMinutesAfterMaghrib {
            isyaHour = maghribHour + fixedMin / 60.0
        } else {
            isyaHour = noon + hourAngle(altitudeDeg: -method.ishaAngle)
        }

        let shadowFactor: Double = (school == .hanafi) ? 2.0 : 1.0
        let asrAlt = radToDeg(atan(1.0 / (shadowFactor + tan(degToRad(abs(location.lat - decl))))))
        let asharHour = noon + hourAngle(altitudeDeg: asrAlt)

        let subuhMin = subuhHour * 60.0
        let imsakMin = subuhMin - 10.0
        let terbitMin = terbitHour * 60.0
        let dhuhaMin = terbitMin + 28.0
        let dzuhurMin = noon * 60.0
        let asharMin = asharHour * 60.0
        let maghribMin = maghribHour * 60.0
        let isyaMin = isyaHour * 60.0

        let dateKey = String(format: "%04d-%02d-%02d", year, month, day)

        return DailySchedule(
            date: dateKey,
            imsak: formatMinutes(imsakMin),
            subuh: formatMinutes(subuhMin),
            terbit: formatMinutes(terbitMin),
            dhuha: formatMinutes(dhuhaMin),
            dzuhur: formatMinutes(dzuhurMin),
            ashar: formatMinutes(asharMin),
            maghrib: formatMinutes(maghribMin),
            isya: formatMinutes(isyaMin)
        )
    }

    static func buildOfflineMonthly(
        location: AreaLocation,
        year: Int,
        month: Int,
        method: CalculationMethodId,
        school: AsrSchool
    ) -> MonthlyScheduleCache {
        let cal = Calendar(identifier: .gregorian)
        var comps = DateComponents(year: year, month: month, day: 1)
        var days: [String: DailySchedule] = [:]
        if let firstDate = cal.date(from: comps),
           let range = cal.range(of: .day, in: .month, for: firstDate) {
            for day in range {
                comps.day = day
                if let dt = cal.date(from: comps) {
                    let item = calculateBaseDay(date: dt, location: location, method: method, school: school)
                    days[item.date] = item
                }
            }
        }
        return MonthlyScheduleCache(
            locationId: location.id,
            locationName: location.name,
            year: year,
            month: month,
            methodId: method.rawValue,
            school: school.rawValue,
            source: "offline",
            days: days
        )
    }

    static func hijriParts(for date: Date, dayOffset: Int) -> HijriParts {
        let greg = Calendar(identifier: .gregorian)
        let shifted = greg.date(byAdding: .day, value: dayOffset, to: date) ?? date
        let islamic = Calendar(identifier: .islamicUmmAlQura)
        let comps = islamic.dateComponents([.day, .month, .year], from: shifted)
        let day = comps.day ?? 1
        let month = max(1, min(12, comps.month ?? 1))
        let year = comps.year ?? 1448
        let name = indonesianHijriMonths[month - 1]
        return HijriParts(day: day, month: month, monthName: name, year: year)
    }

    static func buildCalendarGrid(year: Int, month: Int, hijriDayOffset: Int) -> [HijriCalendarCell] {
        let cal = Calendar(identifier: .gregorian)
        guard let firstOfMonth = cal.date(from: DateComponents(year: year, month: month, day: 1)) else {
            return []
        }
        // Monday-first index (Sen=0 .. Min=6)
        let weekday = cal.component(.weekday, from: firstOfMonth) // Sun=1, Mon=2..Sat=7
        let startOffset = (weekday + 5) % 7
        guard let gridStart = cal.date(byAdding: .day, value: -startOffset, to: firstOfMonth) else {
            return []
        }

        var cells: [HijriCalendarCell] = []
        for i in 0..<42 {
            guard let dt = cal.date(byAdding: .day, value: i, to: gridStart) else { continue }
            let comps = cal.dateComponents([.year, .month, .day], from: dt)
            let inMonth = (comps.month == month && comps.year == year)
            let key = String(format: "%04d-%02d-%02d", comps.year ?? year, comps.month ?? month, comps.day ?? 1)
            cells.append(
                HijriCalendarCell(
                    id: key,
                    date: dt,
                    inCurrentMonth: inMonth,
                    gregorianDay: comps.day ?? 1,
                    hijri: hijriParts(for: dt, dayOffset: hijriDayOffset)
                )
            )
        }
        let hasLastRowInMonth = cells.suffix(7).contains { $0.inCurrentMonth }
        return hasLastRowInMonth ? cells : Array(cells.prefix(35))
    }
}

// MARK: - Audio Controller

@MainActor
final class AdzanAudioController: NSObject, ObservableObject, AVAudioPlayerDelegate {
    @Published var isPlaying = false
    private var audioPlayer: AVAudioPlayer?
    private var activeSound: NSSound?

    static let systemSounds = ["Glass", "Ping", "Hero", "Purr", "Sosumi"]

    func stop() {
        audioPlayer?.stop()
        audioPlayer = nil
        activeSound?.stop()
        activeSound = nil
        isPlaying = false
    }

    private func playFileURL(_ url: URL, fallbackSystemSound: String) {
        do {
            let player = try AVAudioPlayer(contentsOf: url)
            player.delegate = self
            player.prepareToPlay()
            audioPlayer = player
            isPlaying = player.play()
        } catch {
            play(mode: .system, systemSoundName: fallbackSystemSound, customAudioURL: nil)
        }
    }

    func play(mode: AudioMode, systemSoundName: String, customAudioURL: URL?) {
        stop()
        switch mode {
        case .mute:
            return
        case .adzanDefault:
            if let bundled = Bundle.main.url(forResource: "adzan-reguler", withExtension: "mp3") {
                playFileURL(bundled, fallbackSystemSound: systemSoundName)
            } else {
                play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
            }
        case .system:
            if let sound = NSSound(named: NSSound.Name(systemSoundName)) ?? NSSound(named: NSSound.Name("Glass")) {
                activeSound = sound
                isPlaying = true
                sound.play()
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) { [weak self] in
                    if self?.activeSound === sound {
                        self?.isPlaying = false
                        self?.activeSound = nil
                    }
                }
            }
        case .custom:
            guard let url = customAudioURL, FileManager.default.fileExists(atPath: url.path) else {
                play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
                return
            }
            playFileURL(url, fallbackSystemSound: systemSoundName)
        }
    }

    func playFajr(
        fajrMode: FajrAudioMode,
        regularMode: AudioMode,
        systemSoundName: String,
        customFajrURL: URL?,
        customRegularURL: URL?
    ) {
        stop()
        switch fajrMode {
        case .mute:
            return
        case .followRegular:
            play(mode: regularMode, systemSoundName: systemSoundName, customAudioURL: customRegularURL)
        case .defaultFajr:
            if let bundled = Bundle.main.url(forResource: "adzan-subuh", withExtension: "mp3") {
                playFileURL(bundled, fallbackSystemSound: systemSoundName)
            } else if let fallbackRegular = Bundle.main.url(forResource: "adzan-reguler", withExtension: "mp3") {
                playFileURL(fallbackRegular, fallbackSystemSound: systemSoundName)
            } else {
                play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
            }
        case .custom:
            guard let url = customFajrURL, FileManager.default.fileExists(atPath: url.path) else {
                if let bundled = Bundle.main.url(forResource: "adzan-subuh", withExtension: "mp3") {
                    playFileURL(bundled, fallbackSystemSound: systemSoundName)
                } else {
                    play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
                }
                return
            }
            playFileURL(url, fallbackSystemSound: systemSoundName)
        }
    }

    func playTarhim(mode: TarhimMode, systemSoundName: String, customTarhimURL: URL?) {
        stop()
        switch mode {
        case .off:
            return
        case .defaultTarhim:
            if let bundled = Bundle.main.url(forResource: "sholawat-tarhim", withExtension: "mp3") {
                playFileURL(bundled, fallbackSystemSound: systemSoundName)
            } else {
                play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
            }
        case .custom:
            guard let url = customTarhimURL, FileManager.default.fileExists(atPath: url.path) else {
                if let bundled = Bundle.main.url(forResource: "sholawat-tarhim", withExtension: "mp3") {
                    playFileURL(bundled, fallbackSystemSound: systemSoundName)
                } else {
                    play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
                }
                return
            }
            playFileURL(url, fallbackSystemSound: systemSoundName)
        }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in
            self.isPlaying = false
            self.audioPlayer = nil
        }
    }
}

// MARK: - Global Carbon HotKey Manager (Swift 6 Safe)

private final class HotKeyCallbackBox: @unchecked Sendable {
    var onTrigger: (@MainActor () -> Void)?
}

private func adzanCarbonHotKeyHandler(
    _ nextHandler: EventHandlerCallRef?,
    _ event: EventRef?,
    _ userData: UnsafeMutableRawPointer?
) -> OSStatus {
    guard let userData else { return noErr }
    let box = Unmanaged<HotKeyCallbackBox>.fromOpaque(userData).takeUnretainedValue()
    Task { @MainActor in
        box.onTrigger?()
    }
    return noErr
}

@MainActor
final class GlobalHotKeyManager {
    private var hotKeyRef: EventHotKeyRef?
    private var eventHandlerRef: EventHandlerRef?
    private let callbackBox = HotKeyCallbackBox()

    func register(preset: HotKeyPreset, onTrigger: @escaping @MainActor () -> Void) {
        unregister()
        callbackBox.onTrigger = onTrigger

        if eventHandlerRef == nil {
            var eventType = EventTypeSpec(
                eventClass: OSType(kEventClassKeyboard),
                eventKind: UInt32(kEventHotKeyPressed)
            )
            let userData = Unmanaged.passUnretained(callbackBox).toOpaque()
            InstallEventHandler(
                GetApplicationEventTarget(),
                adzanCarbonHotKeyHandler,
                1,
                &eventType,
                userData,
                &eventHandlerRef
            )
        }

        let hotKeyID = EventHotKeyID(signature: OSType(0x41445A4E), id: 1)
        RegisterEventHotKey(
            preset.keyCode,
            preset.modifiers,
            hotKeyID,
            GetApplicationEventTarget(),
            0,
            &hotKeyRef
        )
    }

    func unregister() {
        if let ref = hotKeyRef {
            UnregisterEventHotKey(ref)
            hotKeyRef = nil
        }
    }
}

// MARK: - Main Store

@MainActor
final class AdzanStore: ObservableObject {
    @Published var now = Date()
    @Published var selectedLocation: AreaLocation
    @Published var searchResults: [AreaLocation] = PrayerEngine.presetKecamatan
    @Published var isSearchingArea = false
    @Published var todayBaseSchedule: DailySchedule
    @Published var tomorrowBaseSchedule: DailySchedule?
    @Published var todaySchedule: DailySchedule
    @Published var tomorrowSchedule: DailySchedule?
    @Published var nextPrayer: NextPrayerInfo
    @Published var scheduleSource: String = "offline"
    @Published var isLoading = false

    // Preferences
    @Published var showNextPrayerInMenuBar: Bool {
        didSet {
            UserDefaults.standard.set(showNextPrayerInMenuBar, forKey: "adzan_show_next_prayer")
            emitMenuBarTitle()
        }
    }
    @Published var showCountdownInMenuBar: Bool {
        didSet {
            UserDefaults.standard.set(showCountdownInMenuBar, forKey: "adzan_show_countdown")
            emitMenuBarTitle()
        }
    }
    @Published var showHijriInMenuBar: Bool {
        didSet {
            UserDefaults.standard.set(showHijriInMenuBar, forKey: "adzan_show_hijri_menubar")
            emitMenuBarTitle()
        }
    }
    @Published var showHijriInPopover: Bool {
        didSet {
            UserDefaults.standard.set(showHijriInPopover, forKey: "adzan_show_hijri_popover")
        }
    }
    @Published var hotKeyPreset: HotKeyPreset {
        didSet {
            UserDefaults.standard.set(hotKeyPreset.rawValue, forKey: "adzan_hotkey")
            onHotKeyChanged?(hotKeyPreset)
        }
    }
    @Published var calculationMethod: CalculationMethodId {
        didSet {
            UserDefaults.standard.set(calculationMethod.rawValue, forKey: "adzan_calc_method")
            recomputeDisplayedSchedules()
            Task { await loadMonthSchedule(for: selectedLocation, date: now, forceRefresh: false) }
        }
    }
    @Published var asrSchool: AsrSchool {
        didSet {
            UserDefaults.standard.set(asrSchool.rawValue, forKey: "adzan_asr_school")
            Task { await loadMonthSchedule(for: selectedLocation, date: now, forceRefresh: false) }
        }
    }
    @Published var adjustments: PrayerAdjustments {
        didSet {
            if let encoded = try? JSONEncoder().encode(adjustments) {
                UserDefaults.standard.set(encoded, forKey: "adzan_adjustments")
            }
            recomputeDisplayedSchedules()
        }
    }
    @Published var hijriDayOffset: Int {
        didSet {
            UserDefaults.standard.set(hijriDayOffset, forKey: "adzan_hijri_offset")
            emitMenuBarTitle()
        }
    }
    @Published var preReminderMinutes: Int {
        didSet { UserDefaults.standard.set(preReminderMinutes, forKey: "adzan_pre_reminder") }
    }
    @Published var audioMode: AudioMode {
        didSet { UserDefaults.standard.set(audioMode.rawValue, forKey: "adzan_audio_mode") }
    }
    @Published var systemSoundName: String {
        didSet { UserDefaults.standard.set(systemSoundName, forKey: "adzan_system_sound") }
    }
    @Published var customAudioFileName: String? {
        didSet { UserDefaults.standard.set(customAudioFileName, forKey: "adzan_custom_audio_name") }
    }
    @Published var fajrAudioMode: FajrAudioMode {
        didSet { UserDefaults.standard.set(fajrAudioMode.rawValue, forKey: "adzan_fajr_audio_mode") }
    }
    @Published var customFajrAudioFileName: String? {
        didSet { UserDefaults.standard.set(customFajrAudioFileName, forKey: "adzan_custom_fajr_audio_name") }
    }
    @Published var tarhimMode: TarhimMode {
        didSet { UserDefaults.standard.set(tarhimMode.rawValue, forKey: "adzan_tarhim_mode") }
    }
    @Published var tarhimMinutesBefore: Int {
        didSet { UserDefaults.standard.set(tarhimMinutesBefore, forKey: "adzan_tarhim_minutes") }
    }
    @Published var customTarhimFileName: String? {
        didSet { UserDefaults.standard.set(customTarhimFileName, forKey: "adzan_custom_tarhim_name") }
    }

    let audioController = AdzanAudioController()
    var onMenuBarUpdate: ((String) -> Void)?
    var onHotKeyChanged: ((HotKeyPreset) -> Void)?

    private var timerCancellable: AnyCancellable?
    private var monthlyCache: MonthlyScheduleCache?
    private var triggeredAlerts: Set<String> = []
    private var lastLoadedDateKey = ""
    private var searchTask: Task<Void, Never>?

    private var appSupportDir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        let dir = base.appendingPathComponent("bedugTimes", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    var customAudioURL: URL? {
        guard let name = customAudioFileName else { return nil }
        return appSupportDir.appendingPathComponent(name)
    }

    var customFajrAudioURL: URL? {
        guard let name = customFajrAudioFileName else { return nil }
        return appSupportDir.appendingPathComponent(name)
    }

    var customTarhimURL: URL? {
        guard let name = customTarhimFileName else { return nil }
        return appSupportDir.appendingPathComponent(name)
    }

    init() {
        let defaults = UserDefaults.standard

        let initialLocation: AreaLocation
        if let locData = defaults.data(forKey: "adzan_area_location"),
           let decoded = try? JSONDecoder().decode(AreaLocation.self, from: locData) {
            initialLocation = decoded
        } else {
            initialLocation = PrayerEngine.presetKecamatan[0]
        }
        self.selectedLocation = initialLocation

        if defaults.object(forKey: "adzan_show_next_prayer") == nil {
            self.showNextPrayerInMenuBar = true
        } else {
            self.showNextPrayerInMenuBar = defaults.bool(forKey: "adzan_show_next_prayer")
        }

        if defaults.object(forKey: "adzan_show_countdown") == nil {
            self.showCountdownInMenuBar = true
        } else {
            self.showCountdownInMenuBar = defaults.bool(forKey: "adzan_show_countdown")
        }

        if defaults.object(forKey: "adzan_show_hijri_menubar") == nil {
            self.showHijriInMenuBar = false
        } else {
            self.showHijriInMenuBar = defaults.bool(forKey: "adzan_show_hijri_menubar")
        }

        if defaults.object(forKey: "adzan_show_hijri_popover") == nil {
            self.showHijriInPopover = true
        } else {
            self.showHijriInPopover = defaults.bool(forKey: "adzan_show_hijri_popover")
        }

        let rawHotKey = defaults.string(forKey: "adzan_hotkey") ?? HotKeyPreset.optionA.rawValue
        self.hotKeyPreset = HotKeyPreset(rawValue: rawHotKey) ?? .optionA

        let rawMethod = defaults.string(forKey: "adzan_calc_method") ?? CalculationMethodId.kemenagAndroid.rawValue
        let initMethod = CalculationMethodId(rawValue: rawMethod) ?? .kemenagAndroid
        self.calculationMethod = initMethod

        let rawSchool = defaults.string(forKey: "adzan_asr_school") ?? AsrSchool.shafi.rawValue
        let initSchool = AsrSchool(rawValue: rawSchool) ?? .shafi
        self.asrSchool = initSchool

        let initAdj: PrayerAdjustments
        if let adjData = defaults.data(forKey: "adzan_adjustments"),
           let decodedAdj = try? JSONDecoder().decode(PrayerAdjustments.self, from: adjData) {
            initAdj = decodedAdj
        } else {
            initAdj = .zero
        }
        self.adjustments = initAdj

        self.hijriDayOffset = defaults.integer(forKey: "adzan_hijri_offset")

        if defaults.object(forKey: "adzan_pre_reminder") == nil {
            self.preReminderMinutes = 10
        } else {
            self.preReminderMinutes = defaults.integer(forKey: "adzan_pre_reminder")
        }

        let rawAudio = defaults.string(forKey: "adzan_audio_mode") ?? AudioMode.adzanDefault.rawValue
        self.audioMode = AudioMode(rawValue: rawAudio) ?? .adzanDefault
        self.systemSoundName = defaults.string(forKey: "adzan_system_sound") ?? "Glass"
        self.customAudioFileName = defaults.string(forKey: "adzan_custom_audio_name")

        let rawFajrAudio = defaults.string(forKey: "adzan_fajr_audio_mode") ?? FajrAudioMode.defaultFajr.rawValue
        self.fajrAudioMode = FajrAudioMode(rawValue: rawFajrAudio) ?? .defaultFajr
        self.customFajrAudioFileName = defaults.string(forKey: "adzan_custom_fajr_audio_name")

        let rawTarhim = defaults.string(forKey: "adzan_tarhim_mode") ?? TarhimMode.defaultTarhim.rawValue
        self.tarhimMode = TarhimMode(rawValue: rawTarhim) ?? .defaultTarhim
        if defaults.object(forKey: "adzan_tarhim_minutes") == nil {
            self.tarhimMinutesBefore = 5
        } else {
            self.tarhimMinutesBefore = defaults.integer(forKey: "adzan_tarhim_minutes")
        }
        self.customTarhimFileName = defaults.string(forKey: "adzan_custom_tarhim_name")

        let initialNow = Date()
        let baseToday = PrayerEngine.calculateBaseDay(
            date: initialNow,
            location: initialLocation,
            method: initMethod,
            school: initSchool
        )
        let adjustedToday = PrayerEngine.applyAdjustments(
            base: baseToday,
            method: initMethod,
            adjustments: initAdj
        )

        self.todayBaseSchedule = baseToday
        self.todaySchedule = adjustedToday
        self.nextPrayer = Self.computeNextPrayer(now: initialNow, today: adjustedToday, tomorrow: nil)
        self.lastLoadedDateKey = Self.dateKey(for: initialNow)

        requestNotificationPermission()

        Task {
            await loadMonthSchedule(for: initialLocation, date: initialNow, forceRefresh: false)
        }

        startTimer()
    }

    func startTimer() {
        timerCancellable?.cancel()
        timerCancellable = Timer.publish(every: 1.0, tolerance: 0.2, on: .main, in: .common)
            .autoconnect()
            .sink { [weak self] currentDate in
                self?.tick(currentDate)
            }
    }

    private func tick(_ currentDate: Date) {
        now = currentDate
        let currentKey = Self.dateKey(for: currentDate)
        if currentKey != lastLoadedDateKey {
            lastLoadedDateKey = currentKey
            triggeredAlerts.removeAll()
            Task {
                await loadMonthSchedule(for: selectedLocation, date: currentDate, forceRefresh: false)
            }
        }

        let resolved = Self.computeNextPrayer(now: currentDate, today: todaySchedule, tomorrow: tomorrowSchedule)
        if resolved != nextPrayer {
            nextPrayer = resolved
        }

        emitMenuBarTitle()
        checkAlerts(at: currentDate)
    }

    func recomputeDisplayedSchedules() {
        todaySchedule = PrayerEngine.applyAdjustments(
            base: todayBaseSchedule,
            method: calculationMethod,
            adjustments: adjustments
        )
        if let baseTmr = tomorrowBaseSchedule {
            tomorrowSchedule = PrayerEngine.applyAdjustments(
                base: baseTmr,
                method: calculationMethod,
                adjustments: adjustments
            )
        }
        nextPrayer = Self.computeNextPrayer(now: now, today: todaySchedule, tomorrow: tomorrowSchedule)
        emitMenuBarTitle()
    }

    func scheduleForCalendarDate(_ date: Date) -> DailySchedule {
        let key = Self.dateKey(for: date)
        let base = monthlyCache?.days[key]
            ?? PrayerEngine.calculateBaseDay(
                date: date,
                location: selectedLocation,
                method: calculationMethod,
                school: asrSchool
            )
        return PrayerEngine.applyAdjustments(base: base, method: calculationMethod, adjustments: adjustments)
    }

    var formattedMenuBarText: String {
        var parts: [String] = []
        if showHijriInMenuBar {
            let h = todayHijri
            parts.append("\(h.day) \(h.monthName)")
        }
        if showNextPrayerInMenuBar && showCountdownInMenuBar {
            parts.append("\(nextPrayer.key.label) \(nextPrayer.time) (\(nextPrayer.shortCountdown))")
        } else if showNextPrayerInMenuBar {
            parts.append("\(nextPrayer.key.label) \(nextPrayer.time)")
        } else if showCountdownInMenuBar {
            parts.append("\(nextPrayer.key.label) \(nextPrayer.shortCountdown)")
        }
        return parts.joined(separator: " · ")
    }

    func emitMenuBarTitle() {
        onMenuBarUpdate?(formattedMenuBarText)
    }

    func selectLocation(_ location: AreaLocation) {
        selectedLocation = location
        if let encoded = try? JSONEncoder().encode(location) {
            UserDefaults.standard.set(encoded, forKey: "adzan_area_location")
        }
        triggeredAlerts.removeAll()
        Task {
            await loadMonthSchedule(for: location, date: now, forceRefresh: false)
        }
    }

    func searchKecamatan(query: String) {
        searchTask?.cancel()
        let cleaned = query
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "(?i)^(kecamatan|kec\\.?|kelurahan|kel\\.?|desa)\\s+", with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)

        if cleaned.count < 2 {
            isSearchingArea = false
            searchResults = PrayerEngine.presetKecamatan
            return
        }

        isSearchingArea = true
        searchTask = Task {
            try? await Task.sleep(nanoseconds: 250_000_000)
            if Task.isCancelled { return }

            let encoded = cleaned.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? cleaned
            let urlStr = "https://geocoding-api.open-meteo.com/v1/search?name=\(encoded)&count=15&language=id&format=json&countryCode=ID"
            if let url = URL(string: urlStr) {
                do {
                    var req = URLRequest(url: url)
                    req.timeoutInterval = 6
                    let (data, resp) = try await URLSession.shared.data(for: req)
                    if !Task.isCancelled, (resp as? HTTPURLResponse)?.statusCode == 200 {
                        let decoded = try JSONDecoder().decode(OpenMeteoGeoResponse.self, from: data)
                        if let items = decoded.results, !items.isEmpty {
                            let mapped = items.map { item in
                                AreaLocation(
                                    id: "om-\(item.id)",
                                    name: item.name,
                                    region: (item.admin2 ?? item.admin1 ?? "Indonesia")
                                        .replacingOccurrences(of: "Kotamadya ", with: ""),
                                    province: (item.admin1 ?? "Indonesia")
                                        .replacingOccurrences(of: "Provinsi ", with: ""),
                                    lat: item.latitude,
                                    lon: item.longitude,
                                    timezone: item.timezone ?? "Asia/Jakarta"
                                )
                            }
                            searchResults = mapped
                            isSearchingArea = false
                            return
                        }
                    }
                } catch {
                    // fallback to local filter
                }
            }

            if !Task.isCancelled {
                searchResults = PrayerEngine.presetKecamatan.filter {
                    $0.name.localizedCaseInsensitiveContains(cleaned)
                    || $0.region.localizedCaseInsensitiveContains(cleaned)
                    || $0.province.localizedCaseInsensitiveContains(cleaned)
                }
                isSearchingArea = false
            }
        }
    }

    func refreshSchedule() {
        Task {
            await loadMonthSchedule(for: selectedLocation, date: now, forceRefresh: true)
        }
    }

    var isShowingModalDialog = false

    func pickCustomAudioFile() {
        isShowingModalDialog = true
        defer { isShowingModalDialog = false }
        let panel = NSOpenPanel()
        panel.title = "Pilih File Audio Adzan (.mp3 / .m4a)"
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.allowedContentTypes = [.mp3, .mpeg4Audio, .wav, .aiff]
        NSApp.activate()
        if panel.runModal() == .OK, let sourceURL = panel.url {
            let ext = sourceURL.pathExtension.isEmpty ? "mp3" : sourceURL.pathExtension
            let destName = "custom_adzan.\(ext)"
            let destURL = appSupportDir.appendingPathComponent(destName)
            try? FileManager.default.removeItem(at: destURL)
            do {
                try FileManager.default.copyItem(at: sourceURL, to: destURL)
                customAudioFileName = destName
                audioMode = .custom
            } catch {
                // ignore copy error
            }
        }
    }

    func pickCustomFajrAudioFile() {
        isShowingModalDialog = true
        defer { isShowingModalDialog = false }
        let panel = NSOpenPanel()
        panel.title = "Pilih File Audio Adzan Subuh (.mp3 / .m4a)"
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.allowedContentTypes = [.mp3, .mpeg4Audio, .wav, .aiff]
        NSApp.activate()
        if panel.runModal() == .OK, let sourceURL = panel.url {
            let ext = sourceURL.pathExtension.isEmpty ? "mp3" : sourceURL.pathExtension
            let destName = "custom_adzan_subuh.\(ext)"
            let destURL = appSupportDir.appendingPathComponent(destName)
            try? FileManager.default.removeItem(at: destURL)
            do {
                try FileManager.default.copyItem(at: sourceURL, to: destURL)
                customFajrAudioFileName = destName
                fajrAudioMode = .custom
            } catch {
                // ignore copy error
            }
        }
    }

    func pickCustomTarhimFile() {
        isShowingModalDialog = true
        defer { isShowingModalDialog = false }
        let panel = NSOpenPanel()
        panel.title = "Pilih File Sholawat Tarhim (.mp3 / .m4a)"
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.allowedContentTypes = [.mp3, .mpeg4Audio, .wav, .aiff]
        NSApp.activate()
        if panel.runModal() == .OK, let sourceURL = panel.url {
            let ext = sourceURL.pathExtension.isEmpty ? "mp3" : sourceURL.pathExtension
            let destName = "custom_tarhim.\(ext)"
            let destURL = appSupportDir.appendingPathComponent(destName)
            try? FileManager.default.removeItem(at: destURL)
            do {
                try FileManager.default.copyItem(at: sourceURL, to: destURL)
                customTarhimFileName = destName
                tarhimMode = .custom
            } catch {
                // ignore copy error
            }
        }
    }

    func testSound() {
        audioController.play(mode: audioMode, systemSoundName: systemSoundName, customAudioURL: customAudioURL)
    }

    func testFajrSound() {
        audioController.playFajr(
            fajrMode: fajrAudioMode,
            regularMode: audioMode,
            systemSoundName: systemSoundName,
            customFajrURL: customFajrAudioURL,
            customRegularURL: customAudioURL
        )
    }

    func testTarhim() {
        audioController.playTarhim(mode: tarhimMode, systemSoundName: systemSoundName, customTarhimURL: customTarhimURL)
    }

    func stopSound() {
        audioController.stop()
    }

    // MARK: - Formatting

    var gregorianDateText: String {
        let df = DateFormatter()
        df.locale = Locale(identifier: "id_ID")
        df.dateFormat = "EEEE, d MMM yyyy"
        return df.string(from: now)
    }

    var todayHijri: HijriParts {
        PrayerEngine.hijriParts(for: now, dayOffset: hijriDayOffset)
    }

    // MARK: - Networking & Monthly Local Cache (Aladhan API method=20 Kemenag)

    private func cacheFileURL(locationId: String, year: Int, month: Int, method: CalculationMethodId, school: AsrSchool) -> URL {
        let safeId = locationId.replacingOccurrences(of: "/", with: "_")
        return appSupportDir.appendingPathComponent(
            String(format: "area-%@-%04d-%02d-m%d-s%d.json", safeId, year, month, method.aladhanMethod, school.aladhanInt)
        )
    }

    func loadMonthSchedule(for location: AreaLocation, date: Date, forceRefresh: Bool) async {
        isLoading = true
        defer { isLoading = false }

        let cal = Calendar(identifier: .gregorian)
        let year = cal.component(.year, from: date)
        let month = cal.component(.month, from: date)
        let method = calculationMethod
        let school = asrSchool
        let fileURL = cacheFileURL(locationId: location.id, year: year, month: month, method: method, school: school)

        if !forceRefresh,
           let data = try? Data(contentsOf: fileURL),
           let cached = try? JSONDecoder().decode(MonthlyScheduleCache.self, from: data),
           !cached.days.isEmpty {
            applyMonthlyCache(cached, date: date)
            return
        }

        let tzEncoded = location.timezone.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "Asia%2FJakarta"
        let endpoint = String(
            format: "https://api.aladhan.com/v1/calendar/%04d/%d?latitude=%.5f&longitude=%.5f&method=%d&school=%d&timezonestring=%@",
            year, month, location.lat, location.lon, method.aladhanMethod, school.aladhanInt, tzEncoded
        )

        if let url = URL(string: endpoint) {
            do {
                var request = URLRequest(url: url)
                request.timeoutInterval = 8
                let (data, response) = try await URLSession.shared.data(for: request)
                if (response as? HTTPURLResponse)?.statusCode == 200 {
                    let decoded = try JSONDecoder().decode(AladhanCalendarResponse.self, from: data)
                    if decoded.code == 200 && !decoded.data.isEmpty {
                        var map: [String: DailySchedule] = [:]
                        for item in decoded.data {
                            let parts = item.date.gregorian.date.split(separator: "-")
                            guard parts.count == 3 else { continue }
                            let ymd = "\(parts[2])-\(parts[1])-\(parts[0])"
                            let clean: (String) -> String = { raw in
                                raw.split(separator: " ").first.map(String.init) ?? raw
                            }
                            let subuh = clean(item.timings.Fajr)
                            let terbit = clean(item.timings.Sunrise)
                            map[ymd] = DailySchedule(
                                date: ymd,
                                imsak: PrayerEngine.shiftHHMM(subuh, by: -10),
                                subuh: subuh,
                                terbit: terbit,
                                dhuha: PrayerEngine.shiftHHMM(terbit, by: 28),
                                dzuhur: clean(item.timings.Dhuhr),
                                ashar: clean(item.timings.Asr),
                                maghrib: clean(item.timings.Maghrib),
                                isya: clean(item.timings.Isha)
                            )
                        }
                        if map.count >= 28 {
                            let payload = MonthlyScheduleCache(
                                locationId: location.id,
                                locationName: location.name,
                                year: year,
                                month: month,
                                methodId: method.rawValue,
                                school: school.rawValue,
                                source: "aladhan",
                                days: map
                            )
                            if let encoded = try? JSONEncoder().encode(payload) {
                                try? encoded.write(to: fileURL)
                            }
                            applyMonthlyCache(payload, date: date)
                            return
                        }
                    }
                }
            } catch {
                // fallback to offline astronomical engine
            }
        }

        let offline = PrayerEngine.buildOfflineMonthly(
            location: location,
            year: year,
            month: month,
            method: method,
            school: school
        )
        applyMonthlyCache(offline, date: date)
    }

    private func applyMonthlyCache(_ cache: MonthlyScheduleCache, date: Date) {
        monthlyCache = cache
        scheduleSource = cache.source

        let todayKey = Self.dateKey(for: date)
        let tomorrowDate = Calendar.current.date(byAdding: .day, value: 1, to: date) ?? date
        let tomorrowKey = Self.dateKey(for: tomorrowDate)

        todayBaseSchedule = cache.days[todayKey]
            ?? PrayerEngine.calculateBaseDay(
                date: date,
                location: selectedLocation,
                method: calculationMethod,
                school: asrSchool
            )
        tomorrowBaseSchedule = cache.days[tomorrowKey]
            ?? PrayerEngine.calculateBaseDay(
                date: tomorrowDate,
                location: selectedLocation,
                method: calculationMethod,
                school: asrSchool
            )

        recomputeDisplayedSchedules()
    }

    // MARK: - Notifications & Alerts

    private func requestNotificationPermission() {
        guard Bundle.main.bundleURL.pathExtension == "app" else { return }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    private func sendNotification(title: String, body: String) {
        guard Bundle.main.bundleURL.pathExtension == "app" else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = audioMode == .mute ? nil : .default
        let req = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req)
    }

    private func checkAlerts(at currentDate: Date) {
        let todayKey = Self.dateKey(for: currentDate)
        for prayer in PrayerKey.obligatoryCases {
            let hhmm = todaySchedule.time(for: prayer)
            guard let targetDate = Self.parseTime(hhmm, on: currentDate) else { continue }
            let diff = Int(targetDate.timeIntervalSince(currentDate))

            if tarhimMode != .off && tarhimMinutesBefore > 0 {
                let targetTarhim = tarhimMinutesBefore * 60
                let tarhimId = "\(todayKey)-\(prayer.rawValue)-tarhim-\(tarhimMinutesBefore)"
                if diff <= targetTarhim && diff > targetTarhim - 3 && !triggeredAlerts.contains(tarhimId) {
                    triggeredAlerts.insert(tarhimId)
                    sendNotification(
                        title: "Sholawat Tarhim: \(tarhimMinutesBefore) Menit Menuju \(prayer.label)",
                        body: "Waktu \(prayer.label) untuk Kec. \(selectedLocation.name) pukul \(hhmm) \(selectedLocation.tzShortLabel)."
                    )
                    audioController.playTarhim(mode: tarhimMode, systemSoundName: systemSoundName, customTarhimURL: customTarhimURL)
                }
            }

            if preReminderMinutes > 0 && (tarhimMode == .off || preReminderMinutes != tarhimMinutesBefore) {
                let targetPre = preReminderMinutes * 60
                let preId = "\(todayKey)-\(prayer.rawValue)-pre-\(preReminderMinutes)"
                if diff <= targetPre && diff > targetPre - 3 && !triggeredAlerts.contains(preId) {
                    triggeredAlerts.insert(preId)
                    sendNotification(
                        title: "\(preReminderMinutes) Menit Menuju \(prayer.label)",
                        body: "Waktu \(prayer.label) untuk Kec. \(selectedLocation.name) pukul \(hhmm) \(selectedLocation.tzShortLabel)."
                    )
                    if audioMode == .system {
                        audioController.play(mode: .system, systemSoundName: systemSoundName, customAudioURL: nil)
                    }
                }
            }

            let exactId = "\(todayKey)-\(prayer.rawValue)-exact"
            if diff <= 0 && diff > -3 && !triggeredAlerts.contains(exactId) {
                triggeredAlerts.insert(exactId)
                sendNotification(
                    title: "Masuk Waktu \(prayer.label)",
                    body: "Saatnya sholat \(prayer.label) (\(hhmm) \(selectedLocation.tzShortLabel)) untuk Kec. \(selectedLocation.name)."
                )
                if prayer == .subuh {
                    audioController.playFajr(
                        fajrMode: fajrAudioMode,
                        regularMode: audioMode,
                        systemSoundName: systemSoundName,
                        customFajrURL: customFajrAudioURL,
                        customRegularURL: customAudioURL
                    )
                } else {
                    audioController.play(mode: audioMode, systemSoundName: systemSoundName, customAudioURL: customAudioURL)
                }
            }
        }
    }

    // MARK: - Date Helpers

    static func dateKey(for date: Date) -> String {
        let comps = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", comps.year ?? 2026, comps.month ?? 1, comps.day ?? 1)
    }

    static func parseTime(_ hhmm: String, on date: Date) -> Date? {
        let parts = hhmm.split(separator: ":")
        guard parts.count >= 2, let h = Int(parts[0]), let m = Int(parts[1]) else { return nil }
        var comps = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        comps.hour = h
        comps.minute = m
        comps.second = 0
        return Calendar(identifier: .gregorian).date(from: comps)
    }

    static func computeNextPrayer(now: Date, today: DailySchedule, tomorrow: DailySchedule?) -> NextPrayerInfo {
        for key in PrayerKey.obligatoryCases {
            let hhmm = today.time(for: key)
            if let target = parseTime(hhmm, on: now) {
                let diff = Int(target.timeIntervalSince(now))
                if diff > 0 {
                    return NextPrayerInfo(key: key, time: hhmm, remainingSeconds: diff, isTomorrow: false)
                }
            }
        }
        let tomorrowDate = Calendar.current.date(byAdding: .day, value: 1, to: now) ?? now
        let nextSubuh = tomorrow?.subuh ?? today.subuh
        let target = parseTime(nextSubuh, on: tomorrowDate) ?? tomorrowDate
        let diff = max(0, Int(target.timeIntervalSince(now)))
        return NextPrayerInfo(key: .subuh, time: nextSubuh, remainingSeconds: diff, isTomorrow: true)
    }
}

// MARK: - SwiftUI Popover Views

enum PopoverTab {
    case schedule
    case hijriCalendar
    case areaPicker
    case settings
}

struct HoverableRowModifier: ViewModifier {
    @State private var isHovering = false
    let cornerRadius: CGFloat

    func body(content: Content) -> some View {
        content
            .contentShape(Rectangle())
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(isHovering ? Color.primary.opacity(0.06) : Color.clear)
            )
            .onHover { hovering in
                withAnimation(.easeOut(duration: 0.12)) {
                    isHovering = hovering
                }
            }
    }
}

extension View {
    func hoverRow(cornerRadius: CGFloat = 7) -> some View {
        modifier(HoverableRowModifier(cornerRadius: cornerRadius))
    }
}

struct PopoverContentView: View {
    @ObservedObject var store: AdzanStore
    @ObservedObject var audioController: AdzanAudioController
    @State private var activeTab: PopoverTab = .schedule
    @State private var searchQuery = ""
    @State private var calYear = Calendar(identifier: .gregorian).component(.year, from: Date())
    @State private var calMonth = Calendar(identifier: .gregorian).component(.month, from: Date())
    @State private var selectedCalDate = Date()

    private let emeraldAccent = Color(red: 0.05, green: 0.58, blue: 0.42)
    private let dayHeaders = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

    static let popoverWidth: CGFloat = 348
    static let popoverHeight: CGFloat = 448

    var body: some View {
        VStack(spacing: 0) {
            headerSection

            Divider()
                .opacity(0.6)

            Group {
                switch activeTab {
                case .schedule:
                    scheduleSection
                case .hijriCalendar:
                    hijriCalendarSection
                case .areaPicker:
                    areaPickerSection
                case .settings:
                    settingsSection
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)

            Divider()
                .opacity(0.6)

            footerSection
        }
        .frame(width: Self.popoverWidth, height: Self.popoverHeight)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.primary.opacity(0.14), lineWidth: 0.75)
        )
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .onChange(of: searchQuery) { _, newValue in
            store.searchKecamatan(query: newValue)
        }
    }

    private var headerSection: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Kec. \(store.selectedLocation.name)")
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundStyle(.primary)
                        .lineLimit(1)

                    Text("\(store.selectedLocation.shortSubtitle) · \(store.selectedLocation.tzShortLabel)")
                        .font(.system(size: 11))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)

                    if store.showHijriInPopover {
                        Text("\(store.gregorianDateText) · \(store.todayHijri.formatted)")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(emeraldAccent)
                            .lineLimit(1)
                    } else {
                        Text(store.gregorianDateText)
                            .font(.system(size: 11))
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                }

                Spacer(minLength: 4)

                if audioController.isPlaying {
                    Button {
                        store.stopSound()
                    } label: {
                        Label("Hentikan", systemImage: "stop.fill")
                            .font(.system(size: 11, weight: .medium))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(Color.red.opacity(0.14), in: RoundedRectangle(cornerRadius: 6))
                            .foregroundStyle(.red)
                    }
                    .buttonStyle(.plain)
                    .contentShape(Rectangle())
                } else {
                    Text(store.calculationMethod.shortLabel)
                        .font(.system(size: 10.5, weight: .medium))
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
    }

    private var scheduleSection: some View {
        VStack(spacing: 0) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(store.nextPrayer.isTomorrow ? "Berikutnya (Besok)" : "Sholat Berikutnya")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(.secondary)
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(store.nextPrayer.key.label)
                            .font(.system(size: 18, weight: .semibold))
                            .foregroundStyle(.primary)
                        Text(store.nextPrayer.time)
                            .font(.system(size: 14, weight: .medium).monospacedDigit())
                            .foregroundStyle(emeraldAccent)
                    }
                }

                Spacer()

                Text(store.nextPrayer.fullCountdown)
                    .font(.system(size: 15, weight: .semibold).monospacedDigit())
                    .foregroundStyle(emeraldAccent)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(emeraldAccent.opacity(0.08))

            Divider()
                .opacity(0.5)

            VStack(spacing: 2) {
                ForEach(PrayerKey.allCases) { key in
                    let isNext = (!store.nextPrayer.isTomorrow && store.nextPrayer.key == key)
                        || (store.nextPrayer.isTomorrow && key == .subuh)
                    HStack {
                        Text(key.label)
                            .font(.system(size: 12.5, weight: isNext ? .semibold : (key.isObligatory ? .medium : .regular)))
                            .foregroundStyle(isNext ? emeraldAccent : (key.isObligatory ? .primary : .secondary))

                        if isNext {
                            Text("Berikutnya")
                                .font(.system(size: 10.5, weight: .medium))
                                .foregroundStyle(emeraldAccent)
                        }

                        Spacer()

                        Text(store.todaySchedule.time(for: key))
                            .font(.system(size: 12.5, weight: isNext ? .semibold : .regular).monospacedDigit())
                            .foregroundStyle(isNext ? emeraldAccent : (key.isObligatory ? .primary : .secondary))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(isNext ? emeraldAccent.opacity(0.11) : Color.clear)
                    )
                    .hoverRow(cornerRadius: 7)
                }
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 8)
        }
    }

    // MARK: - Tanggalan Hijriyah (Interactive Monthly Calendar)

    private var gregorianMonthTitle: String {
        let cal = Calendar(identifier: .gregorian)
        guard let dt = cal.date(from: DateComponents(year: calYear, month: calMonth, day: 1)) else { return "" }
        let df = DateFormatter()
        df.locale = Locale(identifier: "id_ID")
        df.dateFormat = "MMMM yyyy"
        return df.string(from: dt)
    }

    private var hijriMonthRangeTitle: String {
        let cal = Calendar(identifier: .gregorian)
        guard let first = cal.date(from: DateComponents(year: calYear, month: calMonth, day: 1)),
              let range = cal.range(of: .day, in: .month, for: first),
              let last = cal.date(from: DateComponents(year: calYear, month: calMonth, day: range.count)) else {
            return store.todayHijri.formatted
        }
        let h1 = PrayerEngine.hijriParts(for: first, dayOffset: store.hijriDayOffset)
        let h2 = PrayerEngine.hijriParts(for: last, dayOffset: store.hijriDayOffset)
        if h1.month == h2.month {
            return "\(h1.monthName) \(h1.year) H"
        }
        return "\(h1.monthName) - \(h2.monthName) \(h2.year) H"
    }

    private func shiftCalendarMonth(_ delta: Int) {
        let cal = Calendar(identifier: .gregorian)
        guard let base = cal.date(from: DateComponents(year: calYear, month: calMonth, day: 1)),
              let next = cal.date(byAdding: .month, value: delta, to: base) else { return }
        calYear = cal.component(.year, from: next)
        calMonth = cal.component(.month, from: next)
    }

    private var hijriCalendarSection: some View {
        let cells = PrayerEngine.buildCalendarGrid(
            year: calYear,
            month: calMonth,
            hijriDayOffset: store.hijriDayOffset
        )
        let todayKey = AdzanStore.dateKey(for: store.now)
        let selectedKey = AdzanStore.dateKey(for: selectedCalDate)
        let selectedHijri = PrayerEngine.hijriParts(for: selectedCalDate, dayOffset: store.hijriDayOffset)
        let selectedSched = store.scheduleForCalendarDate(selectedCalDate)

        return VStack(spacing: 6) {
            HStack {
                VStack(alignment: .leading, spacing: 1) {
                    Text(hijriMonthRangeTitle)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundStyle(emeraldAccent)
                    Text(gregorianMonthTitle)
                        .font(.system(size: 11))
                        .foregroundStyle(.secondary)
                }

                Spacer()

                HStack(spacing: 4) {
                    Button {
                        shiftCalendarMonth(-1)
                    } label: {
                        Image(systemName: "chevron.left")
                            .font(.system(size: 11, weight: .semibold))
                            .frame(width: 24, height: 22)
                            .hoverRow(cornerRadius: 5)
                    }
                    .buttonStyle(.plain)
                    .contentShape(Rectangle())

                    Button("Hari Ini") {
                        let cal = Calendar(identifier: .gregorian)
                        calYear = cal.component(.year, from: store.now)
                        calMonth = cal.component(.month, from: store.now)
                        selectedCalDate = store.now
                    }
                    .font(.system(size: 10.5, weight: .medium))
                    .buttonStyle(.plain)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 3)
                    .hoverRow(cornerRadius: 5)
                    .contentShape(Rectangle())

                    Button {
                        shiftCalendarMonth(1)
                    } label: {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 11, weight: .semibold))
                            .frame(width: 24, height: 22)
                            .hoverRow(cornerRadius: 5)
                    }
                    .buttonStyle(.plain)
                    .contentShape(Rectangle())
                }
            }
            .padding(.horizontal, 12)
            .padding(.top, 9)

            let columns = Array(repeating: GridItem(.flexible(), spacing: 2), count: 7)
            LazyVGrid(columns: columns, spacing: 2) {
                ForEach(dayHeaders, id: \.self) { header in
                    Text(header)
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity)
                        .padding(.bottom, 1)
                }

                ForEach(cells) { cell in
                    let isToday = cell.id == todayKey
                    let isSelected = cell.id == selectedKey
                    Button {
                        selectedCalDate = cell.date
                    } label: {
                        VStack(spacing: 0) {
                            Text("\(cell.gregorianDay)")
                                .font(.system(size: 11, weight: isToday || isSelected ? .semibold : .regular).monospacedDigit())
                                .foregroundStyle(isSelected ? .white : (isToday ? emeraldAccent : (cell.inCurrentMonth ? .primary : .secondary.opacity(0.4))))
                            Text("\(cell.hijri.day)")
                                .font(.system(size: 8.5, weight: cell.hijri.isAyyamulBidh ? .semibold : .regular).monospacedDigit())
                                .foregroundStyle(isSelected ? .white.opacity(0.85) : (cell.hijri.isAyyamulBidh ? emeraldAccent : .secondary.opacity(cell.inCurrentMonth ? 0.85 : 0.35)))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 3)
                        .background(
                            RoundedRectangle(cornerRadius: 6, style: .continuous)
                                .fill(isSelected ? emeraldAccent : (isToday ? emeraldAccent.opacity(0.14) : Color.clear))
                        )
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 10)

            Spacer(minLength: 0)

            Divider()
                .opacity(0.5)

            // Selected date summary & prayer strip
            VStack(alignment: .leading, spacing: 5) {
                HStack {
                    Text(selectedHijri.formatted)
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundStyle(.primary)
                    Spacer()
                    if let holiday = selectedHijri.holiday {
                        Text(holiday)
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundStyle(emeraldAccent)
                    } else if selectedHijri.isAyyamulBidh {
                        Text("Puasa Ayyamul Bidh")
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundStyle(emeraldAccent)
                    }
                }

                HStack(spacing: 0) {
                    ForEach(PrayerKey.obligatoryCases) { key in
                        VStack(spacing: 2) {
                            Text(key.label)
                                .font(.system(size: 9.5))
                                .foregroundStyle(.secondary)
                            Text(selectedSched.time(for: key))
                                .font(.system(size: 11, weight: .medium).monospacedDigit())
                                .foregroundStyle(.primary)
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            }
            .padding(.horizontal, 12)
            .padding(.bottom, 9)
        }
    }

    // MARK: - Area Kecamatan Picker

    private var areaPickerSection: some View {
        VStack(spacing: 8) {
            HStack(spacing: 6) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 12))
                    .foregroundStyle(.secondary)
                TextField("Cari Kecamatan / Kelurahan / Kota...", text: $searchQuery)
                    .textFieldStyle(.plain)
                    .font(.system(size: 12.5))
                if store.isSearchingArea {
                    ProgressView()
                        .controlSize(.small)
                        .scaleEffect(0.65)
                } else if !searchQuery.isEmpty {
                    Button {
                        searchQuery = ""
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 12))
                            .foregroundStyle(.secondary)
                    }
                    .buttonStyle(.plain)
                    .contentShape(Rectangle())
                }
            }
            .padding(.horizontal, 9)
            .padding(.vertical, 6)
            .background(Color.primary.opacity(0.06), in: RoundedRectangle(cornerRadius: 7))
            .padding(.horizontal, 12)
            .padding(.top, 10)

            ScrollView {
                LazyVStack(spacing: 2) {
                    if store.searchResults.isEmpty {
                        Text("Area tidak ditemukan. Coba nama kecamatan lain.")
                            .font(.system(size: 11.5))
                            .foregroundStyle(.secondary)
                            .padding(.vertical, 24)
                    } else {
                        ForEach(store.searchResults) { loc in
                            let isSelected = loc.id == store.selectedLocation.id
                            Button {
                                store.selectLocation(loc)
                                searchQuery = ""
                                activeTab = .schedule
                            } label: {
                                HStack(alignment: .center, spacing: 8) {
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(loc.name)
                                            .font(.system(size: 12.5, weight: isSelected ? .semibold : .medium))
                                            .foregroundStyle(isSelected ? emeraldAccent : .primary)
                                        Text("\(loc.shortSubtitle) · \(loc.tzShortLabel)")
                                            .font(.system(size: 10.5))
                                            .foregroundStyle(.secondary)
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    if isSelected {
                                        Image(systemName: "checkmark")
                                            .font(.system(size: 11, weight: .semibold))
                                            .foregroundStyle(emeraldAccent)
                                    }
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .hoverRow(cornerRadius: 6)
                            }
                            .buttonStyle(.plain)
                            .contentShape(Rectangle())
                        }
                    }
                }
                .padding(.horizontal, 8)
                .padding(.bottom, 8)
            }
            .frame(maxHeight: .infinity)
        }
    }

    // MARK: - Settings (Method, Madzhab, Koreksi Menit, Hijri Offset, Sound)

    private var settingsSection: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                VStack(alignment: .leading, spacing: 7) {
                    Text("Tampilan Menu Bar & Hijriyah")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(.secondary)

                    Toggle("Tampilkan Sholat Berikutnya", isOn: $store.showNextPrayerInMenuBar)
                        .toggleStyle(.switch)
                        .controlSize(.small)
                        .font(.system(size: 12, weight: .medium))

                    Toggle("Tampilkan Hitung Mundur", isOn: $store.showCountdownInMenuBar)
                        .toggleStyle(.switch)
                        .controlSize(.small)
                        .font(.system(size: 12, weight: .medium))

                    Toggle("Tampilkan Tgl Hijriyah di Menu Bar", isOn: $store.showHijriInMenuBar)
                        .toggleStyle(.switch)
                        .controlSize(.small)
                        .font(.system(size: 12, weight: .medium))

                    Toggle("Tampilkan Tgl Hijriyah di Popup", isOn: $store.showHijriInPopover)
                        .toggleStyle(.switch)
                        .controlSize(.small)
                        .font(.system(size: 12, weight: .medium))

                    HStack(spacing: 6) {
                        Image(systemName: "moon.stars.fill")
                            .font(.system(size: 10.5))
                            .foregroundStyle(emeraldAccent)
                        Text(store.formattedMenuBarText.isEmpty ? "Ikon saja di Menu Bar" : store.formattedMenuBarText)
                            .font(.system(size: 11, weight: .medium).monospacedDigit())
                            .foregroundStyle(.primary)
                            .lineLimit(1)
                        Spacer()
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(Color.primary.opacity(0.05), in: RoundedRectangle(cornerRadius: 6))
                }

                Divider().opacity(0.5)

                HStack {
                    Text("Metode")
                        .font(.system(size: 12, weight: .medium))
                    Spacer()
                    Picker("", selection: $store.calculationMethod) {
                        ForEach(CalculationMethodId.allCases) { m in
                            Text(m.label).tag(m)
                        }
                    }
                    .labelsHidden()
                    .frame(width: 184)
                }

                HStack {
                    Text("Madzhab Ashar")
                        .font(.system(size: 12, weight: .medium))
                    Spacer()
                    Picker("", selection: $store.asrSchool) {
                        ForEach(AsrSchool.allCases) { s in
                            Text(s.label).tag(s)
                        }
                    }
                    .labelsHidden()
                    .frame(width: 148)
                }

                HStack {
                    Text("Koreksi Hijriyah")
                        .font(.system(size: 12, weight: .medium))
                    Spacer()
                    Stepper(value: $store.hijriDayOffset, in: -2...2) {
                        Text(store.hijriDayOffset == 0 ? "0 hari" : "\(store.hijriDayOffset > 0 ? "+" : "")\(store.hijriDayOffset) hari")
                            .font(.system(size: 11.5).monospacedDigit())
                    }
                    .controlSize(.small)
                }

                // Koreksi manual per waktu (menit)
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("Koreksi Manual (Menit)")
                            .font(.system(size: 12, weight: .medium))
                        Spacer()
                        if store.adjustments != .zero {
                            Button("Reset") {
                                store.adjustments = .zero
                            }
                            .font(.system(size: 10.5, weight: .medium))
                            .buttonStyle(.plain)
                            .foregroundStyle(emeraldAccent)
                        }
                    }

                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                        adjustmentStepper(label: "Subuh", value: $store.adjustments.subuh)
                        adjustmentStepper(label: "Terbit", value: $store.adjustments.terbit)
                        adjustmentStepper(label: "Dzuhur", value: $store.adjustments.dzuhur)
                        adjustmentStepper(label: "Ashar", value: $store.adjustments.ashar)
                        adjustmentStepper(label: "Maghrib", value: $store.adjustments.maghrib)
                        adjustmentStepper(label: "Isya", value: $store.adjustments.isya)
                    }
                }

                Divider().opacity(0.5)

                HStack {
                    Text("Pintasan Global")
                        .font(.system(size: 12, weight: .medium))
                    Spacer()
                    Picker("", selection: $store.hotKeyPreset) {
                        ForEach(HotKeyPreset.allCases) { preset in
                            Text(preset.displayLabel).tag(preset)
                        }
                    }
                    .labelsHidden()
                    .frame(width: 92)
                }

                HStack {
                    Text("Pengingat Pra-Adzan")
                        .font(.system(size: 12, weight: .medium))
                    Spacer()
                    Picker("", selection: $store.preReminderMinutes) {
                        Text("Mati").tag(0)
                        Text("5 menit").tag(5)
                        Text("10 menit").tag(10)
                        Text("15 menit").tag(15)
                    }
                    .labelsHidden()
                    .frame(width: 92)
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text("Suara Adzan (Dzuhur - Isya)")
                        .font(.system(size: 12, weight: .medium))

                    Picker("", selection: $store.audioMode) {
                        ForEach(AudioMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()

                    if store.audioMode == .adzanDefault {
                        Text("Default: Adzan Mesir untuk waktu Dzuhur, Ashar, Maghrib, dan Isya.")
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    } else if store.audioMode == .system {
                        HStack {
                            Text("Nada macOS")
                                .font(.system(size: 11))
                                .foregroundStyle(.secondary)
                            Spacer()
                            Picker("", selection: $store.systemSoundName) {
                                ForEach(AdzanAudioController.systemSounds, id: \.self) { name in
                                    Text(name).tag(name)
                                }
                            }
                            .labelsHidden()
                            .frame(width: 108)
                        }
                    } else if store.audioMode == .custom {
                        HStack(spacing: 8) {
                            Text(store.customAudioFileName ?? "Belum ada file dipilih")
                                .font(.system(size: 11))
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                                .truncationMode(.middle)
                            Spacer()
                            Button("Pilih .mp3/.m4a") {
                                store.pickCustomAudioFile()
                            }
                            .controlSize(.small)
                        }
                    }

                    HStack(spacing: 8) {
                        Button {
                            store.testSound()
                        } label: {
                            Label("Tes Adzan", systemImage: "play.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(store.audioMode == .mute)
                        .contentShape(Rectangle())

                        Button {
                            store.stopSound()
                        } label: {
                            Label("Hentikan", systemImage: "stop.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(!audioController.isPlaying)
                        .contentShape(Rectangle())
                    }
                }

                Divider().opacity(0.5)

                VStack(alignment: .leading, spacing: 6) {
                    Text("Suara Adzan Subuh (Fajr)")
                        .font(.system(size: 12, weight: .medium))

                    Picker("", selection: $store.fajrAudioMode) {
                        ForEach(FajrAudioMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()

                    if store.fajrAudioMode == .defaultFajr {
                        Text("Default: Adzan Subuh (Fajr) khusus saat masuk waktu Subuh.")
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    } else if store.fajrAudioMode == .followRegular {
                        Text("Mengikuti pengaturan Suara Adzan reguler di atas.")
                            .font(.system(size: 10.5))
                            .foregroundStyle(.secondary)
                    } else if store.fajrAudioMode == .custom {
                        HStack(spacing: 8) {
                            Text(store.customFajrAudioFileName ?? "Belum ada file adzan Subuh")
                                .font(.system(size: 11))
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                                .truncationMode(.middle)
                            Spacer()
                            Button("Pilih .mp3/.m4a") {
                                store.pickCustomFajrAudioFile()
                            }
                            .controlSize(.small)
                        }
                    }

                    HStack(spacing: 8) {
                        Button {
                            store.testFajrSound()
                        } label: {
                            Label("Tes Subuh", systemImage: "play.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(store.fajrAudioMode == .mute || (store.fajrAudioMode == .followRegular && store.audioMode == .mute))
                        .contentShape(Rectangle())

                        Button {
                            store.stopSound()
                        } label: {
                            Label("Hentikan", systemImage: "stop.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(!audioController.isPlaying)
                        .contentShape(Rectangle())
                    }
                }

                Divider().opacity(0.5)

                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("Sholawat Tarhim")
                            .font(.system(size: 12, weight: .medium))
                        Spacer()
                        Picker("", selection: $store.tarhimMinutesBefore) {
                            Text("5 mnt sebelum").tag(5)
                            Text("10 mnt sebelum").tag(10)
                            Text("15 mnt sebelum").tag(15)
                        }
                        .labelsHidden()
                        .disabled(store.tarhimMode == .off)
                        .frame(width: 112)
                    }

                    Picker("", selection: $store.tarhimMode) {
                        ForEach(TarhimMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()

                    if store.tarhimMode == .custom {
                        HStack(spacing: 8) {
                            Text(store.customTarhimFileName ?? "Belum ada file tarhim")
                                .font(.system(size: 11))
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                                .truncationMode(.middle)
                            Spacer()
                            Button("Pilih .mp3/.m4a") {
                                store.pickCustomTarhimFile()
                            }
                            .controlSize(.small)
                        }
                    }

                    HStack(spacing: 8) {
                        Button {
                            store.testTarhim()
                        } label: {
                            Label("Tes Tarhim", systemImage: "play.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(store.tarhimMode == .off)
                        .contentShape(Rectangle())

                        Button {
                            store.stopSound()
                        } label: {
                            Label("Hentikan", systemImage: "stop.fill")
                                .font(.system(size: 11.5, weight: .medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.bordered)
                        .disabled(!audioController.isPlaying)
                        .contentShape(Rectangle())
                    }
                }
            }
            .padding(13)
        }
        .frame(maxHeight: .infinity)
    }

    private func adjustmentStepper(label: String, value: Binding<Int>) -> some View {
        HStack(spacing: 4) {
            Text(label)
                .font(.system(size: 11))
                .foregroundStyle(.secondary)
            Spacer(minLength: 2)
            Text(value.wrappedValue == 0 ? "0m" : "\(value.wrappedValue > 0 ? "+" : "")\(value.wrappedValue)m")
                .font(.system(size: 11, weight: .medium).monospacedDigit())
                .frame(width: 28, alignment: .trailing)
            Stepper("", value: value, in: -10...10)
                .labelsHidden()
                .controlSize(.small)
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 4)
        .background(Color.primary.opacity(0.045), in: RoundedRectangle(cornerRadius: 6))
    }

    private var footerSection: some View {
        HStack(spacing: 2) {
            footerButton(
                title: "Segar",
                systemImage: "arrow.clockwise",
                isActive: false
            ) {
                store.refreshSchedule()
            }

            footerButton(
                title: "Hijriyah",
                systemImage: "calendar",
                isActive: activeTab == .hijriCalendar
            ) {
                activeTab = activeTab == .hijriCalendar ? .schedule : .hijriCalendar
            }

            footerButton(
                title: "Area",
                systemImage: "mappin.and.ellipse",
                isActive: activeTab == .areaPicker
            ) {
                activeTab = activeTab == .areaPicker ? .schedule : .areaPicker
            }

            footerButton(
                title: "Atur",
                systemImage: "gearshape",
                isActive: activeTab == .settings
            ) {
                activeTab = activeTab == .settings ? .schedule : .settings
            }

            Spacer(minLength: 2)

            footerButton(
                title: "Keluar",
                systemImage: "power",
                isActive: false
            ) {
                NSApp.terminate(nil)
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 7)
    }

    private func footerButton(
        title: String,
        systemImage: String,
        isActive: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 3) {
                Image(systemName: systemImage)
                    .font(.system(size: 10.5))
                Text(title)
                    .font(.system(size: 11, weight: isActive ? .semibold : .regular))
            }
            .foregroundStyle(isActive ? emeraldAccent : .primary)
            .padding(.horizontal, 6)
            .padding(.vertical, 5)
            .background(
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .fill(isActive ? emeraldAccent.opacity(0.12) : Color.clear)
            )
            .hoverRow(cornerRadius: 6)
        }
        .buttonStyle(.plain)
        .contentShape(Rectangle())
    }
}

// MARK: - Native Floating Menu Bar Panel (Zero Top-Clipping / Zero Jump)

@MainActor
final class AdzanMenuPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

// MARK: - AppKit Menu Bar Delegate

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private var statusItem: NSStatusItem!
    private var panel: AdzanMenuPanel!
    private var store: AdzanStore!
    private let hotKeyManager = GlobalHotKeyManager()
    private var globalMouseMonitor: Any?
    private var localKeyMonitor: Any?
    private var lastCloseUptime: TimeInterval = 0
    private var lastMenuBarText: String?

    private let panelSize = NSSize(
        width: PopoverContentView.popoverWidth,
        height: PopoverContentView.popoverHeight
    )

    func applicationDidFinishLaunching(_ notification: Notification) {
        store = AdzanStore()

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let button = statusItem.button {
            let symbol = NSImage(systemSymbolName: "moon.stars.fill", accessibilityDescription: "bedugTimes")
            symbol?.isTemplate = true
            button.image = symbol
            button.imagePosition = .imageLeading
            button.font = NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .medium)
            button.action = #selector(togglePopover(_:))
            button.target = self
        }

        let hosting = NSHostingController(
            rootView: PopoverContentView(store: store, audioController: store.audioController)
        )
        hosting.sizingOptions = []
        hosting.preferredContentSize = panelSize
        hosting.view.frame = NSRect(origin: .zero, size: panelSize)

        panel = AdzanMenuPanel(
            contentRect: NSRect(origin: .zero, size: panelSize),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.level = .statusBar
        panel.isMovable = false
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient, .ignoresCycle]
        panel.delegate = self
        panel.contentViewController = hosting

        store.onMenuBarUpdate = { [weak self] text in
            self?.updateMenuBarDisplay(text)
        }
        store.emitMenuBarTitle()

        store.onHotKeyChanged = { [weak self] preset in
            self?.registerHotKey(preset)
        }
        registerHotKey(store.hotKeyPreset)
    }

    private func updateMenuBarDisplay(_ text: String) {
        guard let button = statusItem.button else { return }
        let trimmed = text.trimmingCharacters(in: .whitespaces)
        if trimmed == lastMenuBarText { return }
        lastMenuBarText = trimmed

        if trimmed.isEmpty {
            button.attributedTitle = NSAttributedString(string: "")
            button.title = ""
            button.imagePosition = .imageOnly
        } else {
            let font = NSFont.monospacedDigitSystemFont(ofSize: 12, weight: .medium)
            button.imagePosition = .imageLeading
            button.attributedTitle = NSAttributedString(
                string: " " + trimmed,
                attributes: [.font: font]
            )
        }
        statusItem.length = NSStatusItem.variableLength
        button.sizeToFit()
    }

    private func registerHotKey(_ preset: HotKeyPreset) {
        hotKeyManager.register(preset: preset) { [weak self] in
            self?.togglePopover(nil)
        }
    }

    private func showPanel(below button: NSStatusBarButton) {
        let targetScreen = button.window?.screen ?? NSScreen.main
        let visibleFrame = targetScreen?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)

        let buttonScreenRect: NSRect
        if let buttonWindow = button.window {
            let rectInWindow = button.convert(button.bounds, to: nil)
            buttonScreenRect = buttonWindow.convertToScreen(rectInWindow)
        } else {
            buttonScreenRect = NSRect(x: visibleFrame.maxX - 180, y: visibleFrame.maxY, width: 120, height: 24)
        }

        let clampedX = min(
            max(buttonScreenRect.midX - panelSize.width / 2, visibleFrame.minX + 8),
            visibleFrame.maxX - panelSize.width - 8
        )
        let anchorTopY = min(buttonScreenRect.minY, visibleFrame.maxY) - 6
        let clampedY = max(visibleFrame.minY + 8, anchorTopY - panelSize.height)

        panel.setFrame(
            NSRect(x: clampedX, y: clampedY, width: panelSize.width, height: panelSize.height),
            display: true
        )

        NSApp.activate()
        panel.makeKeyAndOrderFront(nil)
        installDismissMonitors()
    }

    private func closePanel() {
        removeDismissMonitors()
        if panel.isVisible {
            panel.orderOut(nil)
            lastCloseUptime = ProcessInfo.processInfo.systemUptime
        }
    }

    private func installDismissMonitors() {
        removeDismissMonitors()

        globalMouseMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            Task { @MainActor in
                guard let self, !self.store.isShowingModalDialog else { return }
                self.closePanel()
            }
        }

        localKeyMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            if event.keyCode == 53 {
                Task { @MainActor in
                    self?.closePanel()
                }
                return nil
            }
            return event
        }
    }

    private func removeDismissMonitors() {
        if let monitor = globalMouseMonitor {
            NSEvent.removeMonitor(monitor)
            globalMouseMonitor = nil
        }
        if let monitor = localKeyMonitor {
            NSEvent.removeMonitor(monitor)
            localKeyMonitor = nil
        }
    }

    func windowDidResignKey(_ notification: Notification) {
        if !store.isShowingModalDialog {
            closePanel()
        }
    }

    @objc private func togglePopover(_ sender: Any?) {
        guard let button = statusItem.button else { return }
        if panel.isVisible {
            closePanel()
        } else {
            if ProcessInfo.processInfo.systemUptime - lastCloseUptime < 0.2 {
                return
            }
            showPanel(below: button)
        }
    }
}

// MARK: - Entry Point

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.accessory)
    withExtendedLifetime(delegate) {
        app.run()
    }
}
`;

export function generateBuildShellScript(): string {
  return `#!/bin/bash
set -euo pipefail

# ==============================================================================
# bedugTimes untuk macOS (Native Swift Compiler & DMG Installer)
# Developed by dgprasetya.com - 2026
# ==============================================================================

APP_NAME="bedugTimes"
BUNDLE_ID="com.dgprasetya.bedugtimes"
VERSION="1.3.0"
DESKTOP_DIR="\${HOME}/Desktop"
DMG_PATH="\${DESKTOP_DIR}/\${APP_NAME}-\${VERSION}.dmg"
WORK_DIR="\$(mktemp -d /tmp/bedugtimes-macos-build.XXXXXX)"
APP_BUNDLE="\${WORK_DIR}/\${APP_NAME}.app"
STAGE_DIR="\${WORK_DIR}/dmg-stage"
ARCH="\$(uname -m)"

cleanup() {
  rm -rf "\${WORK_DIR}"
}
trap cleanup EXIT

echo ""
echo "=================================================="
echo "  Memasang \${APP_NAME} v\${VERSION} untuk macOS (\${ARCH})"
echo "=================================================="
echo ""

# 1. Verifikasi Command Line Tools (tanpa perlu Xcode penuh)
for tool in swiftc swift sips iconutil codesign hdiutil; do
  if ! command -v "\${tool}" >/dev/null 2>&1; then
    echo "Galat: Perintah '\${tool}' tidak ditemukan."
    echo "Instal Command Line Tools terlebih dahulu dengan menjalankan:"
    echo "  xcode-select --install"
    exit 1
  fi
done

# 2. Siapkan struktur .app bundle
mkdir -p "\${APP_BUNDLE}/Contents/MacOS"
mkdir -p "\${APP_BUNDLE}/Contents/Resources"

# 3. Tulis Info.plist (LSUIElement = true agar tampil khusus di Menu Bar tanpa ikon Dock)
cat > "\${APP_BUNDLE}/Contents/Info.plist" << 'EOF_PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>id</string>
  <key>CFBundleDisplayName</key>
  <string>bedugTimes</string>
  <key>CFBundleExecutable</key>
  <string>bedugTimes</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.dgprasetya.bedugtimes</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>bedugTimes</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.3.0</string>
  <key>CFBundleVersion</key>
  <string>5</string>
  <key>LSMinimumSystemVersion</key>
  <string>14.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF_PLIST

# 4. Buat ikon aplikasi 1024x1024 lalu ubah menjadi AppIcon.icns via sips + iconutil
echo "[1/6] Membuat ikon aplikasi multi-resolusi (AppIcon.icns)..."
cat > "\${WORK_DIR}/generate_icon.swift" << 'EOF_ICON'
import AppKit
import CoreGraphics
import Foundation

guard CommandLine.arguments.count > 1 else { exit(1) }
let outPath = CommandLine.arguments[1]
let size = 1024

guard let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: size,
    pixelsHigh: size,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else { exit(1) }

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
guard let ctx = NSGraphicsContext.current?.cgContext else { exit(1) }

let rect = CGRect(x: 72, y: 72, width: 880, height: 880)
let radius: CGFloat = 196
let squircle = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)

ctx.saveGState()
ctx.addPath(squircle)
ctx.clip()

let colorSpace = CGColorSpaceCreateDeviceRGB()
let colors = [
    CGColor(red: 0.04, green: 0.16, blue: 0.14, alpha: 1.0),
    CGColor(red: 0.05, green: 0.36, blue: 0.27, alpha: 1.0),
    CGColor(red: 0.09, green: 0.56, blue: 0.42, alpha: 1.0)
] as CFArray
if let gradient = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 0.55, 1.0]) {
    ctx.drawLinearGradient(
        gradient,
        start: CGPoint(x: 512, y: 72),
        end: CGPoint(x: 512, y: 952),
        options: []
    )
}
ctx.restoreGState()

ctx.setStrokeColor(CGColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.18))
ctx.setLineWidth(6)
ctx.addPath(squircle)
ctx.strokePath()

ctx.saveGState()
ctx.beginTransparencyLayer(auxiliaryInfo: nil)
ctx.setFillColor(CGColor(red: 0.96, green: 0.99, blue: 0.97, alpha: 1.0))
ctx.fillEllipse(in: CGRect(x: 280, y: 270, width: 450, height: 450))
ctx.setBlendMode(.clear)
ctx.fillEllipse(in: CGRect(x: 400, y: 345, width: 390, height: 390))
ctx.endTransparencyLayer()
ctx.restoreGState()

let starPath = CGMutablePath()
let cx: CGFloat = 655
let cy: CGFloat = 640
let outerR: CGFloat = 68
let innerR: CGFloat = 18
for i in 0..<8 {
    let angle = CGFloat(i) * .pi / 4.0
    let r = (i % 2 == 0) ? outerR : innerR
    let px = cx + cos(angle) * r
    let py = cy + sin(angle) * r
    if i == 0 {
        starPath.move(to: CGPoint(x: px, y: py))
    } else {
        starPath.addLine(to: CGPoint(x: px, y: py))
    }
}
starPath.closeSubpath()
ctx.setFillColor(CGColor(red: 0.85, green: 0.98, blue: 0.92, alpha: 0.96))
ctx.addPath(starPath)
ctx.fillPath()

NSGraphicsContext.restoreGraphicsState()

if let pngData = rep.representation(using: .png, properties: [:]) {
    try pngData.write(to: URL(fileURLWithPath: outPath))
}
EOF_ICON

swift "\${WORK_DIR}/generate_icon.swift" "\${WORK_DIR}/icon_1024.png"

ICONSET_DIR="\${WORK_DIR}/AppIcon.iconset"
mkdir -p "\${ICONSET_DIR}"

sips -z 16 16     "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_16x16.png"      >/dev/null
sips -z 32 32     "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_16x16@2x.png"   >/dev/null
sips -z 32 32     "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_32x32.png"      >/dev/null
sips -z 64 64     "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_32x32@2x.png"   >/dev/null
sips -z 128 128   "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_128x128.png"    >/dev/null
sips -z 256 256   "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_128x128@2x.png" >/dev/null
sips -z 256 256   "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_256x256.png"    >/dev/null
sips -z 512 512   "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_256x256@2x.png" >/dev/null
sips -z 512 512   "\${WORK_DIR}/icon_1024.png" --out "\${ICONSET_DIR}/icon_512x512.png"    >/dev/null
cp "\${WORK_DIR}/icon_1024.png" "\${ICONSET_DIR}/icon_512x512@2x.png"

iconutil -c icns "\${ICONSET_DIR}" -o "\${APP_BUNDLE}/Contents/Resources/AppIcon.icns"

# 5. Siapkan audio bawaan (Adzan Mesir reguler, Adzan Subuh/Fajr, & Sholawat Tarhim) ke dalam Resources
echo "[2/6] Menyiapkan audio bawaan (Adzan Mesir, Adzan Subuh, & Sholawat Tarhim)..."
if [ -n "\${BEDUGTIMES_REGULAR_ADZAN_FILE:-}" ] && [ -f "\${BEDUGTIMES_REGULAR_ADZAN_FILE}" ]; then
  cp "\${BEDUGTIMES_REGULAR_ADZAN_FILE}" "\${APP_BUNDLE}/Contents/Resources/adzan-reguler.mp3"
else
  curl -fsSL "https://raw.githubusercontent.com/deanet/bedugTimes/main/public/assets/aistudio/adzan-mesir-3_39e41cdb.mp3" \\
    -o "\${APP_BUNDLE}/Contents/Resources/adzan-reguler.mp3" 2>/dev/null || true
fi
if [ -n "\${BEDUGTIMES_FAJR_ADZAN_FILE:-}" ] && [ -f "\${BEDUGTIMES_FAJR_ADZAN_FILE}" ]; then
  cp "\${BEDUGTIMES_FAJR_ADZAN_FILE}" "\${APP_BUNDLE}/Contents/Resources/adzan-subuh.mp3"
else
  curl -fsSL "https://raw.githubusercontent.com/deanet/bedugTimes/main/public/assets/aistudio/fajr_128_44_106a7b2c.mp3" \\
    -o "\${APP_BUNDLE}/Contents/Resources/adzan-subuh.mp3" 2>/dev/null || true
fi
if [ -n "\${BEDUGTIMES_TARHIM_FILE:-}" ] && [ -f "\${BEDUGTIMES_TARHIM_FILE}" ]; then
  cp "\${BEDUGTIMES_TARHIM_FILE}" "\${APP_BUNDLE}/Contents/Resources/sholawat-tarhim.mp3"
elif [ -n "\${BEDUGTIMES_AUDIO_DIR:-}" ] && [ -f "\${BEDUGTIMES_AUDIO_DIR}/sholawat-tarhim.mp3" ]; then
  cp "\${BEDUGTIMES_AUDIO_DIR}/sholawat-tarhim.mp3" "\${APP_BUNDLE}/Contents/Resources/sholawat-tarhim.mp3"
else
  curl -fsSL "https://archive.org/download/ShalawatTarhim/Shalawat%20Tarhim.mp3" \\
    -o "\${APP_BUNDLE}/Contents/Resources/sholawat-tarhim.mp3" 2>/dev/null || true
fi

# 6. Tulis kode sumber Swift native (AppKit + SwiftUI, macOS 14+ tanpa deprecation warning)
echo "[3/6] Menulis kode sumber Swift native..."
cat > "\${WORK_DIR}/main.swift" << 'EOF_SWIFT'
${NATIVE_SWIFT_SOURCE}
EOF_SWIFT

# 7. Kompilasi native dengan swiftc -O (mendukung Universal Binary arm64 + x86_64 jika UNIVERSAL_BINARY=1)
echo "[4/6] Mengompilasi binary native macOS (swiftc -O)..."
if [ "\${UNIVERSAL_BINARY:-0}" = "1" ] && command -v lipo >/dev/null 2>&1; then
  swiftc -O \\
    -target "arm64-apple-macos14.0" \\
    -framework AppKit \\
    -framework SwiftUI \\
    -framework UserNotifications \\
    -framework AVFoundation \\
    -framework Carbon \\
    -framework UniformTypeIdentifiers \\
    "\${WORK_DIR}/main.swift" \\
    -o "\${WORK_DIR}/\${APP_NAME}-arm64"
  swiftc -O \\
    -target "x86_64-apple-macos14.0" \\
    -framework AppKit \\
    -framework SwiftUI \\
    -framework UserNotifications \\
    -framework AVFoundation \\
    -framework Carbon \\
    -framework UniformTypeIdentifiers \\
    "\${WORK_DIR}/main.swift" \\
    -o "\${WORK_DIR}/\${APP_NAME}-x86_64"
  lipo -create -output "\${APP_BUNDLE}/Contents/MacOS/\${APP_NAME}" \\
    "\${WORK_DIR}/\${APP_NAME}-arm64" \\
    "\${WORK_DIR}/\${APP_NAME}-x86_64"
else
  swiftc -O \\
    -target "\${ARCH}-apple-macos14.0" \\
    -framework AppKit \\
    -framework SwiftUI \\
    -framework UserNotifications \\
    -framework AVFoundation \\
    -framework Carbon \\
    -framework UniformTypeIdentifiers \\
    "\${WORK_DIR}/main.swift" \\
    -o "\${APP_BUNDLE}/Contents/MacOS/\${APP_NAME}"
fi

chmod +x "\${APP_BUNDLE}/Contents/MacOS/\${APP_NAME}"

# 8. Tandatangani aplikasi secara lokal (ad-hoc codesign)
echo "[5/6] Menandatangani aplikasi secara lokal (codesign)..."
codesign --force --deep --sign - "\${APP_BUNDLE}"

# 9. Pasang langsung ke /Applications & kemas installer bedugTimes-1.2.0.dmg di Desktop
echo "[6/6] Memasang ke /Applications dan mengemas \${DMG_PATH}..."
if [ -z "\${CI:-}" ] && [ -w "/Applications" ]; then
  rm -rf "/Applications/\${APP_NAME}.app"
  cp -R "\${APP_BUNDLE}" "/Applications/\${APP_NAME}.app"
fi

mkdir -p "\${STAGE_DIR}" "\${DESKTOP_DIR}"
cp -R "\${APP_BUNDLE}" "\${STAGE_DIR}/"
ln -s /Applications "\${STAGE_DIR}/Applications"

rm -f "\${DMG_PATH}"
hdiutil create \\
  -volname "\${APP_NAME}" \\
  -srcfolder "\${STAGE_DIR}" \\
  -ov \\
  -format UDZO \\
  "\${DMG_PATH}" >/dev/null

if [ -z "\${CI:-}" ] && [ -d "/Applications/\${APP_NAME}.app" ]; then
  open "/Applications/\${APP_NAME}.app" || true
fi

echo ""
echo "=================================================="
echo "  Selesai! \${APP_NAME} sudah terpasang & berjalan."
echo "  Salinan installer DMG juga tersedia di:"
echo "  \${DMG_PATH}"
echo "  Developed by dgprasetya.com - 2026"
echo "=================================================="
echo ""
`;
}

export const APP_VERSION = '1.3.0';
export const DMG_FILENAME = 'bedugTimes.dmg';
export const DMG_LATEST_FILENAME = 'bedugTimes.dmg';
export const DMG_FILE_SIZE_LABEL = '9,8 MB';
export const DMG_LATEST_DOWNLOAD_URL = `https://github.com/deanet/bedugTimes/releases/latest/download/${DMG_LATEST_FILENAME}`;
export const DMG_DOWNLOAD_URL = DMG_LATEST_DOWNLOAD_URL;

function writeAscii(target: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    target[offset + i] = text.charCodeAt(i) & 0xff;
  }
}

function lfnChecksum(shortName11: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum = ((((sum & 1) << 7) + (sum >> 1) + shortName11[i]) & 0xff);
  }
  return sum;
}

function makeLfnEntries(longName: string, shortName11: Uint8Array): Uint8Array[] {
  const chk = lfnChecksum(shortName11);
  const units: number[] = [];
  for (let i = 0; i < longName.length; i++) {
    units.push(longName.charCodeAt(i));
  }
  if (units.length % 13 !== 0) {
    units.push(0x0000);
    while (units.length % 13 !== 0) {
      units.push(0xffff);
    }
  }

  const chunkCount = units.length / 13;
  const entries: Uint8Array[] = [];
  for (let idx = chunkCount - 1; idx >= 0; idx--) {
    const seq = (idx + 1) | (idx === chunkCount - 1 ? 0x40 : 0);
    const base = idx * 13;
    const entry = new Uint8Array(32);
    const view = new DataView(entry.buffer);
    entry[0] = seq;
    for (let j = 0; j < 5; j++) {
      view.setUint16(1 + j * 2, units[base + j], true);
    }
    entry[11] = 0x0f;
    entry[12] = 0x00;
    entry[13] = chk;
    for (let j = 0; j < 6; j++) {
      view.setUint16(14 + j * 2, units[base + 5 + j], true);
    }
    view.setUint16(26, 0, true);
    for (let j = 0; j < 2; j++) {
      view.setUint16(28 + j * 2, units[base + 11 + j], true);
    }
    entries.push(entry);
  }
  return entries;
}

function makeSfnEntry(
  shortName11: Uint8Array,
  attr: number,
  firstCluster: number,
  fileSize: number
): Uint8Array {
  const entry = new Uint8Array(32);
  const view = new DataView(entry.buffer);
  entry.set(shortName11, 0);
  entry[11] = attr;
  const dosTime = (12 << 11) | (0 << 5) | 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 22;
  view.setUint16(14, dosTime, true);
  view.setUint16(16, dosDate, true);
  view.setUint16(18, dosDate, true);
  view.setUint16(22, dosTime, true);
  view.setUint16(24, dosDate, true);
  view.setUint16(26, firstCluster, true);
  view.setUint32(28, fileSize, true);
  return entry;
}

/**
 * Generates a spec-compliant, macOS-mountable FAT16 disk image (.dmg) in memory
 * containing Install bedugTimes.command and README.txt. Running client-side guarantees
 * downloads work reliably inside sandboxed previews and Cloud Run proxies without HTTP 403 issues.
 */
export function buildFat16DmgBytes(): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const cmdBytes = encoder.encode(generateBuildShellScript());
  const readmeBytes = encoder.encode(
    [
      `bedugTimes ${APP_VERSION} untuk macOS 14+ (Apple Silicon & Intel)`,
      '========================================================',
      '',
      'Aplikasi jadwal sholat native di Menu Bar macOS dengan pilihan lokasi',
      'tingkat kecamatan di Indonesia, kalender Hijriyah, audio default Adzan',
      'khas Jakarta, serta pengingat Sholawat Tarhim sebelum masuk waktu sholat.',
      '',
      'Cara Instalasi:',
      "1. Klik dua kali file 'Install bedugTimes.command' di dalam disk ini.",
      '   Jika macOS menampilkan peringatan pengembang tak dikenal, klik kanan',
      '   lalu pilih Open (Buka).',
      '2. Tunggu proses penyiapan selesai. Aplikasi bedugTimes.app akan otomatis',
      '   terpasang di folder /Applications dan langsung muncul di Menu Bar.',
      '3. Setelah terpasang, Anda dapat men-eject disk image ini.',
      '',
      'Fitur Utama:',
      '- Jadwal sholat akurat standar Kemenag RI per kecamatan di Indonesia',
      '- Hitung mundur waktu sholat berikutnya langsung di Menu Bar',
      '- Kalender Hijriyah bulanan dan tampilan tanggal Hijriyah di Menu Bar',
      '- Audio default Adzan khas Jakarta + pilihan file MP3/M4A lokal',
      '- Pengingat Sholawat Tarhim otomatis (5, 10, atau 15 menit sebelum adzan)',
      '- Shortcut global Option + A',
      '',
      'Dikembangkan oleh dgprasetya.com - 2026',
      'Website: https://dgprasetya.com',
      '',
    ].join('\n')
  );

  const BPS = 512;
  const SPC = 1;
  const RESERVED = 1;
  const NUM_FATS = 2;
  const ROOT_ENTRIES = 512;
  const ROOT_SECTORS = (ROOT_ENTRIES * 32) / BPS;
  const TOTAL_SECTORS = 4608; // 2,359,296 bytes (~2.3 MB), strictly >= 4085 clusters (FAT16)
  const SPF = 18;
  const DATA_START_SECTOR = RESERVED + NUM_FATS * SPF + ROOT_SECTORS;

  const img = new Uint8Array(TOTAL_SECTORS * BPS);
  const bootView = new DataView(img.buffer, 0, 512);

  img[0] = 0xeb;
  img[1] = 0x3c;
  img[2] = 0x90;
  writeAscii(img, 3, 'MSDOS5.0');
  bootView.setUint16(11, BPS, true);
  img[13] = SPC;
  bootView.setUint16(14, RESERVED, true);
  img[16] = NUM_FATS;
  bootView.setUint16(17, ROOT_ENTRIES, true);
  bootView.setUint16(19, TOTAL_SECTORS, true);
  img[21] = 0xf8;
  bootView.setUint16(22, SPF, true);
  bootView.setUint16(24, 32, true);
  bootView.setUint16(26, 64, true);
  bootView.setUint32(28, 0, true);
  bootView.setUint32(32, 0, true);
  img[36] = 0x80;
  img[37] = 0x00;
  img[38] = 0x29;
  bootView.setUint32(39, 0x20261222, true);
  writeAscii(img, 43, 'BEDUGTIMES ');
  writeAscii(img, 54, 'FAT16   ');
  img[510] = 0x55;
  img[511] = 0xaa;

  const fat = new Uint16Array((SPF * BPS) / 2);
  fat[0] = 0xfff8;
  fat[1] = 0xffff;

  let nextCluster = 2;
  const writeFileData = (data: Uint8Array): number => {
    if (data.length === 0) return 0;
    const firstCluster = nextCluster;
    const clusterCount = Math.ceil(data.length / (SPC * BPS));
    for (let i = 0; i < clusterCount; i++) {
      const c = nextCluster++;
      fat[c] = i < clusterCount - 1 ? c + 1 : 0xffff;
      const start = i * BPS;
      const chunk = data.subarray(start, Math.min(start + BPS, data.length));
      const offset = (DATA_START_SECTOR + (c - 2) * SPC) * BPS;
      img.set(chunk, offset);
    }
    return firstCluster;
  };

  const toShortName = (s: string): Uint8Array => {
    const out = new Uint8Array(11);
    writeAscii(out, 0, s.padEnd(11, ' ').slice(0, 11));
    return out;
  };

  const rootChunks: Uint8Array[] = [];
  rootChunks.push(makeSfnEntry(toShortName('BEDUGTIMES '), 0x08, 0, 0));

  const cmdCluster = writeFileData(cmdBytes);
  const cmdSfn = toShortName('INSTAL~1COM');
  for (const e of makeLfnEntries('Install bedugTimes.command', cmdSfn)) {
    rootChunks.push(e);
  }
  rootChunks.push(makeSfnEntry(cmdSfn, 0x20, cmdCluster, cmdBytes.length));

  const readmeCluster = writeFileData(readmeBytes);
  const readmeSfn = toShortName('README  TXT');
  for (const e of makeLfnEntries('README.txt', readmeSfn)) {
    rootChunks.push(e);
  }
  rootChunks.push(makeSfnEntry(readmeSfn, 0x20, readmeCluster, readmeBytes.length));

  // Write FAT1 & FAT2 in little-endian
  const fatBytes = new Uint8Array(SPF * BPS);
  const fatView = new DataView(fatBytes.buffer);
  for (let i = 0; i < fat.length; i++) {
    fatView.setUint16(i * 2, fat[i], true);
  }
  img.set(fatBytes, RESERVED * BPS);
  img.set(fatBytes, (RESERVED + SPF) * BPS);

  // Write Root Directory
  let rootCursor = (RESERVED + NUM_FATS * SPF) * BPS;
  for (const chunk of rootChunks) {
    img.set(chunk, rootCursor);
    rootCursor += chunk.length;
  }

  return img;
}

export function downloadDmgFile(): void {
  const dmgBytes = buildFat16DmgBytes();
  const blob = new Blob([dmgBytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = DMG_FILENAME;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export function downloadBuildScript(): void {
  const scriptContent = generateBuildShellScript();
  const blob = new Blob([scriptContent], { type: 'application/x-sh;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'build-bedugtimes-dmg.sh';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
