# Minesweeper Neon

Minesweeper klasik dengan tampilan neon. Tiga tingkat kesulitan, petak pertama selalu aman, dan rekor waktu tersimpan per tingkat.

## Kontrol

- **Desktop:** klik kiri membuka petak; klik kanan memasang bendera; `R` papan baru; `P` pause; `M` mute.
- **HP:** ketuk untuk membuka; tekan lama untuk bendera; tombol **MODE** untuk berganti antara buka dan bendera.

## Tingkat kesulitan

- **Mudah:** 9×9, 10 ranjau.
- **Sedang:** 16×16, 40 ranjau.
- **Sulit:** 16×30, 99 ranjau.

## Rekor

- `classicGame.minesweeper.bestEasy`
- `classicGame.minesweeper.bestMedium`
- `classicGame.minesweeper.bestHard`

## Riwayat permainan

Tombol **RIWAYAT** di kiri bawah papan (atau tombol riwayat pada overlay awal/pause/hasil) membuka arsip hasil permainan.

- Mencatat hasil **MENANG** dan **MELEDAK** beserta tingkat kesulitan, waktu, dan tanggal.
- Menampilkan total permainan, jumlah menang, dan win rate.
- Menyimpan maksimal 30 hasil terakhir di `classicGame.minesweeper.history`.
- Riwayat bisa dihapus lewat tombol **HAPUS** di panel riwayat.
- Selama panel riwayat terbuka, timer permainan dihentikan sementara.

