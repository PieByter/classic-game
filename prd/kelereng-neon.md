# PRD — Kelereng Neon

**Status:** Draft · **Versi:** 1.0 · **Tanggal:** 17 Desember 2026  
**Folder target:** `kelereng-neon/`  
**Genre:** Fisika kelereng  
**Platform:** Desktop + mobile  
**Durasi sesi:** 1–4 menit  
**Prioritas:** P2

## 1. Ringkasan

Fisika kelereng top-down di arena lingkaran neon. Pemain membidik dan menembak kelereng penembak untuk menjatuhkan semua kelereng target keluar dari ring sasaran dengan jatah tembakan terbatas.

## 2. Tujuan

- Menghadirkan permainan kelereng tradisional dalam bentuk fisika arcade orisinal.
- Menambah game ketangkasan membidik dengan kontrol tarik-lepas yang ramah sentuh.
- Menyediakan peningkatan kesulitan bertahap per level.

## 3. Target pemain

Pemain kasual dan pengguna HP.

## 4. Core loop

1. Bidik dengan menarik ke arah berlawanan dan atur kekuatan tembakan.
2. Lepaskan untuk menembak kelereng penembak ke arah kumpulan kelereng target.
3. Kelereng target yang keluar dari ring sasaran memberi skor.
4. Keluarkan semua target sebelum jatah tembakan habis untuk naik level.

## 5. Kontrol

- **Desktop:** panah kiri/kanan memutar bidikan; tahan `Space` untuk mengisi power lalu lepas untuk menembak; alternatif tarik-lepas dengan mouse. `P`/`Esc` pause; `M` mute.
- **Sentuh:** tarik dari area mana pun di arena ke arah berlawanan bidikan lalu lepas.

## 6. Scope MVP

### Wajib

- Arena lingkaran besar neon, ring sasaran di tengah, kelereng penembak, dan kelereng target berwarna.
- Fisika kelereng: tumbukan elastis massa sama, friksi/damping, pantulan dinding arena.
- Garis bidik, pratinjau lintasan, dan indikator power saat membidik.
- Target keluar ring sasaran memberi +100; beberapa target dalam satu tembakan mendapat bonus combo.
- Jatah tembakan terbatas per level; level naik saat semua target keluar dengan bonus sisa tembakan.
- Target bertambah tiap level (maksimal 10) dan ring sasaran mengecil hingga batas minimum.
- Game over saat jatah tembakan habis dan target masih tersisa; overlay skor, level, rekor, **MAIN LAGI**.
- Rekor skor dan level tersimpan; pause/resume dan auto-pause.

### Fase 2

- Rintangan dan portal di arena.
- Mode tantangan jumlah tembakan tetap.
- Kelereng dengan atribut khusus.

## 7. Aturan dan balancing

- Level 1: 5 target, 6 tembakan; level 3 ke atas: 5 tembakan; target maksimal 10.
- Kelereng penembak mulai di luar ring sasaran; jika berhenti di dalam ring, tembakan berikutnya dari posisi itu; jika di luar ring kembali ke titik awal.
- Tembakan baru hanya bisa dilakukan setelah semua kelereng berhenti.
- Bonus level selesai: 100 poin per sisa tembakan.
- Rekor level menyimpan level tertinggi yang dicapai.

## 8. UI / HUD

- HUD: `skor` (**SKOR**), `level` (**LEVEL**), `peluru` (**TEMBAKAN**), `rekor` (**REKOR**).
- Indikator power dan sudut di dekat penembak saat membidik.
- Overlay hasil: skor, level, rekor skor/level, **MAIN LAGI**.

## 9. Visual dan audio

- Arena gelap dengan ring neon; kelereng digambar sebagai bola kaca berwarna dengan highlight dan bayangan.
- Jejak gerak, partikel benturan, dan efek saat target keluar ring.
- Audio sintetis untuk tembakan, benturan, target keluar, bonus level, dan game over.

## 10. Teknis

- Canvas 2D; loop `requestAnimationFrame` dengan dt dibatasi.
- State: `menu` → `playing` ↔ `paused` → `over`; fase internal: `aim`, `moving`, `levelClear`.
- Rekor: `classicGame.kelerengNeon.bestScore`, `classicGame.kelerengNeon.bestLevel`.
- Debug hook `window.__kelerengDebug()` dengan helper pengujian termasuk `placeTargets(list)`.

## 11. Acceptance criteria

- [ ] Membidik dan menembak berfungsi dengan tarik-lepas (mouse/sentuh) dan keyboard.
- [ ] Semua kelereng berhenti sebelum tembakan berikutnya; tidak ada kelereng macet di luar arena.
- [ ] Target keluar ring menambah skor; combo diberikan bila beberapa keluar dalam satu tembakan.
- [ ] Level naik saat semua target keluar dengan bonus sisa tembakan dan target bertambah.
- [ ] Game over saat jatah habis; rekor tersimpan; restart berfungsi.
- [ ] Pause, resume, dan auto-pause berfungsi.
- [ ] Layout rapi di 1280×900 dan 390×844.

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Kelereng keluar arena tanpa terdeteksi | Clamp posisi dan pantulan dinding; damping cukup |
| Kelereng hampir berhenti terlalu lama | Ambang kecepatan berhenti dan batas waktu gerak |
| Kontrol tarik sulit di HP | Tarik dapat dimulai dari area mana pun di arena |

## 13. Milestone

1. **M1:** arena, kelereng, fisika tumbukan dan dinding.
2. **M2:** bidik, power, penembakan, jatah tembakan.
3. **M3:** target, ring sasaran, level, skor, bonus, game over, rekor.
4. **M4:** polish visual, sentuh, dan audio.

## 14. Di luar scope

- Multiplayer.
- Fisika 3D.
- Aset berlisensi.
