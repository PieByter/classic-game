# PRD — Mini Golf 3D

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `mini-golf-3d/`  
**Genre:** Olahraga / puzzle  
**Platform:** Desktop + mobile  
**Durasi sesi:** 5–12 menit  
**Prioritas:** P2

## 1. Ringkasan

Mini golf 3D dengan sembilan hole bertema kota neon. Pemain mengarahkan dan menentukan kekuatan pukulan, lalu mengantar bola ke hole dengan jumlah pukulan sesedikit mungkin.

## 2. Tujuan

- Menambah game santai yang tidak membutuhkan refleks cepat.
- Memberi variasi visual 3D yang berbeda dari balap dan runner.
- Menyediakan sesi bermain yang bisa diselesaikan dalam satu duduk.

## 3. Target pemain

Pemain kasual dan pasangan/keluarga yang ingin bermain santai.

## 4. Core loop

1. Lihat medan dan posisi hole.
2. Tarik untuk mengarahkan dan menentukan kekuatan.
3. Lepas untuk memukul bola.
4. Bola menggelinding, memantul, dan masuk hole.
5. Lanjut ke hole berikutnya; catat total pukulan.

## 5. Kontrol

- **Desktop:** klik dan tarik dari bola untuk mengarahkan; lepas untuk memukul. Alternatif: panah untuk arah, tahan `Space` untuk kekuatan, lepas untuk memukul.
- **Sentuh:** tarik dari bola ke arah berlawanan lalu lepas; garis bantu menunjukkan arah dan kekuatan.
- `R`: reset bola ke posisi awal hole.
- `P`/`Esc`: pause.

## 6. Scope MVP

### Wajib

- Sembilan hole dengan tema neon:
  1. Lurus.
  2. Belokan L.
  3. Pulau kecil.
  4. Dinding pantul.
  5. Jembatan sempit.
  6. Tanjakan.
  7. Rintangan berputar.
  8. Terowongan.
  9. Hole terakhir dengan beberapa tingkat.
- Bola dengan fisika gesekan, pantulan dinding, dan batas kecepatan.
- Aiming drag dengan garis arah/kekuatan.
- Stroke counter dan par per hole.
- Scorecard total, rekor total, dan rekor per hole.
- Reset bola bila jatuh keluar arena atau tersangkut.
- Pause, mute, overlay hole selesai dan hasil akhir.
- Dukungan mouse, sentuh, dan layout responsif.

### Fase 2

- 18 hole.
- Mode dua pemain bergiliran.
- Rintangan bergerak dan air.
- Skin bola dan klub.
- Ghost replay pukulan terbaik.

## 7. Aturan dan fisika awal

- Bola adalah objek 2.5D di bidang datar; ketinggian hanya untuk visual.
- Kecepatan pukulan maksimum: 24 unit/detik.
- Gesekan: 0,985 per frame pada 60 fps; berhenti di bawah 0,05 unit/detik.
- Pantulan dinding: 0,75 elastisitas.
- Radius hole: 0,45 unit; bola masuk bila pusat berada dalam radius dan kecepatan di bawah 4 unit/detik.
- Jika bola melewati hole terlalu cepat, bola tetap meluncur (tidak otomatis masuk).
- Par tiap hole ditentukan saat desain level; total par ditampilkan di scorecard.
- Tidak ada penalti air di MVP; bola di-reset ke posisi awal hole dengan tambahan satu pukulan.

## 8. UI / HUD

- Kiri atas: hole x/9, par, stroke.
- Kanan atas: total pukulan, rekor, pause, mute.
- Bawah: petunjuk aiming dan kekuatan.
- Scorecard muncul di antara hole dan di akhir permainan.
- Overlay akhir menampilkan total, selisih dari par, rekor, dan **MAIN LAGI**.

## 9. Visual dan audio

- Rumput sintetis gelap dengan garis neon; dinding dan rintangan berwarna cerah.
- Bola putih dengan trail tipis dan bayangan.
- Kamera menikung di atas hole; tidak terlalu rendah agar medan terlihat.
- Hole memiliki cincin glow, bendera, dan efek partikel saat bola masuk.
- Audio sintetis: pukulan, pantulan, bola masuk, dan sorakan kecil.
- Hindari kamera yang terlalu dekat saat bola bergerak cepat.

## 10. Teknis

- Three.js UMD lokal.
- Bola bergerak di bidang XZ; fisika memakai fixed timestep dan substep untuk mencegah tunneling.
- Dinding hole didefinisikan sebagai segmen garis/AABB, bukan mesh collision kompleks.
- Aiming memakai raycast ke bidang tanah.
- Kamera per hole ditentukan manual; transisi halus antar-hole.
- Rekor: `classicGame.miniGolf.bestTotal`, `.bestHole1` … `.bestHole9`, `.muted`.
- Deteksi WebGL dan fallback pesan bila tidak tersedia.

## 11. Acceptance criteria

- [ ] Sembilan hole bisa dimainkan berurutan.
- [ ] Aiming dan kekuatan pukulan berfungsi dengan mouse dan sentuh.
- [ ] Bola memantul dari dinding dan berhenti karena gesekan.
- [ ] Bola bisa masuk hole dan stroke bertambah dengan benar.
- [ ] Bola yang keluar arena atau tersangkut bisa di-reset.
- [ ] Scorecard dan total pukulan benar.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Pause, mute, dan layout responsif berfungsi.
- [ ] Tidak ada bola yang menembus dinding pada kecepatan tinggi.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Bola tunneling | Substep berdasarkan kecepatan; batasi kecepatan maksimum |
| Aiming sulit di HP | Garis bantu besar, ambil input di area sekitar bola |
| Kamera membingungkan | Kamera tetap per hole dan transisi jelas |
| Level terlalu rumit | Uji par dan waktu penyelesaian; mulai dari hole sederhana |

## 13. Milestone

1. **M1:** scene, bola, fisika, aiming, satu hole.
2. **M2:** sembilan hole, stroke, scorecard, reset.
3. **M3:** kamera, HUD, audio, pause, sentuh, rekor.
4. **M4:** balancing, polish, pengujian mobile.

## 14. Di luar scope

- Fisika bola 3D penuh.
- Multiplayer online.
- Editor level.
- Peralatan golf realistis.
