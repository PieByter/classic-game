# PRD — Pinball Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `pinball-neon/`  
**Genre:** Pinball fisika 2D  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–5 menit  
**Prioritas:** P2

## 1. Ringkasan

Pinball fisika 2D orisinal di meja neon vertikal. Pemain mengendalikan dua flipper dan plunger untuk menjaga bola tetap di meja, memukul bumper dan target, mengaktifkan misi, dan mengejar skor dengan tiga bola.

## 2. Tujuan

- Menghadirkan pinball arcade dengan fisika stabil dan kontrol dua tombol.
- Menambah kedalaman skor lewat target misi dan multiplier.
- Menyediakan permainan yang nyaman di desktop dan HP.

## 3. Target pemain

Pemain kasual yang menyukai game arcade klasik dan pengguna HP.

## 4. Core loop

1. Tahan dan lepas plunger untuk meluncurkan bola ke meja.
2. Kendalikan flipper untuk memantulkan bola ke bumper, slingshot, dan target drop.
3. Jatuhkan semua target untuk mengaktifkan misi jackpot dan menaikkan multiplier.
4. Jaga bola agar tidak drain; tiga bola habis berarti permainan selesai.

## 5. Kontrol

- **Desktop:** `A`/panah kiri/`L` flipper kiri; `D`/panah kanan/`R` flipper kanan; tahan `Space` untuk menarik peluncur, lepas untuk meluncurkan; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **KIRI**, **KANAN**, dan **LUNCUR** (min 56 px) di bawah meja; tahan LUNCUR lalu lepas.

## 6. Scope MVP

### Wajib

- Meja vertikal 450×800 satuan logika yang diskalakan ke panggung.
- Plunger spring, dua flipper berputar, tiga bumper pop, dua slingshot, tiga target drop, dan lane atas.
- Fisika fixed timestep 1/120 dengan substep, gravitasi, tumbukan segmen-lingkaran, dan batas kecepatan.
- Mode misi 8 detik saat semua target drop: bumper memberi jackpot dan multiplier naik.
- Tiga bola; bola ekstra di ambang 15.000 poin.
- Skor, multiplier, rekor tersimpan, pause/resume, overlay mulai/pause/hasil.
- Tombol sentuh on-screen yang tidak menutupi bola.

### Fase 2

- Meja kedua dengan tata letak berbeda.
- Efek getaran layar opsional.
- Tabel skor lokal per meja.

## 7. Aturan dan balancing

- Gravitas 1500 satuan/s²; kecepatan bola maksimum 1900 satuan/s.
- Flipper berputar dengan kecepatan sudut dan meneruskan impuls ke bola.
- Bumper pop memberi poin dasar; saat misi aktif memberi jackpot dan menaikkan multiplier.
- Bola hilang saat keluar melewati mulut drain di bawah.
- Skor disimpan ke `bestScore` saat game over.

## 8. UI / HUD

- HUD: `skor` (**SKOR**), `bola` (**BOLA** 1/3), `kali` (**KALI** x1), `rekor` (**REKOR**).
- Tip kontrol di atas area tombol sentuh.
- Overlay hasil: skor, bola terpakai, rekor, tombol **MAIN LAGI**.

## 9. Visual dan audio

- Meja gelap dengan garis neon pink/cyan, glow pada bumper, target, dan flipper.
- Bola logam neon dengan jejak; partikel saat bumper dan target terkena.
- Audio sintetis untuk flipper, bumper, target, misi, drain, dan game over.

## 10. Teknis

- Canvas 2D; loop `requestAnimationFrame` dengan akumulator fixed timestep 1/120 dan 3 substep.
- State: `menu` → `playing` ↔ `paused` → `over`.
- Rekor: `classicGame.pinballNeon.bestScore`.
- Debug hook `window.__pinballDebug()` dengan helper `drain()`, `hitTargets()`, `startMission()`, `endMission()`.

## 11. Acceptance criteria

- [ ] Bola dapat diluncurkan dengan plunger dan dimainkan dengan flipper.
- [ ] Bola memantul stabil dari dinding, bumper, slingshot, dan flipper tanpa tembus meja.
- [ ] Target drop mengaktifkan misi dan multiplier meningkat.
- [ ] Drain mengurangi bola; tiga bola habis memicu game over dan rekor tersimpan.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844; tombol sentuh tidak menutupi bola.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Bola tunneling menembus dinding | Fixed timestep kecil, substep, batas kecepatan |
| Bola macet | Deteksi kecepatan rendah dan dorongan ringan |
| Meja terlalu kecil di HP | Skala meja mengikuti tinggi panggung dan tombol ditempatkan di bawah |

## 13. Milestone

1. **M1:** geometri meja, fisika bola, dan tumbukan.
2. **M2:** flipper, plunger, bumper, slingshot, target, dan misi.
3. **M3:** skor, multiplier, bola, game over, rekor, audio.
4. **M4:** tombol sentuh dan polish visual.

## 14. Di luar scope

- Meja berlisensi atau replika meja komersial.
- Fisika 3D.
- Multiplayer online.
