# Rhythm Tap Neon

Game ritme empat lajur dengan tiga lagu synthwave original yang dibuat sepenuhnya lewat Web Audio API. Tidak ada file musik atau aset berhak cipta.

## Kontrol

- **Desktop:** `D` `F` `J` `K` untuk lajur 1–4, atau panah kiri/bawah/atas/kanan. `P`/`Esc` pause, `M` mute.
- **Sentuh:** empat zona besar di bagian bawah layar, mendukung dua jari sekaligus.

## Fitur

- Tiga lagu original: **Neon Drift** (84 BPM), **Midnight Grid** (100 BPM), dan **Laser Bloom** (128 BPM).
- Tiga tingkat kesulitan per lagu: Mudah, Normal, Sulit.
- Catatan turun dengan kecepatan konsisten; jendela timing Perfect ±45 ms, Great ±80 ms, Good ±120 ms, Miss di luar itu.
- Skor Perfect 300 / Great 200 / Good 100, combo multiplier naik tiap 10 combo hingga x4.
- Akurasi persentase, combo maksimum, dan grade S/A/B/C/D di akhir lagu.
- Rekor skor per lagu dan tingkat kesulitan.
- Kalibrasi offset −200 ms sampai +200 ms dengan metronome uji.
- Pause menghentikan audio dan timer; resume melanjutkan dari posisi yang sama.
- Efek hit, partikel lajur, getaran ringan pada Perfect, dan HUD neon.
- Progres lagu ditampilkan di bagian atas area lajur.

## Rekor

- `classicGame.rhythmTap.best.<lagu>.<kesulitan>` menyimpan `{ score, acc, grade }`.
- `classicGame.rhythmTap.offset` menyimpan kalibrasi offset.
- `classicGame.rhythmTap.muted` menyimpan status suara.

## Catatan teknis

- Audio dijadwalkan dengan `AudioContext` dan osilator; visual disinkronkan dengan jam audio, dengan fallback clock bila audio belum diizinkan browser.
- Semua beatmap dihasilkan secara deterministik dari pola irama tiap lagu, sehingga chart selalu sama untuk lagu + kesulitan yang sama.
