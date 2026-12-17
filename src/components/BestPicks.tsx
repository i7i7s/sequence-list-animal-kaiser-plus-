import { useEngine } from '@/lib/engine'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import type { DeckId, Direction } from '@/types/sequence'
import { CardArt, RarityTag } from './CardButton'

/** Kartu langka terbaik di deck ini (dan isi ulang berikutnya jika deck hampir habis), bisa langsung dijadikan incaran. */
export function BestPicks({
  deck,
  currentPosition,
  direction,
  goal,
  onGoal,
}: {
  deck: DeckId
  currentPosition: number
  direction: Direction
  goal: Goal
  onGoal: (g: Goal) => void
}) {
  const { bestPicks } = useEngine()
  const picks = bestPicks(deck, currentPosition, direction, 4)

  return (
    <section aria-label="Kartu terbaik di mesin ini">
      <h2 className="vc-font-display text-base font-bold text-[var(--vc-text)] lg:text-lg">Terbaik di Deck {deck}</h2>
      <p className="text-xs font-medium text-[var(--vc-text-muted)]">Paling langka di atas. Ketuk Incar untuk menghitung koin ke kartu itu.</p>
      <ol className="mt-2.5 space-y-2">
        {picks.map((p) => {
          const on = goal.kind === 'card' && goal.code === p.slot.code
          const afterRefill = p.slot.deck !== deck
          return (
            <li
              key={`${p.slot.deck}-${p.slot.position}-${p.slot.code}`}
              className={`vc-dock-surface flex min-h-14 items-center gap-2.5 rounded-[14px] px-2.5 py-2 transition-colors ${
                on ? 'ring-2 ring-[var(--vc-gold)]' : ''
              }`}
            >
              <CardArt card={p.slot} className="h-12 w-8.5 rounded-[6px] border border-[var(--vc-border)] object-cover" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <RarityTag rarity={p.slot.rarity} />
                  <span className="truncate text-sm font-extrabold text-[var(--vc-text)]">{p.slot.name}</span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] font-bold text-[var(--vc-text-muted)]">
                  {afterRefill ? `Isi ulang Deck ${p.slot.deck} • #${p.slot.position}` : `Deck ${p.slot.deck} • #${p.slot.position}`}
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-extrabold text-[var(--vc-gold)]">{p.distance} koin</span>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onGoal(on ? DEFAULT_GOAL : { kind: 'card', code: p.slot.code })
                  playSfx('coin-plus')
                  emitFx({ type: 'coin', color: RARITY[p.slot.rarity].solid })
                }}
                className={`min-h-11 w-20 shrink-0 rounded-[10px] border text-xs font-extrabold transition-transform active:scale-95 ${
                  on
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                    : 'border-[var(--vc-border-strong)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                }`}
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
