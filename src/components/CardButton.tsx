import { useState } from 'react'
import { rareCardArt, rareCardArtDirect } from '@/lib/art'
import { catalogArt } from '@/lib/collection'
import { useVersionId } from '@/lib/engine'
import type { Card } from '@/lib/predictor'
import { CATEGORY, RARITY } from '@/lib/look'
import type { CardRarity } from '@/types/sequence'

export function CodeBadge({ card, big }: { card: Pick<Card, 'code' | 'category'>; big?: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-[9px] font-mono font-black text-white shadow-xs ${big ? 'px-2.5 py-1.5 text-xl' : 'px-2 py-1 text-sm'}`}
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
    <span
      className="shrink-0 rounded-[7px] border border-white/20 px-1.5 py-0.5 text-[11px] font-black text-white shadow-2xs"
      style={{ background: r.solid }}
    >
      {r.short}
    </span>
  )
}

/**
 * Thumbnail gambar resmi kartu.
 * Mencoba jalur proxy same-origin (/card-art/...) lebih dulu, cadangan URL resmi Bandai Namco, lalu sembunyi rapi jika offline.
 */
export function CardArt({
  card,
  className = 'h-11 w-8 rounded-[6px] border border-[var(--vc-border)] object-cover',
  eager = false,
}: {
  card: Pick<Card, 'code' | 'name' | 'rarity'>
  className?: string
  eager?: boolean
}) {
  const version = useVersionId()
  const rarePrimary = rareCardArt(version, card.code, card.rarity)
  const rareFallback = rareCardArtDirect(version, card.code, card.rarity)
  const catArt = catalogArt(version, card.code)

  const primary = rarePrimary ?? (card.rarity !== 'NORMAL' ? catArt.proxy : undefined)
  const fallback = rareFallback ?? (card.rarity !== 'NORMAL' ? catArt.direct : undefined)
  const [stage, setStage] = useState<'primary' | 'fallback' | 'hidden'>('primary')

  if (!primary || stage === 'hidden') return null
  const src = stage === 'primary' ? primary : fallback
  if (!src) return null

  return (
    <img
      key={`${version}-${card.code}-${stage}`}
      src={src}
      alt={card.name}
      width={59}
      height={86}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => (s === 'primary' && fallback ? 'fallback' : 'hidden'))}
      className={`shrink-0 bg-[#230a0d] ${className}`}
    />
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

export function CardButton({ card, onPick, note, likely }: Props) {
  return (
    <button
      type="button"
      onClick={() => onPick(card.code)}
      className="vc-card-surface flex min-h-14 w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left transition-all duration-150 hover:border-[var(--vc-gold)] active:scale-[0.98]"
    >
      <CardArt card={card} className="h-11 w-8 rounded-[6px] border border-[var(--vc-border)] object-cover" />
      <CodeBadge card={card} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold leading-tight text-[var(--vc-text)]">{card.name}</span>
        {(note || likely) && (
          <span className="mt-0.5 block text-xs font-semibold text-[var(--vc-text-muted)]">{note ?? 'Mungkin kartu berikutnya'}</span>
        )}
      </span>
      <RarityTag rarity={card.rarity} />
    </button>
  )
}
