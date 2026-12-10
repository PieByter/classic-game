# PRD — Tower Defense 3D

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `tower-defense-3d/`  
**Genre:** Strategi / tower defense  
**Platform:** Desktop + mobile  
**Durasi sesi:** 10–20 menit  
**Prioritas:** P2

## 1. Ringkasan

Pemain mempertahankan inti kota neon dari gelombang musuh. Dengan kredit terbatas, pemain membangun dan meningkatkan menara di sepanjang jalur musuh. Setiap gelombang makin sulit; kalah bila inti kehabisan nyawa.

## 2. Tujuan

- Menambah game strategi yang lebih dalam tanpa kontrol rumit.
- Memanfaatkan visual kota 3D yang sudah ada.
- Memberi sesi yang bisa diselesaikan dalam satu kali duduk.

## 3. Target pemain

Pemain yang menyukai strategi ringan dan tantangan bertahap.

## 4. Core loop

1. Lihat jalur dan gelombang berikutnya.
2. Bangun menara dengan kredit awal.
3. Mulai gelombang.
4. Musuh berjalan menuju inti; menara menyerang.
5. Dapat kredit, tingkatkan atau jual menara.
6. Bertahan hingga 10 gelombang.

## 5. Kontrol

- **Desktop:** klik petak untuk membangun; klik menara untuk upgrade/jual; `Space` memulai gelombang; `1`/`2`/`3` memilih tipe menara; `P` pause.
- **Sentuh:** ketuk petak, pilih menara dari panel bawah; ketuk menara untuk upgrade/jual; tombol mulai gelombang.
- Kamera isometrik tetap; tidak ada pan/zoom di MVP agar kontrol sederhana.

## 6. Scope MVP

### Wajib

- Satu peta dengan satu jalur bercabang ringan atau jalur tunggal berkelok.
- Sepuluh gelombang; gelombang 10 berisi boss.
- Tiga tipe menara:
  - **Laser:** cepat, damage kecil, jangkauan sedang.
  - **Cannon:** lambat, damage area, jangkauan pendek.
  - **Slow:** memperlambat musuh, damage kecil.
- Tiga tipe musuh:
  - **Runner:** cepat, HP rendah.
  - **Tank:** lambat, HP tinggi.
  - **Swarm:** banyak, HP sangat rendah.
- Ekonomi: kredit awal, hadiah per kill, bonus akhir gelombang.
- Nyawa inti: 20.
- Build, upgrade (2 level), dan jual (70% nilai).
- Indikator jangkauan saat memilih menara.
- Tombol kecepatan 1×/2× dan pause.
- HUD lengkap, overlay menang/kalah, rekor gelombang.
- Rekor `localStorage`.

### Fase 2

- Peta kedua dan ketiga.
- Menara udara/anti-udara.
- Ability global (freeze, bombardir).
- Gelombang tanpa akhir.
- Simpan progres antar sesi.

## 7. Aturan dan balancing awal

- Kredit awal: 150.
- Biaya menara: Laser 50, Cannon 80, Slow 60.
- Upgrade level 2: +80% damage/jangkauan, biaya 70% dari harga dasar.
- Hadiah kill: Runner 8, Tank 20, Swarm 3.
- Nyawa inti berkurang 1 per musuh yang lolos; boss mengurangi 5.
- Jalur musuh berupa waypoint; musuh bergerak dengan kecepatan tetap dan efek slow.
- Target menara memilih musuh terdekat di jangkauan.
- Gelombang berikutnya hanya dimulai setelah pemain menekan tombol, agar ada waktu membangun.
- Kesulitan naik lewat komposisi musuh, bukan hanya HP.

## 8. UI / HUD

- Kiri atas: nyawa inti, kredit, gelombang.
- Kanan atas: rekor gelombang, pause, mute.
- Bawah: panel tiga menara dengan harga dan deskripsi singkat.
- Saat menara dipilih: tombol upgrade, jual, dan statistik.
- Preview gelombang berikutnya di pojok.
- Overlay awal, pause, menang, kalah.
- Tooltip singkat untuk setiap tipe menara.

## 9. Visual dan audio

- Peta kota neon dengan jalur bercahaya.
- Menara low-poly dengan warna berbeda: cyan (laser), gold (cannon), ungu (slow).
- Musuh memiliki bentuk dan ukuran berbeda; health bar di atas.
- Proyektil laser berupa garis, cannon berupa bola dengan area ledakan.
- Audio sintetis: tembakan, ledakan, build, upgrade, alarm gelombang.
- Efek partikel dibatasi agar tetap 30 fps di HP.

## 10. Teknis

- Three.js UMD lokal; kamera isometrik.
- Petak build memakai grid; raycast pointer ke bidang tanah.
- Jalur musuh adalah daftar waypoint; bukan pathfinding dinamis.
- Object pool untuk musuh, proyektil, dan partikel.
- Damage dihitung di JS; health bar memakai sprite atau DOM overlay.
- Fixed timestep untuk pergerakan musuh dan cooldown menara.
- Rekor: `classicGame.towerDefense.bestWave`, `.muted`.
- Deteksi WebGL dan fallback pesan.

## 11. Acceptance criteria

- [ ] Satu peta dan jalur musuh bisa dimainkan.
- [ ] Menara bisa dibangun di petak yang valid.
- [ ] Tiga tipe menara menyerang sesuai karakteristiknya.
- [ ] Tiga tipe musuh berjalan dan menerima damage.
- [ ] Upgrade dan jual menara berfungsi.
- [ ] Kredit, nyawa, dan gelombang dihitung benar.
- [ ] Sepuluh gelombang bisa diselesaikan; boss muncul.
- [ ] Menang dan kalah memicu overlay yang sesuai.
- [ ] Kecepatan 2× dan pause berfungsi.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Kontrol keyboard dan sentuh berfungsi.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Balancing ekonomi sulit | Semua angka di satu konfigurasi; uji beberapa jalur build |
| Terlalu banyak objek | Object pool dan batas jumlah musuh aktif |
| UI menara rumit di HP | Panel bawah besar dengan tiga pilihan saja |
| Kamera menutupi jalur | Sudut isometrik tetap dan tinggi yang sudah diuji |

## 13. Milestone

1. **M1:** peta, jalur, musuh berjalan, inti, satu menara.
2. **M2:** tiga menara, tiga musuh, ekonomi, gelombang.
3. **M3:** upgrade/jual, HUD, speed control, win/lose.
4. **M4:** balancing, audio, sentuh, polish.

## 14. Di luar scope

- Multiplayer.
- Peta tak terbatas.
- Simulasi ekonomi mendalam.
- Editor peta.
