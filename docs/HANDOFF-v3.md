# Handoff: aktifkan pelacak Animal Kaiser Plus+ Ver. 3

Dokumen ini untuk AI agent yang melanjutkan proyek. Baca sampai habis sebelum mengubah file.

## 1. Proyek singkat

Aplikasi web untuk pemain Animal Kaiser Plus+ di arena seperti Timezone:

1. Pemain mencatat 2 sampai 4 kartu yang keluar dari mesin.
2. Aplikasi mencocokkannya dengan daftar urutan kartu, lalu menebak posisi mesin (deck dan nomor).
3. Aplikasi menunjukkan kartu yang keluar berikutnya dan berapa koin lagi sampai kartu langka incaran.

- Repo: `github.com/i7i7s/sequence-list-animal-kaiser-plus-`, cabang `main`. Vercel otomatis deploy setiap ada push ke `main`.
- Stack: Vite 6, React 19, TypeScript 5.8 (strict, `noUnusedLocals`), Tailwind v4 (`@theme` di `src/index.css`), `motion/react`, Vitest 3.
- Perintah:
  - `npm run dev`
  - `npm test`: saat ini 142 tes, semuanya harus lulus.
  - `npm run build`: menjalankan `tsc -b` lalu `vite build`.
- Tidak ada server. Semua hitungan berjalan di browser, dan data disimpan di `localStorage`.

## 2. Keadaan sekarang

- Hanya **Ver. 4** yang bisa dilacak. Datanya ada di `src/data/sequences.ts`: 4 deck (A sampai D), masing-masing 150 kartu, dengan katalog 80 kartu. File ini dibuat dari `Goods Archive - Animal Kaiser Plus+ Sequence (Ver.4).pdf` di folder utama.
- Ver. 1 sampai 3 berstatus `building` dan menampilkan halaman "sedang dibangun" (`src/components/UnderConstruction.tsx`). Ver. 5 dan 6 berstatus `upcoming`.
- Halaman (`src/lib/route.ts`, `history.pushState`):

  | Alamat | Halaman |
  | --- | --- |
  | `/` | Beranda (dashboard) |
  | `/deck` | Catat kartu |
  | `/faq` | FAQ |
  | `/tentang` | Tentang |

  Versi memakai tanda pagar: `#v1` sampai `#v6`. Kalau tidak ada pagar, yang dipakai Ver. 4.
- Pencocokan dilakukan ke dua arah: mesin bisa mengeluarkan kartu dari #1 ke #150, atau dari #150 ke #1. Posisi tidak pernah dikunci dari 1 kartu saja (`MIN_CARDS_TO_LOCK = 2`).
- Ada empat tahap pelacakan (`TrackerState.kind`):

  | Tahap | Arti |
  | --- | --- |
  | `empty` | Belum ada kartu yang dicatat |
  | `narrowing` | Masih ada beberapa posisi yang cocok |
  | `locked` | Posisi mesin sudah pasti |
  | `mismatch` | Urutan yang dicatat tidak cocok dengan deck mana pun |
- Fitur kartu incaran ada di `src/lib/goal.ts`. Pilihannya: kartu terbaik, satu jenis kelangkaan, atau satu kartu tertentu.

## 3. Tugas

Jadikan **Ver. 3 bisa dilacak**, dengan fitur yang sama seperti Ver. 4. Ver. 4 harus tetap jalan persis seperti sekarang.

## 4. Data Ver. 3

Pengguna punya daftar urutan Ver. 3. Minta pengguna menaruh filenya di folder utama proyek, misalnya `Goods Archive - Animal Kaiser Plus+ Sequence (Ver.3).pdf`. Kalau formatnya lain (gambar atau spreadsheet), tanyakan dulu.

Buat `src/data/v3.ts` dengan bentuk dan nama ekspor yang **sama** dengan `src/data/sequences.ts`: `SEQUENCE_LENGTH`, `DECK_IDS`, `CARD_CATALOG`, dan `DECK_SEQUENCES`. Tipenya ada di `src/types/sequence.ts`.

Aturan data:

- **Jangan menganggap Ver. 3 juga 4 deck × 150 kartu.** Hitung dari sumbernya. Kalau berbeda:
  - ubah `DeckId` (sekarang `'A' | 'B' | 'C' | 'D'`) menjadi lebih umum;
  - pastikan semua kode memakai panjang deck milik versinya, bukan angka 150 tetap.
- Kelangkaan memakai `ULTRA`, `GOLD`, `ILLUSTRATION` (ditampilkan sebagai PAK), `SILVER`, `BRONZE`, dan `NORMAL`. Kalau Ver. 3 punya jenis lain, tanyakan pengguna sebelum menambah jenis baru.
- Kode kartu harus kode resmi Ver. 3, karena kode di kartu yang diketik pemain. Kartu dengan nama yang sama bisa punya kode berbeda di Ver. 4. Kartu PAK memakai kode berakhiran `PAK`, contohnya `A011PAK`.
- Setiap slot menyimpan teks asli dari sumber di `rawPdfText`. Salah ketik nama dirapikan, lalu ejaan lamanya dimasukkan ke `aliases` supaya pencarian tetap menemukannya.
- Tulis ringkasan di baris pertama file: sumber, jumlah slot, jumlah kartu unik, dan jumlah salah ketik yang diperbaiki. Contohnya bisa dilihat di baris pertama `sequences.ts`.
- Cek ulang dengan skrip:
  - jumlah slot per deck;
  - nomor posisi tidak ada yang lompat atau dobel;
  - setiap kode ada di katalog;
  - setiap kode selalu bernama sama.

  Laporkan hasilnya ke pengguna.

## 5. Rancangan yang disarankan

Saat ini data Ver. 4 di-*import* langsung di tingkat modul. Contohnya:

- `CARDS`, `ALL_CARDS`, `N`, dan `wrap` di `src/lib/predictor.ts`;
- `locate` dan `FEATURED` di `src/lib/goal.ts`.

Semua ini perlu dibuat per versi.

1. **Mesin per versi.** Ubah `predictor.ts` dan `goal.ts` menjadi pabrik `createEngine(data)`. Pabrik ini mengembalikan API yang sama dengan sekarang, yaitu:
   - dari `predictor.ts`: `CARDS`, `ALL_CARDS`, `findMatches`, `nextCandidates`, `deckChances`, `resolve`, `rareRadar`, `upcoming`, `searchCards`, `normalizeCode`, `slotAt`;
   - dari `goal.ts`: `locate`, `FEATURED`, `bestPicks`, `goalStatus`, `goalDecks`, `goalLabel`, `isGoalSlot`.

   Fungsi yang tidak bergantung data, seperti `percent`, `RARITY_RANK`, `isGoal`, dan `DIRECTIONS`, boleh tetap diekspor biasa.
2. **Daftar mesin.** Buat `src/data/index.ts` berisi `ENGINES: Partial<Record<VersionId, Engine>>`, yaitu `{ v3: createEngine(v3), v4: createEngine(v4) }`. File `sequences.ts` boleh tetap menjadi data Ver. 4, atau diganti nama menjadi `v4.ts`. Kalau diganti nama, perbarui semua *import*.
3. **Context React.** Buat `EngineProvider` dan `useEngine()` berdasarkan versi aktif. Komponen yang sekarang mengimpor langsung dari `@/lib/predictor` atau `@/lib/goal` harus memakai `useEngine()`:
   - `App.tsx`
   - `CardEntry.tsx`
   - `Dashboard.tsx`
   - `Scoreboard.tsx`
   - `Screens.tsx`
   - `UpcomingList.tsx`
   - `BestPicks.tsx`

   `Dashboard.tsx` dan `UpcomingList.tsx` juga mengimpor `DECK_IDS` dan `SEQUENCE_LENGTH` langsung dari data. Ambil dari mesin juga.
4. **Status versi.** Di `src/lib/version.ts`, ubah Ver. 3 menjadi `status: 'live'`. `MAIN_VERSION` tetap `'v4'`, karena itu versi terbaru dan yang tampil tanpa tanda pagar. Tambahkan `isLive(id)`, lalu ganti semua pengecekan `version === MAIN_VERSION` atau `version !== MAIN_VERSION` yang maksudnya "bisa dilacak":
   - `App.tsx` baris 57 (`useWakeLock`) dan baris 134 (pilih halaman "sedang dibangun");
   - `Scoreboard.tsx` baris 142 (`tracking`).
5. **Simpanan per versi.** Kunci sekarang `ak4:history`, `ak4:goal`, dan `ak4:tab` (`App.tsx` dan `CardEntry.tsx`). Untuk Ver. 3 pakai `ak3:history` dan `ak3:goal`. **Jangan ganti nama kunci Ver. 4**, supaya catatan pengguna yang sudah ada tidak hilang. Saat pengguna pindah versi, catatan dan incaran ikut berganti. Catatan versi lain tidak boleh hilang.
6. **Teks yang masih menyebut Ver. 4.** Buat teks berikut mengikuti versi aktif:
   - `Dashboard.tsx`, kira-kira baris 340 (catatan sumber data di "Cara pakai");
   - `Screens.tsx`, kira-kira baris 244 (layar `mismatch`);
   - halaman FAQ dan Tentang di `InfoPages.tsx`. Angka 68% / 31% / 1% adalah hasil uji Ver. 4. Beri label "Ver. 4", atau tampilkan angka per versi.
   - `README.md`;
   - komentar di `src/types/sequence.ts`.

## 6. Aturan yang wajib diikuti

- **Bahasa:** semua teks yang dilihat pengguna memakai bahasa Indonesia yang lugas. Tulis kalimat pendek, pakai kata sehari-hari, dan jangan memakai istilah teknis tanpa penjelasan.
- **Copy yang sudah ditolak pengguna:**
  - jangan menulis bahwa "ada orang lain yang main di mesin ini" (satu mesin dimainkan satu orang);
  - pesan sarkas "Cie, kartunya diacak pegawai Timezone" di layar `mismatch` dipertahankan.
- **Gambar:** jangan memakai gambar kartu, logo, atau aset resmi Bandai Namco, dan jangan mengambilnya dari internet. Gambar kartu hadiah hanya boleh berupa gambar asli buatan pengguna lewat `src/lib/art.ts`.
- **Tampilan:**
  - tombol minimal 44 piksel, dan tombol utama ada di jangkauan jempol (`ThumbBar`);
  - animasi menghormati pengaturan kurangi gerak (`MotionConfig reducedMotion="user"`);
  - layout harus rapi di lebar 375, 768, dan 1366 piksel.
- **Git:** jangan commit, push, atau menghapus file tanpa izin pengguna. Jangan memakai `git push --force`.

## 7. Tes dan verifikasi

1. Tambahkan tes Ver. 3, dengan pola yang sama seperti di `src/lib/predictor.test.ts`:
   - simulasikan setiap titik awal di setiap deck, ke dua arah;
   - pastikan semuanya terkunci di posisi yang benar dalam paling banyak beberapa kartu;
   - laporkan tabel jumlah kartu yang dibutuhkan, seperti tabel di README untuk Ver. 4.
2. Pastikan tes Ver. 4 yang lama tetap lulus tanpa diubah maknanya.
3. Jalankan `npx tsc -b`, `npm test`, dan `npm run build`. Tunjukkan hasilnya ke pengguna.
4. Cek manual di browser:
   - `/deck#v3`: catat 2 kartu dari daftar Ver. 3, pastikan posisinya terkunci, lalu cek kartu berikutnya dan jarak koin;
   - pindah ke `#v4`: catatan Ver. 4 harus masih ada;
   - lihat Beranda di Ver. 3: kartu hadiah dan isi deck harus memakai data Ver. 3;
   - console browser tidak boleh menunjukkan error.

## 8. Selesai berarti

- Ver. 3 bisa dilacak dari awal sampai terkunci, ke dua arah.
- Ver. 4 tidak berubah perilakunya, dan catatan lama pengguna masih ada.
- Kartu versi di header menunjukkan Ver. 3 "Bisa dilacak".
- Semua tes lulus, build berhasil, dan README diperbarui.
- Pengguna sudah melihat ringkasan perubahan sebelum ada commit atau push.

## 9. Peta file

```
src/data/sequences.ts     data Ver. 4 (dibuat dari PDF, jangan diedit manual)
src/types/sequence.ts     tipe data: slot, katalog, arah, kandidat
src/lib/predictor.ts      pencocokan, kandidat berikutnya, radar kartu langka, pencarian
src/lib/goal.ts           kartu incaran, kartu terbaik di mesin, letak kartu
src/lib/version.ts        daftar versi dan statusnya, rute #v1 sampai #v6
src/lib/route.ts          halaman /, /deck, /faq, /tentang
src/App.tsx               state utama, simpanan localStorage, pilih halaman
src/components/           Scoreboard (header), CardEntry, Screens (tiap tahap), Dashboard,
                          BestPicks, UpcomingList, InfoPages, UnderConstruction
public/sw.js              mode offline; naikkan nama CACHE kalau aset di public/ berubah
```
