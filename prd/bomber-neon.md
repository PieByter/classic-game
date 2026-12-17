# PRD — Bomber Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `bomber-neon/`  
**Genre:** Labirin bom / arcade grid  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–6 menit  
**Prioritas:** P2

## 1. Ringkasan

Game labirin bom neon orisinal di atas grid 13 × 11. Pemain bergerak dari petak ke petak, memasang bom untuk menghancurkan peti dan musuh, mengumpulkan power-up yang tersembunyi di balik peti, lalu lanjut ke level berikutnya dengan musuh dan peti yang lebih banyak.

## 2. Tujuan

- Menghadirkan gameplay labirin bom klasik dengan identitas visual dan karakter orisinal.
- Menambah variasi game arcade berbasis grid dengan timing, rute, dan risiko ledakan sendiri.
- Nyaman dimainkan sekali sentuh di HP maupun dengan keyboard di desktop.

## 3. Target pemain

Pemain kasual yang menyukai game arcade refleks dan pengguna HP.

## 4. Core loop

1. Jelajahi labirin dan ledakkan peti untuk membuka jalan.
2. Ambil power-up di balik peti (api+, bom+, kecepatan+).
3. Jebak dan bunuh semua musuh dengan ledakan (termasuk rantai bom).
4. Hindari ledakan sendiri dan sentuhan musuh; nyawa berkurang jika terkena.
5. Semua musuh habis → bonus skor → level baru lebih sulit.
6. Nyawa habis → game over → lihat skor, level, rekor → main lagi.

## 5. Kontrol

- **Desktop:** `WASD` atau panah untuk bergerak; `Space` memasang bom; `P`/`Esc` pause; `R` ulang; `M` mute.
- **Sentuh:** D-pad on-screen (tombol minimal 48 × 48 px) di kiri bawah dan tombol **BOM** besar di kanan bawah.
- Gerakan berbasis grid dengan interpolasi halus; menahan arah membuat pemain terus berjalan; arah berlawanan dapat membalik di tengah langkah.
- Bom yang baru ditinggalkan bisa dilewati pemasangnya sampai ia keluar dari petak tersebut.

## 6. Scope MVP

### Wajib

- Grid 13 kolom × 11 baris di canvas 2D; dinding batas dan pilar tetap (tidak bisa hancur).
- Peti hancur acak, tidak ditempatkan di area spawn aman pemain maupun petak spawn musuh.
- Pemain mulai di pojok kiri atas (kolom 1, baris 1).
- Musuh 2 + level, maksimal 5, muncul jauh dari pemain.
- Bom dengan sumbu ±2,2 detik dan ledakan silang radius `fire` (mulai 2): menghancurkan peti (+10), memicu bom lain (rantai), membunuh musuh (+200), dan melukai pemain.
- Power-up tersembunyi di balik peti: api+ (radius, maks 6), bom+ (bom aktif, maks 5), kecepatan+ (maks 4 peningkatan).
- Nyawa awal 3; terkena ledakan atau musuh mengurangi nyawa dan memunculkan kembali pemain dengan kebal ±1,8 detik; nyawa habis → game over.
- Level selesai saat semua musuh mati → bonus skor + level baru dengan musuh dan peti lebih banyak.
- Pause, mute, overlay mulai/pause/selesai, restart, auto-pause saat tab tidak aktif.
- Rekor skor dan level tertinggi tersimpan.

### Fase 2

- Tipe musuh tambahan dengan perilaku berbeda.
- Rintangan berpindah dan mode tantangan waktu.
- Skin karakter dan tema laboratorium tambahan.

## 7. Aturan dan balancing awal

- Ukuran grid: 13 × 11; pilar tetap di koordinat genap-genap bagian dalam.
- Area spawn aman: (1,1), (2,1), (3,1), (1,2), (1,3).
- Jumlah musuh: `min(5, 2 + level)` → level 1 = 3 musuh, level 2 = 4, level 3+ = 5.
- Kecepatan pemain: 4,4 petak/detik; +0,5 per power-up kecepatan (maks 4 peningkatan).
- Kecepatan musuh: 2,1 petak/detik, +0,22 per level (maks 3,2); peluang mendekati pemain 20% + 5% per level (maks 55%).
- Peti: rasio 50% + 4% per level dari petak bebas non-terlindungi (maks 68%).
- Power-up: 3 + min(3, level−1) buah; level 1 dijamin memiliki api+, bom+, dan kecepatan+ masing-masing satu.
- Ledakan: durasi visual ±0,46 detik; api berhenti di dinding, peti, dan bom lain (bom lain dipicu).
- Saat pemain kehilangan nyawa, semua bom aktif padam agar kelahiran kembali adil.
- Statistik tiap level (api, bom, kecepatan) di-reset saat naik level; skor, nyawa, dan level terbawa.
- Bonus level: 300 + 100 × level.
- Skor power-up: +50.

## 8. UI / HUD

- Header HUD: `SKOR`, `NYAWA`, `LEVEL`, `REKOR` (skor terbaik).
- Tombol pause dan suara di kanan atas (dari shell).
- Overlay awal: judul, penjelasan singkat, tombol **MULAI**.
- Overlay pause: tombol **LANJUT**.
- Overlay selesai: skor, level, rekor, level terbaik, tombol **MAIN LAGI**.
- Banner level selesai di kanvas menampilkan bonus.
- Tombol sentuh hanya tampil pada perangkat kasar/layar sempit.

## 9. Visual dan audio

- Latar gelap #04070d dengan aksen pink neon #ff5bd8; papan membulat dengan glow.
- Dinding blok biru-nila bergaris neon pink; peti ungu bergaris emas dengan pola silang.
- Pemain: drone kotak cyan dengan visor, antena pink, dan cincin perisai saat kebal.
- Musuh: drone heksagonal gelap dengan warna neon berbeda dan mata siaga.
- Bom: bola gelap dengan sumbu berkilau, denyut makin cepat, dan cincin sisa waktu.
- Ledakan: lapisan pink–oranye–kuning terang dengan partikel dan getaran ringan (dimatikan bila `prefers-reduced-motion`).
- Power-up: lencana bulat dengan ikon api, bom, dan panah kecepatan.
- Audio sintetis: pasang bom, ledakan, peti hancur, musuh kalah, power-up, level selesai, dan game over.

## 10. Teknis

- Canvas 2D dengan loop `requestAnimationFrame` dan langkah waktu dibatasi 50 ms.
- Posisi pemain dan musuh diinterpolasi antar pusat petak; tabrakan memakai koordinat petak dan jarak lingkaran.
- Ledakan diproses sebagai antrean bom berantai; kerusakan diterapkan sekali per frame.
- Pause menghentikan `update()` sepenuhnya; `last` diatur ulang saat resume.
- Rekor: `classicGame.bomberNeon.bestScore`, `classicGame.bomberNeon.bestLevel`, mute `classicGame.bomberNeon.muted`.
- Debug: `window.__bomberDebug()` mengembalikan snapshot state; tersedia helper `explodeAt`, `killEnemies`, `hitPlayer`, `gameOver`, `placeBomb`, `setScore`, `setInvuln`, `forceLevel`, dan `start`.

## 11. Acceptance criteria

- [ ] Papan 13 × 11 tampil dengan dinding, pilar, peti acak, pemain di kiri atas, dan musuh jauh.
- [ ] Pemain bergerak halus dengan keyboard dan D-pad serta tidak menembus dinding, peti, atau bom (kecuali bom yang baru ditinggalkan).
- [ ] Bom meledak setelah ±2,2 detik, membentuk silang sesuai radius, menghancurkan peti, dan memicu rantai.
- [ ] Ledakan membunuh musuh (+200) dan pemain (nyawa berkurang, respawn dengan kebal ±1,8 detik, game over saat nyawa habis).
- [ ] Power-up muncul dari peti dan dapat dikumpulkan dengan berjalan di atasnya.
- [ ] Semua musuh mati memicu bonus dan level baru dengan musuh serta peti lebih banyak.
- [ ] Pause/resume dan auto-pause menghentikan semua timer; restart berfungsi.
- [ ] Rekor tersimpan di `classicGame.bomberNeon.bestScore` dan `classicGame.bomberNeon.bestLevel`.
- [ ] Layout rapi di 1280 × 900 dan 390 × 844 tanpa overflow; tombol sentuh minimal 46 px.
- [ ] Tidak ada aset atau nama berhak cipta pihak lain.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Pemain langsung terkurung peti | Area spawn aman bebas peti sejak awal |
| Musuh terkurung total | Petak spawn dan minimal dua tetangganya dijamin kosong |
| Ledakan membunuh pemain berulang saat respawn | Bom aktif padam saat kehilangan nyawa dan pemain kebal ±1,8 detik |
| Bom mematikan jalur sendiri | Bom baru bisa dilewati pemasang sampai keluar petak |
| Layar HP sempit | Papan diskalakan dari lebar, kontrol sentuh ditempatkan di area bawah yang disisihkan |

## 13. Milestone

1. **M1:** grid, dinding, peti, gerak pemain, spasi bom.
2. **M2:** ledakan silang, rantai, kerusakan peti, musuh, nyawa, respawn.
3. **M3:** power-up, level, bonus, HUD, overlay, rekor.
4. **M4:** kontrol sentuh, polish visual/audio, balancing, pengujian.

## 14. Di luar scope

- Multiplayer online atau lokal.
- Editor level.
- Aset atau musik berlisensi.
