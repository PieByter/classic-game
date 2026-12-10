# Sliding Puzzle Neon

Puzzle geser angka dengan papan 3×3 dan 4×4. Susun angka 1 sampai ubin terakhir, sisakan ruang kosong di kanan bawah.

## Kontrol

- **Desktop:** klik ubin yang bersebelahan dengan ruang kosong; panah menggeser ubin ke arah panah; `R` acak ulang dengan konfirmasi; `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk ubin atau usap papan ke arah pergeseran.

## Fitur

- Mode 3×3 (8 ubin) dan 4×4 (15 ubin), mode angka neon sebagai mode utama.
- Pengacakan dilakukan dengan ratusan gerakan valid dari posisi selesai, sehingga selalu bisa diselesaikan dan tidak langsung selesai.
- Animasi pergeseran halus 120 ms dengan input singkat yang terkunci agar state tetap konsisten.
- Penghitung langkah dan waktu; timer mulai pada gerakan pertama.
- Tombol **PRATINJAU** menampilkan susunan tujuan selama 1,8 detik.
- Rekor langkah dan waktu per ukuran papan.
- Pause menghentikan timer; auto-pause saat tab tidak terlihat.
- Overlay mulai, pause, dan selesai; tombol pilih ukuran dari layar pause/hasil.
- Efek audio sintetis untuk geser, tombol, dan penyelesaian.

## Rekor

- `classicGame.slidingPuzzle.bestMoves3`
- `classicGame.slidingPuzzle.bestTime3`
- `classicGame.slidingPuzzle.bestMoves4`
- `classicGame.slidingPuzzle.bestTime4`
- `classicGame.slidingPuzzle.muted`
