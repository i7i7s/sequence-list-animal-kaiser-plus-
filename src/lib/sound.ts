import { useEffect, useState } from 'react'

export type SfxName = 'card-flip' | 'coin-plus' | 'deck-lock' | 'mismatch'

const STORAGE_KEY = 'ak:sound'

const SFX_SRC: Record<SfxName, { url: string; volume: number }> = {
  'card-flip': { url: '/audio/card-flip.mp3', volume: 0.62 },
  'coin-plus': { url: '/audio/coin-plus.mp3', volume: 0.68 },
  'deck-lock': { url: '/audio/deck-lock.mp3', volume: 0.82 },
  mismatch: { url: '/audio/mismatch.mp3', volume: 0.65 },
}

const INTRO_URL = '/audio/intro-arena.mp3'
const INTRO_VOLUME = 0.8

let enabled = readStoredSound()
const listeners = new Set<(on: boolean) => void>()
const templatePool = new Map<SfxName, HTMLAudioElement>()
let introAudio: HTMLAudioElement | null = null

function readStoredSound(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw === null ? true : raw === '1'
  } catch {
    return true
  }
}

export function isSoundEnabled(): boolean {
  return enabled
}

export function setSoundEnabled(next: boolean) {
  enabled = next
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  } catch {
    // Abaikan pada mode privat ketat
  }
  if (!next) stopIntroAudio()
  for (const fn of listeners) fn(next)
}

export function toggleSound(): boolean {
  setSoundEnabled(!enabled)
  return enabled
}

export function useSoundEnabled(): [boolean, () => void] {
  const [on, setOn] = useState(isSoundEnabled)
  useEffect(() => {
    listeners.add(setOn)
    return () => {
      listeners.delete(setOn)
    }
  }, [])
  return [on, () => toggleSound()]
}

function getTemplate(name: SfxName): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  let base = templatePool.get(name)
  if (!base) {
    base = new Audio(SFX_SRC[name].url)
    base.preload = 'auto'
    templatePool.set(name, base)
  }
  return base
}

/** Putar efek suara pendek yang boleh saling menumpuk saat user mengetuk cepat. */
export function playSfx(name: SfxName) {
  if (!enabled || typeof Audio === 'undefined') return
  const base = getTemplate(name)
  if (!base) return
  try {
    const instance = base.cloneNode(true) as HTMLAudioElement
    instance.volume = SFX_SRC[name].volume
    void instance.play().catch(() => {
      // Abaikan jika browser memblokir pemutaran otomatis sebelum sentuhan
    })
  } catch {
    // Abaikan jika perangkat tidak mendukung pemutaran audio
  }
}

let pendingIntroPromise: Promise<boolean> | null = null
let introAttemptToken = 0

/**
 * Putar audio intro Arena 3D dari detik `offsetSeconds`.
 * Mengembalikan `true` jika browser mengizinkan pemutaran, atau `false` jika butuh ketukan user.
 */
export async function playIntroAudio(offsetSeconds = 0): Promise<boolean> {
  if (!enabled || typeof Audio === 'undefined') return false
  stopIntroAudio()
  const token = ++introAttemptToken
  const run = (async () => {
    try {
      const audio = new Audio(INTRO_URL)
      audio.volume = INTRO_VOLUME
      audio.preload = 'auto'
      if (offsetSeconds > 0.05) {
        if (audio.readyState >= 1) {
          audio.currentTime = offsetSeconds
        } else {
          audio.addEventListener(
            'loadedmetadata',
            () => {
              try {
                audio.currentTime = offsetSeconds
              } catch {
                // Abaikan jika gagal seek
              }
            },
            { once: true },
          )
        }
      }
      introAudio = audio
      await audio.play()
      return true
    } catch {
      stopIntroAudio()
      return false
    } finally {
      if (introAttemptToken === token) pendingIntroPromise = null
    }
  })()
  pendingIntroPromise = run
  return run
}

export function isIntroAudioPlaying(): boolean {
  return Boolean(pendingIntroPromise || (introAudio && !introAudio.paused && !introAudio.ended))
}

export function stopIntroAudio() {
  pendingIntroPromise = null
  if (!introAudio) return
  try {
    introAudio.pause()
    introAudio.currentTime = 0
  } catch {
    // Abaikan
  }
  introAudio = null
}
