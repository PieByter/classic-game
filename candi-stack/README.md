# Candi Stack

Susun balok batu menjadi candi setinggi mungkin. Balok bergerak ke kiri dan kanan; jatuhkan tepat di atas balok sebelumnya.

## Kontrol

- **Desktop:** klik kiri, `Space`, atau `Enter` untuk menjatuhkan balok; `P`/`Esc` pause; `R` ulang; `M` mute.
- **Sentuh:** ketuk di mana saja pada area permainan.

## Fitur

- Balok bergerak dengan kecepatan yang naik 3% setiap tingkat.
- Deteksi tumpuan AABB: bagian yang tidak bertumpu terpotong dan jatuh sebagai pecahan.
- **Perfect** bila selisih pusat kurang dari 0,18 unit: balok tidak menyusut dan mendapat bonus 50 poin.
- Skor 10 poin per tingkat ditambah bonus perfect.
- Kamera naik mengikuti menara dengan parallax latar.
- Latar malam neon dengan bulan, siluet candi, pepohonan, bintang, dan kabut.
- Partikel debu, pecahan batu, getaran layar, dan audio sintetis.
- Pause, mute, overlay mulai/selesai, dan restart.
- Rekor tinggi dan skor tersimpan.

## Rekor

- `classicGame.candiStack.bestHeight`
- `classicGame.candiStack.bestScore`
- `classicGame.candiStack.muted`
