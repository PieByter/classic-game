# Kelereng Neon

Fisika kelereng top-down di arena lingkaran neon. Tembak kelereng sasaran keluar dari ring emas dengan jatah tembakan terbatas. Setiap level menambah target dan mengecilkan ring sasaran.

## Kontrol

- **Desktop:** panah kiri/kanan memutar bidikan; tahan `Space` untuk mengisi power, lepas untuk menembak. Bisa juga tarik-lepas dengan mouse (slingshot). `P`/`Esc` pause; `M` mute.
- **Sentuh:** tarik dari area mana pun di arena ke arah berlawanan bidikan, lalu lepas untuk menembak.

## Cara main

1. Kelereng penembak mulai di titik awal dekat tepi bawah arena, di luar ring sasaran.
2. Tarik mundur (pull-back) untuk membidik dan mengisi power. Garis bidik, pratinjau lintasan, dan indikator power tampil di layar.
3. Kelereng sasaran yang keluar dari ring sasaran bernilai +100. Beberapa sasaran dalam satu tembakan mendapat bonus combo.
4. Tunggu semua kelereng berhenti. Jika penembak berhenti di dalam ring sasaran, tembakan berikutnya dimulai dari posisi itu; jika di luar ring, penembak kembali ke titik awal.
5. Semua sasaran keluar = level selesai. Sisa tembakan dikonversi menjadi bonus 100 poin per tembakan, lalu level naik dengan sasaran lebih banyak dan ring lebih kecil.
6. Jatah tembakan habis saat sasaran masih tersisa = permainan selesai.

## Level

- Level 1 dimulai dengan 5 kelereng sasaran dan jatah 6 tembakan.
- Setiap level menambah 1 sasaran hingga maksimal 10, dan radius ring sasaran mengecil hingga batas minimum.
- Jatah tembakan level 3 dan seterusnya adalah 5.

## Rekor

- `classicGame.kelerengNeon.bestScore`
- `classicGame.kelerengNeon.bestLevel`
- `classicGame.kelerengNeon.muted`
