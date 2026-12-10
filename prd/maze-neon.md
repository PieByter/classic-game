# PRD — Maze Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `maze-neon/`  
**Genre:** Maze arcade  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–6 menit  
**Prioritas:** P2

## 1. Ringkasan

Game labirin neon dengan karakter orisinal. Pemain memakan semua pelet di labirin sambil menghindari tiga penjaga. Pelet besar membuat penjaga sementara bisa dimakan.

## 2. Tujuan

- Menghadirkan gameplay labirin klasik dengan identitas sendiri.
- Menambah game berbasis rute dan timing.
- Mengisi variasi di koleksi arcade.

## 3. Target pemain

Pemain kasual yang mengenal game labirin klasik dan pengguna HP.

## 4. Core loop

1. Jelajahi labirin dan makan pelet.
2. Hindari penjaga.
3. Makan pelet besar untuk membalik keadaan.
4. Habiskan semua pelet untuk menang.
5. Kehilangan nyawa saat tersentuh penjaga.

## 5. Kontrol

- **Desktop:** `WASD` atau panah untuk bergerak; `P`/`Esc` pause; `M` mute.
- **Sentuh:** usap ke arah gerakan; tombol arah opsional di bawah layar.
- Gerakan mengikuti grid; tidak ada gerakan diagonal.
- Input arah disimpan sebentar agar belokan terasa responsif.

## 6. Scope MVP

### Wajib

- Satu labirin simetris dengan pelet kecil dan empat pelet besar.
- Karakter pemain orisinal (bukan aset berlisensi).
- Tiga penjaga dengan warna dan perilaku berbeda:
  - **Pemburu:** mengejar posisi pemain.
  - **Pemotong:** menuju persimpangan di depan pemain.
  - **Pengeliling:** berpatroli dan berubah arah acak.
- Mode kejar dan mode tersebar bergantian.
- Pelet besar membuat penjaga ketakutan selama 6 detik; memakan penjaga memberi bonus.
- Skor, nyawa (3), dan level.
- Menang saat semua pelet habis; labirin diulang dengan kecepatan penjaga naik.
- Pause, mute, overlay mulai/game over, restart.
- Rekor skor tersimpan.
- Dukungan keyboard, swipe, dan layout responsif.

### Fase 2

- Tiga labirin berbeda.
- Bonus buah di tengah labirin.
- Penjaga keempat.
- Mode dua pemain bergiliran.
- Tema labirin tambahan.

## 7. Aturan dan balancing awal

- Ukuran tile: 24 px pada kanvas acuan 720×720; labirin 23×23 tile.
- Kecepatan pemain: 5,5 tile/detik; penjaga 5,0–6,0 tile/detik.
- Pelet kecil 10 poin; pelet besar 50 poin; penjaga ketakutan 200/400/800/1600 berurutan.
- Nyawa awal 3; tersentuh penjaga mengurangi 1 nyawa dan mengembalikan posisi.
- Mode tersebar 7 detik, mode kejar 20 detik, bergantian.
- Penjaga tidak boleh berbalik arah secara langsung di koridor, kecuali mode ketakutan.
- Kecepatan naik 5% setiap labirin selesai.
- Skor level dan nyawa ditampilkan jelas.

## 8. UI / HUD

- Kiri atas: skor dan rekor.
- Kanan atas: nyawa, level, pause, mute.
- Tengah atas: status mode penjaga (opsional, misalnya ikon peringatan).
- Overlay awal: kontrol dan penjelasan pelet besar.
- Overlay akhir: skor, level, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Labirin garis neon biru/ungu di atas latar gelap.
- Pemain berbentuk segitiga/kapsul neon kuning.
- Penjaga berbentuk hantu geometris orisinal dengan mata sederhana.
- Pelet besar berdenyut; penjaga ketakutan berubah biru.
- Audio sintetis: makan pelet, pelet besar, penjaga dimakan, kehilangan nyawa.
- Hindari kemiripan langsung dengan karakter atau aset game komersial.

## 10. Teknis

- Canvas 2D dengan tile map.
- Pergerakan grid-based; posisi piksel diinterpolasi untuk animasi halus.
- Penjaga memakai BFS atau greedy sederhana pada grid; bukan pathfinding berat setiap frame.
- Object/status kecil tidak perlu pool; fokus pada update yang efisien.
- Skala canvas mengikuti container; `devicePixelRatio` maksimal 2.
- Rekor: `classicGame.mazeNeon.bestScore`, `.bestLevel`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Pemain bergerak di grid dengan keyboard dan swipe.
- [ ] Pelet bisa dimakan dan skor bertambah.
- [ ] Tiga penjaga berpatroli, mengejar, dan bisa ketakutan.
- [ ] Pelet besar membalik mode penjaga selama durasi yang ditentukan.
- [ ] Tersentuh penjaga mengurangi nyawa dan mereset posisi.
- [ ] Semua pelet habis memicu level selesai.
- [ ] Pause, mute, restart, dan rekor berfungsi.
- [ ] Layout rapi di desktop dan HP.
- [ ] Tidak ada aset atau nama yang melanggar merek game lain.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Penjaga terlalu pintar | Batasi BFS dan beri mode tersebar |
| Kontrol swipe kurang responsif | Buffer arah dan ambang swipe kecil |
| Mirip game komersial | Nama, desain karakter, dan labirin dibuat orisinal |
| Layar HP sempit | Labirin diskalakan dan tombol arah besar |

## 13. Milestone

1. **M1:** tile map, pemain, gerak grid, pelet.
2. **M2:** penjaga, mode kejar/tersebar, ketakutan, nyawa.
3. **M3:** HUD, level, audio, pause, swipe, rekor.
4. **M4:** balancing dan polish visual orisinal.

## 14. Di luar scope

- Multiplayer online.
- Level editor.
- Aset atau musik berlisensi.
