# PRD — Tank Duel Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 10 Desember 2026  
**Folder target:** `tank-duel-neon/`  
**Genre:** Arena shooter lokal 2 pemain  
**Platform:** Desktop (dua pemain satu keyboard)  
**Durasi sesi:** 3–8 menit  
**Prioritas:** P2

## 1. Ringkasan

Dua tank berduel di arena neon dengan penghalang. Setiap pemain mengendalikan satu tank, menembak lawan, dan memenangkan ronde. Pertama yang memenangkan tiga ronde menjadi juara.

## 2. Tujuan

- Menambah game kompetitif lokal yang bisa dimainkan berdua di satu komputer.
- Menghadirkan variasi sosial di koleksi yang sebagian besar single-player.
- Menjadi game ringan yang cepat dipahami.

## 3. Target pemain

Dua pemain di satu keyboard, teman atau keluarga.

## 4. Core loop

1. Ronde dimulai; kedua tank muncul di sisi berlawanan.
2. Bergerak, bidik, dan tembak.
3. Tank yang terkena mengurangi HP.
4. Tank yang kehabisan HP kalah ronde.
5. Ulangi hingga salah satu memenangkan tiga ronde.

## 5. Kontrol

- **Pemain 1:** `W`/`A`/`S`/`D` bergerak; `F` menembak.
- **Pemain 2:** panah atas/kiri/bawah/kanan bergerak; `Enter` menembak.
- Arah tembakan mengikuti arah gerak terakhir atau arah hadap tank.
- `P`/`Esc` pause; `R` memulai ulang pertandingan dengan konfirmasi.
- Kontrol sentuh tidak termasuk MVP karena membutuhkan dua set kontrol di satu layar.

## 6. Scope MVP

### Wajib

- Satu arena dengan penghalang statis.
- Dua tank dengan warna berbeda (cyan dan pink).
- HP 3 per ronde; setiap tembakan mengenai tank mengurangi 1 HP.
- Tembakan memiliki cooldown dan hancur saat mengenai dinding.
- Tank tidak bisa menembus penghalang atau keluar arena.
- Ronde berakhir saat salah satu tank kehabisan HP.
- Pertandingan pertama ke 3 ronde menang.
- Skor ronde ditampilkan.
- Countdown 3-2-1 sebelum ronde dimulai.
- Efek ledakan, jejak peluru, dan getaran layar.
- Pause, mute, overlay hasil, dan rematch.
- Rekor lokal berupa jumlah kemenangan pemain 1 dan 2 (opsional, disimpan).

### Fase 2

- Mode satu pemain melawan AI.
- Tank destroyer, sniper, dan shotgun.
- Arena kedua dan ketiga.
- Power-up di arena.
- Kontrol gamepad.

## 7. Aturan dan balancing awal

- Arena 16×12 unit dengan 6 penghalang.
- Kecepatan tank: 4 unit/detik; ukuran 1,2×1,2.
- Peluru: kecepatan 14 unit/detik, cooldown 0,7 detik, radius 0,15.
- HP 3; tidak ada regenerasi dalam satu ronde.
- Ronde baru: HP penuh, posisi awal, cooldown siap.
- Waktu tunggu antar-ronde 2 detik.
- Tabrakan peluru dengan tank memakai AABB.
- Tidak ada peluru yang memantul di MVP.
- Jika kedua tank hancur bersamaan, ronde dianggap seri dan diulang tanpa menambah skor.

## 8. UI / HUD

- Kiri atas: HP Pemain 1 dan indikator cooldown.
- Kanan atas: HP Pemain 2 dan indikator cooldown.
- Tengah atas: skor ronde (P1 – P2).
- Overlay awal: kontrol kedua pemain.
- Overlay hasil ronde dan pertandingan.
- Tombol pause/mute di tengah atas agar tidak mengganggu kedua pemain.

## 9. Visual dan audio

- Arena gelap dengan garis grid dan penghalang neon.
- Tank low-poly 2D tampak atas dengan roda dan meriam.
- Jejak peluru dan ledakan partikel.
- Warna tim konsisten: cyan untuk P1, pink untuk P2.
- Audio sintetis: mesin, tembakan, pantulan, ledakan, peluit ronde.
- Efek layar tidak boleh menutupi posisi tank.

## 10. Teknis

- Canvas 2D, tampilan atas.
- State machine pertandingan: countdown, playing, round-over, match-over, paused.
- Input dua pemain melalui `keydown`/`keyup`; hindari tombol yang bertabrakan.
- Fixed timestep dan collision AABB.
- Pause otomatis saat tab tidak terlihat.
- Rekor kemenangan: `classicGame.tankDuel.winsP1`, `.winsP2`, `.muted`.
- Peringatan keyboard ghosting: uji kombinasi tombol dan sediakan alternatif bila perlu.

## 11. Acceptance criteria

- [ ] Kedua pemain bisa bergerak dan menembak bersamaan.
- [ ] Peluru hancur saat mengenai dinding.
- [ ] Peluru mengenai tank dan mengurangi HP.
- [ ] Tank tidak menembus penghalang atau keluar arena.
- [ ] Ronde berakhir saat HP habis dan skor bertambah.
- [ ] Pertandingan selesai setelah tiga ronde dimenangkan.
- [ ] Countdown, pause, rematch, dan mute berfungsi.
- [ ] Tidak ada konflik tombol yang membuat salah satu pemain tidak bisa menembak.
- [ ] Rekor kemenangan tersimpan setelah refresh.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Keyboard ghosting | Pilih kombinasi tombol terpisah dan uji di keyboard umum |
| Arena tidak seimbang | Desain simetris dan uji dua arah |
| Ronde terlalu cepat | HP 3 dan arena dengan perlindungan |
| Tidak ada kontrol HP | Nyatakan sebagai game desktop dua pemain; tambahkan gamepad di fase 2 |

## 13. Milestone

1. **M1:** arena, dua tank, gerak, tembak, collision.
2. **M2:** HP, ronde, skor, countdown, hasil.
3. **M3:** HUD, audio, pause, rematch, rekor.
4. **M4:** balancing arena dan pengujian dua pemain.

## 14. Di luar scope

- Multiplayer online.
- Kontrol sentuh dua pemain.
- Kampanye.
- Fisika peluru memantul.
