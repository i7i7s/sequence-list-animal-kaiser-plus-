<p align="center">
  <img src="docs/banner.svg" alt="AK+ Ver. 4 Sequence Tracker: catat 2 kartu, lihat kartu berikutnya dan jarak koin ke kartu langka incaranmu" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="Lisensi MIT" src="https://img.shields.io/badge/lisensi-MIT-161412?style=flat-square"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-161412?style=flat-square&logo=react">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-161412?style=flat-square&logo=typescript">
  <img alt="121 tes lulus" src="https://img.shields.io/badge/tes-121%20lulus-15803d?style=flat-square">
</p>

# AK+ Ver. 4 Sequence Tracker

Aplikasi web untuk pemain **Animal Kaiser Plus+ Ver. 4** di arena seperti Timezone atau Amazone. Catat kartu yang keluar dari mesin, lalu aplikasi ini menunjukkan:

- **posisi mesin**: Deck A, B, C, atau D, dan nomor 1 sampai 150;
- **kartu yang keluar berikutnya**;
- **berapa koin lagi** sampai kartu langka incaranmu keluar: Siegfried (Ultra), Gold, Illustration (PAK), Silver, atau Bronze.

Semua jalan di browser. Tidak perlu akun, tidak ada server, dan catatanmu tetap ada walau halaman dimuat ulang.

| HP | Desktop |
| --- | --- |
| <img src="docs/screenshot-mobile.png" alt="Tampilan HP saat posisi terkunci di Deck C nomor 54" width="280"> | <img src="docs/screenshot-desktop.png" alt="Tampilan desktop dengan daftar 12 kartu berikutnya" width="560"> |

## Cara pakai

1. **Catat kartu pertama.** Ketik kode di pojok kartu (misalnya `M036`) lewat papan kode, atau cari namanya. Cukup ketik sebagian nama, dan salah ketik sedikit tetap ketemu.
2. **Ketuk kartu kedua** dari daftar kartu yang mungkin keluar. Biasanya posisi langsung terkunci di sini.
3. **Ikuti mesinnya.** Ketuk **Sesuai (+1 koin)** setiap kartu yang keluar sama dengan tebakan. Kalau berbeda, ketuk **Beda** lalu catat kartu yang benar-benar keluar.

Kalau urutan yang dicatat tidak ada di Deck A sampai D, aplikasi menjelaskan kemungkinan penyebabnya. Kartu mungkin salah ketuk, ada orang lain yang main di sela-sela, atau isi mesin sudah diacak. Aplikasi juga menyarankan bertanya ke petugas arena.

## Seberapa cepat posisi terkunci

Kami menguji semua 600 titik awal (4 deck × 150 posisi):

| Kartu yang perlu dicatat | Jumlah titik awal |
| --- | --- |
| 2 kartu | 477 (79,5%) |
| 3 kartu | 121 (20,2%) |
| 4 kartu | 2 (0,3%) |

Aplikasi sengaja **tidak pernah mengunci dengan 1 kartu**. Beberapa kartu langka, misalnya Siegfried, hanya muncul sekali di seluruh deck. Satu kartu salah ketuk bisa membuat posisi terkunci di tempat yang salah.

## Fitur

- Papan kode A, S, M dan angka 0 sampai 9. Tombol yang tidak mungkin dipakai otomatis mati.
- Pencarian nama dan alias, tahan salah ketik. Kode juga dikenali dalam bentuk pendek: `m36` menjadi `M036`, dan `a11pak` menjadi `A011PAK`.
- Radar kartu langka, termasuk saat urutan melewati nomor 150 dan kembali ke nomor 1.
- Semua tombol minimal 44 piksel dan tombol utama ada di jangkauan jempol. Warnanya kontras untuk ruangan mal yang terang.
- Animasi untuk perpindahan tahap, kartu baru, penghitung koin, dan tanda terkunci. Animasi berkurang otomatis jika perangkat diatur untuk mengurangi gerak.
- Getar singkat saat posisi terkunci atau urutan tidak cocok, di HP yang mendukung.
- Di laptop, kode bisa diketik langsung dari keyboard. Tekan Enter untuk memilih hasil teratas.
- Peluang tiap deck (A sampai D) langsung tampil setelah kartu pertama, dan tiap kandidat kartu berikutnya diberi persen peluangnya.
- Saat kandidat kartu berikutnya banyak, daftarnya bisa disaring dengan mengetik kode atau nama.
- Tombol Ulang bisa dibatalkan selama beberapa detik, jadi catatan tidak hilang kalau tidak sengaja terketuk.
- Layar HP tetap menyala selama melacak, di browser yang mendukung.
- Bisa dipasang di layar utama HP dan tetap terbuka tanpa sinyal setelah dibuka sekali.
- Pilihan versi lewat kartu yang bisa digeser. Ver. 1 sampai 3 sudah rilis tapi datanya belum ada, Ver. 5 dan 6 belum rilis. Versi baru, termasuk kemungkinan seri Evolution, cukup ditambah di `src/lib/version.ts`.

## Menjalankan di komputer

Perlu Node.js 22 atau lebih baru.

```bash
npm install
npm run dev      # server pengembangan di http://localhost:5173
npm test         # 121 unit test (Vitest)
npm run build    # hasil siap unggah di folder dist/
```

## Deploy

Proyek ini sudah punya `vercel.json` dan `netlify.toml`.

- **Vercel:** Add New → Project → pilih repo ini → Deploy. Framework terdeteksi sebagai Vite.
- **Netlify:** Add new site → Import from Git → pilih repo ini. Perintah build dan folder `dist` sudah diatur.

## Struktur

```
src/
  data/sequences.ts     600 slot (Deck A–D × 150) dan katalog 80 kartu beserta aliasnya
  lib/predictor.ts      pencocokan melingkar mod 150, kandidat berikutnya, radar, pencarian
  lib/predictor.test.ts uji semua 600 titik awal, batas #150→#1, urutan tidak cocok, pencarian
  lib/version.ts        daftar versi Animal Kaiser+, jadwal rilis, dan status datanya
  lib/wakeLock.ts       menjaga layar tetap menyala selama melacak
public/sw.js            mode offline: halaman dari jaringan dulu, aset dari cache
  components/           papan skor, papan kode dan pencarian nama, layar tiap tahap
```

## Sumber data

Urutan kartu diambil dari dokumen komunitas *Goods Archive: Animal Kaiser Plus+ Sequence List (Version 4)*. Kami memeriksa ulang datanya dan memperbaiki 32 salah ketik nama kartu agar cocok dengan kode resmi. Kalau kamu menemukan urutan yang berbeda di mesin, silakan buka *issue*.

## Penafian

Ini proyek penggemar dan **tidak berafiliasi dengan, disponsori, atau disetujui oleh Bandai Namco**. Animal Kaiser dan nama kartunya adalah merek dagang pemiliknya masing-masing. Logo dan gambar di repo ini dibuat khusus untuk proyek ini.

## Lisensi

Kode dirilis dengan [lisensi MIT](LICENSE).
