# PRD — Air Hockey Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `air-hockey-neon/`  
**Genre:** Olahraga meja  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–5 menit  
**Prioritas:** P2

## 1. Ringkasan

Air hockey top-down neon di meja vertikal. Tersedia mode 1 pemain vs AI dengan tiga tingkat kesulitan dan mode 2 pemain lokal pada satu perangkat. Pemain pertama yang mencetak 7 gol menang.

## 2. Tujuan

- Menghadirkan air hockey dengan fisika puck yang responsif dan kontrol sentuh multi-touch.
- Menambah game duel lokal yang mudah dipahami.
- Menyediakan tantangan AI bertingkat untuk pemain tunggal.

## 3. Target pemain

Pemain kasual, pasangan/keluarga yang bermain bersama di satu perangkat, dan pengguna HP.

## 4. Core loop

1. Pilih mode dan kesulitan AI.
2. Gerakkan mallet untuk memukul puck ke gawang lawan.
3. Bertahan dari serangan AI/lawan.
4. Cetak 7 gol lebih dulu untuk memenangkan pertandingan.

## 5. Kontrol

- **Desktop:** 1P: `WASD` atau panah; 2P: P1 `WASD`, P2 panah. Mouse juga dapat menyeret mallet.
- **Sentuh:** seret di area sendiri untuk menggerakkan mallet; mode 2P mendukung dua sentuhan bersamaan (pointerId berbeda).
- `P`/`Esc` pause; `M` mute.

## 6. Scope MVP

### Wajib

- Meja vertikal neon dengan gawang di atas dan bawah, marka tengah, dan garis gawang.
- Mallet pemain di separuh bawah, lawan/AI di separuh atas; mallet tidak dapat melewati garis tengah.
- Fisika puck: gerak dengan friksi ringan, pantul dinding dengan restitusi, tumbukan puck-mallet memakai kecepatan mallet, batas kecepatan.
- Deteksi gol di mulut gawang, partikel dan kilat gol, jeda gol singkat, lalu hitung mundur 3-2-1 dan serve ulang ke arah pihak yang kebobolan.
- Mode 1P dengan tiga kesulitan AI (Santai, Sedang, Sulit) yang memiliki kecepatan, error, dan waktu reaksi berbeda.
- Mode 2P lokal dengan kontrol terpisah.
- Target 7 gol; overlay hasil dengan pemenang, skor akhir, total kemenangan, **MAIN LAGI**, dan **PILIH MODE**.
- Pause/resume, auto-pause, tombol/kunci mute.

### Fase 2

- Meja dan skin mallet tambahan.
- Mode turnamen singkat.
- Efek getaran layar opsional.

## 7. Aturan dan balancing

- Skor target 7 gol.
- Mallet dibatasi pada separuh lapangannya masing-masing dan kecepatan maksimum 2,5 × lebar meja per detik.
- Tumbukan puck-mallet mendorong puck minimal dengan kekuatan mallet + dorongan dasar agar puck tidak macet.
- Jika puck hampir diam lebih dari 2,6 detik, puck diberi dorongan kecil.
- Hitung mundur 1,35 detik dengan angka 3, 2, 1 sebelum serve.
- Kemenangan 1P disimpan per tingkat kesulitan; kemenangan 2P disimpan per pemain.

## 8. UI / HUD

- HUD: `score` (**SKOR** "0 - 0"), `mode` (**MODE** 1P/2P), `target` (**TARGET** 7), `wins` (**MENANG**).
- Overlay menu: pilihan mode, pilihan kesulitan AI, ringkasan kemenangan, tombol mulai.
- Teks fase di tengah meja: angka hitung mundur dan "GOL!"/"AI MENCETAK GOL".

## 9. Visual dan audio

- Meja biru gelap dengan gradien neon cyan/pink, garis tepi bercahaya, marka lingkaran tengah, dan jaring gawang.
- Mallet pemain cyan, lawan pink; puck emas bercahaya dengan jejak.
- Partikel benturan dan perayaan gol, kilat radial saat gol.
- Audio sintetis untuk pukulan, dinding, gol, hitung mundur, dan kemenangan.

## 10. Teknis

- Canvas 2D; fisika puck memakai substep (maks 4 ms per langkah).
- State: `menu` → `playing` ↔ `paused` → `over`; fase internal: `countdown`, `play`, `goal`.
- Rekor: `classicGame.airHockeyNeon.winsEasy`, `.winsMedium`, `.winsHard`, `.wins2p1`, `.wins2p2`.
- Debug hook `window.__airHockeyDebug()` dengan helper `goal(side)`, `skip()`, `setPuck(x, y, vx, vy)`, `restart()`, `newGame(mode, difficulty)`.

## 11. Acceptance criteria

- [ ] Mallet dapat digerakkan dengan pointer/sentuh, keyboard, dan multi-touch pada mode 2P.
- [ ] Puck memantul dari dinding dan mallet; tidak macet atau menembus batas.
- [ ] Gol terdeteksi di kedua gawang, skor bertambah, dan puck di-reset dengan hitung mundur.
- [ ] AI pada tiga kesulitan menunjukkan perilaku berbeda dan dapat dikalahkan.
- [ ] Pertandingan berakhir di 7 gol; pemenang, total kemenangan, dan rekor tersimpan.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Puck menembus mallet pada kecepatan tinggi | Substep fisika dan koreksi posisi tumbukan |
| Puck macet di sudut | Dorongan otomatis setelah puck diam 2,6 detik |
| Sentuhan 2 pemain saling menimpa | Setiap pointerId dipetakan ke pemain berdasarkan separuh meja saat pointerdown |

## 13. Milestone

1. **M1:** meja, puck, mallet, dan fisika.
2. **M2:** input pointer/keyboard, AI, dan mode 2P.
3. **M3:** gol, hitung mundur, menang/kalah, penyimpanan, audio.
4. **M4:** polish visual dan responsivitas.

## 14. Di luar scope

- Multiplayer jaringan.
- Fisika 3D.
- Aset berlisensi.
