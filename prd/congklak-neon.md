# PRD — Congklak Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `congklak-neon/`  
**Genre:** Papan / strategi tradisional  
**Platform:** Desktop + mobile  
**Durasi sesi:** 3–8 menit  
**Prioritas:** P2

## 1. Ringkasan

Congklak tradisional melawan AI di papan neon. Pemain dan AI masing-masing memiliki enam lubang dan satu lumbung; menabur biji searah jarum jam untuk mengumpulkan biji terbanyak. Tiga tingkat kesulitan memberi pengalaman dari santai sampai menantang.

## 2. Tujuan

- Menghadirkan permainan congklak yang setia pada aturan tradisional dalam antarmuka modern.
- Menambah variasi genre papan di koleksi Classic Game.
- Memberi lawan AI yang benar-benar memilih langkah valid dengan tingkat kesulitan berbeda.

## 3. Target pemain

Pemain kasual yang mengenal congklak, serta pengguna HP yang ingin sesi singkat melawan komputer.

## 4. Core loop

1. Pilih satu lubang sendiri yang berisi biji.
2. Biji ditaburkan satu per satu searah jarum jam, melewati lumbung lawan.
3. Manfaatkan giliran ekstra, rantai tabur, dan tangkapan untuk mengisi lumbung.
4. Permainan berakhir saat kedua sisi tidak punya biji; pemenang adalah lumbung terbanyak.

## 5. Kontrol

- **Desktop:** klik lubang sendiri, atau tekan angka `1`–`6` (kiri ke kanan); `P`/`Esc` pause; `M` mute.
- **Sentuh:** ketuk lubang pada baris bawah.
- Input dikunci selama animasi dan saat AI berpikir.

## 6. Scope MVP

### Wajib

- Papan 6 lubang per pemain + 2 lumbung (14 pit), 6 biji per lubang.
- Aturan lengkap: giliran ekstra saat berakhir di lumbung sendiri, rantai tabur saat berakhir di lubang sendiri yang berisi, tangkapan saat berakhir di lubang sendiri yang tadinya kosong, giliran dilewati bila tidak punya biji, penyapuan sisa biji di akhir.
- Tiga kesulitan: **Pemula** (dominan acak + sedikit heuristik), **Sedang** (heuristik tangkapan, giliran ekstra, dan ancaman lawan), **Mahir** (minimax alpha-beta dengan batas waktu).
- Animasi biji berjatuhan satu per satu (≈70–100 ms per pit), efek tangkapan, dan suara sintetis.
- Pause menghentikan animasi dan AI; resume melanjutkan dengan benar.
- HUD: BIJIMU, LAWAN, LEVEL, MENANG.
- Overlay hasil dengan pemenang, skor lumbung, total kemenangan, MAIN LAGI, dan PILIH LEVEL.
- Penyimpanan kemenangan per kesulitan.

### Fase 2

- Mode dua pemain lokal.
- Animasi biji melengkung antar-pit.
- Riwayat langkah dan undo.

## 7. Aturan dan balancing

- 72 biji total (36 per pemain). Lumbung mulai kosong.
- Urutan pit searah jarum jam: 6 lubang pemain → lumbung pemain → 6 lubang AI → lumbung AI.
- Lubang lawan dan lumbung lawan tidak pernah menerima biji dari taburan pemain selain melalui tangkapan.
- AI Pemula: 68% langkah acak, sisanya memilih tangkapan/giliran ekstra dengan noise.
- AI Sedang: menilai tangkapan, giliran ekstra (termasuk lanjutan), dan ancaman balasan lawan.
- AI Mahir: minimax alpha-beta dengan iterative deepening, batas waktu ±190 ms, sehingga respons di bawah ±400 ms.
- Tidak ada langkah ilegal: AI hanya memilih pit miliknya yang berisi.

## 8. UI / HUD

- Kiri atas: BIJIMU dan LAWAN (total biji di sisi masing-masing, termasuk lumbung).
- Kanan atas: LEVEL (kesulitan aktif) dan MENANG (kemenangan pada kesulitan aktif), pause, mute.
- Papan: dua baris enam lubang, lumbung di kiri (pemain) dan kanan (AI); biji digambar sebagai titik, jumlah ditampilkan di setiap pit.
- Indikator giliran di atas papan: GILIRANMU / AI BERPIKIR / MENABUR / PAUSE / SELESAI.
- Overlay awal: pilihan kesulitan bergaya `.bp-levels` sebelum tombol MULAI.
- Overlay pause: LANJUT dan PILIH LEVEL.
- Overlay hasil: pemenang, skor lumbung, total kemenangan, MAIN LAGI, PILIH LEVEL.

## 9. Visual dan audio

- Latar gelap #04070d dengan aksen gold #ffd166; biji pemain gold, biji AI pink.
- Papan membulat dengan garis neon tipis dan bayangan dalam.
- Animasi jatuh per biji, denyut pit, kilau lumbung saat menangkap, teks melayang `+n`.
- Audio sintetis: jatuh biji, rantai, tangkapan, giliran ekstra, menang/kalah.

## 10. Teknis

- DOM/CSS untuk papan; tanpa canvas render.
- Animasi dan waktu berpikir AI memakai antrean tugas berbasis `requestAnimationFrame` yang hanya maju saat state `playing`.
- Pause membekukan antrean; resume mengatur ulang `lastTs`.
- Auto-pause saat tab tidak terlihat.
- Rekor: `classicGame.congklakNeon.winsEasy`, `.winsMedium`, `.winsHard`, `.muted`.
- Debug: `window.__congklakDebug` (state, holes, barns, turn, difficulty, busy, validMoves) + `setSpeed` untuk pengujian.

## 11. Acceptance criteria

- [ ] Overlay awal tampil, kesulitan bisa dipilih, dan `.arcade-start` memulai permainan.
- [ ] Klik lubang dan tombol 1–6 menjalankan langkah valid dengan animasi.
- [ ] Aturan giliran ekstra, rantai, tangkapan, giliran dilewati, dan penyapuan akhir bekerja.
- [ ] AI menyelesaikan giliran tanpa langkah ilegal; Mahir merespons < ±400 ms.
- [ ] Pause menghentikan animasi/AI dan resume melanjutkan dengan benar.
- [ ] Permainan bisa selesai; kemenangan tersimpan di key yang benar dan tampil di overlay.
- [ ] Layout rapi di 1280×900 dan 390×844 tanpa scroll; lubang ≥ 44 px di HP.
- [ ] Tidak ada error console.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Animasi panjang saat rantai | Gap per pit 82 ms; debug speed untuk pengujian |
| AI terlalu lambat | Batas waktu pencarian + fallback langkah terbaik terakhir |
| Layar HP sempit | Grid 8 kolom dengan lumbung ramping; target lubang ≥ 44 px |
| Aturan rantai membingungkan | Teks overlay singkat + toast saat rantai/tangkapan |

## 13. Milestone

1. **M1:** papan, render, langkah dasar + animasi.
2. **M2:** aturan lengkap, akhir permainan, penyimpanan kemenangan.
3. **M3:** tiga AI, pause, HUD, overlay.
4. **M4:** polish visual/audio dan pengujian responsif.

## 14. Di luar scope

- Multiplayer online.
- AI pembelajaran mesin.
- Aset atau musik berlisensi.
