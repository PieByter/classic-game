# PRD — Batik Pattern

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `batik-pattern/`  
**Genre:** Puzzle pola  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–8 menit  
**Prioritas:** P2

## 1. Ringkasan

Pemain menyusun kembali potongan pola batik yang diacak. Setiap level menampilkan grid potongan; tukar dua potongan hingga pola kembali utuh. Semua motif dibuat original dengan inspirasi bentuk tradisional, bukan menyalin karya berhak cipta.

## 2. Tujuan

- Menambah game puzzle bernuansa budaya Indonesia.
- Memberi pengalaman yang tenang dan visual.
- Menjadi game "showcase" untuk seni prosedural.

## 3. Target pemain

Pemain kasual, penggemar puzzle, dan pengguna yang menyukai visual batik.

## 4. Core loop

1. Pilih level.
2. Lihat pola yang teracak.
3. Tukar dua potongan.
4. Lengkapi pola dengan langkah sesedikit mungkin.
5. Lihat hasil, hint, dan rekor.

## 5. Kontrol

- **Desktop:** klik potongan pertama, lalu potongan kedua untuk menukar; klik kanan atau tombol **HINT** untuk petunjuk; `P` pause; `R` acak ulang.
- **Sentuh:** ketuk dua potongan untuk menukar; tombol hint dan pause di HUD.
- Tidak ada drag-and-drop wajib di MVP.

## 6. Scope MVP

### Wajib

- Dua belas level dengan pola original bertema batik.
- Tiga tingkat ukuran grid: 3×3, 4×4, dan 5×5.
- Mekanik tukar dua potongan.
- Penghitung langkah dan waktu.
- Tombol hint terbatas (3 per level) yang menyorot satu potongan yang salah.
- Pratinjau pola tujuan.
- Progres level dan rekor langkah tersimpan.
- Animasi tukar dan efek selesai.
- Pause, mute, overlay selesai, dan restart.
- Dukungan mouse, sentuh, dan layout responsif.

### Fase 2

- Mode rotasi potongan (0/90/180/270 derajat).
- Level buatan pengguna dari pola yang tersedia.
- Mode santai tanpa penghitung langkah.
- Galeri pola yang sudah diselesaikan.
- Mode pola batik yang lebih kompleks.

## 7. Aturan dan balancing

- Pola dibuat dari grid sel; setiap sel memiliki warna dan motif.
- Potongan diacak dengan pertukaran acak, lalu dipastikan tidak langsung selesai.
- Menukar dua potongan dihitung satu langkah.
- Hint menyorot satu potongan yang posisinya salah; tidak langsung menyelesaikannya.
- Level selesai bila semua potongan berada di posisi benar.
- Tidak ada batas waktu; timer hanya untuk statistik.
- Rekor per level: langkah paling sedikit dan waktu tercepat.
- Tingkat kesulitan naik lewat ukuran grid dan jumlah motif serupa.

## 8. UI / HUD

- Header: level, langkah, waktu, hint tersisa, pause, mute.
- Papan pola di tengah dengan potongan yang jelas.
- Tombol pratinjau menampilkan pola tujuan selama ditekan.
- Overlay pemilihan level dengan status selesai/terkunci.
- Overlay selesai: langkah, waktu, rekor, **LEVEL BERIKUTNYA** dan **ULANGI**.
- Gunakan label dan bentuk, bukan hanya warna, untuk membedakan potongan.

## 9. Visual dan audio

- Palet neon hangat dengan aksen batik: parang, kawung, dan mega mendung yang digayakan ulang secara original.
- Pola digambar secara prosedural dengan canvas/SVG agar tajam di semua ukuran.
- Latar gelap dengan tekstur kain halus.
- Animasi tukar singkat dan efek glow saat selesai.
- Audio sintetis: tukar, hint, selesai.
- Hindari menyalin motif atau karya batik tertentu secara persis; gunakan interpretasi geometris original.

## 10. Teknis

- Canvas 2D atau DOM/SVG; SVG lebih baik untuk pola tajam dan aksesibilitas.
- Data level berisi pola, ukuran grid, dan seed.
- Render potongan dari pola yang sama dengan offset; bukan gambar terpisah.
- Validasi selesai dengan membandingkan indeks potongan.
- Simpan progres dan rekor di `localStorage`.
- Rekor: `classicGame.batikPattern.level.<n>.bestMoves`, `.bestTime`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Dua belas level bisa dimainkan dan diselesaikan.
- [ ] Tukar dua potongan berfungsi dengan mouse dan sentuh.
- [ ] Pola acak tidak langsung selesai.
- [ ] Hint menyorot potongan yang salah dan mengurangi jatah.
- [ ] Pratinjau pola tujuan berfungsi.
- [ ] Langkah dan waktu dihitung benar.
- [ ] Progres level dan rekor tersimpan.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.
- [ ] Pola tajam dan mudah dibedakan di HP.
- [ ] Motif dibuat original, bukan salinan karya berhak cipta.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Pola sulit dibedakan | Variasi bentuk dan warna; hint terbatas |
| Motif dianggap menyalin | Gunakan interpretasi geometris original dan dokumentasikan sumber inspirasi |
| Layar HP sempit | Grid responsif dan potongan besar |
| Replay rendah | Dua belas level, rekor langkah/waktu, mode rotasi di fase 2 |

## 13. Milestone

1. **M1:** satu pola, grid, tukar, deteksi selesai.
2. **M2:** pengacakan, langkah, waktu, hint, pratinjau.
3. **M3:** dua belas level, progres, rekor, HUD, audio.
4. **M4:** polish visual dan pengujian aksesibilitas.

## 14. Di luar scope

- Unggah gambar pengguna.
- Multiplayer.
- Klaim sebagai reproduksi motif tradisional tertentu.
- Leaderboard online.
