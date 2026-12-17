# Slingshot Neon

Katapel fisika 2D orisinal. Tarik proyektil ke belakang, bidik lintasan, lalu lepas untuk meruntuhkan struktur balok dan menghancurkan semua target dengan jumlah proyektil terbatas di enam level.

## Kontrol

- **Desktop:** klik dan seret proyektil ke belakang lalu lepas untuk menembak; panah kiri/kanan mengatur sudut; tahan `Space` untuk mengisi kekuatan lalu lepas untuk menembak; `R` ulang level; `P`/`Esc` pause; `M` mute.
- **Sentuh:** seret proyektil ke belakang lalu lepas.

## Fitur

- Enam level struktur handcrafted dengan material kayu, batu, dan kaca yang berbeda ketahanannya.
- Proyektil dengan gravitasi, pantulan, dan batas kecepatan; garis bidik dan pratinjau lintasan tampil saat membidik.
- Balok dapat runtuh dan menghantam target; target hancur saat terkena impact yang cukup.
- Skor: balok hancur, target hancur, dan bonus sisa proyektil saat level selesai.
- Level selesai membuka level berikutnya; proyektil habis saat target masih ada berarti game over.
- Rekor skor dan level tertinggi tersimpan lokal.

## Rekor

- `classicGame.slingshotNeon.bestScore`
- `classicGame.slingshotNeon.bestLevel`
- `classicGame.slingshotNeon.muted`

## Debug

`window.__slingshotDebug()` menyediakan snapshot state, level, skor, sisa proyektil, target, dan balok untuk pengujian.
