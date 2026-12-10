# PRD — Balap Neon 3D

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `balap-neon-3d/`  
**Genre:** Balap arkade 3D  
**Platform:** Desktop + mobile  
**Durasi sesi:** 3–5 menit  
**Prioritas:** P1

## 1. Ringkasan

Balapan malam di kota neon low-poly. Pemain menyelesaikan tiga lap melawan waktu, melewati checkpoint, dan mengejar rekor lap terbaik. Kamera mengikuti mobil dari belakang dengan efek kecepatan.

## 2. Tujuan

- Menjadi game unggulan koleksi yang memanfaatkan aset 3D yang sudah ada.
- Memberi pengalaman balap yang mudah dipahami tanpa simulasi rumit.
- Menjadi alasan untuk kembali bermain lewat rekor waktu.

## 3. Target pemain

Pemain kasual yang menyukai balap arkade, termasuk pengguna HP.

## 4. Core loop

1. Gas dari garis start.
2. Ikuti panah checkpoint dan minimap.
3. Belok, rem, dan hindari pembatas.
4. Selesaikan tiga lap.
5. Lihat waktu total dan rekor, lalu ulangi.

## 5. Kontrol

- **Desktop:**
  - `W`/`↑`: gas.
  - `S`/`↓`: rem; tahan untuk mundur.
  - `A`/`←` dan `D`/`→`: belok kiri/kanan.
  - `Space`: rem tangan/drift ringan.
  - `R`: reset ke checkpoint terakhir.
  - `P`/`Esc`: pause.
- **Sentuh:**
  - Joystick kiri untuk belok.
  - Tombol gas dan rem di kanan.
  - Tombol reset kecil di HUD.
- Kamera selalu mengikuti mobil; tidak ada kontrol kamera manual di MVP.

## 6. Scope MVP

### Wajib

- Satu sirkuit tertutup yang memanfaatkan grid kota neon.
- Mobil low-poly dengan fisika arkade.
- Tiga lap dengan penghitung lap.
- Enam checkpoint berurutan dan garis finis.
- Timer total, waktu lap berjalan, rekor lap, dan rekor total.
- Panah checkpoint dan minimap.
- Pembatas jalan agar mobil tidak keluar arena.
- Efek kecepatan: FOV naik, garis speed, dan getaran saat menabrak.
- Pause, mute, reset ke checkpoint, dan overlay mulai/game over.
- Rekor tersimpan di `localStorage`.
- Dukungan keyboard, sentuh, dan layout responsif.

### Fase 2

- Tiga lawan AI dengan rubber-banding ringan.
- Tiga sirkuit berbeda.
- Drift boost dan isi nitro.
- Ghost lap terbaik.
- Pilihan warna mobil.
- Mode cermin (track dibalik).

## 7. Desain sirkuit dan fisika

- Sirkuit memakai lingkar luar kota dengan tikungan lebar dan satu bagian sempit.
- Lebar jalan minimal 8 unit; pembatas di kedua sisi.
- Kecepatan maksimum MVP: 32 unit/detik; akselerasi 14 unit/detik².
- Belok dipengaruhi kecepatan: makin cepat, radius belok makin besar.
- Di luar aspal: gesekan naik dan kecepatan maksimum turun 40%.
- Tabrakan pembatas mengurangi kecepatan 50% dan memicu getaran kamera.
- Mobil tidak bisa terbalik; hanya bergerak di bidang datar.
- Reset menempatkan mobil di checkpoint terakhir menghadap arah trek.
- Mobil tidak boleh menembus pembatas; gunakan collision sederhana per segmen.

## 8. UI / HUD

- Kiri atas: minimap dengan posisi mobil, checkpoint, dan garis finis.
- Tengah atas: panah ke checkpoint berikutnya dan jarak.
- Kanan atas: lap, waktu total, rekor total.
- Kiri bawah: waktu lap berjalan dan rekor lap.
- Kanan bawah: speedometer dan indikator posisi gigi/kecepatan.
- Overlay awal: penjelasan kontrol dan target tiga lap.
- Overlay akhir: waktu total, lap terbaik, rekor, tombol **MAIN LAGI**.

## 9. Visual dan audio

- Gaya sama dengan `kota-3d`: malam, gedung neon, bayangan lembut.
- Pembatas jalan bergaris neon; panah trek berwarna gold.
- Garis start/finish berupa gapura neon.
- Kamera belakang dengan tinggi 5–7 unit; FOV 55°–65°.
- Efek skid mark tipis dan partikel percikan saat menabrak.
- Audio sintetis: mesin naik-turun, ban berdecit, checkpoint, finis.
- Hindari motion blur berat; utamakan keterbacaan.

## 10. Teknis

- Three.js UMD lokal; boleh memakai pola dari `kota-3d/game.js`.
- Aset dibuat dari primitive: box, cylinder, plane.
- Satu directional light + ambient/hemisphere; bayangan opsional.
- Track didefinisikan sebagai daftar segmen dan checkpoint; bukan mesh collision kompleks.
- Fixed timestep untuk fisika; kamera diinterpolasi terpisah.
- Batasi draw call dengan menggabungkan pembatas atau memakai instancing bila perlu.
- Rekor: `classicGame.balapNeon.bestLap`, `.bestTotal`, `.muted`.
- Deteksi WebGL tidak tersedia dan tampilkan pesan yang jelas.

## 11. Acceptance criteria

- [ ] Mobil bisa gas, rem, mundur, dan belok dengan benar.
- [ ] Arah kiri/kanan sesuai pandangan kamera.
- [ ] Mobil tidak menembus pembatas atau gedung.
- [ ] Checkpoint harus dilewati berurutan.
- [ ] Tiga lap dihitung dengan benar dan finis memicu hasil.
- [ ] Timer total dan lap berjalan akurat.
- [ ] Rekor lap dan total tersimpan setelah refresh.
- [ ] Reset ke checkpoint berfungsi saat terjebak.
- [ ] Keyboard dan kontrol sentuh berfungsi.
- [ ] Pause, mute, dan restart berfungsi.
- [ ] Berjalan dari `file://` tanpa error.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Kamera menembus gedung | Batasi area trek jauh dari gedung atau tambahkan pull-in kamera |
| Trek membingungkan | Panah checkpoint, minimap, dan pembatas yang jelas |
| Fisika terlalu licin | Tuning akselerasi, grip, dan drag lewat konstanta |
| Performa mobile | Bayangan rendah, jumlah lampu sedikit, draw call terkendali |
| Mobil terjebak | Tombol reset ke checkpoint terakhir |

## 13. Milestone

1. **M1:** scene kota, mobil, kamera, kontrol, dan satu lintasan lurus.
2. **M2:** sirkuit tertutup, pembatas, checkpoint, lap, timer.
3. **M3:** HUD, minimap, audio, pause, reset, sentuh.
4. **M4:** rekor, balancing, polish visual, pengujian mobile.

## 14. Di luar scope

- Multiplayer online.
- Upgrade dan tuning mobil.
- Kerusakan mobil realistis.
- Open world.
