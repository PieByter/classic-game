# Congklak Neon

Congklak tradisional melawan AI dengan tiga tingkat kesulitan. Taburkan biji searah jarum jam, kumpulkan sebanyak mungkin biji ke lumbungmu, dan kalahkan lawan.

## Kontrol

- **Desktop:** klik lubangmu, atau tekan angka `1`–`6` (kiri ke kanan); `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk lubang pada baris bawah (milikmu).

## Aturan

- Papan punya 6 lubang per pemain + 2 lumbung; setiap lubang mulai dengan 6 biji (36 biji total).
- Pilih lubang sendiri yang tidak kosong; biji ditaburkan satu per satu searah jarum jam, melewati lumbung lawan.
- Biji terakhir di lumbung sendiri → giliran ekstra.
- Biji terakhir di lubang sendiri yang masih berisi → ambil isinya dan lanjut menabur.
- Biji terakhir di lubang sendiri yang tadinya kosong → tangkap biji itu + semua biji di lubang lawan yang berseberangan.
- Pemain tanpa biji di lubangnya kehilangan giliran.
- Permainan selesai saat kedua sisi tidak punya biji; sisa biji disapu ke lumbung masing-masing. Pemenang adalah lumbung terbanyak.

## Fitur

- Tiga tingkat kesulitan: **Pemula** (acak + sedikit heuristik), **Sedang** (heuristik tangkapan/giliran ekstra), **Mahir** (minimax alpha-beta dengan batas waktu).
- Animasi biji berjatuhan satu per satu dan efek tangkapan.
- Pause menghentikan animasi dan AI; resume melanjutkan dari titik yang sama.
- Layout responsif tanpa scroll, target sentuh lubang ≥ 44 px di HP.

## Rekor

- `classicGame.congklakNeon.winsEasy`
- `classicGame.congklakNeon.winsMedium`
- `classicGame.congklakNeon.winsHard`
- `classicGame.congklakNeon.muted`

## Debug

`window.__congklakDebug()` mengembalikan `{ state, holes, barns, turn, difficulty, busy, validMoves }`. Properti yang sama juga tersedia langsung (mis. `__congklakDebug.state`), plus `__congklakDebug.setSpeed(faktor)` untuk mempercepat animasi saat pengujian.
