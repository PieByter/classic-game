# Gasing Neon

Adu gasing top-down di arena lingkaran neon. Kunci kekuatan lemparan, boost ke arah lawan, dan menangkan pertandingan best of 3 ronde. Lawan makin kuat di setiap ronde.

## Kontrol

- **Desktop:** `Space`, klik mouse, atau `Enter` untuk mengunci lemparan saat meter berada di zona emas, lalu untuk boost saat pertarungan. Tahan untuk boost berulang. `R` ulang match; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol aksi besar di bawah arena (LEMPAR / BOOST / LANJUT) atau ketuk arena.

## Cara main

1. **Fase lemparan:** meter bergerak bolak-balik. Tekan saat penanda di zona emas untuk kekuatan dan akurasi terbaik.
2. **Fase pertarungan:** gasing berputar dan spin berkurang seiring waktu. Tekan aksi untuk boost ke arah lawan; boost menguras spin dan punya cooldown.
3. Tabrakan memberi knockback dan mengurangi spin lawan. Gasing yang keluar arena atau spin-nya habis kalah ronde.
4. Jika waktu ronde (20 detik) habis, gasing dengan spin lebih banyak menang.
5. Menang 2 ronde lebih dulu memenangkan match. Skor bertambah tiap ronde menang plus bonus sisa spin; kemenangan match menambah total kemenangan.

## Rekor

- `classicGame.gasingNeon.bestScore`
- `classicGame.gasingNeon.bestWins`
- `classicGame.gasingNeon.muted`

## Debug

`window.__gasingDebug()` mengembalikan snapshot state, ronde, fase, spin pemain/AI, skor, dan rekor. Helper pengujian tersedia lewat properti fungsi pada objek debug yang sama.
