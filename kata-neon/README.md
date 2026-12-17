# Kata Neon

Tebak kata bahasa Indonesia lima huruf dalam enam percobaan. Tersedia mode **Harian** (satu kata deterministik per tanggal) dan mode **Bebas** (kata acak tanpa batas), lengkap dengan statistik, streak, dan distribusi tebakan.

## Kontrol

- **Desktop:** ketik huruf A–Z (termasuk `M` saat bermain), `Enter` mengirim tebakan, `Backspace` menghapus; `P`/`Esc` pause; `M` di menu/pause atau tombol suara HUD untuk mute.
- **Sentuh:** keyboard QWERTY on-screen dengan tombol **ENTER** dan **HAPUS**.

## Cara main

1. Pilih mode **Harian** atau **Bebas** di menu, lalu tekan mulai.
2. Setiap tebakan berisi 5 huruf dan harus ada di kamus.
3. Warna tile: **hijau** huruf benar di posisi benar, **kuning** huruf ada di posisi lain, **abu** huruf tidak ada di kata.
4. Kamu punya enam percobaan. Huruf duplikat dihitung berdasarkan sisa kemunculan di kata rahasia.
5. Mode Harian memakai kata yang sama untuk semua pemain di tanggal yang sama dan menyimpan hasil hari itu; membuka ulang tidak menggandakan statistik.

## Kamus

- Lebih dari 500 kata Indonesia lima huruf yang lazim dipakai.
- Tebakan di luar kamus ditolak dengan pesan dan tidak mengurangi percobaan.

## Rekor

- `classicGame.kataNeon.stats` — JSON `{ played, wins, streak, maxStreak, distribution[6] }`
- `classicGame.kataNeon.bestStreak`
- `classicGame.kataNeon.daily` — JSON `{ date, word, guesses, done }`
- `classicGame.kataNeon.muted`

## Debug

`window.__kataDebug()` mengembalikan `{ state, mode, word, guesses, row, statuses, stats, dailyResult, bestStreak }`. Helper pengujian: `guess(word)`, `type(text)`, `press(key)`, `newGame(mode)`, `menu()`, `resetStats()`.
