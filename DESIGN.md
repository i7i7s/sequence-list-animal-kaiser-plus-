# DESIGN.md: Velvet Crimson Colosseum Console (Animal Kaiser Plus+ Ver. 1 hingga Evolution 8 DX)

## 1. Design Read & Liveliness Dials

Reading this as: **tactile arcade sequence tracker, 20-version master card binder, and G-T-P tournament deck lab** for **Animal Kaiser players standing one-handed at Timezone/arcade cabinets and curating collections at home**, in a **Velvet Crimson floating game-console language**, dial **ENERGY 3 / RHYTHM 3 / MOTION 2**.

- **ENERGY: 3 (Bold)**: Kontras cangkang konsol burgundy pekat di atas latar merah-muda hangat (`figure-ground pop`), kartu bos incaran yang menembus batas atas banner (`pop-out hero card`), kartu hadiah utama miring `-3.5deg`, serta cincin progres berlapis kelopak cahaya (`multi-petal radial ring`).
- **RHYTHM: 3 (Varied)**: Setiap zona memiliki anatomi berbeda sesuai fungsinya: banner hero pop-out bersanding dengan 3 kapsul trio kartu di atas, kartu hadiah miring bersanding dengan panggung 3D Three.js dan cincin kelopak di tengah, serta bilah urutan slot atau meja perakit G-T-P di bawah.
- **MOTION: 2 (Purposeful Transitions & Interactive 3D)**: Rotasi kartu 3D Three.js yang mulus, transisi hover angkat kartu `180ms cubic-bezier(0.22, 1, 0.36, 1)`, dan penghormatan penuh terhadap `prefers-reduced-motion: reduce`.

---

## 2. Dual-Theme Color Tokens (Verified WCAG 2.2 AA)

Kedua mode wajib berfungsi penuh (`R-21`, `R-34`) dan dapat diganti kapan saja lewat sakelar di kepala konsol (`localStorage` kunci `ak:theme`).

### A. Velvet Crimson Dark (`[data-theme="dark"]`, bawaan ruang arcade redup)

| Token CSS | Nilai HEX | Peran permukaan / elemen | Pasangan kontras & rasio terukur |
| :--- | :--- | :--- | :--- |
| `--vc-backdrop` | `#F4D5D7` | Latar luar pembingkai cangkang konsol (`figure-ground pop`) | Membingkai `--vc-shell` `#361317` |
| `--vc-shell` | `#361317` | Cangkang utama konsol mengambang (`border-radius: 32px`) | `--vc-text` `#FFF5F5` (`15.55:1` AAA) |
| `--vc-shell-deep` | `#230A0D` | Dok ikon kiri, rel kapsul 20 versi kanan, kapsul trio deck | `--vc-text` `#FFF5F5` (`17.52:1` AAA) |
| `--vc-card` | `#461A1F` | Kartu konten sekunder & panel input mesin | `--vc-text` `#FFF5F5` (`12.64:1` AAA) |
| `--vc-elevated` | `#2B0E11` | Kartu statistik cincin kelopak & baris urutan slot | `--vc-text-muted` `#F3C8CC` (`11.20:1` AAA) |
| `--vc-border` | `#843E46` | Garis tepi konsol & kartu (`>= 3.0:1` non-text contrast) | Di atas `#230A0D` (`3.42:1` AA) |
| `--vc-hero-start` | `#C85A53` | Titik awal gradasi banner hero terakota (`128deg`) | Teks dilengkapi bayangan halus di atas dasar `#7B2B31` |
| `--vc-hero-end` | `#691E23` | Titik akhir gradasi banner hero terakota | `--vc-text` `#FFFFFF` (`9.41:1` AAA) |
| `--vc-text` | `#FFF5F5` | Teks judul dan isi utama | `12.64:1` sampai `17.52:1` |
| `--vc-text-muted` | `#F3C8CC` | Teks penjelas, label kategori, dan subjudul | Di atas `#361317` (`10.18:1` AAA) |
| `--vc-cream` | `#FFF3D1` | Lencana status utama & tombol CTA kontras tinggi | Teks `#230A0D` (`16.88:1` AAA) |
| `--vc-coral` | `#DC4C4C` | Penanda dok aktif & lencana aksi sekunder | Teks `#FFFFFF` (`4.54:1` AA pada teks tebal/besar, atau `#230A0D` pada `#FCA5A5`) |
| `--vc-gold` | `#F59E0B` | Aksen mahkota kartu langka, koin, dan fokus utama | Teks `#230A0D` (`9.42:1` AAA) |

### B. Velvet Crimson Light (`[data-theme="light"]`, area mal terang & rumah)

| Token CSS | Nilai HEX | Peran permukaan / elemen | Pasangan kontras & rasio terukur |
| :--- | :--- | :--- | :--- |
| `--vc-backdrop` | `#E6D8CE` | Latar luar gading hangat pembingkai cangkang | Membingkai `--vc-shell` `#FFFDFB` |
| `--vc-shell` | `#FFFDFB` | Cangkang konsol gading bersih | `--vc-text` `#261012` (`17.65:1` AAA) |
| `--vc-shell-deep` | `#F3E5DC` | Dok kiri, rel kapsul versi kanan, latar sumur input | `--vc-text` `#261012` (`14.52:1` AAA) |
| `--vc-card` | `#FFFFFF` | Kartu konten, kapsul trio deck, dan baris tabel | `--vc-text` `#261012` (`18.10:1` AAA) |
| `--vc-elevated` | `#361317` | Kartu aksen statistik kelopak & kepala tabel urutan | Teks `#FFF5F5` (`15.55:1` AAA) |
| `--vc-border` | `#9E7B73` | Garis tepi komponen & input (`>= 3.0:1` terhadap `#FFFFFF`) | Di atas `#FFFFFF` (`3.86:1` AA) |
| `--vc-hero-start` | `#991B1B` | Titik awal banner hero merah kaisar | Teks `#FFF5F5` (`8.19:1` AAA) |
| `--vc-hero-end` | `#5C1115` | Titik akhir banner hero merah kaisar | Teks `#FFF5F5` (`13.62:1` AAA) |
| `--vc-text` | `#261012` | Teks judul dan isi utama | `14.52:1` sampai `18.10:1` |
| `--vc-text-muted` | `#5E3438` | Teks sekunder dan keterangan slot | Di atas `#FFFDFB` (`9.68:1` AAA) |
| `--vc-cream` | `#FFF3D1` | Lencana di atas banner merah kaisar | Teks `#261012` (`16.88:1` AAA) |
| `--vc-coral` | `#991B1B` | Penanda dok aktif & tombol aksi utama Mode Terang | Teks `#FFFFFF` (`8.40:1` AAA) |
| `--vc-gold` | `#B45309` | Aksen koin & lencana tingkat kelangkaan pada latar terang | Teks `#FFFFFF` (`5.02:1` AA) |

### C. Token Taksonomi G-T-P & Miracle (Konsisten di Seluruh Deck & Kartu)

- **G (Guts / Hijau Kepalan)**: Latar `#065F46`, Tepi `#34D399`, Teks `#ECFDF5` (`7.54:1`).
- **T (Tech / Biru Teknik)**: Latar `#075985`, Tepi `#38BDF8`, Teks `#F0F9FF` (`7.62:1`).
- **P (Power / Merah Kekuatan)**: Latar `#991B1B`, Tepi `#FCA5A5`, Teks `#FEF2F2` (`7.95:1`).
- **3 Tipe Miracle**:
  - `Multi` (Konsistensi / peluang aktif tinggi): Ungu Kaisar `#6B21A8` dengan teks `#FAF5FF` (`8.72:1`).
  - `Heavy` (Dampak besar / burst damage): Emas Tembaga `#92400E` dengan teks `#FFFBEB` (`7.48:1`).
  - `Speed` (Kontrol slot & momentum instan): Sian Gelap `#155E75` dengan teks `#ECFEFF` (`7.12:1`).

---

## 3. Tipografi & Skala Ukuran

- **Display / Judul Hero & Bos (`--font-display`)**: `"Fraunces", Georgia, serif` (bobot `700`, `800`). Dipilih untuk menyuarakan karakter turnamen kerajaan hewan ("The King of Animals") dan memberi kontras editorial terhadap angka teknikal.
- **Antarmuka & Teks Bahasa Indonesia (`--font-sans`)**: `"Plus Jakarta Sans", system-ui, -apple-system, sans-serif` (bobot `500`, `600`, `700`, `800`). Dirancang untuk keterbacaan tinggi pada kalimat bahasa Indonesia lugas dengan `tabular-nums`.
- **Kode Kartu, Nomor Urut & Stat G-T-P (`--font-mono`)**: `"IBM Plex Mono", ui-monospace, monospace` (bobot `600`, `700`). Memastikan kode `A061`, `A007E`, `S047E`, dan slot `#001..#150` sejajar vertikal.

---

## 4. Anatomi Ruang & Komponen Khas Velvet Crimson

1. **Cangkang Konsol 3 Kolom (Desktop `>= 1024px`) & Dok Jempol Bawah (Ponsel `< 1024px`)**:
   - **Kolom Kiri (`64px`)**: Dok ikon ramping vertikal untuk 6 halaman inti (`Beranda`, `Catat Mesin`, `Rekomendasi Deck`, `Koleksi`, `Tabel 150`, `Panduan`) + tombol cepat `+` pencatat kartu keluar. Di ponsel, berubah menjadi bilah navigasi bawah tetap (`min-height: 56px`, target sentuh `>= 44px`).
   - **Kolom Tengah (`minmax(0, 1fr)`)**: Panggung kerja utama dengan header status mesin, pencari cepat, dan sakelar `Gelap / Terang` + `Suara`.
   - **Kolom Kanan (`76px`)**: Rel kapsul vertikal pengelompokan **20 versi lintas 3 era** (`AK+ Plus V1-V6 termasuk V5 Singapura`, `Klasik V1-V6`, `Evolution 1-8 DX`). Di ponsel, disajikan sebagai pemilih pil per era yang ringkas tanpa memotong layar.
2. **Pop-Out Hero Banner**:
   - Kartu utama yang sedang diincar (atau kartu unggulan versi aktif) ditampilkan miring `+4deg` dan **menonjol keluar `36px` hingga `48px` di atas garis batas banner terakota** (`overflow: visible`), menciptakan titik fokus tunggal yang langsung menonjol.
3. **Tumpukan Trio Sinergi 3 Kapsul**:
   - Menampilkan `1 Animal + 1 Strong + 1 Miracle` lengkap dengan **gambar kartu asli**, label kecocokan **G-T-P + Tipe Miracle (`Multi / Heavy / Speed`)**, serta status kepemilikan dari binder pengguna (`Sudah punya` vs `Incar di Deck A #088`).
4. **Kartu Hadiah Miring (`-3.5deg`) & Panggung Three.js**:
   - Kartu unggulan pertama pada deret hadiah utama dimiringkan `-3.5deg` pada layar desktop (dan diluruskan `0deg` pada layar ponsel `< 768px` agar tidak memakan ruang baca), bersanding harmonis dengan kanvas kartu 3D Three.js berpencahayaan hangat.
5. **Cincin Statistik Kelopak Cahaya (`MultiPetalRing`)**:
   - Tiga kelopak geometris organik berotasi (`14deg`, `44deg`, `72deg`) dalam warna koral, emas, dan ungu lembut mengelilingi lingkaran tengah progres koleksi (`Owned / Total` + rincian `Animal`, `Strong`, `Miracle`).

---

## 5. Aturan Satu Baris (`antislop` R-31) & Pantangan Mutlak

- **Mengapa cangkang burgundy di atas latar merah-muda/gading**: Menciptakan efek optik `figure-ground` yang mengangkat konsol dari layar sekaligus selaras dengan palet merah-emas mesin Animal Kaiser asli.
- **Mengapa kartu hero menembus batas atas (`pop-out`)**: Memecah kemonotonan kotak datar dan mengarahkan mata langsung ke kartu incaran utama.
- **Mengapa rel kapsul vertikal di kanan**: Menampung 20 versi dari `AK+ V1` sampai `Evo 8 DX` dalam satu jangkauan klik tanpa geser horizontal panjang.
- **Mengapa variasi radius (`32px` cangkang, `22px` banner/kartu besar, `16px` kapsul, `11px` tombol/input)**: Membedakan tingkatan kontainer dari tombol tekan sesuai aturan `R-11`.
- **Pantangan mutlak**:
  1. Dilarang memakai karakter em dash di seluruh teks UI, komentar baru, maupun dokumentasi (`R-02`).
  2. Dilarang memunculkan halaman buntu `"Sedang dibangun"` untuk versi tanpa sequence; seluruh versi non-sequence wajib membuka **Binder Koleksi** dan **Mode Catat Tanpa Sequence (Field Drop Logger)**.
  3. Dilarang menyalin nama merek atau label produk dari referensi antarmuka luar di mana pun.
  4. Pesan ketidaksesuaian urutan mesin wajib mempertahankan kalimat `"Cie, kartunya diacak pegawai Timezone."`.
