import { useEffect, useState, type MouseEvent } from 'react'

/**
 * Halaman utama konsol:
 * - home: Beranda konsol Velvet Crimson (ringkasan pop-out, trio deck, hadiah 3D, cincin statistik)
 * - deck: Pelacak mesin 4x150 (V3 & V4) atau Mode Catat Tanpa Sequence / Log Lapangan (V1, V2, V5 SG, Klasik, Evo)
 * - decks: Rekomendasi Deck (Juara Turnamen, Resmi Bandai, Lintas Versi, dan Meja Racik G-T-P)
 * - sequence: Tabel daftar urutan 150 slot lengkap (atau tabel rekaman lapangan)
 * - collection: Binder koleksi kartu bergambar per versi (Ver. 1 sampai Evo 8 DX)
 * - faq & about: Panduan mesin, aturan G-T-P + Miracle, dan informasi proyek
 */
export type Page = 'home' | 'deck' | 'decks' | 'sequence' | 'collection' | 'faq' | 'about'

export const PAGE_PATH: Record<Page, string> = {
  home: '/',
  deck: '/deck',
  decks: '/rekomendasi',
  sequence: '/urutan',
  collection: '/koleksi',
  faq: '/faq',
  about: '/tentang',
}

export function pageFromPath(path: string): Page {
  const clean = path.toLowerCase().replace(/\/+$/, '') || '/'
  return (Object.keys(PAGE_PATH) as Page[]).find((p) => PAGE_PATH[p] === clean) ?? 'home'
}

export function usePage() {
  const [page, setPage] = useState<Page>(() => pageFromPath(window.location.pathname))

  useEffect(() => {
    const sync = () => setPage(pageFromPath(window.location.pathname))
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  const go = (next: Page) => {
    if (next === pageFromPath(window.location.pathname)) return
    window.history.pushState(null, '', PAGE_PATH[next] + window.location.hash)
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  return [page, go] as const
}

/** Klik biasa pindah halaman tanpa memuat ulang. Ctrl/Cmd+klik tetap membuka tab baru. */
export function linkClick(go: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go()
  }
}
