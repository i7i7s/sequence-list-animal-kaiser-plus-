import { useEffect, useState } from 'react'

export type GraphicsQualityPref = 'auto' | 'low' | 'high'
export type EffectiveGraphicsQuality = 'low' | 'high'
export type ReducedMotionPref = 'system' | 'on' | 'off'

export interface ConsoleSettings {
  graphicsQuality: GraphicsQualityPref
  reducedMotion: ReducedMotionPref
  sidebarCollapsed: boolean | null
  onboardingDone: boolean
  introAutoPlay: boolean
}

export const SETTINGS_KEY = 'ak:settings'
export const INTRO_SEEN_KEY = 'ak:intro-seen'

export const DEFAULT_SETTINGS: ConsoleSettings = {
  graphicsQuality: 'auto',
  reducedMotion: 'system',
  sidebarCollapsed: null,
  onboardingDone: false,
  introAutoPlay: true,
}

const listeners = new Set<(s: ConsoleSettings) => void>()

function isGraphicsPref(v: unknown): v is GraphicsQualityPref {
  return v === 'auto' || v === 'low' || v === 'high'
}

function isMotionPref(v: unknown): v is ReducedMotionPref {
  return v === 'system' || v === 'on' || v === 'off'
}

export function normalizeSettings(raw: unknown): ConsoleSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS }
  const obj = raw as Record<string, unknown>
  return {
    graphicsQuality: isGraphicsPref(obj.graphicsQuality) ? obj.graphicsQuality : 'auto',
    reducedMotion: isMotionPref(obj.reducedMotion) ? obj.reducedMotion : 'system',
    sidebarCollapsed: typeof obj.sidebarCollapsed === 'boolean' ? obj.sidebarCollapsed : null,
    onboardingDone: typeof obj.onboardingDone === 'boolean' ? obj.onboardingDone : false,
    introAutoPlay: typeof obj.introAutoPlay === 'boolean' ? obj.introAutoPlay : true,
  }
}

export function readSettings(): ConsoleSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return normalizeSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function resolveEffectiveReducedMotion(pref: ReducedMotionPref, systemPref = systemPrefersReducedMotion()): boolean {
  if (pref === 'on') return true
  if (pref === 'off') return false
  return systemPref
}

export function resolveEffectiveGraphicsQuality(
  pref: GraphicsQualityPref,
  reducedMotion: boolean,
  hints?: { cores?: number; memoryGb?: number; innerWidth?: number },
): EffectiveGraphicsQuality {
  if (pref === 'low') return 'low'
  if (pref === 'high') return 'high'
  if (reducedMotion) return 'low'

  const win = typeof window !== 'undefined' ? window : undefined
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined
  const cores = hints?.cores ?? nav?.hardwareConcurrency ?? 8
  const mem = hints?.memoryGb ?? nav?.deviceMemory ?? 4
  const width = hints?.innerWidth ?? win?.innerWidth ?? 1280

  if (mem <= 2 || (width < 768 && cores <= 4)) return 'low'
  return 'high'
}

export function applySettingsToDocument(settings: ConsoleSettings): { reduced: boolean; graphics: EffectiveGraphicsQuality } {
  const reduced = resolveEffectiveReducedMotion(settings.reducedMotion)
  const graphics = resolveEffectiveGraphicsQuality(settings.graphicsQuality, reduced)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.reducedMotion = reduced ? 'true' : 'false'
    document.documentElement.dataset.graphics = graphics
  }
  return { reduced, graphics }
}

export function updateSettings(patch: Partial<ConsoleSettings>): ConsoleSettings {
  const next = normalizeSettings({ ...readSettings(), ...patch })
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    } catch {
      // Abaikan pada mode privat ketat
    }
  }
  applySettingsToDocument(next)
  for (const fn of listeners) fn(next)
  return next
}

export function useSettings() {
  const [settings, setSettings] = useState<ConsoleSettings>(() => {
    const initial = readSettings()
    applySettingsToDocument(initial)
    return initial
  })

  useEffect(() => {
    const sync = (next?: ConsoleSettings) => {
      const value = next ?? readSettings()
      applySettingsToDocument(value)
      setSettings(value)
    }
    listeners.add(sync)
    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_KEY) sync()
    }
    const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    const onMq = () => sync()
    window.addEventListener('storage', onStorage)
    mq?.addEventListener('change', onMq)
    return () => {
      listeners.delete(sync)
      window.removeEventListener('storage', onStorage)
      mq?.removeEventListener('change', onMq)
    }
  }, [])

  const reduced = resolveEffectiveReducedMotion(settings.reducedMotion)
  const graphics = resolveEffectiveGraphicsQuality(settings.graphicsQuality, reduced)

  return {
    settings,
    effectiveReducedMotion: reduced,
    effectiveGraphicsQuality: graphics,
    update: updateSettings,
  } as const
}

export function hasSeenIntro(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (localStorage.getItem(INTRO_SEEN_KEY) === '1') return true
    if (sessionStorage.getItem(INTRO_SEEN_KEY) === '1') {
      localStorage.setItem(INTRO_SEEN_KEY, '1')
      return true
    }
  } catch {
    // Abaikan jika storage dibatasi
  }
  return false
}

export function markIntroSeen(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1')
    sessionStorage.setItem(INTRO_SEEN_KEY, '1')
  } catch {
    // Abaikan
  }
}

export function resetIntroSeen(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(INTRO_SEEN_KEY)
    sessionStorage.removeItem(INTRO_SEEN_KEY)
  } catch {
    // Abaikan
  }
}

/** Pengguna lama yang sudah memiliki riwayat pelacakan atau koleksi kartu tidak diblokir panduan awal. */
export function hasExistingUserActivity(): boolean {
  if (typeof window === 'undefined') return false
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k) continue
      if (k.endsWith(':history') || k.endsWith(':owned')) {
        const raw = localStorage.getItem(k)
        if (raw && raw !== '[]' && raw !== 'null') return true
      }
    }
  } catch {
    return false
  }
  return false
}

export function shouldShowOnboarding(settings = readSettings()): boolean {
  if (settings.onboardingDone) return false
  return !hasExistingUserActivity()
}
