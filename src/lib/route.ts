import { useEffect, useState, type MouseEvent } from 'react'

/**
 * Halaman aplikasi: beranda (dashboard), catat kartu, daftar urutan lengkap, koleksi, FAQ, dan tentang.
 * Versi tetap memakai #v1, #v2, dan seterusnya. Alamat yang tidak dikenal kembali ke beranda.
 */
export type Page = 'home' | 'deck' | 'sequence' | 'collection' | 'faq' | 'about'

export const PAGE_PATH: Record<Page, string> = { home: '/', deck: '/deck', sequence: '/urutan', collection: '/koleksi', faq: '/faq', about: '/tentang' }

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
