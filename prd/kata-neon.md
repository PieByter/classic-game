# PRD — Kata Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `kata-neon/`  
**Genre:** Tebak kata  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit  
**Prioritas:** P2

## 1. Ringkasan

Tebak kata bahasa Indonesia lima huruf dalam enam percobaan. Tersedia mode **Harian** (satu kata deterministik per tanggal) dan mode **Bebas** (kata acak tanpa batas). Umpan balik warna menunjukkan posisi huruf, dengan statistik, streak, dan distribusi tebakan yang tersimpan lokal.

## 2. Tujuan

- Menambah game kata ringan dengan sesi singkat dan alasan untuk kembali setiap hari.
- Memanfaatkan kamus bahasa Indonesia orisinal tanpa aset pihak ketiga.
- Melengkapi kategori Puzzle dengan genre tebak kata.

## 3. Target pemain

Pemain kasual, pengguna HP, dan pencinta puzzle kata.

## 4. Core loop

1. Pilih mode Harian atau Bebas.
2. Ketik lima huruf lalu kirim sebagai tebakan.
3. Warna hijau = huruf benar posisi benar; kuning = ada di kata tapi posisi salah; abu = tidak ada.
4. Enam percobaan untuk menebak kata; statistik dan streak diperbarui.

## 5. Kontrol

- **Desktop:** keyboard huruf A–Z (termasuk `M` saat bermain), `Enter` untuk mengirim, `Backspace` menghapus; `P`/`Esc` pause; `M` di menu/pause atau tombol suara HUD untuk mute.
- **Sentuh:** keyboard QWERTY on-screen dengan tombol lebar ENTER dan HAPUS.
- Warna tombol keyboard mengikuti status terbaik per huruf.

## 6. Scope MVP

### Wajib

- Kamus kata Indonesia lima huruf: lebih dari 120 kata jawaban dan lebih dari 250 kata valid; semua jawaban ada di daftar validasi.
- Dua mode: Harian deterministik dari tanggal lokal dan Bebas acak.
- Enam percobaan, validasi kamus, penanganan huruf duplikat yang benar.
- Warna hijau/kuning/abu pada tile dan keyboard, animasi flip dan shake.
- Mode Harian menyimpan progres dan hasil hari itu; tidak menghitung statistik ganda saat dibuka ulang.
- Statistik: dimainkan, menang, streak, streak terbaik, distribusi 1–6 tebakan.
- Pause/resume, overlay hasil, tombol MAIN LAGI dan PILIH MODE.

### Fase 2

- Kategori kata (benda, kata kerja, daerah).
- Mode tantangan waktu.
- Berbagi hasil harian.

## 7. Aturan dan balancing

- Panjang kata selalu 5 huruf A–Z, uppercase.
- Tebakan tidak valid menampilkan toast "KATA TIDAK ADA DI KAMUS" dan tidak mengurangi percobaan.
- Evaluasi: hijau dulu, lalu kuning berbasis sisa kemunculan huruf di jawaban.
- Menang menambah `streak` dan `maxStreak`; kalah mereset `streak`.
- Distribusi mencatat jumlah tebakan saat menang.

## 8. UI / HUD

- HUD: `mode` (**MODE** Harian/Bebas), `try` (**COBAAN** 0/6), `streak` (**STREAK**), `best` (**TERBAIK**).
- Papan 6×5 tile dengan animasi flip/pop; keyboard QWERTY tiga baris.
- Overlay menu: pilihan mode, statistik, distribusi, rekor, tombol mulai.
- Overlay hasil: kata jawaban, jumlah tebakan, statistik, tombol lanjut dan **PILIH MODE**.

## 9. Visual dan audio

- Latar gelap neon dengan aksen mint; tile hijau/kuning/abu yang kontras.
- Audio sintetis untuk ketukan huruf, kirim, flip tile, menang, dan kalah.

## 10. Teknis

- HTML, CSS, JavaScript vanilla; papan dan keyboard berbasis DOM.
- Ukuran tile dihitung dari ruang panggung agar muat di 1280×900 dan 390×844.
- Rekor: `classicGame.kataNeon.stats`, `classicGame.kataNeon.bestStreak`, `classicGame.kataNeon.daily`.
- Debug hook `window.__kataDebug()` dengan properti state/mode/word/guesses/row/stats/dailyResult dan helper `guess`, `type`, `press`, `newGame`, `menu`, `resetStats`.

## 11. Acceptance criteria

- [ ] Semua kata jawaban dan kata validasi tepat 5 huruf A–Z; jumlah memenuhi minimum.
- [ ] Tebakan valid dinilai benar termasuk kasus huruf duplikat.
- [ ] Tebakan di luar kamus ditolak dengan umpan balik.
- [ ] Mode Harian deterministik per tanggal dan hasil tersimpan; buka ulang tidak menggandakan statistik.
- [ ] Mode Bebas dapat dimainkan berulang dengan streak yang benar.
- [ ] Statistik, distribusi, rekor, dan progres tersimpan di localStorage.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di desktop dan HP tanpa scroll halaman.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Kata tidak dikenal pengguna | Pilih kata umum; tolak kata asing dengan jelas |
| Statistik ganda di mode Harian | Tandai `done` dan pulihkan papan dari simpanan |
| Keyboard fisik tidak merespons setelah klik tombol | Tombol layar di-blur otomatis setelah dipakai |

## 13. Milestone

1. **M1:** kamus dan logika penilaian huruf.
2. **M2:** papan, keyboard, animasi, dan alur menang/kalah.
3. **M3:** mode Harian, statistik, penyimpanan, dan overlay.
4. **M4:** responsivitas HP dan polish visual.

## 14. Di luar scope

- Multiplayer online.
- Kamus bahasa daerah.
- Aset atau nama merek game tebak kata komersial.
