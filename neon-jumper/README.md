# Neon Jumper

Platformer vertikal auto-bounce orisinal. Karakter neon memantul otomatis di platform; gerakkan kiri-kanan untuk naik setinggi mungkin, kumpulkan orb energi, dan jangan sampai jatuh di bawah layar. Layar membungkus kiri-kanan.

## Kontrol

- **Desktop:** `A`/`D` atau panah kiri/kanan untuk bergerak; `P`/`Esc` pause; `M` mute.
- **Sentuh:** tombol **◀** dan **▶** besar di kiri/kanan bawah, atau tahan sisi kiri/kanan layar.

## Jenis platform

- **Hijau (normal):** memantulkan seperti biasa.
- **Cyan (bergerak):** bergeser horizontal bolak-balik membungkus layar.
- **Oranye (rapuh):** memantulkan sekali lalu pecah dan jatuh.
- **Emas (pegas):** melompatkan karakter jauh lebih tinggi.

## Fitur

- Generator platform prosedural tanpa akhir; jarak, lebar, dan proporsi platform bergerak/rapuh meningkat seiring ketinggian.
- Orb energi bonus +25 poin muncul di atas sebagian platform.
- Kamera hanya naik; jatuh di bawah layar mengakhiri permainan.
- Skor = tinggi (meter) + poin orb. Rekor skor dan tinggi terbaik tersimpan.
- Pause menghentikan fisika; auto-pause saat tab tidak aktif.

## Rekor

- `classicGame.neonJumper.bestScore`
- `classicGame.neonJumper.bestHeight`
- `classicGame.neonJumper.muted`

## Debug

`window.__jumperDebug()` mengembalikan snapshot state, skor, tinggi, orb, posisi pemain, jumlah platform, kamera, dan rekor. Helper pengujian: `restart()`, `fall()`, `climbTo(meters)`, `setInput(dir)`.
