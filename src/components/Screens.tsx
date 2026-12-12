import { useEffect, useState } from 'react'
import { useEngine, useVersionId } from '@/lib/engine'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { CardArt, CardButton, CodeBadge, RarityTag } from './CardButton'
import { UpcomingList } from './UpcomingList'
import { BestPicks } from './BestPicks'
import { CardReveal3D } from './three/CardReveal3D'

const ghost = 'h-14 rounded-xl border-2 border-ink bg-white text-sm font-black transition-transform active:scale-95'

/** Tombol bawah yang selalu ada di jangkauan jempol. */
export function ThumbBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t-2 border-ink bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:border-t-0 md:bg-transparent md:p-4 md:pt-0 md:backdrop-blur-none">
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

/** Kalau kandidat sebanyak ini atau lebih, tampilkan kotak saring supaya tidak perlu menggulir daftar panjang. */
const FILTER_FROM = 7

export function NarrowingView({ state, count, last, onPick, onManual, onUndo }: NarrowingProps) {
  const { searchCards } = useEngine()
  const [q, setQ] = useState('')
  const only = state.candidates.length === 1
  const query = q.trim()
  const byCode = new Map(state.candidates.map((c) => [c.card.code, c]))
  const hits = query ? searchCards(query, new Set(byCode.keys()), byCode.size + 3) : []
  const shown = query ? hits.flatMap((card) => byCode.get(card.code) ?? []) : state.candidates
  // Kartu yang diketik tidak ada di kandidat: tetap tampilkan supaya bisa dicatat (urutannya akan dicek ulang).
  const others = query && shown.length === 0 ? hits.slice(0, 3) : []

  const pickWithFx = (code: string) => {
    emitFx({ type: 'pick' })
    onPick(code)
  }

  return (
    <>
      <div className="flex flex-col gap-2 p-4">
        <div>
          <h2 className="text-xl font-black leading-tight">Kartu ke-{count + 1} yang keluar apa?</h2>
          <p className="mt-1 text-sm font-medium text-stone-700">
            {only
              ? 'Kartu berikutnya seharusnya ini. Ketuk kalau memang ini yang keluar.'
              : state.candidates.length >= FILTER_FROM
                ? `Ada ${state.candidates.length} kartu yang mungkin keluar. Ketik kode atau namanya, atau ketuk langsung.`
                : `Ketuk satu dari ${state.candidates.length} kartu yang mungkin keluar.`}
          </p>
        </div>
        {state.candidates.length >= FILTER_FROM && (
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              const first = shown[0]?.card ?? others[0]
              if (e.key === 'Enter' && first) pickWithFx(first.code)
            }}
            placeholder="Ketik kode atau nama, misalnya a59 atau rhino"
            aria-label="Saring kartu yang mungkin keluar"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            className="h-13 w-full rounded-xl border-2 border-ink bg-white px-4 text-base font-bold placeholder:font-medium placeholder:text-stone-500"
          />
        )}
        {query && (
          <p className="text-xs font-bold text-stone-600" aria-live="polite">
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
            note={`Peluang ${percent(c.slots.length / state.matches.length)} · ${c.slots.length === 1 ? `langsung terkunci di Deck ${c.slots[0].deck} nomor ${c.slots[0].position}${c.slots[0].direction === -1 ? ' (urutan kebalik)' : ''}` : `cocok di ${c.slots.length} posisi`}`}
          />
        ))}
        {others.map((card, i) => (
          <CardButton key={card.code} index={i} card={card} onPick={pickWithFx} note="Tidak cocok dengan urutan" />
        ))}
        <button type="button" onClick={onManual} className="min-h-12 rounded-xl border-2 border-dashed border-stone-500 text-sm font-black text-stone-800">
          Kartunya tidak ada di daftar
        </button>
      </div>
      <ThumbBar>
        <button type="button" onClick={onUndo} className={`${ghost} w-full`}>
          Kembali (hapus {last})
        </button>
      </ThumbBar>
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

  // Saat deck berubah (termasuk saat isi ulang ke deck berikutnya), tampilkan ulang kartu #1 terbaik di deck baru.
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
      emitFx({ type: 'coin', color: isTarget ? RARITY[next.rarity].solid : '#facc15' })
    }
    onConfirm()
  }

  return (
    <>
      <div className="flex flex-col gap-3 p-4">
        {/* Panggung 3D kartu terbaik di deck yang terkunci */}
        {shownPick && (
          <section
            aria-label={`Kartu terbaik di Deck ${deck}`}
            className="overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-[4px_4px_0_#161412]"
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-ink px-3 py-2 text-xs font-black text-arena">
              <span>DECK {deck} TERKUNCI · KARTU TERBAIK</span>
              <span className="font-mono">{shownPick.distance} KOIN LAGI</span>
            </div>

            <div className="p-2.5">
              <CardReveal3D
                version={version}
                card={shownPick.slot}
                revealKey={`${version}-${deck}-${shownPick.slot.code}`}
                heightClass="h-64 sm:h-72"
                compact
              />

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RarityTag rarity={shownPick.slot.rarity} />
                    <span className="font-mono text-xs font-black text-stone-600">
                      Deck {shownPick.slot.deck} · #{String(shownPick.slot.position).padStart(3, '0')}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-lg font-black leading-tight">{shownPick.slot.name}</div>
                </div>
                <button
                  type="button"
                  aria-pressed={isShownTargeted}
                  onClick={() => {
                    onGoal(isShownTargeted ? DEFAULT_GOAL : { kind: 'card', code: shownPick.slot.code })
                    playSfx('coin-plus')
                    emitFx({ type: 'coin', color: RARITY[shownPick.slot.rarity].solid })
                  }}
                  className={`h-11 shrink-0 rounded-xl border-2 border-ink px-3.5 text-xs font-black transition-transform active:scale-95 ${
                    isShownTargeted ? 'bg-ink text-arena' : 'bg-arena text-ink'
                  }`}
                >
                  {isShownTargeted ? 'Diincar ★' : 'Incar kartu ini'}
                </button>
              </div>

              {topPicks.length > 1 && (
                <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label={`Kartu langka teratas di Deck ${deck}`}>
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
                        className={`flex h-11 shrink-0 items-center gap-1.5 rounded-lg border-2 px-2 text-left text-xs font-black transition-colors ${
                          on ? 'border-ink bg-ink text-arena' : 'border-stone-300 bg-stone-50 text-ink hover:border-ink'
                        }`}
                      >
                        <CardArt card={p.slot} className="h-7 w-5 rounded border border-ink object-cover" />
                        <span className="max-w-28 truncate">{p.slot.name}</span>
                        <span className={`font-mono text-[11px] ${on ? 'text-white' : 'text-stone-600'}`}>+{p.distance}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Kartu berikutnya yang akan keluar */}
        <div
          className={`relative rounded-xl border-2 border-ink bg-white p-4 ${isTarget ? 'ring-4' : ''}`}
          style={isTarget ? { ['--tw-ring-color' as string]: RARITY[next.rarity].solid } : undefined}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-black">
            <span>
              {isTarget
                ? 'Kartu incaranmu keluar berikutnya!'
                : isRefillStep
                  ? `Isi ulang: lanjut ke Deck ${nextDeck}`
                  : 'Kartu berikutnya yang keluar'}
            </span>
            <span className="font-mono">
              {isRefillStep ? `DECK ${nextDeck} · #${nextPosition}` : `NOMOR ${nextPosition}`}
            </span>
          </div>
          {isRefillStep && (
            <p className="mt-1.5 rounded-lg border border-ink bg-arena px-2.5 py-1 text-xs font-bold text-ink">
              Deck {deck} sudah habis. Kartu berikutnya masuk ke Deck {nextDeck} nomor {nextPosition}.
            </p>
          )}
          <div className="mt-3 flex items-center gap-3">
            <CardArt card={next} className="h-16 w-11 rounded-md border-2 border-ink object-cover" eager />
            <CodeBadge card={next} big />
            <div className="min-w-0">
              <div className="text-2xl font-black leading-tight">{next.name}</div>
              <span
                className="mt-1 inline-block rounded border-2 border-ink px-2 py-0.5 text-xs font-black"
                style={{ background: RARITY[next.rarity].soft, color: RARITY[next.rarity].ink }}
              >
                {RARITY[next.rarity].label}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border-2 border-ink bg-white px-3 py-2">
          <div className="text-xs font-black text-stone-700">3 kartu setelahnya</div>
          <ol>
            {after.map((s) => (
              <li key={`${s.deck}-${s.position}`} className="flex items-center justify-between gap-2 border-t border-stone-200 py-2 first:border-t-0">
                <span className="flex min-w-0 items-center gap-2 text-sm font-bold">
                  <CardArt card={s} className="h-8 w-6 rounded border border-ink object-cover" />
                  <span className="shrink-0 font-mono text-xs text-stone-600">
                    {s.deck !== deck ? `${s.deck}#${String(s.position).padStart(3, '0')}` : `#${String(s.position).padStart(3, '0')}`}
                  </span>
                  <span className="truncate">{s.name}</span>
                </span>
                {s.rarity === 'NORMAL' ? <span className="font-mono text-xs font-bold text-stone-600">{s.code}</span> : <RarityTag rarity={s.rarity} />}
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border-2 border-ink bg-white p-3 md:hidden">
          <BestPicks deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} onGoal={onGoal} />
        </div>

        <div className="rounded-xl border-2 border-ink bg-white p-3 md:hidden">
          <UpcomingList deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} />
        </div>
      </div>

      <ThumbBar>
        <button
          type="button"
          onClick={handleConfirm}
          className="h-16 w-full rounded-xl border-2 border-ink bg-go text-lg font-black text-white transition-transform active:scale-[0.97]"
        >
          Sesuai, lanjut (+1 koin)
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" onClick={onUndo} className={ghost}>
            Kembali
          </button>
          <button type="button" onClick={onDifferent} className={ghost}>
            Beda
          </button>
        </div>
      </ThumbBar>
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
      <div className="flex flex-col gap-3 p-4">
        <div className="rounded-xl border-2 border-ink bg-red-50 p-4">
          <h2 className="text-xl font-black leading-tight text-red-800">Urutan ini tidak ada di Deck A sampai D</h2>
          <p className="mt-2 font-mono text-sm font-black">{history.join(' → ')}</p>
        </div>
        <div className="rounded-xl border-2 border-ink bg-white p-4 text-sm font-medium leading-relaxed">
          <p className="font-black">Cek dulu: ada kartu yang salah ketuk?</p>
          <p className="mt-1">Ketuk Hapus {last}, lalu catat ulang kartu yang benar.</p>
        </div>
        <div className="relative rounded-xl border-2 border-ink bg-arena p-4 pr-16 text-sm font-medium leading-relaxed">
          <span
            className="absolute right-3 top-3 rotate-6 rounded-md border-2 border-ink bg-ink px-2 py-1 text-sm font-black text-arena"
            aria-hidden
          >
            CIE
          </span>
          <p className="text-base font-black leading-snug">Cie, kartunya diacak pegawai Timezone.</p>
          <p className="mt-1">
            Kalau ketukanmu sudah benar semua tapi tetap tidak cocok, berarti isi mesin ini sudah diacak dan urutan {versionLabel} tidak berlaku lagi. Kayaknya ada
            yang takut kartu {topLabel}-nya diambil terus.
          </p>
          <p className="mt-2 text-xs font-bold">Mau memastikan? Tanya petugas arena (Timezone, Amazone, atau tempat mainmu) apakah kartu di mesin ini baru diacak.</p>
        </div>
      </div>
      <ThumbBar>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onUndo} className={ghost}>
            Hapus {last}
          </button>
          <button type="button" onClick={onRestartFrom} className="h-14 rounded-xl border-2 border-ink bg-ink text-sm font-black text-arena transition-transform active:scale-95">
            Mulai baru dari {last}
          </button>
        </div>
      </ThumbBar>
    </>
  )
}
