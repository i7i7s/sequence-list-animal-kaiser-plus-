import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { CardCategory } from '@/types/sequence'

export interface CategoryProgress {
  owned: number
  total: number
}

export interface MultiPetalRingProps {
  owned: number
  total: number
  byCategory?: Record<CardCategory, CategoryProgress>
  versionLabel?: string
  subtitle?: string
  ctaLabel?: string
  onCta?: () => void
  compact?: boolean
  className?: string
}

const PETAL_META: readonly {
  key: CardCategory
  label: string
  short: string
  pillBg: string
  pillBorder: string
  pillText: string
  dot: string
}[] = [
  {
    key: 'ANIMAL',
    label: 'Animal',
    short: 'ANM',
    pillBg: 'rgba(220, 76, 76, 0.22)',
    pillBorder: '#F87171',
    pillText: '#FFF5F5',
    dot: '#F87171',
  },
  {
    key: 'STRONG',
    label: 'Strong',
    short: 'STR',
    pillBg: 'rgba(245, 158, 11, 0.2)',
    pillBorder: '#FBBF24',
    pillText: '#FFFBEB',
    dot: '#FBBF24',
  },
  {
    key: 'MIRACLE',
    label: 'Miracle',
    short: 'MIR',
    pillBg: 'rgba(192, 132, 252, 0.22)',
    pillBorder: '#C084FC',
    pillText: '#FAF5FF',
    dot: '#C084FC',
  },
]

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Cincin statistik berlapis tiga kelopak cahaya (14deg, 44deg, 72deg) khas Velvet Crimson.
 * Masuk dengan mekar berurutan, sapuan lengkung progres, dan hitung angka halus saat terlihat di layar.
 */
export function MultiPetalRing({
  owned,
  total,
  byCategory,
  versionLabel,
  subtitle,
  ctaLabel,
  onCta,
  compact = false,
  className = '',
}: MultiPetalRingProps) {
  const safeTotal = Math.max(0, total)
  const safeOwned = Math.min(Math.max(0, owned), safeTotal)
  const ratio = safeTotal > 0 ? safeOwned / safeTotal : 0
  const replayKey = versionLabel ?? 'default'

  const rootRef = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(
    () => prefersReducedMotion() || typeof IntersectionObserver === 'undefined',
  )
  const [arcActive, setArcActive] = useState(() => prefersReducedMotion())
  const [displayOwned, setDisplayOwned] = useState(() =>
    prefersReducedMotion() || typeof IntersectionObserver === 'undefined' ? safeOwned : 0,
  )

  const wasEnteredRef = useRef(false)
  const prevReplayRef = useRef(replayKey)
  const shownOwnedRef = useRef(displayOwned)

  useEffect(() => {
    if (inView) return
    const node = rootRef.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [inView])

  useEffect(() => {
    if (!inView) {
      setArcActive(false)
      return
    }
    if (prefersReducedMotion()) {
      setArcActive(true)
      return
    }
    setArcActive(false)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setArcActive(true)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [inView, replayKey])

  useEffect(() => {
    if (prefersReducedMotion()) {
      shownOwnedRef.current = safeOwned
      setDisplayOwned(safeOwned)
      return
    }
    if (!inView) {
      shownOwnedRef.current = 0
      setDisplayOwned(0)
      return
    }

    const replayChanged = prevReplayRef.current !== replayKey
    const firstEnter = !wasEnteredRef.current
    prevReplayRef.current = replayKey
    wasEnteredRef.current = true

    const from = replayChanged || firstEnter ? 0 : shownOwnedRef.current
    if (from === safeOwned) {
      shownOwnedRef.current = safeOwned
      setDisplayOwned(safeOwned)
      return
    }

    const duration = 440
    const start = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const nextValue = Math.round(from + (safeOwned - from) * eased)
      shownOwnedRef.current = nextValue
      setDisplayOwned(nextValue)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [inView, replayKey, safeOwned])

  const shownCount = Math.min(Math.max(0, displayOwned), safeTotal)
  const displayPct = safeTotal > 0 ? Math.round((shownCount / safeTotal) * 100) : 0

  const radius = 56
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - ratio)

  const animalRatio =
    byCategory && byCategory.ANIMAL.total > 0 ? byCategory.ANIMAL.owned / byCategory.ANIMAL.total : ratio
  const strongRatio =
    byCategory && byCategory.STRONG.total > 0 ? byCategory.STRONG.owned / byCategory.STRONG.total : ratio
  const miracleRatio =
    byCategory && byCategory.MIRACLE.total > 0 ? byCategory.MIRACLE.owned / byCategory.MIRACLE.total : ratio

  return (
    <section
      ref={rootRef}
      aria-label={versionLabel ? `Progres koleksi ${versionLabel}` : 'Progres koleksi kartu'}
      className={`vc-stat-surface rounded-[22px] p-4 sm:p-5 ${inView ? 'vc-ring-entered' : ''} ${className}`}
    >
      <div className={`flex flex-col items-center gap-4 ${compact ? 'sm:flex-row sm:items-center' : ''}`}>
        {/* Cincin tiga kelopak geometris organik */}
        <div
          className={`vc-orb relative shrink-0 ${compact ? 'size-40' : 'size-48 sm:size-52'}`}
          role="progressbar"
          aria-label={
            versionLabel
              ? `Koleksi ${versionLabel} terisi ${safeOwned} dari ${safeTotal} kartu`
              : `Koleksi terisi ${safeOwned} dari ${safeTotal} kartu`
          }
          aria-valuemin={0}
          aria-valuemax={safeTotal}
          aria-valuenow={safeOwned}
        >
          <svg key={replayKey} viewBox="0 0 220 220" className="size-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="vc-petal-coral" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FB7185" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#DC4C4C" stopOpacity="0.12" />
              </linearGradient>
              <linearGradient id="vc-petal-gold" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="vc-petal-violet" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#C084FC" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#FB7185" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="vc-ring-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF3D1" />
                <stop offset="50%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#FB7185" />
              </linearGradient>
            </defs>

            {/* Kelopak 1: Animal (14deg, Koral) */}
            <g transform="rotate(14 110 110)">
              <g
                className="vc-petal-inner"
                style={{ '--vc-petal-delay': '0ms', '--vc-petal-dur': '420ms' } as CSSProperties}
              >
                <g className="vc-petal-hover vc-petal-hover-1">
                  <rect
                    x="33"
                    y="43"
                    width="154"
                    height="134"
                    rx="58"
                    fill="url(#vc-petal-coral)"
                    stroke="#F87171"
                    strokeOpacity={0.35 + animalRatio * 0.5}
                    strokeWidth="1.75"
                  />
                </g>
              </g>
            </g>

            {/* Kelopak 2: Strong (44deg, Emas Kaisar) */}
            <g transform="rotate(44 110 110)">
              <g
                className="vc-petal-inner"
                style={{ '--vc-petal-delay': '65ms', '--vc-petal-dur': '440ms' } as CSSProperties}
              >
                <g className="vc-petal-hover vc-petal-hover-2">
                  <rect
                    x="35"
                    y="45"
                    width="150"
                    height="130"
                    rx="56"
                    fill="url(#vc-petal-gold)"
                    stroke="#FBBF24"
                    strokeOpacity={0.32 + strongRatio * 0.52}
                    strokeWidth="1.75"
                  />
                </g>
              </g>
            </g>

            {/* Kelopak 3: Miracle (72deg, Ungu Kaisar) */}
            <g transform="rotate(72 110 110)">
              <g
                className="vc-petal-inner"
                style={{ '--vc-petal-delay': '130ms', '--vc-petal-dur': '460ms' } as CSSProperties}
              >
                <g className="vc-petal-hover vc-petal-hover-3">
                  <rect
                    x="37"
                    y="47"
                    width="146"
                    height="126"
                    rx="54"
                    fill="url(#vc-petal-violet)"
                    stroke="#C084FC"
                    strokeOpacity={0.32 + miracleRatio * 0.52}
                    strokeWidth="1.75"
                  />
                </g>
              </g>
            </g>

            {/* Inti gelap tengah + jalur progres melingkar */}
            <g className="vc-core-inner">
              <circle cx="110" cy="110" r="64" fill="#1C070A" stroke="#843E46" strokeWidth="1.5" />
              <circle cx="110" cy="110" r={radius} fill="none" stroke="rgba(255, 245, 245, 0.14)" strokeWidth="7" />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="url(#vc-ring-arc)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={arcActive ? dashOffset : circumference}
                transform="rotate(-90 110 110)"
                className="vc-ring-arc"
              />
            </g>
          </svg>

          {/* Angka tengah */}
          <div
            key={`readout-${replayKey}`}
            className="vc-ring-readout pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          >
            <span className="font-mono text-[11px] font-bold tracking-wider text-[#F3C8CC]">{displayPct}% BINDER</span>
            <span className="vc-font-display mt-0.5 text-2xl font-extrabold leading-none text-[#FFF5F5] sm:text-3xl">
              {shownCount}
              <span className="font-mono text-base font-bold text-[#F3C8CC]">/{safeTotal}</span>
            </span>
            <span className="mt-1 text-[11px] font-semibold text-[#F3C8CC]">
              {safeTotal === 0 ? 'Siap isi' : safeOwned >= safeTotal ? 'Lengkap!' : `Sisa ${safeTotal - shownCount}`}
            </span>
          </div>
        </div>

        {/* Kolom rincian & kapsul Animal / Strong / Miracle */}
        <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
          {(versionLabel || subtitle) && (
            <div className={compact ? 'text-left' : 'text-center sm:text-left'}>
              {versionLabel && (
                <h3 className="vc-font-display text-lg font-bold leading-snug text-[#FFF5F5]">Binder {versionLabel}</h3>
              )}
              {subtitle && <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#F3C8CC]">{subtitle}</p>}
            </div>
          )}

          {byCategory && (
            <ul key={`pills-${replayKey}`} className="grid grid-cols-3 gap-2" aria-label="Rincian kategori kartu">
              {PETAL_META.map((meta, index) => {
                const stat = byCategory[meta.key]
                return (
                  <li
                    key={meta.key}
                    className="vc-ring-pill flex flex-col items-center justify-center rounded-[14px] border px-2 py-2 text-center"
                    style={
                      {
                        background: meta.pillBg,
                        borderColor: meta.pillBorder,
                        color: meta.pillText,
                        '--vc-pill-delay': `${170 + index * 45}ms`,
                      } as CSSProperties
                    }
                  >
                    <span className="flex items-center gap-1 text-[11px] font-bold">
                      <span className="size-2 rounded-full" style={{ background: meta.dot }} aria-hidden="true" />
                      {meta.label}
                    </span>
                    <span className="mt-0.5 font-mono text-sm font-bold leading-tight">
                      {stat.owned}
                      <span className="opacity-75">/{stat.total}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}

          {ctaLabel && onCta && (
            <button
              type="button"
              onClick={onCta}
              className="flex min-h-11 w-full items-center justify-center rounded-[11px] bg-[var(--vc-cream)] px-4 text-sm font-extrabold text-[var(--vc-cream-ink)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98]"
            >
              {ctaLabel}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
