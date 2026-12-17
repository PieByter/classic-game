# PRD — Sudoku Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `sudoku-neon/`  
**Genre:** Puzzle logika  
**Platform:** Desktop + mobile  
**Durasi sesi:** 3–10 menit  
**Prioritas:** P2

## 1. Ringkasan

Sudoku 9×9 dengan generator puzzle bersolusi unik untuk tiga tingkat kesulitan: Mudah, Sedang, dan Sulit. Pemain mengisi sel kosong dengan angka 1–9 tanpa pengulangan pada baris, kolom, dan kotak 3×3, dibantu mode catatan, hint, undo, dan timer.

## 2. Tujuan

- Menghadirkan puzzle Sudoku lengkap dengan pengalaman yang nyaman di desktop dan HP.
- Menyediakan generator puzzle baru yang cepat dan dijamin bersolusi unik.
- Menambah variasi puzzle logika di koleksi.

## 3. Target pemain

Pemain kasus yang menyukai puzzle logika dan pengguna HP.

## 4. Core loop

1. Pilih tingkat kesulitan.
2. Pilih sel kosong dan isi angka, atau tandai kemungkinan dengan mode catatan.
3. Gunakan hint atau undo bila perlu.
4. Selesaikan seluruh papan untuk mencatat waktu terbaik.

## 5. Kontrol

- **Desktop:** panah pindah sel; `1`–`9` mengisi; `Backspace`/`Delete` menghapus; `N` mode catatan; `H` hint; `U` undo; `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk sel lalu ketuk angka pada numpad layar; tombol **NOTES**, **HAPUS**, **HINT**, dan **UNDO**.

## 6. Scope MVP

### Wajib

- Generator Sudoku dengan backtracking berbitmask dan penghitung solusi; puzzle dijamin memiliki tepat satu solusi.
- Tiga tingkat kesulitan: Mudah (40 petunjuk), Sedang (32 petunjuk), Sulit (27 petunjuk). Waktu pembuatan di bawah 1 detik.
- Papan DOM 9×9 dengan garis kotak 3×3 tebal, sel terpilih, sorotan baris/kolom/kotak, sorotan angka sama, dan penanda konflik.
- Angka bawaan tidak dapat diubah; isian salah dihitung sebagai kesalahan.
- Mode catatan dengan angka kecil 1–9 di dalam sel; catatan pada peer otomatis dibersihkan saat angka benar diisi.
- Hint maksimal 3 per puzzle; mengisi sel kosong dengan jawaban benar.
- Undo untuk isian, hapus, catatan, dan hint.
- Timer mulai saat interaksi pertama; berhenti ketika pause atau selesai.
- Rekor waktu terbaik per kesulitan; overlay hasil dengan waktu, rekor, **MAIN LAGI**, dan **PILIH LEVEL**.

### Fase 2

- Highlight angka yang salah setelah beberapa detik.
- Statistik jumlah puzzle selesai per kesulitan.
- Mode harian.

## 7. Aturan dan balancing

- Papan 9×9; setiap baris, kolom, dan kotak 3×3 berisi angka 1–9 tanpa pengulangan.
- Kesulitan ditentukan oleh jumlah petunjuk puzzle: 40 / 32 / 27.
- Hint mengurangi jatah dari 3 menjadi 0.
- Rekor waktu disimpan dalam milidetik; hanya waktu terkecil yang disimpan.
- Waktu tidak berjalan saat pause dan saat overlay menu/hasil tampil.

## 8. UI / HUD

- HUD: `level` (**LEVEL** nama kesulitan), `time` (**WAKTU** m:ss), `wrong` (**SALAH**), `hint` (**HINT** sisa).
- Badge di atas papan menampilkan tingkat dan jumlah petunjuk.
- Numpad 1–9 + HAPUS (2 baris × 5 kolom) dan toolbar NOTES / HINT / UNDO.
- Overlay menu: pilihan kesulitan dan rekor tingkat terpilih.
- Overlay hasil: tingkat, waktu, jumlah kesalahan, hint terpakai, rekor, tombol **MAIN LAGI** dan **PILIH LEVEL**.

## 9. Visual dan audio

- Latar gelap neon biru; papan dengan garis kotak 3×3 tebal, sel terpilih bercahaya, konflik merah.
- Angka bawaan putih kebiruan, isian pemain emas, konflik merah.
- Animasi pop saat mengisi dan kilau hijau saat hint.
- Audio sintetis untuk ketuk sel, isi benar/salah, hint, selesai, dan rekor.

## 10. Teknis

- HTML, CSS, JavaScript vanilla; papan DOM 81 sel dengan struktur tetap untuk performa.
- Generator: grid penuh acak + penghapusan sel satu per satu dengan pemeriksaan solusi unik (batas hitung 2).
- State: `menu` → `playing` ↔ `paused` → `over`.
- Rekor: `classicGame.sudokuNeon.bestTimeEasy`, `.bestTimeMedium`, `.bestTimeHard`.
- Debug hook `window.__sudokuDebug()` dengan properti state/difficulty/time/mistakes/hintLeft/solved/solution/puzzle/clues/lastGenMs dan helper `select`, `enter`, `erase`, `notes`, `hint`, `undo`, `solve`, `setTime`, `newPuzzle`.

## 11. Acceptance criteria

- [ ] Puzzle yang dihasilkan memiliki solusi unik untuk ketiga kesulitan dan dibuat < 1 detik.
- [ ] Sel dapat dipilih dengan klik/ketuk dan panah; angka dapat diisi lewat keyboard dan numpad layar.
- [ ] Konflik dan kesalahan ditandai; angka bawaan tidak dapat diubah.
- [ ] Mode catatan, hint (maks 3), undo, dan hapus berfungsi.
- [ ] Timer berhenti saat pause dan selesai; waktu terbaik tersimpan per kesulitan.
- [ ] Overlay hasil menampilkan tombol **MAIN LAGI** dan **PILIH LEVEL**.
- [ ] Layout rapi di 1280×900 dan 390×844 tanpa scroll; tombol mudah dijangkau.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Generator lambat untuk puzzle sulit | Solver berbitmask dengan MRV; target petunjuk dibatasi 27 |
| Papan terlalu kecil di HP | Ukuran papan dihitung dari ruang tersisa; numpad dan toolbar di bawah papan |
| Statistik ganda | Timer dihentikan sekali saat selesai; state `over` mencegah finish kedua |

## 13. Milestone

1. **M1:** generator dan solver solusi unik.
2. **M2:** papan DOM, seleksi, input angka, konflik, dan timer.
3. **M3:** catatan, hint, undo, kesulitan, rekor, dan overlay.
4. **M4:** responsivitas HP dan polish visual.

## 14. Di luar scope

- Multiplayer.
- Varian Sudoku (diagonal, killer, dll.).
- Aset berlisensi.
