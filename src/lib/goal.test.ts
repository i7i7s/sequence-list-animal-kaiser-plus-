import { describe, expect, it } from 'vitest'
import { DECK_IDS } from '@/data/sequences'
import { advanceSlot, slotAt } from './predictor'
import { FEATURED, RARITY_RANK, bestPicks, goalDecks, goalStatus, isGoal, locate } from './goal'

describe('locate', () => {
  it('finds Siegfried (A061) only in deck C at #57', () => {
    expect(locate('A061')).toEqual([{ deck: 'C', position: 57 }])
  })

  it('every spot really holds the card', () => {
    for (const f of FEATURED) for (const s of f.spots) expect(slotAt(s.deck, s.position).code).toBe(f.card.code)
  })
})

describe('FEATURED', () => {
  it('lists Ultra, Gold and PAK cards, rarest first', () => {
    expect(FEATURED.length).toBe(8)
    expect(FEATURED[0].card.code).toBe('A061')
    const ranks = FEATURED.map((f) => RARITY_RANK[f.card.rarity])
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a))
    expect(FEATURED.every((f) => RARITY_RANK[f.card.rarity] >= RARITY_RANK.ILLUSTRATION)).toBe(true)
  })
})

describe('bestPicks', () => {
  it('prioritizes remaining rare cards in the current deck by rarity then distance, then refill deck', () => {
    for (const deck of DECK_IDS) {
      for (const direction of [1, -1] as const) {
        const picks = bestPicks(deck, 75, direction, 10)
        expect(new Set(picks.map((p) => `${p.slot.deck}:${p.slot.code}`)).size).toBe(picks.length)
        for (const p of picks) expect(p.slot).toBe(advanceSlot(deck, 75, direction, p.distance))
        // Sisa kartu di deck aktif selalu muncul sebelum kartu hasil isi ulang
        const firstWrapped = picks.findIndex((p) => p.wrappedAround)
        if (firstWrapped !== -1) {
          expect(picks.slice(firstWrapped).every((p) => p.wrappedAround)).toBe(true)
        }
        const inDeck = firstWrapped === -1 ? picks : picks.slice(0, firstWrapped)
        for (let i = 1; i < inDeck.length; i++) {
          const a = inDeck[i - 1]
          const b = inDeck[i]
          const ra = RARITY_RANK[a.slot.rarity]
          const rb = RARITY_RANK[b.slot.rarity]
          expect(ra > rb || (ra === rb && a.distance <= b.distance)).toBe(true)
        }
      }
    }
  })

  it('puts Siegfried first in deck C', () => {
    expect(bestPicks('C', 1, 1)[0].slot.code).toBe('A061')
    expect(bestPicks('C', 1, 1)[0].distance).toBe(56)
    expect(bestPicks('C', 100, -1)[0].distance).toBe(43)
  })
})

describe('goalStatus', () => {
  it('counts coins to a chosen card in its own deck', () => {
    const s = goalStatus({ kind: 'card', code: 'A061' }, 'C', 50, 1)
    expect(s).toMatchObject({ kind: 'hit', pick: { distance: 7, wrappedAround: false } })
  })

  it('points to the other deck and calculates refill distance when chosen card is in another deck', () => {
    expect(goalStatus({ kind: 'card', code: 'A061' }, 'B', 50, 1)).toEqual({
      kind: 'missing',
      elsewhere: [{ deck: 'C', position: 57 }],
      refill: { slot: slotAt('C', 57), distance: 157, wrappedAround: true },
    })
  })

  it('finds a rarity goal across refill decks (Deck A -> B -> C)', () => {
    expect(goalStatus({ kind: 'rarity', rarity: 'ULTRA' }, 'A', 1, 1)).toEqual({
      kind: 'hit',
      pick: { slot: slotAt('C', 57), distance: 356, wrappedAround: true },
    })
  })

  it('a card that just came out is a full 600-card refill cycle away', () => {
    expect(goalStatus({ kind: 'card', code: 'A061' }, 'C', 57, 1)).toMatchObject({
      kind: 'hit',
      pick: { distance: 600, wrappedAround: true },
    })
  })

  it('best is the top pick', () => {
    const s = goalStatus({ kind: 'best' }, 'D', 10, -1)
    expect(s.kind === 'hit' && s.pick).toEqual(bestPicks('D', 10, -1, 1)[0])
  })
})

describe('goalDecks and isGoal', () => {
  it('knows which decks can give the goal', () => {
    expect([...goalDecks({ kind: 'card', code: 'A061' })]).toEqual(['C'])
    expect([...goalDecks({ kind: 'rarity', rarity: 'ULTRA' })]).toEqual(['C'])
    expect(goalDecks({ kind: 'best' }).size).toBe(4)
  })

  it('validates stored goals', () => {
    expect(isGoal({ kind: 'best' })).toBe(true)
    expect(isGoal({ kind: 'rarity', rarity: 'GOLD' })).toBe(true)
    expect(isGoal({ kind: 'rarity', rarity: 'NORMAL' })).toBe(false)
    expect(isGoal({ kind: 'card', code: 'A061' })).toBe(true)
    expect(isGoal({ kind: 'card', code: 'ZZZ' })).toBe(false)
    expect(isGoal('ULTRA')).toBe(false)
    expect(isGoal(null)).toBe(false)
  })
})
