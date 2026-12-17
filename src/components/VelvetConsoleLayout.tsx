import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BookMarked,
  CircleHelp,
  Home,
  Moon,
  Plus,
  ScanLine,
  Search,
  Sun,
  Swords,
  TableProperties,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { catalogFor, useOwnedCards } from '@/lib/collection'
import { useEngine } from '@/lib/engine'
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

const NAV_ITEMS: readonly {
  id: Page
  label: string
  shortLabel: string
  Icon: typeof Home
}[] = [
  { id: 'home', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
  { id: 'deck', label: 'Catat Mesin', shortLabel: 'Catat', Icon: ScanLine },
  { id: 'decks', label: 'Deck Juara', shortLabel: 'Deck', Icon: Swords },
  { id: 'collection', label: 'Koleksi', shortLabel: 'Koleksi', Icon: BookMarked },
  { id: 'sequence', label: 'Tabel 150', shortLabel: 'Urutan', Icon: TableProperties },
  { id: 'faq', label: 'Panduan', shortLabel: 'Panduan', Icon: CircleHelp },
]

const ERAS: readonly VersionEra[] = ['plus', 'classic', 'evo']

const ERA_RAIL_TITLE: Record<VersionEra, string> = {
  plus: 'AK+',
  classic: 'KLASIK',
  evo: 'EVO',
}

function getHashSuffix(): string {
  return typeof window !== 'undefined' ? window.location.hash : ''
}

/**
 * Cangkang utama Velvet Crimson Colosseum Console (3 kolom desktop + dok jempol bawah ponsel).
 * Membingkai seluruh aplikasi dalam permukaan konsol mengambang 32px di atas --vc-backdrop.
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
  const currentVersion: VersionInfo = versionById(version)
  const hasSeq = hasSequenceData(version)
  const { owned } = useOwnedCards(version)
  const catalog = useMemo(() => catalogFor(version), [version])
  const engine = useEngine()

  const [mobileEra, setMobileEra] = useState<VersionEra>(currentVersion.era)
  const [mobileVersionsOpen, setMobileVersionsOpen] = useState(false)
  const [expandedEras, setExpandedEras] = useState<Record<VersionEra, boolean>>({
    plus: true,
    classic: true,
    evo: true,
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')

  const activeBadgeRef = useRef<HTMLButtonElement>(null)
  const searchBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMobileEra(currentVersion.era)
    setExpandedEras((prev) => ({ ...prev, [currentVersion.era]: true }))
  }, [currentVersion.era])

  useEffect(() => {
    activeBadgeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [version])

  useEffect(() => {
    if (!searchOpen && !mobileVersionsOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setMobileVersionsOpen(false)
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
  }, [searchOpen, mobileVersionsOpen])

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
    setMobileVersionsOpen(false)
  }

  const navigate = (target: Page) => {
    emitFx({ type: 'page' })
    onPage(target)
    setSearchOpen(false)
  }

  const isNavActive = (itemId: Page) => {
    if (itemId === 'faq') return page === 'faq' || page === 'about'
    return page === itemId
  }

  const historyCount = history.length
  const statusPill = useMemo(() => {
    if (!hasSeq) {
      return {
        label: fieldLogCount > 0 ? `Log Lapangan (${fieldLogCount})` : 'Binder & Log Lapangan',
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
      label: '4x150 Sequence Siap',
      tone: 'bg-[var(--vc-surface-soft)] border-[var(--vc-border)] text-[var(--vc-text)]',
      dot: '#34D399',
    }
  }, [hasSeq, state, fieldLogCount])

  const hash = getHashSuffix()

  return (
    <div className="min-h-dvh bg-[var(--vc-backdrop)] px-2 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-2 sm:px-3.5 sm:pt-3.5 lg:p-5">
      <div className="vc-console-shell mx-auto flex w-full max-w-[1440px] flex-col rounded-[28px] p-2.5 sm:p-3.5 lg:min-h-[calc(100dvh-2.5rem)] lg:rounded-[34px] lg:p-4">
        <div className="flex flex-1 flex-col gap-3.5 lg:grid lg:grid-cols-[64px_minmax(0,1fr)_76px] lg:gap-4">
          {/* KOLOM KIRI (64px Desktop): Dok Ikon Ramping */}
          <aside
            aria-label="Navigasi konsol utama"
            className="vc-dock-surface hidden rounded-[22px] px-1.5 py-3 lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-4.5rem)] lg:flex-col lg:items-center lg:justify-between"
          >
            <a
              href={PAGE_PATH.home + hash}
              onClick={linkClick(() => navigate('home'))}
              aria-label="Animal Kaiser Plus+ Beranda"
              title="Beranda Velvet Crimson Console"
              className="flex size-11 items-center justify-center rounded-[14px] border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 transition-transform hover:scale-105 active:scale-95"
            >
              <Logo className="size-7 object-contain" />
            </a>

            <nav aria-label="Menu halaman utama" className="my-3 flex flex-col items-center gap-2">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = isNavActive(id)
                return (
                  <a
                    key={id}
                    href={PAGE_PATH[id] + hash}
                    aria-current={active ? 'page' : undefined}
                    aria-label={label}
                    title={label}
                    onClick={linkClick(() => navigate(id))}
                    className={`relative flex size-11 items-center justify-center rounded-[12px] transition-all duration-150 active:scale-95 ${
                      active
                        ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-md ring-1 ring-[var(--vc-gold)]/50'
                        : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {id === 'deck' && historyCount > 0 && (
                      <span
                        className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-[var(--vc-cream)] px-1 font-mono text-[10px] font-extrabold text-[var(--vc-cream-ink)] ring-1 ring-[var(--vc-border-strong)]"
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
              aria-label="Catat kartu keluar sekarang"
              title="Catat Kartu Mesin (+)"
              className="flex size-11 items-center justify-center rounded-[14px] border-2 border-dashed border-[var(--vc-coral)] text-[var(--vc-text)] transition-colors hover:bg-[var(--vc-coral)] hover:text-[var(--vc-coral-ink)] active:scale-95"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </aside>

          {/* KOLOM TENGAH: Top Console Bar + Panggung Kerja */}
          <div className="flex min-w-0 flex-1 flex-col gap-3.5">
            <header className="vc-dock-surface rounded-[22px] p-2.5 sm:px-3.5 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Kiri: Logo mobile + Pil Versi Aktif + Status Mesin */}
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <a
                    href={PAGE_PATH.home + hash}
                    onClick={linkClick(() => navigate('home'))}
                    aria-label="Beranda Animal Kaiser"
                    className="flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 lg:hidden"
                  >
                    <Logo className="size-7 object-contain" />
                  </a>

                  <button
                    type="button"
                    aria-expanded={mobileVersionsOpen}
                    aria-controls="vc-mobile-version-drawer"
                    onClick={() => setMobileVersionsOpen((o) => !o)}
                    className="flex min-h-11 items-center gap-2 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-card)] px-3 py-1.5 text-left transition-transform active:scale-[0.98]"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--vc-coral)] font-mono text-xs font-extrabold text-[var(--vc-coral-ink)]">
                      {currentVersion.badge}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-extrabold leading-tight text-[var(--vc-text)] sm:text-sm">
                        {currentVersion.label}
                      </span>
                      <span className="block truncate text-[11px] font-semibold leading-tight text-[var(--vc-text-muted)]">
                        {currentVersion.regionNote ?? ERA_LABELS[currentVersion.era].short}
                      </span>
                    </span>
                    <span
                      className={`ml-0.5 text-xs font-black text-[var(--vc-text-muted)] transition-transform lg:hidden ${mobileVersionsOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    >
                      ▾
                    </span>
                  </button>

                  <a
                    href={PAGE_PATH.deck + hash}
                    onClick={linkClick(() => navigate('deck'))}
                    className={`flex min-h-11 items-center gap-2 rounded-[12px] border px-3 py-1.5 text-xs font-extrabold transition-transform active:scale-[0.98] ${statusPill.tone}`}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: statusPill.dot }} aria-hidden="true" />
                    <span className="truncate">{statusPill.label}</span>
                  </a>

                  {page === 'deck' && historyCount > 0 && onReset && (
                    <button
                      type="button"
                      onClick={onReset}
                      className="min-h-11 rounded-[11px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
                    >
                      Ulang ({historyCount})
                    </button>
                  )}
                </div>

                {/* Kanan: Pencarian Cepat + Deck Juara + Tema + Suara + Profil Lokal */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {/* Pencari Kartu & Loncat Cepat */}
                  <div ref={searchBoxRef} className="relative">
                    <button
                      type="button"
                      aria-expanded={searchOpen}
                      aria-label="Cari kartu atau pindah cepat"
                      onClick={() => setSearchOpen((o) => !o)}
                      className="flex min-h-11 items-center gap-1.5 rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-bold text-[var(--vc-text)] transition-colors hover:border-[var(--vc-gold)]"
                    >
                      <Search className="size-4 text-[var(--vc-text-muted)]" aria-hidden="true" />
                      <span className="hidden xl:inline">Cari kartu...</span>
                    </button>

                    {searchOpen && (
                      <div
                        role="dialog"
                        aria-label="Pencarian cepat kartu dan halaman"
                        className="vc-card-surface absolute right-0 top-[calc(100%+0.5rem)] z-40 w-72 rounded-[16px] p-3 sm:w-80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="vc-quick-jump-input" className="text-xs font-extrabold text-[var(--vc-text)]">
                            Cari Kartu ({currentVersion.shortLabel})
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

                  {/* Loncat Cepat ke Rekomendasi Deck */}
                  <a
                    href={PAGE_PATH.decks + hash}
                    onClick={linkClick(() => navigate('decks'))}
                    className={`hidden min-h-11 items-center gap-1.5 rounded-[11px] border px-3 text-xs font-extrabold transition-transform active:scale-95 sm:flex ${
                      page === 'decks'
                        ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                    }`}
                  >
                    <Swords className="size-4" aria-hidden="true" />
                    <span>Rekomendasi Deck</span>
                  </a>

                  {/* Sakelar Mode Gelap / Mode Terang */}
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                    title={theme === 'dark' ? 'Mode Gelap aktif (klik untuk Mode Terang)' : 'Mode Terang aktif (klik untuk Mode Gelap)'}
                    className="flex min-h-11 items-center gap-1.5 rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-xs font-extrabold text-[var(--vc-text)] transition-transform active:scale-95"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Moon className="size-4 text-[var(--vc-gold)]" aria-hidden="true" />
                        <span className="hidden md:inline">Mode Gelap</span>
                      </>
                    ) : (
                      <>
                        <Sun className="size-4 text-[var(--vc-gold)]" aria-hidden="true" />
                        <span className="hidden md:inline">Mode Terang</span>
                      </>
                    )}
                  </button>

                  {/* Sakelar Suara */}
                  <button
                    type="button"
                    aria-pressed={soundOn}
                    aria-label={soundOn ? 'Matikan efek suara' : 'Nyalakan efek suara'}
                    title={soundOn ? 'Efek suara aktif' : 'Mode senyap'}
                    onClick={() => {
                      const next = !soundOn
                      toggleSound()
                      if (next) playSfx('coin-plus')
                    }}
                    className={`flex size-11 items-center justify-center rounded-[11px] border transition-transform active:scale-95 ${
                      soundOn
                        ? 'border-[var(--vc-border-strong)] bg-[var(--vc-card)] text-[var(--vc-text)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text-muted)]'
                    }`}
                  >
                    {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
                  </button>

                  {/* Indikator Jujur Profil Lokal */}
                  <a
                    href={PAGE_PATH.collection + hash}
                    onClick={linkClick(() => navigate('collection'))}
                    title="Profil Lokal: koleksi dan catatan disimpan langsung di browser perangkat ini tanpa akun"
                    className="hidden min-h-11 items-center gap-2 rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-bold text-[var(--vc-text)] hover:border-[var(--vc-gold)] md:flex"
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-[var(--vc-coral)] font-mono text-[10px] font-extrabold text-[var(--vc-coral-ink)]">
                      AK
                    </span>
                    <span className="leading-tight">
                      <span className="block text-[11px] font-extrabold">Profil Lokal</span>
                      <span className="block font-mono text-[10px] text-[var(--vc-text-muted)]">
                        {owned.size}/{catalog.length} kartu
                      </span>
                    </span>
                  </a>
                </div>
              </div>

              {/* Pemilih Era & 20 Versi Ringkas untuk Mobile/Tablet (< 1024px) atau saat tombol versi dibuka */}
              <div
                id="vc-mobile-version-drawer"
                className={`mt-2.5 border-t border-[var(--vc-border)]/60 pt-2.5 ${mobileVersionsOpen ? 'block' : 'block lg:hidden'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1" role="tablist" aria-label="Pilih era Animal Kaiser">
                    {ERAS.map((era) => {
                      const active = mobileEra === era
                      return (
                        <button
                          key={era}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setMobileEra(era)}
                          className={`min-h-11 rounded-[10px] px-2.5 text-xs font-extrabold transition-colors ${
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
                  <span className="hidden text-[11px] font-semibold text-[var(--vc-text-muted)] sm:inline">
                    {ERA_LABELS[mobileEra].subtitle}
                  </span>
                </div>

                <ul className="mt-2 flex gap-1.5 overflow-x-auto pb-1" aria-label={`Daftar versi ${ERA_LABELS[mobileEra].title}`}>
                  {versionsByEra(mobileEra).map((v) => {
                    const info: VersionInfo = v
                    const active = v.id === version
                    return (
                      <li key={v.id} className="shrink-0">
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
                          <span className="font-mono">{info.badge}</span>
                          <span>{info.shortLabel}</span>
                          {info.pip && (
                            <span
                              className={`rounded px-1 py-0.5 font-mono text-[9px] font-black ${
                                active ? 'bg-[#230A0D] text-[#FFF3D1]' : 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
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

          {/* KOLOM KANAN (76px Desktop): Rel Kapsul Vertikal 20 Versi Lintas 3 Era */}
          <aside
            aria-label="Pemilih 20 versi Animal Kaiser"
            className="vc-dock-surface hidden rounded-[22px] p-1.5 lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-4.5rem)] lg:flex-col lg:gap-2 lg:overflow-y-auto [scrollbar-width:thin]"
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
                    aria-label={`${ERA_LABELS[era].title} (${list.length} versi)`}
                    title={ERA_LABELS[era].title}
                    onClick={() => setExpandedEras((prev) => ({ ...prev, [era]: !prev[era] }))}
                    className="flex min-h-11 w-full flex-col items-center justify-center rounded-[11px] px-1 text-center transition-colors hover:bg-[var(--vc-surface-soft)]"
                  >
                    <span className="font-mono text-[10px] font-black tracking-tight text-[var(--vc-text)]">
                      {ERA_RAIL_TITLE[era]}
                    </span>
                    <span className="font-mono text-[9px] font-bold text-[var(--vc-text-muted)]">
                      {open ? `${list.length}v ▾` : `${list.length}v ▸`}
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

      {/* DOK JEMPOL BAWAH TETAP (Ponsel & Tablet < 1024px) */}
      <nav
        aria-label="Navigasi jempol bawah"
        className="vc-dock-surface fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--vc-border-strong)] px-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 shadow-2xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-6 gap-1">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = isNavActive(id)
            return (
              <li key={id}>
                <a
                  href={PAGE_PATH[id] + hash}
                  aria-current={active ? 'page' : undefined}
                  onClick={linkClick(() => navigate(id))}
                  className={`relative flex min-h-12 flex-col items-center justify-center rounded-[11px] px-1 py-1 text-center transition-colors ${
                    active
                      ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                      : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="mt-0.5 w-full truncate text-[10px] font-extrabold leading-tight">{shortLabel}</span>
                  {id === 'deck' && historyCount > 0 && (
                    <span
                      className="absolute right-1 top-0.5 rounded-full bg-[var(--vc-cream)] px-1 font-mono text-[9px] font-black text-[var(--vc-cream-ink)]"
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
