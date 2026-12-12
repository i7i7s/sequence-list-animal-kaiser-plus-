import * as v4 from '@/data/sequences'
import type { CardRarity, DeckId, Direction, SequenceSlot } from '@/types/sequence'
import { RARITY } from './look'
import { RADAR_RARITIES, createPredictor, type Card, type PredictorEngine } from './predictor'

/**
 * Yang diincar pemain:
 * best   = kartu terbaik apa pun di mesin ini (default),
 * rarity = kartu terdekat dengan kelangkaan tertentu,
 * card   = satu kartu tertentu.
 */
export type Goal = { kind: 'best' } | { kind: 'rarity'; rarity: CardRarity } | { kind: 'card'; code: string }

export const DEFAULT_GOAL: Goal = { kind: 'best' }

/** Makin besar makin berharga. */
export const RARITY_RANK: Record<CardRarity, number> = { ULTRA: 5, GOLD: 4, ILLUSTRATION: 3, SILVER: 2, BRONZE: 1, NORMAL: 0 }

export interface Spot {
  deck: DeckId
  position: number
}

export interface Pick {
  slot: SequenceSlot
  /** Koin lagi sampai kartu ini keluar (1 = kartu berikutnya). */
  distance: number
  wrappedAround: boolean
}

export type GoalStatus =
  | { kind: 'hit'; pick: Pick }
  /** Incaran tidak ada di deck ini. `elsewhere` = deck lain yang punya kartu itu (kosong untuk kelangkaan). */
  | { kind: 'missing'; elsewhere: Spot[] }

/** Pabrik logika kartu incaran untuk satu mesin versi tertentu. */
export function createGoalEngine(predictor: PredictorEngine) {
  const { SEQUENCE_LENGTH, DECK_IDS, CARDS, slotAt } = predictor

  function isGoal(v: unknown): v is Goal {
    if (typeof v !== 'object' || v === null) return false
    const g = v as Record<string, unknown>
    if (g.kind === 'best') return true
    if (g.kind === 'rarity') return RADAR_RARITIES.includes(g.rarity as CardRarity)
    if (g.kind === 'card') return typeof g.code === 'string' && g.code in CARDS
    return false
  }

  /** Semua tempat sebuah kartu berada di daftar urutan. */
  function locate(code: string): Spot[] {
    const out: Spot[] = []
    for (const deck of DECK_IDS) {
      for (let p = 1; p <= SEQUENCE_LENGTH; p++) if (slotAt(deck, p).code === code) out.push({ deck, position: p })
    }
    return out
  }

  /** Hadiah utama yang ditampilkan di dashboard: Ultra, Gold, dan Illustration (PAK), urut dari yang paling langka. */
  const FEATURED: readonly { card: Card; spots: Spot[] }[] = Object.values(CARDS)
    .filter((c) => RARITY_RANK[c.rarity] >= RARITY_RANK.ILLUSTRATION)
    .map((card) => ({ card, spots: locate(card.code) }))
    .filter((f) => f.spots.length > 0)
    .sort((a, b) => RARITY_RANK[b.card.rarity] - RARITY_RANK[a.card.rarity] || a.spots[0].deck.localeCompare(b.spots[0].deck) || a.spots[0].position - b.spots[0].position)

  /** Satu putaran ke depan searah mesin; tiap kartu hanya diambil kemunculan terdekatnya. */
  function ahead(deck: DeckId, currentPosition: number, direction: Direction): Pick[] {
    const seen = new Set<string>()
    const out: Pick[] = []
    for (let distance = 1; distance < SEQUENCE_LENGTH; distance++) {
      const raw = currentPosition + direction * distance
      const slot = slotAt(deck, raw)
      if (seen.has(slot.code)) continue
      seen.add(slot.code)
      out.push({ slot, distance, wrappedAround: raw > SEQUENCE_LENGTH || raw < 1 })
    }
    return out
  }

  /** Kartu langka terbaik di mesin ini: paling langka dulu, lalu yang paling dekat. */
  function bestPicks(deck: DeckId, currentPosition: number, direction: Direction, limit = 4): Pick[] {
    return ahead(deck, currentPosition, direction)
      .filter((p) => p.slot.rarity !== 'NORMAL')
      .sort((a, b) => RARITY_RANK[b.slot.rarity] - RARITY_RANK[a.slot.rarity] || a.distance - b.distance)
      .slice(0, limit)
  }

  /** Seberapa jauh incaran dari posisi mesin sekarang, atau di deck mana incaran itu berada. */
  function goalStatus(goal: Goal, deck: DeckId, currentPosition: number, direction: Direction): GoalStatus {
    if (goal.kind === 'best') {
      const [top] = bestPicks(deck, currentPosition, direction, 1)
      return top ? { kind: 'hit', pick: top } : { kind: 'missing', elsewhere: [] }
    }
    const match = (s: SequenceSlot) => (goal.kind === 'card' ? s.code === goal.code : s.rarity === goal.rarity)
    const hit = ahead(deck, currentPosition, direction).find((p) => match(p.slot))
    if (hit) return { kind: 'hit', pick: hit }
    // Kartu tepat di posisi sekarang baru saja keluar; putaran berikutnya baru satu putaran penuh lagi.
    if (match(slotAt(deck, currentPosition))) {
      return { kind: 'hit', pick: { slot: slotAt(deck, currentPosition), distance: SEQUENCE_LENGTH, wrappedAround: true } }
    }
    return { kind: 'missing', elsewhere: goal.kind === 'card' ? locate(goal.code).filter((s) => s.deck !== deck) : [] }
  }

  /** Deck yang punya incaran ini (semua deck untuk "terbaik"). */
  function goalDecks(goal: Goal): Set<DeckId> {
    if (goal.kind === 'best') return new Set(DECK_IDS)
    if (goal.kind === 'card') return new Set(locate(goal.code).map((s) => s.deck))
    return new Set(DECK_IDS.filter((d) => Array.from({ length: SEQUENCE_LENGTH }, (_, i) => slotAt(d, i + 1)).some((s) => s.rarity === goal.rarity)))
  }

  /** Nama incaran untuk ditampilkan. */
  function goalLabel(goal: Goal): string {
    if (goal.kind === 'best') return 'kartu terbaik'
    if (goal.kind === 'card') return CARDS[goal.code]?.name ?? goal.code
    return RARITY[goal.rarity].label
  }

  /** Apakah slot ini yang sedang diincar. Untuk "terbaik", yang ditandai hanya kartu terbaik saat ini (`bestCode`). */
  function isGoalSlot(goal: Goal, slot: SequenceSlot, bestCode: string | undefined): boolean {
    if (goal.kind === 'best') return slot.code === bestCode
    if (goal.kind === 'card') return slot.code === goal.code
    return slot.rarity === goal.rarity
  }

  return {
    locate,
    FEATURED,
    bestPicks,
    goalStatus,
    goalDecks,
    goalLabel,
    isGoalSlot,
    isGoal,
  }
}

export type GoalEngine = ReturnType<typeof createGoalEngine>

// Ekspor bawaan Ver. 4 untuk kompatibilitas tes dan impor langsung.
const defaultGoal = createGoalEngine(createPredictor(v4))
export const { locate, FEATURED, bestPicks, goalStatus, goalDecks, goalLabel, isGoalSlot, isGoal } = defaultGoal
