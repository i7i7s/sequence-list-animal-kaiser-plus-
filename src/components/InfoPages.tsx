import type { ReactNode } from 'react'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'

export const REPO = 'https://github.com/i7i7s/sequence-list-animal-kaiser-plus-'

type Go = (p: Page) => void

function PageLink({ to, go, className, children }: { to: Page; go: Go; className?: string; children: ReactNode }) {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  return (
    <a href={PAGE_PATH[to] + hash} onClick={linkClick(() => go(to))} className={className}>
      {children}
    </a>
  )
}

const linkText = 'font-extrabold text-[var(--vc-gold)] underline decoration-2 underline-offset-2'

const FAQ: readonly { q: string; a: (go: Go) => ReactNode }[] = [
  {
    q: 'Konsol Animal Kaiser ini mencakup versi apa saja?',
    a: () => (
      <>
        Konsol ini mendukung <strong>20 versi lintas 3 era</strong>: seri terbaru <strong>Animal Kaiser Plus+ (Ver. 1 sampai Ver. 6, termasuk Ver. 5 Singapura)</strong>, era
        orisinal <strong>Animal Kaiser Klasik (Ver. 1 sampai Ver. 6)</strong>, serta <strong>Animal Kaiser Evolution (Evo 1 sampai Evolution 8 DX)</strong>. Kamu dapat
        berpindah versi kapan saja lewat rel kapsul di sisi kanan layar desktop atau pemilih era di bagian atas layar ponsel.
      </>
    ),
  },
  {
    q: 'Bagaimana cara melacak posisi kartu di AK+ Ver. 3 dan Ver. 4?',
    a: (go) => (
      <>
        Mesin AK+ Ver. 3 dan Ver. 4 mengeluarkan kartu mengikuti 4 daftar urutan tetap (Deck A sampai D, masing-masing 150 kartu). Buka{' '}
        <PageLink to="deck" go={go} className={linkText}>
          Catat Mesin
        </PageLink>
        , lalu masukkan 2 sampai 4 kartu yang keluar dari mesin. Konsol langsung mengunci posisi deck, arah keluarnya (maju atau kebalik), kartu berikutnya, serta berapa koin
        lagi menuju kartu Ultra, Gold, atau Illustration (PAK) incaranmu.
      </>
    ),
  },
  {
    q: 'Bagaimana cara memakai AK+ Ver. 5 Singapura, Ver. 1-2, Klasik, dan Evolution?',
    a: (go) => (
      <>
        Seluruh versi yang belum memiliki tabel sequence pabrik 4 x 150 otomatis membuka <strong>Mode Catat Tanpa Sequence (Log Lapangan)</strong> di halaman{' '}
        <PageLink to="deck" go={go} className={linkText}>
          Catat Mesin
        </PageLink>{' '}
        dan <strong>Binder Koleksi</strong> di halaman{' '}
        <PageLink to="collection" go={go} className={linkText}>
          Koleksi
        </PageLink>
        . Kamu bisa merekam urutan kartu keluar pada 4 slot mesin terpisah (Mesin A sampai D), memantau berapa koin sejak kartu Gold atau Ultra terakhir keluar, mendaftarkan
        kartu rilis baru langsung dari depan mesin, serta mengekspor catatan urutan ke teks atau JSON.
      </>
    ),
  },
  {
    q: 'Apa aturan merakit deck turnamen G-T-P dan tipe Miracle (Multi, Heavy, Speed)?',
    a: (go) => (
      <>
        Satu deck terdiri dari <strong>1 Animal Card + 1 Strong Card + 1 Miracle Card</strong>. Jurus hewan terbagi atas tiga poros: <strong>G (Guts / Hijau)</strong> untuk
        ketahanan dan darah tebal, <strong>T (Tech / Biru)</strong> untuk kecepatan dan efek jurus spesial, serta <strong>P (Power / Merah)</strong> untuk daya rusak murni.
        Pasangkan poros utama hewanmu dengan Strong Card searah dan tipe Miracle yang selaras:
        <span className="mt-2 block">
          • <strong>Guts + Miracle Multi</strong> (konsistensi, All Doubling, atau Survivor)
          <br />• <strong>Power + Miracle Heavy</strong> (hantaman meteor/gravitasi berdaya hancur tinggi)
          <br />• <strong>Tech + Miracle Speed</strong> (kontrol putaran slot instan seperti All T)
        </span>
        <span className="mt-2 block">
          Jelajahi racikan juara turnamen, kombinasi resmi Bandai, dan uji deck buatanmu sendiri di{' '}
          <PageLink to="decks" go={go} className={linkText}>
            Rekomendasi Deck &amp; Lab G-T-P
          </PageLink>
          .
        </span>
      </>
    ),
  },
  {
    q: 'Apa yang terjadi saat satu deck 150 kartu di mesin habis?',
    a: (go) => (
      <>
        Saat kartu di satu deck habis, mesin diisi ulang berurutan mengikuti siklus tetap: <strong>Deck A -&gt; Deck B -&gt; Deck C -&gt; Deck D -&gt; kembali ke Deck A</strong>.
        Pelacak menghitung perpindahan antar deck ini secara otomatis. Seluruh isi tiap slot bisa diperiksa di{' '}
        <PageLink to="sequence" go={go} className={linkText}>
          Tabel 150
        </PageLink>
        .
      </>
    ),
  },
  {
    q: 'Kenapa ada keterangan "urutan kebalik"?',
    a: () => (
      <>
        Sebagian mesin di arena mengeluarkan tumpukan kartu dari nomor 150 mundur ke nomor 1. Kamu tidak perlu menyetel apa pun karena algoritma pelacak memeriksa kedua arah
        sekaligus secara otomatis.
      </>
    ),
  },
  {
    q: 'Tebakan kartu berikutnya meleset. Apa penyebabnya?',
    a: () => (
      <>
        Ketuk tombol <strong>Beda</strong> lalu masukkan kartu yang benar-benar keluar. Jika tetap tidak ada yang cocok di Deck A sampai D, periksa apakah ada salah ketik pada
        kartu sebelumnya, atau kemungkinan tumpukan kartu di mesin tersebut baru saja diacak oleh petugas arena. Ketuk <strong>Ulang</strong> untuk memulai pencatatan baru.
      </>
    ),
  },
  {
    q: 'Di mana koleksi kartu, log lapangan, dan deck racikanku disimpan?',
    a: () => (
      <>
        Semuanya tersimpan secara lokal di browser HP atau laptopmu sendiri (Profil Lokal). Tidak ada akun, tidak ada pelacak iklan, dan datamu tidak dikirim ke server mana pun.
        Data tiap versi dipisah rapi sehingga koleksi Ver. 4, Ver. 3, Ver. 5 Singapura, Klasik, maupun Evolution 8 DX tidak saling menimpa.
      </>
    ),
  },
  {
    q: 'Apakah bisa dipakai tanpa sinyal internet di dalam arena?',
    a: () => (
      <>
        Bisa, setelah halaman ini pernah dibuka sekali di browsermu. Selama kamu berada di halaman Catat Mesin dengan catatan aktif, aplikasi juga menjaga layar HP tetap menyala
        supaya kamu tidak perlu membuka kunci layar berulang kali dengan satu tangan di depan mesin.
      </>
    ),
  },
]

function InfoShell({ title, eyebrow, lead, children }: { title: string; eyebrow: string; lead: ReactNode; children: ReactNode }) {
  return (
    <main className="vc-card-surface mx-auto w-full max-w-4xl flex-1 rounded-[24px] p-5 sm:p-8">
      <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">{eyebrow}</span>
      <h1 className="vc-font-display mt-1 text-2xl font-extrabold leading-tight text-[var(--vc-text)] sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm font-medium leading-relaxed text-[var(--vc-text-muted)] sm:text-base">{lead}</p>
      <div className="mt-6">{children}</div>
    </main>
  )
}

export function FaqPage({ go }: { go: Go }) {
  return (
    <InfoShell
      eyebrow="Panduan & Pertanyaan Umum"
      title="Panduan Mesin, Koleksi 20 Versi, dan Strategi G-T-P"
      lead={
        <>
          Punya catatan urutan baru dari lapangan atau pertanyaan teknis lainnya?{' '}
          <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className={linkText}>
            Kirim laporan lewat GitHub
          </a>
          .
        </>
      }
    >
      <ul className="flex flex-col gap-3">
        {FAQ.map(({ q, a }, i) => (
          <li key={q}>
            <details className="vc-dock-surface group rounded-[16px]" open={i === 0}>
              <summary className="flex min-h-13 list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--vc-text)] sm:text-base [&::-webkit-details-marker]:hidden">
                <span>{q}</span>
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-base font-black text-[var(--vc-gold)]"
                  aria-hidden="true"
                >
                  <span className="transition-transform duration-200 group-open:rotate-45">+</span>
                </span>
              </summary>
              <div className="border-t border-[var(--vc-border)]/45 px-4 pb-4 pt-3 text-sm font-medium leading-relaxed text-[var(--vc-text-muted)] sm:text-[15px]">
                {a(go)}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </InfoShell>
  )
}

export function AboutPage({ go }: { go: Go }) {
  return (
    <InfoShell
      eyebrow="Informasi Proyek"
      title="Tentang Velvet Crimson Colosseum Console"
      lead="Konsol pelacak urutan kartu, binder koleksi 20 versi (Animal Kaiser Plus+ Ver. 1 sampai Evolution 8 DX), dan laboratorium perakit deck G-T-P untuk komunitas pemain."
    >
      <div className="flex flex-col gap-6 text-sm font-medium leading-relaxed text-[var(--vc-text-muted)] sm:text-[15px]">
        <section>
          <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">Tiga Pilar Utama Konsol</h2>
          <p className="mt-1.5">
            1. <strong className="text-[var(--vc-text)]">Pelacak Sequence 4 x 150 (AK+ Ver. 3 &amp; Ver. 4):</strong> Mencocokkan kartu yang keluar dari mesin terhadap siklus
            600 kartu (Deck A -&gt; B -&gt; C -&gt; D -&gt; A) di kedua arah sampai posisi mesin terkunci akurat.
          </p>
          <p className="mt-1.5">
            2. <strong className="text-[var(--vc-text)]">Binder Koleksi 20 Versi &amp; Log Lapangan:</strong> Mengelola koleksi dari AK+ Ver. 1-6 (termasuk Ver. 5 Singapura),
            Klasik Ver. 1-6, hingga Evolution 1-8 DX lengkap dengan pencatat kartu keluar tanpa sequence untuk pemetaan komunitas di arena.
          </p>
          <p className="mt-1.5">
            3. <strong className="text-[var(--vc-text)]">Rekomendasi Deck &amp; Lab G-T-P:</strong> Katalog deck juara turnamen, deck resmi Bandai, kombinasi lintas versi, serta
            meja racik interaktif berbasis sinergi Guts/Tech/Power dengan tipe Miracle Multi, Heavy, dan Speed.
          </p>
        </section>

        <section>
          <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">Kecepatan Penguncian Posisi Sequence</h2>
          <p className="mt-1">
            Berdasarkan pengujian seluruh 1.200 titik awal di tiap versi sequence (4 deck x 150 slot x 2 arah, termasuk batas isi ulang antar deck):
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                label: 'AK+ Ver. 4 (600 slot, 84 katalog)',
                rows: [
                  ['2 kartu', '68%'],
                  ['3 kartu', '31%'],
                  ['4 kartu', '1%'],
                ],
              },
              {
                label: 'AK+ Ver. 3 (600 slot, 81 katalog)',
                rows: [
                  ['2 kartu', '62%'],
                  ['3 kartu', '37%'],
                  ['4 kartu', '1%'],
                ],
              },
            ].map(({ label, rows }) => (
              <div key={label} className="vc-dock-surface rounded-[16px] p-3.5">
                <div className="mb-2 text-xs font-extrabold text-[var(--vc-gold)]">{label}</div>
                <ul className="grid grid-cols-3 gap-2 text-center">
                  {rows.map(([n, pct]) => (
                    <li key={n} className="vc-stat-surface rounded-[12px] p-2.5">
                      <span className="block font-mono text-xl font-black text-[#FFF3D1]">{pct}</span>
                      <span className="block text-[11px] font-bold text-[#F3C8CC]">cukup {n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">Privasi &amp; Penyimpanan Lokal</h2>
          <p className="mt-1">
            Aplikasi berjalan 100% di sisi browser perangkatmu. Tidak ada registrasi akun, pelacak pihak ketiga, atau pengiriman data ke server. Seluruh tanda binder, riwayat
            mesin, log lapangan, dan racikan deck disimpan di penyimpanan lokal browsermu.
          </p>
        </section>

        <section className="vc-dock-surface rounded-[16px] p-4">
          <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)]">Penafian</h2>
          <p className="mt-1">
            Ini adalah proyek komunitas penggemar independen dan tidak berafiliasi dengan, disponsori, atau disetujui oleh Bandai Namco Entertainment maupun Bandai Namco
            Amusement. Seluruh nama karakter dan ilustrasi kartu Animal Kaiser merupakan hak cipta pemilik resminya. Pelacak urutan hanya berfungsi sebagai referensi karena
            petugas arena dapat mengacak atau mengisi ulang kartu sewaktu-waktu.
          </p>
        </section>

        <section>
          <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)]">Kontribusi Komunitas</h2>
          <p className="mt-1">
            Kode sumber terbuka di bawah lisensi MIT. Kontribusi daftar urutan baru (seperti pemetaan lapangan AK+ Ver. 5 Singapura atau arsip seri klasik) sangat disambut lewat
            repositori GitHub.
          </p>
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <a
              href={`${REPO}/issues/new`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 items-center justify-center rounded-[12px] bg-[var(--vc-cream)] px-5 text-sm font-extrabold text-[var(--vc-cream-ink)]"
            >
              Kirim Data / Lapor Masalah
            </a>
            <PageLink
              to="faq"
              go={go}
              className="flex min-h-12 items-center justify-center rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-5 text-sm font-extrabold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
            >
              Baca Panduan Lengkap
            </PageLink>
            <PageLink
              to="decks"
              go={go}
              className="flex min-h-12 items-center justify-center rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-coral)] px-5 text-sm font-extrabold text-[var(--vc-coral-ink)]"
            >
              Buka Rekomendasi Deck
            </PageLink>
          </div>
        </section>
      </div>
    </InfoShell>
  )
}

const FOOTER_LINKS = [
  { to: 'home', label: 'Beranda' },
  { to: 'deck', label: 'Catat Mesin' },
  { to: 'decks', label: 'Rekomendasi Deck' },
  { to: 'sequence', label: 'Tabel 150' },
  { to: 'collection', label: 'Koleksi' },
  { to: 'faq', label: 'Panduan' },
  { to: 'about', label: 'Tentang' },
] as const satisfies readonly { to: Page; label: string }[]

/** Footer ringkas konsol Velvet Crimson dengan tautan cepat seluruh halaman dan penafian komunitas. */
export function SiteFooter({ page, go }: { page: Page; go: Go }) {
  return (
    <footer className="vc-dock-surface mt-2 rounded-[20px] px-4 py-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Semua halaman konsol" className="flex flex-wrap gap-1">
          {FOOTER_LINKS.map((l) => (
            <PageLink
              key={l.to}
              to={l.to}
              go={go}
              className={`flex min-h-11 items-center rounded-[10px] px-3 text-xs font-extrabold transition-colors ${
                page === l.to
                  ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
              }`}
            >
              {l.label}
            </PageLink>
          ))}
          <a
            href={REPO}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center rounded-[10px] px-3 text-xs font-extrabold text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]"
          >
            GitHub
          </a>
        </nav>
        <p className="text-xs font-medium text-[var(--vc-text-muted)]">
          Proyek komunitas penggemar Animal Kaiser, tidak berafiliasi dengan Bandai Namco.
        </p>
      </div>
    </footer>
  )
}
