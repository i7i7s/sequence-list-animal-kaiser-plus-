import { useEffect, useState } from 'react'
import { OFFICIAL_CATALOG, type CatalogCard } from '@/data/catalog'
import type { Engine } from '@/data'
import type { CardCategory } from '@/types/sequence'
import { storagePrefix, type VersionId } from '@/lib/version'

export type { CatalogCard }

/** Semua kartu resmi satu versi, sesuai daftar kartu Bandai Namco. */
export function catalogFor(version: VersionId): readonly CatalogCard[] {
  return OFFICIAL_CATALOG[version] ?? []
}

/** Gambar resmi kartu katalog. Folder gambar Bandai Namco dipisah per versi, jadi kodenya selalu cocok. */
export function catalogArt(version: VersionId, code: string): { proxy: string; direct: string } {
  const file = `${version}/${code.toLowerCase()}.jpg`
  return { proxy: `/card-art/${file}`, direct: `https://bandainamco-am.co.jp/am/vg/akplus/images/cardlist/${file}` }
}

/**
 * Kode kartu yang sama di daftar urutan mesin. Daftar urutan Ver. 3 memakai kode lama untuk 6 kartu
 * (misalnya Black Hole tercetak M046 di katalog resmi, tapi M022 di daftar urutan), jadi dicocokkan lewat nama.
 */
export function trackerCode(card: CatalogCard, engine: Pick<Engine, 'CARDS' | 'ALL_CARDS'>): string | undefined {
  if (engine.CARDS[card.code]) return card.code
  const name = sameName(card.name)
  return engine.ALL_CARDS.find((c) => sameName(c.name) === name)?.code
}

/** Nama untuk dicocokkan tanpa tanda baca, misalnya "Kid, the Tiger" sama dengan "Kid the Tiger". */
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
    if (owned.has(card.code)) {
      byCategory[card.category].owned++
      ownedCount++
    }
  }
  return { total: catalog.length, owned: ownedCount, missing: catalog.length - ownedCount, byCategory }
}

/** Kartu yang sudah dimiliki, tersimpan per versi di browser (`ak4:owned`, `ak3:owned`). */
export function useOwnedCards(version: VersionId) {
  const key = `${storagePrefix(version)}:owned`
  const [owned, setOwned] = useState<ReadonlySet<string>>(() => {
    const valid = new Set(catalogFor(version).map((c) => c.code))
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return new Set(Array.isArray(raw) ? raw.filter((c): c is string => typeof c === 'string' && valid.has(c)) : [])
    } catch {
      return new Set()
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify([...owned]))
    } catch {
      // Penyimpanan penuh atau mode privat: tanda tetap berlaku selama halaman terbuka.
    }
  }, [key, owned])

  const toggle = (code: string) =>
    setOwned((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })

  const clear = () => setOwned(new Set())

  return { owned, toggle, clear }
}
