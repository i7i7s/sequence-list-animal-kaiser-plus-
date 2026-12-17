<p align="center">
  <img src="docs/banner.svg" alt="AK+ Ver. 4 Sequence Tracker: catat 2 kartu, lihat kartu berikutnya dan jarak koin ke kartu langka incaranmu" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="Lisensi MIT" src="https://img.shields.io/badge/lisensi-MIT-161412?style=flat-square"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-161412?style=flat-square&logo=react">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D-161412?style=flat-square&logo=threedotjs">
  <img alt="TypeScript 5.8" src="https://img.shields.io/badge/TypeScript-5.8-161412?style=flat-square&logo=typescript">
</p>

# AK+ Sequence Tracker (Ver. 3 dan Ver. 4)

Aplikasi web untuk pemain **Animal Kaiser Plus+ Ver. 3 dan Ver. 4** di arena seperti Timezone atau Amazone. Catat kartu yang keluar dari mesin, lalu aplikasi ini menunjukkan:

- **posisi mesin**: Deck A, B, C, atau D, dan nomor 1 sampai 150 (termasuk siklus isi ulang A → B → C → D → A);
- **kartu terbaik di deck itu dalam tampilan 3D Three.js** dengan gambar kartu resmi begitu posisi terkunci;
- **kartu yang keluar berikutnya**;
- **berapa koin lagi** sampai kartu langka incaranmu keluar: Siegfried (Ultra), Gold, Illustration (PAK), Silver, atau Bronze.

Semua jalan di browser. Tidak perlu akun, tidak ada server, dan catatanmu tetap ada walau halaman dimuat ulang.

| HP | Desktop |
| --- | --- |
| <img src="docs/screenshot-mobile.png" alt="Tampilan HP saat posisi terkunci di Deck C nomor 54" width="280"> | <img src="docs/screenshot-desktop.png" alt="Tampilan desktop dengan daftar 12 kartu berikutnya" width="560"> |

## Halaman

| Alamat | Isi |
| --- | --- |
| `/` | Beranda: pilih kartu incaran, jelajahi panggung hadiah utama 3D dan isi tiap deck |
| `/deck` | Catat kartu yang keluar, lihat kartu terbaik 3D saat terkunci, dan ikuti urutan mesin |
| `/urutan` | Daftar urutan lengkap 150 kartu untuk Deck A sampai D, tabel 4 deck yang bisa digeser di HP, dan pratinjau 3D kartu langka |
| `/koleksi` | Tandai kartu yang sudah kamu punya per versi (Ver. 4: 84 kartu, Ver. 3: 81 kartu, sesuai daftar resmi Bandai Namco) dan lihat berapa kartu lagi untuk melengkapinya |
| `/faq` | Pertanyaan yang sering ditanyakan |
| `/tentang` | Cara kerja, sumber data, privasi, dan penafian |

Pilihan versi memakai tanda pagar, misalnya `/#v3` untuk Ver. 3. Tanpa pagar, halaman membuka Ver. 4.

## Cara pakai

1. **Catat kartu pertama.** Ketik kode di pojok kartu (misalnya `M036`) lewat papan kode, atau cari namanya. Cukup ketik sebagian nama, dan salah ketik sedikit tetap ketemu.
2. **Ketuk kartu kedua** dari daftar kartu yang mungkin keluar. Biasanya posisi langsung terkunci di sini dan kartu terbaik di deck tersebut langsung muncul dalam 3D.
3. **Ikuti mesinnya.** Ketuk **Sesuai (+1 koin)** setiap kartu yang keluar sama dengan tebakan. Kalau berbeda, ketuk **Beda** lalu catat kartu yang benar-benar keluar.

Kalau urutan yang dicatat tidak ada di Deck A sampai D, aplikasi menjelaskan kemungkinan penyebabnya. Kartu mungkin salah ketuk, atau isi mesin sudah diacak pegawai arena. Aplikasi juga menyarankan bertanya ke petugas arena.

## Seberapa cepat posisi terkunci

Mesin tidak selalu mengeluarkan kartu dari nomor 1 ke 150. Kadang urutannya mundur, dari 150 ke 1. Saat satu deck habis, mesin juga mengisi ulang berurutan dari Deck A ke B, C, D, lalu kembali ke A. Aplikasi mencoba kedua arah dan seluruh siklus 600 kartu sekaligus, jadi arah dan peralihan deck ketahuan sendiri dari kartu yang dicatat.

Kami menguji semua 1.200 titik awal di tiap versi (4 deck × 150 posisi × 2 arah, termasuk peralihan isi ulang antar deck):

| Kartu yang perlu dicatat | Ver. 4 | Ver. 3 |
| --- | --- | --- |
| 2 kartu | 818 (68,2%) | 740 (61,7%) |
| 3 kartu | 368 (30,7%) | 450 (37,5%) |
| 4 kartu | 14 (1,2%) | 10 (0,8%) |

Aplikasi sengaja **tidak pernah mengunci dengan 1 kartu**. Beberapa kartu langka, misalnya Siegfried, hanya muncul sekali di seluruh deck. Satu kartu salah ketuk bisa membuat posisi terkunci di tempat yang salah.

## Fitur

- Papan kode A, S, M dan angka 0 sampai 9. Tombol yang tidak mungkin dipakai otomatis mati.
- Pencarian nama dan alias, tahan salah ketik. Kode juga dikenali dalam bentuk pendek: `m36` menjadi `M036`, `a7e` menjadi `A007E`, dan `a11pak` menjadi `A011PAK`.
- Arah mesin dikenali otomatis: maju (1 ke 150) atau mundur (150 ke 1).
- Siklus isi ulang antar deck (Deck A → B → C → D → A): radar kartu langka dan daftar kartu berikutnya otomatis melintasi batas #150 ke deck berikutnya.
- Urutan 150 kartu ke depan lintas isi ulang deck: kartu langka selalu terlihat dengan gambar resmi, kartu incaran ditandai, dan kartu biasa diringkas tapi bisa dibuka.
- Semua tombol minimal 44 piksel dan tombol utama ada di jangkauan jempol. Warnanya kontras untuk ruangan mal yang terang.
- Seluruh animasi 3D dan efek interaksi (kartu terbaik saat deck terkunci, panggung hadiah utama 3D, latar papan skor reaktif, lempar koin +1, tanda konstruksi 3D, dan pratinjau kartu langka 3D) memakai Three.js WebGL. Animasi berkurang otomatis jika perangkat diatur untuk mengurangi gerak.
- Getar singkat saat posisi terkunci atau urutan tidak cocok, di HP yang mendukung.
- Di laptop, kode bisa diketik langsung dari keyboard. Tekan Enter untuk memilih hasil teratas.
- Peluang tiap deck (A sampai D) langsung tampil setelah kartu pertama, dan tiap kandidat kartu berikutnya diberi persen peluangnya.
- Saat kandidat kartu berikutnya banyak, daftarnya bisa disaring dengan mengetik kode atau nama.
- Tombol Ulang bisa dibatalkan selama beberapa detik, jadi catatan tidak hilang kalau tidak sengaja terketuk.
- Layar HP tetap menyala selama melacak, di browser yang mendukung.
- Bisa dipasang di layar utama HP dan tetap terbuka tanpa sinyal setelah dibuka sekali.
- Kartu incaran: pilih kartu terbaik di mesin (bawaan), satu jenis kelangkaan, atau satu kartu tertentu. Kalau mesinmu tidak punya di deck aktif, aplikasi memberi tahu deck lain yang punya, menghitung jarak lewat isi ulang, dan menawarkan pilihan terbaik di deck sekarang.
- Pilihan versi lewat kartu yang bisa digeser. Ver. 3 dan Ver. 4 sudah bisa dilacak dengan catatan tersimpan terpisah per versi. Ver. 1 dan Ver. 2 sudah rilis tapi datanya belum ada, Ver. 5 dan 6 belum rilis. Versi baru, termasuk kemungkinan seri Evolution, cukup ditambah di `src/lib/version.ts`.

## Menjalankan di komputer

Perlu Node.js 22 atau lebih baru.

```bash
npm install
npm run dev      # server pengembangan di http://localhost:5173
npm test         # unit test (Vitest)
npm run build    # hasil siap unggah di folder dist/
```

## Deploy

Proyek ini sudah punya `vercel.json` dan `netlify.toml` (termasuk aturan rewrite `/card-art/*` untuk memuat tekstur kartu resmi di Three.js tanpa hambatan CORS).

- **Vercel:** Add New → Project → pilih repo ini → Deploy. Framework terdeteksi sebagai Vite.
- **Netlify:** Add new site → Import from Git → pilih repo ini. Perintah build dan folder `dist` sudah diatur.

## Struktur

```
src/
  data/sequences.ts     Ver. 4: 600 slot (Deck A–D × 150) dan katalog 80 kartu beserta aliasnya
  data/v3.ts            Ver. 3: 600 slot (Deck A–D × 150) dan katalog 81 kartu beserta aliasnya
  data/index.ts         daftar mesin pelacak per versi (v3 dan v4)
  lib/engine.tsx        React Context untuk menyediakan mesin dan versi aktif
  lib/predictor.ts      pabrik mesin pencocokan siklus 600 kartu, kandidat berikutnya, radar, pencarian
  lib/predictor.test.ts uji semua 1.200 titik awal (dua arah) untuk Ver. 3 dan Ver. 4 + URL gambar kartu
  lib/version.ts        daftar versi Animal Kaiser+, jadwal rilis, dan status datanya
  lib/wakeLock.ts       menjaga layar tetap menyala selama melacak
  lib/goal.ts           kartu incaran, kartu terbaik di mesin, dan jarak isi ulang antar deck
  lib/route.ts          alamat halaman: /, /deck, /urutan, /faq, /tentang
  lib/art.ts            pemetaan URL gambar resmi kartu langka (Ver. 3 & Ver. 4) lewat proxy same-origin
  lib/three/            pabrik tekstur kartu 3D Three.js + bus efek animasi global
  components/three/     panggung kartu 3D, galeri hadiah utama 3D, latar papan skor, dan efek 3D
  components/           papan skor, papan kode, daftar urutan lengkap, layar tiap tahap
public/sw.js            mode offline: halaman dari jaringan dulu, aset dari cache
```

## Sumber data

Daftar urutan kartu Ver. 3 (600 slot, 81 kartu unik, 36 perbaikan ejaan dan label) dan Ver. 4 (600 slot, 80 kartu unik, 32 perbaikan ejaan) sudah diperiksa ulang agar cocok dengan kode resmi. Kalau kamu menemukan urutan yang berbeda di mesin, silakan buka *issue*.

## Penafian

Ini proyek penggemar dan **tidak berafiliasi dengan, disponsori, atau disetujui oleh Bandai Namco**. Animal Kaiser dan nama kartunya adalah merek dagang pemiliknya masing-masing.

## Lisensi

Kode dirilis dengan [lisensi MIT](LICENSE).
