# PRD — Standar Bersama

Dokumen ini berlaku untuk semua game di folder `classic-game`. PRD per game hanya menjelaskan hal yang khas; standar di bawah ini tidak perlu diulang.

## 1. Tujuan produk

Membuat koleksi mini game browser yang:

- bisa dimainkan kurang dari 10 detik setelah file dibuka;
- berjalan offline dari `file://`;
- nyaman di desktop dan HP;
- punya identitas visual neon yang konsisten;
- menyimpan skor terbaik secara lokal.

## 2. Prinsip pengalaman

- **Satu layar, satu fokus.** Tanpa menu berlapis atau tutorial panjang.
- **Langsung paham.** Kontrol utama dijelaskan singkat di overlay awal.
- **Sesi pendek.** Target 1–10 menit per permainan, dengan alasan jelas untuk mencoba lagi.
- **Adil.** Pemain harus bisa memahami penyebab kalah.
- **Responsif.** Tidak ada scroll saat bermain; canvas menyesuaikan ukuran panggung.

## 3. Struktur UI standar

Setiap game memiliki:

- header HUD dengan skor/nilai utama, statistik pendukung, tombol pause, dan tombol suara;
- panggung permainan;
- overlay awal berisi judul, penjelasan singkat, dan tombol **MULAI**;
- overlay pause dengan tombol **LANJUT**;
- overlay game over dengan skor akhir, rekor, dan tombol **MAIN LAGI**;
- footer singkat berisi nama game dan status.

Gaya visual mengikuti game yang sudah ada: latar gelap, aksen neon, panel semi-transparan, sudut membulat, dan tipografi sistem.

## 4. Kontrol

- Keyboard adalah kontrol utama di desktop.
- Sentuh adalah kontrol utama di HP; jangan mengandalkan hover.
- Tombol penting minimal 44×44 px.
- Aksi yang sama harus bisa dilakukan dengan keyboard dan sentuh, kecuali game dua pemain lokal.
- Pause tersedia lewat tombol dan tombol `P`/`Esc` bila memungkinkan.
- Saat tab kehilangan fokus, game otomatis pause.

## 5. Audio

- Memakai Web Audio API; tidak ada file audio eksternal.
- Audio baru dimulai setelah interaksi pengguna.
- Tombol mute tersedia dan preferensinya disimpan.
- Suara tidak boleh lebih keras dari yang diperlukan; hindari nada tajam berulang.

## 6. Teknologi

- HTML, CSS, dan JavaScript vanilla.
- Tanpa framework, build step, server, atau CDN.
- Game 3D memakai Three.js UMD lokal; salin dari `kota-3d/vendor/three.min.js` bila game harus mandiri.
- Game 2D memakai `<canvas>` 2D. Game berbasis grid boleh memakai DOM/CSS bila lebih mudah diakses.
- `requestAnimationFrame` untuk render; fisika memakai langkah waktu tetap atau substep.
- `devicePixelRatio` dibatasi maksimal 2 agar tetap ringan.
- `ResizeObserver` atau event `resize` untuk menyesuaikan canvas.
- Tidak ada permintaan jaringan saat runtime.

## 7. Penyimpanan lokal

Gunakan awalan `classicGame.` agar tidak bentrok dengan game lama.

Contoh:

- `classicGame.balapNeon.bestTotal`
- `classicGame.spaceShooter.bestScore`
- `classicGame.minesweeper.bestTimeEasy`

Semua akses `localStorage` dibungkus `try/catch`; game harus tetap berjalan bila penyimpanan diblokir.

## 8. Performa

- Target 60 fps di desktop dan minimal 30 fps di HP kelas menengah.
- Hindari alokasi objek besar setiap frame; gunakan object pool untuk peluru, partikel, dan musuh.
- Batasi jumlah lampu dinamis dan bayangan di scene 3D.
- Pastikan tidak ada kebocoran memori saat restart.
- Ukuran total per game diusahakan di bawah 1,5 MB, termasuk Three.js bila dipakai.

## 9. Aksesibilitas

- Teks HUD memiliki kontras yang cukup terhadap latar.
- Tombol dapat difokuskan dengan keyboard dan memiliki label yang jelas.
- Jangan menyampaikan informasi hanya lewat warna; gunakan bentuk atau teks juga.
- Sediakan opsi mengurangi getaran/shake bila efeknya kuat.
- Hormati preferensi `prefers-reduced-motion` bila memungkinkan.

## 10. Struktur folder game

```text
classic-game/
├─ index.html
├─ README.md
├─ prd/
└─ nama-game/
   ├─ index.html
   ├─ style.css
   ├─ game.js
   ├─ README.md
   └─ vendor/ (khusus game 3D)
```

## 11. Definition of Done

Sebuah game dianggap selesai bila:

- [ ] Bisa dimulai, dijeda, kalah/menang, dan dimulai ulang tanpa error.
- [ ] Kontrol keyboard dan sentuh berfungsi.
- [ ] Skor/rekor tersimpan di `localStorage`.
- [ ] Layout rapi di 1280×800 dan 390×844.
- [ ] Tidak ada scroll horizontal atau elemen terpotong.
- [ ] Tidak ada error di console.
- [ ] Berjalan dari `file://` tanpa internet.
- [ ] Ada `README.md` singkat berisi kontrol dan cara main.
- [ ] Kartu game ditambahkan ke `index.html` setelah game selesai.

## 12. Pengujian minimal

- Buka langsung lewat `file://` di Edge atau Chrome.
- Uji mulai, pause, resume, game over, dan restart.
- Uji keyboard dan emulasi sentuh.
- Uji ukuran desktop, tablet, dan HP.
- Cek console dan pastikan tidak ada exception.
