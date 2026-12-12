import type { CardRarity } from '@/types/sequence'
import type { VersionId } from '@/lib/version'

const OFFICIAL_BASE = 'https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist'
const PROXY_BASE = '/card-art'

/** Kartu Miracle Ver. 3 yang file gambarnya berada di folder v4 pada situs resmi Bandai Namco. */
const V3_SHARED_IN_V4 = new Set(['M001', 'M017', 'M018', 'M022'])

/** Nama file khusus yang memakai akhiran berbeda dari kode di daftar urutan. */
const V3_CUSTOM_FILE: Readonly<Record<string, string>> = {
  S047: 'v3/s047e.jpg',
}

/**
 * Jalur relatif gambar resmi untuk kartu langka saja (non-NORMAL).
 * Seluruh 31 kartu langka Ver. 4 dan 28 kartu langka Ver. 3 sudah diverifikasi tersedia.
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
    const folder = V3_SHARED_IN_V4.has(key) ? 'v4' : 'v3'
    return `${folder}/${key.toLowerCase()}.jpg`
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
