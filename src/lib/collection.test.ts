import { describe, expect, it } from 'vitest'
import { ENGINES } from '@/data'
import { catalogArt, catalogFor, collectionStats, sameName, trackerCode } from './collection'

describe('official catalog', () => {
  it('has the official card counts per version', () => {
    expect(catalogFor('v4')).toHaveLength(84)
    expect(catalogFor('v3')).toHaveLength(81)
    expect(catalogFor('v5')).toHaveLength(0)
    for (const v of ['v3', 'v4'] as const) {
      const codes = catalogFor(v).map((c) => c.code)
      expect(new Set(codes).size, v).toBe(codes.length)
    }
  })

  it('maps every catalog card to a card the machine dispenses', () => {
    for (const v of ['v3', 'v4'] as const) {
      const engine = ENGINES[v]!
      for (const card of catalogFor(v)) {
        const code = trackerCode(card, engine)
        expect(code, `${v} ${card.code} ${card.name}`).toBeDefined()
        if (code !== card.code) expect(sameName(engine.CARDS[code!].name)).toBe(sameName(card.name))
        expect(engine.locate(code!).length, `${v} ${card.code}`).toBeGreaterThan(0)
      }
    }
  })

  it('matches Ver. 3 cards whose sequence code differs from the official code by name', () => {
    const v3 = ENGINES.v3!
    const byCode = (code: string) => catalogFor('v3').find((c) => c.code === code)!
    expect(trackerCode(byCode('M046'), v3)).toBe('M022')
    expect(trackerCode(byCode('S047E'), v3)).toBe('S047')
    expect(trackerCode(byCode('A007E'), v3)).toBe('A007E')
  })

  it('builds image paths inside the version folder', () => {
    expect(catalogArt('v3', 'M046').proxy).toBe('/card-art/v3/m046.jpg')
    expect(catalogArt('v4', 'A011PAK').direct).toBe('https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/v4/a011pak.jpg')
  })
})

describe('collectionStats', () => {
  it('counts owned and missing cards, overall and per category', () => {
    const catalog = catalogFor('v4')
    const owned = new Set(['A061', 'S007', 'M001', 'ZZZ999'])
    const s = collectionStats(catalog, owned)
    expect(s.total).toBe(84)
    expect(s.owned).toBe(3)
    expect(s.missing).toBe(81)
    expect(s.byCategory.ANIMAL).toEqual({ owned: 1, total: 43 })
    expect(s.byCategory.STRONG).toEqual({ owned: 1, total: 23 })
    expect(s.byCategory.MIRACLE).toEqual({ owned: 1, total: 18 })
  })

  it('reports a complete set', () => {
    const catalog = catalogFor('v3')
    const s = collectionStats(catalog, new Set(catalog.map((c) => c.code)))
    expect(s.missing).toBe(0)
    expect(s.owned).toBe(81)
  })
})
