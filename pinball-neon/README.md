# Pinball Neon

Pinball fisika 2D orisinal di meja neon vertikal. Kendalikan dua flipper, luncurkan bola dengan plunger, pukul bumper dan target, aktifkan misi, dan kumpulkan skor setinggi mungkin dengan tiga bola.

## Kontrol

- **Desktop:** `A`/panah kiri/`L` untuk flipper kiri; `D`/panah kanan/`R` untuk flipper kanan; tahan `Space` untuk menarik peluncur, lepas untuk meluncurkan bola. `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **KIRI**, **KANAN**, dan **LUNCUR** di bawah meja; tahan LUNCUR lalu lepas untuk meluncurkan bola.

## Fitur

- Fisika bola fixed timestep dengan substep, gravitasi, dinding segmen, dan flipper berputar.
- Tiga bumper pop, dua slingshot, dan tiga target drop.
- Menjatuhkan semua target mengaktifkan **MISI** selama 8 detik: bumper memberi jackpot dan multiplier naik.
- Tiga bola per permainan; bola ekstra diberikan saat melewati ambang skor 15.000.
- Drain di bawah meja mengurangi satu bola; bola terakhir habis berarti permainan selesai.
- Pause menghentikan fisika; auto-pause saat tab tidak aktif.
- Rekor skor tersimpan lokal.

## Rekor

- `classicGame.pinballNeon.bestScore`
- `classicGame.pinballNeon.muted`

## Debug

`window.__pinballDebug()` mengembalikan snapshot state, skor, bola, multiplier, posisi bola, dan status misi. Helper pengujian: `drain()`, `hitTargets()`, `startMission()`, `endMission()`.
