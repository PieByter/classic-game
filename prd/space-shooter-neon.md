# PRD — Space Shooter Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `space-shooter-neon/`  
**Genre:** Arcade shooter vertikal  
**Platform:** Desktop + mobile  
**Durasi sesi:** 3–8 menit  
**Prioritas:** P0

## 1. Ringkasan

Shooter vertikal neon: pemain mengendalikan pesawat kecil, menembak otomatis, menghindari peluru dan musuh, lalu bertahan selama mungkin. Setiap beberapa gelombang muncul boss dengan pola serangan yang mudah dibaca.

## 2. Tujuan

- Menambah game arcade cepat dengan replay tinggi.
- Memberi variasi dari snake dan flappy yang sudah ada.
- Menjadi game pertama yang selesai dari roadmap baru.

## 3. Target pemain

Pemain kasual yang ingin sesi singkat, termasuk pengguna HP dengan satu tangan.

## 4. Core loop

1. Bergerak menghindari peluru.
2. Tembakan otomatis mengenai musuh.
3. Ambil power-up dan kumpulkan combo.
4. Hadapi boss setiap 5 gelombang.
5. Kalah → lihat skor → coba lagi.

## 5. Kontrol

- **Desktop:** `WASD` atau panah untuk bergerak; tembakan otomatis; `P`/`Esc` pause; `M` mute.
- **Sentuh:** seret jari untuk bergerak; tembakan otomatis; tombol pause di HUD.
- Pemain tidak perlu menekan tombol tembak terus-menerus.

## 6. Scope MVP

### Wajib

- Pesawat pemain dengan 3 nyawa dan hitbox kecil.
- Tembakan otomatis ke atas.
- Tiga tipe musuh:
  - **Drone:** bergerak lurus ke bawah.
  - **Weaver:** zigzag pelan.
  - **Brute:** lambat, 3 HP, menembak jarang.
- Gelombang tanpa akhir dengan tingkat kesulitan naik bertahap.
- Boss pada gelombang 5, 10, 15, dan seterusnya; pola sederhana dan berulang.
- Tiga power-up: **Spread** (tembakan menyebar), **Rapid** (tempo tembak naik), **Shield** (menahan satu serangan).
- Combo multiplier hingga x5; reset saat terkena.
- Ledakan partikel, screen shake ringan, dan angka skor melayang.
- HUD, overlay mulai/pause/game over, mute, dan rekor `localStorage`.
- Dukungan keyboard, sentuh, dan ukuran layar responsif.

### Fase 2

- Bomb/special dengan cooldown.
- Upgrade pesawat dan pilihan senjata.
- Boss berbeda tiap 10 gelombang.
- Mode harian dengan seed tetap.

## 7. Aturan dan balancing awal

- Kecepatan pemain: 340 px/detik pada kanvas acuan 720×960.
- Tembakan dasar: 1 peluru setiap 0,16 detik, damage 1.
- Nyawa awal: 3; invulnerability 1,5 detik setelah terkena.
- Peluang drop power-up: 8% per musuh biasa, 35% dari Brute.
- Combo naik per kill dan turun setelah 2,5 detik tanpa kill.
- Skor dasar: Drone 50, Weaver 80, Brute 200, boss 2.000.
- Kesulitan gelombang naik lewat jumlah musuh, kecepatan, dan interval spawn; hindari bullet hell yang tidak terbaca.

## 8. UI / HUD

- Kiri atas: skor dan combo.
- Kanan atas: rekor, nyawa, tombol pause dan suara.
- Tengah atas: indikator gelombang.
- Bawah boss: health bar.
- Overlay akhir: skor, gelombang tercapai, rekor, tombol **MAIN LAGI**.

## 9. Visual dan audio

- Latar bintang neon dengan dua lapis parallax.
- Musuh dan peluru memakai warna kontras: cyan untuk pemain, pink/merah untuk musuh.
- Glow memakai bayangan kanvas atau additive blending, bukan blur mahal per frame.
- Ledakan memakai partikel kotak/segitiga.
- Audio sintetis: laser pendek, ledakan noise, pickup, alarm boss.
- Hindari efek yang terlalu berkedip; hormati `prefers-reduced-motion`.

## 10. Teknis

- Canvas 2D, tanpa library tambahan.
- Object pool untuk peluru, musuh, dan partikel.
- Fixed timestep 1/60 dengan akumulator; render terpisah.
- Tabrakan memakai lingkaran atau AABB sederhana.
- Skala canvas mengikuti container dan `devicePixelRatio` maksimal 2.
- Pause otomatis saat tab tidak terlihat.
- Rekor: `classicGame.spaceShooter.bestScore` dan `.muted`.

## 11. Acceptance criteria

- [ ] Pemain bisa bergerak dengan keyboard dan sentuh.
- [ ] Tembakan otomatis mengenai musuh dan mengurangi HP.
- [ ] Tiga tipe musuh muncul dan berperilaku berbeda.
- [ ] Boss muncul di gelombang 5 dan bisa dikalahkan.
- [ ] Power-up bisa diambil dan efeknya terasa.
- [ ] Skor, combo, nyawa, dan gelombang tampil benar.
- [ ] Game over, pause, resume, dan restart berfungsi.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Tidak ada error console dan tetap 30 fps di HP.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Layar HP penuh oleh jari | Pemain menggerakkan pesawat di area bawah, bukan menutupi seluruh layar |
| Peluru sulit dibedakan | Warna peluru pemain dan musuh kontras; ukuran peluru musuh lebih besar |
| Sulit balancing | Data balancing disimpan sebagai konstanta di satu tempat |
| Performa partikel | Batasi jumlah partikel dan gunakan pool |

## 13. Milestone

1. **M1:** canvas, input, pesawat, tembakan, satu musuh.
2. **M2:** tiga musuh, gelombang, power-up, skor/combo.
3. **M3:** boss, HUD lengkap, audio, pause, mobile, rekor.
4. **M4:** polish visual, balancing, pengujian.

## 14. Di luar scope

- Multiplayer online.
- Story campaign.
- Upgrade permanen antar sesi.
- Musik berhak cipta.
