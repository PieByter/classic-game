# PRD — Sliding Puzzle Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `sliding-puzzle-neon/`  
**Genre:** Puzzle geser  
**Platform:** Desktop + mobile  
**Durasi sesi:** 2–8 menit  
**Prioritas:** P2

## 1. Ringkasan

Puzzle geser 3×3 dan 4×4. Pemain memindahkan ubin ke ruang kosong hingga gambar atau urutan angka tersusun benar. Versi awal memakai angka neon; fase 2 menambahkan mode gambar prosedural.

## 2. Tujuan

- Menambah game logika yang tenang dan bisa dimainkan berulang.
- Memberi variasi dari puzzle berbasis grid lain seperti 2048 dan Minesweeper.
- Memanfaatkan animasi CSS yang ringan.

## 3. Target pemain

Pemain kasual yang menyukai puzzle dan tantangan singkat.

## 4. Core loop

1. Lihat posisi ubin dan ruang kosong.
2. Geser ubin yang bersebelahan dengan ruang kosong.
3. Susun angka/gambar sesuai urutan.
4. Selesaikan dengan langkah dan waktu minimal.

## 5. Kontrol

- **Desktop:** klik ubin yang bersebelahan dengan ruang kosong; panah menggerakkan ubin ke ruang kosong; `R` acak ulang dengan konfirmasi; `P` pause.
- **Sentuh:** ketuk ubin; usap ke arah pergeseran sebagai alternatif.
- Hanya ubin yang berbatasan langsung dengan ruang kosong yang bisa digeser.

## 6. Scope MVP

### Wajib

- Mode 3×3 dan 4×4.
- Mode angka neon sebagai mode utama.
- Pengacakan yang dijamin bisa diselesaikan.
- Penghitung langkah dan waktu.
- Rekor langkah dan waktu per ukuran.
- Tombol pratinjau gambar/urutan tujuan.
- Animasi pergeseran 100–150 ms.
- Pause, mute, restart, dan overlay selesai.
- Dukungan mouse, sentuh, keyboard, dan layout responsif.

### Fase 2

- Mode gambar prosedural bertema neon/kota.
- Tingkat 5×5.
- Mode tantangan dengan batas langkah.
- Simpan progres puzzle yang belum selesai.
- Pilihan pola batik sebagai gambar.

## 7. Aturan dan balancing

- Papan 3×3 memiliki 8 ubin + 1 ruang kosong; 4×4 memiliki 15 + 1.
- Tujuan mode angka: ubin 1..n berurutan dari kiri atas, ruang kosong di kanan bawah.
- Pengacakan dilakukan dengan serangkaian gerakan acak valid dari posisi selesai, lalu dipastikan tidak langsung selesai.
- Langkah dihitung setiap kali ubin bergeser.
- Timer mulai pada gerakan pertama.
- Tidak ada batas waktu; pemain boleh berpikir.
- Rekor hanya dicatat saat puzzle selesai.

## 8. UI / HUD

- Header: ukuran papan, langkah, waktu, rekor, pause, mute.
- Papan di tengah dengan ubin besar dan jelas.
- Tombol pratinjau menampilkan urutan/gambar tujuan.
- Overlay awal: pilih 3×3 atau 4×4.
- Overlay selesai: langkah, waktu, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Ubin gelap dengan angka/garis neon; ruang kosong lebih gelap.
- Angka besar dan kontras; jangan hanya mengandalkan warna.
- Animasi geser memakai `transform: translate()`.
- Latar dengan grid tipis dan glow lembut.
- Audio sintetis: geser, selesai, tombol.
- Mode gambar fase 2 memakai seni prosedural orisinal, bukan gambar berhak cipta.

## 10. Teknis

- DOM + CSS grid dengan posisi absolut per ubin.
- State berupa array urutan ubin dan indeks ruang kosong.
- Validasi pengacakan dengan memeriksa inversi atau simulasi solvability.
- Animasi transform; input dikunci selama animasi.
- Timer memakai `performance.now()` dan berhenti saat pause/selesai.
- Rekor: `classicGame.slidingPuzzle.bestMoves3`, `.bestTime3`, `.bestMoves4`, `.bestTime4`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Mode 3×3 dan 4×4 berfungsi.
- [ ] Hanya ubin bersebelahan yang bisa digeser.
- [ ] Pengacakan selalu bisa diselesaikan dan tidak langsung selesai.
- [ ] Langkah dan waktu dihitung benar.
- [ ] Kondisi selesai terdeteksi dan overlay muncul.
- [ ] Pratinjau tujuan berfungsi.
- [ ] Rekor langkah dan waktu tersimpan per ukuran.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.
- [ ] Animasi geser halus dan input tidak menyebabkan state rusak.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Puzzle tidak bisa diselesaikan | Acak dengan gerakan valid dari kondisi selesai |
| Ubin terlihat sama | Angka besar, kontras tinggi, dan pola bentuk |
| Animasi dan state tidak sinkron | Update state dulu, lalu animasi; kunci input |
| Layar HP sempit | Papan berbasis `min(90vw, 70vh)` |

## 13. Milestone

1. **M1:** papan, ubin, ruang kosong, pergeseran, validasi.
2. **M2:** pengacakan solvable, langkah, waktu, selesai.
3. **M3:** HUD, rekor, pratinjau, audio, pause, keyboard/sentuh.
4. **M4:** mode gambar, polish, pengujian.

## 14. Di luar scope

- Multiplayer.
- Unggah gambar pengguna.
- Leaderboard online.
