# Lompat Batu Neon

Lompat batu Nias bergaya timing orisinal. Pelari berlari otomatis menuju batu bertingkat; tekan tombol saat pelari berada di zona take off. Makin tengah timing, makin tinggi skor dan combo.

## Kontrol

- **Desktop:** `Space`, klik mouse, atau `Enter` untuk melompat saat pelari masuk zona take off; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **LOMPAT** besar di bawah layar atau ketuk arena.

## Fitur

- Timing tiga tingkat: **PERFECT** (300 + bonus combo), **BAGUS** (150 + bonus combo), dan **CUKUP** (50). Gagal mengurangi satu nyawa.
- Tiga nyawa; kehilangan semua nyawa mengakhiri permainan.
- Setiap level menaikkan batu, mempercepat lari, dan mempersempit zona take off.
- Indikator timing di atas batu dan pita zona di tanah membantu menilai kecepatan lari.
- Visual prosedural: langit senja neon, bukit berlapis, pohon kelapa, batu bertingkat dengan ornamen spiral, partikel, dan jejak lari.
- Jeda singkat setelah mendarat sebelum level berikutnya; pause menghentikan lari dan animasi.
- Rekor skor dan level tersimpan lokal.

## Rekor

- `classicGame.lompatBatuNeon.bestScore`
- `classicGame.lompatBatuNeon.bestLevel`
- `classicGame.lompatBatuNeon.muted`

## Debug

`window.__lompatDebug()` mengembalikan snapshot state, fase, skor, nyawa, level, posisi pelari, zona take off, dan combo. Helper pengujian: `pressAt(kind)` dengan `kind` = `perfect` | `good` | `ok` | `early` | `late`, `setPx(value)`, `finish()`, `skipPhase()`, `restart()`.
