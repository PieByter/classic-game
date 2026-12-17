# Air Hockey Neon

Air hockey top-down di meja neon vertikal. Main melawan AI pada tiga tingkat kesulitan atau tantang teman dalam mode dua pemain lokal. Pemain pertama yang mencetak 7 gol menang.

## Kontrol

- **Desktop 1P:** `WASD` atau panah untuk menggerakkan mallet; bisa juga menyeret mallet dengan mouse.
- **Desktop 2P:** Pemain 1 `WASD`, Pemain 2 panah.
- **Sentuh:** seret di separuh meja sendiri; mode 2P mendukung dua sentuhan bersamaan.
- `P`/`Esc` pause; `M` mute.

## Fitur

- Meja vertikal dengan gawang atas/bawah, marka tengah, dan garis gawang.
- Mallet terbatas di separuh lapangannya; puck dengan friksi ringan, pantulan dinding, dan tumbukan yang memanfaatkan kecepatan mallet.
- Deteksi gol di kedua gawang, partikel dan kilat gol, hitung mundur 3-2-1, lalu serve ulang ke arah pihak yang kebobolan.
- Mode **1 PEMAIN** dengan AI **Santai**, **Sedang**, dan **Sulit** (kecepatan, error, dan waktu reaksi berbeda).
- Mode **2 PEMAIN** lokal pada satu perangkat.
- Pertandingan berakhir saat salah satu pihak mencapai 7 gol; overlay hasil menampilkan pemenang, skor akhir, total kemenangan, **MAIN LAGI**, dan **PILIH MODE**.
- Pause/resume dan auto-pause.

## Rekor

- `classicGame.airHockeyNeon.winsEasy`
- `classicGame.airHockeyNeon.winsMedium`
- `classicGame.airHockeyNeon.winsHard`
- `classicGame.airHockeyNeon.wins2p1`
- `classicGame.airHockeyNeon.wins2p2`
- `classicGame.airHockeyNeon.muted`

## Debug

`window.__airHockeyDebug()` mengembalikan `{ state, phase, mode, difficulty, score, puck, player, ai, winner, target, wins }`. Helper pengujian: `goal(side)` dengan `side` = `"p1"`/`"p2"`/`0`/`1`, `skip()`, `setPuck(x, y, vx, vy)`, `restart()`, `newGame(mode, difficulty)`.
