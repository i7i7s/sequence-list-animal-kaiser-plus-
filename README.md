<p align="center">
  <img src="docs/banner.svg" alt="AK+ Ver. 4 Sequence Tracker: catat 2 kartu, lihat kartu berikutnya dan jarak koin ke kartu langka incaranmu" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="Lisensi MIT" src="https://img.shields.io/badge/lisensi-MIT-161412?style=flat-square"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-161412?style=flat-square&logo=react">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-161412?style=flat-square&logo=typescript">
  <img alt="142 tes lulus" src="https://img.shields.io/badge/tes-142%20lulus-15803d?style=flat-square">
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

## Halaman

| Alamat | Isi |
| --- | --- |
| `/` | Beranda: pilih kartu incaran, lihat hadiah utama dan isi tiap deck |
| `/deck` | Catat kartu yang keluar dan ikuti urutan mesin |
| `/faq` | Pertanyaan yang sering ditanyakan |
| `/tentang` | Cara kerja, sumber data, privasi, dan penafian |

Pilihan versi memakai tanda pagar, misalnya `/#v2` untuk halaman Ver. 2.

## Cara pakai

1. **Catat kartu pertama.** Ketik kode di pojok kartu (misalnya `M036`) lewat papan kode, atau cari namanya. Cukup ketik sebagian nama, dan salah ketik sedikit tetap ketemu.
2. **Ketuk kartu kedua** dari daftar kartu yang mungkin keluar. Biasanya posisi langsung terkunci di sini.
3. **Ikuti mesinnya.** Ketuk **Sesuai (+1 koin)** setiap kartu yang keluar sama dengan tebakan. Kalau berbeda, ketuk **Beda** lalu catat kartu yang benar-benar keluar.

Kalau urutan yang dicatat tidak ada di Deck A sampai D, aplikasi menjelaskan kemungkinan penyebabnya. Kartu mungkin salah ketuk, atau isi mesin sudah diacak pegawai arena. Aplikasi juga menyarankan bertanya ke petugas arena.

## Seberapa cepat posisi terkunci

Mesin tidak selalu mengeluarkan kartu dari nomor 1 ke 150. Kadang urutannya mundur, dari 150 ke 1. Aplikasi mencoba kedua arah sekaligus, jadi arah mesin ketahuan sendiri dari kartu yang dicatat.

Kami menguji semua 1.200 titik awal (4 deck × 150 posisi × 2 arah):

| Kartu yang perlu dicatat | Jumlah titik awal |
| --- | --- |
| 2 kartu | 814 (67,8%) |
| 3 kartu | 372 (31,0%) |
| 4 kartu | 14 (1,2%) |

Aplikasi sengaja **tidak pernah mengunci dengan 1 kartu**. Beberapa kartu langka, misalnya Siegfried, hanya muncul sekali di seluruh deck. Satu kartu salah ketuk bisa membuat posisi terkunci di tempat yang salah.

## Fitur

- Papan kode A, S, M dan angka 0 sampai 9. Tombol yang tidak mungkin dipakai otomatis mati.
- Pencarian nama dan alias, tahan salah ketik. Kode juga dikenali dalam bentuk pendek: `m36` menjadi `M036`, dan `a11pak` menjadi `A011PAK`.
- Arah mesin dikenali otomatis: maju (1 ke 150) atau mundur (150 ke 1).
- Radar kartu langka, termasuk saat urutan melewati batas nomor 150 dan nomor 1.
- Urutan satu putaran penuh ke depan: kartu langka selalu terlihat, kartu incaran ditandai, dan kartu biasa diringkas tapi bisa dibuka.
- Semua tombol minimal 44 piksel dan tombol utama ada di jangkauan jempol. Warnanya kontras untuk ruangan mal yang terang.
- Animasi untuk perpindahan tahap, kartu baru, penghitung koin, dan tanda terkunci. Animasi berkurang otomatis jika perangkat diatur untuk mengurangi gerak.
- Getar singkat saat posisi terkunci atau urutan tidak cocok, di HP yang mendukung.
- Di laptop, kode bisa diketik langsung dari keyboard. Tekan Enter untuk memilih hasil teratas.
- Peluang tiap deck (A sampai D) langsung tampil setelah kartu pertama, dan tiap kandidat kartu berikutnya diberi persen peluangnya.
- Saat kandidat kartu berikutnya banyak, daftarnya bisa disaring dengan mengetik kode atau nama.
- Tombol Ulang bisa dibatalkan selama beberapa detik, jadi catatan tidak hilang kalau tidak sengaja terketuk.
- Layar HP tetap menyala selama melacak, di browser yang mendukung.
- Bisa dipasang di layar utama HP dan tetap terbuka tanpa sinyal setelah dibuka sekali.
- Kartu incaran: pilih kartu terbaik di mesin (bawaan), satu jenis kelangkaan, atau satu kartu tertentu. Aplikasi menunjukkan deck mana yang punya kartu itu. Kalau mesinmu tidak punya, aplikasi memberi tahu deck lain yang punya dan menawarkan pilihan terbaik di mesin ini.
- Beranda dengan kartu hadiah 3D yang miring mengikuti jari atau mouse. Gambar kartu bisa ditambah nanti lewat `src/lib/art.ts`.
- Pilihan versi lewat kartu yang bisa digeser. Ver. 1 sampai 3 sudah rilis tapi datanya belum ada, Ver. 5 dan 6 belum rilis. Versi baru, termasuk kemungkinan seri Evolution, cukup ditambah di `src/lib/version.ts`.

## Menjalankan di komputer

Perlu Node.js 22 atau lebih baru.

```bash
npm install
npm run dev      # server pengembangan di http://localhost:5173
npm test         # 142 unit test (Vitest)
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
  lib/predictor.test.ts uji semua 1.200 titik awal (dua arah), batas #150/#1, urutan tidak cocok, pencarian
  lib/version.ts        daftar versi Animal Kaiser+, jadwal rilis, dan status datanya
  lib/wakeLock.ts       menjaga layar tetap menyala selama melacak
  lib/goal.ts           kartu incaran, kartu terbaik di mesin, dan letak kartu di tiap deck
  lib/route.ts          alamat halaman: /, /deck, /faq, /tentang
  lib/art.ts            tempat gambar kartu hadiah (masih kosong)
public/sw.js            mode offline: halaman dari jaringan dulu, aset dari cache
  components/           papan skor, papan kode dan pencarian nama, layar tiap tahap
```

## Sumber data

Urutan kartu diambil dari dokumen komunitas *Goods Archive: Animal Kaiser Plus+ Sequence List (Version 4)*. Kami memeriksa ulang datanya dan memperbaiki 32 salah ketik nama kartu agar cocok dengan kode resmi. Kalau kamu menemukan urutan yang berbeda di mesin, silakan buka *issue*.

## Penafian

Ini proyek penggemar dan **tidak berafiliasi dengan, disponsori, atau disetujui oleh Bandai Namco**. Animal Kaiser dan nama kartunya adalah merek dagang pemiliknya masing-masing. Logo dan gambar di repo ini dibuat khusus untuk proyek ini.

## Lisensi

Kode dirilis dengan [lisensi MIT](LICENSE).
