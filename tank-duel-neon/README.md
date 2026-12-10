# Tank Duel Neon

Duel lokal dua pemain di arena neon. Bergerak, bidik dengan arah gerak terakhir, dan hancurkan tank lawan. HP 3 per ronde, dan pemain pertama yang memenangkan 3 ronde menjadi juara.

## Kontrol

- **Pemain 1 (cyan):** `W` `A` `S` `D` bergerak, `F` menembak. Alternatif tembak: `Space`.
- **Pemain 2 (pink):** panah atas/kiri/bawah/kanan bergerak, `Enter` menembak. Alternatif: `NumpadEnter`.
- `R` mengulang pertandingan (dengan konfirmasi), `P`/`Esc` pause, `M` mute.
- Game ini dirancang untuk dua pemain di satu keyboard; tidak ada kontrol sentuh.

## Fitur

- Arena 16×12 dengan enam penghalang statis dan layout simetris.
- Tank 1,2×1,2 dengan kecepatan 4 unit/detik; arah meriam mengikuti arah gerak terakhir.
- Peluru 14 unit/detik dengan cooldown 0,7 detik; hancur saat mengenai penghalang atau dinding.
- HP 3 per ronde, damage ledakan, partikel, jejak peluru, dan screen shake.
- Countdown 3-2-1, hasil ronde, ronde seri yang diulang, dan pertandingan pertama ke 3 ronde.
- Pause, mute, rematch, dan rekor kemenangan all-time tersimpan.
- Rekor: `classicGame.tankDuel.winsP1`, `.winsP2`.
