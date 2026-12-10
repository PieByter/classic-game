# PRD — Bajaj Rush

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `bajaj-rush/`  
**Genre:** Endless dodger / delivery  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–5 menit  
**Prioritas:** P1

## 1. Ringkasan

Bajaj melaju di jalan kota neon yang ramai. Pemain menghindari kendaraan dan lubang jalan, menjemput penumpang, lalu mengantar mereka ke titik tujuan sebelum waktu habis. Semakin banyak antar, semakin cepat dan ramai jalannya.

## 2. Tujuan

- Memberi identitas lokal yang kuat di koleksi game.
- Memakai tema transportasi Indonesia yang mudah dikenali.
- Menghadirkan game endless dengan tujuan, bukan hanya bertahan.

## 3. Target pemain

Pemain kasual Indonesia, termasuk pengguna HP.

## 4. Core loop

1. Bajaj berjalan otomatis; pindah lajur untuk menghindari rintangan.
2. Jemput penumpang di zona kuning.
3. Antar ke zona tujuan.
4. Dapat skor dan tambahan waktu.
5. Ulangi hingga waktu habis; kejar rekor.

## 5. Kontrol

- **Desktop:** `A`/`←` dan `D`/`→` untuk pindah lajur; `W`/`↑` menambah kecepatan sementara; `S`/`↓` memperlambat; `Space` klakson; `P` pause.
- **Sentuh:** usap kiri/kanan untuk pindah lajur; tombol gas/rem opsional di kanan; ketuk ikon klakson.
- Kendaraan bergerak maju otomatis; pemain fokus pada lajur dan kecepatan.

## 6. Scope MVP

### Wajib

- Jalan tiga lajur dengan perspektif pseudo-3D.
- Bajaj pemain dengan animasi belok ringan.
- Rintangan: mobil, motor, bus, dan lubang jalan.
- Penumpang muncul di zona pinggir jalan; berhenti di lajur yang benar untuk menjemput.
- Zona antar aktif setelah penumpang naik; berhenti di zona tujuan untuk menyelesaikan antar.
- Timer awal 60 detik; setiap antar menambah 8–12 detik.
- Skor berdasarkan jarak, antar selesai, dan combo antar beruntun.
- Tabrakan mengurangi waktu 3 detik dan memicu invulnerability singkat.
- Kecepatan dan kepadatan lalu lintas naik bertahap.
- Rekor skor dan jumlah antar tersimpan.
- Pause, mute, dan overlay mulai/game over.

### Fase 2

- Hujan dan jalan licin.
- Modifikasi bajaj.
- Rute dengan belokan.
- Penumpang khusus dengan bonus.
- Mode harian.

## 7. Aturan dan balancing awal

- Tiga lajur dengan lebar setara; perpindahan lajur memakai interpolasi 0,15 detik.
- Kecepatan awal 18 unit/detik; naik bertahap hingga 34 unit/detik.
- Gas menambah 20% kecepatan selama 1,5 detik; rem mengurangi 30%.
- Jarak antar-rontangan dijaga agar selalu ada celah yang bisa dilewati.
- Zona jemput/antar muncul di salah satu sisi; pemain harus berada di lajur pinggir yang sesuai.
- Combo antar naik bila berhasil tanpa tabrakan; reset saat tabrakan.
- Tabrakan tidak langsung game over; waktu adalah nyawa utama.
- Skor: 1 poin per meter, 100 per antar, bonus combo 25/50/75.

## 8. UI / HUD

- Atas: skor, waktu, rekor, jumlah antar, pause, mute.
- Kiri bawah: indikator penumpang (kosong/terisi) dan tujuan.
- Tengah: panah atau penanda lajur untuk zona jemput/antar.
- Speedometer kecil.
- Overlay game over: skor, antar selesai, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Jalan malam dengan lampu kota, papan reklame, dan garis neon.
- Bajaj berwarna oranye/kuning dengan detail sederhana.
- Perspektif jalan menyempit ke horizon; objek membesar saat mendekat.
- Aksen motif batik tipis pada papan reklame atau badan bajaj.
- Audio sintetis: mesin bajaj, klakson khas, suara penumpang, tabrakan.
- Efek hujan/kilat hanya fase 2 agar performa tetap aman.

## 10. Teknis

- Canvas 2D dengan proyeksi perspektif sederhana; bukan Three.js.
- Posisi objek memakai `z` (jarak) dan lajur; proyeksikan ke layar setiap frame.
- Object pool untuk kendaraan, rintangan, dan partikel.
- Spawn dilakukan berdasarkan jarak, bukan timer, agar adil di semua fps.
- Tabrakan memakai AABB yang diproyeksikan atau jarak lajur + `z`.
- Rekor: `classicGame.bajajRush.bestScore`, `.bestDeliveries`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Tiga lajur dapat dipindah dengan keyboard dan sentuh.
- [ ] Rintangan muncul dengan celah yang selalu bisa dilewati.
- [ ] Penumpang bisa dijemput dan diantar sesuai zona.
- [ ] Timer berkurang, bertambah setelah antar, dan memicu game over.
- [ ] Tabrakan mengurangi waktu dan memberi invulnerability singkat.
- [ ] Skor, combo, dan jumlah antar dihitung benar.
- [ ] Kecepatan meningkat seiring waktu.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Spawn tidak adil | Spawn berbasis jarak dan validasi minimal satu lajur kosong |
| Tema terasa tempelan | Detail bajaj, klakson, dan papan nama khas Indonesia |
| Perspektif membingungkan | Objek diberi bayangan dan ukuran yang konsisten |
| HP panas | Batasi jumlah objek dan partikel; tanpa efek blur berat |

## 13. Milestone

1. **M1:** jalan pseudo-3D, bajaj, pindah lajur, rintangan.
2. **M2:** jemput/antar, timer, skor, game over.
3. **M3:** HUD, audio, pause, sentuh, rekor.
4. **M4:** balancing, variasi kendaraan, polish visual.

## 14. Di luar scope

- Peta kota terbuka.
- Multiplayer.
- Simulasi lalu lintas realistis.
- Musik berhak cipta.
