# Balap Neon 3D

Balapan tiga lap di sirkuit neon malam. Lewati enam checkpoint, kembali ke garis finis, dan catat lap terbaik serta total tercepat.

## Kontrol

- **Desktop:** `W`/panah atas gas, `S`/panah bawah rem, `A`/`D` atau panah kiri/kanan belok, `R` reset ke checkpoint terakhir, `P`/`Esc` pause, `M` mute.
- **Sentuh:** joystick untuk kemudi, tombol **GAS** dan **REM** di kanan bawah, tombol reset.

## Fitur

- Sirkuit 3D dengan gapura checkpoint gold dan minimap.
- Tiga lap per sesi; checkpoint harus dilewati berurutan.
- Fisika sederhana: akselerasi, rem, belok, dan batas kecepatan.
- Timer lap dan total, HUD lap/waktu/lap terbaik.
- Reset ke checkpoint terakhir tanpa menghentikan sesi.
- Efek neon, fog, lampu sirkuit, dan audio sintetis.
- Pause, mute, overlay mulai/pause/hasil, dan auto-pause saat tab tidak terlihat.
- Rekor lap terbaik dan total balapan tersimpan.

## Rekor

- `classicGame.balapNeon.bestLap`
- `classicGame.balapNeon.bestTotal`
- `classicGame.balapNeon.muted`

## Catatan teknis

- Memakai Three.js lokal dari `../shared/vendor/three.min.js`.
- Canvas WebGL penuh dengan renderer ACES tone mapping agar warna neon tetap stabil.
