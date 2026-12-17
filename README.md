# Classic Game

Koleksi **35 mini game browser** bertema arcade neon dengan **dashboard** untuk mencari, memfilter, menandai favorit, dan memantau rekor. Semua game berjalan offline, tanpa install, tanpa server, dan tanpa build step. Rekor serta pengaturan tersimpan otomatis di `localStorage`.

## Daftar game

| # | Game | Folder | Genre | Fitur kunci |
| --- | --- | --- | --- | --- |
| 01 | Ular Neon | `ular-neon/` | Snake | Skor, swipe, keyboard |
| 02 | Flappy Neon | `flappy-bird/` | Arcade tap | Pipa neon, skor |
| 03 | Kota Neon 3D | `kota-3d/` | 3D driving | Antar paket, timer |
| 04 | Space Shooter Neon | `space-shooter-neon/` | Shooter | Gelombang musuh, power-up, boss |
| 05 | Brick Breaker Neon | `brick-breaker-neon/` | Breakout | Level, power-up, paddle |
| 06 | 2048 Neon | `2048-neon/` | Puzzle angka | Papan 4×4, rekor skor |
| 07 | Minesweeper Neon | `minesweeper-neon/` | Puzzle logika | 3 kesulitan, bendera, riwayat hasil |
| 08 | Balap Neon 3D | `balap-neon-3d/` | 3D racing | Lap terbaik, total tercepat |
| 09 | Bajaj Rush | `bajaj-rush/` | 3D endless | Lalu lintas, penumpang, skor |
| 10 | Endless Runner 3D | `endless-runner-3d/` | 3D runner | Lompat, rintangan, jarak |
| 11 | Mini Golf 3D | `mini-golf-3d/` | 3D sports | 9 hole, pukulan minimal |
| 12 | Tower Defense 3D | `tower-defense-3d/` | 3D strategy | Bangun menara, gelombang |
| 13 | Space Flight Neon | `space-flight-neon/` | 3D flight | Asteroid, kristal, boost |
| 14 | Tank Duel Neon | `tank-duel-neon/` | Duel lokal | 2 pemain, 3 ronde, pantulan |
| 15 | Maze Neon | `maze-neon/` | Labirin arcade | Pelet, 3 penjaga, mode kejar |
| 16 | Rhythm Tap Neon | `rhythm-tap-neon/` | Rhythm | 3 lagu original, 3 kesulitan, kalibrasi |
| 17 | Memory Match Neon | `memory-match-neon/` | Memori | 4×4 dan 4×5, kartu 3D flip |
| 18 | Sliding Puzzle Neon | `sliding-puzzle-neon/` | Puzzle geser | 3×3 dan 4×4, pratinjau |
| 19 | Warung Tycoon | `warung-tycoon/` | Manajemen waktu | Pelanggan, stok, upgrade, 3 menit/hari |
| 20 | Candi Stack | `candi-stack/` | Timing | Perfect, kamera naik, rekor tinggi |
| 21 | Batik Pattern | `batik-pattern/` | Puzzle pola | 12 level, hint, pola prosedural |
| 22 | Congklak Neon | `congklak-neon/` | Puzzle tradisional | Congklak vs AI, 3 kesulitan, tangkap dan lumbung |
| 23 | Block Drop Neon | `block-drop-neon/` | Puzzle susun blok | Antrean NEXT, hold, combo, level kecepatan |
| 24 | Gasing Neon | `gasing-neon/` | Adu gasing | Timing lemparan, boost, fisika, 3 ronde |
| 25 | Kata Neon | `kata-neon/` | Tebak kata | Mode harian dan bebas, kamus Indonesia, statistik |
| 26 | Pinball Neon | `pinball-neon/` | Pinball | Flipper, bumper, target misi, multiplier |
| 27 | Slingshot Neon | `slingshot-neon/` | Fisika katapel | 6 level struktur, proyektil, balok runtuh |
| 28 | Bomber Neon | `bomber-neon/` | Labirin bom | Bom berantai, peti, power-up, musuh AI |
| 29 | Crossy Neon | `crossy-neon/` | Seberang jalan | Jalan raya dan sungai prosedural |
| 30 | Neon Jumper | `neon-jumper/` | Platform vertikal | Platform bergerak, rapuh, pegas, orb |
| 31 | Air Hockey Neon | `air-hockey-neon/` | Olahraga meja | 1P vs AI 3 kesulitan dan 2P lokal |
| 32 | Panjat Pinang Neon | `panjat-pinang-neon/` | Timing & mashing | Tiang licin, gerbang timing, hadiah |
| 33 | Lompat Batu Neon | `lompat-batu-neon/` | Timing lompat | Tradisi Nias, combo, 3 nyawa |
| 34 | Kelereng Neon | `kelereng-neon/` | Fisika kelereng | Bidik dan tembak, target bertambah |
| 35 | Sudoku Neon | `sudoku-neon/` | Puzzle logika | 3 kesulitan, catatan, hint, timer |

## Dashboard

`index.html` adalah dashboard untuk seluruh koleksi:

- Ringkasan 35 game, 5 kategori, jumlah rekor tersimpan, sesi yang dilacak, dan pemakaian `localStorage`.
- Pencarian judul/genre/tag, filter kategori, serta urutan koleksi, paling sering, terakhir dimainkan, A–Z, atau kategori.
- Favorit, tampilan "pernah dimainkan", dan kartu **Lanjutkan** untuk sesi terakhir.
- Modal detail berisi deskripsi, kontrol, fitur, dan kunci penyimpanan tiap game.
- Rekor lokal dibaca langsung dari `localStorage` dan ditampilkan di kartu.
- Data dashboard disimpan di `classicGame.dashboard.*`; tombol reset hanya menghapus data dashboard, bukan rekor game.

File dashboard: `index.html`, `dashboard.css`, `dashboard.js`.

## Cara mulai

1. Buka `index.html` untuk membuka dashboard.
2. Cari atau filter game, tandai favorit, lalu klik **MAIN**.
3. Gunakan `P`/`Esc` untuk pause dan `M` untuk mute (tersedia juga lewat tombol HUD).

Tidak perlu internet. Game 3D memakai salinan Three.js lokal di `shared/vendor/three.min.js`.

## Runtime bersama

Folder `shared/` menyediakan shell arcade yang dipakai semua game:

- `shared/arcade.js` — HUD, overlay, pause/mute, penyimpanan, audio sintetis, swipe, joystick, resize canvas.
- `shared/arcade.css` — tema gelap neon, layout responsif, komponen HUD/overlay.
- `shared/vendor/three.min.js` — satu salinan Three.js untuk semua game 3D.

Konvensi penyimpanan: semua kunci game memakai awalan `classicGame.`, misalnya `classicGame.minesweeper.bestEasy`, `classicGame.rhythmTap.best.neon-drift.normal`, dan `classicGame.warungTycoon.bestProfit`. Dashboard memakai `classicGame.dashboard.plays`, `.last`, `.lastGame`, dan `.favorites`.

## Struktur

```
classic-game/
├─ index.html              # dashboard 21 game
├─ dashboard.css
├─ dashboard.js
├─ README.md
├─ shared/
│  ├─ arcade.js
│  ├─ arcade.css
│  └─ vendor/three.min.js
├─ prd/                    # 32 PRD + index + common requirements
├─ ular-neon/
├─ flappy-bird/
├─ kota-3d/
├─ space-shooter-neon/
├─ brick-breaker-neon/
├─ 2048-neon/
├─ minesweeper-neon/
├─ balap-neon-3d/
├─ bajaj-rush/
├─ endless-runner-3d/
├─ mini-golf-3d/
├─ tower-defense-3d/
├─ space-flight-neon/
├─ tank-duel-neon/
├─ maze-neon/
├─ rhythm-tap-neon/
├─ memory-match-neon/
├─ sliding-puzzle-neon/
├─ warung-tycoon/
├─ candi-stack/
├─ batik-pattern/
├─ congklak-neon/
├─ block-drop-neon/
├─ gasing-neon/
├─ kata-neon/
├─ pinball-neon/
├─ slingshot-neon/
├─ bomber-neon/
├─ crossy-neon/
├─ neon-jumper/
├─ air-hockey-neon/
├─ panjat-pinang-neon/
├─ lompat-batu-neon/
├─ kelereng-neon/
└─ sudoku-neon/
```

Setiap folder game berisi `index.html`, `style.css`, `game.js`, dan `README.md` (game lama menyesuaikan).

## Kontrol umum

- **Desktop:** WASD/panah sesuai game, `Space`/`Enter` untuk aksi utama, klik mouse.
- **Sentuh:** swipe, joystick, tombol arah, atau ketuk sesuai game.
- **HUD:** tombol pause dan mute selalu tersedia; overlay mulai, pause, dan hasil memakai gaya yang sama.

## Pengembangan

Semua kode vanilla HTML/CSS/JS. Tidak ada dependensi jaringan, build step, atau aset berhak cipta. PRD lengkap ada di [`prd/README.md`](prd/README.md).
