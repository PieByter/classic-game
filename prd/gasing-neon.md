# PRD — Gasing Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `gasing-neon/`  
**Genre:** Adu gasing fisika  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit  
**Prioritas:** P2

## 1. Ringkasan

Adu gasing top-down di arena lingkaran neon. Pemain mengunci kekuatan lemparan lewat meter timing, lalu memakai boost untuk mendorong gasing lawan keluar arena atau menghabiskannya spin. Pertandingan best of 3 ronde dengan AI yang makin kuat.

## 2. Tujuan

- Menghadirkan permainan tradisional gasing dengan identitas visual neon orisinal.
- Menambah game fisika arcade cepat dengan kontrol satu tombol yang ramah HP.
- Memanfaatkan mekanik timing dan risiko-reward (boost menguras spin).

## 3. Target pemain

Pemain kasual yang menyukai game arcade singkat dan pengguna HP.

## 4. Core loop

1. Kunci lemparan pada meter timing untuk menentukan spin dan posisi awal.
2. Saat pertarungan, dorong lawan dengan boost sambil menjaga spin sendiri.
3. Kalahkan gasing lawan dengan mendorongnya keluar arena atau menghabiskannya spin.
4. Menang 2 ronde untuk memenangkan match dan menaikkan skor.

## 5. Kontrol

- **Desktop:** `Space`, klik, atau `Enter` untuk lempar/boost; tahan untuk boost berulang; `R` ulang match; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol aksi besar di bawah arena atau ketuk arena.
- Tidak ada kontrol hover; semua aksi dapat dijangkau satu tangan.

## 6. Scope MVP

### Wajib

- Arena lingkaran neon dengan fisika gasing top-down.
- Fase lemparan dengan meter osilasi dan zona emas.
- Fase pertarungan dengan boost bertenaga, cooldown, dan pengurasan spin.
- Best of 3 ronde; ronde berakhir saat gasing keluar arena, spin habis, atau waktu 20 detik habis.
- AI dengan kekuatan dan agresivitas meningkat setiap ronde.
- Skor ronde, bonus sisa spin, total kemenangan, dan rekor tersimpan.
- Pause/resume, overlay mulai/pause/hasil, restart.

### Fase 2

- Pilihan gasing dengan statistik berbeda.
- Arena tambahan dan mode 2 pemain lokal.
- Efek suara musik latar.

## 7. Aturan dan balancing

- Ronde maksimal 20 detik; jika habis, spin lebih banyak menang.
- Boost memakai 8% spin, berlangsung 0,3 detik, cooldown 0,95 detik.
- Spin pemain berkurang alami sekitar 4,2% per detik; boost mempercepat pengurasan.
- Lemparan sempurna berada di sekitar 84% meter dengan toleransi ±0,06.
- Ronde menang memberi poin + bonus sisa spin; match menang menambah `bestWins`.

## 8. UI / HUD

- HUD: `skor` (**SKOR**), `ronde` (**RONDE** 1/3), `putaran` (**PUTARAN** persen spin pemain dengan bar), `rekor` (**REKOR**).
- Meter lemparan di arena dan label fase (LEMPAR / BERTARUNG / RONDE).
- Tombol aksi on-screen besar (min 60 px) dengan label LEMPAR / BOOST / LANJUT.
- Overlay hasil: skor, ronde, total kemenangan, rekor, tombol **MAIN LAGI**.

## 9. Visual dan audio

- Palet oranye-emas di atas latar gelap; arena ring bercahaya, jejak putar, percikan benturan.
- Gasing digambar prosedural dengan cakram konsentris dan glow.
- Audio sintetis untuk lemparan, benturan, boost, dan kemenangan.

## 10. Teknis

- Canvas 2D, loop `requestAnimationFrame`, fisika berbasis dt dengan batas dt.
- State: `menu` → `playing` ↔ `paused` → `over`; sub-fase lempar/bertarung/akhir ronde.
- Rekor: `classicGame.gasingNeon.bestScore`, `classicGame.gasingNeon.bestWins`.
- Debug hook `window.__gasingDebug()` untuk snapshot state dan helper pengujian.

## 11. Acceptance criteria

- [ ] Meter lemparan berfungsi dan memengaruhi spin/akurasi.
- [ ] Boost mendorong lawan, mengurangi spin, dan memiliki cooldown.
- [ ] Ronde berakhir karena keluar arena, spin habis, atau waktu habis.
- [ ] Match best of 3 selesai dan skor serta kemenangan tersimpan.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844; tombol aksi mudah dijangkau.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Fisika tidak stabil | dt dibatasi, posisi di-clamp ke arena |
| AI terlalu kuat di ronde awal | Agresivitas naik bertahap per ronde |
| Kontrol HP kurang responsif | Tombol aksi besar dan area ketuk seluruh arena |

## 13. Milestone

1. **M1:** arena, fisika, lemparan, dan tabrakan.
2. **M2:** boost, spin, ronde, dan AI.
3. **M3:** skor, rekor, overlay, pause, dan audio.
4. **M4:** polish visual dan responsivitas HP.

## 14. Di luar scope

- Multiplayer online.
- Kustomisasi gasing.
- Aset berlisensi.
