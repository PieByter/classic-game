# Crossy Neon

Seberangi jalan raya dan sungai prosedural bergaya grid-hop orisinal. Setiap lajur yang berhasil dilewati menambah skor. Jangan tertabrak kendaraan, tenggelam di sungai, atau terbawa arus keluar layar.

## Kontrol

- **Desktop:** panah atau `WASD` untuk melompat maju, mundur, kiri, dan kanan. `P`/`Esc` pause; `M` mute.
- **Sentuh:** usap ke arah lompatan, atau ketuk untuk melompat maju.

## Fitur

- Dunia prosedural tanpa akhir: rumput aman, jalan raya dengan mobil dan truk neon, serta sungai dengan log bergerak.
- Setiap lajur punya kecepatan, arah, panjang kendaraan, dan kerapatan yang bervariasi; kesulitan meningkat seiring jarak.
- Pemain menumpang log di sungai; jika log membawa pemain keluar layar, permainan berakhir.
- Kamera mengikuti pemain dengan halus dan hanya bergerak ke atas.
- Skor = lajur terjauh yang dicapai; rekor tersimpan lokal.
- Pause menghentikan pergerakan kendaraan dan log; auto-pause saat tab tidak aktif.

## Rekor

- `classicGame.crossyNeon.bestScore`
- `classicGame.crossyNeon.muted`

## Debug

`window.__crossyDebug()` mengembalikan snapshot state, skor, lajur, posisi pemain, jumlah lajur, dan rekor. Helper pengujian: `advance(n)`, `hit()`, `drown()`, `drift()`, `restart()`, `rowsSample(from, count)`.
