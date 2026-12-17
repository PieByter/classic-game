# PRD — Lompat Batu Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `lompat-batu-neon/`  
**Genre:** Timing lompat  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit  
**Prioritas:** P2

## 1. Ringkasan

Lompat batu Nias bergaya timing orisinal. Pelari berlari otomatis menuju batu bertingkat; pemain menekan tombol saat pelari berada di zona take off. Akurasi timing menentukan hasil PERFECT, BAGUS, CUKUP, atau GAGAL.

## 2. Tujuan

- Mengangkat tradisi lompat batu Nias ke dalam mini game timing yang adil dan seru.
- Menambah game refleks satu tombol yang nyaman di desktop dan HP.
- Menghadirkan peningkatan kesulitan bertahap lewat level tanpa batas.

## 3. Target pemain

Pemain kasual dan pengguna HP.

## 4. Core loop

1. Pelari berlari otomatis menuju batu.
2. Tekan LOMPAT saat pelari berada di zona take off; semakin tengah semakin tinggi skor.
3. Jika berhasil, pelari mendarat di puncak batu dan level naik.
4. Jika gagal, kehilangan satu nyawa; tiga nyawa habis berarti permainan selesai.

## 5. Kontrol

- **Desktop:** `Space`, klik mouse, atau `Enter` untuk melompat; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **LOMPAT** besar di bawah layar (min 96 px) atau ketuk arena.
- Indikator timing (bar) dan pita zona di tanah membantu menilai waktu lompatan.

## 6. Scope MVP

### Wajib

- Canvas side-view dengan langit senja neon, bukit berlapis, pohon kelapa, dan batu bertingkat bergaya Nias.
- Fase lari otomatis, zona take off, dan bar timing dengan zona CUKUP, BAGUS, PERFECT.
- Penilaian: PERFECT (+300 + 50 × combo, maks 200), BAGUS (+150 + 25 × combo, maks 100), CUKUP (+50); gagal kehilangan nyawa.
- Animasi lompatan parabola, pendaratan dengan debu dan glow, kegagalan menabrak batu lalu jatuh.
- Level tanpa batas: tinggi batu bertambah, kecepatan lari naik, zona take off menyempit.
- Tiga nyawa; overlay hasil dengan skor, level, rekor, dan **MAIN LAGI**.
- Rekor skor dan level tertinggi tersimpan lokal; pause/resume dan auto-pause.

### Fase 2

- Pilihan karakter.
- Mode harian dengan batu spesial.
- Efek suara penonton dan musik latar.

## 7. Aturan dan balancing

- Lebar dunia 760 satuan; batu di x=486–612; pelari mulai di x=72.
- Level 1: tinggi batu 88, zona take off 152 satuan, kecepatan 290 satuan/s.
- Setiap level: tinggi +10 (maks 238), zona −6,5 (min 76), kecepatan +11 (maks 420).
- Batas akurasi relatif terhadap setengah zona: PERFECT ≤ 0,34; BAGUS ≤ 0,68; CUKUP ≤ 1,0; di luar itu gagal.
- Menekan sebelum zona atau setelah melewati batas zona dianggap gagal; pelari yang mencapai batu tanpa melompat juga gagal.

## 8. UI / HUD

- HUD: `score` (**SKOR**), `lives` (**NYAWA**), `level` (**LEVEL**), `best` (**REKOR**).
- Bar timing di atas batu dan pita zona warna di tanah; teks kualitas melayang saat berhasil/gagal.
- Overlay hasil: skor, level, rekor skor/level, **MAIN LAGI**.

## 9. Visual dan audio

- Gradien langit indigo–magenta–oranye, matahari senja dengan glow, awan parallax, siluet bukit dan pohon kelapa.
- Batu bertingkat dengan garis batu, ornamen spiral, dan puncak menyala.
- Pelari prosedural dengan ikat kepala, animasi lari, dan jejak.
- Audio sintetis untuk lompatan, pendaratan, PERFECT, gagal, dan level naik.

## 10. Teknis

- Canvas 2D dengan transformasi dunia; skala mengikuti lebar panggung.
- State: `menu` → `playing` ↔ `paused` → `over`; fase internal: `run`, `jump`, `landed`, `crash`.
- Rekor: `classicGame.lompatBatuNeon.bestScore`, `classicGame.lompatBatuNeon.bestLevel`.
- Debug hook `window.__lompatDebug()` dengan helper `pressAt(kind)`, `setPx(value)`, `finish()`, `skipPhase()`, `restart()`.

## 11. Acceptance criteria

- [ ] Pelari berlari otomatis dan dapat melompat dengan Space, klik, ketuk, dan tombol LOMPAT.
- [ ] Penilaian PERFECT, BAGUS, CUKUP, dan gagal sesuai aturan zona.
- [ ] Combo dan skor bertambah dengan benar; level naik setelah pendaratan.
- [ ] Tiga nyawa habis memicu game over dan rekor tersimpan.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844; tombol mudah dijangkau.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Timing terasa tidak adil | Bar timing dan pita zona tampil jelas; kecepatan naik bertahap |
| Tombol sentuh menutupi karakter | Tombol ditempatkan di tengah bawah area tanah yang gelap |
| Reset mendadak setelah gagal | Animasi crash singkat sebelum mengulang level |

## 13. Milestone

1. **M1:** pelari, batu, lari, dan lompatan.
2. **M2:** zona timing, penilaian, skor, combo, dan nyawa.
3. **M3:** level, game over, rekor, pause, audio.
4. **M4:** tombol sentuh dan polish visual.

## 14. Di luar scope

- Multiplayer.
- Lisensi musik atau aset berhak cipta.
- Representasi sejarah yang mendalam.
