# PRD — Minesweeper Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `minesweeper-neon/`  
**Genre:** Puzzle logika  
**Platform:** Desktop + mobile  
**Durasi sesi:** 3–15 menit  
**Prioritas:** P1

## 1. Ringkasan

Minesweeper klasik dengan tampilan neon. Pemain membuka petak aman, menandai ranjau, dan menyelesaikan papan secepat mungkin tanpa meledak.

## 2. Tujuan

- Menambah game logika yang bisa dimainkan santai.
- Memberi variasi dari game berbasis refleks.
- Menyediakan tiga tingkat kesulitan dengan rekor waktu.

## 3. Target pemain

Pemain yang menyukai puzzle, termasuk pengguna desktop dan HP.

## 4. Core loop

1. Pilih tingkat kesulitan.
2. Buka petak pertama; dijamin aman.
3. Gunakan angka untuk menyimpulkan lokasi ranjau.
4. Tandai ranjau dan buka semua petak aman.
5. Catat waktu terbaik.

## 5. Kontrol

- **Desktop:**
  - Klik kiri: buka petak.
  - Klik kanan: pasang/lepas bendera.
  - Klik tengah atau klik kiri pada angka: chord (buka tetangga bila jumlah bendera sesuai) — fase 2.
  - `R`: papan baru dengan konfirmasi.
  - `P`/`Esc`: pause.
- **Sentuh:**
  - Ketuk: buka petak.
  - Tekan lama: pasang/lepas bendera.
  - Tombol mode **BUKA/BENDERA** sebagai alternatif yang lebih mudah diakses.

## 6. Scope MVP

### Wajib

- Tiga tingkat kesulitan:
  - **Mudah:** 9×9, 10 ranjau.
  - **Sedang:** 16×16, 40 ranjau.
  - **Sulit:** 16×30, 99 ranjau.
- Petak pertama selalu aman dan membuka area kosong.
- Bendera dengan penghitung sisa ranjau.
- Timer mulai pada klik pertama.
- Kondisi menang saat semua petak non-ranjau terbuka.
- Kondisi kalah saat ranjau terbuka; tampilkan semua ranjau.
- Rekor waktu per tingkat kesulitan di `localStorage`.
- Pause, papan baru, dan mute.
- Layout responsif; papan sulit bisa digeser atau diperkecil dengan tetap terbaca.

### Fase 2

- Chording.
- Mode tanpa tebakan (papan dijamin bisa diselesaikan dengan logika).
- Papan khusus dan daily challenge.
- Statistik jumlah permainan dan win rate.

## 7. Aturan dan balancing

- Jumlah ranjau sesuai tingkat kesulitan.
- Angka menunjukkan jumlah ranjau di delapan petak tetangga.
- Flood fill membuka petak kosong dan angka di tepinya.
- Bendera tidak memengaruhi kondisi menang; hanya petak aman yang harus terbuka.
- Timer berhenti saat menang atau kalah.
- Rekor hanya dicatat untuk kemenangan.
- Jangan menaruh ranjau pada petak pertama; setelah itu distribusi acak.

## 8. UI / HUD

- Header: sisa ranjau, timer, tombol papan baru, pause, mute.
- Pemilih kesulitan di overlay awal.
- Papan dengan petak yang jelas; angka memakai warna berbeda.
- Bendera dan ranjau memiliki bentuk berbeda, bukan hanya warna.
- Overlay menang menampilkan waktu dan rekor; overlay kalah menampilkan **COBA LAGI**.

## 9. Visual dan audio

- Latar gelap; petak tertutup abu-biru, petak terbuka lebih gelap.
- Angka 1–8 memakai palet neon yang kontras.
- Petak ranjau berdenyut merah saat kalah.
- Efek glow tipis pada bendera.
- Audio sintetis: buka petak, bendera, ledakan, menang.
- Hindari animasi berlebihan agar papan tetap mudah dibaca.

## 10. Teknis

- DOM grid lebih disukai untuk aksesibilitas dan event sentuh.
- Data papan: array dua dimensi berisi ranjau, jumlah tetangga, status terbuka/bendera.
- Flood fill iteratif untuk menghindari stack overflow.
- Timer memakai `performance.now()` dan dihentikan saat pause.
- Penyesuaian ukuran petak dengan CSS variable; papan sulit bisa memakai zoom/scroll dalam container.
- Rekor: `classicGame.minesweeper.bestEasy`, `.bestMedium`, `.bestHard`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Tiga tingkat kesulitan berfungsi dengan jumlah ranjau yang benar.
- [ ] Petak pertama selalu aman.
- [ ] Flood fill membuka area kosong dengan benar.
- [ ] Bendera bisa dipasang dan dilepas dengan mouse dan sentuh.
- [ ] Menang terdeteksi saat semua petak aman terbuka.
- [ ] Kalah terdeteksi saat ranjau terbuka dan semua ranjau ditampilkan.
- [ ] Timer akurat dan berhenti saat pause/menang/kalah.
- [ ] Rekor waktu tersimpan per kesulitan.
- [ ] Papan dapat dimainkan di desktop dan HP tanpa terpotong.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Tekan lama bentrok dengan scroll | `touch-action: none` pada papan; tombol mode bendera |
| Papan sulit tidak muat | Petak lebih kecil + scroll horizontal dalam container |
| Tebakan murni membuat frustrasi | Fase 2: mode tanpa tebakan |
| Timer tidak adil saat pause | Hentikan timer saat pause dan tab tidak aktif |

## 13. Milestone

1. **M1:** generator papan, reveal, flood fill, win/lose.
2. **M2:** bendera, timer, tiga kesulitan, rekor.
3. **M3:** UI neon, sentuh, pause, audio, responsif.
4. **M4:** chording, polish, pengujian.

## 14. Di luar scope

- Multiplayer.
- Papan buatan pengguna.
- Deteksi otomatis semua tebakan.
