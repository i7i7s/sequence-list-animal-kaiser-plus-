import { lazy, Suspense, useEffect, useState } from 'react'
import { useEngine, useVersionId } from '@/lib/engine'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { CardArt, CardButton, CodeBadge, RarityTag } from './CardButton'
import { UpcomingList } from './UpcomingList'
import { BestPicks } from './BestPicks'

const LazyCardReveal3D = lazy(() =>
  import('./three/CardReveal3D').then((m) => ({ default: m.CardReveal3D })),
)

const ghost =
  'min-h-14 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-card)] text-sm font-extrabold text-[var(--vc-text)] transition-transform hover:border-[var(--vc-gold)] active:scale-95'

/**
 * Baris tombol di akhir kartu pelacak. Sengaja tidak melayang (sticky) supaya tidak pernah menutupi kolom input
 * atau daftar kartu di browser ponsel, termasuk Safari iOS yang menghitung tinggi layar berbeda.
 */
export function ThumbBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-auto border-t border-[var(--vc-border)]/60 p-3 sm:p-4 md:border-t-0 md:pt-0">
      {children}
    </div>
  )
}

interface NarrowingProps {
  state: Extract<TrackerState, { kind: 'narrowing' }>
  count: number
  last: string
  onPick: (code: string) => void
  onManual: () => void
  onUndo: () => void
}

const FILTER_FROM = 7

export function NarrowingView({ state, count, last, onPick, onManual, onUndo }: NarrowingProps) {
  const { searchCards } = useEngine()
  const [q, setQ] = useState('')
  const only = state.candidates.length === 1
  const query = q.trim()
  const byCode = new Map(state.candidates.map((c) => [c.card.code, c]))
  const hits = query ? searchCards(query, new Set(byCode.keys()), byCode.size + 3) : []
  const shown = query ? hits.flatMap((card) => byCode.get(card.code) ?? []) : state.candidates
  const others = query && shown.length === 0 ? hits.slice(0, 3) : []

  const pickWithFx = (code: string) => {
    emitFx({ type: 'pick' })
    onPick(code)
  }

  return (
    <>
      <div className="flex flex-col gap-2.5 p-3.5 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="vc-font-display text-lg font-bold leading-tight text-[var(--vc-text)] sm:text-2xl">
              Kartu ke-{count + 1} yang keluar apa?
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--vc-text-muted)] sm:text-sm">
              {only
                ? 'Kartu berikutnya seharusnya ini. Ketuk kalau memang ini yang keluar.'
                : state.candidates.length >= FILTER_FROM
                  ? `Ada ${state.candidates.length} kartu yang mungkin keluar. Ketik kode atau namanya, atau ketuk langsung.`
                  : `Ketuk satu dari ${state.candidates.length} kartu yang mungkin keluar.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onUndo}
            aria-label={`Kembali, hapus ${last}`}
            className="min-h-11 shrink-0 rounded-[11px] border border-[var(--vc-border-strong)] bg-[var(--vc-card)] px-3 text-xs font-extrabold text-[var(--vc-text)] transition-transform hover:border-[var(--vc-gold)] active:scale-95"
          >
            Kembali
          </button>
        </div>
        {state.candidates.length >= FILTER_FROM && (
          <>
            <label htmlFor="vc-narrow-filter" className="sr-only">
              Saring kartu yang mungkin keluar
            </label>
            <input
              id="vc-narrow-filter"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                const first = shown[0]?.card ?? others[0]
                if (e.key === 'Enter' && first) pickWithFx(first.code)
              }}
              placeholder="Ketik kode atau nama, misalnya a59 atau rhino"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              className="h-13 w-full rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-4 text-base font-bold text-[var(--vc-text)] placeholder:font-medium placeholder:text-[var(--vc-text-muted)]/70"
            />
          </>
        )}
        {query && (
          <p className="text-xs font-bold text-[var(--vc-text-muted)]" aria-live="polite">
            {shown.length
              ? `${shown.length} dari ${state.candidates.length} kartu cocok.`
              : others.length
                ? 'Kartu ini tidak ada di daftar yang mungkin keluar. Kalau memang ini yang keluar, ketuk saja. Urutannya akan dicek ulang.'
                : `Tidak ada kartu "${query}". Coba kata lain.`}
          </p>
        )}
        {shown.map((c, i) => (
          <CardButton
            key={c.card.code}
            index={i}
            card={c.card}
            onPick={pickWithFx}
            note={`Peluang ${percent(c.slots.length / state.matches.length)} • ${
              c.slots.length === 1
                ? `langsung terkunci di Deck ${c.slots[0].deck} nomor ${c.slots[0].position}${c.slots[0].direction === -1 ? ' (urutan kebalik)' : ''}`
                : `cocok di ${c.slots.length} posisi`
            }`}
          />
        ))}
        {others.map((card, i) => (
          <CardButton key={card.code} index={i} card={card} onPick={pickWithFx} note="Tidak cocok dengan urutan" />
        ))}
        <button
          type="button"
          onClick={onManual}
          className="min-h-12 rounded-[12px] border-2 border-dashed border-[var(--vc-coral)] text-sm font-extrabold text-[var(--vc-text)] transition-colors hover:bg-[var(--vc-coral)] hover:text-[var(--vc-coral-ink)]"
        >
          Kartunya tidak ada di daftar
        </button>
      </div>
    </>
  )
}

interface LockedProps {
  state: Extract<TrackerState, { kind: 'locked' }>
  goal: Goal
  onGoal: (g: Goal) => void
  onConfirm: () => void
  onDifferent: () => void
  onUndo: () => void
}

export function LockedView({ state, goal, onGoal, onConfirm, onDifferent, onUndo }: LockedProps) {
  const version = useVersionId()
  const { CARDS, upcoming, goalStatus, bestPicks } = useEngine()
  const { deck, direction, currentPosition, nextPosition } = state.match
  const next = CARDS[state.next.code]
  const nextDeck = state.next.deck
  const isRefillStep = nextDeck !== deck
  const status = goalStatus(goal, deck, currentPosition, direction)
  const isTarget = status.kind === 'hit' && status.pick.distance === 1
  const after = upcoming(nextDeck, nextPosition, 3, direction)

  const topPicks = bestPicks(deck, currentPosition, direction, 4)
  const [featuredIdx, setFeaturedIdx] = useState(0)

  useEffect(() => {
    setFeaturedIdx(0)
  }, [deck, version])

  const shownPick = topPicks[featuredIdx] ?? topPicks[0]
  const isShownTargeted = shownPick ? goal.kind === 'card' && goal.code === shownPick.slot.code : false

  const handleConfirm = () => {
    playSfx('coin-plus')
    if (isRefillStep) {
      emitFx({ type: 'refill', fromDeck: deck, toDeck: nextDeck })
    } else {
      emitFx({ type: 'coin', color: isTarget ? RARITY[next.rarity].solid : '#f59e0b' })
    }
    onConfirm()
  }

  return (
    <>
      <div className="flex flex-col gap-3 p-3.5 sm:gap-3.5 sm:p-5">
        <div
          className={`vc-card-surface relative rounded-[18px] p-4 ${isTarget ? 'ring-2 ring-[var(--vc-gold)]' : ''}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--vc-text-muted)]">
            <span>
              {isTarget
                ? 'Kartu incaranmu keluar berikutnya!'
                : isRefillStep
                  ? `Isi ulang: lanjut ke Deck ${nextDeck}`
                  : 'Kartu berikutnya yang keluar'}
            </span>
            <span className="font-mono text-[var(--vc-gold)]">
              {isRefillStep ? `DECK ${nextDeck} • #${nextPosition}` : `NOMOR ${nextPosition}`}
            </span>
          </div>
          {isRefillStep && (
            <p className="mt-2 rounded-[10px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 py-1.5 text-xs font-extrabold text-[var(--vc-cream-ink)]">
              Deck {deck} sudah habis. Kartu berikutnya masuk ke Deck {nextDeck} nomor {nextPosition}.
            </p>
          )}
          <div className="mt-3 flex items-center gap-3">
            <CardArt card={next} className="h-16 w-11 rounded-[7px] border border-[var(--vc-border)] object-cover" eager />
            <CodeBadge card={next} big />
            <div className="min-w-0">
              <div className="vc-font-display text-2xl font-bold leading-tight text-[var(--vc-text)]">{next.name}</div>
              <span
                className="mt-1 inline-block rounded-[7px] border border-white/20 px-2 py-0.5 text-xs font-extrabold text-white"
                style={{ background: RARITY[next.rarity].solid }}
              >
                {RARITY[next.rarity].label}
              </span>
            </div>
          </div>
        </div>

        {/* Tombol utama berada tepat di bawah kartu berikutnya, tanpa bilah melayang yang bisa menutupi isi */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleConfirm}
            className="h-14 w-full rounded-[14px] border border-[#34D399]/60 bg-[#065F46] text-base font-extrabold text-[#ECFDF5] shadow-md transition-all hover:bg-[#047857] active:scale-[0.97] sm:h-16 sm:text-lg"
          >
            Sesuai, lanjut (+1 koin)
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onUndo} className={ghost}>
              Kembali
            </button>
            <button type="button" onClick={onDifferent} className={ghost}>
              Beda
            </button>
          </div>
        </div>

        <div className="vc-card-surface rounded-[18px] px-3.5 py-2.5">
          <div className="text-xs font-extrabold text-[var(--vc-text-muted)]">3 kartu setelahnya</div>
          <ol className="mt-1">
            {after.map((s) => (
              <li
                key={`${s.deck}-${s.position}`}
                className="flex items-center justify-between gap-2 border-t border-[var(--vc-border)]/45 py-2 first:border-t-0"
              >
                <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-[var(--vc-text)]">
                  <CardArt card={s} className="h-8 w-6 rounded-[4px] border border-[var(--vc-border)] object-cover" />
                  <span className="shrink-0 font-mono text-xs text-[var(--vc-text-muted)]">
                    {s.deck !== deck ? `${s.deck}#${String(s.position).padStart(3, '0')}` : `#${String(s.position).padStart(3, '0')}`}
                  </span>
                  <span className="truncate">{s.name}</span>
                </span>
                {s.rarity === 'NORMAL' ? (
                  <span className="font-mono text-xs font-bold text-[var(--vc-text-muted)]">{s.code}</span>
                ) : (
                  <RarityTag rarity={s.rarity} />
                )}
              </li>
            ))}
          </ol>
        </div>

        {/* Panggung 3D kartu terbaik di deck yang terkunci */}
        {shownPick && (
          <section aria-label={`Kartu terbaik di Deck ${deck}`} className="vc-card-surface overflow-hidden rounded-[22px]">
            <div className="vc-stat-surface flex items-center justify-between gap-2 border-b border-[var(--vc-border-strong)] px-3.5 py-2.5 text-xs font-extrabold">
              <span className="text-[#FFF3D1]">DECK {deck} TERKUNCI • KARTU TERBAIK</span>
              <span className="font-mono text-[#FBBF24]">{shownPick.distance} KOIN LAGI</span>
            </div>

            <div className="p-3">
              <Suspense
                fallback={
                  <div className="vc-shimmer flex h-52 w-full items-center justify-center rounded-[18px] border border-[var(--vc-border)] text-xs font-extrabold text-[var(--vc-text-muted)] sm:h-72">
                    Menyiapkan kartu 3D...
                  </div>
                }
              >
                <LazyCardReveal3D
                  version={version}
                  card={shownPick.slot}
                  revealKey={`${version}-${deck}-${shownPick.slot.code}`}
                  heightClass="h-52 sm:h-72"
                  compact
                />
              </Suspense>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RarityTag rarity={shownPick.slot.rarity} />
                    <span className="font-mono text-xs font-extrabold text-[var(--vc-text-muted)]">
                      Deck {shownPick.slot.deck} • #{String(shownPick.slot.position).padStart(3, '0')}
                    </span>
                  </div>
                  <div className="vc-font-display mt-0.5 truncate text-lg font-bold leading-tight text-[var(--vc-text)]">
                    {shownPick.slot.name}
                  </div>
                </div>
                <button
                  type="button"
                  aria-pressed={isShownTargeted}
                  onClick={() => {
                    onGoal(isShownTargeted ? DEFAULT_GOAL : { kind: 'card', code: shownPick.slot.code })
                    playSfx('coin-plus')
                    emitFx({ type: 'coin', color: RARITY[shownPick.slot.rarity].solid })
                  }}
                  className={`min-h-11 shrink-0 rounded-[11px] border px-3.5 text-xs font-extrabold transition-transform active:scale-95 ${
                    isShownTargeted
                      ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                      : 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                  }`}
                >
                  {isShownTargeted ? 'Diincar ★' : 'Incar kartu ini'}
                </button>
              </div>

              {topPicks.length > 1 && (
                <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label={`Kartu langka teratas di Deck ${deck}`}>
                  {topPicks.map((p, i) => {
                    const on = i === featuredIdx
                    return (
                      <button
                        key={`${p.slot.deck}-${p.slot.position}-${p.slot.code}`}
                        type="button"
                        role="tab"
                        aria-selected={on}
                        onClick={() => {
                          playSfx('card-flip')
                          setFeaturedIdx(i)
                        }}
                        className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 text-left text-xs font-extrabold transition-colors ${
                          on
                            ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                            : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                        }`}
                      >
                        <CardArt card={p.slot} className="h-7 w-5 rounded-[4px] border border-[var(--vc-border)] object-cover" />
                        <span className="max-w-28 truncate">{p.slot.name}</span>
                        <span className={`font-mono text-[11px] ${on ? 'text-white' : 'text-[var(--vc-text-muted)]'}`}>+{p.distance}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        <div className="vc-card-surface rounded-[18px] p-3.5 md:hidden">
          <BestPicks deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} onGoal={onGoal} />
        </div>

        <div className="vc-card-surface rounded-[18px] p-3.5 md:hidden">
          <UpcomingList deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} />
        </div>
      </div>
    </>
  )
}

interface MismatchProps {
  versionLabel: string
  history: string[]
  onUndo: () => void
  onRestartFrom: () => void
}

export function MismatchView({ versionLabel, history, onUndo, onRestartFrom }: MismatchProps) {
  const { AVAILABLE_RARITIES } = useEngine()
  const topLabel = AVAILABLE_RARITIES.includes('ULTRA') ? 'Ultra' : 'Gold'
  const last = history[history.length - 1]
  return (
    <>
      <div className="flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="rounded-[18px] border border-[#FCA5A5] bg-[#991B1B] p-4 text-[#FEF2F2]">
          <h2 className="vc-font-display text-xl font-bold leading-tight">Urutan ini tidak ada di Deck A sampai D</h2>
          <p className="mt-2 font-mono text-sm font-extrabold text-[#FFF3D1]">{history.join(' -> ')}</p>
        </div>

        <div className="vc-card-surface rounded-[18px] p-4 text-sm font-medium leading-relaxed text-[var(--vc-text)]">
          <p className="font-extrabold">Cek dulu: ada kartu yang salah ketuk?</p>
          <p className="mt-1 text-[var(--vc-text-muted)]">Ketuk Hapus {last}, lalu catat ulang kartu yang benar.</p>
        </div>

        <div className="vc-hero-banner relative rounded-[18px] p-4 pr-16 text-sm font-medium leading-relaxed">
          <span
            className="absolute right-3 top-3 rotate-6 rounded-[8px] bg-[#FFF3D1] px-2.5 py-1 text-xs font-black text-[#230A0D]"
            aria-hidden="true"
          >
            CIE
          </span>
          <p className="vc-font-display text-lg font-bold leading-snug text-white">Cie, kartunya diacak pegawai Timezone.</p>
          <p className="mt-1.5 text-white/95">
            Kalau ketukanmu sudah benar semua tapi tetap tidak cocok, berarti isi mesin ini sudah diacak dan urutan {versionLabel} tidak berlaku lagi. Kayaknya ada
            yang takut kartu {topLabel}-nya diambil terus.
          </p>
          <p className="mt-2 text-xs font-bold text-[#FFF3D1]">
            Mau memastikan? Tanya petugas arena (Timezone, Amazone, atau tempat mainmu) apakah kartu di mesin ini baru diacak.
          </p>
        </div>
      </div>

      <ThumbBar>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onUndo} className={ghost}>
            Hapus {last}
          </button>
          <button
            type="button"
            onClick={onRestartFrom}
            className="min-h-14 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-sm font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
          >
            Mulai baru dari {last}
          </button>
        </div>
      </ThumbBar>
    </>
  )
}
