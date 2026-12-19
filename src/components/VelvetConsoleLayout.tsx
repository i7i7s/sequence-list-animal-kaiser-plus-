import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BookMarked,
  CircleHelp,
  Expand,
  Home,
  Moon,
  Plus,
  ScanLine,
  Search,
  Shrink,
  Sun,
  Swords,
  TableProperties,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { catalogFor, useOwnedCards } from '@/lib/collection'
import { useEngine } from '@/lib/engine'
import { useFullscreen } from '@/lib/fullscreen'
import type { Goal } from '@/lib/goal'
import type { TrackerState } from '@/lib/predictor'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { playSfx, useSoundEnabled } from '@/lib/sound'
import { useThemeMode, type ThemeMode } from '@/lib/theme'
import { emitFx } from '@/lib/three/fxBus'
import {
  ERA_LABELS,
  VERSIONS,
  hasSequenceData,
  versionById,
  versionsByEra,
  type VersionEra,
  type VersionId,
  type VersionInfo,
} from '@/lib/version'
import { Logo } from './Logo'

export interface VelvetConsoleLayoutProps {
  version: VersionId
  onVersion: (v: VersionId) => void
  page: Page
  onPage: (p: Page) => void
  state?: TrackerState
  history?: readonly string[]
  goal?: Goal
  onGoal?: (g: Goal) => void
  onReset?: () => void
  fieldLogCount?: number
  theme?: ThemeMode
  onToggleTheme?: () => void
  footer?: ReactNode
  children: ReactNode
}

/** Urutan menu utama disusun berurutan sesuai alur pakai pemain dari awal sampai selesai. */
const NAV_ITEMS: readonly {
  step: number
  id: Page
  label: string
  railLabel: string
  shortLabel: string
  purpose: string
  Icon: typeof Home
}[] = [
  {
    step: 1,
    id: 'home',
    label: '1. Beranda',
    railLabel: '1. Beranda',
    shortLabel: '1.Beranda',
    purpose: 'Pilih kartu incaran, lihat panggung hadiah 3D, dan ringkasan koleksi.',
    Icon: Home,
  },
  {
    step: 2,
    id: 'deck',
    label: '2. Catat Mesin',
    railLabel: '2. Catat',
    shortLabel: '2.Catat',
    purpose: 'Masukkan kartu yang keluar dari mesin untuk mengunci Deck A-D dan hitung sisa koin.',
    Icon: ScanLine,
  },
  {
    step: 3,
    id: 'sequence',
    label: '3. Tabel 150',
    railLabel: '3. Urutan',
    shortLabel: '3.Urutan',
    purpose: 'Lihat tabel urutan lengkap 150 kartu untuk Deck A, B, C, dan D beserta gambarnya.',
    Icon: TableProperties,
  },
  {
    step: 4,
    id: 'collection',
    label: '4. Koleksi',
    railLabel: '4. Koleksi',
    shortLabel: '4.Koleksi',
    purpose: 'Tandai kartu yang sudah kamu punya per versi dan cek sisa kartu yang belum didapat.',
    Icon: BookMarked,
  },
  {
    step: 5,
    id: 'decks',
    label: '5. Deck Juara',
    railLabel: '5. Deck',
    shortLabel: '5.Deck',
    purpose: 'Rekomendasi 3 kartu siap tanding dari juara turnamen, resmi Bandai, dan racikan G-T-P.',
    Icon: Swords,
  },
  {
    step: 6,
    id: 'faq',
    label: '6. Panduan',
    railLabel: '6. Panduan',
    shortLabel: '6.Panduan',
    purpose: 'Penjelasan cara pakai aplikasi, aturan isi ulang mesin, dan rumus G-T-P + Miracle.',
    Icon: CircleHelp,
  },
]

const ERAS: readonly VersionEra[] = ['plus', 'classic', 'evo']

const ERA_RAIL_TITLE: Record<VersionEra, string> = {
  plus: 'AK+',
  classic: 'KLASIK',
  evo: 'EVO',
}

const BUTTON_GUIDE_ITEMS: readonly {
  badge: string
  badgeStyle: string
  title: string
  desc: string
}[] = [
  {
    badge: 'V1 -> V6 • SEQ / SG',
    badgeStyle: 'bg-[#FFF3D1] text-[#230A0D]',
    title: 'Tombol Pilih Versi (Urut V1 sampai Evo 8)',
    desc: 'Pilih versi mesin yang sedang kamu mainkan. Label hijau SEQ (Ver. 3 & Ver. 4) artinya punya prediksi urutan 4x150 kartu. Label SG atau angka kartu artinya memakai Mode Catat Lapangan & Binder Koleksi.',
  },
  {
    badge: '2. Catat / Tombol +',
    badgeStyle: 'bg-[#DC4C4C] text-white',
    title: 'Menu Catat Mesin & Tombol Cepat (+)',
    desc: 'Buka halaman pencatat kartu saat berdiri di depan mesin. Masukkan 2 sampai 3 kartu pertama yang keluar untuk langsung mengunci posisi Deck A, B, C, atau D.',
  },
  {
    badge: 'Sesuai (+1 koin) / Beda',
    badgeStyle: 'bg-[#065F46] text-[#ECFDF5]',
    title: 'Tombol Ikuti Koin Saat Posisi Terkunci',
    desc: 'Tekan "Sesuai (+1 koin)" setiap kartu yang jatuh dari mesin sama dengan tebakan layar. Kalau yang jatuh kartu lain, tekan "Beda" untuk koreksi, atau "Ulang" untuk mulai sesi mesin baru.',
  },
  {
    badge: 'Incar kartu ini',
    badgeStyle: 'bg-[#F59E0B] text-[#230A0D]',
    title: 'Tombol Kunci Target Kartu Langka',
    desc: 'Menjadikan kartu pilihanmu (misalnya A061 Siegfried atau A062 King Cobra) sebagai target utama sehingga layar menghitung tepat berapa koin lagi sampai kartu itu keluar.',
  },
  {
    badge: 'G • T • P & Miracle',
    badgeStyle: 'bg-[#166534] text-[#F0FDF4]',
    title: 'Lencana G-T-P & 3 Tipe Miracle di Deck Juara',
    desc: 'Warnanya sama dengan ikon di kartu asli: G (Guts) oranye, T (Tech) hijau, P (Power) kuning. Multi, Heavy, dan Speed adalah tipe kartu. Efek Miracle aktif kalau tipe Miracle sama dengan tipe hewan.',
  },
  {
    badge: 'Cari / Layar Penuh (F)',
    badgeStyle: 'bg-[#461A1F] text-[#FFF5F5] border border-[#B8626B]',
    title: 'Tombol Alat & Mode Layar Penuh di Pojok Kanan Atas',
    desc: '"Cari" untuk mencari kode atau nama kartu seketika, "Gelap/Terang" untuk mengganti tema warna, "Layar Penuh (F)" untuk membuka konsol memenuhi layar, dan ikon speaker untuk efek suara.',
  },
]

function getHashSuffix(): string {
  return typeof window !== 'undefined' ? window.location.hash : ''
}

/**
 * Cangkang utama Velvet Crimson Colosseum Console:
 * - Urutan menu bernomor jelas 1 sampai 6 (dengan teks label terlihat di desktop maupun ponsel).
 * - Urutan versi kronologis berurutan (V1 -> V2 -> V3 -> V4 -> V5 SG -> V6, C1 -> C6, E1 -> E8 DX).
 * - Dilengkapi modal interaktif "Cara Pakai & Arti Tombol" yang dapat dibuka satu klik dari halaman mana pun.
 */
export function VelvetConsoleLayout({
  version,
  onVersion,
  page,
  onPage,
  state = { kind: 'empty' },
  history = [],
  onGoal,
  onReset,
  fieldLogCount = 0,
  theme: externalTheme,
  onToggleTheme: externalToggleTheme,
  footer,
  children,
}: VelvetConsoleLayoutProps) {
  const internalTheme = useThemeMode()
  const theme = externalTheme ?? internalTheme.theme
  const toggleTheme = externalToggleTheme ?? internalTheme.toggleTheme

  const [soundOn, toggleSound] = useSoundEnabled()
  const { isFullscreen, toggleFullscreen } = useFullscreen({ enableShortcut: true })
  const currentVersion: VersionInfo = versionById(version)
  const hasSeq = hasSequenceData(version)
  const { owned } = useOwnedCards(version)
  const catalog = useMemo(() => catalogFor(version), [version])
  const engine = useEngine()

  const [selectedEra, setSelectedEra] = useState<VersionEra>(currentVersion.era)
  const [versionsBarOpen, setVersionsBarOpen] = useState(false)
  const [expandedEras, setExpandedEras] = useState<Record<VersionEra, boolean>>({
    plus: true,
    classic: true,
    evo: true,
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')

  const activeBadgeRef = useRef<HTMLButtonElement>(null)
  const searchBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSelectedEra(currentVersion.era)
    setExpandedEras((prev) => ({ ...prev, [currentVersion.era]: true }))
  }, [currentVersion.era])

  useEffect(() => {
    activeBadgeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [version])

  useEffect(() => {
    if (!searchOpen && !versionsBarOpen && !guideOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setVersionsBarOpen(false)
        setGuideOpen(false)
      }
    }
    const onPointerDown = (e: MouseEvent) => {
      if (searchOpen && searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [searchOpen, versionsBarOpen, guideOpen])

  const quickHits = useMemo(() => {
    const q = quickQuery.trim().toLowerCase()
    if (!q) return []
    const source = catalog.length > 0 ? catalog : hasSeq ? engine.ALL_CARDS : []
    return source
      .filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
      .slice(0, 6)
  }, [quickQuery, catalog, hasSeq, engine.ALL_CARDS])

  const pickVersion = (id: VersionId) => {
    emitFx({ type: 'page' })
    onVersion(id)
    setVersionsBarOpen(false)
  }

  const navigate = (target: Page) => {
    emitFx({ type: 'page' })
    onPage(target)
    setSearchOpen(false)
    setGuideOpen(false)
  }

  const isNavActive = (itemId: Page) => {
    if (itemId === 'faq') return page === 'faq' || page === 'about'
    return page === itemId
  }

  const historyCount = history.length
  const statusPill = useMemo(() => {
    if (!hasSeq) {
      return {
        label: fieldLogCount > 0 ? `Log Lapangan (${fieldLogCount})` : 'Mode Binder & Log',
        tone: 'bg-[var(--vc-surface-soft)] border-[var(--vc-border)] text-[var(--vc-text)]',
        dot: '#F59E0B',
      }
    }
    if (state.kind === 'locked') {
      return {
        label: `Terkunci Deck ${state.match.deck} #${String(state.match.currentPosition).padStart(3, '0')}`,
        tone: 'bg-[#065F46] border-[#34D399] text-[#ECFDF5]',
        dot: '#34D399',
      }
    }
    if (state.kind === 'narrowing') {
      return {
        label: `Menyaring ${state.matches.length} posisi`,
        tone: 'bg-[#92400E] border-[#FBBF24] text-[#FFFBEB]',
        dot: '#FBBF24',
      }
    }
    if (state.kind === 'mismatch') {
      return {
        label: 'Urutan Diacak',
        tone: 'bg-[#991B1B] border-[#FCA5A5] text-[#FEF2F2]',
        dot: '#FCA5A5',
      }
    }
    return {
      label: '4x150 Siap Lacak',
      tone: 'bg-[var(--vc-surface-soft)] border-[var(--vc-border)] text-[var(--vc-text)]',
      dot: '#34D399',
    }
  }, [hasSeq, state, fieldLogCount])

  const hash = getHashSuffix()

  return (
    <div className="min-h-dvh w-full bg-[var(--vc-shell-deep)] pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="vc-console-shell flex min-h-dvh w-full flex-col p-2.5 sm:p-3.5 lg:p-4">
        <div className="flex flex-1 flex-col gap-3.5 lg:grid lg:grid-cols-[92px_minmax(0,1fr)_80px] lg:gap-4">
          {/* KOLOM KIRI (92px Desktop): Dok Menu Bernomor dengan Teks Jelas */}
          <aside
            aria-label="Navigasi konsol utama"
            className="vc-dock-surface hidden rounded-[22px] px-1.5 py-3 lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:items-center lg:justify-between"
          >
            <a
              href={PAGE_PATH.home + hash}
              onClick={linkClick(() => navigate('home'))}
              aria-label="Animal Kaiser Plus+ Beranda"
              title="Kembali ke 1. Beranda"
              className="flex size-11 items-center justify-center rounded-[14px] border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 transition-transform hover:scale-105 active:scale-95"
            >
              <Logo className="size-7 object-contain" />
            </a>

            <nav aria-label="Menu halaman berurutan" className="my-2 flex w-full flex-col items-center gap-1.5">
              {NAV_ITEMS.map(({ id, railLabel, purpose, Icon }) => {
                const active = isNavActive(id)
                return (
                  <a
                    key={id}
                    href={PAGE_PATH[id] + hash}
                    aria-current={active ? 'page' : undefined}
                    title={purpose}
                    onClick={linkClick(() => navigate(id))}
                    className={`relative flex min-h-13 w-full flex-col items-center justify-center rounded-[13px] px-1 py-1.5 text-center transition-all duration-150 active:scale-95 ${
                      active
                        ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-md ring-1 ring-[var(--vc-gold)]/60'
                        : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="mt-1 block w-full truncate text-[10.5px] font-extrabold leading-tight">
                      {railLabel}
                    </span>
                    {id === 'deck' && historyCount > 0 && (
                      <span
                        className="absolute right-1 top-1 flex min-w-4.5 items-center justify-center rounded-full bg-[var(--vc-cream)] px-1 font-mono text-[9.5px] font-extrabold text-[var(--vc-cream-ink)] ring-1 ring-[var(--vc-border-strong)]"
                        aria-label={`${historyCount} kartu tercatat`}
                      >
                        {historyCount}
                      </span>
                    )}
                  </a>
                )
              })}
            </nav>

            <button
              type="button"
              onClick={() => navigate('deck')}
              aria-label="Langsung catat kartu keluar dari mesin"
              title="Langsung buka 2. Catat Mesin untuk input kartu yang baru keluar"
              className="flex min-h-12 w-full flex-col items-center justify-center rounded-[13px] border-2 border-dashed border-[var(--vc-coral)] px-1 py-1 text-[var(--vc-text)] transition-colors hover:bg-[var(--vc-coral)] hover:text-[var(--vc-coral-ink)] active:scale-95"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="mt-0.5 text-[9.5px] font-extrabold leading-none">Input Cepat</span>
            </button>
          </aside>

          {/* KOLOM TENGAH: Header Konsol Rapi Tanpa Terpotong + Panggung Kerja */}
          <div className="flex min-w-0 flex-1 flex-col gap-3.5">
            <header className="vc-dock-surface rounded-[22px] p-2.5 sm:px-3.5 sm:py-3">
              {/* Baris Atas: Versi & Status Mesin di Kiri | Cara Pakai, Cari, Tema, Suara di Kanan */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <a
                    href={PAGE_PATH.home + hash}
                    onClick={linkClick(() => navigate('home'))}
                    aria-label="Beranda Animal Kaiser"
                    className="hidden size-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 sm:flex lg:hidden"
                  >
                    <Logo className="size-7 object-contain" />
                  </a>

                  <button
                    type="button"
                    aria-expanded={versionsBarOpen}
                    aria-controls="vc-version-picker-bar"
                    onClick={() => setVersionsBarOpen((o) => !o)}
                    title="Klik untuk membuka atau menyembunyikan daftar versi berurutan (Ver. 1 sampai Evo 8 DX)"
                    className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-card)] px-2.5 py-1.5 text-left transition-transform active:scale-[0.98] sm:px-3"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--vc-coral)] font-mono text-xs font-extrabold text-[var(--vc-coral-ink)]">
                      {currentVersion.badge}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold leading-tight text-[var(--vc-text)]">
                        <span className="sm:hidden">{currentVersion.shortLabel}</span>
                        <span className="hidden sm:inline">{currentVersion.label}</span>
                      </span>
                      <span className="hidden truncate text-[11px] font-semibold leading-tight text-[var(--vc-text-muted)] sm:block">
                        Ganti versi ({owned.size}/{catalog.length} koleksi)
                      </span>
                    </span>
                    <span
                      className={`ml-0.5 text-xs font-black text-[var(--vc-text-muted)] transition-transform ${versionsBarOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    >
                      ▾
                    </span>
                  </button>

                  <a
                    href={PAGE_PATH.deck + hash}
                    onClick={linkClick(() => navigate('deck'))}
                    title="Klik untuk membuka 2. Catat Mesin"
                    className={`hidden min-h-11 items-center gap-2 rounded-[12px] border px-3 py-1.5 text-xs font-extrabold transition-transform active:scale-[0.98] sm:flex ${statusPill.tone}`}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: statusPill.dot }} aria-hidden="true" />
                    <span className="truncate">{statusPill.label}</span>
                  </a>

                  {page === 'deck' && historyCount > 0 && onReset && (
                    <button
                      type="button"
                      onClick={onReset}
                      className="hidden min-h-11 rounded-[11px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95 sm:block"
                    >
                      Ulang ({historyCount})
                    </button>
                  )}
                </div>

                {/* Kanan: Tombol Panduan Tombol + Cari Kartu + Gelap/Terang + Suara (ikon saja di ponsel) */}
                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={guideOpen}
                    aria-label="Cara pakai dan arti tombol"
                    onClick={() => setGuideOpen(true)}
                    className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-[11px] border border-[var(--vc-gold)] bg-[var(--vc-cream)] px-2.5 text-xs font-extrabold text-[var(--vc-cream-ink)] shadow-xs transition-transform active:scale-95 sm:px-3"
                  >
                    <CircleHelp className="size-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Cara Pakai &amp; Tombol</span>
                  </button>

                  <div ref={searchBoxRef} className="sm:relative">
                    <button
                      type="button"
                      aria-expanded={searchOpen}
                      aria-label="Cari kartu berdasarkan kode atau nama"
                      onClick={() => setSearchOpen((o) => !o)}
                      className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-xs font-extrabold text-[var(--vc-text)] transition-colors hover:border-[var(--vc-gold)] sm:px-3"
                    >
                      <Search className="size-4 text-[var(--vc-text-muted)]" aria-hidden="true" />
                      <span className="hidden sm:inline">Cari</span>
                    </button>

                    {searchOpen && (
                      <div
                        role="dialog"
                        aria-label="Pencarian cepat kartu dan halaman"
                        className="vc-card-surface fixed inset-x-3 top-[4.5rem] z-40 max-h-[70dvh] overflow-y-auto rounded-[16px] p-3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.5rem)] sm:w-80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="vc-quick-jump-input" className="text-xs font-extrabold text-[var(--vc-text)]">
                            Cari Kartu di {currentVersion.shortLabel}
                          </label>
                          <button
                            type="button"
                            aria-label="Tutup pencarian cepat"
                            onClick={() => setSearchOpen(false)}
                            className="flex size-8 items-center justify-center rounded-[8px] text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]"
                          >
                            <X className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                        <input
                          id="vc-quick-jump-input"
                          type="search"
                          autoFocus
                          value={quickQuery}
                          onChange={(e) => setQuickQuery(e.target.value)}
                          placeholder="Kode atau nama (contoh: A061, Leo)"
                          autoComplete="off"
                          spellCheck={false}
                          className="mt-2 h-11 w-full rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-3 text-sm font-semibold text-[var(--vc-text)] placeholder:text-[var(--vc-text-muted)]/70"
                        />

                        {quickQuery.trim() ? (
                          <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                            {quickHits.length === 0 ? (
                              <li className="px-2 py-2 text-xs font-semibold text-[var(--vc-text-muted)]">
                                Tidak ada kartu "{quickQuery.trim()}" di {currentVersion.shortLabel}.
                              </li>
                            ) : (
                              quickHits.map((card) => (
                                <li key={card.code}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (hasSeq && onGoal && card.code in engine.CARDS) {
                                        onGoal({ kind: 'card', code: card.code })
                                        playSfx('coin-plus')
                                        navigate('home')
                                      } else {
                                        navigate('collection')
                                      }
                                      setQuickQuery('')
                                    }}
                                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-left text-xs font-bold text-[var(--vc-text)] hover:bg-[var(--vc-surface-soft)]"
                                  >
                                    <span className="min-w-0 truncate">
                                      <span className="mr-1.5 font-mono font-extrabold text-[var(--vc-gold)]">{card.code}</span>
                                      {card.name}
                                    </span>
                                    <span className="shrink-0 text-[10px] font-extrabold text-[var(--vc-text-muted)]">
                                      {owned.has(card.code) ? 'Sudah punya' : hasSeq && onGoal && card.code in engine.CARDS ? 'Incar' : 'Binder'}
                                    </span>
                                  </button>
                                </li>
                              ))
                            )}
                          </ul>
                        ) : (
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {NAV_ITEMS.map((item) => (
                              <a
                                key={item.id}
                                href={PAGE_PATH[item.id] + hash}
                                onClick={linkClick(() => navigate(item.id))}
                                className="flex min-h-11 items-center gap-1.5 rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-2.5 text-xs font-bold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
                              >
                                <item.Icon className="size-3.5 shrink-0 text-[var(--vc-gold)]" aria-hidden="true" />
                                <span className="truncate">{item.label}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                    title={theme === 'dark' ? 'Mode Gelap aktif (klik untuk Mode Terang)' : 'Mode Terang aktif (klik untuk Mode Gelap)'}
                    className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-xs font-extrabold text-[var(--vc-text)] transition-transform active:scale-95"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Moon className="size-4 text-[var(--vc-gold)]" aria-hidden="true" />
                        <span className="hidden sm:inline">Gelap</span>
                      </>
                    ) : (
                      <>
                        <Sun className="size-4 text-[var(--vc-gold)]" aria-hidden="true" />
                        <span className="hidden sm:inline">Terang</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-pressed={isFullscreen}
                    aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
                    title={isFullscreen ? 'Keluar layar penuh (Esc / F)' : 'Layar penuh (F)'}
                    onClick={toggleFullscreen}
                    className={`hidden min-h-11 items-center gap-1.5 rounded-[11px] border px-2.5 text-xs font-extrabold transition-transform active:scale-95 sm:flex ${
                      isFullscreen
                        ? 'border-[var(--vc-gold)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                    }`}
                  >
                    {isFullscreen ? <Shrink className="size-4" aria-hidden="true" /> : <Expand className="size-4 text-[var(--vc-gold)]" aria-hidden="true" />}
                    <span className="hidden xl:inline">{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={soundOn}
                    aria-label={soundOn ? 'Matikan efek suara' : 'Nyalakan efek suara'}
                    title={soundOn ? 'Suara efek aktif (klik untuk bisukan)' : 'Suara efek mati (klik untuk nyalakan)'}
                    onClick={() => {
                      const next = !soundOn
                      toggleSound()
                      if (next) playSfx('coin-plus')
                    }}
                    className={`flex size-10 items-center justify-center rounded-[11px] border transition-transform active:scale-95 sm:size-11 ${
                      soundOn
                        ? 'border-[var(--vc-border-strong)] bg-[var(--vc-card)] text-[var(--vc-text)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text-muted)]'
                    }`}
                  >
                    {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {/* Baris Menu Utama Berurutan (1 sampai 6) untuk layar Tablet/Menengah (< 1024px) */}
              <nav
                aria-label="Urutan halaman aplikasi"
                className="mt-2.5 hidden border-t border-[var(--vc-border)]/60 pt-2.5 sm:block lg:hidden"
              >
                <ul className="grid grid-cols-3 gap-1.5 md:grid-cols-6">
                  {NAV_ITEMS.map(({ id, label, purpose, Icon }) => {
                    const active = isNavActive(id)
                    return (
                      <li key={id}>
                        <a
                          href={PAGE_PATH[id] + hash}
                          aria-current={active ? 'page' : undefined}
                          title={purpose}
                          onClick={linkClick(() => navigate(id))}
                          className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[11px] border px-2 text-xs font-extrabold transition-colors ${
                            active
                              ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                              : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                          }`}
                        >
                          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{label}</span>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </nav>

              {/* Pemilih Era & 21 Versi Berurutan (V1 -> V2 -> V3 -> V4 -> V5 SG -> V6) */}
              <div
                id="vc-version-picker-bar"
                className={`mt-2.5 border-t border-[var(--vc-border)]/60 pt-2.5 ${versionsBarOpen ? 'block' : 'hidden'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1" role="tablist" aria-label="Pilih seri era Animal Kaiser">
                    {ERAS.map((era) => {
                      const active = selectedEra === era
                      return (
                        <button
                          key={era}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedEra(era)}
                          className={`min-h-11 rounded-[10px] px-3 text-xs font-extrabold transition-colors ${
                            active
                              ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                              : 'bg-[var(--vc-card)] text-[var(--vc-text-muted)] hover:text-[var(--vc-text)]'
                          }`}
                        >
                          {ERA_LABELS[era].short}
                        </button>
                      )
                    })}
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--vc-text-muted)]">
                    <strong>SEQ</strong> = Urutan 4x150 • <strong>SG / angka</strong> = Binder &amp; Log Lapangan
                  </span>
                </div>

                <ul
                  className="mt-2 flex flex-wrap gap-1.5"
                  aria-label={`Daftar versi berurutan ${ERA_LABELS[selectedEra].title}`}
                >
                  {versionsByEra(selectedEra).map((v) => {
                    const info: VersionInfo = v
                    const active = v.id === version
                    return (
                      <li key={v.id}>
                        <button
                          type="button"
                          aria-current={active ? 'true' : undefined}
                          onClick={() => pickVersion(v.id)}
                          className={`flex min-h-11 items-center gap-1.5 rounded-[11px] border px-3 text-xs font-extrabold transition-transform active:scale-95 ${
                            active
                              ? 'border-[var(--vc-gold)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)] shadow-sm'
                              : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                          }`}
                        >
                          <span>{info.shortLabel}</span>
                          {info.pip && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-black ${
                                active
                                  ? 'bg-[#230A0D] text-[#FFF3D1]'
                                  : info.pip === 'SEQ'
                                    ? 'bg-[#065F46] text-[#ECFDF5]'
                                    : 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                              }`}
                            >
                              {info.pip}
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </header>

            {/* Konten Halaman */}
            <div className="flex min-w-0 flex-1 flex-col">{children}</div>

            {footer}
          </div>

          {/* KOLOM KANAN (80px Desktop): Rel Kapsul Vertikal 21 Versi Berurutan (V1 -> V6, C1 -> C6, E1 -> E8 DX) */}
          <aside
            aria-label="Pemilih 21 versi Animal Kaiser berurutan"
            className="vc-dock-surface hidden rounded-[22px] p-1.5 lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:gap-2 lg:overflow-y-auto [scrollbar-width:thin]"
          >
            {ERAS.map((era) => {
              const list = versionsByEra(era)
              const open = expandedEras[era]
              const hasActive = currentVersion.era === era
              return (
                <div
                  key={era}
                  className={`flex flex-col items-center rounded-[16px] border p-1 ${
                    hasActive ? 'border-[var(--vc-border-strong)] bg-[var(--vc-card)]/60' : 'border-transparent bg-[var(--vc-surface-soft)]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`${ERA_LABELS[era].title} (${list.length} versi berurutan)`}
                    title={ERA_LABELS[era].title}
                    onClick={() => setExpandedEras((prev) => ({ ...prev, [era]: !prev[era] }))}
                    className="flex min-h-11 w-full flex-col items-center justify-center rounded-[11px] px-1 text-center transition-colors hover:bg-[var(--vc-surface-soft)]"
                  >
                    <span className="font-mono text-[10px] font-black tracking-tight text-[var(--vc-text)]">
                      {ERA_RAIL_TITLE[era]}
                    </span>
                    <span className="font-mono text-[9px] font-bold text-[var(--vc-text-muted)]">
                      {open ? `1-${list.length} ▾` : `1-${list.length} ▸`}
                    </span>
                  </button>

                  {open && (
                    <ul className="mt-1 flex w-full flex-col items-center gap-1.5 pb-1">
                      {list.map((v) => (
                        <li key={v.id} className="w-full">
                          <RailVersionCapsule
                            item={v}
                            active={v.id === version}
                            buttonRef={v.id === version ? activeBadgeRef : undefined}
                            onPick={() => pickVersion(v.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </aside>
        </div>
      </div>

      {/* DOK JEMPOL BAWAH TETAP (Ponsel < 640px, Bernomor 1 sampai 6) */}
      <nav
        aria-label="Navigasi jempol bawah berurutan"
        className="vc-dock-surface fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--vc-border-strong)] px-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 shadow-2xl sm:hidden"
      >
        <ul className="grid w-full grid-cols-6 gap-1">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = isNavActive(id)
            return (
              <li key={id}>
                <a
                  href={PAGE_PATH[id] + hash}
                  aria-current={active ? 'page' : undefined}
                  onClick={linkClick(() => navigate(id))}
                  className={`relative flex min-h-12 flex-col items-center justify-center rounded-[11px] px-0.5 py-1 text-center transition-colors ${
                    active
                      ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                      : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="mt-0.5 w-full truncate text-[9.5px] font-extrabold leading-tight">{shortLabel}</span>
                  {id === 'deck' && historyCount > 0 && (
                    <span
                      className="absolute right-0.5 top-0.5 rounded-full bg-[var(--vc-cream)] px-1 font-mono text-[9px] font-black text-[var(--vc-cream-ink)]"
                      aria-label={`${historyCount} kartu tercatat`}
                    >
                      {historyCount}
                    </span>
                  )}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* MODAL PANDUAN INTERAKTIF: CARA PAKAI APLIKASI & ARTI SETIAP TOMBOL */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vc-guide-dialog-title"
          onClick={() => setGuideOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="vc-card-surface max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-[26px] p-4 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--vc-border)] pb-3.5">
              <div>
                <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">
                  Panduan Cepat Aplikasi
                </span>
                <h2 id="vc-guide-dialog-title" className="vc-font-display mt-0.5 text-xl font-extrabold text-[var(--vc-text)] sm:text-2xl">
                  Cara Menggunakan Aplikasi &amp; Arti Setiap Tombol
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="min-h-11 shrink-0 rounded-[11px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3.5 text-xs font-extrabold text-[var(--vc-cream-ink)]"
              >
                Tutup
              </button>
            </div>

            {/* Bagian 1: Urutan Menu 1 sampai 6 */}
            <div className="mt-4">
              <h3 className="text-sm font-extrabold text-[var(--vc-text)]">
                A. Urutan Pemakaian Menu (1 sampai 6)
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[var(--vc-text-muted)]">
                Menu di kiri (desktop) dan di bawah (HP) disusun berurutan sesuai langkah bermainmu. Ketuk salah satu untuk langsung pindah:
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {NAV_ITEMS.map(({ id, label, purpose, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(id)}
                    className="vc-dock-surface flex min-h-14 items-start gap-3 rounded-[14px] p-3 text-left transition-colors hover:border-[var(--vc-gold)]"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-[var(--vc-text)]">{label}</span>
                      <span className="mt-0.5 block text-[11.5px] font-medium leading-snug text-[var(--vc-text-muted)]">
                        {purpose}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bagian 2: Kamus Visual Fungsi Tombol */}
            <div className="mt-5 border-t border-[var(--vc-border)]/60 pt-4">
              <h3 className="text-sm font-extrabold text-[var(--vc-text)]">
                B. Kamus Tombol &amp; Lencana (&quot;Tombol Ini Fungsinya Apa?&quot;)
              </h3>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {BUTTON_GUIDE_ITEMS.map((item) => (
                  <div key={item.title} className="vc-dock-surface rounded-[14px] p-3">
                    <span className={`inline-block rounded-[8px] px-2 py-0.5 font-mono text-[11px] font-extrabold ${item.badgeStyle}`}>
                      {item.badge}
                    </span>
                    <strong className="mt-1.5 block text-xs font-extrabold text-[var(--vc-text)]">{item.title}</strong>
                    <p className="mt-1 text-[11.5px] font-medium leading-relaxed text-[var(--vc-text-muted)]">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RailVersionCapsule({
  item,
  active,
  buttonRef,
  onPick,
}: {
  item: VersionInfo
  active: boolean
  buttonRef?: React.Ref<HTMLButtonElement>
  onPick: () => void
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-current={active ? 'true' : undefined}
      aria-label={`${item.label}${item.regionNote ? ` (${item.regionNote})` : ''}`}
      title={`${item.label}${item.regionNote ? ` • ${item.regionNote}` : ''}`}
      onClick={onPick}
      className={`relative flex min-h-11 w-full flex-col items-center justify-center rounded-[14px] border px-1 py-1 transition-all duration-150 active:scale-95 ${
        active
          ? 'border-[var(--vc-gold)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)] shadow-md ring-2 ring-[var(--vc-gold)]/55'
          : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
      }`}
    >
      <span className="font-mono text-xs font-black leading-none">{item.badge}</span>
      {item.pip && (
        <span
          className={`mt-0.5 rounded px-1 py-[1px] font-mono text-[8px] font-extrabold leading-none ${
            active
              ? 'bg-[#230A0D] text-[#FFF3D1]'
              : item.pip === 'SEQ'
                ? 'bg-[#065F46] text-[#ECFDF5]'
                : item.pip === 'SG' || item.pip === 'DX'
                  ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'bg-[var(--vc-shell-deep)] text-[var(--vc-text-muted)]'
          }`}
        >
          {item.pip}
        </span>
      )}
    </button>
  )
}

export { VERSIONS }
