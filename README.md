# bedugTimes

Aplikasi Menu Bar native untuk **macOS 14 Sonoma ke atas** (Universal Binary: Apple Silicon M1/M2/M3/M4 & Intel) yang menampilkan jadwal sholat akurat hingga tingkat **Kecamatan** seluruh Indonesia sesuai standar **Kemenag RI**, lengkap dengan pengaturan audio terpisah untuk **Adzan Subuh (Fajr)**, **Adzan Mesir (Dzuhur - Isya)**, pengingat **Sholawat Tarhim**, dan **Tanggalan Hijriyah** bulanan.

## Unduh Langsung

- **macOS Universal Installer (Rilis Terbaru):** [Unduh bedugTimes.dmg](https://github.com/deanet/bedugTimes/releases/latest/download/bedugTimes.dmg)

## Fitur Utama

- **Menu Bar Native Tanpa Ikon Dock:** Berjalan ringan di Menu Bar dengan pilihan tampilan nama sholat berikutnya, hitung mundur, tanggal Hijriyah, atau ikon saja. Panel dapat dibuka cepat lewat pintasan keyboard global `Option + A`.
- **Akurasi Area Kecamatan & Standar Kemenag RI:** Pencarian ribuan Kecamatan di Indonesia berdasarkan koordinat akurat, metode perhitungan Kemenag RI (Subuh 20 derajat, Isya 18 derajat), opsi Ihtiyat +2 menit, pilihan Madzhab Syafi'i atau Hanafi, serta koreksi menit manual per waktu sholat.
- **Audio Adzan Subuh (Fajr), Adzan Mesir & Sholawat Tarhim:** Dilengkapi pengaturan audio terpisah untuk Adzan Subuh (Fajr) dan Adzan Mesir (Dzuhur hingga Isya), pengingat Sholawat Tarhim otomatis (5, 10, atau 15 menit sebelum adzan), nada bawaan macOS, mode bisu, serta dukungan file `.mp3` / `.m4a` lokal.
- **Tanggalan Hijriyah Interaktif:** Kalender Hijriyah berdampingan dengan tanggal Masehi, penanda Puasa Ayyamul Bidh, koreksi +-2 hari, dan jadwal sholat per tanggal.
- **Berjalan Offline:** Cache jadwal sholat 1 bulan tersimpan lokal di Mac dan dilengkapi perhitungan falak offline.

## Cara Pasang di macOS

1. Unduh file `bedugTimes-1.2.0.dmg` dari tautan rilis di atas.
2. Buka file DMG tersebut, lalu seret **bedugTimes.app** ke folder **Applications**.
3. Saat membuka pertama kali, jika macOS menampilkan peringatan pengembang tidak dikenal (karena aplikasi memakai ad-hoc signing), buka **System Settings > Privacy & Security** lalu klik **Open Anyway**, atau jalankan perintah berikut di Terminal:
   ```bash
   xattr -cr /Applications/bedugTimes.app
   ```
4. Buka **bedugTimes** dari Applications, lalu atur Kecamatan dan preferensi audio dari ikon bulan sabit di Menu Bar.

## Pengembangan Web & Build Ulang DMG

Proyek ini juga berisi halaman web pratinjau interaktif (Vite + React + Tailwind CSS) serta workflow GitHub Actions (`.github/workflows/build-macos-dmg.yml`) untuk mengompilasi binary native macOS Universal secara otomatis di runner `macos-15-intel` / `macos-15`.

```bash
npm install
npm run dev
```

Untuk membuat rilis DMG baru lewat GitHub Actions, masuk ke tab **Actions > Build bedugTimes macOS DMG > Run workflow**, atau push tag baru seperti `v1.2.1`.

## Dukung Pengembangan

bedugTimes dibagikan gratis tanpa iklan. Jika aplikasi ini bermanfaat, Anda dapat mendukung pengembangan lewat [PayPal.me/dgprasetya](https://paypal.me/dgprasetya) atau QRIS yang tersedia di halaman utama aplikasi.

---

Developed by [dgprasetya.com](https://dgprasetya.com) - 2026
