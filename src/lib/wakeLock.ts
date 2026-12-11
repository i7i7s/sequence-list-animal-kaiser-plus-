import { useEffect } from 'react'

/**
 * Jaga layar tetap menyala selama `active`, supaya HP tidak mati sendiri di depan mesin.
 * Browser melepas kunci saat tab disembunyikan, jadi minta lagi saat tab terlihat kembali.
 * Kalau ditolak (mode hemat baterai, browser lama), aplikasi tetap jalan seperti biasa.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false

    const request = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (stopped) void l.release()
          else lock = l
        })
        .catch(() => {
          // Ditolak perangkat: tidak perlu memberi tahu, layar hanya akan mati seperti biasa.
        })
    }

    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
