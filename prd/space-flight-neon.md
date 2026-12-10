# PRD — Space Flight Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `space-flight-neon/`  
**Genre:** Arcade flight / shooter 3D  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–5 menit  
**Prioritas:** P2

## 1. Ringkasan

Pemain menerbangkan pesawat neon melalui medan asteroid, menembak musuh, dan mengumpulkan kristal energi. Berbeda dari Space Shooter 2D, game ini menempatkan kamera di belakang pesawat dan memberi sensasi terbang 3D.

## 2. Tujuan

- Menambah variasi 3D yang lebih bebas daripada balap dan runner.
- Memakai Three.js untuk scene luar angkasa yang ringan.
- Memberi pengalaman arcade yang mudah dipelajari tanpa simulator.

## 3. Target pemain

Pemain kasual yang menyukai luar angkasa dan tembak-menembak.

## 4. Core loop

1. Terbang maju otomatis.
2. Geser pesawat untuk menghindari asteroid.
3. Tembak asteroid dan drone musuh.
4. Kumpulkan kristal untuk skor dan shield.
5. Bertahan selama mungkin; kecepatan naik bertahap.

## 5. Kontrol

- **Desktop:** mouse mengarahkan pesawat; `W`/`S` mengatur kecepatan; klik kiri atau `Space` menembak; `Shift` boost; `P` pause.
- **Sentuh:** seret jari untuk mengarahkan; tombol tembak dan boost di kanan bawah.
- Pesawat otomatis kembali ke posisi netral saat input dilepas (auto-level).
- Tidak ada kontrol roll manual di MVP.

## 6. Scope MVP

### Wajib

- Pesawat pemain dengan shield 3 titik.
- Terbang maju otomatis di area terbatas.
- Asteroid dengan berbagai ukuran; hancur menjadi pecahan.
- Drone musuh yang menembak peluru lambat.
- Kristal energi yang menambah skor dan sedikit shield.
- Tembakan laser pemain dengan cooldown.
- Skor, jarak, dan rekor.
- Peningkatan kecepatan dan kepadatan asteroid.
- Efek boost, getaran kamera, dan partikel.
- Pause, mute, overlay mulai/game over, restart.
- Dukungan mouse, keyboard, sentuh, dan layout responsif.

### Fase 2

- Missile dan lock-on.
- Boss kapal induk.
- Lorong asteroid dengan gate.
- Pilihan pesawat.
- Misi harian.

## 7. Aturan dan balancing awal

- Area terbang: lebar 60, tinggi 30, panjang tak terbatas secara visual.
- Kecepatan maju dasar: 18 unit/detik; boost 32 unit/detik selama 1,5 detik.
- Shield: 3; asteroid kecil 1 damage, besar 2 damage.
- Laser: cooldown 0,18 detik, damage 1.
- Asteroid besar: 3 HP; sedang 2 HP; kecil 1 HP.
- Kristal: 25 poin, peluang 20% dari asteroid hancur.
- Tabrakan asteroid langsung mengurangi shield dan memicu invulnerability 1 detik.
- Skor: asteroid kecil 20, sedang 50, besar 100, drone 150.
- Kesulitan naik lewat jumlah dan kecepatan asteroid, bukan kurva yang mustahil.

## 8. UI / HUD

- Kiri atas: skor dan jarak.
- Kanan atas: shield, rekor, pause, mute.
- Tengah bawah: crosshair kecil dan cooldown tembakan.
- Indikator boost di kanan bawah.
- Overlay akhir: skor, jarak, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Latar luar angkasa dengan bintang berlapis dan planet neon di kejauhan.
- Asteroid abu-ungu dengan tepi menyala.
- Laser cyan; peluru musuh pink.
- Partikel pecahan dan trail pesawat.
- Kamera di belakang pesawat, sedikit di atas.
- Audio sintetis: mesin, laser, ledakan, kristal, peringatan shield.
- Sediakan opsi mengurangi getaran kamera.

## 10. Teknis

- Three.js UMD lokal.
- Pesawat bergerak di ruang 3D terbatas; tidak ada fisika orbital.
- Tabrakan memakai sphere bounding.
- Asteroid dan proyektil memakai object pool.
- Pergerakan latar bintang memakai beberapa lapis objek yang didaur ulang.
- Kamera mengikuti posisi dan arah pesawat dengan interpolasi.
- Rekor: `classicGame.spaceFlight.bestScore`, `.bestDistance`, `.muted`.
- Deteksi WebGL dan fallback pesan.

## 11. Acceptance criteria

- [ ] Pesawat bisa diarahkan dengan mouse dan sentuh.
- [ ] Pesawat bergerak maju otomatis dan boost berfungsi.
- [ ] Laser bisa menembak dan menghancurkan asteroid.
- [ ] Asteroid memberi damage saat bertabrakan.
- [ ] Drone musuh menembak dan bisa dihancurkan.
- [ ] Kristal bisa diambil dan menambah skor.
- [ ] Shield, skor, jarak, dan rekor tampil benar.
- [ ] Game over, pause, restart, dan mute berfungsi.
- [ ] Tidak ada motion sickness berlebihan; auto-level membantu.
- [ ] Tetap 30 fps di HP.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Disorientasi 3D | Auto-level, horizon stabil, kamera tidak roll |
| Motion sickness | Opsi shake rendah dan FOV tidak ekstrem |
| Asteroid sulit dilihat | Tepi menyala dan ukuran minimal |
| Performa | Pool objek dan batasi jumlah asteroid aktif |

## 13. Milestone

1. **M1:** scene bintang, pesawat, kamera, gerak, laser.
2. **M2:** asteroid, tabrakan, pecahan, skor.
3. **M3:** drone, kristal, shield, boost, HUD.
4. **M4:** audio, pause, mobile, balancing, polish.

## 14. Di luar scope

- Simulator penerbangan.
- Kontrol roll manual.
- Multiplayer.
- Peta galaksi terbuka.
