# Kota Neon 3D

Mini game 3D low-poly: mengemudi di kota neon, mengantar paket ke marker pink sebelum waktu habis.

Dibuat dengan **Three.js** (disimpan lokal di `vendor/`), jadi tetap bisa dimainkan tanpa internet.

## Cara main

1. Buka `index.html` di browser.
2. Klik **MULAI**.
3. Ikuti panah kompas / titik pink di minimap.
4. Dekati marker pink untuk mengantar paket.
5. Setiap paket: **+100 skor** dan **+8 detik**.
6. Waktu habis = game over.

## Kontrol

| Aksi | Tombol |
| --- | --- |
| Gas | `W` / `↑` |
| Rem / mundur | `S` / `↓` |
| Belok kiri | `A` / `←` |
| Belok kanan | `D` / `→` |
| Rem tangan | `Spasi` |
| Pause | `P` / `Esc` |
| Sentuh | Joystick di layar HP |

## Fitur

- Kota 3D low-poly prosedural
- Mobil dengan fisika sederhana dan kamera follow
- Target paket + kompas + minimap
- Timer, skor, dan high score (`localStorage`)
- Efek partikel, suara, dan shake saat menabrak
- Kontrol keyboard dan joystick sentuh
- Responsif untuk desktop dan HP

## Struktur

```
kota-3d/
├─ index.html
├─ style.css
├─ game.js
├─ vendor/
│  └─ three.min.js
└─ README.md
```

Three.js digunakan di bawah lisensi MIT.
