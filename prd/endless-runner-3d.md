# PRD — Endless Runner 3D

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `endless-runner-3d/`  
**Genre:** Endless runner 3D  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–5 menit  
**Prioritas:** P2

## 1. Ringkasan

Kurir neon melaju tanpa akhir di jalan kota 3D. Pemain berpindah lajur, melompat, dan meluncur untuk menghindari rintangan sambil mengumpulkan koin. Kecepatan terus naik hingga pemain gagal.

## 2. Tujuan

- Memanfaatkan aset kota dan Three.js yang sudah ada.
- Menghadirkan game satu tangan yang cocok untuk HP.
- Menjadi alternatif Balap Neon 3D yang lebih sederhana.

## 3. Target pemain

Pemain kasual yang menyukai tantangan refleks dan sesi singkat.

## 4. Core loop

1. Karakter berlari otomatis.
2. Pindah lajur, lompat, atau meluncur.
3. Hindari rintangan dan ambil koin.
4. Kecepatan naik; jarak dan skor bertambah.
5. Menabrak → game over → coba lagi.

## 5. Kontrol

- **Desktop:** `A`/`←` dan `D`/`→` pindah lajur; `W`/`↑`/`Space` lompat; `S`/`↓` meluncur; `P`/`Esc` pause.
- **Sentuh:** usap kiri/kanan untuk pindah lajur, usap ke atas untuk lompat, usap ke bawah untuk meluncur.
- Tidak ada tombol maju; kecepatan otomatis.

## 6. Scope MVP

### Wajib

- Tiga lajur dengan karakter low-poly (kurir/hoverboard).
- Rintangan:
  - Pembatas rendah → lompat.
  - Palang tinggi → meluncur.
  - Kendaraan/gerbong → pindah lajur.
- Koin berbaris dan power-up magnet singkat.
- Jarak, skor, dan rekor.
- Kecepatan meningkat bertahap; pola rintangan selalu menyisakan jalur aman.
- Animasi lari, lompat, dan meluncur sederhana.
- Kamera chase dengan FOV dinamis.
- Pause, mute, overlay mulai/game over, dan restart.
- Efek partikel dan screen shake ringan saat menabrak.
- Dukungan keyboard, swipe, dan layout responsif.

### Fase 2

- Shield sekali pakai.
- Misi harian.
- Karakter dan hoverboard yang bisa dipilih.
- Rel kereta dan rintangan bergerak.
- Lingkungan berganti: jalan kota, pasar, terowongan.

## 7. Aturan dan balancing awal

- Tiga lajur pada posisi x = -3, 0, +3.
- Kecepatan awal 14 unit/detik; naik hingga 30 unit/detik.
- Lompat: durasi 0,7 detik, tinggi maksimum 2 unit.
- Meluncur: durasi 0,6 detik, hitbox lebih rendah.
- Perpindahan lajur memakai interpolasi 0,12 detik.
- Koin memberi 10 poin; jarak 1 poin per meter.
- Tabrakan langsung game over pada MVP.
- Jarak antar-rintangan minimal 18 unit pada kecepatan awal dan diskalakan dengan kecepatan.
- Koin tidak boleh berada di dalam rintangan.

## 8. UI / HUD

- Kiri atas: jarak dan skor.
- Kanan atas: koin, rekor, pause, mute.
- Tengah: indikator kecepatan atau multiplier.
- Overlay awal: kontrol singkat.
- Overlay akhir: jarak, koin, skor, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Jalan kota malam dengan gedung neon di kedua sisi.
- Karakter dan rintangan memakai warna kontras.
- Koin berputar dan memancarkan glow.
- Kamera di belakang dan sedikit atas; horizon terlihat.
- Audio sintetis: langkah/hover, lompat, koin, tabrakan.
- Efek getar dan partikel tidak boleh mengganggu keterbacaan.

## 10. Teknis

- Three.js UMD lokal; boleh memakai pola dari `kota-3d`.
- Track terdiri dari chunk yang di-spawn di depan dan didaur ulang di belakang.
- Gunakan object pool untuk koin, rintangan, dan partikel.
- Posisi pemain di tiga lajur; fisika hanya untuk lompat/meluncur.
- Tabrakan memakai AABB sederhana yang diproyeksikan ke lajur.
- Kamera diinterpolasi terpisah dari fisika.
- Rekor: `classicGame.endlessRunner.bestScore`, `.bestDistance`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Tiga lajur, lompat, dan meluncur berfungsi dengan keyboard dan swipe.
- [ ] Rintangan selalu menyisakan jalur yang bisa dilewati.
- [ ] Koin bisa diambil dan menambah skor.
- [ ] Kecepatan naik dan jarak bertambah.
- [ ] Tabrakan memicu game over dan restart.
- [ ] Chunk tidak bocor atau berkedip saat didaur ulang.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Pause, mute, dan layout responsif berfungsi.
- [ ] Tetap 30 fps di HP.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Pola rintangan tidak adil | Generator memilih pola dari daftar yang sudah divalidasi |
| Swipe bentrok dengan scroll | `touch-action: none` pada stage |
| Chunk berkedip | Recycler memindahkan chunk jauh sebelum terlihat |
| Bosan karena berulang | Variasi pola, koin, dan lingkungan di fase 2 |

## 13. Milestone

1. **M1:** scene, karakter, tiga lajur, kamera, kontrol.
2. **M2:** rintangan, lompat/meluncur, tabrakan, spawn chunk.
3. **M3:** koin, skor, HUD, audio, pause, mobile, rekor.
4. **M4:** balancing dan polish.

## 14. Di luar scope

- Combat.
- Multiplayer.
- Cerita.
- Karakter berlisensi.
