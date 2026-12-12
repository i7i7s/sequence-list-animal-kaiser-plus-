import { describe, expect, it } from 'vitest'
import { DECK_IDS, SEQUENCE_LENGTH } from '@/data/sequences'
import { ENGINES } from '@/data'
import * as v3Data from '@/data/v3'
import type { DeckId, Direction } from '@/types/sequence'
import {
  ALL_CARDS,
  CARDS,
  MIN_CARDS_TO_LOCK,
  DIRECTIONS,
  RADAR_RARITIES,
  deckChances,
  findMatches,
  nextCandidates,
  normalizeCode,
  percent,
  rareRadar,
  resolve,
  searchCards,
  slotAt,
  upcoming,
} from './predictor'

const N = SEQUENCE_LENGTH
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

const wrap = (p: number) => ((((p - 1) % N) + N) % N) + 1

/** Feed the machine's real output (forward or reverse) one card at a time until it locks. */
function simulate(deck: DeckId, start: number, direction: Direction): LockResult {
  const key = `${deck}${start}${direction === 1 ? '+' : '-'}`
  const history: string[] = []
  for (let i = 0; i < LOCK_CAP; i++) {
    history.push(slotAt(deck, start + direction * i).code)
    const state = resolve(history)
    if (state.kind === 'mismatch') return { key, deck, start, direction, needed: null, sawMismatch: true }
    if (state.kind === 'locked') return { key, deck, start, direction, needed: history.length, sawMismatch: false }
  }
  return { key, deck, start, direction, needed: null, sawMismatch: false }
}

const quantile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]

describe('lock accuracy over every starting point', () => {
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

  it('locks to the right deck, direction, start, current and next position', () => {
    const ambiguous = new Set(AMBIGUOUS_STARTS)
    for (const r of results) {
      if (ambiguous.has(r.key)) continue
      const history = Array.from({ length: r.needed as number }, (_, i) => slotAt(r.deck, r.start + r.direction * i).code)
      const state = resolve(history)
      if (state.kind !== 'locked') throw new Error(`${r.key} did not lock`)
      const currentPosition = wrap(r.start + r.direction * (history.length - 1))
      expect(state.match, r.key).toEqual({
        deck: r.deck,
        direction: r.direction,
        startPosition: r.start,
        currentPosition,
        nextPosition: wrap(currentPosition + r.direction),
      })
      expect(state.next, r.key).toBe(slotAt(r.deck, currentPosition + r.direction))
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
    expect(stats.max).toBeLessThanOrEqual(LOCK_CAP)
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

describe('wrap-around #150 -> #1', () => {
  it('locks on [A149, A150] and predicts #1', () => {
    const history = [slotAt('A', 149).code, slotAt('A', 150).code]
    expect(findMatches(history).filter((m) => m.deck === 'A' && m.startPosition === 149)).toHaveLength(1)
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind !== 'locked') return
    expect(state.match).toEqual({ deck: 'A', direction: 1, startPosition: 149, currentPosition: 150, nextPosition: 1 })
    expect(state.next).toBe(slotAt('A', 1))
  })

  it('a history spanning 149,150,1,2 matches with startPosition 149', () => {
    const history = [149, 150, 1, 2].map((p) => slotAt('A', p).code)
    const matches = findMatches(history)
    expect(matches).toContainEqual({ deck: 'A', direction: 1, startPosition: 149, currentPosition: 2, nextPosition: 3 })
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind === 'locked') expect(state.match.startPosition).toBe(149)
  })

  it('slotAt wraps both ways', () => {
    expect(slotAt('A', 151)).toBe(slotAt('A', 1))
    expect(slotAt('A', 0)).toBe(slotAt('A', 150))
    expect(slotAt('A', -1)).toBe(slotAt('A', 149))
    expect(slotAt('B', 1).position).toBe(1)
    expect(slotAt('B', 150).position).toBe(150)
  })

  it('rareRadar from deck A #149 reports wrapped targets with correct distance', () => {
    const targets = rareRadar('A', 149)
    expect(targets.length).toBeGreaterThan(0)
    expect(targets.some((t) => t.wrappedAround)).toBe(true)
    for (const t of targets) {
      expect(t.distance).toBeGreaterThanOrEqual(1)
      expect(t.distance).toBeLessThanOrEqual(N)
      expect(t.slot).toBe(slotAt('A', 149 + t.distance))
      expect(t.wrappedAround).toBe(149 + t.distance > N)
      if (t.wrappedAround) expect(t.slot.position).toBe(149 + t.distance - N)
    }
  })

  it('rareRadar returns the nearest occurrence per rarity, at most one each, in rarity order', () => {
    for (const deck of DECK_IDS) {
      for (const pos of [1, 75, 149, 150]) {
        const targets = rareRadar(deck, pos)
        const rarities = targets.map((t) => t.slot.rarity)
        expect(new Set(rarities).size).toBe(rarities.length)
        expect(rarities.every((r) => r !== 'NORMAL')).toBe(true)
        const order = rarities.map((r) => RADAR_RARITIES.indexOf(r))
        expect(order).toEqual([...order].sort((a, b) => a - b))
        for (const t of targets) {
          // nothing of the same rarity is closer
          for (let d = 1; d < t.distance; d++) expect(slotAt(deck, pos + d).rarity).not.toBe(t.slot.rarity)
        }
      }
    }
    expect(RADAR_RARITIES).toEqual(['ULTRA', 'GOLD', 'ILLUSTRATION', 'SILVER', 'BRONZE'])
  })

  it('deck C has an ULTRA (Siegfried A061) and deck A has none', () => {
    const c = rareRadar('C', 1).find((t) => t.slot.rarity === 'ULTRA')
    expect(c?.slot.code).toBe('A061')
    expect(c?.slot.deck).toBe('C')
    expect(rareRadar('A', 1).some((t) => t.slot.rarity === 'ULTRA')).toBe(false)
    expect(rareRadar('C', 149)[0].slot.rarity).toBe('ULTRA')
  })
})

describe('reverse machines (#150 -> #1)', () => {
  it('locks on [A2, A1] going backwards and predicts #150', () => {
    const history = [slotAt('A', 2).code, slotAt('A', 1).code]
    const state = resolve(history)
    expect(state.kind).toBe('locked')
    if (state.kind !== 'locked') return
    expect(state.match).toEqual({ deck: 'A', direction: -1, startPosition: 2, currentPosition: 1, nextPosition: 150 })
    expect(state.next).toBe(slotAt('A', 150))
  })

  it('the same cards read in the other order lock forward instead', () => {
    const forward = resolve([slotAt('B', 40).code, slotAt('B', 41).code, slotAt('B', 42).code])
    const reverse = resolve([slotAt('B', 42).code, slotAt('B', 41).code, slotAt('B', 40).code])
    expect(forward.kind === 'locked' && forward.match.direction).toBe(1)
    expect(reverse.kind === 'locked' && reverse.match.direction).toBe(-1)
  })

  it('upcoming and rareRadar walk backwards and flag the #1 -> #150 wrap', () => {
    expect(upcoming('C', 2, 3, -1)).toEqual([slotAt('C', 1), slotAt('C', 150), slotAt('C', 149)])
    for (const t of rareRadar('C', 2, -1)) {
      expect(t.slot).toBe(slotAt('C', 2 - t.distance))
      expect(t.wrappedAround).toBe(2 - t.distance < 1)
      for (let d = 1; d < t.distance; d++) expect(slotAt('C', 2 - d).rarity).not.toBe(t.slot.rarity)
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
    expect(new Set(candidates.map((c) => c.card.code))).toEqual(new Set(matches.map((m) => slotAt(m.deck, m.nextPosition).code)))
    expect(candidates.reduce((sum, c) => sum + c.slots.length, 0)).toBe(matches.length)
    for (const c of candidates) {
      for (const s of c.slots) expect(slotAt(s.deck, s.position).code).toBe(c.card.code)
    }
    // sorted by slot count descending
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

  it('wraps past 150', () => {
    expect(upcoming('A', 149, 4).map((s) => s.position)).toEqual([150, 1, 2, 3])
    expect(upcoming('D', 150, 2).map((s) => s.position)).toEqual([1, 2])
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

  it('locks accurately across all 1,200 starting points (4 decks x 150 starts x 2 directions)', () => {
    const v3Wrap = (p: number) => ((((p - 1) % V3_N) + V3_N) % V3_N) + 1
    const histogram: Record<number, number> = {}
    let maxNeeded = 0
    for (const deck of v3.DECK_IDS) {
      for (const direction of DIRECTIONS) {
        for (let start = 1; start <= V3_N; start++) {
          const history: string[] = []
          let locked = false
          for (let i = 0; i < LOCK_CAP; i++) {
            history.push(v3.slotAt(deck, start + direction * i).code)
            const st = v3.resolve(history)
            expect(st.kind, `${deck}${start}${direction === 1 ? '+' : '-'}`).not.toBe('mismatch')
            if (st.kind === 'locked') {
              const cur = v3Wrap(start + direction * (history.length - 1))
              expect(st.match).toEqual({ deck, direction, startPosition: start, currentPosition: cur, nextPosition: v3Wrap(cur + direction) })
              expect(st.next).toBe(v3.slotAt(deck, cur + direction))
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

  it('handles Ver. 3 wrap-around (#150 -> #1 and #1 -> #150), search aliases, and Special Ops Leo (A007E)', () => {
    const fwd = v3.resolve([v3.slotAt('A', 149).code, v3.slotAt('A', 150).code])
    expect(fwd.kind === 'locked' && fwd.match.nextPosition).toBe(1)
    const rev = v3.resolve([v3.slotAt('D', 2).code, v3.slotAt('D', 1).code])
    expect(rev.kind === 'locked' && rev.match.nextPosition).toBe(150)

    expect(v3.searchCards('a7e')[0].code).toBe('A007E')
    expect(v3.searchCards('a7e')[0].name).toBe('Special Ops Leo')
    expect(v3.searchCards('Blue Shark')[0].code).toBe('A008')
    expect(v3.searchCards('Florida Bark Scopion')[0].name).toBe('Florida Bark Scorpion')
    expect(v3.searchCards('Sprit Gaia')[0].name).toBe('Spirit of Gaia')
    expect(v3.locate('A007E')).toEqual([{ deck: 'C', position: 118 }])
  })
})
