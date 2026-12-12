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

/** Mesin bisa mengeluarkan kartu maju (#1 ke #N) atau mundur (#N ke #1); keduanya selalu dicoba. */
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
  if (code === card.code) return 0
  const nq = norm(q)
  if (!nq) return Infinity
  if (card.code.toLowerCase().startsWith(nq)) return 1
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

  /** Bungkus nomor apa pun ke 1..N. */
  const wrap = (position: number) => ((((position - 1) % N) + N) % N) + 1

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

  /** Posisi 1-based dan bisa melewati N atau kurang dari 1; selalu dibungkus mod N. */
  function slotAt(deck: DeckId, position: number): SequenceSlot {
    return DECK_SEQUENCES[deck][wrap(position) - 1]
  }

  /**
   * Semua kemungkinan (deck + awal + arah) di mana urutan kartu yang dicatat cocok,
   * termasuk yang melewati batas #N/#1. Arah mesin tidak perlu dipilih: yang tidak cocok gugur sendiri.
   */
  function findMatches(history: readonly string[]): CandidateMatch[] {
    if (history.length === 0) return []
    const out: CandidateMatch[] = []
    for (const deck of DECK_IDS) {
      for (const direction of DIRECTIONS) {
        for (let start = 1; start <= N; start++) {
          if (history.every((code, i) => slotAt(deck, start + direction * i).code === code)) {
            const current = wrap(start + direction * (history.length - 1))
            out.push({ deck, direction, startPosition: start, currentPosition: current, nextPosition: wrap(current + direction) })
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
      const slot = slotAt(m.deck, m.nextPosition)
      const entry = byCode.get(slot.code) ?? { card: CARDS[slot.code], slots: [] }
      entry.slots.push({ deck: m.deck, position: m.nextPosition, direction: m.direction })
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
      return { kind: 'locked', match, next: slotAt(match.deck, match.nextPosition) }
    }
    return { kind: 'narrowing', matches, candidates: nextCandidates(matches) }
  }

  /** Jarak koin (1 = kartu berikutnya) ke kemunculan terdekat tiap kelangkaan, maksimal satu putaran penuh, searah mesin. */
  function rareRadar(deck: DeckId, currentPosition: number, direction: Direction = 1): RareRadarTarget[] {
    const found = new Map<CardRarity, RareRadarTarget>()
    for (let distance = 1; distance <= N; distance++) {
      const raw = currentPosition + direction * distance
      const slot = slotAt(deck, raw)
      if (slot.rarity !== 'NORMAL' && !found.has(slot.rarity)) {
        found.set(slot.rarity, { slot, distance, wrappedAround: raw > N || raw < 1 })
      }
    }
    return RADAR_RARITIES.flatMap((r) => found.get(r) ?? [])
  }

  /** Kartu-kartu setelah `currentPosition`, searah mesin. */
  function upcoming(deck: DeckId, currentPosition: number, count: number, direction: Direction = 1): SequenceSlot[] {
    return Array.from({ length: count }, (_, i) => slotAt(deck, currentPosition + direction * (i + 1)))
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
    DECK_IDS,
    DECK_SEQUENCES,
    AVAILABLE_RARITIES,
    CARDS,
    ALL_CARDS,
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
  slotAt,
  findMatches,
  nextCandidates,
  deckChances,
  resolve,
  rareRadar,
  upcoming,
  searchCards,
} = defaultPredictor
