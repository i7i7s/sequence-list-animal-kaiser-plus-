import { useEffect, useState } from 'react'

export type VersionStatus = 'live' | 'field' | 'archive'
export type VersionEra = 'plus' | 'classic' | 'evo'

export interface VersionInfo {
  readonly id: string
  readonly label: string
  readonly shortLabel: string
  readonly badge: string
  readonly pip?: string
  readonly era: VersionEra
  readonly status: VersionStatus
  /** True bila tabel urutan mesin 4 x 150 sudah tersedia (AK+ Ver. 3 & Ver. 4). */
  readonly hasSequence: boolean
  /** True bila pemain dapat menambahkan kartu baru langsung dari lapangan (misalnya Ver. 5 Singapura). */
  readonly allowCustomCards: boolean
  readonly since?: string
  readonly regionNote?: string
}

export const ERA_LABELS: Record<VersionEra, { title: string; short: string; subtitle: string }> = {
  plus: {
    title: 'Animal Kaiser Plus+',
    short: 'AK+ Plus',
    subtitle: 'Seri mesin terbaru 2025 hingga sekarang (termasuk Ver. 5 Singapura)',
  },
  classic: {
    title: 'Animal Kaiser Klasik',
    short: 'Klasik V1-V6',
    subtitle: 'Era orisinal Ver. 1 sampai Ver. 6 yang menjadi fondasi kartu Plus+',
  },
  evo: {
    title: 'Animal Kaiser Evolution',
    short: 'Evo 1-8 DX',
    subtitle: 'Era Evolution 1 sampai Evolution 8 DX beserta kartu Bos Turnamen',
  },
}

/**
 * Seluruh 21 versi lintas 3 era:
 * - AK+ Plus: Ver. 1 sampai Ver. 6 (Ver. 3 & Ver. 4 memiliki sequence 4x150; Ver. 5 sudah rilis di Singapura).
 * - Klasik: Ver. 1 sampai Ver. 6.
 * - Evolution: Evo 1 sampai Evo 8 dan Evo 8 DX.
 * Semua versi membuka penuh Binder Koleksi, Mode Catat Kartu (Sequence / Log Lapangan), dan Rekomendasi Deck.
 */
export const VERSIONS = [
  // Era 1: Animal Kaiser Plus+ (urut kronologis Ver. 1 sampai Ver. 6)
  { id: 'v1', label: 'AK+ Ver. 1', shortLabel: 'Ver. 1', badge: 'V1', pip: '78', era: 'plus', status: 'field', hasSequence: false, allowCustomCards: true, since: 'Februari 2025', regionNote: '78 Kartu Resmi • Log + Binder' },
  { id: 'v2', label: 'AK+ Ver. 2', shortLabel: 'Ver. 2', badge: 'V2', pip: '79', era: 'plus', status: 'field', hasSequence: false, allowCustomCards: true, since: 'Juni 2025', regionNote: '79 Kartu Resmi • Log + Binder' },
  { id: 'v3', label: 'AK+ Ver. 3', shortLabel: 'Ver. 3', badge: 'V3', pip: 'SEQ', era: 'plus', status: 'live', hasSequence: true, allowCustomCards: false, since: 'Desember 2025', regionNote: '4x150 Sequence Aktif' },
  { id: 'v4', label: 'AK+ Ver. 4', shortLabel: 'Ver. 4', badge: 'V4', pip: 'SEQ', era: 'plus', status: 'live', hasSequence: true, allowCustomCards: false, since: 'Juni 2026', regionNote: '4x150 Sequence Aktif' },
  { id: 'v5', label: 'AK+ Ver. 5 SG', shortLabel: 'Ver. 5 SG', badge: 'V5', pip: 'SG', era: 'plus', status: 'field', hasSequence: false, allowCustomCards: true, since: 'Desember 2026', regionNote: '77 Kartu Ver. 5 (Scorch) • Log Lapangan' },
  { id: 'v6', label: 'AK+ Ver. 6', shortLabel: 'Ver. 6', badge: 'V6', pip: '80', era: 'plus', status: 'field', hasSequence: false, allowCustomCards: true, since: 'Proyeksi 2027', regionNote: '80 Kartu Ver. 6 (Atlas) • Proyeksi' },

  // Era 2: Animal Kaiser Klasik (Ver. 1 - Ver. 6)
  { id: 'c1', label: 'Klasik Ver. 1', shortLabel: 'Klasik 1', badge: 'C1', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Binder Koleksi & Log Mesin' },
  { id: 'c2', label: 'Klasik Ver. 2', shortLabel: 'Klasik 2', badge: 'C2', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Binder Koleksi & Log Mesin' },
  { id: 'c3', label: 'Klasik Ver. 3', shortLabel: 'Klasik 3', badge: 'C3', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Binder Koleksi & Log Mesin' },
  { id: 'c4', label: 'Klasik Ver. 4', shortLabel: 'Klasik 4', badge: 'C4', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Debut Siegfried & PAK' },
  { id: 'c5', label: 'Klasik Ver. 5', shortLabel: 'Klasik 5', badge: 'C5', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Debut Scorch & White Knights (Vrede)' },
  { id: 'c6', label: 'Klasik Ver. 6', shortLabel: 'Klasik 6', badge: 'C6', era: 'classic', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Klasik', regionNote: 'Debut Atlas & Dark Force (Yokozuna)' },

  // Era 3: Animal Kaiser Evolution (Evo 1 - Evo 8 DX)
  { id: 'e1', label: 'Evolution 1', shortLabel: 'Evo 1', badge: 'E1', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Debut Galleon & Forgotten Beasts' },
  { id: 'e2', label: 'Evolution 2', shortLabel: 'Evo 2', badge: 'E2', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Debut Master Leo & Death Scorch' },
  { id: 'e3', label: 'Evolution 3', shortLabel: 'Evo 3', badge: 'E3', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Ninja Trained Siegfried & Kaiser Coral' },
  { id: 'e4', label: 'Evolution 4', shortLabel: 'Evo 4', badge: 'E4', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Zangetsu & Mecha Animals' },
  { id: 'e5', label: 'Evolution 5', shortLabel: 'Evo 5', badge: 'E5', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Brutus, Mecha Lion-Elite & Villain Beasts' },
  { id: 'e6', label: 'Evolution 6', shortLabel: 'Evo 6', badge: 'E6', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Emperor Vertus, Master Apollo & Battle Cards' },
  { id: 'e7', label: 'Evolution 7', shortLabel: 'Evo 7', badge: 'E7', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: 'Armageddon Vertus, Admiral Eraser & 7 Kaiser Rare' },
  { id: 'e8', label: 'Evolution 8', shortLabel: 'Evo 8', badge: 'E8', pip: '86', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Era Evolution', regionNote: '6 Bos Ultra & 7 Kaiser Rare (86 Kartu)' },
  { id: 'e8dx', label: 'Evolution 8 DX', shortLabel: 'Evo 8 DX', badge: 'DX', pip: '83', era: 'evo', status: 'archive', hasSequence: false, allowCustomCards: true, since: 'Final Evolution', regionNote: '16 Battle Card VS02-VS20 (83 Kartu)' },
] as const satisfies readonly VersionInfo[]

export type Version = (typeof VERSIONS)[number]
export type VersionId = Version['id']

export const MAIN_VERSION: VersionId = 'v4'

export const versionById = (id: VersionId): Version => VERSIONS.find((v) => v.id === id) ?? VERSIONS[0]

export const versionsByEra = (era: VersionEra): readonly Version[] => VERSIONS.filter((v) => v.era === era)

/** True hanya jika tabel urutan 4x150 tersedia (v3 dan v4). Versi lain memakai Mode Catat Tanpa Sequence. */
export const hasSequenceData = (id: VersionId): boolean => versionById(id).hasSequence

/** Alias kompatibilitas untuk kode lama yang mengecek ketersediaan sequence 4x150. */
export const isLive = (id: VersionId): boolean => hasSequenceData(id)

/**
 * Awalan kunci localStorage per versi.
 * Penting: v1..v6 tetap menghasilkan 'ak1'..'ak6' agar data lama pengguna (`ak4:history`, `ak4:owned`, `ak3:*`) 100% aman.
 * Versi klasik memakai 'akc1'..'akc6' dan Evolution memakai 'ake1'..'ake8' serta 'ake8dx'.
 */
export function storagePrefix(id: VersionId): string {
  if (id.startsWith('v')) return `ak${id.slice(1)}`
  return `ak${id}`
}

function readVersion(): VersionId {
  const hash = window.location.hash.slice(1).toLowerCase()
  return VERSIONS.find((v) => v.id === hash)?.id ?? MAIN_VERSION
}

export function useVersion() {
  const [version, setVersion] = useState<VersionId>(readVersion)

  useEffect(() => {
    const sync = () => setVersion(readVersion())
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const go = (id: VersionId) => {
    if (id === version) return
    window.history.pushState(null, '', id === MAIN_VERSION ? window.location.pathname + window.location.search : `${window.location.pathname}${window.location.search}#${id}`)
    setVersion(id)
    window.scrollTo({ top: 0 })
  }

  return [version, go] as const
}
