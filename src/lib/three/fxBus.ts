import { useEffect, useState } from 'react'
import type { DeckId } from '@/types/sequence'

export type ArcadeFxEvent =
  | { type: 'coin'; color?: string }
  | { type: 'lock'; color: string; deck: DeckId }
  | { type: 'pick'; color?: string }
  | { type: 'refill'; fromDeck: DeckId; toDeck: DeckId }
  | { type: 'mismatch' }
  | { type: 'page' }

type Listener = (event: ArcadeFxEvent) => void

const listeners = new Set<Listener>()

export function emitFx(event: ArcadeFxEvent) {
  for (const fn of listeners) fn(event)
}

export function subscribeFx(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    if (!window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return reduced
}
