# PRD — Candi Stack

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `candi-stack/`  
**Genre:** Stacking / timing  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit  
**Prioritas:** P2

## 1. Ringkasan

Susun balok batu hingga membentuk candi setinggi mungkin. Balok bergerak ke kiri dan kanan; pemain menjatuhkannya tepat di atas balok sebelumnya. Bagian yang tidak bertumpu akan terpotong, sehingga menara makin ramping dan sulit.

## 2. Tujuan

- Menambah game timing satu tombol yang langsung dipahami.
- Menghadirkan tema arsitektur Indonesia dengan gaya neon.
- Menjadi game dengan sesi sangat singkat dan replay tinggi.

## 3. Target pemain

Semua usia; cocok untuk sesi 1–3 menit.

## 4. Core loop

1. Balok bergerak di atas menara.
2. Pemain menjatuhkan balok.
3. Tumpuan yang meleset dipotong.
4. Menara bertambah tinggi dan kamera naik.
5. Meleset total → selesai → lihat tinggi → ulangi.

## 5. Kontrol

- **Desktop:** klik kiri, `Space`, atau `Enter` untuk menjatuhkan balok; `P` pause; `R` restart.
- **Sentuh:** ketuk di mana saja pada area permainan.
- Satu tombol; tidak ada kontrol arah.

## 6. Scope MVP

### Wajib

- Satu menara candi dengan balok batu bertingkat.
- Balok bergerak horizontal dengan kecepatan yang meningkat.
- Penjatuhan dan pemotongan bagian yang tidak bertumpu.
- Efek "perfect" bila tumpuan hampir tepat: bonus skor dan balok tidak menyusut.
- Skor berdasarkan tinggi dan jumlah perfect.
- Kamera naik mengikuti menara.
- Latar malam neon dengan siluet candi dan pepohonan.
- Getaran layar dan partikel debu saat balok jatuh.
- Pause, mute, overlay mulai/game over, restart.
- Rekor tinggi dan skor tersimpan.
- Dukungan mouse, keyboard, sentuh, dan layout responsif.

### Fase 2

- Tiga model candi dengan gaya berbeda.
- Angin yang menggeser balok.
- Mode waktu.
- Efek hujan dan petir.
- Skin batu.

## 7. Aturan dan balancing awal

- Lebar balok awal: 6 unit; tinggi 0,6 unit.
- Kecepatan balok awal: 2,5 unit/detik; naik 3% setiap balok.
- Area tumpuan dihitung dari irisan AABB balok baru dan balok teratas.
- Jika irisan nol → game over.
- Jika irisan positif → balok baru menyusut sesuai irisan; sisa jatuh sebagai pecahan.
- Perfect bila selisih pusat < 0,18 unit: tidak ada penyusutan dan bonus 50 poin.
- Skor: 10 poin per tingkat + bonus perfect.
- Kamera naik setelah menara melewati batas layar; latar bergerak lebih lambat untuk parallax.
- Kecepatan naik perlahan agar sesi tetap adil.

## 8. UI / HUD

- Kiri atas: tinggi menara dan skor.
- Kanan atas: rekor, pause, mute.
- Tengah atas: indikator perfect/combo singkat.
- Overlay awal: satu instruksi besar.
- Overlay akhir: tinggi, skor, rekor, **MAIN LAGI**.

## 9. Visual dan audio

- Balok batu abu-gelap dengan tepi neon gold.
- Siluet candi dan pohon di latar, bulan besar, kabut tipis.
- Partikel debu dan pecahan batu saat balok terpotong.
- Kamera ortografis atau perspektif ringan; konsisten agar tinggi mudah dibaca.
- Audio sintetis: batu jatuh, potong, perfect, game over.
- Efek getar ringan; sediakan opsi mengurangi getaran.

## 10. Teknis

- Canvas 2D dengan proyeksi isometrik sederhana.
- Balok disimpan sebagai data x, lebar, dan tinggi.
- Pergerakan memakai fixed timestep; jatuh dan potong dapat dianimasikan singkat.
- Kamera memakai translasi vertikal, bukan mengubah skala.
- Deteksi irisan AABB; tidak perlu physics engine.
- Rekor: `classicGame.candiStack.bestHeight`, `.bestScore`, `.muted`.
- Pause otomatis saat tab tidak terlihat.

## 11. Acceptance criteria

- [ ] Balok bergerak dan bisa dijatuhkan dengan klik, Space, dan ketuk.
- [ ] Tumpuan dan pemotongan dihitung benar.
- [ ] Meleset total memicu game over.
- [ ] Perfect memberi bonus dan tidak menyusut.
- [ ] Kamera naik dengan tinggi menara.
- [ ] Skor, tinggi, dan rekor tampil benar.
- [ ] Pause, mute, restart, dan layout responsif berfungsi.
- [ ] Rekor tersimpan setelah refresh.
- [ ] Permainan berjalan lancar di HP.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Terlalu sulit setelah beberapa balok | Penurunan lebar dibatasi dan ada perfect |
| Kamera membingungkan | Skala tetap, hanya translasi vertikal |
| Visual candi kurang jelas | Siluet dan pola tingkatan yang khas, bukan detail rumit |
| Sensitivitas ketuk di HP | Area ketuk seluruh stage; tidak perlu tepat pada balok |

## 13. Milestone

1. **M1:** satu balok bergerak, jatuh, tumpuan, potong.
2. **M2:** kamera, tinggi, skor, perfect, game over.
3. **M3:** HUD, audio, pause, sentuh, rekor.
4. **M4:** latar candi, partikel, balancing, polish.

## 14. Di luar scope

- Fisika 3D penuh.
- Multiplayer.
- Konstruksi candi realistis.
- Aset budaya berhak cipta.
