# PRD — Classic Game

Kumpulan dokumen produk untuk game-game baru di folder `classic-game`. PRD ini menjadi acuan desain, scope, kontrol, dan kriteria selesai sebelum implementasi.

**Status:** Draft  
**Versi:** 1.0  
**Tanggal:** 10 Desember 2026

## Isi folder

- `README.md` — indeks dan urutan pengerjaan.
- `00-common-requirements.md` — standar bersama untuk semua game.
- Satu file PRD per game, sesuai nama game.

## Prinsip koleksi

- Langsung main tanpa install, server, atau internet.
- Sesi pendek: 1–10 menit per permainan.
- Konsisten dengan gaya neon gelap yang sudah dipakai di `ular-neon`, `flappy-bird`, dan `kota-3d`.
- Desktop dan HP sama-sama nyaman.
- Skor terbaik disimpan lokal di browser.
- Semua aset dibuat sendiri secara prosedural; tidak ada dependensi jaringan.

## Daftar PRD

### 3D

- [Balap Neon 3D](balap-neon-3d.md) — P1 — balapan sirkuit low-poly, 3 lap, time trial.
- [Endless Runner 3D](endless-runner-3d.md) — P2 — lari/hoverboard tanpa akhir di kota neon.
- [Mini Golf 3D](mini-golf-3d.md) — P2 — 9 hole golf santai dengan fisika sederhana.
- [Tower Defense 3D](tower-defense-3d.md) — P2 — pertahankan inti kota dari gelombang musuh.
- [Space Flight Neon](space-flight-neon.md) — P2 — terbang di medan asteroid dan tembak musuh.

### Arcade 2D

- [Space Shooter Neon](space-shooter-neon.md) — P0 — shooter vertikal, gelombang musuh, boss.
- [Brick Breaker Neon](brick-breaker-neon.md) — P0 — pecahkan bata dengan bola dan power-up.
- [Tank Duel Neon](tank-duel-neon.md) — P2 — duel tank lokal untuk dua pemain.
- [Maze Neon](maze-neon.md) — P2 — labirin, pelet, dan hantu original.
- [Rhythm Tap Neon](rhythm-tap-neon.md) — P2 — ketuk nada mengikuti irama.

### Puzzle & santai

- [2048 Neon](2048-neon.md) — P1 — geser dan gabungkan angka.
- [Minesweeper Neon](minesweeper-neon.md) — P1 — logika Membersihkan ranjau.
- [Memory Match Neon](memory-match-neon.md) — P2 — cari pasangan kartu.
- [Sliding Puzzle Neon](sliding-puzzle-neon.md) — P2 — susun kembali gambar atau angka.

### Tema Indonesia

- [Bajaj Rush](bajaj-rush.md) — P1 — hindari macet dan antar penumpang.
- [Warung Tycoon](warung-tycoon.md) — P2 — kelola warung dan layani pelanggan.
- [Candi Stack](candi-stack.md) — P2 — susun balok candi setinggi mungkin.
- [Batik Pattern](batik-pattern.md) — P2 — lengkapi pola batik original.

## Urutan pengerjaan yang disarankan

1. **Space Shooter Neon** dan **Brick Breaker Neon** — cepat dibuat, langsung menambah variasi arcade.
2. **2048 Neon** dan **Minesweeper Neon** — ringan, cocok untuk sesi singkat.
3. **Balap Neon 3D** — game unggulan; memanfaatkan aset kota dan mobil yang sudah ada.
4. **Bajaj Rush** — identitas lokal yang kuat dan berbeda dari game lain.
5. Game P2 menyusul berdasarkan feedback dan waktu yang tersedia.

## Status implementasi

Seluruh **18 game PRD** sudah diimplementasikan dan ditautkan dari launcher `index.html`, bersama tiga game awal (`ular-neon/`, `flappy-bird/`, `kota-3d/`). Total launcher berisi **21 game**.

Kelompok implementasi:

- **3D:** `balap-neon-3d/`, `endless-runner-3d/`, `mini-golf-3d/`, `tower-defense-3d/`, `space-flight-neon/`.
- **Arcade 2D:** `space-shooter-neon/`, `brick-breaker-neon/`, `tank-duel-neon/`, `maze-neon/`, `rhythm-tap-neon/`.
- **Puzzle & santai:** `2048-neon/`, `minesweeper-neon/`, `memory-match-neon/`, `sliding-puzzle-neon/`.
- **Tema Indonesia:** `bajaj-rush/`, `warung-tycoon/`, `candi-stack/`, `batik-pattern/`.

Setiap folder game memiliki `index.html`, `style.css`, `game.js`, dan `README.md`. Semua memakai runtime bersama di `shared/` dan penyimpanan `localStorage` dengan awalan `classicGame.`.
