# PRD — Brick Breaker Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `brick-breaker-neon/`  
**Genre:** Arcade breakout  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–6 menit  
**Prioritas:** P0

## 1. Ringkasan

Breakout neon dengan paddle, bola, dan lima level. Pemain memantulkan bola untuk menghancurkan semua bata, mengambil power-up, dan menjaga bola tetap di layar.

## 2. Tujuan

- Menghadirkan game klasik yang langsung dipahami.
- Menjadi game tercepat untuk diselesaikan setelah Space Shooter.
- Memberi variasi kontrol: paddle bergerak horizontal, bukan karakter.

## 3. Target pemain

Pemain kasual segala usia, termasuk yang baru pertama kali memegang game arcade.

## 4. Core loop

1. Gerakkan paddle.
2. Luncurkan bola.
3. Pantulkan bola dan hancurkan bata.
4. Ambil power-up.
5. Selesaikan level; jangan kehilangan semua nyawa.

## 5. Kontrol

- **Desktop:** gerakkan mouse horizontal; `A`/`D` atau panah kiri/kanan; `Space` meluncurkan bola; `P`/`Esc` pause; `M` mute.
- **Sentuh:** seret jari di area permainan untuk menggerakkan paddle; ketuk untuk meluncurkan bola.
- Paddle mengikuti pointer dengan halus, tanpa melompat.

## 6. Scope MVP

### Wajib

- Satu bola utama, paddle, dan dinding arena.
- Tiga nyawa.
- Lima level dengan pola bata berbeda:
  1. Baris sederhana.
  2. Piramida.
  3. Berlian.
  4. Papan catur.
  5. Benteng dengan bata 2 HP.
- Bata memiliki 1–2 HP; warna berbeda untuk setiap HP.
- Sudut pantulan bola dipengaruhi posisi tumbukan pada paddle.
- Tiga power-up:
  - **Wide:** paddle lebih lebar 10 detik.
  - **Multi:** bola menjadi tiga selama 8 detik.
  - **Slow:** bola melambat 6 detik.
- Skor, combo, nyawa, level, dan rekor.
- Efek partikel dan getaran ringan saat bata pecah.
- Overlay mulai, pause, level selesai, game over, dan restart.
- Dukungan keyboard, mouse, sentuh, dan layout responsif.

### Fase 2

- Laser dan bola api.
- Bata bergerak atau tak terhancurkan.
- Boss bata.
- Level editor sederhana berbasis teks.

## 7. Aturan dan balancing awal

- Ukuran arena acuan: 720×960; paddle 120×18.
- Kecepatan bola awal: 360 px/detik; naik 4% setiap level.
- Batas sudut pantulan: 25°–75° dari horizontal agar tidak terlalu datar.
- Skor bata: 1 HP = 50, 2 HP = 100; combo bertambah setiap bata tanpa menyentuh paddle.
- Kehilangan bola mengurangi satu nyawa dan mereset paddle/bola.
- Power-up jatuh dari bata dengan peluang 10%.
- Level selesai bila semua bata hancur.

## 8. UI / HUD

- Kiri atas: skor dan combo.
- Kanan atas: nyawa, level, rekor, pause, mute.
- Tengah: banner level dan power-up yang aktif.
- Overlay level selesai dengan skor level dan tombol **LANJUT**.
- Overlay game over dengan skor total dan **MAIN LAGI**.

## 9. Visual dan audio

- Paddle dan bola dengan glow cyan; bata memakai palet pink, gold, mint, dan ungu.
- Grid latar tipis dan garis tepi neon.
- Partikel pecahan bata berbentuk kotak.
- Trail bola tipis agar arah mudah dibaca.
- Audio sintetis: pantulan paddle, pecah bata, power-up, kehilangan nyawa.
- Hindari efek blur berlebihan agar bola tetap terlihat.

## 10. Teknis

- Canvas 2D.
- Fixed timestep 1/60; sub-step tabrakan bola untuk mencegah tunneling.
- Pantulan memakai sumbu tabrakan, bukan pembalikan arah sederhana.
- Pointer dan keyboard menghasilkan target posisi paddle yang sama.
- Skala mengikuti container; `devicePixelRatio` maksimal 2.
- Rekor: `classicGame.brickBreaker.bestScore` dan `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Paddle bisa dikontrol dengan mouse, keyboard, dan sentuh.
- [ ] Bola memantul dengan sudut yang masuk akal dari paddle dan dinding.
- [ ] Bata 1 HP dan 2 HP berfungsi.
- [ ] Lima level bisa diselesaikan dan berurutan.
- [ ] Tiga power-up berfungsi dan kembali normal setelah durasi habis.
- [ ] Nyawa, skor, level, dan combo tampil benar.
- [ ] Game over dan restart berfungsi.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Tidak ada tunneling bola pada kecepatan tinggi.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Bola menembus bata | Sub-step tabrakan berdasarkan kecepatan bola |
| Paddle terasa licin | Gerak mengikuti pointer dengan interpolasi dan batas kecepatan |
| Multi-ball membingungkan | Batasi jumlah bola dan beri warna/trail yang jelas |
| Level terlalu sulit | Uji waktu penyelesaian dan sesuaikan kecepatan bola |

## 13. Milestone

1. **M1:** arena, paddle, bola, tabrakan, satu level.
2. **M2:** lima level, skor, nyawa, game over, restart.
3. **M3:** power-up, partikel, audio, HUD, pause, mobile.
4. **M4:** balancing, aksesibilitas, pengujian.

## 14. Di luar scope

- Multiplayer.
- Level editor visual.
- Fisika rotasi bola.
- Musik eksternal.
