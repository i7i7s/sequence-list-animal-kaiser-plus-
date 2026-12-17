import { describe, expect, it } from 'vitest'
import { ENGINES } from '@/data'
import { rareCardArt, rareCardArtDirect, resolveCardArt } from '@/lib/art'
import { VERSIONS } from '@/lib/version'
import {
  V3_DUAL_CODE_MAP,
  catalogArt,
  catalogFor,
  collectionStats,
  fullCatalogFor,
  sameName,
  trackerCode,
  type CatalogCard,
} from './collection'

describe('multi-era official catalog', () => {
  it('has exact verified Bandai counts across all 21 versions', () => {
    const expectedCounts: Record<string, number> = {
      v1: 78,
      v2: 79,
      v3: 81,
      v4: 84,
      v5: 77,
      v6: 80,
      c1: 78,
      c2: 79,
      c3: 81,
      c4: 80,
      c5: 77,
      c6: 80,
      e1: 83,
      e2: 81,
      e3: 79,
      e4: 80,
      e5: 82,
      e6: 82,
      e7: 86,
      e8: 86,
      e8dx: 83,
    }

    expect(VERSIONS).toHaveLength(21)
    for (const v of VERSIONS) {
      const cards = catalogFor(v.id)
      expect(cards.length, `version ${v.id} exact count`).toBe(expectedCounts[v.id])
      const codes = cards.map((c) => c.code)
      expect(new Set(codes).size, `unique codes in ${v.id}`).toBe(codes.length)
      expect(cards.some((c) => c.category === 'ANIMAL'), `${v.id} animals`).toBe(true)
      expect(cards.some((c) => c.category === 'STRONG'), `${v.id} strongs`).toBe(true)
      expect(cards.some((c) => c.category === 'MIRACLE'), `${v.id} miracles`).toBe(true)
    }
  })

  it('enforces exact verified rosters and excludes wrong-version fighters in V5, V6, Klasik, and Evolution', () => {
    const hasCard = (ver: Parameters<typeof catalogFor>[0], targetName: string) =>
      catalogFor(ver).some((c) => sameName(c.name) === sameName(targetName))
    const byCode = (ver: Parameters<typeof catalogFor>[0], code: string) =>
      catalogFor(ver).find((c) => c.code === code)

    // AK+ Ver. 5 SG & Klasik Ver. 5 (Scorch Ultra; NO Atlas / Siegfried / Special Ops Leo; Lion is A001)
    for (const v of ['v5', 'c5'] as const) {
      expect(hasCard(v, 'Scorch')).toBe(true)
      expect(hasCard(v, 'Vrede')).toBe(true)
      expect(hasCard(v, 'King Cobra')).toBe(true)
      expect(byCode(v, 'A001')?.name).toBe('Lion')
      expect(hasCard(v, 'Atlas')).toBe(false)
      expect(hasCard(v, 'Siegfried')).toBe(false)
      expect(hasCard(v, 'Special Ops Leo')).toBe(false)
    }

    // AK+ Ver. 6 & Klasik Ver. 6 (Atlas Ultra; NO Siegfried / Scorch / Master Leo / Death Scorch)
    for (const v of ['v6', 'c6'] as const) {
      expect(hasCard(v, 'Atlas')).toBe(true)
      expect(hasCard(v, 'Yokozuna')).toBe(true)
      expect(hasCard(v, 'Vrede')).toBe(true)
      expect(hasCard(v, 'Red Scorpion')).toBe(true)
      expect(hasCard(v, 'Siegfried')).toBe(false)
      expect(hasCard(v, 'Scorch')).toBe(false)
      expect(hasCard(v, 'Master Leo')).toBe(false)
      expect(hasCard(v, 'Death Scorch')).toBe(false)
    }

    // Klasik Ver. 1 & Evolution 1-5 spot checks
    expect(hasCard('c1', 'Lion')).toBe(true)
    expect(hasCard('c3', 'Florida Bark Scorpion')).toBe(true)
    expect(hasCard('e1', 'Galleon')).toBe(true)
    expect(hasCard('e2', 'Master Blue')).toBe(true)
    expect(hasCard('e2', 'Bateleur')).toBe(false)
    expect(hasCard('e3', 'Kaiser Coral')).toBe(true)
    expect(hasCard('e4', 'Mecha Lion')).toBe(true)
    expect(byCode('e4', 'A157E')?.name).toBe('Regulus, Scorch Jr.')
    expect(hasCard('e5', 'Joker')).toBe(true)
    expect(byCode('e5', 'A157E')?.name).toBe('Regulus, Scorch Jr.')
    expect(byCode('e5', 'S124E')).toMatchObject({ name: 'Forbidden Power', rarity: 'GOLD' })
    expect(byCode('e5', 'M139E')).toMatchObject({ name: 'Alien Egg Gold', rarity: 'GOLD' })
    expect(hasCard('e5', 'Anaconda')).toBe(false)

    // Evolution 6
    expect(byCode('e6', 'A166E')?.name).toBe('Emperor Vertus')
    expect(byCode('e6', 'A167E')?.name).toBe('Master Apollo')
    for (const vs of ['VS01', 'VS02', 'VS03', 'VS04', 'VS05', 'VS06', 'VS07']) {
      expect(byCode('e6', vs)).toBeDefined()
    }
    expect(byCode('e6', 'S133E')).toMatchObject({ name: 'Destructive Desire', rarity: 'GOLD' })
    expect(byCode('e6', 'M148E')).toMatchObject({ name: 'Alien Egg Gold', rarity: 'GOLD' })
    expect(hasCard('e6', 'Mecha Lion-Elite')).toBe(false)

    // Evolution 7
    expect(byCode('e7', 'A176E')?.name).toBe('Armageddon Vertus')
    expect(byCode('e7', 'A196E')?.name).toBe('Admiral Eraser')
    for (const kr of ['A177E', 'A178E', 'A179E', 'A180E', 'A181E', 'A182E', 'A183E']) {
      expect(byCode('e7', kr)).toBeDefined()
    }
    expect(byCode('e7', 'S136E')?.name).toBe('Kaiser Fighters')
    expect(byCode('e7', 'M155E')?.name).toBe('Alien Vault')
    expect(hasCard('e7', 'Galleon')).toBe(false)
    expect(hasCard('e7', 'Master Blue')).toBe(false)
    expect(hasCard('e7', 'Master Icarus')).toBe(false)
    expect(hasCard('e7', 'Master Jumbo')).toBe(false)

    // Evolution 8
    for (const top of ['A176E', 'A160E', 'A159E', 'A135E', 'A108E', 'A096E', 'A177E', 'A178E', 'A179E', 'A180E', 'A181E', 'A182E', 'A183E']) {
      expect(byCode('e8', top)).toBeDefined()
    }
    expect(byCode('e8', 'VS08')).toBeUndefined()
    expect(hasCard('e8', 'Siegfried')).toBe(false)

    // Evolution 8 DX
    for (let i = 8; i <= 20; i++) {
      expect(byCode('e8dx', `VS${String(i).padStart(2, '0')}`)).toBeDefined()
    }
    for (const vs of ['VS02', 'VS03', 'VS04']) {
      expect(byCode('e8dx', vs)).toBeDefined()
    }
    expect(byCode('e8dx', 'S136E')?.name).toBe('Kaiser Fighters')
    expect(byCode('e8dx', 'M155E')?.name).toBe('Alien Vault')
    expect(hasCard('e8dx', 'Armageddon Vertus')).toBe(false)
    expect(hasCard('e8dx', 'Siegfried')).toBe(false)
  })

  it('maps every Ver. 3 and Ver. 4 catalog card to a card the machine dispenses', () => {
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

  it('maps all 6 Ver. 3 dual print/sequence codes bidirectionally via trackerCode', () => {
    const v3Engine = ENGINES.v3!
    const v3Catalog = catalogFor('v3')
    const catalogAsEngine = {
      CARDS: Object.fromEntries(
        v3Catalog.map((c) => [
          c.code,
          { code: c.code, name: c.name, rarity: c.rarity ?? 'NORMAL', category: c.category },
        ]),
      ),
      ALL_CARDS: v3Catalog.map((c) => ({
        code: c.code,
        name: c.name,
        rarity: c.rarity ?? 'NORMAL',
        category: c.category,
      })),
    }

    const pairs: readonly [string, string][] = [
      ['M046', 'M022'],
      ['M047', 'M001'],
      ['M048', 'M017'],
      ['M049', 'M018'],
      ['M037', 'M013'],
      ['S047E', 'S047'],
    ]

    for (const [printCode, seqCode] of pairs) {
      expect(V3_DUAL_CODE_MAP[printCode]).toBe(seqCode)
      expect(V3_DUAL_CODE_MAP[seqCode]).toBe(printCode)
      expect(trackerCode({ code: printCode }, v3Engine)).toBe(seqCode)
      expect(trackerCode({ code: seqCode }, catalogAsEngine)).toBe(printCode)
    }

    const a007e = v3Catalog.find((c) => c.code === 'A007E')!
    expect(trackerCode(a007e, v3Engine)).toBe('A007E')
  })

  it('builds image paths inside the version folder and resolves universal multi-era art', () => {
    expect(catalogArt('v3', 'M046').proxy).toBe('/card-art/v3/m046.jpg')
    expect(catalogArt('v4', 'A011PAK').direct).toBe(
      'https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/v4/a011pak.jpg',
    )

    // Semua 322 kartu v1..v4 memiliki URL primary dan fallback Bandai Namco.
    for (const v of ['v1', 'v2', 'v3', 'v4'] as const) {
      for (const card of catalogFor(v)) {
        const art = resolveCardArt(card, v)
        expect(art.primary, `${v} ${card.code}`).toMatch(/^\/card-art\/v[1-4]\/[a-z0-9]+\.jpg$/)
        expect(art.fallback, `${v} ${card.code}`).toMatch(
          /^https:\/\/bandainamco-am\.co\.jp\/am\/vg\/akplus\/images\/cardlist\/v[1-4]\/[a-z0-9]+\.jpg$/,
        )
      }
    }

    // Kode urutan khusus Ver. 3
    expect(resolveCardArt({ code: 'S047' }, 'v3').primary).toBe('/card-art/v3/s047e.jpg')
    expect(resolveCardArt({ code: 'M022' }, 'v3').primary).toBe('/card-art/v3/m046.jpg')
    expect(resolveCardArt({ code: 'M013' }, 'v3').primary).toBe('/card-art/v3/m037.jpg')

    // Pencocokan nama lintas era ke pindaian resmi Bandai Namco (termasuk alias Zeke -> Siegfried)
    expect(resolveCardArt({ code: 'CUSTOM-1', name: 'Lion' }, 'c1').primary).toBe('/card-art/v2/a001.jpg')
    expect(resolveCardArt({ code: 'CUSTOM-2', name: 'Zeke' }, 'e4').primary).toBe('/card-art/v4/a061.jpg')
    expect(resolveCardArt({ code: 'A011PAK', name: 'Giant Panda (PAK)', artVersion: 'v4', artCode: 'A011PAK' }, 'v4').primary).toBe(
      '/card-art/v4/a011pak.jpg',
    )

    // Bos eksklusif Klasik dan Evolution memakai pindaian Fandom asli meski ada placeholder artCode lain
    const masterLeoArt = resolveCardArt(
      { code: 'C6-ML', name: 'Master Leo', artVersion: 'v3', artCode: 'A007E' },
      'c6',
    )
    expect(masterLeoArt.primary).toContain('static.wikia.nocookie.net/animalkaiser/images/')
    expect(masterLeoArt.primary).not.toContain('/revision/')

    const vertusArt = resolveCardArt(
      { code: 'E8-AV', name: 'Armageddon Vertus', artVersion: 'v4', artCode: 'A045' },
      'e8',
    )
    expect(vertusArt.primary?.toLowerCase()).toContain('armageddon_vertus')

    // Kartu custom baru yang belum punya foto mengembalikan objek kosong untuk wajah SVG
    expect(resolveCardArt({ code: 'SG999', name: 'Mystery Changi Beast' }, 'v5')).toEqual({})

    // Kompatibilitas Three.js rareCardArt
    expect(rareCardArt('v4', 'A061', 'ULTRA')).toBe('/card-art/v4/a061.jpg')
    expect(rareCardArtDirect('v4', 'A061', 'ULTRA')).toBe(
      'https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/v4/a061.jpg',
    )
    expect(rareCardArt('v4', 'A013', 'NORMAL')).toBeUndefined()
  })
})

describe('fullCatalogFor & collectionStats', () => {
  it('merges custom field cards without duplicating official codes', () => {
    const base = catalogFor('v5')
    const custom: CatalogCard[] = [
      { code: 'sg01', name: 'Changi Boss Lion', category: 'ANIMAL', rarity: 'ULTRA' },
      { code: base[0].code, name: 'Duplicate Official Code', category: 'ANIMAL' },
    ]
    const merged = fullCatalogFor('v5', custom)
    expect(merged).toHaveLength(base.length + 1)
    const added = merged.find((c) => c.code === 'SG01')
    expect(added).toBeDefined()
    expect(added?.isCustom).toBe(true)
  })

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
