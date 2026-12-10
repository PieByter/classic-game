# Batik Pattern

Puzzle menyusun kembali pola batik original yang dibuat secara prosedural. Tukar dua potongan hingga pola kembali utuh.

## Kontrol

- **Desktop:** klik potongan pertama lalu potongan kedua untuk menukar; klik kanan atau tombol **HINT** untuk petunjuk; `R` acak ulang; `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk dua potongan; tombol hint dan pratinjau di bagian bawah.

## Fitur

- **12 level** dengan tiga ukuran grid: 3×3 (level 1–4), 4×4 (level 5–8), dan 5×5 (level 9–12).
- Empat motif original terinspirasi bentuk tradisional: parang, kawung, mega mendung, dan ceplok; seluruhnya digambar ulang secara geometris, bukan salinan karya berhak cipta.
- Pola dihasilkan dengan canvas + seed per level, lalu dipotong menjadi ubin melalui `background-position`.
- Mekanik tukar dua potongan; pengacakan dijamin tidak langsung selesai.
- Penghitung langkah dan waktu (timer mulai pada pertukaran pertama).
- **Hint** terbatas 3 per percobaan; menyorot satu potongan yang salah.
- **Pratinjau** menampilkan pola tujuan selama 1,8 detik.
- Progres level terbuka berurutan dan tersimpan.
- Rekor langkah dan waktu terbaik per level.
- Animasi tukar, efek pola utuh, audio sintetis.
- Level selesai membuka level berikutnya; tombol **LEVEL BERIKUTNYA** atau **ULANGI** pada overlay hasil.
- Pause menghentikan timer; auto-pause saat tab tidak terlihat.

## Rekor

- `classicGame.batikPattern.progress` menyimpan level tertinggi yang terbuka.
- `classicGame.batikPattern.level.<n>.bestMoves`
- `classicGame.batikPattern.level.<n>.bestTime`
- `classicGame.batikPattern.muted`

## Catatan motif

Motif dibuat original dengan pendekatan geometris: garis diagonal berulang, kelopak kawung, lengkung awan bertingkat, dan roset ceplok. Tidak ada gambar atau karya batik tertentu yang disalin.
