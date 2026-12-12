import { useEffect, useMemo, useState } from 'react'
import { useEngine, useVersionId } from '@/lib/engine'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import type { TrackerState } from '@/lib/predictor'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import type { CardRarity, DeckId, SequenceSlot } from '@/types/sequence'
import { CardArt, RarityTag } from './CardButton'
import { CardReveal3D } from './three/CardReveal3D'

type RarityFilter = 'ALL' | 'RARE' | CardRarity

interface Props {
  versionLabel: string
  state: TrackerState
  goal: Goal
  onGoal: (g: Goal) => void
}

const pad3 = (n: number) => String(n).padStart(3, '0')

/** Halaman daftar urutan lengkap (1 sampai 150 untuk Deck A sampai D) dengan gulir samping lancar di HP dan pratinjau 3D kartu langka. */
export function SequenceListPage({ versionLabel, state, goal, onGoal }: Props) {
  const version = useVersionId()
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

  const locked = state.kind === 'locked' ? state.match : null
  const isFiltering = rarityFilter !== 'ALL' || query.trim() !== ''
  const toggleCardGoal = (code: string, rarity: CardRarity) => {
    onGoal(goal.kind === 'card' && goal.code === code ? DEFAULT_GOAL : { kind: 'card', code })
    playSfx('coin-plus')
    emitFx({ type: 'coin', color: RARITY[rarity].solid })
  }

  const onSlotTap = (slot: SequenceSlot) => {
    if (slot.rarity !== 'NORMAL') {
      playSfx('card-flip')
      setPreviewSlot(slot)
    } else {
      toggleCardGoal(slot.code, slot.rarity)
    }
  }

  return (
    <div className="flex flex-1 flex-col md:px-6 md:py-6">
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col bg-white md:flex-none md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]">
        {/* Kepala dan ringkasan kelangkaan */}
        <div className="border-b-2 border-ink p-4 md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="text-2xl font-black leading-tight md:text-3xl">Daftar urutan lengkap {versionLabel}</h1>
              <p className="mt-1 text-sm font-medium text-stone-700">
                Total {totalSlots} kartu ({DECK_IDS.length} deck, {SEQUENCE_LENGTH} kartu per deck, siklus isi ulang A → B → C → D → A). Ketuk kartu langka untuk lihat tampilan 3D atau mengincarnya.
              </p>
            </div>
            {locked && (
              <span className="rounded-lg border-2 border-ink bg-arena px-2.5 py-1 font-mono text-xs font-black">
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
              className={`flex min-h-14 flex-col justify-center rounded-xl border-2 border-ink px-3 py-2 text-left transition-transform active:scale-95 ${rarityFilter === 'ALL' ? 'bg-ink text-arena' : 'bg-white'}`}
            >
              <span className="text-[11px] font-black">SEMUA KARTU</span>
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
                  className="flex min-h-14 flex-col justify-center rounded-xl border-2 border-ink px-3 py-2 text-left transition-transform active:scale-95"
                  style={on ? { background: info.solid, color: '#fff' } : { background: info.soft, color: info.ink }}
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
              className={`flex min-h-14 flex-col justify-center rounded-xl border-2 border-ink px-3 py-2 text-left transition-transform active:scale-95 ${rarityFilter === 'NORMAL' ? 'bg-ink text-white' : 'bg-stone-100 text-stone-800'}`}
            >
              <span className="text-[11px] font-black">BIASA</span>
              <span className="font-mono text-xl font-black leading-tight">{rarityCounts.NORMAL}</span>
            </button>
          </div>

          {/* Pencarian dan tombol kartu langka */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama kartu, kode (misalnya A007E), atau nomor urut (57)"
              aria-label="Cari di daftar urutan lengkap"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-12 flex-1 rounded-xl border-2 border-ink bg-white px-4 text-sm font-bold placeholder:font-medium placeholder:text-stone-500"
            />
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={rarityFilter === 'RARE'}
                onClick={() => setRarityFilter(rarityFilter === 'RARE' ? 'ALL' : 'RARE')}
                className={`h-12 rounded-xl border-2 border-ink px-4 text-sm font-black transition-transform active:scale-95 ${rarityFilter === 'RARE' ? 'bg-arena text-ink' : 'bg-white'}`}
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
                  className="h-12 rounded-xl border-2 border-ink bg-stone-100 px-3 text-sm font-black transition-transform active:scale-95"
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
                className={`h-11 rounded-lg border-2 border-ink text-xs font-black ${mobileDeck === d ? 'bg-ink text-arena' : 'bg-white'}`}
              >
                Deck {d}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={mobileDeck === 'ALL'}
              onClick={() => setMobileDeck('ALL')}
              className={`h-11 rounded-lg border-2 border-ink text-xs font-black ${mobileDeck === 'ALL' ? 'bg-ink text-arena' : 'bg-white'}`}
            >
              4 Deck
            </button>
          </div>
        </div>

        {/* Tampilan daftar per deck untuk HP (bebas gulir samping) */}
        {mobileDeck !== 'ALL' && (
          <div className="p-3 md:hidden">
            {mobileRows.length === 0 ? (
              <p className="rounded-xl border-2 border-dashed border-stone-300 p-6 text-center text-sm font-bold text-stone-600">
                Tidak ada kartu yang cocok di Deck {mobileDeck}. Coba deck lain atau hapus saringan.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {mobileRows.map(({ position, slots }) => {
                  const slot = slots[mobileDeck]
                  const info = RARITY[slot.rarity]
                  const isCurrent = locked?.deck === mobileDeck && locked.currentPosition === position
                  const isGoal = goal.kind === 'card' && goal.code === slot.code
                  return (
                    <li key={position}>
                      <button
                        type="button"
                        onClick={() => onSlotTap(slot)}
                        className={`flex min-h-12 w-full items-center gap-2 rounded-xl border-2 px-3 py-2 text-left transition-transform active:scale-[0.99] ${isCurrent ? 'border-ink ring-2 ring-arena' : 'border-stone-200'}`}
                        style={{ background: slot.rarity === 'NORMAL' ? '#fff' : info.soft }}
                      >
                        <span className="w-9 shrink-0 font-mono text-xs font-black text-stone-600">#{pad3(position)}</span>
                        <CardArt card={slot} className="h-10 w-7 rounded border border-ink object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm ${slot.rarity === 'NORMAL' ? 'font-bold' : 'font-black'}`}>{slot.name}</span>
                          <span className="block font-mono text-[11px] font-bold text-stone-600">
                            {slot.code}
                            {isCurrent && ' · Posisi mesin'}
                            {isGoal && ' · Diincar'}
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
        <div className={`${mobileDeck === 'ALL' ? 'block' : 'hidden md:block'} min-w-0 p-3 md:p-6`}>
          {rows.length === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-stone-300 p-8 text-center text-sm font-bold text-stone-600">
              Tidak ada kartu yang cocok dengan pencarian atau saringanmu.
            </p>
          ) : (
            <>
              <p className="mb-2 text-xs font-bold text-stone-600 md:hidden">Geser tabel ke samping untuk melihat Deck A sampai D.</p>
              <div className="w-full overflow-x-auto rounded-xl border-2 border-ink [touch-action:pan-x_pan-y]">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-ink text-arena">
                      <th scope="col" className="sticky left-0 z-10 w-12 border-b-2 border-r border-stone-700 bg-ink px-2 py-3 text-center font-mono text-xs font-black">
                        NO
                      </th>
                      {DECK_IDS.map((d) => (
                        <th key={d} scope="col" className="w-[23.5%] border-b-2 border-r border-stone-700 px-3 py-3 text-xs font-black last:border-r-0">
                          DECK {d}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ position, slots, hits }) => (
                      <tr key={position} className="border-b border-stone-200 last:border-b-0">
                        <th scope="row" className="sticky left-0 z-10 border-r border-stone-200 bg-stone-50 px-2 py-2 text-center font-mono text-xs font-black text-stone-700">
                          {position}
                        </th>
                        {DECK_IDS.map((d) => {
                          const slot = slots[d]
                          const hit = hits[d]
                          const info = RARITY[slot.rarity]
                          const isCurrent = locked?.deck === d && locked.currentPosition === position
                          const isGoal = goal.kind === 'card' && goal.code === slot.code
                          const dimmed = isFiltering && !hit
                          return (
                            <td
                              key={d}
                              className="border-r border-stone-200 p-0 align-middle last:border-r-0"
                              style={{
                                background: dimmed ? '#fafaf9' : slot.rarity === 'NORMAL' ? '#ffffff' : info.soft,
                                opacity: dimmed ? 0.35 : 1,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onSlotTap(slot)}
                                title={slot.rarity !== 'NORMAL' ? `Ketuk untuk lihat kartu 3D ${slot.name} (${slot.code})` : `Ketuk untuk mengincar ${slot.name} (${slot.code})`}
                                className={`flex min-h-11 w-full items-center justify-between gap-1.5 px-2.5 py-1.5 text-left hover:bg-black/5 ${isCurrent ? 'ring-2 ring-inset ring-ink' : ''}`}
                              >
                                <CardArt card={slot} className="h-8 w-5.5 rounded border border-ink object-cover" />
                                <span className="min-w-0 flex-1">
                                  <span
                                    className={`block truncate text-xs leading-snug lg:text-[13px] ${slot.rarity === 'NORMAL' ? 'font-semibold text-stone-900' : 'font-black'}`}
                                    style={slot.rarity !== 'NORMAL' ? { color: info.ink } : undefined}
                                  >
                                    {slot.name}
                                  </span>
                                  <span className="block font-mono text-[10px] font-bold text-stone-500">
                                    {slot.code}
                                    {isCurrent && ' · MESIN'}
                                    {isGoal && ' · ★ DIINCAR'}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-[6px_6px_0_#facc15]"
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-ink px-4 py-2.5 text-xs font-black text-arena">
              <span>DECK {previewSlot.deck} · NOMOR #{pad3(previewSlot.position)}</span>
              <button
                type="button"
                onClick={() => setPreviewSlot(null)}
                className="flex h-8 items-center rounded-md bg-white/15 px-2.5 text-xs font-black text-white hover:bg-white/25"
              >
                Tutup
              </button>
            </div>
            <div className="p-3">
              <CardReveal3D
                version={version}
                card={previewSlot}
                revealKey={`${version}-${previewSlot.deck}-${previewSlot.position}-${previewSlot.code}`}
                heightClass="h-72"
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RarityTag rarity={previewSlot.rarity} />
                    <span className="font-mono text-xs font-black text-stone-600">{previewSlot.code}</span>
                  </div>
                  <div className="mt-0.5 truncate text-lg font-black">{previewSlot.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleCardGoal(previewSlot.code, previewSlot.rarity)
                    setPreviewSlot(null)
                  }}
                  className={`h-11 shrink-0 rounded-xl border-2 border-ink px-4 text-xs font-black transition-transform active:scale-95 ${
                    goal.kind === 'card' && goal.code === previewSlot.code ? 'bg-ink text-arena' : 'bg-arena text-ink'
                  }`}
                >
                  {goal.kind === 'card' && goal.code === previewSlot.code ? 'Hapus incaran' : 'Incar kartu ini'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
