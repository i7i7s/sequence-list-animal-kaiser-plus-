import * as v4 from '@/data/sequences'
import type { CandidateMatch, CardCategory, CardRarity, DeckId, Direction, RareRadarTarget, SequenceData, SequenceSlot } from '@/types/sequence'

/** Kartu fisik, dikenali dari kode di pojoknya (A011 dan A011PAK dianggap kartu berbeda). */
export interface Card {
  code: string
  name: string
  category: CardCategory
  rarity: CardRarity
  aliases: string[]
}

export interface NextCandidate {
  card: Card
  /** Posisi kartu ini di tiap kemungkinan (deck + nomor 1..N + arah mesin). */
  slots: { deck: DeckId; position: number; direction: Direction }[]
}

export type TrackerState =
  | { kind: 'empty' }
  | { kind: 'narrowing'; matches: CandidateMatch[]; candidates: NextCandidate[] }
  | { kind: 'locked'; match: CandidateMatch; next: SequenceSlot }
  | { kind: 'mismatch' }

/** Satu kartu langka bisa muncul hanya sekali di seluruh deck, jadi kunci baru diberikan setelah 2 kartu. */
export const MIN_CARDS_TO_LOCK = 2
export const RADAR_RARITIES: readonly CardRarity[] = ['ULTRA', 'GOLD', 'ILLUSTRATION', 'SILVER', 'BRONZE']

/** Mesin bisa mengeluarkan kartu maju (Deck A #1 -> B -> C -> D -> A) atau mundur; keduanya selalu dicoba. */
export const DIRECTIONS: readonly Direction[] = [1, -1]

/** Persen bulat untuk ditampilkan; peluang kecil tapi ada tetap tampil "<1%", bukan "0%". */
export function percent(chance: number): string {
  if (chance <= 0) return '0%'
  if (chance < 0.01) return '<1%'
  return `${Math.round(chance * 100)}%`
}

// ---------------------------------------------------------------------------
// Pencarian kartu lewat kode, nama, atau alias (termasuk salah ketik dari daftar)
// ---------------------------------------------------------------------------

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** "m36" -> "M036", "a11pak" -> "A011PAK", "a7e" -> "A007E". Null jika bukan pola kode. */
export function normalizeCode(q: string): string | null {
  const m = /^([asm])\s*0*(\d{1,3})\s*(pak|[a-z])?$/i.exec(q.trim())
  return m ? `${m[1].toUpperCase()}${m[2].padStart(3, '0')}${m[3] ? m[3].toUpperCase() : ''}` : null
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

/** Skor kecocokan; makin kecil makin cocok, Infinity berarti tidak cocok. */
function score(card: Card, q: string): number {
  const code = normalizeCode(q)
  if (code && (code === card.code || card.aliases.some((a) => a.toUpperCase() === code))) return 0
  const nq = norm(q)
  if (!nq) return Infinity
  if (card.code.toLowerCase().startsWith(nq) || card.aliases.some((a) => a.toLowerCase().startsWith(nq))) return 1
  let best = Infinity
  for (const text of [card.name, ...card.aliases]) {
    const nt = norm(text)
    const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    if (nt.startsWith(nq)) best = Math.min(best, 2)
    else if (words.some((w) => w.startsWith(nq))) best = Math.min(best, 3)
    else if (nt.includes(nq)) best = Math.min(best, 4)
    else if (nq.length >= 4) {
      // Salah ketik: bandingkan dengan awalan nama, juga awalan tiap kata ("rhinocerous" -> "White Rhinoceros").
      const d = Math.min(...[nt, ...words].map((t) => editDistance(nq, t.slice(0, nq.length))))
      if (d <= (nq.length >= 7 ? 2 : 1)) best = Math.min(best, 5 + d)
    }
  }
  return best
}

/** Pabrik mesin pencocokan dan pencarian untuk satu versi Animal Kaiser Plus+. */
export function createPredictor(data: SequenceData) {
  const { SEQUENCE_LENGTH, DECK_IDS, CARD_CATALOG, DECK_SEQUENCES } = data
  const N = SEQUENCE_LENGTH
  const TOTAL_SLOTS = DECK_IDS.length * N
  const deckIndex = new Map<DeckId, number>(DECK_IDS.map((d, i) => [d, i]))

  const aliasByName = new Map(CARD_CATALOG.map((c) => [c.name, c.aliases]))

  const CARDS: Readonly<Record<string, Card>> = Object.fromEntries(
    DECK_IDS.flatMap((d) => DECK_SEQUENCES[d]).map((s) => [
      s.code,
      { code: s.code, name: s.name, category: s.category, rarity: s.rarity, aliases: aliasByName.get(s.name) ?? [] },
    ]),
  )

  const ALL_CARDS: readonly Card[] = Object.values(CARDS).sort((a, b) => a.code.localeCompare(b.code))

  const presentRarities = new Set(ALL_CARDS.map((c) => c.rarity))
  const AVAILABLE_RARITIES: readonly CardRarity[] = RADAR_RARITIES.filter((r) => presentRarities.has(r))

  /** Deck berikutnya saat isi ulang selalu berurutan maju: A -> B -> C -> D -> A (baik arah normal maupun kebalik). */
  function nextDeckOf(deck: DeckId): DeckId {
    const idx = deckIndex.get(deck) ?? 0
    return DECK_IDS[(idx + 1) % DECK_IDS.length]
  }

  /**
   * Maju `steps` langkah dari `(deck, position)` searah mesin (`1` = 1..150, `-1` = 150..1).
   * Saat satu deck habis (#150 pada arah normal, atau #1 pada arah kebalik), isi ulang selalu lanjut ke deck berikutnya: A -> B -> C -> D -> A.
   */
  function advanceSlot(deck: DeckId, position: number, direction: Direction, steps: number): SequenceSlot {
    const startDeckIdx = deckIndex.get(deck) ?? 0
    const offsetInDeck = direction === 1 ? position - 1 : N - position
    const total = offsetInDeck + steps
    const deckOffset = Math.floor(total / N)
    const posInDeck = ((total % N) + N) % N
    const targetDeck = DECK_IDS[(((startDeckIdx + deckOffset) % DECK_IDS.length) + DECK_IDS.length) % DECK_IDS.length]
    const targetPos = direction === 1 ? posInDeck + 1 : N - posInDeck
    return DECK_SEQUENCES[targetDeck][targetPos - 1]
  }

  /**
   * Posisi 1-based mengikuti siklus isi ulang maju (Deck A #150 -> Deck B #1 -> ... -> Deck D #150 -> Deck A #1).
   * Untuk pergerakan searah mesin (termasuk arah kebalik `150 -> 1` yang tetap lanjut ke deck berikutnya), gunakan `advanceSlot`.
   */
  function slotAt(deck: DeckId, position: number): SequenceSlot {
    const base = (deckIndex.get(deck) ?? 0) * N
    const globalIdx = (((base + position - 1) % TOTAL_SLOTS) + TOTAL_SLOTS) % TOTAL_SLOTS
    const d = DECK_IDS[Math.floor(globalIdx / N)]
    return DECK_SEQUENCES[d][globalIdx % N]
  }

  /**
   * Semua kemungkinan (deck awal + posisi awal + arah) di mana urutan kartu yang dicatat cocok,
   * termasuk yang melintasi pergantian deck saat isi ulang (A -> B -> C -> D -> A).
   */
  function findMatches(history: readonly string[]): CandidateMatch[] {
    if (history.length === 0) return []
    const out: CandidateMatch[] = []
    for (const startDeck of DECK_IDS) {
      for (const direction of DIRECTIONS) {
        for (let start = 1; start <= N; start++) {
          if (history.every((code, i) => advanceSlot(startDeck, start, direction, i).code === code)) {
            const cur = advanceSlot(startDeck, start, direction, history.length - 1)
            const next = advanceSlot(startDeck, start, direction, history.length)
            out.push({
              deck: cur.deck,
              direction,
              startDeck,
              startPosition: start,
              currentPosition: cur.position,
              nextDeck: next.deck,
              nextPosition: next.position,
            })
          }
        }
      }
    }
    return out
  }

  /** Kartu yang mungkin keluar berikutnya, dikelompokkan per kode. Urut: yang paling banyak posisinya dulu. */
  function nextCandidates(matches: readonly CandidateMatch[]): NextCandidate[] {
    const byCode = new Map<string, NextCandidate>()
    for (const m of matches) {
      const slot = slotAt(m.nextDeck, m.nextPosition)
      const entry = byCode.get(slot.code) ?? { card: CARDS[slot.code], slots: [] }
      entry.slots.push({ deck: slot.deck, position: slot.position, direction: m.direction })
      byCode.set(slot.code, entry)
    }
    return [...byCode.values()].sort((a, b) => b.slots.length - a.slots.length || a.card.code.localeCompare(b.card.code))
  }

  /**
   * Peluang mesin ada di tiap deck, dengan anggapan semua posisi yang cocok sama mungkinnya.
   * Urutan deck tetap sesuai DECK_IDS supaya tampilannya tidak melompat-lompat.
   */
  function deckChances(matches: readonly CandidateMatch[]): { deck: DeckId; count: number; chance: number }[] {
    return DECK_IDS.map((deck) => {
      const count = matches.filter((m) => m.deck === deck).length
      return { deck, count, chance: matches.length ? count / matches.length : 0 }
    })
  }

  function resolve(history: readonly string[]): TrackerState {
    if (history.length === 0) return { kind: 'empty' }
    const matches = findMatches(history)
    if (matches.length === 0) return { kind: 'mismatch' }
    if (matches.length === 1 && history.length >= MIN_CARDS_TO_LOCK) {
      const match = matches[0]
      return { kind: 'locked', match, next: slotAt(match.nextDeck, match.nextPosition) }
    }
    return { kind: 'narrowing', matches, candidates: nextCandidates(matches) }
  }

  /**
   * Jarak koin (1 = kartu berikutnya) ke kemunculan terdekat tiap kelangkaan searah mesin,
   * mengikuti siklus isi ulang Deck A -> B -> C -> D -> A (maksimal satu siklus penuh 600 kartu).
   */
  function rareRadar(deck: DeckId, currentPosition: number, direction: Direction = 1): RareRadarTarget[] {
    const found = new Map<CardRarity, RareRadarTarget>()
    for (let distance = 1; distance <= TOTAL_SLOTS; distance++) {
      const slot = advanceSlot(deck, currentPosition, direction, distance)
      const wrappedAround = direction === 1 ? currentPosition + distance > N : currentPosition - distance < 1
      if (slot.rarity !== 'NORMAL' && !found.has(slot.rarity)) {
        found.set(slot.rarity, { slot, distance, wrappedAround })
      }
      if (found.size === AVAILABLE_RARITIES.length) break
    }
    return RADAR_RARITIES.flatMap((r) => found.get(r) ?? [])
  }

  /** Kartu-kartu setelah `currentPosition`, searah mesin, termasuk lanjut ke deck berikutnya saat isi ulang. */
  function upcoming(deck: DeckId, currentPosition: number, count: number, direction: Direction = 1): SequenceSlot[] {
    return Array.from({ length: count }, (_, i) => advanceSlot(deck, currentPosition, direction, i + 1))
  }

  /** Cari kartu. Kode di `prefer` (misalnya kandidat berikutnya) ditaruh paling atas. */
  function searchCards(query: string, prefer: ReadonlySet<string> = new Set(), limit = 8): Card[] {
    return ALL_CARDS.map((card) => ({ card, s: score(card, query) }))
      .filter((x) => x.s !== Infinity)
      .sort((a, b) => Number(prefer.has(b.card.code)) - Number(prefer.has(a.card.code)) || a.s - b.s || a.card.code.localeCompare(b.card.code))
      .slice(0, limit)
      .map((x) => x.card)
  }

  return {
    SEQUENCE_LENGTH,
    TOTAL_SLOTS,
    DECK_IDS,
    DECK_SEQUENCES,
    AVAILABLE_RARITIES,
    CARDS,
    ALL_CARDS,
    nextDeckOf,
    advanceSlot,
    slotAt,
    findMatches,
    nextCandidates,
    deckChances,
    resolve,
    rareRadar,
    upcoming,
    searchCards,
    normalizeCode,
  }
}

export type PredictorEngine = ReturnType<typeof createPredictor>

// Ekspor bawaan Ver. 4 untuk kompatibilitas tes dan impor langsung.
const defaultPredictor = createPredictor(v4)
export const {
  CARDS,
  ALL_CARDS,
  nextDeckOf,
  advanceSlot,
  slotAt,
  findMatches,
  nextCandidates,
  deckChances,
  resolve,
  rareRadar,
  upcoming,
  searchCards,
} = defaultPredictor
