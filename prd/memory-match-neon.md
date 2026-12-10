# PRD — Memory Match Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `memory-match-neon/`  
**Genre:** Memori / kasual  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–4 menit  
**Prioritas:** P2

## 1. Ringkasan

Cari pasangan kartu dengan tema neon. Pemain membuka dua kartu per giliran; jika simbolnya sama, kartu tetap terbuka. Selesaikan papan dengan langkah dan waktu sesedikit mungkin.

## 2. Tujuan

- Menambah game santai tanpa tekanan waktu yang tinggi.
- Memberi variasi visual dan tempo di koleksi.
- Menjadi game yang mudah dimainkan semua usia.

## 3. Target pemain

Anak-anak, keluarga, dan pemain kasual.

## 4. Core loop

1. Buka dua kartu.
2. Ingat posisi simbol.
3. Cocokkan pasangan.
4. Selesaikan semua pasangan.
5. Lihat langkah, waktu, dan rekor.

## 5. Kontrol

- **Desktop:** klik kartu; `R` restart; `P` pause.
- **Sentuh:** ketuk kartu.
- Navigasi keyboard opsional: panah untuk memilih kartu, `Enter`/`Space` membuka.

## 6. Scope MVP

### Wajib

- Dua tingkat kesulitan:
  - **Santai:** 4×4, 8 pasangan.
  - **Tantangan:** 4×5, 10 pasangan.
- Simbol neon original: lingkaran, segitiga, belah ketupat, bintang, gelombang, dll.
- Animasi balik kartu 3D (CSS transform).
- Penghitung langkah dan waktu.
- Rekor langkah dan waktu per tingkat kesulitan.
- Efek cocok/tidak cocok yang jelas.
- Pause, mute, restart, dan overlay selesai.
- Dukungan mouse, sentuh, dan layout responsif.

### Fase 2

- Tingkat 6×6.
- Tema simbol Indonesia (batik, candi, bajaj) yang digambar sendiri.
- Mode tanpa batas waktu.
- "Perfect memory" reward untuk penyelesaian tanpa kesalahan.

## 7. Aturan dan balancing

- Semua kartu tertutup pada awal permainan.
- Dua kartu dibuka per giliran; jika cocok, tetap terbuka; jika tidak, tertutup setelah 0,8 detik.
- Input dikunci selama animasi penutupan.
- Langkah dihitung per dua kartu yang dibuka.
- Timer mulai pada kartu pertama dan berhenti saat selesai.
- Rekor disimpan untuk langkah dan waktu terbaik.
- Acak posisi kartu setiap permainan baru.

## 8. UI / HUD

- Header: langkah, waktu, rekor, pause, mute.
- Papan di tengah dengan kartu yang sama ukuran.
- Overlay awal: pilih tingkat kesulitan dan mulai.
- Overlay selesai: langkah, waktu, rekor, **MAIN LAGI**.
- Animasi dan warna tidak boleh mengurangi keterbacaan simbol.

## 9. Visual dan audio

- Kartu tertutup berwarna gelap dengan pola neon halus.
- Kartu terbuka menampilkan simbol dengan glow.
- Kartu cocok berdenyut singkat dan tetap terbuka.
- Latar gelap dengan grid tipis.
- Audio sintetis: balik kartu, cocok, salah, selesai.
- Hindari efek flip yang terlalu lambat agar permainan tetap cepat.

## 10. Teknis

- DOM + CSS lebih disukai untuk animasi kartu dan aksesibilitas.
- State: daftar kartu, status terbuka/cocok, langkah, waktu.
- Gunakan `transform: rotateY()` dengan `backface-visibility: hidden`.
- Timer memakai `performance.now()`; pause menghentikan timer.
- Papan diskalakan dengan CSS grid dan `clamp()`.
- Rekor: `classicGame.memoryMatch.bestMovesEasy`, `.bestTimeEasy`, `.bestMovesHard`, `.bestTimeHard`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Dua tingkat kesulitan tampil dan berfungsi.
- [ ] Kartu bisa dibuka dengan mouse dan sentuh.
- [ ] Dua kartu dibandingkan dengan benar.
- [ ] Kartu cocok tetap terbuka; yang salah tertutup.
- [ ] Langkah dan waktu dihitung benar.
- [ ] Input terkunci selama animasi penutupan.
- [ ] Kondisi selesai terdeteksi.
- [ ] Rekor langkah dan waktu tersimpan per tingkat.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.
- [ ] Simbol mudah dibedakan juga oleh pengguna buta warna.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Simbol sulit dibedakan | Gunakan bentuk berbeda, bukan hanya warna |
| Animasi flip lambat | Durasi 150–220 ms dan input terkunci |
| Papan tidak muat di HP | Grid 4 kolom dan kartu responsif |
| Replay rendah | Dua tingkat dan rekor langkah/waktu |

## 13. Milestone

1. **M1:** grid, kartu, flip, pencocokan.
2. **M2:** langkah, waktu, selesai, restart.
3. **M3:** HUD, rekor, audio, pause, tingkat kesulitan.
4. **M4:** polish animasi dan aksesibilitas.

## 14. Di luar scope

- Multiplayer.
- Gambar eksternal.
- Leaderboard online.
