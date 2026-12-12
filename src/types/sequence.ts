export type DeckId = 'A' | 'B' | 'C' | 'D'

export type CardRarity =
  | 'ULTRA'
  | 'GOLD'
  | 'ILLUSTRATION'
  | 'SILVER'
  | 'BRONZE'
  | 'NORMAL'

export type CardCategory = 'ANIMAL' | 'STRONG' | 'MIRACLE'

export interface CardCatalogEntry {
  /** Normalized canonical card name */
  name: string
  /** Official Bandai Namco card code (e.g. A061, A007E, S043, M052) */
  code: string
  /** Optional PAK code for Illustration variants (e.g. A011PAK) */
  pakCode?: string
  /** Card type category */
  category: CardCategory
  /** Search aliases & cleaned PDF typo variants */
  aliases: string[]
  /** Distinct rarities this card appears in across Decks A-D */
  rarities: CardRarity[]
}

export interface SequenceSlot {
  /** Deck identifier: A, B, C, or D */
  deck: DeckId
  /** 1-based sequence position (1..150) */
  position: number
  /** Normalized canonical card name */
  name: string
  /** Card rarity in this specific slot */
  rarity: CardRarity
  /** Official Bandai Namco card code for this specific slot */
  code: string
  /** Card category (ANIMAL / STRONG / MIRACLE) */
  category: CardCategory
  /** Original raw text from the source sequence list */
  rawPdfText: string
}

export type HopperMode = 'SINGLE_STREAM' | 'DUAL_ALTERNATING'

/** Arah mesin mengeluarkan kartu: 1 = maju (#1 ke #150), -1 = mundur (#150 ke #1). */
export type Direction = 1 | -1

export interface CandidateMatch {
  /** Deck of the LATEST observed card (currentPosition) */
  deck: DeckId
  /** Direction the machine walks through the decks (1 = A->B->C->D->A, -1 = D->C->B->A->D) */
  direction: Direction
  /** Deck of the FIRST observed card */
  startDeck: DeckId
  /** 1-based index of the FIRST observed card in startDeck */
  startPosition: number
  /** 1-based index of the LATEST observed card in deck */
  currentPosition: number
  /** Deck of the NEXT card to drop (advances to next deck on refill #150 -> #1) */
  nextDeck: DeckId
  /** 1-based index of the NEXT card to drop in nextDeck */
  nextPosition: number
}

export interface RareRadarTarget {
  slot: SequenceSlot
  /** Number of pulls/coins needed from currentPosition (1 = very next card!) */
  distance: number
  /** Whether reaching this target crosses a deck refill boundary (e.g. Deck A #150 -> Deck B #1) */
  wrappedAround: boolean
}

export interface SequenceData {
  readonly SEQUENCE_LENGTH: number
  readonly DECK_IDS: readonly DeckId[]
  readonly CARD_CATALOG: readonly CardCatalogEntry[]
  readonly DECK_SEQUENCES: Readonly<Record<DeckId, readonly SequenceSlot[]>>
}
