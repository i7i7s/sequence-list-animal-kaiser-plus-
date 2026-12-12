import { motion } from 'motion/react'
import { useEngine } from '@/lib/engine'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import type { DeckId, Direction } from '@/types/sequence'
import { RarityTag } from './CardButton'

/** Kartu langka terbaik di mesin ini, bisa langsung dijadikan incaran. */
export function BestPicks({ deck, currentPosition, direction, goal, onGoal }: { deck: DeckId; currentPosition: number; direction: Direction; goal: Goal; onGoal: (g: Goal) => void }) {
  const { bestPicks } = useEngine()
  const picks = bestPicks(deck, currentPosition, direction, 4)
  return (
    <section aria-label="Kartu terbaik di mesin ini">
      <h2 className="text-base font-black lg:text-lg">Terbaik di mesin ini</h2>
      <p className="text-xs font-medium text-stone-700">Paling langka di atas. Ketuk Incar untuk menghitung koin ke kartu itu.</p>
      <ol className="mt-2 space-y-1.5">
        {picks.map((p, i) => {
          const on = goal.kind === 'card' && goal.code === p.slot.code
          return (
            <motion.li
              key={p.slot.code}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05, duration: 0.2 }}
              className="flex min-h-12 items-center gap-2 rounded-lg py-0.5 pl-2 pr-0.5"
              style={{ background: RARITY[p.slot.rarity].soft }}
            >
              <RarityTag rarity={p.slot.rarity} />
              <span className="min-w-0 flex-1 truncate text-sm font-black">{p.slot.name}</span>
              <span className="shrink-0 font-mono text-sm font-black" style={{ color: RARITY[p.slot.rarity].ink }}>
                {p.distance} koin
              </span>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onGoal(on ? DEFAULT_GOAL : { kind: 'card', code: p.slot.code })}
                className={`h-11 w-20 shrink-0 rounded-lg border-2 border-ink text-xs font-black ${on ? 'bg-ink text-arena' : 'bg-white'}`}
              >
                {on ? 'Diincar' : 'Incar'}
              </button>
            </motion.li>
          )
        })}
      </ol>
    </section>
  )
}
