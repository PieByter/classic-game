# PRD — Panjat Pinang Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `panjat-pinang-neon/`  
**Genre:** Mashing / timing arcade  
**Platform:** Desktop + mobile  
**Durasi sesi:** 45 detik per percobaan  
**Prioritas:** P2

## 1. Ringkasan

Game panjat pinang orisinal bergaya neon. Pemain memanjat tiang licin setinggi 100 meter dengan menekan dua tangan secara bergantian, menjaga meter LICIN, dan melewati gerbang timing untuk mempertahankan cengkeraman. Hadiah tergantung di beberapa ketinggian dan menjadi bonus skor.

## 2. Tujuan

- Menghadirkan permainan tradisi panjat pinang sebagai game arcade cepat.
- Memadukan mashing berirama dengan timing gate yang adil.
- Menambah variasi sesi pendek dengan alasan jelas untuk mencoba lagi.

## 3. Target pemain

Pemain kasual desktop dan pengguna HP; semua usia.

## 4. Core loop

1. Tekan KIRI dan KANAN bergantian untuk menaiki tiang.
2. Jaga tempo agar meter LICIN tidak penuh.
3. Saat gerbang muncul, tekan CEKAM di zona hijau.
4. Raih hadiah di 25 m, 50 m, 75 m, dan puncak 100 m.
5. Capai puncak sebelum waktu habis, lalu lihat rincian skor dan rekor.

## 5. Kontrol

- **Desktop:** `A`/`←` tangan kiri, `D`/`→` tangan kanan, `Space` CEKAM; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol KIRI, KANAN (minimal 60 px), dan CEKAM di bawah panggung; tap sisi kiri/kanan panggung juga memanjat.
- Tidak ada hover; tombol memakai pointerdown agar responsif.

## 6. Scope MVP

### Wajib

- Tiang 0–100 m dengan kamera vertikal yang mengikuti pendaki.
- Karakter orisinal dengan dua tangan dan highlight tangan berikutnya.
- Tekanan bergantian menaikkan 1 m; salah sisi atau terlalu cepat menambah LICIN.
- Meter LICIN penuh memicu slip 10 m; posisi tidak pernah di bawah 0.
- Empat gerbang timing (20/40/60/80 m) dengan zona hijau dan penanda bergerak.
- Hadiah di 25/50/75/100 m dengan bonus skor.
- Batas waktu 45 detik; puncak memberi bonus puncak dan bonus waktu.
- HUD skor, tinggi, waktu, rekor; overlay mulai, pause, hasil, restart.
- Rekor tersimpan; pause otomatis saat tab tidak aktif.
- Layout responsif desktop 1280×900 dan HP 390×844.

### Fase 2

- Mode dua pemain bergiliran.
- Tiang dengan tema daerah lain.
- Hadiah acak dan bonus combo.

## 7. Aturan dan balancing awal

- Waktu awal 45 detik; tidak ada penambahan waktu.
- Setiap tekanan bergantian yang benar menaikkan 1 m.
- Interval tekanan < 0,095 detik dianggap terlalu cepat: +16 LICIN tanpa kenaikan.
- Interval 0,095–0,14 detik: +1 m dan +4 LICIN.
- Interval ≥ 0,14 detik: +1 m dan −2 LICIN.
- Tekanan sisi yang sama: +22 LICIN tanpa kenaikan.
- LICIN turun alami 3,5 per detik saat tidak di gerbang; penuh = slip 10 m.
- Gerbang: penanda bolak-balik dengan kecepatan 0,8 bar/detik; zona hijau 32% lebar bar; batas 2,4 detik (dua kesempatan).
- Gagal gerbang: turun 10 m, −2 detik, +12 LICIN (maksimum 96).
- Hadiah: 25 m +100, 50 m +200, 75 m +300, 100 m +500.
- Skor akhir = tinggi + bonus hadiah + bonus puncak 300 + sisa waktu × 25 (hanya jika menang).
- Rekor skor dan tinggi tertinggi disimpan.

## 8. UI / HUD

- HUD: `SKOR`, `TINGGI`, `WAKTU` (bar), `REKOR`.
- Kanvas: meter LICIN kiri atas, rel ketinggian kiri, penanda gerbang, kartu hadiah di kanan tiang, label tangan berikutnya di atas karakter.
- Overlay awal: penjelasan singkat dan kontrol.
- Overlay pause: ringkasan tinggi/skor/waktu.
- Overlay hasil: skor, tinggi, hadiah, bonus, rekor, tombol **MAIN LAGI**.

## 9. Visual dan audio

- Langit senja neon dengan matahari, bintang, awan, dan parallax ketinggian.
- Tiang kayu bertekstur dengan kilau licin yang bergerak; berubah memerah saat LICIN tinggi.
- Siluet penonton, rumah, dan pohon palem di bawah; bendera dan umbul-umbul di puncak.
- Karakter orisinal dengan kaos bergaris, ikat kepala, dan dua tangan.
- Partikel keringat, kilau, dan konfeti hadiah.
- Audio sintetis: tekanan, salah tangan, slip, gerbang, hadiah, menang, waktu habis.
- Efek getar dikurangi saat `prefers-reduced-motion`.

## 10. Teknis

- Canvas 2D, IIFE, tanpa dependensi; shell dari `shared/arcade.js`.
- Waktu dan gerbang berbasis delta time, bukan frame.
- Kamera vertikal mengikuti ketinggian dengan clamp 8–88 m.
- Posisi tidak pernah negatif; slip memakai animasi jatuh singkat.
- Rekor: `classicGame.panjatPinangNeon.bestScore`, `.bestHeight`, `.muted`.
- Debug: `window.__panjatDebug` (snapshot + helper `reachTop`, `timeout`, `restart`, `setHeight`, `setTimeLeft`, `gate`).
- Pause/resume menghentikan timer, gerbang, dan input.

## 11. Acceptance criteria

- [ ] Overlay awal tampil dan tombol MULAI berfungsi.
- [ ] A/D bergantian menaikkan tinggi; salah tangan dan terlalu cepat menambah LICIN.
- [ ] Meter LICIN penuh dan gerbang gagal memicu slip tanpa turun di bawah 0.
- [ ] Gerbang timing muncul di 20/40/60/80 m dan bisa sukses/gagal.
- [ ] Hadiah memberi bonus; puncak memicu menang dan bonus waktu.
- [ ] Waktu habis memicu overlay hasil; MAIN LAGI mengulang.
- [ ] Pause/resume dan auto-pause berfungsi.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Layout rapi di desktop dan HP, tombol tidak menutupi karakter.
- [ ] Tidak ada error console dan tidak ada aset eksternal.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Mashing tanpa berpikir | Penalti tempo dan salah tangan |
| Gerbang terlalu sulit | Zona hijau lebar, dua kesempatan, penanda jelas |
| Timer terlalu ketat | 45 detik dan bonus waktu |
| Tombol menutupi karakter | Kamera menempatkan pendaki di area atas tombol |
| Layar HP sempit | Tata letak tombol fleksibel dan kanvas responsif |

## 13. Milestone

1. **M1:** tiang, kamera, karakter, tekanan bergantian.
2. **M2:** LICIN, slip, hadiah, skor.
3. **M3:** gerbang timing, waktu, menang/kalah.
4. **M4:** HUD, overlay, audio, sentuh, balancing, polish.

## 14. Di luar scope

- Multiplayer online.
- Fisika panjat realistis.
- Aset atau merek berhak cipta.
