import { useCallback, useEffect, useState } from 'react'
import { ENGINES } from '@/data'
import { OFFICIAL_CATALOG, type CatalogCard } from '@/data/catalog'
import { animalStat, miracleStat, strongStat } from '@/data/verifiedStats'
import {
  RECOMMENDED_DECKS,
  type ArtVersionId,
  type DeckCardSlot,
  type GtpType,
  type MiracleType,
  type RecommendedDeck,
} from '@/data/recommendedDecks'
import { sameName } from '@/lib/collection'
import { RARITY_RANK, type Goal } from '@/lib/goal'
import { VERSIONS, storagePrefix, type VersionId } from '@/lib/version'
import type { CardCategory, CardRarity, DeckId } from '@/types/sequence'

export const CUSTOM_DECKS_KEY = 'ak:custom-decks'

export interface LabCard extends DeckCardSlot {
  readonly uid: string
}

export type SynergyTier = 'Perfect Match' | 'Sinergi Kuat' | 'Seimbang' | 'Perlu Penyesuaian'

export interface SynergyEvaluation {
  readonly score: number
  readonly tier: SynergyTier
  readonly focusGtp: GtpType
  readonly expectedMiracle: MiracleType
  readonly actualMiracle: MiracleType
  readonly gtpMatch: boolean
  readonly miracleMatch: boolean
  readonly isCrossVersion: boolean
  readonly versionsUsed: readonly VersionId[]
  readonly headline: string
  readonly tips: readonly string[]
}

export interface SlotOwnershipInfo {
  readonly owned: boolean
  readonly exactVersionOwned: boolean
  readonly matchedVersion?: VersionId
}

export interface DeckOwnershipReport {
  readonly ownedCount: 0 | 1 | 2 | 3
  readonly isComplete: boolean
  readonly label: 'Lengkap 3/3' | '2/3 Punya' | '1/3 Punya' | '0/3 Punya'
  readonly slots: {
    readonly animal: SlotOwnershipInfo
    readonly strong: SlotOwnershipInfo
    readonly miracle: SlotOwnershipInfo
  }
}

export interface MachineHuntSpot {
  readonly version: 'v3' | 'v4'
  readonly versionBadge: 'V3' | 'V4'
  readonly trackerCode: string
  readonly cardName: string
  readonly deck: DeckId
  readonly position: number
  readonly rarity: CardRarity
  readonly totalSpots: number
  readonly label: string
}

export interface SavedCustomDeck {
  readonly id: string
  readonly title: string
  readonly createdAt: string
  readonly animal: DeckCardSlot
  readonly strong: DeckCardSlot
  readonly miracle: DeckCardSlot
  readonly synergyScore: number
  readonly synergyTier: SynergyTier
}

type StorageReader = Pick<Storage, 'getItem'>
type StorageReadWrite = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): Storage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined
}

const pad3 = (n: number) => String(n).padStart(3, '0')

/** Aturan Emas G-T-P: pasangan tipe Miracle ideal untuk tiap fokus serangan hewan. */
export function idealMiracleForGtp(gtp: GtpType): MiracleType {
  if (gtp === 'P') return 'Heavy'
  if (gtp === 'T') return 'Speed'
  return 'Multi'
}

const ANIMAL_TECH_KEYWORDS = [
  'siegfried',
  'eagle',
  'falcon',
  'owl',
  'condor',
  'icarus',
  'cobra',
  'snake',
  'anaconda',
  'scorpion',
  'tarantula',
  'mantis',
  'cheetah',
  'leopard',
  'panther',
  'wolf',
  'jackal',
  'wild dog',
  'electric ray',
  'manta ray',
  'sawshark',
  'goblin shark',
  'narwhal',
]

const ANIMAL_POWER_KEYWORDS = [
  'great white shark',
  'hammerhead',
  'sawfish',
  'killer whale',
  'tiger',
  'gorilla',
  'orangutan',
  'rhinoceros',
  'elephant',
  'hippo larry',
  'hippo harry',
  'crocodile',
  'alligator',
  'gavial',
  'brown bear',
  'black bear',
  'death scorch',
  'galleon',
  'vertus',
]

const STRONG_PROFILE_BY_NAME: Readonly<
  Record<string, { gtp: GtpType; effect: string; boost: { g: number; t: number; p: number } }>
> = {
  virtuousskies: { gtp: 'T', effect: 'Penguat Jurus Langit', boost: { g: 2, t: 5, p: 2 } },
  oceanpower: { gtp: 'P', effect: 'Dorongan Samudra', boost: { g: 2, t: 2, p: 5 } },
  victorypower: { gtp: 'G', effect: 'Fokus Guts Raja', boost: { g: 5, t: 2, p: 3 } },
  leadership: { gtp: 'G', effect: 'Komando Kawanan', boost: { g: 4, t: 3, p: 2 } },
  arctictraining: { gtp: 'G', effect: 'Ketahanan Es Kutub', boost: { g: 4, t: 2, p: 3 } },
  hiddenpower: { gtp: 'P', effect: 'Shining Aura', boost: { g: 4, t: 1, p: 4 } },
  unbreakablespirit: { gtp: 'G', effect: 'Guard Ketahanan', boost: { g: 5, t: 2, p: 2 } },
  soulofaking: { gtp: 'G', effect: 'Burning Aura', boost: { g: 5, t: 3, p: 2 } },
  burningspirit: { gtp: 'G', effect: 'Burning Aura', boost: { g: 4, t: 2, p: 3 } },
  puresoul: { gtp: 'G', effect: 'Pemulihan Stabil', boost: { g: 4, t: 3, p: 2 } },
  strategicmind: { gtp: 'T', effect: 'Taktik Kritikal', boost: { g: 2, t: 4, p: 2 } },
  insatiableappetite: { gtp: 'G', effect: 'Pemulihan Darah', boost: { g: 4, t: 1, p: 3 } },
  forbiddenarts: { gtp: 'T', effect: 'Evil Aura', boost: { g: 2, t: 4, p: 3 } },
  shiningblade: { gtp: 'T', effect: 'Shining Aura', boost: { g: 2, t: 4, p: 3 } },
  turnaroundblow: { gtp: 'P', effect: 'Serangan Balik P', boost: { g: 3, t: 2, p: 4 } },
  nastysurprise: { gtp: 'T', effect: 'Jebakan Status', boost: { g: 2, t: 4, p: 2 } },
  ultimatepower: { gtp: 'G', effect: 'Penguat Seimbang', boost: { g: 3, t: 2, p: 3 } },
  earlyriser: { gtp: 'T', effect: 'Momentum Awal', boost: { g: 2, t: 4, p: 2 } },
  furiouscharge: { gtp: 'P', effect: 'Serudukan Penuh', boost: { g: 2, t: 1, p: 5 } },
  hiddenstrength: { gtp: 'P', effect: 'Tenaga Cadangan', boost: { g: 3, t: 2, p: 4 } },
  wheelsoffate: { gtp: 'T', effect: 'Kontrol Putaran', boost: { g: 2, t: 4, p: 2 } },
  alloutpower: { gtp: 'P', effect: 'Kekuatan Penuh', boost: { g: 2, t: 2, p: 5 } },
  callofthewild: { gtp: 'G', effect: 'Insting Bertahan', boost: { g: 4, t: 2, p: 3 } },
  timeofmiracles: { gtp: 'T', effect: 'Miracle Aura', boost: { g: 2, t: 4, p: 3 } },
  focuscharge: { gtp: 'P', effect: 'Fokus Hantaman', boost: { g: 2, t: 2, p: 4 } },
  lightningspeed: { gtp: 'T', effect: 'Kecepatan Kilat', boost: { g: 1, t: 5, p: 2 } },
  decisivestrike: { gtp: 'P', effect: 'Pukulan Penentu', boost: { g: 2, t: 2, p: 5 } },
  mightyfighter: { gtp: 'P', effect: 'Shining Aura', boost: { g: 3, t: 2, p: 5 } },
  secretmoonlight: { gtp: 'T', effect: 'Teknik Malam', boost: { g: 2, t: 4, p: 2 } },
  kingsinsignia: { gtp: 'G', effect: 'Shining Aura', boost: { g: 5, t: 2, p: 3 } },
  sealordsinsignia: { gtp: 'G', effect: 'Burning Aura', boost: { g: 4, t: 2, p: 4 } },
  powergrab: { gtp: 'P', effect: 'Rebut Momentum P', boost: { g: 2, t: 2, p: 4 } },
  flashoflight: { gtp: 'T', effect: 'Kilatan Teknik', boost: { g: 2, t: 4, p: 2 } },
  feelforbattle: { gtp: 'G', effect: 'Naluri Tempur', boost: { g: 4, t: 3, p: 2 } },
  spiritofgaia: { gtp: 'G', effect: 'Burning Aura Bumi', boost: { g: 5, t: 2, p: 2 } },
  dreamofvictory: { gtp: 'P', effect: 'Shining Aura', boost: { g: 3, t: 2, p: 4 } },
  showdown: { gtp: 'P', effect: 'Adu Kekuatan Puncak', boost: { g: 3, t: 2, p: 5 } },
  gloryofvictory: { gtp: 'P', effect: 'Penguat Tinju', boost: { g: 3, t: 2, p: 4 } },
  swiftblow: { gtp: 'T', effect: 'Penguat G-T-P Merata', boost: { g: 3, t: 4, p: 3 } },
  zeusinsignia: { gtp: 'T', effect: 'Shining Aura', boost: { g: 2, t: 5, p: 3 } },
  ironbarrier: { gtp: 'G', effect: 'Guard Pertahanan', boost: { g: 5, t: 2, p: 2 } },
  spiritualease: { gtp: 'G', effect: 'Ketenangan Bertahan', boost: { g: 4, t: 3, p: 1 } },
  strikefast: { gtp: 'T', effect: 'Miracle Aura', boost: { g: 2, t: 4, p: 2 } },
  eatyourfill: { gtp: 'G', effect: 'Pemulihan Stamina', boost: { g: 4, t: 2, p: 2 } },
  tenacioussoul: { gtp: 'G', effect: 'Pantang Tumbang', boost: { g: 5, t: 2, p: 2 } },
  lightspeed: { gtp: 'T', effect: 'Serangan Kecepatan Cahaya', boost: { g: 1, t: 5, p: 2 } },
  bodybuilder: { gtp: 'P', effect: 'Otot Kekuatan', boost: { g: 3, t: 1, p: 5 } },
  unchainedpower: { gtp: 'P', effect: 'Ledakan Tenaga', boost: { g: 2, t: 2, p: 5 } },
  ragingocean: { gtp: 'P', effect: 'Shining Aura Samudra', boost: { g: 2, t: 2, p: 5 } },
  deadlytechnique: { gtp: 'T', effect: 'Jurus Mematikan', boost: { g: 2, t: 5, p: 2 } },
  viciousbattle: { gtp: 'P', effect: 'Evil Aura', boost: { g: 5, t: 2, p: 3 } },
  forbiddenpower: { gtp: 'P', effect: 'Evil Aura', boost: { g: 4, t: 3, p: 5 } },
}

function inferAnimalGtp(name: string): { gtp: GtpType; miracle: MiracleType; effect: string } {
  const lower = name.toLowerCase()
  if (lower.includes('hippo larry')) {
    return { gtp: 'P', miracle: 'Multi', effect: 'Lucky Break (Menang Saat Seri)' }
  }
  if (lower.includes('joe, the tiger') || lower.includes('joe the tiger')) {
    return { gtp: 'P', miracle: 'Speed', effect: 'Serangan G & P Level 4' }
  }
  if (ANIMAL_TECH_KEYWORDS.some((kw) => lower.includes(kw))) {
    return { gtp: 'T', miracle: 'Speed', effect: 'Spesialis Jurus Teknik & Kecepatan' }
  }
  if (ANIMAL_POWER_KEYWORDS.some((kw) => lower.includes(kw))) {
    return { gtp: 'P', miracle: 'Heavy', effect: 'Spesialis Pukulan Power Berat' }
  }
  return { gtp: 'G', miracle: 'Multi', effect: 'Spesialis Ketahanan Guts & Darah Tebal' }
}

function inferMiracleProfile(name: string): { miracleType: MiracleType; gtp: GtpType; effect: string } {
  const lower = name.toLowerCase()
  if (
    lower.includes('approaching sun') ||
    lower.includes('meteor shower') ||
    lower.includes('alien egg') ||
    lower.includes('melon') ||
    lower.includes('watermelon')
  ) {
    const effect = lower.includes('approaching sun')
      ? 'Resurrection (bangkit lagi saat kalah)'
      : lower.includes('meteor shower')
        ? 'All Doubling (Pengganda Slot)'
        : lower.includes('alien egg h')
          ? 'T Guard (Tangkis Jurus T)'
          : 'Dukungan Multi Konsisten'
    return { miracleType: 'Multi', gtp: 'G', effect }
  }
  if (
    lower.includes('crashing moon') ||
    lower.includes('lightning') ||
    lower.includes('ice meteor') ||
    lower.includes('pacific divide') ||
    lower.includes('ufo')
  ) {
    const effect = lower.includes('crashing moon')
      ? 'All T / Pendongkrak Putaran Speed'
      : 'Kontrol Angka Slot Speed'
    return { miracleType: 'Speed', gtp: 'T', effect }
  }
  return {
    miracleType: 'Heavy',
    gtp: 'P',
    effect: lower.includes('black hole') ? 'Sapuan Gravitasi Heavy' : 'Hantaman Dampak Berat Heavy',
  }
}

function inferRarityFromEngines(version: VersionId, code: string, name: string): CardRarity {
  if (code.endsWith('PAK')) return 'ILLUSTRATION'
  const directEngine = ENGINES[version]
  if (directEngine?.CARDS[code]) return directEngine.CARDS[code].rarity
  for (const v of ['v4', 'v3'] as const) {
    const eng = ENGINES[v]
    if (!eng) continue
    if (eng.CARDS[code]) return eng.CARDS[code].rarity
    const byName = eng.ALL_CARDS.find((c) => sameName(c.name) === sameName(name))
    if (byName) return byName.rarity
  }
  if (code.endsWith('E')) return 'GOLD'
  return 'NORMAL'
}

function resolveArtSource(version: VersionId, code: string, name: string): { artVersion: ArtVersionId; artCode: string } {
  if (version === 'v1' || version === 'v2' || version === 'v3' || version === 'v4') {
    if (version === 'v3' && code === 'M047') {
      return { artVersion: 'v4', artCode: 'M001' }
    }
    return { artVersion: version, artCode: code }
  }
  const target = sameName(name)
  for (const v of ['v4', 'v3', 'v2', 'v1'] as const) {
    const list = OFFICIAL_CATALOG[v] ?? []
    const exact = list.find((c) => c.code === code)
    if (exact) return { artVersion: v, artCode: exact.code }
    const named = list.find((c) => sameName(c.name) === target)
    if (named) return { artVersion: v, artCode: named.code }
  }
  const fallbackCode = code.startsWith('S') ? 'S048' : code.startsWith('M') ? 'M001' : 'A061'
  return { artVersion: 'v4', artCode: fallbackCode }
}

interface StoredCustomCardLike {
  code?: unknown
  name?: unknown
  category?: unknown
  rarity?: unknown
  gtp?: unknown
  miracleType?: unknown
  artVersion?: unknown
  artCode?: unknown
  externalImageUrl?: unknown
}

function readCustomCardsFromStorage(version: VersionId, storage?: StorageReader): CatalogCard[] {
  const store = storage ?? defaultStorage()
  if (!store) return []
  const candidates = [
    `${storagePrefix(version)}:custom-cards`,
    `${storagePrefix(version)}:custom`,
  ]
  for (const key of candidates) {
    try {
      const raw: unknown = JSON.parse(store.getItem(key) ?? 'null')
      if (!Array.isArray(raw)) continue
      const valid: CatalogCard[] = []
      for (const item of raw as StoredCustomCardLike[]) {
        if (
          item &&
          typeof item.code === 'string' &&
          typeof item.name === 'string' &&
          (item.category === 'ANIMAL' || item.category === 'STRONG' || item.category === 'MIRACLE')
        ) {
          valid.push({
            ...(item as Record<string, unknown>),
            code: item.code,
            name: item.name,
            category: item.category,
          } as CatalogCard)
        }
      }
      if (valid.length > 0) return valid
    } catch {
      // Abaikan JSON rusak
    }
  }
  return []
}

/** Mengubah satu entri katalog menjadi profil kartu lengkap untuk Lab G-T-P. */
export function catalogCardToLabCard(card: CatalogCard, version: VersionId): LabCard {
  const extra = card as CatalogCard & {
    rarity?: CardRarity
    gtp?: GtpType
    miracleType?: MiracleType
    artVersion?: ArtVersionId
    artCode?: string
    externalImageUrl?: string
  }
  const art =
    extra.artVersion && extra.artCode
      ? { artVersion: extra.artVersion, artCode: extra.artCode }
      : resolveArtSource(version, card.code, card.name)
  const rarity = extra.rarity ?? inferRarityFromEngines(version, card.code, card.name)
  // Statistik cetak asli hanya dipakai bila gambar acuan memang kartu yang sama.
  const artIsSameCard =
    sameName((OFFICIAL_CATALOG[art.artVersion] ?? []).find((c) => c.code === art.artCode)?.name ?? '').replace(/pak$/, '') ===
    sameName(card.name.replace(/\(pak\)/gi, ''))
  const statCode = artIsSameCard ? art.artCode : ''

  if (card.category === 'ANIMAL') {
    const inferred = inferAnimalGtp(card.name)
    const st = animalStat(statCode)
    const gtp = st?.gtp ?? extra.gtp ?? inferred.gtp
    const miracleType = st?.match ?? extra.miracleType ?? inferred.miracle
    const effectLabel = st ? (st.move ? `${st.move} (jurus ${st.gtp}), STR ${st.str} / HP ${st.hp}` : `STR ${st.str} / HP ${st.hp}`) : inferred.effect
    return {
      uid: `${version}:${card.code}`,
      code: card.code,
      name: card.name,
      category: 'ANIMAL',
      originVersion: version,
      artVersion: art.artVersion,
      artCode: art.artCode,
      externalImageUrl: extra.externalImageUrl,
      rarity,
      gtp,
      miracleType,
      effectLabel,
    }
  }

  if (card.category === 'STRONG') {
    const verified = strongStat(statCode)
    const profile = verified
      ? { gtp: verified.gtp, effect: verified.aura ?? 'Tanpa aura', boost: { g: verified.g, t: verified.t, p: verified.p } }
      : STRONG_PROFILE_BY_NAME[sameName(card.name)] ?? {
          gtp: extra.gtp ?? 'G',
          effect: 'Penguat Parameter G-T-P',
          boost: { g: 3, t: 3, p: 3 },
        }
    const gtp = verified?.gtp ?? extra.gtp ?? profile.gtp
    return {
      uid: `${version}:${card.code}`,
      code: card.code,
      name: card.name,
      category: 'STRONG',
      originVersion: version,
      artVersion: art.artVersion,
      artCode: art.artCode,
      externalImageUrl: extra.externalImageUrl,
      rarity,
      gtp,
      effectLabel: `${profile.effect} (+G${profile.boost.g} / +T${profile.boost.t} / +P${profile.boost.p})`,
      statBoost: profile.boost,
    }
  }

  const miracleProfile = inferMiracleProfile(card.name)
  const verifiedMiracle = artIsSameCard ? miracleStat(art.artVersion, art.artCode) : undefined
  const miracleType = verifiedMiracle?.match ?? extra.miracleType ?? miracleProfile.miracleType
  return {
    uid: `${version}:${card.code}`,
    code: card.code,
    name: card.name,
    category: 'MIRACLE',
    originVersion: version,
    artVersion: art.artVersion,
    artCode: art.artCode,
    externalImageUrl: extra.externalImageUrl,
    rarity,
    gtp: extra.gtp ?? miracleProfile.gtp,
    miracleType,
    effectLabel: verifiedMiracle ? `${verifiedMiracle.effect}, Miracle ${verifiedMiracle.power}` : miracleProfile.effect,
  }
}

/** Menggabungkan seluruh kartu katalog resmi, kartu bos turnamen Klasik/Evo, dan kartu temuan lapangan. */
export function buildLabPool(storage?: StorageReader): LabCard[] {
  const seen = new Set<string>()
  const out: LabCard[] = []

  const pushCard = (item: LabCard) => {
    if (seen.has(item.uid)) return
    seen.add(item.uid)
    out.push(item)
  }

  for (const v of VERSIONS) {
    const official = OFFICIAL_CATALOG[v.id] ?? []
    for (const card of official) {
      pushCard(catalogCardToLabCard(card, v.id))
    }
    const custom = readCustomCardsFromStorage(v.id, storage)
    for (const card of custom) {
      pushCard(catalogCardToLabCard(card, v.id))
    }
  }

  for (const deck of RECOMMENDED_DECKS) {
    for (const slot of [deck.animal, deck.strong, deck.miracle]) {
      pushCard({
        ...slot,
        uid: `${slot.originVersion}:${slot.code}`,
      })
    }
  }

  return out
}

export interface LabFilterOptions {
  readonly category: CardCategory
  readonly versionFilter?: VersionId | 'all'
  readonly onlyOwned?: boolean
  readonly ownedByVersion?: ReadonlyMap<VersionId, ReadonlySet<string>>
  readonly query?: string
}

/** Menyaring daftar kartu di Lab G-T-P berdasarkan kategori, versi, kepemilikan koleksi, dan kata kunci. */
export function filterLabPool(pool: readonly LabCard[], options: LabFilterOptions): LabCard[] {
  const { category, versionFilter = 'all', onlyOwned = false, ownedByVersion, query = '' } = options
  const q = query.trim().toLowerCase()

  const isSlotOwned = (card: LabCard): boolean => {
    if (!ownedByVersion) return false
    if (ownedByVersion.get(card.originVersion)?.has(card.code)) return true
    const targetName = sameName(card.name)
    for (const [ver, codes] of ownedByVersion.entries()) {
      if (codes.has(card.code)) return true
      const cat = OFFICIAL_CATALOG[ver] ?? []
      if (cat.some((c) => codes.has(c.code) && sameName(c.name) === targetName)) return true
    }
    return false
  }

  const filtered = pool.filter((card) => {
    if (card.category !== category) return false
    if (versionFilter !== 'all' && card.originVersion !== versionFilter) return false
    if (onlyOwned && !isSlotOwned(card)) return false
    if (q && !card.name.toLowerCase().includes(q) && !card.code.toLowerCase().includes(q)) return false
    return true
  })

  if (versionFilter !== 'all') {
    return [...filtered].sort(
      (a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || a.code.localeCompare(b.code),
    )
  }

  // Pada mode Semua Versi, gabungkan cetakan ulang bernama sama dan prioritaskan cetakan yang sudah dimiliki pemain.
  const bestByCanonical = new Map<string, LabCard>()
  const versionOrder = new Map<VersionId, number>(VERSIONS.map((v, idx) => [v.id, idx]))
  for (const card of filtered) {
    const key = `${card.category}:${sameName(card.name)}:${card.code.endsWith('PAK') ? 'PAK' : 'STD'}`
    const prev = bestByCanonical.get(key)
    if (!prev) {
      bestByCanonical.set(key, card)
      continue
    }
    const prevOwned = ownedByVersion?.get(prev.originVersion)?.has(prev.code) ?? false
    const curOwned = ownedByVersion?.get(card.originVersion)?.has(card.code) ?? false
    if (curOwned && !prevOwned) {
      bestByCanonical.set(key, card)
      continue
    }
    if (curOwned === prevOwned) {
      const prevRank = versionOrder.get(prev.originVersion) ?? 99
      const curRank = versionOrder.get(card.originVersion) ?? 99
      if (curRank < prevRank) bestByCanonical.set(key, card)
    }
  }

  return [...bestByCanonical.values()].sort(
    (a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || a.name.localeCompare(b.name),
  )
}

/** Menghitung skor sinergi 0 sampai 100 berdasarkan Aturan Emas G-T-P dan kecocokan tipe Miracle. */
export function evaluateDeckSynergy(
  animal: DeckCardSlot,
  strong: DeckCardSlot,
  miracle: DeckCardSlot,
): SynergyEvaluation {
  const focusGtp: GtpType = animal.gtp ?? inferAnimalGtp(animal.name).gtp
  // Efek Miracle aktif saat tipe Match Miracle sama dengan tipe hewan (Multi, Heavy, atau Speed).
  const expectedMiracle = animal.miracleType ?? idealMiracleForGtp(focusGtp)
  const strongGtp: GtpType = strong.gtp ?? 'G'
  const actualMiracle: MiracleType = miracle.miracleType ?? inferMiracleProfile(miracle.name).miracleType

  const boostForFocus = strong.statBoost
    ? focusGtp === 'G'
      ? strong.statBoost.g
      : focusGtp === 'T'
        ? strong.statBoost.t
        : strong.statBoost.p
    : strongGtp === focusGtp
      ? 5
      : 2

  let strongPoints = 8
  if (strongGtp === focusGtp) strongPoints = 30
  else if (boostForFocus >= 4) strongPoints = 24
  else if (boostForFocus >= 3) strongPoints = 18

  let miraclePoints = 10
  if (actualMiracle === expectedMiracle) miraclePoints = 30
  else if (actualMiracle === idealMiracleForGtp(focusGtp)) miraclePoints = 18

  const score = Math.min(100, Math.max(0, 40 + strongPoints + miraclePoints))
  const gtpMatch = strongGtp === focusGtp || boostForFocus >= 4
  const miracleMatch = actualMiracle === expectedMiracle

  const tier: SynergyTier =
    score >= 90
      ? 'Perfect Match'
      : score >= 75
        ? 'Sinergi Kuat'
        : score >= 60
          ? 'Seimbang'
          : 'Perlu Penyesuaian'

  const versionsUsed = [...new Set([animal.originVersion, strong.originVersion, miracle.originVersion])]
  const isCrossVersion = versionsUsed.length > 1

  const tips: string[] = []
  if (gtpMatch) {
    tips.push(
      `${strong.name} memperkuat jurus ${focusGtp} andalan ${animal.name} secara langsung.`,
    )
  } else {
    tips.push(
      `Untuk memaksimalkan ${animal.name} (${focusGtp}), pertimbangkan Strong Card berfokus ${focusGtp} tinggi.`,
    )
  }

  if (miracleMatch) {
    tips.push(
      `${miracle.name} (${actualMiracle}) sama tipenya dengan ${animal.name}, jadi efek Miracle aktif.`,
    )
  } else {
    tips.push(
      `${animal.name} bertipe ${expectedMiracle}. Pilih Miracle bertipe ${expectedMiracle} supaya efek Miracle aktif.`,
    )
  }

  if (isCrossVersion) {
    tips.push(
      `Kombinasi lintas edisi (${versionsUsed.map((v) => v.toUpperCase()).join(' + ')}) ini kompatibel dipindai bersama di mesin AK+.`,
    )
  }

  const headline =
    tier === 'Perfect Match'
      ? `Racikan emas ${focusGtp} + Miracle ${actualMiracle} siap turun di turnamen.`
      : tier === 'Sinergi Kuat'
        ? `Kombinasi ${focusGtp} solid dengan dukungan ${miracle.name}.`
        : tier === 'Seimbang'
          ? `Racikan serbabisa, masih bisa dipertajam ke Miracle ${expectedMiracle}.`
          : `Fokus kartu belum searah, sesuaikan Strong ${focusGtp} dan Miracle ${expectedMiracle}.`

  return {
    score,
    tier,
    focusGtp,
    expectedMiracle,
    actualMiracle,
    gtpMatch,
    miracleMatch,
    isCrossVersion,
    versionsUsed,
    headline,
    tips,
  }
}

export interface AutoMatchOptions {
  readonly versionFilter?: VersionId | 'all'
  readonly onlyOwned?: boolean
  readonly ownedByVersion?: ReadonlyMap<VersionId, ReadonlySet<string>>
}

/** Memilihkan pasangan Strong Card dan Miracle Card terbaik secara otomatis untuk satu Animal Card. */
export function autoMatchForAnimal(
  animal: DeckCardSlot,
  pool: readonly LabCard[],
  options: AutoMatchOptions = {},
): {
  strong: LabCard | null
  miracle: LabCard | null
  synergy: SynergyEvaluation | null
} {
  const strongCandidates = filterLabPool(pool, {
    category: 'STRONG',
    versionFilter: options.versionFilter,
    onlyOwned: options.onlyOwned,
    ownedByVersion: options.ownedByVersion,
  })
  const miracleCandidates = filterLabPool(pool, {
    category: 'MIRACLE',
    versionFilter: options.versionFilter,
    onlyOwned: options.onlyOwned,
    ownedByVersion: options.ownedByVersion,
  })

  if (strongCandidates.length === 0 || miracleCandidates.length === 0) {
    return {
      strong: strongCandidates[0] ?? null,
      miracle: miracleCandidates[0] ?? null,
      synergy: null,
    }
  }

  const dummyMiracle: DeckCardSlot = miracleCandidates[0]
  const rankedStrongs = [...strongCandidates].sort((a, b) => {
    const scoreDiff =
      evaluateDeckSynergy(animal, b, dummyMiracle).score -
      evaluateDeckSynergy(animal, a, dummyMiracle).score
    if (scoreDiff !== 0) return scoreDiff
    const boostA = a.statBoost ? a.statBoost.g + a.statBoost.t + a.statBoost.p : 0
    const boostB = b.statBoost ? b.statBoost.g + b.statBoost.t + b.statBoost.p : 0
    if (boostB !== boostA) return boostB - boostA
    return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]
  })
  const bestStrong = rankedStrongs[0]

  const rankedMiracles = [...miracleCandidates].sort((a, b) => {
    const scoreDiff =
      evaluateDeckSynergy(animal, bestStrong, b).score -
      evaluateDeckSynergy(animal, bestStrong, a).score
    if (scoreDiff !== 0) return scoreDiff
    return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]
  })
  const bestMiracle = rankedMiracles[0]

  return {
    strong: bestStrong,
    miracle: bestMiracle,
    synergy: evaluateDeckSynergy(animal, bestStrong, bestMiracle),
  }
}

/** Membaca seluruh koleksi kartu yang sudah ditandai pemain dari ak1:owned sampai ake8:owned. */
export function readOwnedAcrossVersions(
  storage?: StorageReader,
): Map<VersionId, ReadonlySet<string>> {
  const store = storage ?? defaultStorage()
  const map = new Map<VersionId, ReadonlySet<string>>()
  for (const v of VERSIONS) {
    if (!store) {
      map.set(v.id, new Set())
      continue
    }
    try {
      const raw: unknown = JSON.parse(store.getItem(`${storagePrefix(v.id)}:owned`) ?? '[]')
      const codes = Array.isArray(raw)
        ? raw.filter((c): c is string => typeof c === 'string')
        : []
      map.set(v.id, new Set(codes))
    } catch {
      map.set(v.id, new Set())
    }
  }
  return map
}

function checkSlotOwnership(
  slot: DeckCardSlot,
  ownedByVersion: ReadonlyMap<VersionId, ReadonlySet<string>>,
): SlotOwnershipInfo {
  const originSet = ownedByVersion.get(slot.originVersion)
  if (originSet?.has(slot.code)) {
    return { owned: true, exactVersionOwned: true, matchedVersion: slot.originVersion }
  }

  const targetName = sameName(slot.name)
  for (const v of VERSIONS) {
    const set = ownedByVersion.get(v.id)
    if (!set || set.size === 0) continue
    const catalog = OFFICIAL_CATALOG[v.id] ?? []
    const sameCard = catalog.find(
      (c) => set.has(c.code) && (c.code === slot.code || sameName(c.name) === targetName),
    )
    if (sameCard) {
      return { owned: true, exactVersionOwned: false, matchedVersion: v.id }
    }
    if (set.has(slot.code)) {
      return { owned: true, exactVersionOwned: false, matchedVersion: v.id }
    }
  }

  return { owned: false, exactVersionOwned: false }
}

/** Mengecek status kepemilikan 3 kartu dalam satu rekomendasi deck lintas seluruh binder versi. */
export function evaluateDeckOwnership(
  deck: Pick<RecommendedDeck, 'animal' | 'strong' | 'miracle'>,
  ownedByVersion: ReadonlyMap<VersionId, ReadonlySet<string>>,
): DeckOwnershipReport {
  const animal = checkSlotOwnership(deck.animal, ownedByVersion)
  const strong = checkSlotOwnership(deck.strong, ownedByVersion)
  const miracle = checkSlotOwnership(deck.miracle, ownedByVersion)

  const count = (Number(animal.owned) + Number(strong.owned) + Number(miracle.owned)) as
    | 0
    | 1
    | 2
    | 3

  const label: DeckOwnershipReport['label'] =
    count === 3
      ? 'Lengkap 3/3'
      : count === 2
        ? '2/3 Punya'
        : count === 1
          ? '1/3 Punya'
          : '0/3 Punya'

  return {
    ownedCount: count,
    isComplete: count === 3,
    label,
    slots: { animal, strong, miracle },
  }
}

/**
 * Mencari titik keluar kartu di tabel urutan mesin 4x150 (Ver. 4 dan Ver. 3).
 * Mengutamakan versi aktif pengguna jika tersedia di mesin tersebut.
 */
export function locateSlotHuntSpot(
  slot: Pick<DeckCardSlot, 'code' | 'name' | 'originVersion'>,
  preferredVersion?: VersionId,
): MachineHuntSpot | null {
  const searchOrder: ('v4' | 'v3')[] =
    preferredVersion === 'v3'
      ? ['v3', 'v4']
      : slot.originVersion === 'v3' && preferredVersion !== 'v4'
        ? ['v3', 'v4']
        : ['v4', 'v3']

  const cleanTargetName = sameName(slot.name.replace(/\(pak\)/gi, ''))

  for (const ver of searchOrder) {
    const engine = ENGINES[ver]
    if (!engine) continue

    let resolvedCode: string | undefined
    if (engine.CARDS[slot.code]) {
      resolvedCode = slot.code
    } else {
      const byName = engine.ALL_CARDS.find((c) => sameName(c.name) === cleanTargetName)
      if (byName) resolvedCode = byName.code
    }

    if (!resolvedCode) continue
    const spots = engine.locate(resolvedCode)
    if (spots.length === 0) continue

    const first = spots[0]
    const card = engine.CARDS[resolvedCode]
    const versionBadge = ver === 'v4' ? 'V4' : 'V3'
    return {
      version: ver,
      versionBadge,
      trackerCode: resolvedCode,
      cardName: card.name,
      deck: first.deck,
      position: first.position,
      rarity: card.rarity,
      totalSpots: spots.length,
      label: `Incar di ${versionBadge} Deck ${first.deck} #${pad3(first.position)}`,
    }
  }

  return null
}

/** Mencari semua titik buruan mesin untuk ketiga kartu di dalam satu deck. */
export function locateDeckHuntSpots(
  deck: Pick<RecommendedDeck, 'animal' | 'strong' | 'miracle'>,
  preferredVersion?: VersionId,
): {
  animal: MachineHuntSpot | null
  strong: MachineHuntSpot | null
  miracle: MachineHuntSpot | null
  primary: MachineHuntSpot | null
} {
  const animal = locateSlotHuntSpot(deck.animal, preferredVersion)
  const strong = locateSlotHuntSpot(deck.strong, preferredVersion)
  const miracle = locateSlotHuntSpot(deck.miracle, preferredVersion)
  return {
    animal,
    strong,
    miracle,
    primary: animal ?? miracle ?? strong,
  }
}

/** Menyimpan kartu buruan langsung ke kunci goal mesin (ak4:goal atau ak3:goal). */
export function armMachineHuntGoal(
  spot: Pick<MachineHuntSpot, 'version' | 'trackerCode'>,
  storage?: Pick<Storage, 'setItem'>,
): Goal {
  const goal: Goal = { kind: 'card', code: spot.trackerCode }
  const store = storage ?? defaultStorage()
  if (store) {
    try {
      store.setItem(`${storagePrefix(spot.version)}:goal`, JSON.stringify(goal))
    } catch {
      // Abaikan bila mode privat menolak tulis
    }
  }
  return goal
}

function isDeckCardSlot(v: unknown): v is DeckCardSlot {
  if (typeof v !== 'object' || v === null) return false
  const s = v as Record<string, unknown>
  return (
    typeof s.code === 'string' &&
    typeof s.name === 'string' &&
    (s.category === 'ANIMAL' || s.category === 'STRONG' || s.category === 'MIRACLE') &&
    typeof s.originVersion === 'string' &&
    typeof s.artVersion === 'string' &&
    typeof s.artCode === 'string' &&
    typeof s.rarity === 'string'
  )
}

function isSavedCustomDeck(v: unknown): v is SavedCustomDeck {
  if (typeof v !== 'object' || v === null) return false
  const d = v as Record<string, unknown>
  return (
    typeof d.id === 'string' &&
    typeof d.title === 'string' &&
    typeof d.createdAt === 'string' &&
    isDeckCardSlot(d.animal) &&
    isDeckCardSlot(d.strong) &&
    isDeckCardSlot(d.miracle) &&
    typeof d.synergyScore === 'number' &&
    typeof d.synergyTier === 'string'
  )
}

/** Membaca daftar deck racikan pengguna dari localStorage (ak:custom-decks). */
export function readCustomDecks(storage?: StorageReader): SavedCustomDeck[] {
  const store = storage ?? defaultStorage()
  if (!store) return []
  try {
    const raw: unknown = JSON.parse(store.getItem(CUSTOM_DECKS_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter(isSavedCustomDeck) : []
  } catch {
    return []
  }
}

export interface SaveCustomDeckInput {
  readonly title?: string
  readonly animal: DeckCardSlot
  readonly strong: DeckCardSlot
  readonly miracle: DeckCardSlot
  readonly id?: string
  readonly createdAt?: string
}

/** Menyimpan deck racikan baru ke localStorage (ak:custom-decks) dan mengembalikan daftar terbaru. */
export function saveCustomDeck(
  input: SaveCustomDeckInput,
  storage?: StorageReadWrite,
): { deck: SavedCustomDeck; list: SavedCustomDeck[] } {
  const store = storage ?? defaultStorage()
  const existing = readCustomDecks(store)
  const synergy = evaluateDeckSynergy(input.animal, input.strong, input.miracle)
  const cleanTitle =
    input.title?.trim() || `${input.animal.name} ${synergy.focusGtp}-${synergy.actualMiracle}`

  const deck: SavedCustomDeck = {
    id: input.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    createdAt: input.createdAt ?? new Date().toISOString(),
    animal: input.animal,
    strong: input.strong,
    miracle: input.miracle,
    synergyScore: synergy.score,
    synergyTier: synergy.tier,
  }

  const list = [deck, ...existing.filter((d) => d.id !== deck.id)]
  if (store) {
    try {
      store.setItem(CUSTOM_DECKS_KEY, JSON.stringify(list))
    } catch {
      // Abaikan bila kapasitas penuh
    }
  }
  return { deck, list }
}

/** Menghapus satu deck racikan pengguna dari localStorage (ak:custom-decks). */
export function removeCustomDeck(id: string, storage?: StorageReadWrite): SavedCustomDeck[] {
  const store = storage ?? defaultStorage()
  const next = readCustomDecks(store).filter((d) => d.id !== id)
  if (store) {
    try {
      store.setItem(CUSTOM_DECKS_KEY, JSON.stringify(next))
    } catch {
      // Abaikan bila mode privat menolak tulis
    }
  }
  return next
}

/** Hook React untuk menyimpan dan menghapus deck racikan Lab G-T-P. */
export function useCustomDecks() {
  const [customDecks, setCustomDecks] = useState<SavedCustomDeck[]>(() => readCustomDecks())

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CUSTOM_DECKS_KEY) setCustomDecks(readCustomDecks())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const addDeck = useCallback((input: SaveCustomDeckInput) => {
    const { deck, list } = saveCustomDeck(input)
    setCustomDecks(list)
    return deck
  }, [])

  const deleteDeck = useCallback((id: string) => {
    setCustomDecks(removeCustomDeck(id))
  }, [])

  return { customDecks, addDeck, deleteDeck }
}
