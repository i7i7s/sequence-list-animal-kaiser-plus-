import { motion } from 'motion/react'
import type { Card } from '@/lib/predictor'
import { CATEGORY, RARITY } from '@/lib/look'
import type { CardRarity } from '@/types/sequence'

export function CodeBadge({ card, big }: { card: Pick<Card, 'code' | 'category'>; big?: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-md font-mono font-black text-white ${big ? 'px-2.5 py-1.5 text-xl' : 'px-2 py-1 text-sm'}`}
      style={{ background: CATEGORY[card.category].color }}
    >
      {card.code}
    </span>
  )
}

export function RarityTag({ rarity }: { rarity: CardRarity }) {
  if (rarity === 'NORMAL') return null
  const r = RARITY[rarity]
  return (
    <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-black text-white" style={{ background: r.solid }}>
      {r.short}
    </span>
  )
}

interface Props {
  card: Card
  onPick: (code: string) => void
  note?: string
  /** Tandai kartu yang termasuk kandidat berikutnya. */
  likely?: boolean
  index?: number
}

export function CardButton({ card, onPick, note, likely, index = 0 }: Props) {
  return (
    <motion.button
      type="button"
      onClick={() => onPick(card.code)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.025, duration: 0.18, ease: 'easeOut' }}
      whileTap={{ scale: 0.97 }}
      className="flex min-h-14 w-full items-center gap-3 rounded-xl border-2 border-ink bg-white px-3 py-2 text-left"
    >
      <CodeBadge card={card} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-black leading-tight">{card.name}</span>
        {(note || likely) && (
          <span className="mt-0.5 block text-xs font-bold text-stone-600">{note ?? 'Mungkin kartu berikutnya'}</span>
        )}
      </span>
      <RarityTag rarity={card.rarity} />
    </motion.button>
  )
}
