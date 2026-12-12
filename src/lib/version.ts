import { useEffect, useState } from 'react'

export type VersionStatus = 'live' | 'building' | 'upcoming'

/**
 * Versi Animal Kaiser+ dengan jadwal mulai operasi di Asia (termasuk Indonesia), menurut Bandai Namco Amusement.
 * live = sudah bisa dilacak, building = sudah rilis tapi data urutannya belum ada, upcoming = belum rilis.
 * Versi baru (Ver. 7, Evolution, dan seterusnya) cukup ditambah di sini.
 */
export const VERSIONS = [
  { id: 'v1', label: 'Ver. 1', badge: 'V1', status: 'building', since: 'Februari 2025' },
  { id: 'v2', label: 'Ver. 2', badge: 'V2', status: 'building', since: 'Juni 2025' },
  { id: 'v3', label: 'Ver. 3', badge: 'V3', status: 'live', since: 'Desember 2025' },
  { id: 'v4', label: 'Ver. 4', badge: 'V4', status: 'live', since: 'Juni 2026' },
  { id: 'v5', label: 'Ver. 5', badge: 'V5', status: 'upcoming', since: undefined },
  { id: 'v6', label: 'Ver. 6', badge: 'V6', status: 'upcoming', since: undefined },
] as const satisfies readonly { id: string; label: string; badge: string; status: VersionStatus; since: string | undefined }[]

export type Version = (typeof VERSIONS)[number]
export type VersionId = Version['id']

/** Halaman utama: versi yang sudah bisa dilacak. */
export const MAIN_VERSION: VersionId = 'v4'

export const versionById = (id: VersionId): Version => VERSIONS.find((v) => v.id === id)!

export const isLive = (id: VersionId): boolean => versionById(id).status === 'live'

/** Awalan kunci localStorage per versi. Ver. 4 tetap 'ak4' agar catatan lama tidak hilang. */
export const storagePrefix = (id: VersionId): string => `ak${id.slice(1)}`

function readVersion(): VersionId {
  const hash = window.location.hash.slice(1).toLowerCase()
  return VERSIONS.find((v) => v.id === hash)?.id ?? MAIN_VERSION
}

export function useVersion() {
  const [version, setVersion] = useState(readVersion)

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
    window.history.pushState(null, '', id === MAIN_VERSION ? window.location.pathname + window.location.search : `#${id}`)
    setVersion(id)
    window.scrollTo({ top: 0 })
  }

  return [version, go] as const
}
