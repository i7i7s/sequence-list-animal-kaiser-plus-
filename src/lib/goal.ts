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
  /** True jika melewati batas isi ulang ke deck berikutnya (misalnya Deck A #150 -> Deck B #1). */
  wrappedAround: boolean
}

export type GoalStatus =
  | { kind: 'hit'; pick: Pick }
  /** Incaran tidak ada di sisa deck aktif ini; `elsewhere` dan `refill` menunjuk deck berikutnya yang punya kartu itu. */
  | { kind: 'missing'; elsewhere: Spot[]; refill?: Pick }

/** Pabrik logika kartu incaran untuk satu mesin versi tertentu. */
export function createGoalEngine(predictor: PredictorEngine) {
  const { SEQUENCE_LENGTH, TOTAL_SLOTS, DECK_IDS, CARDS, advanceSlot, slotAt } = predictor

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

  /** Daftar kartu ke depan searah mesin sepanjang `steps` langkah mengikuti siklus isi ulang antar deck. */
  function ahead(deck: DeckId, currentPosition: number, direction: Direction, steps = SEQUENCE_LENGTH): Pick[] {
    const seen = new Set<string>()
    const out: Pick[] = []
    for (let distance = 1; distance <= steps; distance++) {
      const raw = currentPosition + direction * distance
      const slot = advanceSlot(deck, currentPosition, direction, distance)
      const key = `${slot.deck}:${slot.code}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ slot, distance, wrappedAround: raw > SEQUENCE_LENGTH || raw < 1 })
    }
    return out
  }

  /**
   * Kartu langka terbaik di mesin ini: utamakan sisa kartu di deck aktif sekarang dulu,
   * lalu baru kartu setelah isi ulang ke deck berikutnya jika deck ini hampir habis.
   */
  function bestPicks(deck: DeckId, currentPosition: number, direction: Direction, limit = 4): Pick[] {
    const remainingInDeck = direction === 1 ? SEQUENCE_LENGTH - currentPosition : currentPosition - 1
    const inDeck = remainingInDeck > 0 ? ahead(deck, currentPosition, direction, remainingInDeck).filter((p) => p.slot.rarity !== 'NORMAL') : []
    inDeck.sort((a, b) => RARITY_RANK[b.slot.rarity] - RARITY_RANK[a.slot.rarity] || a.distance - b.distance)
    if (inDeck.length >= limit) return inDeck.slice(0, limit)
    const seenCodes = new Set(inDeck.map((p) => `${p.slot.deck}:${p.slot.code}`))
    const afterRefill = ahead(deck, currentPosition, direction, SEQUENCE_LENGTH)
      .filter((p) => p.wrappedAround && p.slot.rarity !== 'NORMAL' && !seenCodes.has(`${p.slot.deck}:${p.slot.code}`))
      .sort((a, b) => RARITY_RANK[b.slot.rarity] - RARITY_RANK[a.slot.rarity] || a.distance - b.distance)
    return [...inDeck, ...afterRefill].slice(0, limit)
  }

  /** Seberapa jauh incaran dari posisi mesin sekarang (cek sisa deck aktif dulu, lalu lintas isi ulang Deck A -> B -> C -> D -> A). */
  function goalStatus(goal: Goal, deck: DeckId, currentPosition: number, direction: Direction): GoalStatus {
    if (goal.kind === 'best') {
      const [top] = bestPicks(deck, currentPosition, direction, 1)
      return top ? { kind: 'hit', pick: top } : { kind: 'missing', elsewhere: [] }
    }
    const match = (s: SequenceSlot) => (goal.kind === 'card' ? s.code === goal.code : s.rarity === goal.rarity)
    const remainingInDeck = direction === 1 ? SEQUENCE_LENGTH - currentPosition : currentPosition - 1
    const inDeckHit = remainingInDeck > 0 ? ahead(deck, currentPosition, direction, remainingInDeck).find((p) => match(p.slot)) : undefined
    if (inDeckHit) return { kind: 'hit', pick: inDeckHit }

    // Cari lintas siklus isi ulang penuh (Deck A -> B -> C -> D -> A, 600 kartu).
    let refill: Pick | undefined
    for (let distance = remainingInDeck + 1; distance <= TOTAL_SLOTS; distance++) {
      const slot = advanceSlot(deck, currentPosition, direction, distance)
      if (match(slot)) {
        refill = { slot, distance, wrappedAround: true }
        break
      }
    }

    // Jika incaran berupa kelangkaan (misalnya Ultra/Gold/Silver) dan ditemukan setelah isi ulang, langsung laporkan jarak isi ulangnya.
    if (goal.kind === 'rarity') {
      return refill ? { kind: 'hit', pick: refill } : { kind: 'missing', elsewhere: [] }
    }

    // Jika incaran kartu spesifik ada di deck ini tapi baru saja lewat, laporkan jarak satu siklus penuh ke depan.
    const inThisDeck = locate(goal.code).some((s) => s.deck === deck)
    if (inThisDeck && refill) {
      return { kind: 'hit', pick: refill }
    }

    return { kind: 'missing', elsewhere: locate(goal.code).filter((s) => s.deck !== deck), refill }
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
