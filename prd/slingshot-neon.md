# PRD — Slingshot Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `slingshot-neon/`  
**Genre:** Fisika katapel  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–6 menit  
**Prioritas:** P2

## 1. Ringkasan

Katapel fisika 2D orisinal. Pemain menarik proyektil ke belakang, membidik lintasan, lalu melepasnya untuk meruntuhkan struktur balok dan menghancurkan semua target dengan jumlah proyektil terbatas di enam level.

## 2. Tujuan

- Menghadirkan gameplay katapel fisika dengan struktur yang bisa runtuh.
- Menyediakan enam level dengan peningkatan kompleksitas.
- Melengkapi kategori Arcade dengan game teka-teki fisika.

## 3. Target pemain

Pemain kasual yang menyukai game fisika dan teka-teki santai.

## 4. Core loop

1. Tarik proyektil ke belakang untuk mengisi kekuatan dan mengatur sudut.
2. Lepaskan untuk menembak; proyektil memantul dan meruntuhkan struktur.
3. Hancurkan semua target sebelum proyektil habis.
4. Selesaikan enam level dan kejar skor setinggi mungkin.

## 5. Kontrol

- **Desktop:** seret proyektil dengan mouse lalu lepas; panah kiri/kanan mengatur sudut; tahan `Space` untuk kekuatan lalu lepas; `R` ulang level; `P`/`Esc` pause; `M` mute.
- **Sentuh:** seret proyektil ke belakang lalu lepas.

## 6. Scope MVP

### Wajib

- Enam level handcrafted dengan tiga material balok (kayu, batu, kaca) dan bentuk target berbeda.
- Proyektil dengan gravitasi, pantulan, friksi, dan batas kecepatan.
- Garis bidik, indikator kekuatan, dan pratinjau lintasan.
- Balok memiliki HP dan dapat runtuh akibat impact atau jatuh; target hancur saat impact cukup.
- Skor per balok/target hancur dan bonus sisa proyektil saat level selesai.
- Alur level: selesai → level berikutnya; proyektil habis → game over; semua level selesai → kemenangan total.
- Pause/resume, overlay hasil, rekor skor dan level tertinggi.

### Fase 2

- Level tambahan dan editor level sederhana.
- Proyektil khusus (meledak, pecah menjadi tiga).
- Bintang penilaian per level.

## 7. Aturan dan balancing

- Gravitasi 1500 satuan/s²; kecepatan proyektil maksimum 1260 satuan/s; langkah fisika tetap 1/120.
- Kekuatan tembakan minimum 12% agar tarikan kecil tetap berfungsi.
- Bonus sisa proyektil 100 poin per proyektil saat level selesai.
- Rekor level menyimpan level tertinggi yang dicapai/dibuka.

## 8. UI / HUD

- HUD: `score` (**SKOR**), `level` (**LEVEL** 1/6), `shots` (**PELURU**), `best` (**REKOR**).
- Tip kontrol desktop/sentuh dan banner level selesai.
- Overlay hasil dengan skor, level, rekor, tombol **MAIN LAGI**, serta tombol ulangi level bila tersedia.

## 9. Visual dan audio

- Latar malam neon, katapel di kiri, struktur balok dan target geometris neon di kanan.
- Efek pecah, partikel, dan getaran saat impact.
- Audio sintetis untuk tarik, lepas, benturan, balok hancur, target hancur, dan kemenangan.

## 10. Teknis

- Canvas 2D, akumulator fixed timestep, state: `menu` → `playing` ↔ `paused` → `over`/`win`.
- Rekor: `classicGame.slingshotNeon.bestScore`, `classicGame.slingshotNeon.bestLevel`.
- Debug hook `window.__slingshotDebug()` untuk snapshot state, level, skor, proyektil, target, dan balok.

## 11. Acceptance criteria

- [ ] Tarik-lepas dengan mouse dan sentuh meluncurkan proyektil sesuai kekuatan dan sudut.
- [ ] Alternatif keyboard (panah dan Space) berfungsi.
- [ ] Balok dan target hancur sesuai impact; struktur dapat runtuh.
- [ ] Enam level dapat diselesaikan berurutan; proyektil habis memicu game over.
- [ ] Skor, bonus, rekor skor, dan level tersimpan lokal.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Fisika balok tidak stabil | Fixed timestep, batas kecepatan, settling sederhana |
| Level mustahil diselesaikan | Uji setiap level dan sesuaikan HP target/balok |
| Kontrol drag merebut scroll di HP | Pointer event di canvas dan `touch-action: none` pada panggung |

## 13. Milestone

1. **M1:** kanvas, katapel, proyektil, dan lintasan.
2. **M2:** balok, target, tumbukan, dan level 1–6.
3. **M3:** skor, alur level, game over, rekor, audio.
4. **M4:** sentuh dan polish visual.

## 14. Di luar scope

- Fisika fluida atau angin.
- Multiplayer.
- Aset berlisensi.
