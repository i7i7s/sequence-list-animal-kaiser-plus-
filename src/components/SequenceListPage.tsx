import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useEngine, useVersionId } from '@/lib/engine'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import type { TrackerState } from '@/lib/predictor'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { hasSequenceData, versionById, type VersionId } from '@/lib/version'
import type { CardRarity, DeckId, SequenceSlot } from '@/types/sequence'
import { CardArt, RarityTag } from './CardButton'

const LazyCardReveal3D = lazy(() =>
  import('./three/CardReveal3D').then((m) => ({ default: m.CardReveal3D })),
)

type RarityFilter = 'ALL' | 'RARE' | CardRarity

interface Props {
  versionLabel: string
  state: TrackerState
  goal: Goal
  onGoal: (g: Goal) => void
  onVersion?: (v: VersionId) => void
  onPage?: (p: Page) => void
}

const pad3 = (n: number) => String(n).padStart(3, '0')

/**
 * Halaman Daftar Urutan Lengkap 4 x 150 kartu (Deck A sampai D) dengan pratinjau 3D kartu langka.
 * Untuk versi yang memakai Mode Catat Tanpa Sequence, menampilkan jembatan langsung ke Log Lapangan & Binder Koleksi.
 */
export function SequenceListPage({ versionLabel, state, goal, onGoal, onVersion, onPage }: Props) {
  const version = useVersionId()
  const hasSeq = hasSequenceData(version)
  const versionInfo = versionById(version)
  const { DECK_IDS, DECK_SEQUENCES, SEQUENCE_LENGTH, AVAILABLE_RARITIES, searchCards } = useEngine()
  const [query, setQuery] = useState('')
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('ALL')
  const [mobileDeck, setMobileDeck] = useState<DeckId | 'ALL'>('A')
  const [previewSlot, setPreviewSlot] = useState<SequenceSlot | null>(null)

  const totalSlots = DECK_IDS.length * SEQUENCE_LENGTH

  useEffect(() => {
    if (!previewSlot) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewSlot(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previewSlot])

  const rarityCounts = useMemo(() => {
    const counts: Record<CardRarity, number> = { ULTRA: 0, GOLD: 0, ILLUSTRATION: 0, SILVER: 0, BRONZE: 0, NORMAL: 0 }
    for (const d of DECK_IDS) {
      for (const s of DECK_SEQUENCES[d]) counts[s.rarity] += 1
    }
    return counts
  }, [DECK_IDS, DECK_SEQUENCES])

  const matchedCodes = useMemo(() => {
    const trimmed = query.trim()
    if (!trimmed) return null
    return new Set(searchCards(trimmed, new Set(), 100).map((c) => c.code))
  }, [query, searchCards])

  const numQuery = useMemo(() => {
    const m = /^#?(\d{1,3})$/.exec(query.trim())
    return m ? Number(m[1]) : null
  }, [query])

  const slotMatchesFilter = (slot: SequenceSlot) => {
    if (rarityFilter === 'RARE' && slot.rarity === 'NORMAL') return false
    if (rarityFilter !== 'ALL' && rarityFilter !== 'RARE' && slot.rarity !== rarityFilter) return false
    if (query.trim()) {
      const byPos = numQuery !== null && slot.position === numQuery
      const byCard = matchedCodes?.has(slot.code) ?? false
      if (!byPos && !byCard) return false
    }
    return true
  }

  const rows = useMemo(() => {
    const out: { position: number; slots: Record<DeckId, SequenceSlot>; hits: Record<DeckId, boolean> }[] = []
    for (let i = 0; i < SEQUENCE_LENGTH; i++) {
      const position = i + 1
      const slots = {} as Record<DeckId, SequenceSlot>
      const hits = {} as Record<DeckId, boolean>
      let anyHit = false
      for (const d of DECK_IDS) {
        const s = DECK_SEQUENCES[d][i]
        slots[d] = s
        const h = slotMatchesFilter(s)
        hits[d] = h
        if (h) anyHit = true
      }
      if (anyHit) out.push({ position, slots, hits })
    }
    return out
  }, [DECK_IDS, DECK_SEQUENCES, SEQUENCE_LENGTH, rarityFilter, matchedCodes, numQuery, query])

  const mobileRows = useMemo(() => {
    if (mobileDeck === 'ALL') return rows
    return rows.filter((r) => r.hits[mobileDeck])
  }, [rows, mobileDeck])

  // Jembatan informatif bila versi yang dipilih adalah versi Log Lapangan (non-sequence)
  if (!hasSeq) {
    const hash = typeof window !== 'undefined' ? window.location.hash : ''
    return (
      <main className="vc-card-surface flex flex-1 flex-col rounded-[24px] p-5 sm:p-7">
        <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">
          Mode Pemetaan Lapangan • {versionInfo.badge}
        </span>
        <h1 className="vc-font-display mt-1 text-2xl font-extrabold text-[var(--vc-text)] sm:text-3xl">
          Urutan Kartu {versionLabel}
        </h1>
        <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-[var(--vc-text-muted)]">
          Tabel urutan pabrik 4 x 150 slot saat ini terverifikasi penuh untuk <strong>AK+ Ver. 4</strong> dan <strong>AK+ Ver. 3</strong>. Untuk{' '}
          <strong>{versionLabel}</strong>, gunakan <strong>Mode Catat Tanpa Sequence (Log Lapangan)</strong> untuk merekam urutan kartu keluar di Mesin A sampai D,
          menghitung jarak koin sejak Gold/Ultra terakhir, dan menyalin rantai urutan lapangan.
        </p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {onPage && (
            <>
              <a
                href={PAGE_PATH.deck + hash}
                onClick={linkClick(() => onPage('deck'))}
                className="flex min-h-12 items-center justify-center rounded-[12px] bg-[var(--vc-cream)] px-5 text-sm font-extrabold text-[var(--vc-cream-ink)] shadow-sm"
              >
                Buka Log Lapangan {versionInfo.shortLabel}
              </a>
              <a
                href={PAGE_PATH.collection + hash}
                onClick={linkClick(() => onPage('collection'))}
                className="flex min-h-12 items-center justify-center rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-5 text-sm font-extrabold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
              >
                Buka Binder Koleksi {versionInfo.shortLabel}
              </a>
            </>
          )}
          {onVersion && (
            <>
              <button
                type="button"
                onClick={() => onVersion('v4')}
                className="min-h-12 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-coral)] px-4 text-sm font-extrabold text-[var(--vc-coral-ink)]"
              >
                Lihat Tabel 150 AK+ Ver. 4
              </button>
              <button
                type="button"
                onClick={() => onVersion('v3')}
                className="min-h-12 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-4 text-sm font-extrabold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
              >
                Lihat Tabel 150 AK+ Ver. 3
              </button>
            </>
          )}
        </div>
      </main>
    )
  }

  const locked = state.kind === 'locked' ? state.match : null
  const isFiltering = rarityFilter !== 'ALL' || query.trim() !== ''
  const toggleCardGoal = (code: string, rarity: CardRarity) => {
    onGoal(goal.kind === 'card' && goal.code === code ? DEFAULT_GOAL : { kind: 'card', code })
    playSfx('coin-plus')
    emitFx({ type: 'coin', color: RARITY[rarity].solid })
  }

  const onSlotTap = (slot: SequenceSlot) => {
    playSfx('card-flip')
    setPreviewSlot(slot)
  }

  return (
    <>
      <main className="vc-card-surface flex min-w-0 flex-1 flex-col rounded-[24px]">
        {/* Kepala dan ringkasan kelangkaan */}
        <div className="border-b border-[var(--vc-border)]/60 p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">
                Tabel Urutan Resmi 4 x {SEQUENCE_LENGTH}
              </span>
              <h1 className="vc-font-display mt-0.5 text-2xl font-extrabold leading-tight text-[var(--vc-text)] md:text-3xl">
                Daftar Urutan Lengkap {versionLabel}
              </h1>
              <p className="mt-1 text-sm font-medium text-[var(--vc-text-muted)]">
                Total {totalSlots} kartu ({DECK_IDS.length} deck, {SEQUENCE_LENGTH} kartu per deck, siklus isi ulang A -&gt; B -&gt; C -&gt; D -&gt; A). Ketuk kartu langka untuk pratinjau 3D atau menjadikannya incaran.
              </p>
            </div>
            {locked && (
              <span className="rounded-[10px] border border-[#34D399] bg-[#065F46] px-3 py-1.5 font-mono text-xs font-extrabold text-[#ECFDF5]">
                Mesin sekarang: Deck {locked.deck} #{pad3(locked.currentPosition)}
              </span>
            )}
          </div>

          {/* Ringkasan jumlah per kelangkaan */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" role="group" aria-label="Ringkasan dan saring kelangkaan">
            <button
              type="button"
              aria-pressed={rarityFilter === 'ALL'}
              onClick={() => setRarityFilter('ALL')}
              className={`flex min-h-14 flex-col justify-center rounded-[14px] border px-3 py-2 text-left transition-transform active:scale-95 ${
                rarityFilter === 'ALL'
                  ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
              }`}
            >
              <span className="text-[11px] font-extrabold">SEMUA KARTU</span>
              <span className="font-mono text-xl font-black leading-tight">{totalSlots}</span>
            </button>

            {AVAILABLE_RARITIES.map((r) => {
              const on = rarityFilter === r
              const info = RARITY[r]
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setRarityFilter(on ? 'ALL' : r)}
                  className="flex min-h-14 flex-col justify-center rounded-[14px] border px-3 py-2 text-left transition-transform active:scale-95"
                  style={
                    on
                      ? { background: info.solid, color: '#ffffff', borderColor: '#f59e0b' }
                      : { background: info.soft, color: '#230a0d', borderColor: info.solid }
                  }
                >
                  <span className="text-[11px] font-black">{info.label.toUpperCase()}</span>
                  <span className="font-mono text-xl font-black leading-tight">{rarityCounts[r]}</span>
                </button>
              )
            })}

            <button
              type="button"
              aria-pressed={rarityFilter === 'NORMAL'}
              onClick={() => setRarityFilter(rarityFilter === 'NORMAL' ? 'ALL' : 'NORMAL')}
              className={`flex min-h-14 flex-col justify-center rounded-[14px] border px-3 py-2 text-left transition-transform active:scale-95 ${
                rarityFilter === 'NORMAL'
                  ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
              }`}
            >
              <span className="text-[11px] font-extrabold">BIASA</span>
              <span className="font-mono text-xl font-black leading-tight">{rarityCounts.NORMAL}</span>
            </button>
          </div>

          {/* Pencarian dan tombol kartu langka */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <label htmlFor="vc-seq-search" className="sr-only">
                Cari di daftar urutan lengkap
              </label>
              <input
                id="vc-seq-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama kartu, kode (misalnya A007E), atau nomor urut (57)"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className="h-12 w-full rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-4 text-sm font-bold text-[var(--vc-text)] placeholder:font-medium placeholder:text-[var(--vc-text-muted)]/70"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={rarityFilter === 'RARE'}
                onClick={() => setRarityFilter(rarityFilter === 'RARE' ? 'ALL' : 'RARE')}
                className={`min-h-12 rounded-[12px] border px-4 text-sm font-extrabold transition-transform active:scale-95 ${
                  rarityFilter === 'RARE'
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                    : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                }`}
              >
                Langka saja
              </button>
              {isFiltering && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setRarityFilter('ALL')
                  }}
                  className="min-h-12 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 text-sm font-extrabold text-[var(--vc-text)] transition-transform active:scale-95"
                >
                  Hapus saring
                </button>
              )}
            </div>
          </div>

          {/* Pilihan deck di layar HP */}
          <div className="mt-3 grid grid-cols-5 gap-1.5 md:hidden" role="group" aria-label="Pilih tampilan deck">
            {DECK_IDS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={mobileDeck === d}
                onClick={() => setMobileDeck(d)}
                className={`min-h-11 rounded-[10px] border text-xs font-extrabold ${
                  mobileDeck === d
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                    : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)]'
                }`}
              >
                Deck {d}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={mobileDeck === 'ALL'}
              onClick={() => setMobileDeck('ALL')}
              className={`min-h-11 rounded-[10px] border text-xs font-extrabold ${
                mobileDeck === 'ALL'
                  ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)]'
              }`}
            >
              4 Deck
            </button>
          </div>
        </div>

        {/* Tampilan daftar per deck untuk HP */}
        {mobileDeck !== 'ALL' && (
          <div className="p-3 md:hidden">
            {mobileRows.length === 0 ? (
              <p className="vc-dock-surface rounded-[16px] border-dashed p-6 text-center text-sm font-bold text-[var(--vc-text-muted)]">
                Tidak ada kartu yang cocok di Deck {mobileDeck}. Coba deck lain atau hapus saringan.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {mobileRows.map(({ position, slots }) => {
                  const slot = slots[mobileDeck]
                  const info = RARITY[slot.rarity]
                  const isCurrent = locked?.deck === mobileDeck && locked.currentPosition === position
                  const isGoal = goal.kind === 'card' && goal.code === slot.code
                  const isRare = slot.rarity !== 'NORMAL'
                  return (
                    <li key={position}>
                      <button
                        type="button"
                        onClick={() => onSlotTap(slot)}
                        className={`flex min-h-12 w-full items-center gap-2.5 rounded-[14px] border px-3 py-2 text-left transition-transform active:scale-[0.99] ${
                          isCurrent
                            ? 'border-[var(--vc-gold)] ring-2 ring-[var(--vc-gold)]'
                            : isRare
                              ? 'border-black/15'
                              : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)]'
                        }`}
                        style={isRare ? { background: info.soft, color: '#230a0d' } : undefined}
                      >
                        <span
                          className={`w-9 shrink-0 font-mono text-xs font-black ${
                            isRare ? 'text-[#5E3438]' : 'text-[var(--vc-text-muted)]'
                          }`}
                        >
                          #{pad3(position)}
                        </span>
                        <CardArt card={slot} className="h-10 w-7 rounded-[4px] border border-black/20 object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm ${isRare ? 'font-black text-[#230a0d]' : 'font-bold text-[var(--vc-text)]'}`}>
                            {slot.name}
                          </span>
                          <span className={`block font-mono text-[11px] font-bold ${isRare ? 'text-[#5E3438]' : 'text-[var(--vc-text-muted)]'}`}>
                            {slot.code}
                            {isCurrent && ' • Posisi mesin'}
                            {isGoal && ' • Diincar'}
                          </span>
                        </span>
                        <RarityTag rarity={slot.rarity} />
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        )}

        {/* Tabel lengkap 4 deck (NO | DECK A | DECK B | DECK C | DECK D) */}
        <div className={`${mobileDeck === 'ALL' ? 'block' : 'hidden md:block'} min-w-0 p-3 sm:p-6`}>
          {rows.length === 0 ? (
            <p className="vc-dock-surface rounded-[16px] border-dashed p-8 text-center text-sm font-bold text-[var(--vc-text-muted)]">
              Tidak ada kartu yang cocok dengan pencarian atau saringanmu.
            </p>
          ) : (
            <>
              <p className="mb-2 text-xs font-bold text-[var(--vc-text-muted)] md:hidden">
                Geser tabel ke samping untuk melihat Deck A sampai D.
              </p>
              <div className="w-full overflow-x-auto rounded-[16px] border border-[var(--vc-border-strong)] [touch-action:pan-x_pan-y]">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--vc-elevated)] text-[#FFF3D1]">
                      <th
                        scope="col"
                        className="sticky left-0 z-10 w-12 border-b border-r border-[#843e46] bg-[var(--vc-elevated)] px-2 py-3 text-center font-mono text-xs font-black"
                      >
                        NO
                      </th>
                      {DECK_IDS.map((d) => (
                        <th
                          key={d}
                          scope="col"
                          className="w-[23.5%] border-b border-r border-[#843e46] px-3 py-3 text-xs font-black tracking-wide last:border-r-0"
                        >
                          DECK {d}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ position, slots, hits }) => (
                      <tr key={position} className="border-b border-[var(--vc-border)]/45 last:border-b-0">
                        <th
                          scope="row"
                          className="sticky left-0 z-10 border-r border-[var(--vc-border)]/60 bg-[var(--vc-shell-deep)] px-2 py-2 text-center font-mono text-xs font-black text-[var(--vc-text-muted)]"
                        >
                          {position}
                        </th>
                        {DECK_IDS.map((d) => {
                          const slot = slots[d]
                          const hit = hits[d]
                          const info = RARITY[slot.rarity]
                          const isCurrent = locked?.deck === d && locked.currentPosition === position
                          const isGoal = goal.kind === 'card' && goal.code === slot.code
                          const dimmed = isFiltering && !hit
                          const isRare = slot.rarity !== 'NORMAL'

                          return (
                            <td
                              key={d}
                              className={`border-r border-[var(--vc-border)]/45 p-0 align-middle last:border-r-0 ${
                                !isRare ? 'bg-[var(--vc-card)] text-[var(--vc-text)]' : ''
                              }`}
                              style={{
                                ...(isRare ? { background: info.soft, color: '#230a0d' } : {}),
                                opacity: dimmed ? 0.32 : 1,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onSlotTap(slot)}
                                title={
                                  isRare
                                    ? `Ketuk untuk lihat kartu 3D ${slot.name} (${slot.code})`
                                    : `Ketuk untuk mengincar ${slot.name} (${slot.code})`
                                }
                                className={`flex min-h-11 w-full items-center justify-between gap-1.5 px-2.5 py-1.5 text-left transition-colors hover:brightness-95 ${
                                  isCurrent ? 'ring-2 ring-inset ring-[var(--vc-gold)]' : ''
                                }`}
                              >
                                <CardArt card={slot} className="h-8 w-5.5 rounded-[4px] border border-black/20 object-cover" />
                                <span className="min-w-0 flex-1">
                                  <span
                                    className={`block truncate text-xs leading-snug lg:text-[13px] ${
                                      isRare ? 'font-black text-[#230a0d]' : 'font-semibold text-[var(--vc-text)]'
                                    }`}
                                  >
                                    {slot.name}
                                  </span>
                                  <span
                                    className={`block font-mono text-[10px] font-bold ${
                                      isRare ? 'text-[#5E3438]' : 'text-[var(--vc-text-muted)]'
                                    }`}
                                  >
                                    {slot.code}
                                    {isCurrent && ' • MESIN'}
                                    {isGoal && ' • ★ DIINCAR'}
                                  </span>
                                </span>
                                <RarityTag rarity={slot.rarity} />
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Modal Pratinjau 3D untuk kartu langka */}
      {previewSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau 3D ${previewSlot.name}`}
          onClick={() => setPreviewSlot(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="vc-card-surface w-full max-w-sm overflow-hidden rounded-[24px] shadow-2xl"
          >
            <div className="vc-stat-surface flex items-center justify-between gap-2 border-b border-[var(--vc-border-strong)] px-4 py-2.5 text-xs font-extrabold">
              <span className="text-[#FFF3D1]">DECK {previewSlot.deck} • NOMOR #{pad3(previewSlot.position)}</span>
              <button
                type="button"
                onClick={() => setPreviewSlot(null)}
                className="flex min-h-11 items-center rounded-[10px] border border-[#b8626b] bg-[#230a0d] px-3 text-xs font-extrabold text-[#fff3d1] hover:bg-[#dc4c4c] hover:text-white"
              >
                Tutup
              </button>
            </div>
            <div className="p-3.5">
              <Suspense
                fallback={
                  <div className="vc-shimmer flex h-72 w-full items-center justify-center rounded-[18px] border border-[var(--vc-border)] text-xs font-extrabold text-[var(--vc-text-muted)]">
                    Menyiapkan kartu 3D...
                  </div>
                }
              >
                <LazyCardReveal3D
                  version={version}
                  card={previewSlot}
                  revealKey={`${version}-${previewSlot.deck}-${previewSlot.position}-${previewSlot.code}`}
                  heightClass="h-72"
                />
              </Suspense>
              <div className="mt-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RarityTag rarity={previewSlot.rarity} />
                    <span className="font-mono text-xs font-extrabold text-[var(--vc-text-muted)]">{previewSlot.code}</span>
                  </div>
                  <div className="vc-font-display mt-0.5 truncate text-lg font-bold text-[var(--vc-text)]">{previewSlot.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleCardGoal(previewSlot.code, previewSlot.rarity)
                    setPreviewSlot(null)
                  }}
                  className={`min-h-11 shrink-0 rounded-[11px] border px-4 text-xs font-extrabold transition-transform active:scale-95 ${
                    goal.kind === 'card' && goal.code === previewSlot.code
                      ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                      : 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                  }`}
                >
                  {goal.kind === 'card' && goal.code === previewSlot.code ? 'Hapus incaran' : 'Incar kartu ini'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
