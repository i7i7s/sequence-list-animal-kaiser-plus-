import { useCallback, useEffect, useState } from 'react'
import {
  OFFICIAL_CATALOG,
  type CatalogCard,
  type GtpSlot,
  type MiracleType,
} from '@/data/catalog'
import type { Engine } from '@/data'
import { resolveCardArt } from '@/lib/art'
import { storagePrefix, type VersionId } from '@/lib/version'
import type { CardCategory } from '@/types/sequence'

export type { CatalogCard, GtpSlot, MiracleType }

const COLLECTION_SYNC_EVENT = 'ak:collection-sync'

interface CollectionSyncDetail {
  version: VersionId
  kind: 'owned' | 'custom'
}

/**
 * Pemetaan dua arah 6 kartu Ver. 3 yang kode cetakan resminya berbeda dari kode daftar urutan mesin:
 * M046 <-> M022 (Black Hole), M047 <-> M001 (Crashing Moon), M048 <-> M017 (Giant Meteor),
 * M049 <-> M018 (Ice Meteor), M037 <-> M013 (Giant Melon), S047E <-> S047 (Swift Blow).
 */
export const V3_DUAL_CODE_MAP: Readonly<Record<string, string>> = {
  M046: 'M022',
  M022: 'M046',
  M047: 'M001',
  M001: 'M047',
  M048: 'M017',
  M017: 'M048',
  M049: 'M018',
  M018: 'M049',
  M037: 'M013',
  M013: 'M037',
  S047E: 'S047',
  S047: 'S047E',
}

/** Semua kartu resmi satu versi dari katalog multi-era. */
export function catalogFor(version: VersionId): readonly CatalogCard[] {
  return OFFICIAL_CATALOG[version] ?? []
}

function customStorageKey(version: VersionId): string {
  return `${storagePrefix(version)}:custom-cards`
}

function ownedStorageKey(version: VersionId): string {
  return `${storagePrefix(version)}:owned`
}

function isValidCategory(val: unknown): val is CardCategory {
  return val === 'ANIMAL' || val === 'STRONG' || val === 'MIRACLE'
}

function readStoredCustomCards(version: VersionId): CatalogCard[] {
  if (typeof window === 'undefined') return []
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(customStorageKey(version)) ?? '[]')
    if (!Array.isArray(raw)) return []
    const seen = new Set<string>()
    const list: CatalogCard[] = []
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Partial<CatalogCard>
      if (typeof rec.code !== 'string' || typeof rec.name !== 'string' || !isValidCategory(rec.category)) {
        continue
      }
      const code = rec.code.trim().toUpperCase()
      const name = rec.name.trim()
      if (!code || !name || seen.has(code)) continue
      seen.add(code)
      list.push({
        ...rec,
        code,
        name,
        category: rec.category,
        isCustom: true,
      })
    }
    return list
  } catch {
    return []
  }
}

function writeStoredCustomCards(version: VersionId, cards: readonly CatalogCard[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(customStorageKey(version), JSON.stringify(cards))
  } catch {
    // Penyimpanan penuh atau mode privat: perubahan tetap aktif selama halaman terbuka.
  }
}

function emitCollectionSync(detail: CollectionSyncDetail): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<CollectionSyncDetail>(COLLECTION_SYNC_EVENT, { detail }))
}

/**
 * Menggabungkan katalog resmi satu versi dengan kartu temuan lapangan (custom cards) tanpa kode ganda.
 * Jika customCards tidak diberikan, otomatis membaca simpanan lokal versi tersebut.
 */
export function fullCatalogFor(
  version: VersionId,
  customCards?: readonly CatalogCard[],
): readonly CatalogCard[] {
  const official = catalogFor(version)
  const extras = customCards ?? readStoredCustomCards(version)
  if (extras.length === 0) return official

  const seen = new Set<string>(official.map((c) => c.code.toUpperCase()))
  const merged: CatalogCard[] = [...official]
  for (const item of extras) {
    const code = item.code.trim().toUpperCase()
    const name = item.name.trim()
    if (!code || !name || seen.has(code)) continue
    seen.add(code)
    merged.push({ ...item, code, name, isCustom: true })
  }
  return merged
}

/** Gambar kartu katalog dengan resolusi lintas versi dan cadangan langsung ke Bandai Namco atau arsip Wiki. */
export function catalogArt(version: VersionId, code: string): { proxy: string; direct: string } {
  const resolved = resolveCardArt({ code }, version)
  if (resolved.primary) {
    return {
      proxy: resolved.primary,
      direct: resolved.fallback ?? resolved.primary,
    }
  }
  const file = `${version}/${code.trim().toLowerCase()}.jpg`
  return {
    proxy: `/card-art/${file}`,
    direct: `https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/${file}`,
  }
}

export interface CardLookupEngine {
  readonly CARDS: Readonly<Record<string, { readonly code: string; readonly name: string }>>
  readonly ALL_CARDS: readonly { readonly code: string; readonly name: string }[]
}

/**
 * Mencocokkan kode kartu antara katalog resmi dan tabel urutan mesin secara dua arah.
 * Menangani keenam kode ganda Ver. 3 (M046 <-> M022, M047 <-> M001, M048 <-> M017,
 * M049 <-> M018, M037 <-> M013, S047E <-> S047) sebelum mencocokkan nama kartu.
 */
export function trackerCode(
  card: Pick<CatalogCard, 'code'> & { name?: string },
  engine: Pick<Engine, 'CARDS' | 'ALL_CARDS'> | CardLookupEngine,
): string | undefined {
  const upper = card.code.trim().toUpperCase()
  if (engine.CARDS[card.code]) return card.code
  if (engine.CARDS[upper]) return upper
  const dual = V3_DUAL_CODE_MAP[upper]
  if (dual && engine.CARDS[dual]) return dual
  if (card.name) {
    const target = sameName(card.name)
    return engine.ALL_CARDS.find((c) => sameName(c.name) === target)?.code
  }
  return undefined
}

/** Nama tanpa tanda baca untuk pencocokan longgar, misalnya "Kid, the Tiger" sama dengan "Kid the Tiger". */
export const sameName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

export interface CollectionStats {
  total: number
  owned: number
  missing: number
  byCategory: Record<CardCategory, { owned: number; total: number }>
}

export function collectionStats(catalog: readonly CatalogCard[], owned: ReadonlySet<string>): CollectionStats {
  const byCategory: CollectionStats['byCategory'] = {
    ANIMAL: { owned: 0, total: 0 },
    STRONG: { owned: 0, total: 0 },
    MIRACLE: { owned: 0, total: 0 },
  }
  let ownedCount = 0
  for (const card of catalog) {
    byCategory[card.category].total++
    if (owned.has(card.code) || owned.has(card.code.toUpperCase())) {
      byCategory[card.category].owned++
      ownedCount++
    }
  }
  return { total: catalog.length, owned: ownedCount, missing: catalog.length - ownedCount, byCategory }
}

function readValidOwnedSet(version: VersionId): ReadonlySet<string> {
  if (typeof window === 'undefined') return new Set()
  const valid = new Set(fullCatalogFor(version).map((c) => c.code.toUpperCase()))
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(ownedStorageKey(version)) ?? '[]')
    if (!Array.isArray(raw)) return new Set()
    const out = new Set<string>()
    for (const item of raw) {
      if (typeof item !== 'string') continue
      const upper = item.trim().toUpperCase()
      if (valid.has(upper)) out.add(upper)
    }
    return out
  } catch {
    return new Set()
  }
}

function writeOwnedSet(version: VersionId, set: ReadonlySet<string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ownedStorageKey(version), JSON.stringify([...set]))
  } catch {
    // Penyimpanan penuh atau mode privat: tanda tetap berlaku selama halaman terbuka.
  }
}

/**
 * Mengelola daftar kartu tambahan pemain per versi di `${storagePrefix(version)}:custom-cards`.
 * Memungkinkan pemain mencatat kartu baru dari mesin AK+ Ver. 5 Singapura maupun kartu langka Klasik/Evolution.
 */
export function useCustomCards(version: VersionId) {
  const [state, setState] = useState<{ version: VersionId; cards: readonly CatalogCard[] }>(() => ({
    version,
    cards: readStoredCustomCards(version),
  }))

  const customCards = state.version === version ? state.cards : readStoredCustomCards(version)

  useEffect(() => {
    setState({ version, cards: readStoredCustomCards(version) })

    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<CollectionSyncDetail>).detail
      if (!detail || (detail.version === version && detail.kind === 'custom')) {
        setState({ version, cards: readStoredCustomCards(version) })
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === customStorageKey(version)) {
        setState({ version, cards: readStoredCustomCards(version) })
      }
    }

    window.addEventListener(COLLECTION_SYNC_EVENT, onSync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(COLLECTION_SYNC_EVENT, onSync)
      window.removeEventListener('storage', onStorage)
    }
  }, [version])

  const addCustomCard = useCallback(
    (card: CatalogCard) => {
      const code = card.code.trim().toUpperCase()
      const name = card.name.trim()
      if (!code || !name) return

      const normalized: CatalogCard = {
        ...card,
        code,
        name,
        isCustom: true,
      }

      const current = readStoredCustomCards(version)
      const next = [normalized, ...current.filter((c) => c.code.toUpperCase() !== code)]
      writeStoredCustomCards(version, next)
      setState({ version, cards: next })
      emitCollectionSync({ version, kind: 'custom' })
    },
    [version],
  )

  const removeCustomCard = useCallback(
    (code: string) => {
      const target = code.trim().toUpperCase()
      if (!target) return

      const current = readStoredCustomCards(version)
      const next = current.filter((c) => c.code.toUpperCase() !== target)
      writeStoredCustomCards(version, next)
      setState({ version, cards: next })
      emitCollectionSync({ version, kind: 'custom' })

      // Bersihkan tanda kepemilikan jika kode tersebut bukan bagian dari katalog resmi.
      const officialCodes = new Set(catalogFor(version).map((c) => c.code.toUpperCase()))
      if (!officialCodes.has(target)) {
        const currentOwned = readValidOwnedSet(version)
        if (currentOwned.has(target)) {
          const nextOwned = new Set(currentOwned)
          nextOwned.delete(target)
          writeOwnedSet(version, nextOwned)
        }
        emitCollectionSync({ version, kind: 'owned' })
      }
    },
    [version],
  )

  return { customCards, addCustomCard, removeCustomCard }
}

/**
 * Kartu yang sudah dimiliki per versi (`ak4:owned`, `ak5:owned`, `akc6:owned`, `ake8:owned`),
 * mencakup kartu resmi maupun kartu tambahan yang disimpan lewat useCustomCards.
 */
export function useOwnedCards(version: VersionId) {
  const [state, setState] = useState<{ version: VersionId; owned: ReadonlySet<string> }>(() => ({
    version,
    owned: readValidOwnedSet(version),
  }))

  const owned = state.version === version ? state.owned : readValidOwnedSet(version)

  useEffect(() => {
    setState({ version, owned: readValidOwnedSet(version) })

    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<CollectionSyncDetail>).detail
      if (!detail || detail.version === version) {
        setState({ version, owned: readValidOwnedSet(version) })
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === ownedStorageKey(version) || e.key === customStorageKey(version)) {
        setState({ version, owned: readValidOwnedSet(version) })
      }
    }

    window.addEventListener(COLLECTION_SYNC_EVENT, onSync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(COLLECTION_SYNC_EVENT, onSync)
      window.removeEventListener('storage', onStorage)
    }
  }, [version])

  const toggle = useCallback(
    (code: string) => {
      const target = code.trim().toUpperCase()
      if (!target) return
      const valid = new Set(fullCatalogFor(version).map((c) => c.code.toUpperCase()))
      if (!valid.has(target)) return

      const current = readValidOwnedSet(version)
      const next = new Set(current)
      if (next.has(target)) next.delete(target)
      else next.add(target)

      writeOwnedSet(version, next)
      setState({ version, owned: next })
      emitCollectionSync({ version, kind: 'owned' })
    },
    [version],
  )

  const clear = useCallback(() => {
    const empty = new Set<string>()
    writeOwnedSet(version, empty)
    setState({ version, owned: empty })
    emitCollectionSync({ version, kind: 'owned' })
  }, [version])

  return { owned, toggle, clear }
}
