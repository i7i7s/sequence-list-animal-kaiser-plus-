import { useEffect, useState } from 'react'
import { readSettings, resolveEffectiveReducedMotion, useSettings } from '@/lib/settings'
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
  return resolveEffectiveReducedMotion(readSettings().reducedMotion)
}

export function useReducedMotionPref(): boolean {
  const { effectiveReducedMotion } = useSettings()
  const [reduced, setReduced] = useState(effectiveReducedMotion)
  useEffect(() => {
    setReduced(effectiveReducedMotion)
  }, [effectiveReducedMotion])
  return reduced
}
