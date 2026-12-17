import { useCallback, useEffect, useState } from 'react'

interface WebkitDoc extends Document {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

interface WebkitEl extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

/** Abaikan pintasan keyboard tunggal ketika fokus sedang berada di elemen input teks atau area edit. */
export function shouldIgnoreShortcutTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as HTMLElement
  const tag = el.tagName?.toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (el.isContentEditable) return true
  if (typeof el.getAttribute === 'function' && el.getAttribute('contenteditable') === 'true') return true
  return false
}

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null
  const doc = document as WebkitDoc
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

export function isNativeFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as WebkitDoc
  const root = document.documentElement as WebkitEl
  const enabled = Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled)
  const hasMethod = Boolean(root.requestFullscreen || root.webkitRequestFullscreen)
  return enabled && hasMethod
}

export function useFullscreen(options?: { enableShortcut?: boolean }) {
  const enableShortcut = options?.enableShortcut ?? true
  const [nativeActive, setNativeActive] = useState<boolean>(() => Boolean(getNativeFullscreenElement()))
  const [fallbackActive, setFallbackActive] = useState(false)
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const nativeSupported = isNativeFullscreenSupported()

  useEffect(() => {
    const syncNative = () => {
      const active = Boolean(getNativeFullscreenElement())
      setNativeActive(active)
      if (active) setFallbackActive(false)
    }
    const onError = () => {
      setNativeActive(false)
      setFallbackActive(true)
      setStatusNote('Layar penuh native ditolak browser. Mode layar penuh tampilan aktif.')
    }
    document.addEventListener('fullscreenchange', syncNative)
    document.addEventListener('webkitfullscreenchange', syncNative)
    document.addEventListener('fullscreenerror', onError)
    document.addEventListener('webkitfullscreenerror', onError)
    return () => {
      document.removeEventListener('fullscreenchange', syncNative)
      document.removeEventListener('webkitfullscreenchange', syncNative)
      document.removeEventListener('fullscreenerror', onError)
      document.removeEventListener('webkitfullscreenerror', onError)
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.pseudoFullscreen = fallbackActive ? 'true' : 'false'
  }, [fallbackActive])

  useEffect(() => {
    if (!statusNote) return
    const t = setTimeout(() => setStatusNote(null), 4000)
    return () => clearTimeout(t)
  }, [statusNote])

  const enterFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return
    const root = document.documentElement as WebkitEl
    if (!isNativeFullscreenSupported()) {
      setFallbackActive(true)
      setStatusNote('Browser ini memakai mode layar penuh tampilan.')
      return
    }
    try {
      if (root.requestFullscreen) {
        await root.requestFullscreen()
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen()
      } else {
        setFallbackActive(true)
      }
      setNativeActive(true)
      setFallbackActive(false)
    } catch {
      setFallbackActive(true)
      setStatusNote('Layar penuh native dibatasi. Mode tampilan penuh diaktifkan.')
    }
  }, [])

  const exitFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return
    const doc = document as WebkitDoc
    setFallbackActive(false)
    if (!getNativeFullscreenElement()) {
      setNativeActive(false)
      return
    }
    try {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen()
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen()
      }
    } catch {
      // Abaikan error keluar dari native fullscreen
    }
    setNativeActive(false)
  }, [])

  const isFullscreen = nativeActive || fallbackActive

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen()
    } else {
      void enterFullscreen()
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen])

  useEffect(() => {
    if (!enableShortcut) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (shouldIgnoreShortcutTarget(e.target) || shouldIgnoreShortcutTarget(document.activeElement)) return

      if (e.key === 'f' || e.key === 'F') {
        const openDialog = document.querySelector('[role="dialog"][aria-modal="true"]')
        if (openDialog && openDialog.querySelector('input, textarea, select')) return
        e.preventDefault()
        toggleFullscreen()
      } else if (e.key === 'Escape' && fallbackActive && !getNativeFullscreenElement()) {
        setFallbackActive(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enableShortcut, toggleFullscreen, fallbackActive])

  return {
    isFullscreen,
    nativeActive,
    fallbackActive,
    nativeSupported,
    statusNote,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    clearStatusNote: () => setStatusNote(null),
  } as const
}
