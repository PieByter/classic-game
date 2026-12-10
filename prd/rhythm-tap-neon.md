# PRD — Rhythm Tap Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `rhythm-tap-neon/`  
**Genre:** Rhythm / musik  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–3 menit per lagu  
**Prioritas:** P2

## 1. Ringkasan

Game ritme empat lajur. Nada turun ke garis hit, pemain menekan lajur yang sesuai tepat waktu. Skor bergantung pada akurasi dan combo. Semua musik dibuat secara prosedural agar bebas hak cipta.

## 2. Tujuan

- Menambah genre baru yang berbasis audio dan timing.
- Memberi pengalaman bermain singkat namun menantang.
- Menjadi showcase Web Audio API di koleksi.

## 3. Target pemain

Pemain yang menyukai musik dan tantangan ritme, termasuk pengguna HP.

## 4. Core loop

1. Pilih lagu dan tingkat kesulitan.
2. Dengarkan irama.
3. Tekan lajur saat nada mencapai garis.
4. Jaga combo dan akurasi.
5. Lihat hasil dan skor terbaik.

## 5. Kontrol

- **Desktop:** `D`, `F`, `J`, `K` untuk empat lajur; panah kiri/bawah/atas/kanan sebagai alternatif; `Space` memulai; `P`/`Esc` pause.
- **Sentuh:** empat zona besar di bagian bawah layar.
- Kalibrasi offset audio tersedia di menu pengaturan.

## 6. Scope MVP

### Wajib

- Empat lajur.
- Tiga lagu original berdurasi 60–90 detik, dibuat dengan osilator Web Audio.
- Tiga tingkat kesulitan per lagu: Mudah, Normal, Sulit.
- Catatan (note) dengan kecepatan turun yang konsisten.
- Jendela timing: Perfect, Great, Good, Miss.
- Skor, combo, akurasi persentase, dan grade (S/A/B/C/D).
- Rekor skor per lagu dan tingkat kesulitan.
- Kalibrasi offset -200 ms sampai +200 ms.
- Pause, mute, dan overlay hasil.
- Dukungan keyboard dan sentuh.

### Fase 2

- Editor beatmap berbasis teks.
- Lagu tambahan.
- Mode "no fail".
- Modifier kecepatan catatan.
- Replay hasil terbaik.

## 7. Aturan dan balancing

- Jendela timing awal:
  - Perfect: ±45 ms.
  - Great: ±80 ms.
  - Good: ±120 ms.
  - Miss: di luar ±120 ms.
- Skor: Perfect 300, Great 200, Good 100, Miss 0.
- Combo multiplier naik setiap 10 combo, maksimum x4.
- Akurasi = total poin / (jumlah catatan × 300).
- Catatan yang terlewat tidak menghentikan lagu.
- Beatmap disimpan sebagai array waktu dan lajur; dapat digenerate dari pola irama lagu.
- Kalibrasi menggeser waktu visual, bukan audio.

## 8. UI / HUD

- Empat lajur dengan garis hit dan tombol lajur.
- Kiri atas: skor; kanan atas: combo dan akurasi.
- Tengah atas: judul lagu dan progress bar.
- Overlay hasil: grade, skor, akurasi, jumlah Perfect/Great/Good/Miss, rekor.
- Menu pemilihan lagu dan tingkat kesulitan sebelum mulai.
- Tombol kalibrasi dengan metronome sederhana.

## 9. Visual dan audio

- Latar gelap dengan garis lajur neon; tiap lajur punya warna berbeda.
- Catatan berbentuk kapsul dengan glow.
- Efek ledakan kecil saat hit; getaran ringan pada Perfect.
- Musik original: progresi akor synthwave, bass, dan drum sederhana.
- Audio hit pendek tidak boleh menutupi musik.
- Sediakan opsi efek getar dan volume musik/efek terpisah bila memungkinkan.

## 10. Teknis

- Canvas 2D untuk lajur dan catatan; audio memakai Web Audio API.
- Sinkronisasi memakai `AudioContext.currentTime`, bukan `Date.now()`.
- Beatmap disimpan sebagai data JS lokal.
- Input keyboard dan pointer; dukungan multi-touch untuk dua lajur bersamaan.
- Lagu dibuat dari oscillator/gain node; tidak ada file audio eksternal.
- Rekor: `classicGame.rhythmTap.best.<song>.<difficulty>`, `.offset`, `.muted`.
- Pause menghentikan audio dan timer; resume melanjutkan dari posisi yang sama.

## 11. Acceptance criteria

- [ ] Tiga lagu original bisa dimainkan.
- [ ] Catatan bergerak selaras dengan audio.
- [ ] Empat lajur bisa ditekan dengan keyboard dan sentuh.
- [ ] Timing Perfect/Great/Good/Miss dihitung benar.
- [ ] Combo, skor, dan akurasi tampil dan dihitung benar.
- [ ] Grade muncul di akhir lagu.
- [ ] Kalibrasi offset berpengaruh pada penilaian.
- [ ] Pause, resume, mute, dan restart berfungsi.
- [ ] Rekor tersimpan per lagu dan kesulitan.
- [ ] Tidak ada musik atau aset berhak cipta.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Latensi audio di HP | Kalibrasi offset dan buffer audio yang wajar |
| Sinkronisasi visual | Gunakan waktu audio sebagai sumber kebenaran |
| Lagu terasa membosankan | Tiga pola musik berbeda dan beatmap bertingkat |
| Multi-touch tidak terdeteksi | Uji pointer events dan sentuh simultan |

## 13. Milestone

1. **M1:** AudioContext, metronome, satu lagu, catatan, input.
2. **M2:** timing windows, skor, combo, akurasi, hasil.
3. **M3:** tiga lagu, tiga kesulitan, kalibrasi, HUD.
4. **M4:** audio polish, sentuh, rekor, pengujian latensi.

## 14. Di luar scope

- Lagu berhak cipta.
- Impor audio pengguna.
- Multiplayer.
- Editor beatmap visual.
