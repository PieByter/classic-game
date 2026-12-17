# Bomber Neon

Labirin bom neon orisinal di atas grid 13 × 11. Jelajahi labirin, hancurkan peti, kumpulkan power-up, dan habiskan semua musuh dengan ledakan silang sebelum nyawamu habis.

## Kontrol

- **Desktop:** `WASD` atau panah untuk bergerak; `Space` untuk memasang bom; `P`/`Esc` pause; `R` ulang; `M` mute.
- **Sentuh:** D-pad di kiri bawah untuk bergerak (tahan untuk jalan terus) dan tombol **BOM** besar di kanan bawah.

## Cara main

- Pemain mulai di pojok kiri atas. Dinding batas dan pilar tidak bisa hancur; peti bisa dihancurkan.
- Bom meledak setelah ±2,2 detik dengan radius awal 2 tile membentuk silang. Ledakan menghancurkan peti, memicu bom lain (rantai), dan membunuh musuh (+200 poin).
- Jika pemain terkena ledakan atau tersentuh musuh, nyawa berkurang satu. Pemain muncul kembali di titik awal dengan kebal sementara ±1,8 detik. Nyawa habis → game over.
- Peti memberi +10 poin. Di balik sebagian peti tersembunyi power-up: **api+** (radius ledakan), **bom+** (jumlah bom aktif), dan **kecepatan+**.
- Semua musuh habis → bonus skor dan level baru dengan musuh serta peti lebih banyak. Jumlah musuh = 2 + level (maksimal 5).
- Tiga nyawa di awal. Skor dan level tertinggi tersimpan otomatis.

## Fitur

- Grid 13 × 11 dengan pilar tetap, peti acak, area spawn aman, dan musuh yang muncul jauh dari pemain.
- Ledakan silang dengan rantai bom dan efek partikel, getaran layar, serta audio sintetis.
- Musuh dengan AI sederhana: menyusuri koridor, berbelok acak di persimpangan, dan sesekali mendekati pemain.
- Pause menghentikan seluruh timer dan fisika; auto-pause saat tab tidak aktif.
- Layout responsif untuk desktop dan HP.

## Rekor

- `classicGame.bomberNeon.bestScore`
- `classicGame.bomberNeon.bestLevel`
- `classicGame.bomberNeon.muted`
