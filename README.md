<p align="center">
  <img src="docs/banner-velvet-crimson.svg" alt="Animal Kaiser Plus+ Velvet Crimson Console: pelacak urutan mesin 4x150, log lapangan Ver. 5 Singapura, binder koleksi 1.696 kartu 21 versi, dan rekomendasi deck turnamen G-T-P" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="Lisensi MIT" src="https://img.shields.io/badge/lisensi-MIT-361317?style=flat-square"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-361317?style=flat-square&logo=react">
  <img alt="Three.js 3D" src="https://img.shields.io/badge/Three.js-3D-361317?style=flat-square&logo=threedotjs">
  <img alt="TypeScript 5.8" src="https://img.shields.io/badge/TypeScript-5.8-361317?style=flat-square&logo=typescript">
  <img alt="21 Versi 1.696 Kartu" src="https://img.shields.io/badge/katalog-21_versi_%E2%80%A2_1.696_kartu-991B1B?style=flat-square">
</p>

# Animal Kaiser Plus+ Sequence Tracker dan Master Binder (Ver. 1 hingga Evolution 8 DX)

Aplikasi web satu tangan untuk pemain **Animal Kaiser** di arena arkade seperti Timezone atau Amazone, sekaligus ruang kurasi koleksi dan perakit deck di rumah. Seluruh antarmuka dibangun dengan bahasa desain **Velvet Crimson Colosseum Console** ([DESIGN.md](DESIGN.md)) yang mendukung **Mode Gelap** untuk ruang arkade redup dan **Mode Terang** untuk area mal terang.

Saat berdiri di depan mesin, catat 2 sampai 3 kartu yang keluar untuk langsung mengetahui:

- **posisi mesin saat ini**: Deck A, B, C, atau D pada nomor urut 1 sampai 150, baik urutan maju (`1 -> 150`) maupun terbalik (`150 -> 1`);
- **siklus isi ulang antar deck**: hitungan koin otomatis menembus batas kartu ke-150 mengikuti urutan `Deck A -> B -> C -> D -> A`;
- **jarak koin pasti ke kartu incaran**: misalnya `3 koin lagi` menuju `A061 Siegfried` (Ultra Rare), lengkap dengan panggung kartu 3D Three.js dan pindaian kartu resmi;
- **pencatat lapangan tanpa sequence**: untuk mesin yang daftar urutannya belum dipetakan seperti **AK+ Ver. 5 Singapura**, tersedia pencatat kartu keluar per mesin (`Mesin A` sampai `Mesin D`) beserta penghitung jarak sejak Gold atau Ultra terakhir;
- **kesiapan deck turnamen G-T-P**: cocokkan koleksi kartu lintas 21 versi dengan 32 racikan juara turnamen, paket resmi Bandai Namco, dan meja racik **Lab G-T-P**.

Semua fitur berjalan langsung di browser tanpa akun dan tanpa server eksternal. Catatan mesin, isi binder koleksi, serta deck rakitanmu tersimpan aman per versi di perangkat dan tetap bisa dibuka saat sinyal lemah di dalam arena.

## Pratinjau konsol Velvet Crimson

### Tampilan terbaru: menu bernomor, cara pakai di Beranda, dan gambar kartu asli

| Beranda dengan kartu cara pakai bernomor 1 sampai 6 | Rekomendasi deck dengan statistik kartu cetak asli |
| --- | --- |
| <img src="docs/screenshot-v3-home.png" alt="Beranda dengan kartu cara pakai bernomor 1 sampai 6 di bagian atas, menu samping bernomor, dan kartu Siegfried" width="480"> | <img src="docs/screenshot-v3-decks.png" alt="Halaman rekomendasi deck dengan gambar kartu asli dan level G, T, P yang sama dengan kartu cetak" width="480"> |

| Tabel 150 kartu lengkap dengan gambar setiap kartu | Ponsel 390 piksel, mode terang |
| --- | --- |
| <img src="docs/screenshot-v3-sequence.png" alt="Tabel urutan 150 kartu Deck A sampai D, setiap baris menampilkan gambar kartu termasuk kartu Normal" width="480"> | <p align="center"><img src="docs/screenshot-v3-mobile-light.png" alt="Beranda di ponsel dalam mode terang dengan menu jempol bernomor" width="250"></p> |

### Mode gelap, mode terang, dan tampilan satu tangan di ponsel

| Mode gelap (bawaan ruang arkade) | Mode terang (area mal terang dan rumah) |
| --- | --- |
| <img src="docs/screenshot-velvet-dark.png" alt="Beranda Velvet Crimson Console dalam Mode Gelap menampilkan kartu pop-out A061 Siegfried, kapsul trio sinergi G-T-P, kartu hadiah utama, cincin progres binder 34 dari 84 kartu, dok kiri, dan rel versi di kanan" width="480"> | <img src="docs/screenshot-light.png" alt="Beranda Velvet Crimson Console dalam Mode Terang dengan cangkang gading bersih, banner merah kaisar, dan kontras teks tinggi untuk ruangan terang" width="480"> |

| Pelacak terkunci satu tangan di HP (`390x844`) | Pencatat lapangan AK+ Ver. 5 Singapura (`/deck#v5`) |
| --- | --- |
| <p align="center"><img src="docs/screenshot-velvet-mobile.png" alt="Tampilan ponsel saat posisi mesin terkunci di Deck C nomor 54 dengan sisa 3 koin menuju Ultra Rare Siegfried dan navigasi jempol di bagian bawah layar" width="250"></p> | <img src="docs/screenshot-fieldlog.png" alt="Mode Catat Tanpa Sequence untuk AK+ Ver. 5 Singapura dengan rekaman kartu keluar di Mesin A, jarak koin sejak Ultra Scorch, dan rantai urutan komunitas" width="540"> |

### Rekomendasi deck turnamen G-T-P dan binder koleksi 21 versi

| Rekomendasi deck G-T-P dan juara turnamen (`/rekomendasi`) | Binder koleksi bergambar lintas 21 versi (`/koleksi`) |
| --- | --- |
| <img src="docs/screenshot-decks.png" alt="Halaman Rekomendasi Deck menampilkan trio kartu bergambar berdampingan, lencana Guts Tech Power serta Miracle Multi Heavy Speed, dan status kepemilikan koleksi lintas versi" width="480"> | <img src="docs/screenshot-collection.png" alt="Halaman Binder Koleksi AK+ Ver. 4 menampilkan cincin kelopak progres 34 dari 84 kartu, rincian kelangkaan, dan pindaian kartu resmi beresolusi penuh" width="480"> |

## Dukungan 21 versi lintas 3 era (1.696 entri katalog)

Pemilih versi di rel kapsul kanan (desktop) dan laci pil per era (ponsel) mencakup seluruh 21 versi resmi dengan penyimpanan lokal yang terpisah per versi. Tidak ada halaman buntu pada versi mana pun:

| Era | Versi yang didukung | Jumlah katalog | Mode pelacakan mesin dan koleksi |
| --- | --- | --- | --- |
| **Animal Kaiser Plus+** (`#v1` sampai `#v6`) | `AK+ Ver. 1` (78), `Ver. 2` (79), `Ver. 3` (81), `Ver. 4` (84), `Ver. 5 Singapura` (77), `Ver. 6` (80) | **479 kartu** | **Sequence 4x150 penuh** pada `Ver. 3` dan `Ver. 4`; **Mode Catat Lapangan + Binder + Tambah Kartu Baru** pada `Ver. 5 SG`, `Ver. 1`, `Ver. 2`, dan `Ver. 6`. |
| **Animal Kaiser Klasik** (`#c1` sampai `#c6`) | `Klasik Ver. 1` (78), `Ver. 2` (79), `Ver. 3` (81), `Ver. 4` (80), `Ver. 5` (77), `Ver. 6` (80) | **475 kartu** | **Binder Koleksi + Mode Catat Lapangan + Sinergi Lintas Versi** (termasuk debut Siegfried di `Ver. 4`, Scorch di `Ver. 5`, dan Atlas di `Ver. 6`). |
| **Animal Kaiser Evolution** (`#e1` sampai `#e8dx`) | `Evolution 1` (83), `Evo 2` (81), `Evo 3` (79), `Evo 4` (80), `Evo 5` (82), `Evo 6` (82), `Evo 7` (86), `Evo 8` (86), `Evo 8 DX` (83) | **742 kartu** | **Binder Koleksi + Mode Catat Lapangan + Meta Bos Turnamen** hingga seri pamungkas `Evo 8` dan Battle Card `Evo 8 DX`. |

## Peta halaman konsol

Gunakan dok kiri di desktop atau bilah navigasi bawah di ponsel untuk berpindah halaman tanpa memuat ulang:

| Alamat | Fungsi utama |
| --- | --- |
| `/` | **Beranda konsol**: banner kartu incaran pop-out, kapsul trio sinergi G-T-P unggulan, deret hadiah utama + panggung 3D Three.js, serta cincin kelopak progres binder. |
| `/deck` | **Catat Mesin**: pelacak posisi `4x150` untuk `AK+ Ver. 3` dan `Ver. 4`, atau **Mode Catat Tanpa Sequence (Field Logger)** untuk `Ver. 5 Singapura` dan 17 versi lainnya. |
| `/rekomendasi` | **Deck Juara dan Lab G-T-P**: 32 racikan kartu siap tanding (10 Meta Juara, 12 Resmi Bandai Namco, 10 Lintas Versi AK+) serta meja perakit deck sendiri. |
| `/koleksi` | **Binder Koleksi**: daftar kartu bergambar untuk 21 versi, saringan kartu yang belum dimiliki, rincian per kelangkaan, dan formulir tambah kartu temuan lapangan. |
| `/urutan` | **Tabel 150 Slot**: peta lengkap 600 slot (`Deck A` sampai `Deck D` masing-masing 150 kartu) beserta penanda posisi terkunci dan pratinjau kartu langka 3D. |
| `/faq` | **Panduan**: tanya jawab cara kerja urutan mesin, arti siklus isi ulang, serta rumus dasar G-T-P dan 3 tipe kartu Miracle. |
| `/tentang` | **Tentang Proyek**: rincian sumber data, penyimpanan lokal di perangkat, dan penafian merek dagang. |

Tambahkan tanda pagar di akhir alamat untuk langsung membuka versi tertentu, misalnya `/#v3` untuk `AK+ Ver. 3`, `/deck#v5` untuk pencatat lapangan `AK+ Ver. 5 Singapura`, `/koleksi#e8` untuk `Evolution 8`, atau `/koleksi#e8dx` untuk binder `Evolution 8 DX`. Tanpa tanda pagar, aplikasi membuka `AK+ Ver. 4`.

## Cara melacak urutan mesin 4x150 (`Ver. 3` dan `Ver. 4`)

1. **Catat kartu pertama yang jatuh dari mesin.** Ketik kode di pojok kartu (contoh: `A011` atau bentuk singkat `a11`, `m36`, `a7e`, `a11pak`) pada papan kode, atau ketik sebagian nama hewannya. Papan kode otomatis mematikan angka yang tidak mungkin keluar.
2. **Ketuk kartu kedua dari daftar kandidat.** Aplikasi menyaring kemungkinan posisi di seluruh `Deck A`, `B`, `C`, dan `D` beserta persentase peluang tiap kandidat. Pada sebagian besar posisi, mesin langsung terkunci di langkah kedua ini.
3. **Ikuti koin berikutnya satu tangan.** Begitu posisi terkunci, tekan **Sesuai (+1 koin)** setiap kartu yang keluar cocok dengan prediksi. Jika kartu yang keluar berbeda, tekan **Beda** lalu pilih kartu yang sebenarnya jatuh agar posisi dihitung ulang.

Jika kombinasi kartu tidak ditemukan di siklus 600 kartu mana pun, layar akan menampilkan peringatan ketidaksesuaian (lengkap dengan pesan khas arena ketika tumpukan kartu baru saja diacak petugas) serta tombol untuk mengoreksi kartu terakhir atau memulai ulang dari kartu terbaru.

### Seberapa cepat posisi mesin terkunci

Mesin arkade kadang mengeluarkan kartu maju dari nomor `1` ke `150`, dan kadang terbalik dari `150` ke `1` sesuai posisi tumpukan saat diisi petugas. Saat satu deck habis, mesin melanjutkan ke deck berikutnya dalam siklus `Deck A -> B -> C -> D -> A`. Mesin pencocokan menguji kedua arah dan batas peralihan antar deck sekaligus.

Hasil pengujian otomatis pada seluruh **1.200 titik awal** di tiap versi (`4 deck x 150 slot x 2 arah`):

| Jumlah kartu yang dicatat | AK+ Ver. 4 (1.200 titik uji) | AK+ Ver. 3 (1.200 titik uji) |
| --- | --- | --- |
| **2 kartu** | 818 titik (**68,2%**) | 740 titik (**61,7%**) |
| **3 kartu** | 368 titik (**30,7%**) | 450 titik (**37,5%**) |
| **4 kartu** | 14 titik (**1,2%**) | 10 titik (**0,8%**) |

Aplikasi sengaja **tidak pernah mengunci posisi hanya dari 1 kartu**. Walaupun kartu seperti `A061 Siegfried` hanya muncul satu kali di seluruh 600 slot, satu salah ketuk pada kartu pertama berisiko membuat pemain mengejar deck yang keliru. Kartu kedua memastikan arah maju atau mundurnya benar-benar sah.

## Mode catat tanpa sequence (Field Logger)

Untuk versi yang tabel urutan `4x150`-nya belum tersedia, seperti **AK+ Ver. 5 Singapura**, `AK+ Ver. 1`, `Ver. 2`, seri `Klasik`, dan seri `Evolution`, halaman `/deck` otomatis membuka **Field Logger**:

- **4 slot kabinet terpisah (`Mesin A`, `B`, `C`, `D`)**: pantau beberapa mesin berdampingan di satu lokasi arena tanpa mencampur riwayat kartu keluar.
- **Telemetri kartu langka langsung**: hitung total koin tercatat, jarak koin sejak kartu **Gold** atau **Ultra** terakhir jatuh, dan ringkasan perolehan non-Normal.
- **Sinkron otomatis ke Binder Koleksi**: setiap kartu yang kamu catat di lapangan dapat otomatis ditandai sebagai kartu yang sudah dimiliki pada versi tersebut.
- **Tambah kartu baru di lapangan dan ekspor urutan**: catat kode kartu baru yang baru rilis di mesin regional, lalu salin rantai urutannya (`#001 -> #002 -> ...`) atau unduh berkas JSON untuk bahan pemetaan sequence komunitas.

## Rekomendasi deck G-T-P, juara turnamen, dan Lab perakit

Halaman `/rekomendasi` menggabungkan taksonomi pertarungan resmi Animal Kaiser dengan isi binder koleksimu:

- **G-T-P sesuai ikon di kartu asli**:
  - **G (`Guts Attack`, ikon oranye)**, **T (`Tech Attack`, ikon hijau)**, **P (`Power Attack`, ikon kuning)**.
  - Jurus khas hewan ditandai bingkai kuning. Pilih Strong Card yang level-nya paling tinggi di slot itu.
- **3 tipe kartu (Multi, Heavy, Speed)**: tercetak di pojok kanan bawah kartu Animal dan kartu Miracle. Efek Miracle aktif kalau tipe Miracle sama dengan tipe hewan.
- **Data dari kartu cetak**: level G-T-P, aura Strong Card, tipe Match, dan efek Miracle Ver. 1 sampai Ver. 4 dibaca langsung dari 322 pindaian resmi Bandai Namco (`src/data/verifiedStats.ts`). Gambar kartu disimpan di `public/card-art/` supaya tetap tampil walau situs Bandai lambat.
- **32 deck terkurasi + Lab G-T-P**: **12 paket resmi Bandai Namco** (sama persis dengan halaman rekomendasi deck resmi), **10 racikan juara dan meta**, dan **10 kombo Lintas Versi**. Deck era Evolution memakai kartu era Evolution saja, karena kartu lama tidak terbaca di mesin AK+. Di tab **Racik Sendiri (Lab G-T-P)**, pilih 1 kartu Animal, 1 Strong, dan 1 Miracle untuk menghitung skor sinergi (`0` sampai `100`), melihat kartu mana yang sudah ada di bindermu, atau menekan tombol incar untuk langsung melacak kartu yang kurang di mesin `Ver. 3` maupun `Ver. 4`.

## Sistem desain Velvet Crimson (`DESIGN.md`)

Seluruh warna, tipografi, variasi radius, dan tata letak mengikuti spesifikasi di [DESIGN.md](DESIGN.md):

- **Dua tema teruji WCAG 2.2 AA/AAA**: sakelar **Mode Gelap** (`#361317` di atas latar `#F4D5D7`) dan **Mode Terang** (`#FFFDFB` di atas latar `#E6D8CE`) di kepala konsol menyimpan pilihanmu di perangkat.
- **Tipografi berkarakter jelas**: `Fraunces` untuk judul bos dan kartu unggulan, `Plus Jakarta Sans` untuk keterbacaan antarmuka Bahasa Indonesia, serta `IBM Plex Mono` agar kode kartu (`A061`, `A007E`, `S047E`) dan nomor slot (`#001` sampai `#150`) sejajar presisi.
- **Ramah satu tangan dan aksesibel**: seluruh tombol interaktif berukuran minimal `44px`, mendukung navigasi papan ketik (`Tab`, `Enter`, `Escape` pada dialog pencarian cepat), menjaga layar HP tetap menyala lewat Wake Lock API saat melacak mesin, dan menghormati pengaturan `prefers-reduced-motion: reduce`.

## Menjalankan di komputer lokal

Pastikan **Node.js 22** atau versi lebih baru sudah terpasang.

```bash
npm install
npm run dev      # jalankan server pengembangan di http://localhost:5173
npm test         # jalankan unit test Vitest (mesin 1.200 titik, katalog 21 versi, G-T-P, log lapangan)
npm run build    # pemeriksaan tipe TypeScript dan paket produksi ke folder dist/
```

## Panduan deploy

Repositori ini sudah dilengkapi konfigurasi `vercel.json` dan `netlify.toml`, termasuk aturan *rewrite* `/card-art/*` ke katalog resmi Bandai Namco supaya tekstur kartu pada kanvas WebGL Three.js termuat mulus tanpa kendala CORS.

- **Vercel**: buka dasbor Vercel -> **Add New Project** -> pilih repositori ini -> **Deploy** (terdeteksi otomatis sebagai proyek Vite).
- **Netlify**: buka dasbor Netlify -> **Add new site** -> **Import an existing project** -> pilih repositori ini (perintah `npm run build` dan direktori `dist` sudah diatur).

## Struktur kode utama

```text
DESIGN.md                           spesifikasi desain Velvet Crimson Console (token warna, tipografi, anatomi)
docs/
  banner.svg                        ilustrasi konsol Velvet Crimson untuk tajuk repositori
  screenshot-*.png                  6 tangkapan layar asli aplikasi (gelap, terang, HP, deck, koleksi, log V5 SG)
src/
  data/
    sequences.ts                    AK+ Ver. 4: 600 slot urutan (Deck A sampai D x 150) dan 80 entri mesin
    v3.ts                           AK+ Ver. 3: 600 slot urutan (Deck A sampai D x 150) dan 81 entri mesin
    catalog.ts                      katalog resmi AK+ Plus (Ver. 1 sampai Ver. 6) dengan atribut G-T-P dan Miracle
    classicEvoCatalog.ts            katalog resmi Era Klasik (Ver. 1-6) dan Evolution (Evo 1-8 & Evo 8 DX)
    recommendedDecks.ts             32 preset deck turnamen, resmi Bandai, lintas versi, dan aturan emas G-T-P
  lib/
    predictor.ts                    mesin pencocokan urutan 600 slot dua arah, peluang kandidat, dan pencarian
    goal.ts                         logika kartu incaran, radar kelangkaan, dan jarak isi ulang antar deck
    collection.ts                   penyimpanan binder 21 versi, kartu tambahan lapangan, dan pemetaan kode ganda V3
    deckBuilder.ts                  penilai skor sinergi G-T-P + Miracle dan pelacak kepemilikan lintas versi
    fieldLog.ts                     mesin pencatat kartu keluar 4 slot kabinet tanpa sequence dan ekspor rantai
    art.ts                          penyelesai URL pindaian kartu resmi Bandai Namco dan arsip komunitas
    theme.ts                        pengelola Mode Gelap dan Mode Terang (ak:theme)
    version.ts                      definisi 21 versi lintas 3 era dan pemisah kunci localStorage
    route.ts                        navigasi SPA: /, /deck, /rekomendasi, /koleksi, /urutan, /faq, /tentang
  components/
    VelvetConsoleLayout.tsx         cangkang konsol 3 kolom desktop, pencarian cepat, dan dok jempol ponsel
    Dashboard.tsx                   beranda kartu pop-out, trio sinergi G-T-P, hadiah miring, dan panggung 3D
    RecommendedDecksPage.tsx        halaman rekomendasi deck juara turnamen dan meja perakit Lab G-T-P
    CollectionPage.tsx              binder koleksi bergambar 21 versi dengan cincin MultiPetalRing
    FieldLoggerView.tsx             pencatat kartu keluar lapangan satu tangan (AK+ Ver. 5 SG, Klasik, Evo)
    CardVisual.tsx                  penampil kartu berasio 70:100 dengan bingkai foil kelangkaan dan cadangan SVG
    MultiPetalRing.tsx              cincin statistik berlapis kelopak cahaya untuk progres koleksi
    three/                          komponen WebGL Three.js (intro koloseum, kartu 3D, karusel hadiah, efek koin)
public/sw.js                        service worker untuk akses luring setelah halaman dibuka sekali
```

## Sumber data dan kontribusi urutan baru

- Urutan `AK+ Ver. 3` (600 slot, 81 kartu resmi) dan `AK+ Ver. 4` (600 slot, 84 kartu resmi termasuk varian PAK) telah diverifikasi silang terhadap daftar kartu resmi Bandai Namco Amusement.
- Jika kamu sedang bermain di mesin **AK+ Ver. 5 Singapura** atau versi lain dan merekam rantai kartu keluar lewat **Field Logger**, silakan bagikan hasil ekspornya melalui *Issue* atau *Pull Request* agar dapat digabungkan menjadi tabel sequence `4x150` berikutnya.

## Penafian

Proyek ini dibuat oleh komunitas penggemar sebagai alat bantu pencatatan pribadi dan **tidak berafiliasi dengan, tidak disponsori, serta tidak disetujui oleh Bandai Namco Entertainment maupun Bandai Namco Amusement**. Seluruh nama permainan, karakter, dan gambar kartu Animal Kaiser merupakan hak cipta serta merek dagang pemilik resminya masing-masing.

## Lisensi

Kode sumber proyek ini dirilis di bawah [Lisensi MIT](LICENSE).
