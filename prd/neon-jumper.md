# PRD — Neon Jumper

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `neon-jumper/`  
**Genre:** Platform vertikal  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–4 menit  
**Prioritas:** P2

## 1. Ringkasan

Platformer vertikal auto-bounce orisinal. Karakter neon memantul otomatis di platform; pemain menggerakkannya kiri-kanan untuk naik setinggi mungkin, mengumpulkan orb energi, dan menghindari jatuh dari layar.

## 2. Tujuan

- Menambah game platform refleks dengan kontrol sederhana dan sesi singkat.
- Memanfaatkan variasi platform (bergerak, rapuh, pegas) untuk variasi gameplay.
- Menyediakan pengalaman seru di desktop dan HP.

## 3. Target pemain

Pemain kasual pengguna desktop dan HP.

## 4. Core loop

1. Karakter memantul otomatis di platform.
2. Gerakkan kiri-kanan untuk mendarat di platform berikutnya.
3. Kumpulkan orb energi dan manfaatkan pegas emas.
4. Naik setinggi mungkin sebelum jatuh di bawah layar.

## 5. Kontrol

- **Desktop:** `A`/`D` atau panah kiri/kanan; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol ◀ ▶ besar di kiri/kanan bawah, atau tahan sisi kiri/kanan layar.
- Layar membungkus kiri-kanan.

## 6. Scope MVP

### Wajib

- Fisika lompatan otomatis dengan gravitasi, kecepatan horizontal, dan pembungkusan layar.
- Empat jenis platform: normal (mint), bergerak horizontal (cyan), rapuh setelah dipijak (oranye), dan pegas boost (emas).
- Generator platform prosedural tanpa akhir dengan kesulitan meningkat (jarak, lebar, proporsi tipe).
- Orb energi bonus +25 poin dengan peluang muncul di atas platform.
- Kamera hanya naik; jatuh di bawah layar = game over.
- Skor = tinggi dalam meter + poin orb; rekor skor dan tinggi tersimpan.
- Pause/resume, auto-pause, overlay mulai/pause/hasil, restart.

### Fase 2

- Musuh atau rintangan bergerak.
- Tema latar tambahan.
- Misi harian.

## 7. Aturan dan balancing

- Skala dunia: lebar 400 satuan, 1 meter = 25 satuan, gravitasi 1500 satuan/s².
- Lompatan normal 570 satuan/s (tinggi ±108 satuan); pegas 880 satuan/s.
- Kecepatan gerak horizontal maksimum 270 satuan/s dengan akselerasi 2100 satuan/s².
- Jarak antar platform 64–94 satuan sehingga selalu terjangkau; lebar menyusut dari ±88 menjadi ±50 satuan.
- Kesulitan maksimum tercapai di sekitar 140 m.

## 8. UI / HUD

- HUD: `score` (**SKOR**), `height` (**TINGGI** m), `best` (**REKOR**).
- Indikator ketinggian di kanan atas playfield.
- Tombol ◀ ▶ on-screen (min 64 px).
- Overlay hasil: skor, tinggi, jumlah orb, rekor skor/tinggi, **MAIN LAGI**.

## 9. Visual dan audio

- Latar gradien gelap dengan bintang parallax dan siluet kota di bawah.
- Playfield neon dengan garis tepi bercahaya; platform bergaya kaca neon; karakter bulat bercahaya dengan mata dan jejak.
- Partikel saat memantul, memecahkan platform rapuh, dan mengambil orb.
- Audio sintetis untuk lompatan, pegas, orb, dan game over.

## 10. Teknis

- Canvas 2D; loop `requestAnimationFrame` dengan dt dibatasi 0,033 detik.
- State: `menu` → `playing` ↔ `paused` → `over`.
- Rekor: `classicGame.neonJumper.bestScore`, `classicGame.neonJumper.bestHeight`.
- Debug hook `window.__jumperDebug()` dengan helper `restart`, `fall`, `climbTo(meters)`, `setInput(dir)`.

## 11. Acceptance criteria

- [ ] Karakter memantul otomatis dan dapat digerakkan kiri-kanan dengan keyboard dan tombol sentuh.
- [ ] Layar membungkus kiri-kanan dengan mulus.
- [ ] Keempat jenis platform berfungsi sesuai perilakunya.
- [ ] Orb terkumpul dan menambah skor; tinggi bertambah sesuai ketinggian.
- [ ] Jatuh di bawah layar memicu game over dan rekor tersimpan.
- [ ] Pause, resume, restart, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Platform tidak terjangkau | Jarak maksimum 94 satuan di bawah tinggi lompatan minimum |
| Pemain jatuh terlalu cepat | Kamera hanya naik dan platform lebar di awal |
| Platform rapuh beruntun | Tidak boleh ada dua platform rapuh berturut-turut |

## 13. Milestone

1. **M1:** fisika lompat, gerak horizontal, dan kamera.
2. **M2:** generator platform, tipe platform, orb.
3. **M3:** skor, game over, rekor, pause, audio.
4. **M4:** tombol sentuh, parallax, dan polish visual.

## 14. Di luar scope

- Multiplayer.
- Editor level.
- Aset atau nama merek game platform komersial.
