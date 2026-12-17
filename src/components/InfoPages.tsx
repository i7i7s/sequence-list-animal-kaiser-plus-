import type { ReactNode } from 'react'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'

export const REPO = 'https://github.com/i7i7s/sequence-list-animal-kaiser-plus-'

type Go = (p: Page) => void

/** Link antarhalaman: alamat asli untuk dibuka di tab baru, tanpa muat ulang untuk klik biasa. */
function PageLink({ to, go, className, children }: { to: Page; go: Go; className?: string; children: ReactNode }) {
  return (
    <a href={PAGE_PATH[to] + window.location.hash} onClick={linkClick(() => go(to))} className={className}>
      {children}
    </a>
  )
}

const linkText = 'font-black underline decoration-2 underline-offset-2'

const FAQ: readonly { q: string; a: (go: Go) => ReactNode }[] = [
  {
    q: 'Aplikasi ini untuk apa?',
    a: () => (
      <>
        Mesin Animal Kaiser Plus+ mengeluarkan kartu dengan urutan yang tetap. Kamu cukup mencatat beberapa kartu yang keluar. Dari situ aplikasi tahu posisi mesin, kartu apa
        yang keluar berikutnya, kartu terbaik di deck tersebut, dan berapa kali main lagi sampai kartu incaranmu keluar.
      </>
    ),
  },
  {
    q: 'Berapa kartu yang harus dicatat?',
    a: () => (
      <>
        Biasanya 2 kartu sudah cukup. Kadang perlu 3, paling banyak 4. Aplikasi sengaja tidak menebak dari 1 kartu saja, karena satu kartu yang salah ketuk bisa membuat tebakan
        meleset jauh.
      </>
    ),
  },
  {
    q: 'Apa yang terjadi kalau satu deck sudah habis?',
    a: (go) => (
      <>
        Saat kartu di satu deck habis (nomor 150), mesin diisi ulang berurutan ke deck berikutnya: Deck A lanjut ke Deck B, Deck B ke Deck C, Deck C ke Deck D, lalu Deck D kembali
        ke Deck A. Pelacak sudah menghitung perpindahan ini secara otomatis. Kamu bisa melihat seluruh isi tiap deck di halaman{' '}
        <PageLink to="sequence" go={go} className={linkText}>
          Daftar urutan
        </PageLink>
        .
      </>
    ),
  },
  {
    q: 'Kenapa ada tulisan "urutan kebalik"?',
    a: () => (
      <>
        Ada mesin yang mengeluarkan kartu dari nomor 150 ke 1, bukan dari 1 ke 150. Kamu tidak perlu mengatur apa pun. Aplikasi mengenali arahnya sendiri dari kartu yang kamu catat.
      </>
    ),
  },
  {
    q: 'Arti "9 koin lagi" apa?',
    a: () => <>Satu kali main mengeluarkan satu kartu. Jadi "9 koin lagi" berarti kartu itu keluar di permainan ke-9 dari sekarang.</>,
  },
  {
    q: 'Bagaimana cara mengincar kartu tertentu?',
    a: (go) => (
      <>
        Buka{' '}
        <PageLink to="home" go={go} className={linkText}>
          Beranda
        </PageLink>
        , lalu pilih jenis kartu (misalnya Gold) atau ketuk salah satu kartu di panggung hadiah utama 3D. Setelah posisi mesin ketahuan, aplikasi menghitung jarak ke kartu itu. Kalau
        kartunya ada di deck lain, aplikasi memberi tahu jarak lewat isi ulang atau deck yang perlu dicari di mesin lain.
      </>
    ),
  },
  {
    q: 'Bagaimana cara mencatat kartu yang sudah aku punya?',
    a: (go) => (
      <>
        Buka halaman{' '}
        <PageLink to="collection" go={go} className={linkText}>
          Koleksi
        </PageLink>
        , lalu ketuk kartu yang sudah kamu punya. Daftarnya mengikuti daftar kartu resmi Bandai Namco: Ver. 4 berisi 84 kartu dan Ver. 3 berisi 81 kartu. Aplikasi
        menghitung berapa kartu lagi untuk melengkapi satu versi, dan kartu yang belum kamu punya diberi letaknya di daftar urutan. Tanda koleksi disimpan terpisah per versi,
        hanya di browsermu.
      </>
    ),
  },
  {
    q: 'Tebakan kartunya salah. Harus bagaimana?',
    a: () => (
      <>
        Ketuk <span className="font-black">Beda</span>, lalu pilih kartu yang benar-benar keluar. Kalau urutannya tetap tidak cocok, bisa jadi ada kartu yang salah ketuk, atau isi
        mesin sudah diacak petugas arena. Ketuk <span className="font-black">Ulang</span> lalu catat dari awal.
      </>
    ),
  },
  {
    q: 'Apakah aplikasi ini menjamin aku dapat kartunya?',
    a: () => (
      <>
        Tidak. Aplikasi hanya membaca daftar urutan yang diketahui. Petugas bisa mengisi ulang atau mengacak kartu di mesin kapan saja. Pakai sebagai panduan, bukan jaminan.
      </>
    ),
  },
  {
    q: 'Bisa dipakai tanpa internet?',
    a: () => (
      <>
        Bisa, setelah halaman ini pernah dibuka sekali. Supaya lebih cepat dibuka di arena, tambahkan ke layar utama HP lewat menu browser (pilih "Tambahkan ke layar utama").
      </>
    ),
  },
  {
    q: 'Catatanku disimpan di mana?',
    a: () => (
      <>
        Hanya di browser HP atau laptopmu. Tidak ada akun, tidak ada server, dan catatan tidak dikirim ke mana pun. Catatan tetap ada walau halaman ditutup, sampai kamu mengetuk Ulang
        atau menghapus data browser.
      </>
    ),
  },
  {
    q: 'Kenapa layar HP tidak mati sendiri?',
    a: () => <>Selama kamu mencatat kartu, aplikasi menjaga layar tetap menyala supaya tidak perlu membuka kunci HP di depan mesin. Layar kembali normal setelah kamu mengetuk Ulang.</>,
  },
  {
    q: 'Bagaimana dengan Ver. 1 dan Ver. 2, atau Ver. 5 dan 6?',
    a: () => (
      <>
        Ver. 3 dan Ver. 4 sudah bisa dilacak. Ver. 1 dan Ver. 2 sudah rilis, tapi daftar urutan kartunya belum masuk ke sini. Ver. 5 dan 6 belum rilis. Ketuk tombol versi di bagian atas
        untuk berpindah versi atau melihat kabarnya. Kalau kamu punya daftar urutan versi lain, kirim lewat{' '}
        <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className={linkText}>
          GitHub
        </a>
        .
      </>
    ),
  },
]

/** Kerangka halaman info: kartu putih yang sama dengan halaman lain. */
function InfoShell({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:px-6 md:py-6">
      <main className="mx-auto w-full max-w-3xl flex-1 bg-white p-4 md:flex-none md:rounded-2xl md:border-2 md:border-ink md:p-8 md:shadow-[5px_5px_0_#161412]">
        <h1 className="text-2xl font-black leading-tight md:text-3xl">{title}</h1>
        <p className="mt-2 text-base font-medium text-stone-700">{lead}</p>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  )
}

export function FaqPage({ go }: { go: Go }) {
  return (
    <InfoShell
      title="Pertanyaan yang sering ditanyakan"
      lead={
        <>
          Belum ada jawabannya?{' '}
          <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className={linkText}>
            Tanyakan lewat GitHub
          </a>
          .
        </>
      }
    >
      <ul className="flex flex-col gap-3">
        {FAQ.map(({ q, a }, i) => (
          <li key={q}>
            <details className="group rounded-xl border-2 border-ink bg-white open:bg-stone-50" open={i === 0}>
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-black [&::-webkit-details-marker]:hidden">
                {q}
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border-2 border-ink bg-arena text-base leading-none" aria-hidden>
                  <span className="transition-transform duration-200 group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="px-4 pb-4 text-[15px] font-medium leading-relaxed text-stone-800">{a(go)}</p>
            </details>
          </li>
        ))}
      </ul>
    </InfoShell>
  )
}

export function AboutPage({ go }: { go: Go }) {
  return (
    <InfoShell title="Tentang aplikasi ini" lead="Pelacak urutan kartu Animal Kaiser Plus+ (Ver. 3 dan Ver. 4), dibuat untuk pemain di arena seperti Timezone.">
      <div className="flex flex-col gap-6 text-[15px] font-medium leading-relaxed text-stone-800">
        <section>
          <h2 className="text-lg font-black text-ink">Cara kerjanya</h2>
          <p className="mt-1">
            Setiap mesin mengeluarkan kartu mengikuti satu dari 4 daftar urutan (Deck A sampai D), masing-masing 150 kartu, lalu menyambung saat isi ulang dari Deck A ke B, C, D, dan
            kembali ke A. Aplikasi mencocokkan kartu yang kamu catat dengan seluruh siklus 600 kartu itu, ke dua arah, sampai hanya tersisa satu posisi. Semua hitungan berjalan di
            browsermu.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-black text-ink">Seberapa cepat posisi ketahuan</h2>
          <p className="mt-1">Kami menguji semua 1.200 kemungkinan titik awal di tiap versi (4 deck, 150 posisi, 2 arah, termasuk peralihan isi ulang antar deck):</p>
          <div className="mt-3 space-y-3">
            {[
              {
                label: 'Ver. 4',
                rows: [
                  ['2 kartu', '68%'],
                  ['3 kartu', '31%'],
                  ['4 kartu', '1%'],
                ],
              },
              {
                label: 'Ver. 3',
                rows: [
                  ['2 kartu', '62%'],
                  ['3 kartu', '37%'],
                  ['4 kartu', '1%'],
                ],
              },
            ].map(({ label, rows }) => (
              <div key={label}>
                <div className="mb-1.5 text-xs font-black text-stone-600">{label}</div>
                <ul className="grid grid-cols-3 gap-2 text-center">
                  {rows.map(([n, pct]) => (
                    <li key={n} className="rounded-xl border-2 border-ink bg-arena p-3">
                      <span className="block font-mono text-2xl font-black text-ink">{pct}</span>
                      <span className="block text-xs font-bold text-ink">cukup {n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-black text-ink">Sumber data</h2>
          <p className="mt-1">
            Daftar urutan Ver. 3 (600 kartu, 81 kartu unik) dan Ver. 4 (600 kartu, 80 kartu unik) sudah diperiksa ulang dan salah ketik nama kartunya sudah diperbaiki agar cocok dengan
            kode resmi. Kamu bisa melihat seluruh daftarnya di halaman{' '}
            <PageLink to="sequence" go={go} className={linkText}>
              Daftar urutan
            </PageLink>
            . Kalau urutan di mesin berbeda dengan aplikasi, tolong kabari kami.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-black text-ink">Privasi</h2>
          <p className="mt-1">Tidak ada akun, iklan, atau pelacak. Catatan kartu dan incaranmu hanya disimpan di browsermu sendiri.</p>
        </section>

        <section className="rounded-xl border-2 border-ink bg-stone-100 p-4">
          <h2 className="text-lg font-black text-ink">Penafian</h2>
          <p className="mt-1">
            Ini proyek penggemar. Tidak berafiliasi dengan, disponsori, atau disetujui oleh Bandai Namco. Animal Kaiser dan nama kartunya adalah merek dagang pemiliknya. Aplikasi ini
            tidak menjamin kamu mendapat kartu tertentu.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-black text-ink">Lapor masalah atau beri saran</h2>
          <p className="mt-1">Kode aplikasi ini terbuka dengan lisensi MIT. Laporan dan saran diterima lewat GitHub.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <a
              href={`${REPO}/issues/new`}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 items-center justify-center rounded-xl border-2 border-ink bg-ink px-5 text-sm font-black text-arena"
            >
              Laporkan masalah
            </a>
            <PageLink to="faq" go={go} className="flex h-12 items-center justify-center rounded-xl border-2 border-ink bg-white px-5 text-sm font-black">
              Baca FAQ
            </PageLink>
          </div>
        </section>
      </div>
    </InfoShell>
  )
}

const FOOTER_LINKS = [
  { to: 'home', label: 'Beranda' },
  { to: 'deck', label: 'Catat kartu' },
  { to: 'sequence', label: 'Daftar urutan' },
  { to: 'collection', label: 'Koleksi' },
  { to: 'faq', label: 'FAQ' },
  { to: 'about', label: 'Tentang' },
] as const satisfies readonly { to: Page; label: string }[]

/** Footer di halaman selain catat kartu: link ke semua halaman dan penafian singkat. */
export function SiteFooter({ page, go }: { page: Page; go: Go }) {
  return (
    <footer className="border-t-2 border-ink bg-ink px-4 py-6 text-stone-300 md:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Semua halaman" className="flex flex-wrap gap-x-1 gap-y-1">
          {FOOTER_LINKS.map((l) => (
            <PageLink
              key={l.to}
              to={l.to}
              go={go}
              className={`flex h-11 items-center rounded-lg px-3 text-sm font-black ${page === l.to ? 'bg-arena text-ink' : 'text-white hover:bg-white/10'}`}
            >
              {l.label}
            </PageLink>
          ))}
          <a href={REPO} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-lg px-3 text-sm font-black text-white hover:bg-white/10">
            GitHub
          </a>
        </nav>
        <p className="max-w-md text-xs font-medium leading-relaxed">Proyek penggemar, tidak berafiliasi dengan Bandai Namco.</p>
      </div>
    </footer>
  )
}
