import { useEngine } from '@/lib/engine'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import type { DeckId, Direction } from '@/types/sequence'
import { CardArt, RarityTag } from './CardButton'

/** Kartu langka terbaik di deck ini (dan isi ulang berikutnya jika deck hampir habis), bisa langsung dijadikan incaran. */
export function BestPicks({ deck, currentPosition, direction, goal, onGoal }: { deck: DeckId; currentPosition: number; direction: Direction; goal: Goal; onGoal: (g: Goal) => void }) {
  const { bestPicks } = useEngine()
  const picks = bestPicks(deck, currentPosition, direction, 4)
  return (
    <section aria-label="Kartu terbaik di mesin ini">
      <h2 className="text-base font-black lg:text-lg">Terbaik di Deck {deck}</h2>
      <p className="text-xs font-medium text-stone-700">Paling langka di atas. Ketuk Incar untuk menghitung koin ke kartu itu.</p>
      <ol className="mt-2 space-y-1.5">
        {picks.map((p) => {
          const on = goal.kind === 'card' && goal.code === p.slot.code
          const afterRefill = p.slot.deck !== deck
          return (
            <li
              key={`${p.slot.deck}-${p.slot.position}-${p.slot.code}`}
              className="flex min-h-14 items-center gap-2 rounded-lg py-1 pl-1.5 pr-1"
              style={{ background: RARITY[p.slot.rarity].soft }}
            >
              <CardArt card={p.slot} className="h-12 w-8.5 rounded border border-ink object-cover" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <RarityTag rarity={p.slot.rarity} />
                  <span className="truncate text-sm font-black">{p.slot.name}</span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] font-bold text-stone-700">
                  {afterRefill ? `Isi ulang Deck ${p.slot.deck} · #${p.slot.position}` : `Deck ${p.slot.deck} · #${p.slot.position}`}
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-black" style={{ color: RARITY[p.slot.rarity].ink }}>
                {p.distance} koin
              </span>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onGoal(on ? DEFAULT_GOAL : { kind: 'card', code: p.slot.code })
                  playSfx('coin-plus')
                  emitFx({ type: 'coin', color: RARITY[p.slot.rarity].solid })
                }}
                className={`h-11 w-20 shrink-0 rounded-lg border-2 border-ink text-xs font-black transition-transform active:scale-95 ${on ? 'bg-ink text-arena' : 'bg-white'}`}
              >
                {on ? 'Diincar' : 'Incar'}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
