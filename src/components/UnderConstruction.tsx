import { motion, useReducedMotion } from 'motion/react'
import { MAIN_VERSION, VERSIONS, versionById, type Version, type VersionId } from '@/lib/version'

const REPO = 'https://github.com/i7i7s/sequence-list-animal-kaiser-plus-'
const OFFICIAL_NEWS = 'https://bandainamco-am.co.jp/am/vg/akplus/news/'
const MAIN_LABEL = versionById(MAIN_VERSION).label
const LIVE_LABELS = VERSIONS.filter((v) => v.status === 'live')
  .map((v) => v.label)
  .join(' dan ')

/** Halaman untuk versi yang belum bisa dilacak: sudah rilis tapi datanya belum ada, atau memang belum rilis. */
export function UnderConstruction({ version, onVersion }: { version: Version; onVersion: (v: VersionId) => void }) {
  const upcoming = version.status === 'upcoming'
  const copy = upcoming
    ? {
        title: `${version.label} belum rilis`,
        body: `Bandai Namco belum mengumumkan ${version.label}. Sejauh ini versi baru muncul kira-kira setiap 6 bulan, tapi belum ada tanggal resmi. Halaman ini akan diisi setelah ${version.label} masuk ke Indonesia.`,
        rows: [
          ['Pengumuman resmi', 'Belum ada'],
          ['Rilis di Indonesia', 'Belum ada'],
          ['Halaman pelacak', 'Menunggu rilis'],
        ],
        link: { href: OFFICIAL_NEWS, text: 'Lihat kabar resmi Animal Kaiser+' },
        note: 'Kabar resmi ditulis dalam bahasa Inggris oleh Bandai Namco.',
      }
    : {
        title: `${version.label} sedang dibangun`,
        body: `Mesin ${version.label} mulai beroperasi sejak ${version.since}, tapi daftar urutan kartunya belum masuk ke sini. Yang sudah bisa dilacak sekarang ${LIVE_LABELS}.`,
        rows: [
          [`Daftar kartu ${version.label}`, 'Belum ada'],
          ['Urutan kartu per deck', 'Belum ada'],
          ['Halaman pelacak', 'Menunggu data'],
        ],
        link: {
          href: `${REPO}/issues/new?title=${encodeURIComponent(`Data urutan kartu ${version.label}`)}`,
          text: `Kirim daftar ${version.label} lewat GitHub`,
        },
        note: `Punya foto atau PDF daftar urutan kartu ${version.label}? Kirim lewat tombol di atas supaya bisa ditambahkan.`,
      }

  return (
    <div className="flex flex-1 flex-col md:px-6 md:py-6">
      <motion.main
        key={version.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-hidden bg-white md:flex-none md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]"
      >
        <div className="caution-tape h-5 border-b-2 border-ink" aria-hidden />

        <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-center md:gap-10 md:p-10">
          <Sign badge={version.badge} caption={upcoming ? 'BELUM RILIS' : 'SEDANG DIBANGUN'} />

          <div>
            <h1 className="text-2xl font-black leading-tight md:text-4xl">{copy.title}</h1>
            <p className="mt-2 font-medium leading-relaxed text-stone-700 md:text-lg">{copy.body}</p>

            <ul className="mt-5 divide-y-2 divide-stone-200 rounded-xl border-2 border-ink">
              {copy.rows.map(([label, note], i) => (
                <motion.li
                  key={label}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.2 }}
                  className="flex min-h-12 items-center justify-between gap-3 px-4"
                >
                  <span className="text-sm font-bold">{label}</span>
                  <span className="shrink-0 rounded-md border-2 border-ink bg-arena px-2 py-0.5 text-xs font-black">{note}</span>
                </motion.li>
              ))}
            </ul>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onVersion(MAIN_VERSION)}
                className="h-14 rounded-xl border-2 border-ink bg-ink px-4 text-base font-black text-arena"
              >
                Pakai {MAIN_LABEL}
              </motion.button>
              <a
                href={copy.link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-14 items-center justify-center rounded-xl border-2 border-ink bg-white px-4 text-center text-sm font-black"
              >
                {copy.link.text}
              </a>
            </div>
            <p className="mt-3 text-sm font-medium leading-relaxed text-stone-600">{copy.note}</p>
          </div>
        </div>

        <div className="caution-tape h-5 border-t-2 border-ink" aria-hidden />
      </motion.main>
    </div>
  )
}

/** Papan yang tergantung dan berayun pelan. Diam untuk pengguna yang memilih kurangi gerak. */
function Sign({ badge, caption }: { badge: string; caption: string }) {
  const still = useReducedMotion()
  return (
    <div className="flex justify-center" aria-hidden>
      <motion.div
        key={badge}
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', bounce: 0.45, duration: 0.6 }}
        className="flex flex-col items-center"
      >
        <motion.div
          style={{ transformOrigin: '50% 4px' }}
          animate={still ? undefined : { rotate: [-3.5, 3.5] }}
          transition={{ duration: 1.9, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="flex flex-col items-center"
        >
          <svg viewBox="0 0 192 40" className="h-10 w-48 md:h-12 md:w-56" preserveAspectRatio="none">
            <path d="M96 5 L22 40 M96 5 L170 40" stroke="#161412" strokeWidth="3" fill="none" />
            <circle cx="96" cy="5" r="5" fill="#161412" />
          </svg>
          <div className="w-48 overflow-hidden rounded-xl border-4 border-ink bg-arena text-center shadow-[5px_5px_0_#161412] md:w-56">
            <div className="caution-tape h-4 border-b-2 border-ink" />
            <div className="px-4 pb-4 pt-3">
              <div className="font-mono text-7xl font-black leading-none md:text-8xl">{badge}</div>
              <div className="mt-2 text-sm font-black tracking-wide">{caption}</div>
            </div>
            <div className="caution-tape h-4 border-t-2 border-ink" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
