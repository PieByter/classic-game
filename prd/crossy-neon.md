# PRD — Crossy Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `crossy-neon/`  
**Genre:** Seberang jalan (grid-hop)  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit  
**Prioritas:** P2

## 1. Ringkasan

Game seberang jalan bergaya grid-hop orisinal. Pemain melompati jalan raya yang ramai dan menumpang log di sungai untuk mencapai lajur setinggi mungkin. Sekali tertabrak, tenggelam, atau terbawa arus, permainan berakhir.

## 2. Tujuan

- Menghadirkan game arcade refleks dengan dunia prosedural tanpa akhir.
- Menambah variasi kontrol swipe/tap yang nyaman di HP.
- Melengkapi kategori Arcade dengan game skor berbasis lajur.

## 3. Target pemain

Pemain kasual dan pengguna HP yang menyukai sesi singkat.

## 4. Core loop

1. Lompat maju, mundur, kiri, atau kanan satu sel.
2. Hindari kendaraan di jalan raya dan tumpangi log di sungai.
3. Kumpulkan lajur baru untuk menaikkan skor.
4. Hindari tabrakan, air, dan arus yang membawa keluar layar.

## 5. Kontrol

- **Desktop:** panah atau `WASD` untuk melompat; `P`/`Esc` pause; `M` mute.
- **Sentuh:** usap ke arah lompatan atau ketuk untuk melompat maju.
- Input saat lompatan di-buffer singkat agar gerakan beruntun terasa responsif.

## 6. Scope MVP

### Wajib

- Grid 9 kolom dengan dunia prosedural tanpa akhir: rumput aman tiap 5 baris, jalan raya, dan sungai.
- Jalan raya dengan mobil/truk bergerak: kecepatan, arah, panjang, dan kerapatan bervariasi; celah selalu cukup untuk dilewati.
- Sungai dengan log bergerak; pemain menumpang log dan terbawa arus; log membawa keluar layar berarti game over.
- Kesulitan meningkat seiring jarak (kecepatan, kerapatan, panjang kendaraan).
- Kamera mengikuti pemain secara halus dan hanya bergerak ke atas.
- Skor = lajur terjauh; rekor tersimpan lokal.
- Pause/resume, auto-pause, overlay mulai/pause/hasil, restart.

### Fase 2

- Variasi lingkungan (jalur kereta, kawanan, danau).
- Karakter yang dapat dipilih.
- Misi harian.

## 7. Aturan dan balancing

- Pemain bergerak per sel dengan durasi lompatan 0,115 detik.
- Tabrakan kendaraan memakai irisan horizontal dengan margin toleransi 0,18 sel.
- Di sungai, pemain harus berada di atas log saat mendarat; jika tidak, tenggelam.
- Batas dunia horizontal 0–8; pemain terbawa log di luar −0,75..8,25 dianggap hanyut.
- Milestone setiap 5 lajur memberi bunyi dan pembaruan HUD.

## 8. UI / HUD

- HUD: `score` (**SKOR**), `row` (**LAJUR**), `best` (**REKOR**).
- Tip kontrol desktop/sentuh di bagian bawah panggung.
- Overlay hasil sesuai penyebab: **TERTABRAK**, **TENGGELAM**, atau **TERBAWA ARUS**, dengan skor, rekor, dan **MAIN LAGI**.

## 9. Visual dan audio

- Latar gelap neon; rumput hijau gelap, jalan abu kebiruan dengan marka putus-putus, sungai biru dengan garis ombak.
- Kendaraan dan log ber-glow; karakter neon kuning orisinal dengan mata dan kaki.
- Audio sintetis untuk lompatan, milestone, dan kegagalan.

## 10. Teknis

- Canvas 2D; loop `requestAnimationFrame` dengan dt dibatasi 0,05 detik.
- State: `menu` → `playing` ↔ `paused` → `over`.
- Rekor: `classicGame.crossyNeon.bestScore`.
- Debug hook `window.__crossyDebug()` dengan helper `advance`, `hit`, `drown`, `drift`, `restart`, `rowsSample`.

## 11. Acceptance criteria

- [ ] Pemain bergerak dengan keyboard, swipe, dan tap.
- [ ] Jalan raya dan sungai prosedural selalu memiliki celah yang bisa dilewati.
- [ ] Tabrakan, tenggelam, dan hanyut memicu game over dengan pesan yang sesuai.
- [ ] Pemain dapat menumpang log dan terbawa pergerakannya.
- [ ] Kamera mengikuti ke atas dan skor bertambah sesuai lajur terjauh.
- [ ] Rekor tersimpan, pause/resume/restart berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Baris mustahil dilewati | Jarak celah minimum dan kecepatan dibatasi |
| Kontrol swipe kurang responsif | Ambang 20 px, buffer lompatan, dan tap = maju |
| Log terlalu jarang di sungai | Jumlah dan celah log dihitung dari periode wrap |

## 13. Milestone

1. **M1:** grid, pemain, lompatan, dan kamera.
2. **M2:** generator jalan dan sungai dengan pergerakan.
3. **M3:** tabrakan, game over, skor, rekor, audio.
4. **M4:** swipe, tap, dan polish visual.

## 14. Di luar scope

- Multiplayer.
- Editor lajur.
- Aset atau nama merek game seberang jalan komersial.
