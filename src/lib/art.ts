import { OFFICIAL_CATALOG } from '@/data/catalog'
import type { VersionId } from '@/lib/version'
import type { CardRarity } from '@/types/sequence'

const OFFICIAL_BASE = 'https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist'
const PROXY_BASE = '/card-art'

export type BandaiArtVersion = 'v1' | 'v2' | 'v3' | 'v4'

/** Pemetaan 6 kode urutan Ver. 3 ke file gambar cetakan resmi Ver. 3 Bandai Namco. */
const V3_CUSTOM_FILE: Readonly<Record<string, string>> = {
  S047: 'v3/s047e.jpg',
  M013: 'v3/m037.jpg',
  M001: 'v3/m047.jpg',
  M017: 'v3/m048.jpg',
  M018: 'v3/m049.jpg',
  M022: 'v3/m046.jpg',
}

/** Padanan nama karakter lintas bahasa dan variasi ejaan komunitas ke nama kanonis katalog. */
const NAME_ALIASES: Readonly<Record<string, string>> = {
  zeke: 'siegfried',
  tiger: 'bengaltiger',
  zeussinsignia: 'zeusinsignia',
  sealordsinisignia: 'sealordsinsignia',
  timesofmiracle: 'timeofmiracles',
  elementofsuprise: 'elementofsurprise',
  triumphantretrun: 'triumphantreturn',
  lcrudetactics: 'crudetactics',
  masterjumitter: 'masterjumbo',
  hercules: 'herculesbeetle',
  goldalienegg: 'alienegggold',
  redknee: 'mexicanredkneetarantula',
}

const BANDAI_VERSIONS: readonly BandaiArtVersion[] = ['v4', 'v3', 'v2', 'v1']

function isBandaiVersion(v: string | undefined): v is BandaiArtVersion {
  return v === 'v1' || v === 'v2' || v === 'v3' || v === 'v4'
}

/** Menyeragamkan nama kartu tanpa tanda baca, akhiran edisi dalam kurung seperti (PAK), atau perbedaan ejaan. */
export function canonicalArtName(raw: string): string {
  const stripped = raw
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return NAME_ALIASES[stripped] ?? stripped
}

/** Menghapus ekor /revision/latest pada URL Fandom agar pemuatan lintas situs tidak tertolak HTTP 404. */
function cleanExternalUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (trimmed.includes('static.wikia.nocookie.net')) {
    return trimmed.replace(/\/revision\/.*$/i, '')
  }
  return trimmed
}

const BANDAI_CODES_BY_VER: Readonly<Record<BandaiArtVersion, ReadonlySet<string>>> = {
  v1: new Set((OFFICIAL_CATALOG.v1 ?? []).map((c) => c.code.toUpperCase())),
  v2: new Set((OFFICIAL_CATALOG.v2 ?? []).map((c) => c.code.toUpperCase())),
  v3: new Set((OFFICIAL_CATALOG.v3 ?? []).map((c) => c.code.toUpperCase())),
  v4: new Set((OFFICIAL_CATALOG.v4 ?? []).map((c) => c.code.toUpperCase())),
}

const BANDAI_NAME_BY_VER_CODE: Readonly<Record<BandaiArtVersion, ReadonlyMap<string, string>>> = {
  v1: new Map((OFFICIAL_CATALOG.v1 ?? []).map((c) => [c.code.toUpperCase(), canonicalArtName(c.name)])),
  v2: new Map((OFFICIAL_CATALOG.v2 ?? []).map((c) => [c.code.toUpperCase(), canonicalArtName(c.name)])),
  v3: new Map((OFFICIAL_CATALOG.v3 ?? []).map((c) => [c.code.toUpperCase(), canonicalArtName(c.name)])),
  v4: new Map((OFFICIAL_CATALOG.v4 ?? []).map((c) => [c.code.toUpperCase(), canonicalArtName(c.name)])),
}

/** Indeks nama kartu kanonis ke jalur gambar resmi Bandai Namco (mengutamakan cetakan terbaru v4 -> v1). */
const BANDAI_REL_BY_NAME: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  for (const ver of BANDAI_VERSIONS) {
    for (const card of OFFICIAL_CATALOG[ver] ?? []) {
      const key = canonicalArtName(card.name)
      if (!key) continue
      // Utamakan cetakan standar lebih dulu sebelum varian PAK saat mencocokkan nama biasa.
      if (!map.has(key) || (map.get(key)?.endsWith('pak.jpg') && !card.code.toUpperCase().endsWith('PAK'))) {
        map.set(key, `${ver}/${card.code.toLowerCase()}.jpg`)
      }
    }
  }
  return map
})()

/** Indeks nama kartu kanonis ke URL gambar eksternal terverifikasi (kartu eksklusif Klasik dan Evolution). */
const EXTERNAL_URL_BY_NAME: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  for (const cards of Object.values(OFFICIAL_CATALOG)) {
    for (const card of cards) {
      if (!card.externalImageUrl) continue
      const key = canonicalArtName(card.name)
      if (key && !map.has(key)) {
        map.set(key, cleanExternalUrl(card.externalImageUrl))
      }
    }
  }
  return map
})()

function bandaiRelForKnownCode(ver: BandaiArtVersion, upperCode: string): string | undefined {
  if (!upperCode) return undefined
  if (ver === 'v3' && V3_CUSTOM_FILE[upperCode]) {
    return V3_CUSTOM_FILE[upperCode]
  }
  if (BANDAI_CODES_BY_VER[ver].has(upperCode)) {
    return `${ver}/${upperCode.toLowerCase()}.jpg`
  }
  return undefined
}

function bandaiRelForExplicitTarget(ver: BandaiArtVersion, upperCode: string): string | undefined {
  if (!upperCode) return undefined
  if (ver === 'v3' && V3_CUSTOM_FILE[upperCode]) {
    return V3_CUSTOM_FILE[upperCode]
  }
  return `${ver}/${upperCode.toLowerCase()}.jpg`
}

function bandaiCanonicalNameFor(ver: BandaiArtVersion, upperCode: string): string | undefined {
  if (ver === 'v3') {
    if (upperCode === 'S047') return BANDAI_NAME_BY_VER_CODE.v3.get('S047E')
    if (upperCode === 'M013') return BANDAI_NAME_BY_VER_CODE.v3.get('M037')
    if (upperCode === 'M001') return BANDAI_NAME_BY_VER_CODE.v3.get('M047')
    if (upperCode === 'M017') return BANDAI_NAME_BY_VER_CODE.v3.get('M048')
    if (upperCode === 'M018') return BANDAI_NAME_BY_VER_CODE.v3.get('M049')
    if (upperCode === 'M022') return BANDAI_NAME_BY_VER_CODE.v3.get('M046')
  }
  return BANDAI_NAME_BY_VER_CODE[ver].get(upperCode)
}

function toBandaiUrls(rel: string): ResolvedCardArt {
  return {
    primary: `${PROXY_BASE}/${rel}`,
    fallback: `${OFFICIAL_BASE}/${rel}`,
  }
}

/**
 * Jalur relatif gambar resmi Bandai Namco untuk kartu langka saja (non-NORMAL).
 * Dipakai oleh komponen 3D Three.js sehingga selalu mengembalikan jalur same-origin yang aman dari CORS.
 */
export function rareCardArtPath(version: VersionId, code: string, rarity: CardRarity): string | undefined {
  if (rarity === 'NORMAL') return undefined
  const key = code.trim().toUpperCase()
  if (!key) return undefined
  if (version === 'v4') {
    return `v4/${key.toLowerCase()}.jpg`
  }
  if (version === 'v3') {
    if (V3_CUSTOM_FILE[key]) return V3_CUSTOM_FILE[key]
    return `v3/${key.toLowerCase()}.jpg`
  }
  if (version === 'v1' || version === 'v2') {
    return BANDAI_CODES_BY_VER[version].has(key) ? `${version}/${key.toLowerCase()}.jpg` : undefined
  }
  const match = (OFFICIAL_CATALOG[version] ?? []).find((c) => c.code.toUpperCase() === key)
  if (match?.artVersion && match.artCode) {
    return bandaiRelForExplicitTarget(match.artVersion, match.artCode.trim().toUpperCase())
  }
  return undefined
}

/** URL same-origin via proxy (/card-art/...) agar aman dipakai tekstur WebGL Three.js tanpa blokir CORS. */
export function rareCardArt(version: VersionId, code: string, rarity: CardRarity): string | undefined {
  const rel = rareCardArtPath(version, code, rarity)
  return rel ? `${PROXY_BASE}/${rel}` : undefined
}

/** URL langsung ke server resmi Bandai Namco sebagai cadangan elemen <img>. */
export function rareCardArtDirect(version: VersionId, code: string, rarity: CardRarity): string | undefined {
  const rel = rareCardArtPath(version, code, rarity)
  return rel ? `${OFFICIAL_BASE}/${rel}` : undefined
}

export interface CardArtInput {
  code: string
  name?: string
  artVersion?: BandaiArtVersion
  artCode?: string
  externalImageUrl?: string
}

export interface ResolvedCardArt {
  primary?: string
  fallback?: string
}

/**
 * Menentukan URL gambar kartu asli terbaik lintas seluruh 21 versi (AK+ v1..v6, Klasik c1..c6, Evolution e1..e8, e8dx).
 * Urutan prioritas:
 * 1. Pindaian resmi Bandai Namco (via artVersion/artCode yang valid, kode langsung v1..v4, atau pencocokan nama).
 * 2. Pindaian kartu asli arsip Wiki (externalImageUrl langsung maupun pencocokan nama bos Klasik/Evolution).
 * 3. Objek kosong bila kartu belum punya pindaian, agar CardVisual merender wajah kartu SVG holografik.
 */
export function resolveCardArt(card: CardArtInput, version?: VersionId): ResolvedCardArt {
  const codeKey = card.code.trim().toUpperCase()
  const catalogEntry = version
    ? (OFFICIAL_CATALOG[version] ?? []).find((c) => c.code.toUpperCase() === codeKey)
    : undefined

  const effectiveName = (card.name?.trim() || catalogEntry?.name || '').trim()
  const canonicalInputName = effectiveName ? canonicalArtName(effectiveName) : ''

  // 1a. Jika katalog resmi versi ini memiliki artVersion asli, utamakan langsung.
  if (catalogEntry?.artVersion) {
    const targetCode = (catalogEntry.artCode ?? catalogEntry.code).trim().toUpperCase()
    const rel = bandaiRelForExplicitTarget(catalogEntry.artVersion, targetCode)
    if (rel) return toBandaiUrls(rel)
  }

  // 1b. Jika pemanggil memberikan artVersion eksplisit, pastikan namanya selaras (menolak fallback palsu ke kartu lain).
  if (card.artVersion && isBandaiVersion(card.artVersion)) {
    const targetCode = (card.artCode ?? codeKey).trim().toUpperCase()
    const targetName = bandaiCanonicalNameFor(card.artVersion, targetCode)
    // Kode yang tidak ada di daftar Bandai versi itu tidak boleh diarahkan ke situs Bandai (gambarnya tidak ada).
    const nameMatches = Boolean(targetName) && (!canonicalInputName || canonicalInputName === targetName)
    if (nameMatches) {
      const rel = bandaiRelForExplicitTarget(card.artVersion, targetCode)
      if (rel) return toBandaiUrls(rel)
    }
  }

  // 1c. Kode resmi atau kode urutan mesin langsung pada AK+ Ver. 1 sampai Ver. 4.
  if (isBandaiVersion(version) && codeKey) {
    const targetName = bandaiCanonicalNameFor(version, codeKey)
    const nameMatches = !canonicalInputName || !targetName || canonicalInputName === targetName
    if (nameMatches) {
      const rel = bandaiRelForKnownCode(version, codeKey)
      if (rel) return toBandaiUrls(rel)
    }
  }

  // 1d. Pencocokan lintas era berdasarkan nama kartu ke pindaian resmi Bandai AK+ v4 -> v1.
  if (canonicalInputName) {
    if (codeKey.endsWith('PAK')) {
      for (const ver of BANDAI_VERSIONS) {
        const pakMatch = (OFFICIAL_CATALOG[ver] ?? []).find(
          (c) => c.code.toUpperCase().endsWith('PAK') && canonicalArtName(c.name) === canonicalInputName,
        )
        if (pakMatch) return toBandaiUrls(`${ver}/${pakMatch.code.toLowerCase()}.jpg`)
      }
    }
    const byNameRel = BANDAI_REL_BY_NAME.get(canonicalInputName)
    if (byNameRel) return toBandaiUrls(byNameRel)
  }

  // 2. Gunakan externalImageUrl yang terverifikasi (baik dari properti kartu, katalog, maupun indeks nama).
  const directExternal = card.externalImageUrl || catalogEntry?.externalImageUrl
  if (directExternal) {
    const cleaned = cleanExternalUrl(directExternal)
    if (cleaned) return { primary: cleaned }
  }

  if (canonicalInputName) {
    const indexedExternal = EXTERNAL_URL_BY_NAME.get(canonicalInputName)
    if (indexedExternal) return { primary: indexedExternal }
  }

  return {}
}
