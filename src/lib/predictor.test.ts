import { describe, expect, it } from 'vitest'
import { DECK_IDS, SEQUENCE_LENGTH } from '@/data/sequences'
import { ENGINES } from '@/data'
import * as v3Data from '@/data/v3'
import { rareCardArt, rareCardArtDirect } from '@/lib/art'
import type { DeckId, Direction } from '@/types/sequence'
import {
  ALL_CARDS,
  CARDS,
  MIN_CARDS_TO_LOCK,
  DIRECTIONS,
  RADAR_RARITIES,
  advanceSlot,
  deckChances,
  findMatches,
  nextCandidates,
  nextDeckOf,
  normalizeCode,
  percent,
  rareRadar,
  resolve,
  searchCards,
  slotAt,
  upcoming,
} from './predictor'

const N = SEQUENCE_LENGTH
const TOTAL_SLOTS = DECK_IDS.length * N
const LOCK_CAP = 40

/**
 * Start points ("A12+" = deck A, position 12, forward; "A12-" = reverse) whose cyclic run is identical to another
 * deck/position/direction for the first LOCK_CAP cards, so they can never be locked from history alone.
 * Documented explicitly so a data change that creates/removes ambiguity fails this test.
 */
const AMBIGUOUS_STARTS: readonly string[] = []

interface LockResult {
  key: string
  deck: DeckId
  start: number
  direction: Direction
  needed: number | null
  sawMismatch: boolean
}

/** Feed the machine's real output (forward or reverse, crossing Deck A -> B -> C -> D -> A) one card at a time until it locks. */
function simulate(deck: DeckId, start: number, direction: Direction): LockResult {
  const key = `${deck}${start}${direction === 1 ? '+' : '-'}`
  const history: string[] = []
  for (let i = 0; i < LOCK_CAP; i++) {
    history.push(advanceSlot(deck, start, direction, i).code)
    const state = resolve(history)
    if (state.kind === 'mismatch') return { key, deck, start, direction, needed: null, sawMismatch: true }
    if (state.kind === 'locked') return { key, deck, start, direction, needed: history.length, sawMismatch: false }
  }
  return { key, deck, start, direction, needed: null, sawMismatch: false }
}

const quantile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]

describe('lock accuracy over every starting point (600-slot refill cycle A -> B -> C -> D -> A)', () => {
  const results = DECK_IDS.flatMap((deck) =>
    DIRECTIONS.flatMap((direction) => Array.from({ length: N }, (_, i) => simulate(deck, i + 1, direction))),
  )

  it('covers 4 decks x 150 starts x 2 directions', () => {
    expect(results).toHaveLength(DECK_IDS.length * N * 2)
    expect(DIRECTIONS).toEqual([1, -1])
    expect(DECK_IDS).toEqual(['A', 'B', 'C', 'D'])
  })

  it('never hits mismatch while feeding a true sequence', () => {
    expect(results.filter((r) => r.sawMismatch).map((r) => r.key)).toEqual([])
  })

  it('the documented ambiguous starts are exactly the ones that never lock', () => {
    expect(results.filter((r) => r.needed === null).map((r) => r.key)).toEqual([...AMBIGUOUS_STARTS])
  })

  it('locks to the right deck, direction, start, current and next position across refills', () => {
    const ambiguous = new Set(AMBIGUOUS_STARTS)
    for (const r of results) {
      if (ambiguous.has(r.key)) continue
      const history = Array.from({ length: r.needed as number }, (_, i) => advanceSlot(r.deck, r.start, r.direction, i).code)
      const state = resolve(history)
      if (state.kind !== 'locked') throw new Error(`${r.key} did not lock`)
      const curSlot = advanceSlot(r.deck, r.start, r.direction, history.length - 1)
      const nextSlot = advanceSlot(r.deck, r.start, r.direction, history.length)
      expect(state.match, r.key).toEqual({
        deck: curSlot.deck,
        direction: r.direction,
        startDeck: r.deck,
        startPosition: r.start,
        currentPosition: curSlot.position,
        nextDeck: nextSlot.deck,
        nextPosition: nextSlot.position,
      })
      expect(state.next, r.key).toBe(nextSlot)
    }
  })

  it('never locks earlier than MIN_CARDS_TO_LOCK and reports the cards-needed distribution', () => {
    const needed = results.filter((r) => r.needed !== null).map((r) => r.needed as number).sort((a, b) => a - b)
    expect(needed[0]).toBeGreaterThanOrEqual(MIN_CARDS_TO_LOCK)
    const histogram: Record<number, number> = {}
    for (const n of needed) histogram[n] = (histogram[n] ?? 0) + 1
    const stats = {
      min: needed[0],
      median: quantile(needed, 0.5),
      p90: quantile(needed, 0.9),
      max: needed[needed.length - 1],
      histogram,
    }
    console.log('CARDS-TO-LOCK', JSON.stringify(stats))
    expect(stats.max).toBeLessThanOrEqual(4)
  })
})

describe('a single card never locks', () => {
  it('MIN_CARDS_TO_LOCK is 2', () => {
    expect(MIN_CARDS_TO_LOCK).toBe(2)
  })

  it.each(Object.keys(CARDS))('resolve([%s]) is not locked', (code) => {
    expect(resolve([code]).kind).not.toBe('locked')
  })

  it('a once-only code keeps both directions open: the next card is either neighbour', () => {
    const onceOnly = Object.keys(CARDS).filter((code) => new Set(findMatches([code]).map((m) => `${m.deck}${m.currentPosition}`)).size === 1)
    expect(onceOnly).toContain('A061')
    for (const code of onceOnly) {
      const state = resolve([code])
      expect(state.kind, code).toBe('narrowing')
      if (state.kind !== 'narrowing') continue
      expect(state.matches.map((m) => m.direction).sort(), code).toEqual([-1, 1])
      const { deck, currentPosition } = state.matches[0]
      const neighbours = new Set([slotAt(deck, currentPosition + 1).code, slotAt(deck, currentPosition - 1).code])
      expect(new Set(state.candidates.map((c) => c.card.code)), code).toEqual(neighbours)
    }
  })
})

describe('cross-deck refill cycle (Deck A -> B -> C -> D -> A)', () => {
  it('nextDeckOf always cycles A -> B -> C -> D -> A', () => {
    expect(nextDeckOf('A')).toBe('B')
    expect(nextDeckOf('B')).toBe('C')
    expect(nextDeckOf('C')).toBe('D')
    expect(nextDeckOf('D')).toBe('A')
  })

  it('locks on [A149, A150] and refills into Deck B #1', () => {
    const history = [slotAt('A', 149).code, slotAt('A', 150).code]
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind !== 'locked') return
    expect(state.match).toEqual({
      deck: 'A',
      direction: 1,
      startDeck: 'A',
      startPosition: 149,
      currentPosition: 150,
      nextDeck: 'B',
      nextPosition: 1,
    })
    expect(state.next).toBe(slotAt('B', 1))
  })

  it('locks on [D149, D150] and refills back into Deck A #1', () => {
    const history = [slotAt('D', 149).code, slotAt('D', 150).code, slotAt('A', 1).code]
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind !== 'locked') return
    expect(state.match).toEqual({
      deck: 'A',
      direction: 1,
      startDeck: 'D',
      startPosition: 149,
      currentPosition: 1,
      nextDeck: 'A',
      nextPosition: 2,
    })
    expect(state.next).toBe(slotAt('A', 2))
  })

  it('a history spanning A149, A150, B1, B2 transitions deck from A to B', () => {
    const history = [slotAt('A', 149).code, slotAt('A', 150).code, slotAt('B', 1).code, slotAt('B', 2).code]
    const matches = findMatches(history)
    expect(matches).toContainEqual({
      deck: 'B',
      direction: 1,
      startDeck: 'A',
      startPosition: 149,
      currentPosition: 2,
      nextDeck: 'B',
      nextPosition: 3,
    })
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind === 'locked') {
      expect(state.match.startDeck).toBe('A')
      expect(state.match.deck).toBe('B')
      expect(state.match.currentPosition).toBe(2)
    }
  })

  it('slotAt crosses deck boundaries both ways', () => {
    expect(slotAt('A', 151)).toBe(slotAt('B', 1))
    expect(slotAt('B', 151)).toBe(slotAt('C', 1))
    expect(slotAt('C', 151)).toBe(slotAt('D', 1))
    expect(slotAt('D', 151)).toBe(slotAt('A', 1))
    expect(slotAt('A', 0)).toBe(slotAt('D', 150))
    expect(slotAt('A', -1)).toBe(slotAt('D', 149))
    expect(slotAt('B', 0)).toBe(slotAt('A', 150))
  })

  it('rareRadar from deck A #149 scans across refill decks with accurate distance', () => {
    const targets = rareRadar('A', 149)
    expect(targets.length).toBeGreaterThan(0)
    expect(targets.some((t) => t.wrappedAround)).toBe(true)
    for (const t of targets) {
      expect(t.distance).toBeGreaterThanOrEqual(1)
      expect(t.distance).toBeLessThanOrEqual(TOTAL_SLOTS)
      expect(t.slot).toBe(slotAt('A', 149 + t.distance))
      expect(t.wrappedAround).toBe(149 + t.distance > N)
    }
  })

  it('rareRadar returns the nearest occurrence per rarity across the 600-slot refill ring', () => {
    for (const deck of DECK_IDS) {
      for (const pos of [1, 75, 149, 150]) {
        const targets = rareRadar(deck, pos)
        const rarities = targets.map((t) => t.slot.rarity)
        expect(new Set(rarities).size).toBe(rarities.length)
        expect(rarities.every((r) => r !== 'NORMAL')).toBe(true)
        const order = rarities.map((r) => RADAR_RARITIES.indexOf(r))
        expect(order).toEqual([...order].sort((a, b) => a - b))
        for (const t of targets) {
          for (let d = 1; d < t.distance; d++) expect(slotAt(deck, pos + d).rarity).not.toBe(t.slot.rarity)
        }
      }
    }
    expect(RADAR_RARITIES).toEqual(['ULTRA', 'GOLD', 'ILLUSTRATION', 'SILVER', 'BRONZE'])
  })

  it('rareRadar finds ULTRA (Siegfried A061) directly in Deck C and via refill from Deck A/B', () => {
    const c = rareRadar('C', 1).find((t) => t.slot.rarity === 'ULTRA')
    expect(c?.slot.code).toBe('A061')
    expect(c?.slot.deck).toBe('C')
    expect(c?.wrappedAround).toBe(false)

    const b = rareRadar('B', 140).find((t) => t.slot.rarity === 'ULTRA')
    expect(b?.slot.code).toBe('A061')
    expect(b?.slot.deck).toBe('C')
    expect(b?.distance).toBe(10 + 57)
    expect(b?.wrappedAround).toBe(true)
  })
})

describe('reverse machines (#150 -> #1) still refill A -> B -> C -> D -> A', () => {
  it('locks on [A2, A1] going backwards and refills into Deck B #150', () => {
    const history = [slotAt('A', 2).code, slotAt('A', 1).code]
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind !== 'locked') return
    expect(state.match).toEqual({
      deck: 'A',
      direction: -1,
      startDeck: 'A',
      startPosition: 2,
      currentPosition: 1,
      nextDeck: 'B',
      nextPosition: 150,
    })
    expect(state.next).toBe(slotAt('B', 150))
  })

  it('the same cards read in the other order lock forward instead', () => {
    const forward = resolve([slotAt('B', 40).code, slotAt('B', 41).code, slotAt('B', 42).code])
    const reverse = resolve([slotAt('B', 42).code, slotAt('B', 41).code, slotAt('B', 40).code])
    expect(forward.kind === 'locked' && forward.match.direction).toBe(1)
    expect(reverse.kind === 'locked' && reverse.match.direction).toBe(-1)
  })

  it('upcoming and rareRadar walk backwards inside a deck and refill forward to Deck D from C', () => {
    expect(upcoming('C', 2, 3, -1)).toEqual([slotAt('C', 1), slotAt('D', 150), slotAt('D', 149)])
    for (const t of rareRadar('C', 2, -1)) {
      expect(t.slot).toBe(advanceSlot('C', 2, -1, t.distance))
      expect(t.wrappedAround).toBe(2 - t.distance < 1)
      for (let d = 1; d < t.distance; d++) expect(advanceSlot('C', 2, -1, d).rarity).not.toBe(t.slot.rarity)
    }
  })
})

describe('mismatch and empty', () => {
  it('empty history', () => {
    expect(resolve([]).kind).toBe('empty')
    expect(findMatches([])).toEqual([])
  })

  it('A061, A061 is impossible', () => {
    expect(resolve(['A061', 'A061']).kind).toBe('mismatch')
  })

  it('a locked history plus a wrong next card mismatches', () => {
    const history = [slotAt('A', 10).code, slotAt('A', 11).code, slotAt('A', 12).code]
    expect(resolve(history).kind).toBe('locked')
    const expectedNext = slotAt('A', 13).code
    const wrong = ALL_CARDS.find((c) => {
      if (c.code === expectedNext) return false
      return findMatches([...history, c.code]).length === 0
    })
    expect(wrong).toBeDefined()
    expect(resolve([...history, wrong!.code]).kind).toBe('mismatch')
    expect(resolve([...history, expectedNext]).kind).toBe('locked')
  })
})

describe('nextCandidates', () => {
  it('after [M036] candidates equal the set of next slots and slot counts sum to matches', () => {
    const matches = findMatches(['M036'])
    expect(matches.length).toBeGreaterThan(1)
    const candidates = nextCandidates(matches)
    expect(new Set(candidates.map((c) => c.card.code))).toEqual(new Set(matches.map((m) => slotAt(m.nextDeck, m.nextPosition).code)))
    expect(candidates.reduce((sum, c) => sum + c.slots.length, 0)).toBe(matches.length)
    for (const c of candidates) {
      for (const s of c.slots) expect(slotAt(s.deck, s.position).code).toBe(c.card.code)
    }
    const counts = candidates.map((c) => c.slots.length)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
  })

  it('resolve([M036]) is narrowing with the same candidates', () => {
    const state = resolve(['M036'])
    expect(state.kind).toBe('narrowing')
    if (state.kind === 'narrowing') expect(state.candidates).toEqual(nextCandidates(findMatches(['M036'])))
  })
})

describe('upcoming', () => {
  it('returns n slots starting at pos+1', () => {
    const slots = upcoming('B', 10, 5)
    expect(slots.map((s) => s.position)).toEqual([11, 12, 13, 14, 15])
    expect(slots.every((s) => s.deck === 'B')).toBe(true)
  })

  it('refills into next deck past 150 (A -> B, D -> A)', () => {
    const ab = upcoming('A', 149, 4)
    expect(ab.map((s) => `${s.deck}${s.position}`)).toEqual(['A150', 'B1', 'B2', 'B3'])
    const da = upcoming('D', 150, 2)
    expect(da.map((s) => `${s.deck}${s.position}`)).toEqual(['A1', 'A2'])
  })

  it('returns [] for 0', () => {
    expect(upcoming('A', 5, 0)).toEqual([])
  })
})

describe('normalizeCode', () => {
  it.each([
    ['m36', 'M036'],
    ['M036', 'M036'],
    ['A11pak', 'A011PAK'],
    ['a7e', 'A007E'],
    ['A007E', 'A007E'],
    ['s 7', 'S007'],
    ['  a061 ', 'A061'],
    ['panda', null],
    ['', null],
    ['x12', null],
  ])('%j -> %j', (input, expected) => {
    expect(normalizeCode(input)).toBe(expected)
  })
})

describe('searchCards', () => {
  it('exact code first', () => {
    expect(searchCards('M036')[0].code).toBe('M036')
    expect(searchCards('m36')[0].code).toBe('M036')
  })

  it('"panda" finds both A011 and A011PAK', () => {
    const codes = searchCards('panda').map((c) => c.code)
    expect(codes).toContain('A011')
    expect(codes).toContain('A011PAK')
  })

  it('alias Orca finds A045 Killer Whale', () => {
    const top = searchCards('Orca')[0]
    expect(top.code).toBe('A045')
    expect(top.name).toBe('Killer Whale')
  })

  it('tolerates typos in names (Feel for Battle)', () => {
    expect(searchCards('Feel of Battle').map((c) => c.name)).toContain('Feel for Battle')
    expect(searchCards('feel for batle').map((c) => c.name)).toContain('Feel for Battle')
  })

  it('finds White Rhinoceros by its correct word prefix', () => {
    expect(searchCards('Rhinoceros').map((c) => c.name)).toContain('White Rhinoceros')
  })

  it('tolerates a typo in a non-first word ("Rhinocerous")', () => {
    expect(searchCards('Rhinocerous').map((c) => c.name)).toContain('White Rhinoceros')
  })

  it('prefer moves a preferred code to the top', () => {
    const plain = searchCards('panda')
    expect(plain.length).toBeGreaterThan(1)
    const last = plain[plain.length - 1].code
    expect(plain[0].code).not.toBe(last)
    expect(searchCards('panda', new Set([last]))[0].code).toBe(last)
  })

  it('respects limit and returns [] for gibberish', () => {
    expect(searchCards('a', new Set(), 3).length).toBeLessThanOrEqual(3)
    expect(searchCards('zzzzqqqq')).toEqual([])
    expect(searchCards('')).toEqual([])
  })
})

describe('deckChances', () => {
  it('splits the chance by how many matching positions each deck has', () => {
    const matches = findMatches(['A068'])
    const chances = deckChances(matches)
    expect(chances.map((c) => c.deck)).toEqual(['A', 'B', 'C', 'D'])
    expect(chances.reduce((sum, c) => sum + c.count, 0)).toBe(matches.length)
    expect(chances.reduce((sum, c) => sum + c.chance, 0)).toBeCloseTo(1)
    for (const c of chances) expect(c.chance).toBeCloseTo(c.count / matches.length)
  })

  it('gives every deck 0 when nothing matches', () => {
    expect(deckChances([]).every((c) => c.count === 0 && c.chance === 0)).toBe(true)
  })

  it('formats percentages without hiding small but real chances', () => {
    expect(percent(0)).toBe('0%')
    expect(percent(0.004)).toBe('<1%')
    expect(percent(0.125)).toBe('13%')
    expect(percent(1)).toBe('100%')
  })
})

describe('Ver. 3 engine & data integrity', () => {
  const v3 = ENGINES.v3!
  const V3_N = v3.SEQUENCE_LENGTH

  it('has 4 decks x 150 cards, sequential positions, and 81 unique cards with 1-to-1 code mapping', () => {
    expect(v3.DECK_IDS).toEqual(['A', 'B', 'C', 'D'])
    expect(V3_N).toBe(150)
    expect(v3.ALL_CARDS).toHaveLength(81)
    expect(v3Data.CARD_CATALOG).toHaveLength(81)
    const codeName = new Map<string, string>()
    const codeRarity = new Map<string, string>()
    for (const d of v3.DECK_IDS) {
      const seq = v3.DECK_SEQUENCES[d]
      expect(seq).toHaveLength(150)
      seq.forEach((slot, idx) => {
        expect(slot.position).toBe(idx + 1)
        expect(slot.code in v3.CARDS).toBe(true)
        if (codeName.has(slot.code)) {
          expect(codeName.get(slot.code)).toBe(slot.name)
          expect(codeRarity.get(slot.code)).toBe(slot.rarity)
        }
        codeName.set(slot.code, slot.name)
        codeRarity.set(slot.code, slot.rarity)
      })
    }
  })

  it('has 5 Gold featured cards, 18 Silver, 54 Bronze, and no Ultra or PAK', () => {
    expect(v3.AVAILABLE_RARITIES).toEqual(['GOLD', 'SILVER', 'BRONZE'])
    expect(v3.FEATURED).toHaveLength(5)
    expect(v3.FEATURED.every((f) => f.card.rarity === 'GOLD')).toBe(true)
    const allSlots = v3.DECK_IDS.flatMap((d) => v3.DECK_SEQUENCES[d])
    expect(allSlots.filter((s) => s.rarity === 'GOLD')).toHaveLength(5)
    expect(allSlots.filter((s) => s.rarity === 'SILVER')).toHaveLength(18)
    expect(allSlots.filter((s) => s.rarity === 'BRONZE')).toHaveLength(54)
    expect(allSlots.filter((s) => s.rarity === 'NORMAL')).toHaveLength(523)
    expect(v3.slotAt('A', 144)).toMatchObject({ code: 'M022', name: 'Black Hole', rarity: 'SILVER' })
    expect(v3.slotAt('A', 137)).toMatchObject({ code: 'A008', name: 'Blue, the Young Shark', rarity: 'BRONZE' })
  })

  it('locks accurately across all 1,200 starting points (4 decks x 150 starts x 2 directions, cross-deck refill)', () => {
    const histogram: Record<number, number> = {}
    let maxNeeded = 0
    for (const deck of v3.DECK_IDS) {
      for (const direction of DIRECTIONS) {
        for (let start = 1; start <= V3_N; start++) {
          const history: string[] = []
          let locked = false
          for (let i = 0; i < LOCK_CAP; i++) {
            history.push(v3.advanceSlot(deck, start, direction, i).code)
            const st = v3.resolve(history)
            expect(st.kind, `${deck}${start}${direction === 1 ? '+' : '-'}`).not.toBe('mismatch')
            if (st.kind === 'locked') {
              const cur = v3.advanceSlot(deck, start, direction, history.length - 1)
              const next = v3.advanceSlot(deck, start, direction, history.length)
              expect(st.match).toEqual({
                deck: cur.deck,
                direction,
                startDeck: deck,
                startPosition: start,
                currentPosition: cur.position,
                nextDeck: next.deck,
                nextPosition: next.position,
              })
              expect(st.next).toBe(next)
              histogram[history.length] = (histogram[history.length] ?? 0) + 1
              if (history.length > maxNeeded) maxNeeded = history.length
              locked = true
              break
            }
          }
          expect(locked, `${deck}${start}${direction}`).toBe(true)
        }
      }
    }
    console.log('V3 CARDS-TO-LOCK', JSON.stringify({ max: maxNeeded, histogram }))
    expect(maxNeeded).toBeLessThanOrEqual(4)
  })

  it('handles Ver. 3 cross-deck refills (A#150 -> B#1 and reverse D#1 -> A#150), aliases, and Special Ops Leo (A007E)', () => {
    const fwd = v3.resolve([v3.slotAt('A', 149).code, v3.slotAt('A', 150).code])
    expect(fwd.kind === 'locked' && fwd.next).toBe(v3.slotAt('B', 1))
    const rev = v3.resolve([v3.slotAt('D', 2).code, v3.slotAt('D', 1).code])
    expect(rev.kind === 'locked' && rev.next).toBe(v3.slotAt('A', 150))

    expect(v3.searchCards('a7e')[0].code).toBe('A007E')
    expect(v3.searchCards('a7e')[0].name).toBe('Special Ops Leo')
    expect(v3.searchCards('Blue Shark')[0].code).toBe('A008')
    expect(v3.searchCards('Florida Bark Scopion')[0].name).toBe('Florida Bark Scorpion')
    expect(v3.searchCards('Sprit Gaia')[0].name).toBe('Spirit of Gaia')
    expect(v3.locate('A007E')).toEqual([{ deck: 'C', position: 118 }])
  })
})

describe('official rare card artwork mapping (rareCardArt)', () => {
  it('resolves proxy and direct URLs for all 31 Ver. 4 rare cards and returns undefined for NORMAL', () => {
    const v4Rares = ALL_CARDS.filter((c) => c.rarity !== 'NORMAL')
    expect(v4Rares).toHaveLength(31)
    for (const c of v4Rares) {
      expect(rareCardArt('v4', c.code, c.rarity)).toBe(`/card-art/v4/${c.code.toLowerCase()}.jpg`)
      expect(rareCardArtDirect('v4', c.code, c.rarity)).toBe(`https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/v4/${c.code.toLowerCase()}.jpg`)
    }
    expect(rareCardArt('v4', 'M036', 'NORMAL')).toBeUndefined()
  })

  it('resolves all 28 Ver. 3 rare cards including shared v4 Miracles and s047e.jpg', () => {
    const v3Rares = ENGINES.v3!.ALL_CARDS.filter((c) => c.rarity !== 'NORMAL')
    expect(v3Rares).toHaveLength(28)
    for (const c of v3Rares) {
      expect(rareCardArt('v3', c.code, c.rarity)).toMatch(/^\/card-art\/v[34]\/[a-z0-9]+\.jpg$/)
    }
    expect(rareCardArt('v3', 'S047', 'SILVER')).toBe('/card-art/v3/s047e.jpg')
    expect(rareCardArt('v3', 'M022', 'SILVER')).toBe('/card-art/v4/m022.jpg')
    expect(rareCardArt('v3', 'A007E', 'GOLD')).toBe('/card-art/v3/a007e.jpg')
    expect(rareCardArt('v3', 'A034', 'NORMAL')).toBeUndefined()
  })
})
