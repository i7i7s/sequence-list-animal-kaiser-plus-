# Prompt gambar untuk dashboard 3D

Semua gambar untuk dashboard AK+ Tracker dibuat di Gemini. Salin satu blok prompt, kirim, simpan hasilnya dengan nama file yang tertulis, lalu lanjut ke prompt berikutnya.

## Sebelum mulai

- Kirim semua prompt **berurutan dalam satu chat Gemini**. Mulai gambar ke-2 ada kalimat "Same style as the previous image" supaya gayanya seragam.
- Kalau hasilnya tidak transparan, ganti `transparent background` dengan `plain solid chroma green #00FF00 background`. Hijaunya nanti dihapus.
- Kalau ada hasil yang kurang pas, minta ulang di chat yang sama, misalnya "make the pose more dynamic" atau "make it less cute and more powerful".
- Simpan semua file di folder `public/art/`.
- Jangan menambahkan "Animal Kaiser", nama karakter game, atau gambar kartu resmi ke prompt. Semua gambar di sini rancangan sendiri, jadi aman dipakai di web publik.
- Warna aura mengikuti kelangkaan: emas untuk Gold, biru untuk PAK, merah-emas untuk Ultra.
- Kalau hasilnya masih kurang garang, tambahkan "more aggressive, battle scars, intense glowing eyes" di chat yang sama.

## Daftar gambar

| No | File | Dipakai untuk | Deck |
| --- | --- | --- | --- |
| 1 | `gorilla.png` | Gold, Lowland Gorilla | A |
| 2 | `cobra.png` | Gold, King Cobra | B |
| 3 | `shark.png` | Gold, Great White Shark | D |
| 4 | `panda.png` | PAK, Giant Panda | A |
| 5 | `polarbear.png` | PAK, Polar Bear | B |
| 6 | `alligator.png` | PAK, American Alligator | C |
| 7 | `tarantula.png` | PAK, Starburst Tarantula | D |
| 8 | `ultra.png` | Kartu Ultra (nama "Siegfried" tetap tampil sebagai teks) | C |
| 9 | `mystery.png` | Kartu "EVO?" dan versi yang belum rilis | - |
| 10 | `arena-phone.png` | Latar dashboard di HP | - |
| 11 | `arena-desktop.png` | Latar dashboard di desktop | - |

## 1. Lowland Gorilla, `gorilla.png`

```
Semi-realistic 3D CGI of a western lowland gorilla beating its chest in a powerful stance, surrounded by a glowing golden energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 2. King Cobra, `cobra.png`

```
Same style as the previous image. Semi-realistic 3D CGI of a king cobra rearing up with its hood fully spread, body coiled, surrounded by a glowing golden energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 3. Great White Shark, `shark.png`

```
Same style as the previous image. Semi-realistic 3D CGI of a great white shark lunging forward with jaws open, body in a dynamic curve, surrounded by a glowing golden energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 4. Giant Panda, `panda.png`

```
Same style as the previous image. Semi-realistic 3D CGI of a giant panda standing on its hind legs in a fierce martial-arts fighting stance, surrounded by a glowing electric blue energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 5. Polar Bear, `polarbear.png`

```
Same style as the previous image. Semi-realistic 3D CGI of a polar bear roaring while standing on its hind legs, surrounded by a glowing electric blue energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 6. American Alligator, `alligator.png`

```
Same style as the previous image. Semi-realistic 3D CGI of an American alligator with jaws wide open in a low crawling pose, surrounded by a glowing electric blue energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 7. Starburst Tarantula, `tarantula.png`

```
Same style as the previous image. Semi-realistic 3D CGI of a starburst baboon tarantula raising its front legs in a threat pose, surrounded by a glowing electric blue energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 8. Kartu Ultra, `ultra.png`

Makhluk legenda rancangan sendiri untuk kartu paling langka. Di aplikasi, nama kartunya tetap tertulis "Siegfried".

```
Same style as the previous image. Semi-realistic 3D CGI of an original mythical beast: a majestic golden dragon with glowing amber crystal horns and polished gold scale armor, wings half spread, standing proudly on a small rock, surrounded by a glowing fiery red and gold energy aura, fierce battle-ready expression, highly detailed fur, scales and muscles, trading card game hero art style, cinematic rim lighting, high contrast, dramatic shadows, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 9. Bos misterius, `mystery.png`

Untuk kartu "EVO?" dan versi yang belum rilis. Sengaja dibuat sebagai siluet.

```
Same style as the previous image. Semi-realistic 3D CGI of an original mysterious giant beast shown almost entirely as a dark silhouette, only its glowing yellow eyes and a faint golden rim light outlining horns and a massive body, rising out of thick swirling smoke, fierce presence, trading card game boss art style, dramatic backlight, three-quarter view, full body, centered, slight low camera angle, transparent background, no text, no logo, no card frame, no border, square 1:1, high resolution
```

## 10. Latar dashboard HP, `arena-phone.png`

Latar ini **tidak** transparan.

```
Semi-realistic 3D CGI of an empty arcade battle arena stage seen from slightly above, a round glowing platform in the center with golden yellow light rings, dark charcoal floor with subtle diagonal yellow hazard stripes at the edges, soft spotlights from above, light haze in the air, cinematic trading card game style, no characters, no text, no logo, no people, vertical 9:16, high resolution
```

## 11. Latar dashboard desktop, `arena-desktop.png`

Latar ini juga **tidak** transparan.

```
Same style as the previous image. Semi-realistic 3D CGI of the same empty arcade battle arena stage, wide view, the round glowing platform placed on the left third of the frame with empty dark space on the right for interface panels, golden yellow light rings, dark charcoal floor with subtle diagonal yellow hazard stripes at the edges, soft spotlights from above, light haze in the air, no characters, no text, no logo, no people, horizontal 16:9, high resolution
```

## Setelah semua gambar jadi

1. Taruh kesebelas file di `public/art/` dengan nama persis seperti di tabel.
2. Kabari, nanti gambarnya dipasang ke dashboard. Latar hijau, kalau ada, dihapus, lalu ukuran filenya dikecilkan supaya web tetap cepat dibuka di HP.

## 12. Logo aplikasi, `logo.png`

Logo dipakai sebagai ikon kecil (favicon 32 piksel, ikon HP 192 dan 512 piksel), jadi bentuknya harus tetap jelas saat sangat kecil. Pakai salah satu dari tiga pilihan di bawah. Semuanya tanpa tulisan, karena pembuat gambar AI sering salah menulis huruf. Logo ini gambar asli proyek ini, jadi jangan meniru logo resmi Animal Kaiser atau Bandai Namco.

**Pilihan A: kepala hewan maskot (paling hidup)**

```
App icon logo of an original fierce cartoon beast head, a mix of a lion and a wolf, facing forward, confident grin, bold thick black outlines, flat colors in golden yellow #FACC15 and charcoal black #161412 with a small red #EF4444 accent in the eyes, a playing card shape tilted behind the head like a shield, dynamic and energetic mascot style like an esports team logo, simple shapes that stay readable at 32 pixels, centered, square 1:1, solid white background, no text, no letters, no gradient mess, no 3D render, vector style
```

**Pilihan B: kartu yang keluar dari mesin (paling dekat dengan fungsi aplikasi)**

```
App icon logo of a trading card shooting out of a slot with motion speed lines, the card tilted at an angle with a bright golden yellow #FACC15 face and a small claw scratch mark on it, three curved radar signal arcs next to the card, thick black #161412 outlines, rounded square app icon with a charcoal black #161412 background, playful arcade energy, flat vector style, bold simple shapes readable at 32 pixels, centered, square 1:1, no text, no letters, no 3D render
```

**Pilihan C: cakar dan kartu dalam lencana (paling rapi dan sederhana)**

```
Minimal app icon logo, a bold golden yellow #FACC15 rounded square badge with thick charcoal black #161412 outline, inside it a single trading card tilted 10 degrees with three diagonal claw slash marks cutting across it, one small red #EF4444 dot like a tracking marker, flat vector, geometric, high contrast, simple enough to read at 32 pixels, centered, square 1:1, solid white background, no text, no letters, no gradient, no 3D render
```

Tips:

- Minta 4 variasi, lalu pilih yang paling jelas saat gambarnya diperkecil.
- Kalau hasilnya terlalu ramai, tambahkan `fewer details, thicker lines` di akhir prompt.
- Kalau muncul tulisan atau huruf aneh, ulangi dengan tambahan `absolutely no text` di akhir.
- Simpan hasil terbaik sebagai `public/art/logo.png`, minimal 1024 × 1024 piksel. Nanti dibuat ulang menjadi favicon, ikon HP, dan ikon di header.
