# PRD — Warung Tycoon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `warung-tycoon/`  
**Genre:** Manajemen waktu / tycoon ringan  
**Platform:** Desktop + mobile  
**Durasi sesi:** 5–15 menit  
**Prioritas:** P2

## 1. Ringkasan

Pemain mengelola warung makan malam di kota neon. Pelanggan datang dengan pesanan, pemain menyiapkan dan menyajikan makanan sebelum kesabaran mereka habis, lalu memakai keuntungan untuk meningkatkan warung.

## 2. Tujuan

- Menambah game bertema Indonesia yang hangat dan berbeda dari game aksi.
- Memberi gameplay manajemen waktu yang mudah dipahami.
- Menjadi game dengan progres singkat yang memancing "satu hari lagi".

## 3. Target pemain

Pemain kasual yang menyukai game restoran, simulasi, dan tantangan waktu.

## 4. Core loop

1. Pelanggan datang dan memesan.
2. Siapkan pesanan dengan bahan yang tersedia.
3. Antar pesanan sebelum kesabaran habis.
4. Terima pembayaran dan tip.
5. Tutup hari, belanja stok, dan tingkatkan warung.

## 5. Kontrol

- **Desktop:** klik pelanggan untuk melihat pesanan; klik bahan/menu untuk menyiapkan; klik pelanggan lagi untuk menyajikan; `1`–`4` sebagai pintasan menu; `P` pause.
- **Sentuh:** ketuk pelanggan, ketuk menu, lalu ketuk pelanggan untuk menyajikan.
- Tidak ada drag-and-drop wajib di MVP agar nyaman di HP.

## 6. Scope MVP

### Wajib

- Satu warung dengan empat menu: nasi goreng, mie goreng, sate, dan es teh.
- Stok bahan sederhana per menu (misalnya beras, mi, daging, teh).
- Pelanggan dengan pesanan 1–2 item dan tingkat kesabaran berbeda.
- Antrean maksimal 4 pelanggan; pelanggan pergi bila sabar habis.
- Hari berlangsung 3 menit; skor utama adalah laba hari itu.
- Uang untuk membeli stok dan meningkatkan warung.
- Tiga peningkatan: meja tambahan, alat masak lebih cepat, dan menu premium.
- Tip berdasarkan kecepatan pelayanan.
- HUD pesanan, stok, uang, waktu, dan pelanggan.
- Pause, mute, overlay akhir hari dan hasil.
- Rekor laba harian tersimpan.
- Dukungan mouse, sentuh, dan layout responsif.

### Fase 2

- Lebih banyak menu dan resep.
- Karyawan yang bisa direkrut.
- Dekorasi dan tema warung.
- Event hujan/ramai.
- Simpan progres multi-hari.

## 7. Aturan dan balancing awal

- Uang awal: 50.
- Harga menu: nasi goreng 25, mie goreng 22, sate 30, es teh 10.
- Biaya bahan per porsi: 40–50% dari harga menu.
- Kesabaran pelanggan: 25–40 detik; turun setelah pesanan dibuat.
- Waktu menyiapkan satu menu: 3 detik (2 detik setelah upgrade).
- Tip maksimum 10, menurun seiring waktu tunggu.
- Stok habis → menu tidak bisa dipilih sampai dibeli.
- Belanja stok dilakukan di akhir hari untuk menjaga loop tetap sederhana.
- Peningkatan: meja +1 (100), alat masak (150), menu premium (200).
- Laba hari = pendapatan - biaya bahan - biaya upgrade.
- Kesulitan naik lewat jumlah pelanggan, bukan mengurangi waktu secara ekstrem.

## 8. UI / HUD

- Atas: uang, waktu hari, laba, pause, mute.
- Kiri: area pelanggan dengan gelembung pesanan dan bar kesabaran.
- Kanan: daftar menu, stok, dan tombol siapkan.
- Bawah: antrean dan tombol akhir hari.
- Overlay awal: cara main singkat.
- Overlay akhir hari: pendapatan, biaya, laba, rekor, belanja/upgrade, **LANJUT**.
- Ikon status jelas: menunggu, dimasak, siap, disajikan.

## 9. Visual dan audio

- Tampilan 2D isometrik sederhana atau denah warung dari atas.
- Palet neon hangat: oranye, gold, merah, hijau mint.
- Elemen khas warung: tenda, meja plastik, botol kecap, papan menu, lampu gantung.
- Ilustrasi makanan dibuat dari bentuk CSS/SVG sederhana, bukan emoji.
- Audio sintetis: bel pelanggan, suara masak, pembayaran, kegagalan pesanan.
- Hindari musik yang mengganggu; sediakan volume efek.

## 10. Teknis

- DOM + CSS untuk MVP karena banyak elemen UI dan interaksi klik.
- State machine pelanggan: datang → memesan → menunggu → disajikan → pergi.
- Data menu, resep, stok, dan harga berada di satu konfigurasi.
- Timer kesabaran memakai `performance.now()` dan berhenti saat pause.
- Layout menggunakan grid/flex responsif; target sentuh minimal 44 px.
- Rekor: `classicGame.warungTycoon.bestProfit`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Pelanggan datang, memesan, menunggu, dan pergi sesuai kesabaran.
- [ ] Pesanan bisa disiapkan dan disajikan dengan mouse dan sentuh.
- [ ] Stok berkurang saat menu dibuat dan tidak bisa minus.
- [ ] Uang, tip, dan laba dihitung benar.
- [ ] Tiga peningkatan berfungsi dan memengaruhi gameplay.
- [ ] Hari berakhir setelah waktu habis dan menampilkan ringkasan.
- [ ] Belanja stok dan upgrade bisa dilakukan di akhir hari.
- [ ] Rekor laba tersimpan setelah refresh.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Terlalu banyak UI | Mulai dari empat menu dan satu layar |
| Balancing ekonomi | Semua harga dan waktu di satu konfigurasi; uji beberapa hari |
| Pelanggan menumpuk | Batasi antrean dan beri umpan balik visual |
| Tema terasa generik | Detail warung Indonesia yang spesifik dan hangat |

## 13. Milestone

1. **M1:** layar warung, pelanggan, pesanan, stok, penyajian.
2. **M2:** kesabaran, uang, tip, akhir hari, belanja.
3. **M3:** upgrade, HUD, audio, pause, rekor.
4. **M4:** balancing, polish visual, pengujian mobile.

## 14. Di luar scope

- Multiplayer.
- Simulasi rantai pasok mendalam.
- Karyawan dan cabang warung.
- Aset makanan berhak cipta.
