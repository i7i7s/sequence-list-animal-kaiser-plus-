import { useState } from 'react'
import { useEngine } from '@/lib/engine'
import type { Engine } from '@/data'
import { RARITY } from '@/lib/look'
import type { DeckId, Direction, SequenceSlot } from '@/types/sequence'
import type { Goal } from '@/lib/goal'
import { CardArt, RarityTag } from './CardButton'

interface Row {
  slot: SequenceSlot
  distance: number
}

type Item =
  | ({ kind: 'rare' } & Row)
  | { kind: 'normals'; key: string; rows: Row[] }
  | { kind: 'refill'; fromDeck: DeckId; toDeck: DeckId; toPos: number }

const pad3 = (n: number) => String(n).padStart(3, '0')

/** 150 kartu ke depan (sisa deck sekarang + lanjut ke deck isi ulang berikutnya): kartu langka berdiri sendiri, kartu biasa diringkas. */
function groupUpcoming(engine: Engine, deck: DeckId, currentPosition: number, direction: Direction): Item[] {
  const items: Item[] = []
  let run: Extract<Item, { kind: 'normals' }> | null = null
  const len = engine.SEQUENCE_LENGTH
  let prevDeck: DeckId = deck

  engine.upcoming(deck, currentPosition, len - 1, direction).forEach((slot, i) => {
    const distance = i + 1
    if (slot.deck !== prevDeck) {
      run = null
      items.push({ kind: 'refill', fromDeck: prevDeck, toDeck: slot.deck, toPos: slot.position })
      prevDeck = slot.deck
    }
    if (slot.rarity === 'NORMAL') {
      if (!run) {
        run = { kind: 'normals', key: `${slot.deck}${slot.position}`, rows: [] }
        items.push(run)
      }
      run.rows.push({ slot, distance })
    } else {
      run = null
      items.push({ kind: 'rare', slot, distance })
    }
  })
  return items
}

/** Urutan kartu ke depan lintas isi ulang deck. Kartu langka selalu terlihat dengan gambar resmi, kartu biasa diringkas dan bisa dibuka. */
export function UpcomingList({ deck, currentPosition, direction, goal }: { deck: DeckId; currentPosition: number; direction: Direction; goal: Goal }) {
  const engine = useEngine()
  const { SEQUENCE_LENGTH, nextDeckOf, bestPicks, goalLabel, isGoalSlot } = engine
  const [allOpen, setAllOpen] = useState(false)
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set())
  const items = groupUpcoming(engine, deck, currentPosition, direction)
  const bestCode = bestPicks(deck, currentPosition, direction, 1)[0]?.slot.code
  const rareCount = items.filter((i) => i.kind === 'rare').length
  const nextDeck = nextDeckOf(deck, direction)

  const flip = (key: string) =>
    setFlipped((s) => {
      const next = new Set(s)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <section aria-label={`Urutan kartu ke depan mulai dari Deck ${deck}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight lg:text-xl">Urutan ke depan (Deck {deck} → {nextDeck})</h2>
          <p className="mt-1 text-sm font-medium text-stone-700">
            {rareCount} kartu langka dalam {SEQUENCE_LENGTH - 1} kartu berikutnya{direction === -1 ? ', urutan kebalik' : ''}.{' '}
            {goal.kind === 'best' ? 'Kartu terbaik ditandai.' : `Incaranmu (${goalLabel(goal)}) ditandai.`}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={allOpen}
          onClick={() => {
            setAllOpen((a) => !a)
            setFlipped(new Set())
          }}
          className="h-11 shrink-0 rounded-lg border-2 border-ink bg-white px-3 text-xs font-black transition-transform active:scale-95"
        >
          {allOpen ? 'Ringkas' : 'Buka semua'}
        </button>
      </div>

      <ol className="mt-3">
        {items.map((item, i) => {
          if (item.kind === 'refill') {
            return (
              <li key={`refill-${i}`} className="my-2 rounded-lg border-2 border-ink bg-arena px-3 py-2 text-center text-xs font-black text-ink">
                {direction === 1
                  ? `Deck ${item.fromDeck} habis di #${SEQUENCE_LENGTH} · Isi ulang lanjut ke Deck ${item.toDeck} (#${pad3(item.toPos)})`
                  : `Deck ${item.fromDeck} habis di #001 · Lanjut urutan kebalik ke Deck ${item.toDeck} (#${pad3(item.toPos)})`}
              </li>
            )
          }

          if (item.kind === 'rare') {
            const { slot, distance } = item
            const r = RARITY[slot.rarity]
            const isTarget = isGoalSlot(goal, slot, bestCode)
            const otherDeck = slot.deck !== deck
            return (
              <li
                key={`${slot.deck}-${slot.position}`}
                className="mb-1 flex min-h-12 items-center gap-2 rounded-lg px-2 py-1"
                style={{ background: r.soft, boxShadow: isTarget ? `inset 4px 0 0 ${r.solid}` : undefined }}
              >
                <span className="w-9 shrink-0 font-mono text-xs font-black" style={{ color: r.ink }}>
                  +{distance}
                </span>
                <CardArt card={slot} className="h-10 w-7 rounded border border-ink object-cover" />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm leading-tight ${isTarget ? 'font-black' : 'font-bold'}`}>{slot.name}</span>
                  <span className="block font-mono text-[11px] font-bold text-stone-600">
                    {otherDeck ? `Deck ${slot.deck} · #${pad3(slot.position)}` : `#${pad3(slot.position)}`}
                    {isTarget ? ' · INCARAN' : ''}
                  </span>
                </span>
                <RarityTag rarity={slot.rarity} />
              </li>
            )
          }

          const open = allOpen !== flipped.has(item.key)
          const first = item.rows[0].distance
          const last = item.rows[item.rows.length - 1].distance
          return (
            <li key={item.key} className="mb-1">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => flip(item.key)}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border-2 border-dashed border-stone-300 px-2 text-left text-xs font-bold text-stone-600"
              >
                <span>
                  {item.rows.length} kartu biasa
                  <span className="ml-1.5 font-mono font-medium">{first === last ? `+${first}` : `+${first} sampai +${last}`}</span>
                </span>
                <span className="font-black text-ink">{open ? 'Tutup' : 'Lihat'}</span>
              </button>
              {open && (
                <ol className="overflow-hidden">
                  {item.rows.map(({ slot, distance }) => (
                    <li key={`${slot.deck}-${slot.position}`} className="flex min-h-10 items-center gap-2 border-b border-stone-100 px-2 text-stone-700">
                      <span className="w-9 shrink-0 font-mono text-xs font-bold">+{distance}</span>
                      <span className="w-12 shrink-0 font-mono text-[11px] text-stone-500">
                        {slot.deck !== deck ? `${slot.deck}#${pad3(slot.position)}` : `#${pad3(slot.position)}`}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{slot.name}</span>
                      <span className="shrink-0 font-mono text-xs font-bold text-stone-500">{slot.code}</span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
