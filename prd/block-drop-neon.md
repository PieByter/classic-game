# PRD — Block Drop Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `block-drop-neon/`  
**Genre:** Puzzle blok jatuh  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–10 menit  
**Prioritas:** P2

## 1. Ringkasan

Puzzle blok jatuh orisinal dengan papan 10×20 dan tujuh jenis blok neon. Pemain menyusun blok menjadi baris penuh untuk menghapusnya, bertahan selama mungkin, dan mengejar skor serta rekor baris.

## 2. Tujuan

- Menghadirkan gameplay blok jatuh klasik dengan identitas visual neon ungu.
- Menambah game sesi panjang dengan kontrol presisi di keyboard dan sentuh.
- Melengkapi variasi koleksi arcade dengan game puzzle berbasis refleks dan perencanaan.

## 3. Target pemain

Pemain kasual yang menyukai puzzle blok, pengguna desktop, dan pengguna HP.

## 4. Core loop

1. Blok baru muncul di puncak papan.
2. Geser, putar, tahan, atau jatuhkan blok.
3. Isi baris penuh untuk menghapus baris dan menambah skor.
4. Level naik setiap 10 baris sehingga gravitasi makin cepat.
5. Game berakhir saat blok baru tidak muat di area spawn.

## 5. Kontrol

- **Desktop:** `A`/`D` atau panah kiri/kanan geser; `S`/panah bawah soft drop; `Space` hard drop; `W`/panah atas/`X` rotasi searah jarum jam; `Z` rotasi balik; `C`/`Shift` hold; `R` ulang; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **KIRI**, **KANAN**, **ROTASI**, **TURUN**, **DROP**, **HOLD** minimal 44×44 px di bawah papan. Tahan KIRI/KANAN untuk auto-repeat dan TURUN untuk soft drop berkelanjutan.
- Auto-repeat horizontal memakai DAS 150 ms dan ARR 45 ms.
- Pause menghentikan gravitasi, lock delay, dan input berulang; auto-pause saat tab tidak aktif.

## 6. Scope MVP

### Wajib

- Papan terlihat 10×20.
- Tujuh jenis blok dengan warna neon berbeda.
- 7-bag randomizer, antrean NEXT 5 blok, dan satu slot HOLD.
- Ghost piece dan rotasi dua arah dengan wall kick sederhana.
- Lock delay singkat 450 ms dengan batas reset.
- Gravitasi bertingkat; level naik setiap 10 baris.
- Skor baris, combo, soft drop, dan hard drop.
- Game over saat blok baru tidak muat di spawn.
- Pause/resume, overlay mulai, pause, hasil, dan restart.
- Rekor skor/baris tersimpan lokal.
- Layout responsif desktop 1280×900 dan HP 390×844.

### Fase 2

- Tema warna papan tambahan.
- Mode tantangan dengan target baris.
- Efek partikel saat quad clear.
- Statistik jumlah quad dan combo terbaik.

## 7. Aturan dan balancing

- Ukuran papan 10 kolom × 20 baris.
- Spawn di baris atas papan; game over bila sel spawn terisi.
- 7-bag: setiap kantong berisi ketujuh jenis blok yang diacak.
- Lock delay 450 ms; reset lock delay maksimal 15 kali per blok.
- Soft drop 40 ms per sel; hard drop langsung ke dasar.
- Gravitasi level 1 = 1000 ms; interval dikali 0,84 per level, minimum 70 ms.
- Level = `floor(baris / 10) + 1`.
- Skor baris: single 100, double 300, triple 500, quad 800, dikali level saat baris dihapus.
- Combo: clear pertama dalam rangkaian bernilai combo 0; clear berikutnya memberi 50 × combo × level. Combo reset saat blok terkunci tanpa clear.
- Soft drop +1 poin per sel; hard drop +2 poin per sel.
- HOLD hanya sekali per blok sampai blok berikutnya terkunci.

## 8. UI / HUD

- Statistik HUD: `score` (**SKOR**), `lines` (**BARIS**, accent-cyan), `level` (**LEVEL**, accent-mint), `best` (**REKOR**).
- Panel kiri: HOLD, combo aktif, dan daftar kontrol desktop.
- Panel kanan: NEXT lima blok.
- Papan di tengah dengan ghost piece dan kilatan baris saat clear.
- Teks melayang untuk nama clear dan bonus combo.
- Overlay awal: judul, penjelasan singkat, tombol **MULAI**.
- Overlay pause: skor, baris, level, tombol **LANJUT**.
- Overlay hasil: skor, baris, level, rekor, tombol **MAIN LAGI**.
- Status footer: `SIAP`, `MAIN`, `PAUSE`, `SELESAI`.

## 9. Visual dan audio

- Latar gelap #04070d dengan papan berbingkai ungu neon (#b388ff).
- Tujuh warna blok: cyan, biru, oranye, emas, mint, ungu, pink.
- Sel blok bergaya kaca neon dengan highlight dan glow halus.
- Ghost piece berupa garis putus-putus dengan warna blok.
- Audio sintetis: geser, rotasi, kunci, hard drop, clear, level naik, game over.
- Hormati `prefers-reduced-motion` untuk animasi.

## 10. Teknis

- HTML, CSS, dan JavaScript vanilla; render papan memakai DOM grid 10×20.
- Ukuran sel dihitung dari ruang panggung agar papan selalu muat tanpa scroll.
- State machine: `menu` → `playing` ↔ `paused` → `over`.
- Loop `requestAnimationFrame` menjalankan gravitasi, DAS, soft drop, dan lock delay; simulasi berhenti saat pause.
- Rotasi memakai matriks 4 arah per jenis blok dan daftar wall kick sederhana.
- Rekor: `classicGame.blockDropNeon.bestScore`, `classicGame.blockDropNeon.bestLines`; mute: `classicGame.blockDropNeon.muted`.
- Debug hook `window.__blockDropDebug` menyediakan state, papan, blok aktif, antrean, hold, skor, baris, level, combo, timer, serta helper `start`, `pause`, `resume`, `tick`, `move`, `rotate`, `softDrop`, `hardDrop`, `holdPiece`, `lockNow`, `setBoard`, `setActive`, `setQueue`, `setHold`, dan `spawn`.

## 11. Acceptance criteria

- [ ] Papan 10×20 tampil dan blok bergerak dengan keyboard serta tombol sentuh.
- [ ] Tujuh jenis blok muncul dengan 7-bag, NEXT 5, dan HOLD satu blok.
- [ ] Ghost piece, rotasi dua arah, wall kick, dan lock delay berfungsi.
- [ ] Baris terhapus dan skor mengikuti aturan single/double/triple/quad, combo, soft drop, dan hard drop.
- [ ] Level naik setiap 10 baris dan gravitasi bertambah cepat.
- [ ] Game over terjadi saat blok baru tidak muat di spawn.
- [ ] Pause menghentikan gravitasi dan lock delay; resume serta auto-pause berfungsi.
- [ ] Overlay hasil menampilkan skor, baris, level, rekor, dan tombol **MAIN LAGI**.
- [ ] Rekor tersimpan pada key yang ditentukan.
- [ ] Layout rapi di 1280×900 dan 390×844 tanpa scroll horizontal; tombol sentuh minimal 44 px.
- [ ] Tidak ada istilah atau aset merek game blok komersial.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Papan terlalu kecil di HP | Ukuran sel dihitung dari ruang tersisa; panel atas/bawah ringkas |
| Tombol sentuh menutupi papan | Tombol ditempatkan di baris terpisah di bawah papan |
| Input berulang tertinggal saat pause | Semua flag input dilepas saat pause, game over, dan blur |
| Blok terkunci terlalu cepat | Lock delay 450 ms dan reset terbatas saat geser/putar |

## 13. Milestone

1. **M1:** papan DOM, blok aktif, rotasi, gravitasi, dan kontrol keyboard.
2. **M2:** 7-bag, NEXT, HOLD, ghost, lock delay, dan skor.
3. **M3:** level, combo, game over, pause, rekor, dan audio.
4. **M4:** tombol sentuh, responsivitas 390×844, dan polish visual.

## 14. Di luar scope

- Multiplayer online.
- Leaderboard daring.
- Editor blok atau level.
- Aset, musik, atau nama berlisensi.
