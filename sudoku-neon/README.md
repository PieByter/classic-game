# Sudoku Neon

Sudoku 9×9 dengan generator puzzle bersolusi unik dan tiga tingkat kesulitan. Isi setiap baris, kolom, dan kotak 3×3 dengan angka 1–9 tanpa pengulangan.

## Kontrol

- **Desktop:** panah untuk pindah sel; `1`–`9` mengisi; `Backspace`/`Delete` menghapus; `N` mode catatan; `H` hint; `U` undo; `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk sel lalu ketuk angka pada numpad; tombol **NOTES**, **HAPUS**, **HINT**, dan **UNDO**.

## Fitur

- Generator puzzle dengan solusi unik untuk **Mudah**, **Sedang**, dan **Sulit** (dibuat < 1 detik).
- Sorotan baris, kolom, dan angka sama; konflik ditandai merah.
- Angka bawaan (given) tidak bisa diubah.
- Mode catatan (pencil) dengan angka kecil di sel.
- Hint maksimal 3 per puzzle; mengisi sel kosong dengan jawaban benar.
- Undo untuk isian, hapus, dan catatan.
- Timer berhenti saat pause dan selesai; rekor waktu terbaik per kesulitan.
- Overlay hasil dengan waktu, rekor, **MAIN LAGI**, dan **PILIH LEVEL**.

## Rekor

- `classicGame.sudokuNeon.bestTimeEasy`
- `classicGame.sudokuNeon.bestTimeMedium`
- `classicGame.sudokuNeon.bestTimeHard`
- `classicGame.sudokuNeon.muted`

Nilai rekor dalam milidetik; hanya waktu terkecil yang disimpan.

## Debug

`window.__sudokuDebug()` mengembalikan `{ state, difficulty, time, mistakes, hintLeft, solved, solution, puzzle, clues, lastGenMs }`. Properti yang sama tersedia langsung (mis. `__sudokuDebug.state`). Helper pengujian: `select(i)`, `enter(n)`, `erase()`, `notes()`, `hint()`, `solve()`, `setTime(ms)`, `newPuzzle(diff)`.
