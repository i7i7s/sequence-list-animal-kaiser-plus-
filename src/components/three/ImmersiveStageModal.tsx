import { useCallback, useEffect, useRef, useState } from 'react'
import { Expand, Shrink, Target, X } from 'lucide-react'
import { useFullscreen } from '@/lib/fullscreen'
import { RARITY } from '@/lib/look'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { hasSequenceData, type VersionId } from '@/lib/version'
import { RarityTag } from '@/components/CardButton'
import { PrizeCarousel3D, type FeaturedPrize } from './PrizeCarousel3D'

interface Props {
  open: boolean
  version: VersionId
  versionLabel: string
  items: readonly FeaturedPrize[]
  activeIndex: number
  selectedCode: string | null
  onIndexChange: (index: number) => void
  onSelectTarget: (code: string) => void
  onClose: () => void
  returnFocusTo?: HTMLElement | null
}

/**
 * Mode Imersif Arkade Penuh Layar untuk panggung kartu 3D.
 * Menyembunyikan kontrol sekunder setelah 3,5 detik diam dan muncul kembali saat pengguna menyentuh atau menggerakkan kursor.
 */
export function ImmersiveStageModal({
  open,
  version,
  versionLabel,
  items,
  activeIndex,
  selectedCode,
  onIndexChange,
  onSelectTarget,
  onClose,
  returnFocusTo,
}: Props) {
  const { isFullscreen, toggleFullscreen } = useFullscreen({ enableShortcut: false })
  const [chromeVisible, setChromeVisible] = useState(true)
  const hasSeq = hasSequenceData(version)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const idleTimerRef = useRef<number | null>(null)
  const savedScrollY = useRef(0)

  const bumpActivity = useCallback(() => {
    setChromeVisible(true)
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current)
    idleTimerRef.current = window.setTimeout(() => {
      setChromeVisible(false)
    }, 3500)
  }, [])

  useEffect(() => {
    if (!open) return
    savedScrollY.current = window.scrollY
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    bumpActivity()
    const id = requestAnimationFrame(() => closeBtnRef.current?.focus())

    const onKey = (e: KeyboardEvent) => {
      bumpActivity()
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(id)
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      window.scrollTo({ top: savedScrollY.current })
      returnFocusTo?.focus?.()
    }
  }, [open, onClose, bumpActivity, toggleFullscreen, returnFocusTo])

  if (!open || items.length === 0) return null

  const current = items[activeIndex] ?? items[0]
  const isPicked = selectedCode === current.card.code
  const r = RARITY[current.card.rarity]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mode imersif panggung kartu 3D ${versionLabel}`}
      onPointerMove={bumpActivity}
      onPointerDown={bumpActivity}
      onTouchStart={bumpActivity}
      className="fixed inset-0 z-50 flex h-dvh w-screen flex-col justify-between bg-[#160507] text-[#fff5f5]"
    >
      {/* Top Overlay Chrome */}
      <div
        className={`relative z-10 flex items-center justify-between gap-2 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-250 sm:px-6 ${
          chromeVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 rounded-[12px] border border-[#843e46] bg-[#230a0d]/90 px-3 py-1.5">
          <RarityTag rarity={current.card.rarity} />
          <div className="min-w-0">
            <div className="vc-font-display truncate text-sm font-extrabold text-[#fff5f5] sm:text-base">{current.card.name}</div>
            <div className="truncate font-mono text-[10px] font-bold text-[#f3c8cc]">
              {current.card.code} • {versionLabel}
              {current.spots.length > 0 ? ` • Deck ${current.spots[0].deck} #${String(current.spots[0].position).padStart(3, '0')}` : ''}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasSeq && (
            <button
              type="button"
              onClick={() => {
                onSelectTarget(current.card.code)
                playSfx('coin-plus')
                emitFx({ type: 'coin', color: r.solid })
              }}
              className={`flex min-h-11 items-center gap-1.5 rounded-[11px] border px-3 text-xs font-extrabold transition-colors ${
                isPicked
                  ? 'border-[#f59e0b] bg-[#dc4c4c] text-white'
                  : 'border-[#b8626b] bg-[#fff3d1] text-[#230a0d]'
              }`}
            >
              <Target className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isPicked ? 'Target aktif' : 'Jadikan Target'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
            className="flex size-11 items-center justify-center rounded-[11px] border border-[#b8626b] bg-[#230a0d]/90 text-[#fff3d1] hover:border-[#f59e0b]"
          >
            {isFullscreen ? <Shrink className="size-4" aria-hidden="true" /> : <Expand className="size-4" aria-hidden="true" />}
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="flex min-h-11 items-center gap-1.5 rounded-[11px] border border-[#f59e0b] bg-[#230a0d]/95 px-3.5 text-xs font-extrabold text-[#fff3d1] hover:bg-[#dc4c4c] hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Panggung Utama 3D Memenuhi Viewport */}
      <div className="min-h-0 flex-1 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        <PrizeCarousel3D
          version={version}
          items={items}
          selectedCode={selectedCode}
          activeIndex={activeIndex}
          onActiveChange={(_, idx) => onIndexChange(idx)}
          onSelect={onSelectTarget}
          immersive
          stageHeightClass="h-[calc(100dvh-13.5rem)] min-h-[260px]"
          showQuickPicker={chromeVisible}
          showFooterCardInfo={false}
        />
      </div>
    </div>
  )
}
