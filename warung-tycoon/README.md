# Warung Tycoon

Kelola warung makan malam di kota neon. Layani pelanggan, masak pesanan, kumpulkan uang dan tip, lalu belanja stok serta tingkatkan warung untuk hari berikutnya.

## Kontrol

- **Desktop:** klik pelanggan untuk memilih, klik menu untuk memasak, klik pelanggan lagi untuk menyajikan; `P`/`Esc` pause; `M` mute; `R` mulai ulang sesi (dengan konfirmasi).
- **Sentuh:** ketuk pelanggan, ketuk menu, lalu ketuk pelanggan lagi.

## Aturan

- Hari berlangsung **3 menit**. Laba harian = pendapatan + tip − biaya bahan yang terpakai.
- Empat menu dasar: Nasi Goreng (Rp25), Mie Goreng (Rp22), Sate (Rp30), dan Es Teh (Rp10). Menu premium Sate Premium (Rp45) terbuka lewat upgrade.
- Stok per menu berkurang saat memasak dan tidak bisa minus. Stok dibeli di akhir hari (+5 porsi).
- Pelanggan memesan 1–2 item dengan kesabaran 25–40 detik. Pelanggan pertama setiap hari selalu memesan satu item sebagai pemanasan.
- Tip maksimal Rp10, menurun sesuai sisa kesabaran saat disajikan.
- Kapasitas awal 3 pelanggan; upgrade meja menambah 1 menjadi maksimal 4.
- Waktu masak 3 detik (Es Teh 1,5 detik); upgrade alat masak mempercepat menjadi 2 detik.
- Tiga upgrade: Meja Tambahan (Rp100), Alat Masak Cepat (Rp150), Menu Premium (Rp200).
- Uang awal Rp50. Uang berkurang saat membeli stok/upgrade dan bertambah saat menyajikan pesanan.
- Hari berakhir otomatis setelah 3 menit atau lewat tombol **TUTUP WARUNG**.

## Fitur

- State pelanggan: datang → memesan → dimasak → siap → disajikan/pergi.
- Bar kesabaran berubah hijau → gold → merah, plus status dan progress memasak.
- Pause menghentikan waktu hari, kesabaran, dan proses masak; auto-pause saat tab tidak terlihat.
- Overlay awal, pause, dan akhir hari dengan ringkasan pendapatan, tip, biaya bahan, laba, serta toko stok dan upgrade.
- Ikon makanan dibuat dari SVG sederhana, bukan emoji.
- Tema warung malam neon: tenda, lampu gantung, meja, dan lantai berpola.
- Audio sintetis untuk pelanggan datang, memasak, pembayaran, dan pelanggan pergi.
- Rekor laba harian tersimpan.

## Rekor

- `classicGame.warungTycoon.bestProfit`
- `classicGame.warungTycoon.muted`

## Catatan balancing

Pembelian stok dan upgrade di akhir hari adalah investasi untuk hari berikutnya. Angka **LABA** pada ringkasan adalah laba penjualan hari itu (pendapatan + tip − bahan terpakai), sedangkan saldo uang berubah sesuai belanja di toko.
