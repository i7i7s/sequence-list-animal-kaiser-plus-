import { describe, expect, it } from 'vitest'
import { OFFICIAL_CATALOG } from '@/data/catalog'
import {
  GOLDEN_RULES,
  GTP_TAXONOMY,
  MIRACLE_TAXONOMY,
  RECOMMENDED_DECKS,
  STRONG_AURA_GUIDE,
  featuredDeckForVersion,
} from '@/data/recommendedDecks'
import {
  CUSTOM_DECKS_KEY,
  armMachineHuntGoal,
  autoMatchForAnimal,
  buildLabPool,
  evaluateDeckOwnership,
  evaluateDeckSynergy,
  filterLabPool,
  idealMiracleForGtp,
  locateDeckHuntSpots,
  locateSlotHuntSpot,
  readCustomDecks,
  readOwnedAcrossVersions,
  removeCustomDeck,
  saveCustomDeck,
} from '@/lib/deckBuilder'
import { VERSIONS } from '@/lib/version'
import { resolveCardArt } from '@/lib/art'
import { sameName } from '@/lib/collection'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
    dump: () => Object.fromEntries(data.entries()),
  }
}

describe('recommendedDecks database & anti-slop integrity', () => {
  it('memuat minimal 32 deck lengkap lintas 3 kategori termasuk 12 deck resmi Bandai', () => {
    expect(RECOMMENDED_DECKS.length).toBeGreaterThanOrEqual(32)
    const champions = RECOMMENDED_DECKS.filter((d) => d.group === 'champion')
    const bandai = RECOMMENDED_DECKS.filter((d) => d.group === 'bandai')
    const cross = RECOMMENDED_DECKS.filter((d) => d.group === 'cross')

    expect(champions.length).toBeGreaterThanOrEqual(8)
    expect(bandai).toHaveLength(12)
    expect(cross.length).toBeGreaterThanOrEqual(8)
  })

  it('memastikan setiap slot deck memakai gambar kartu asli: pindaian Bandai bernama sama atau arsip Wiki', () => {
    for (const deck of RECOMMENDED_DECKS) {
      for (const slot of [deck.animal, deck.strong, deck.miracle]) {
        const bandaiName = OFFICIAL_CATALOG[slot.artVersion]?.find((c) => c.code === slot.artCode)?.name ?? ''
        const sameCard = sameName(bandaiName) === sameName(slot.name.replace(/\(pak\)/gi, ''))
        expect(
          sameCard || Boolean(slot.externalImageUrl),
          `${slot.name} di deck ${deck.id} harus punya gambar kartu aslinya sendiri`,
        ).toBe(true)
        const art = resolveCardArt(slot)
        expect(art.primary, `URL gambar ${slot.name} di ${deck.id}`).toBeTruthy()
      }
    }

    const tarantula = RECOMMENDED_DECKS.find((d) => d.id === 'bandai-v3-starburst-tarantula')
    expect(tarantula?.miracle.code).toBe('M047')
    expect(tarantula?.miracle.artVersion).toBe('v3')
    expect(tarantula?.miracle.artCode).toBe('M047')
  })

  it('menyamakan statistik deck dengan kartu cetak asli Bandai', () => {
    const deck = (id: string) => RECOMMENDED_DECKS.find((d) => d.id === id)!
    const zeus = deck('bandai-v4-siegfried').strong
    expect(zeus.statBoost).toEqual({ g: 1, t: 5, p: 2 })
    expect(zeus.effectLabel).toContain('Burning Aura')
    expect(deck('bandai-v3-specops-leo').strong.statBoost).toEqual({ g: 5, t: 2, p: 1 })
    expect(deck('bandai-v2-hippo-larry').strong.statBoost).toEqual({ g: 4, t: 2, p: 2 })
    expect(deck('bandai-v2-hippo-larry').animal.gtp).toBe('T')
    expect(deck('bandai-v2-hippo-larry').miracle.effectLabel).toContain('Lucky Break')
    expect(deck('bandai-v2-joe-the-tiger').miracle.miracleType).toBe('Multi')
    expect(deck('bandai-v2-hippo-barry').miracle.miracleType).toBe('Speed')
    expect(deck('champ-king-cobra-venom').animal.gtp).toBe('P')
    expect(deck('champ-siegfried-all-t-burst').animal.effectLabel).toContain('STR 8000 / HP 7000')
  })

  it('menyediakan featuredDeckForVersion untuk seluruh 20 versi dari AK+ V1 hingga Evolution 8 DX', () => {
    for (const v of VERSIONS) {
      const deck = featuredDeckForVersion(v.id)
      expect(deck.animal.category).toBe('ANIMAL')
      expect(deck.strong.category).toBe('STRONG')
      expect(deck.miracle.category).toBe('MIRACLE')
    }
  })

  it('bebas dari karakter em dash dan istilah terlarang di seluruh data deck dan panduan G-T-P', () => {
    const serialized = JSON.stringify({
      RECOMMENDED_DECKS,
      GTP_TAXONOMY,
      MIRACLE_TAXONOMY,
      GOLDEN_RULES,
      STRONG_AURA_GUIDE,
    })
    const emDash = String.fromCharCode(0x2014)
    const bannedPhrase = ['goods', 'archive'].join(' ')
    expect(serialized.includes(emDash)).toBe(false)
    expect(serialized.toLowerCase().includes(bannedPhrase)).toBe(false)
  })
})

describe('G-T-P Golden Rule synergy engine', () => {
  it('memetakan aturan emas Power -> Heavy, Tech -> Speed, dan Guts -> Multi', () => {
    expect(idealMiracleForGtp('P')).toBe('Heavy')
    expect(idealMiracleForGtp('T')).toBe('Speed')
    expect(idealMiracleForGtp('G')).toBe('Multi')
  })

  it('memberi skor 100 (Perfect Match) untuk racikan yang memenuhi penuh aturan emas G-T-P', () => {
    const siegfriedDeck = RECOMMENDED_DECKS.find((d) => d.id === 'champ-siegfried-all-t-burst')!
    const evalTech = evaluateDeckSynergy(
      siegfriedDeck.animal,
      siegfriedDeck.strong,
      siegfriedDeck.miracle,
    )
    expect(evalTech.score).toBe(100)
    expect(evalTech.tier).toBe('Perfect Match')
    expect(evalTech.gtpMatch).toBe(true)
    expect(evalTech.miracleMatch).toBe(true)
    expect(evalTech.isCrossVersion).toBe(false)

    const sharkDeck = RECOMMENDED_DECKS.find((d) => d.id === 'bandai-v1-great-white-shark')!
    const evalPower = evaluateDeckSynergy(sharkDeck.animal, sharkDeck.strong, sharkDeck.miracle)
    expect(evalPower.score).toBe(100)
    expect(evalPower.tier).toBe('Perfect Match')

    const lionDeck = RECOMMENDED_DECKS.find((d) => d.id === 'bandai-v1-lion')!
    const evalGuts = evaluateDeckSynergy(lionDeck.animal, lionDeck.strong, lionDeck.miracle)
    expect(evalGuts.score).toBe(100)
    expect(evalGuts.tier).toBe('Perfect Match')
  })

  it('mendeteksi deck lintas versi dan menurunkan skor ketika Strong serta Miracle tidak selaras', () => {
    const crossDeck = RECOMMENDED_DECKS.find((d) => d.id === 'cross-gorilla-heavy-breaker')!
    const crossEval = evaluateDeckSynergy(crossDeck.animal, crossDeck.strong, crossDeck.miracle)
    expect(crossEval.isCrossVersion).toBe(true)
    expect(crossEval.versionsUsed).toEqual(['v3', 'v2', 'v4'])
    expect(crossEval.tier).toBe('Perfect Match')

    const eagle = RECOMMENDED_DECKS.find((d) => d.id === 'bandai-v1-bald-eagle')!.animal
    const ironBarrier = RECOMMENDED_DECKS.find((d) => d.id === 'champ-atlas-fortress')!.strong
    const giantMeteor = RECOMMENDED_DECKS.find((d) => d.id === 'bandai-v1-great-white-shark')!.miracle
    const mismatchEval = evaluateDeckSynergy(eagle, ironBarrier, giantMeteor)
    expect(mismatchEval.score).toBeLessThan(65)
    expect(mismatchEval.tier).toBe('Perlu Penyesuaian')
    expect(mismatchEval.gtpMatch).toBe(false)
    expect(mismatchEval.miracleMatch).toBe(false)
  })

  it('mencari pasangan Strong dan Miracle terbaik lewat autoMatchForAnimal termasuk saringan kartu milik sendiri', () => {
    const storage = createMemoryStorage({
      'ak4:owned': JSON.stringify(['A061', 'S048', 'M001']),
    })
    const pool = buildLabPool(storage)
    const ownedMap = readOwnedAcrossVersions(storage)
    const animals = filterLabPool(pool, {
      category: 'ANIMAL',
      onlyOwned: true,
      ownedByVersion: ownedMap,
    })
    expect(animals.map((a) => a.code)).toContain('A061')

    const matched = autoMatchForAnimal(animals[0], pool, {
      onlyOwned: true,
      ownedByVersion: ownedMap,
    })
    expect(matched.strong?.code).toBe('S048')
    expect(matched.miracle?.code).toBe('M001')
    expect(matched.synergy?.tier).toBe('Perfect Match')
  })
})

describe('cross-version ownership & machine hunt locator', () => {
  it('menghitung kepemilikan kartu lintas versi (2/3 Punya hingga Lengkap 3/3)', () => {
    const crossShark = RECOMMENDED_DECKS.find((d) => d.id === 'cross-shark-void-ambush')!
    // Pemain punya A002 cetakan Ver. 4 dan S040 Ver. 4, tetapi belum punya M017 Giant Meteor
    const partialStorage = createMemoryStorage({
      'ak4:owned': JSON.stringify(['A002', 'S040']),
    })
    const partialReport = evaluateDeckOwnership(
      crossShark,
      readOwnedAcrossVersions(partialStorage),
    )
    expect(partialReport.ownedCount).toBe(2)
    expect(partialReport.label).toBe('2/3 Punya')
    expect(partialReport.slots.animal.owned).toBe(true)
    expect(partialReport.slots.animal.matchedVersion).toBe('v4')
    expect(partialReport.slots.miracle.owned).toBe(false)

    const fullStorage = createMemoryStorage({
      'ak4:owned': JSON.stringify(['A002', 'S040', 'M017']),
    })
    const fullReport = evaluateDeckOwnership(crossShark, readOwnedAcrossVersions(fullStorage))
    expect(fullReport.ownedCount).toBe(3)
    expect(fullReport.isComplete).toBe(true)
    expect(fullReport.label).toBe('Lengkap 3/3')
  })

  it('menemukan posisi buruan kartu di mesin Ver. 4 dan Ver. 3 serta mengunci goal', () => {
    const siegfriedDeck = RECOMMENDED_DECKS.find((d) => d.id === 'champ-siegfried-all-t-burst')!
    const spots = locateDeckHuntSpots(siegfriedDeck, 'v4')
    expect(spots.animal).not.toBeNull()
    expect(spots.animal?.version).toBe('v4')
    expect(spots.animal?.label).toMatch(/^Incar di V4 Deck [ABCD] #\d{3}$/)

    const leoDeck = RECOMMENDED_DECKS.find((d) => d.id === 'champ-specops-leo-survivor')!
    const leoSpot = locateSlotHuntSpot(leoDeck.animal, 'v3')
    expect(leoSpot?.version).toBe('v3')
    expect(leoSpot?.trackerCode).toBe('A007E')

    const storage = createMemoryStorage()
    const armed = armMachineHuntGoal(spots.animal!, storage)
    expect(armed).toEqual({ kind: 'card', code: 'A061' })
    expect(JSON.parse(storage.getItem('ak4:goal')!)).toEqual({ kind: 'card', code: 'A061' })
  })

  it('menyimpan dan menghapus deck racikan pemain di ak:custom-decks', () => {
    const storage = createMemoryStorage()
    const base = RECOMMENDED_DECKS[0]
    const { deck } = saveCustomDeck(
      {
        id: 'custom-test-1',
        title: 'Racikan Leo Turnamen Malam',
        animal: base.animal,
        strong: base.strong,
        miracle: base.miracle,
      },
      storage,
    )
    expect(deck.title).toBe('Racikan Leo Turnamen Malam')
    expect(readCustomDecks(storage)).toHaveLength(1)
    expect(storage.getItem(CUSTOM_DECKS_KEY)).toContain('Racikan Leo Turnamen Malam')

    const remaining = removeCustomDeck('custom-test-1', storage)
    expect(remaining).toHaveLength(0)
    expect(readCustomDecks(storage)).toHaveLength(0)
  })
})
