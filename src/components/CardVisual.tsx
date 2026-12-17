import { useId, useState } from 'react'
import { OFFICIAL_CATALOG } from '@/data/catalog'
import { resolveCardArt } from '@/lib/art'
import { RARITY } from '@/lib/look'
import { cn } from '@/lib/utils'
import type { VersionId } from '@/lib/version'
import type { CardCategory, CardRarity } from '@/types/sequence'

export interface CardVisualProps {
  code: string
  name: string
  category?: CardCategory
  rarity?: CardRarity
  version?: VersionId
  artVersion?: 'v1' | 'v2' | 'v3' | 'v4'
  artCode?: string
  externalImageUrl?: string
  gtp?: 'G' | 'T' | 'P'
  miracleType?: 'Multi' | 'Heavy' | 'Speed'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
  priority?: boolean
}

const SIZE_FRAME_CLASS: Readonly<Record<NonNullable<CardVisualProps['size']>, string>> = {
  xs: 'w-14 rounded-[8px] p-[1.5px]',
  sm: 'w-24 rounded-[10px] p-[2px]',
  md: 'w-36 rounded-[12px] p-[2.5px]',
  lg: 'w-52 rounded-[14px] p-[3px]',
}

const SIZE_INNER_RADIUS: Readonly<Record<NonNullable<CardVisualProps['size']>, string>> = {
  xs: 'rounded-[6.5px]',
  sm: 'rounded-[8px]',
  md: 'rounded-[9.5px]',
  lg: 'rounded-[11px]',
}

/** Bingkai foil metalik sesuai kelangkaan kartu pada palet Velvet Crimson. */
const RARITY_FOIL_BG: Readonly<Record<CardRarity, string>> = {
  ULTRA: 'linear-gradient(142deg, #FDE68A 0%, #DC4C4C 48%, #F59E0B 100%)',
  GOLD: 'linear-gradient(142deg, #FEF3C7 0%, #D97706 52%, #FDE68A 100%)',
  ILLUSTRATION: 'linear-gradient(142deg, #E0F2FE 0%, #0284C7 52%, #BAE6FD 100%)',
  SILVER: 'linear-gradient(142deg, #F8FAFC 0%, #64748B 52%, #E2E8F0 100%)',
  BRONZE: 'linear-gradient(142deg, #FFEDD5 0%, #B45309 52%, #FED7AA 100%)',
  NORMAL: 'linear-gradient(142deg, #843E46 0%, #361317 58%, #6B2D35 100%)',
}

const GTP_BADGE_STYLE: Readonly<
  Record<'G' | 'T' | 'P', { bg: string; border: string; text: string }>
> = {
  G: { bg: '#9A3412', border: '#FB923C', text: '#FFF7ED' },
  T: { bg: '#166534', border: '#4ADE80', text: '#F0FDF4' },
  P: { bg: '#854D0E', border: '#FACC15', text: '#FEFCE8' },
}

const MIRACLE_BADGE_STYLE: Readonly<
  Record<'Multi' | 'Heavy' | 'Speed', { bg: string; border: string; text: string }>
> = {
  Multi: { bg: '#6B21A8', border: '#C084FC', text: '#FAF5FF' },
  Heavy: { bg: '#92400E', border: '#FBBF24', text: '#FFFBEB' },
  Speed: { bg: '#155E75', border: '#22D3EE', text: '#ECFEFF' },
}

const CATEGORY_STAGE: Readonly<
  Record<
    CardCategory,
    {
      label: string
      topGrad: string
      midGrad: string
      accentStroke: string
      accentFill: string
    }
  >
> = {
  ANIMAL: {
    label: 'ANIMAL',
    topGrad: '#7A2329',
    midGrad: '#3B1115',
    accentStroke: '#F59E0B',
    accentFill: '#DC4C4C',
  },
  STRONG: {
    label: 'STRONG',
    topGrad: '#123A63',
    midGrad: '#161F33',
    accentStroke: '#38BDF8',
    accentFill: '#075985',
  },
  MIRACLE: {
    label: 'MIRACLE',
    topGrad: '#114A3B',
    midGrad: '#122422',
    accentStroke: '#34D399',
    accentFill: '#065F46',
  },
}

function inferCategoryFromCode(code: string): CardCategory {
  const upper = code.trim().toUpperCase()
  if (upper.startsWith('S')) return 'STRONG'
  if (upper.startsWith('M')) return 'MIRACLE'
  return 'ANIMAL'
}

/** Lambang vektor khusus per kategori kartu Animal Kaiser (Taring Mahkota, Perisai Tempur, Gerhana Kosmik). */
function CategoryCrestSvg({
  category,
  rarity,
}: {
  category: CardCategory
  rarity: CardRarity
}) {
  const stage = CATEGORY_STAGE[category]
  const isRare = rarity !== 'NORMAL'
  const uid = useId().replace(/:/g, '')
  const bgId = `ak-bg-${category}-${uid}`
  const sheenId = `ak-holo-sheen-${uid}`

  return (
    <svg
      viewBox="0 0 140 200"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor={stage.topGrad} />
          <stop offset="56%" stopColor={stage.midGrad} />
          <stop offset="100%" stopColor="#1C080B" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF3D1" stopOpacity="0" />
          <stop offset="46%" stopColor="#FFF3D1" stopOpacity={isRare ? '0.18' : '0.06'} />
          <stop offset="54%" stopColor="#F59E0B" stopOpacity={isRare ? '0.14' : '0.04'} />
          <stop offset="100%" stopColor="#FFF3D1" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="140" height="200" fill={`url(#${bgId})`} />

      {/* Bingkai ukir tipis ala kartu arkade fisik */}
      <rect
        x="6"
        y="6"
        width="128"
        height="188"
        rx="7"
        fill="none"
        stroke={stage.accentStroke}
        strokeOpacity={isRare ? '0.5' : '0.28'}
        strokeWidth="1"
      />
      <path
        d="M14 32 L126 32 M14 138 L126 138"
        stroke="#FFF3D1"
        strokeOpacity="0.16"
        strokeWidth="0.9"
      />

      {/* Lingkaran arena tengah */}
      <circle
        cx="70"
        cy="84"
        r="34"
        fill={stage.accentFill}
        fillOpacity="0.28"
        stroke={stage.accentStroke}
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />
      <circle
        cx="70"
        cy="84"
        r="27"
        fill="none"
        stroke="#FFF3D1"
        strokeOpacity="0.24"
        strokeWidth="0.9"
        strokeDasharray="3 2.5"
      />

      {category === 'ANIMAL' && (
        <g transform="translate(70 84)">
          {/* Mahkota Raja & Perisai Taring Animal */}
          <path
            d="M-17 -15 L-11 -6 L0 -18 L11 -6 L17 -15 L14 -1 L-14 -1 Z"
            fill="#F59E0B"
            stroke="#FFF3D1"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M-15 3 L15 3 L11 16 L0 24 L-11 16 Z"
            fill="#DC4C4C"
            stroke="#FFF3D1"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M-7 4 L-4 17 L-1 6 M7 4 L4 17 L1 6"
            fill="none"
            stroke="#FFF3D1"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {category === 'STRONG' && (
        <g transform="translate(70 84)">
          {/* Perisai Segi Delapan & Bilah Penguat Strong */}
          <polygon
            points="0,-21 16,-13 19,6 0,22 -19,6 -16,-13"
            fill="#075985"
            stroke="#BAE6FD"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M0 -13 L9 -2 L4 -2 L4 12 L-4 12 L-4 -2 L-9 -2 Z"
            fill="#F59E0B"
            stroke="#FFF3D1"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      )}

      {category === 'MIRACLE' && (
        <g transform="translate(70 84)">
          {/* Cincin Orbit Planet & Inti Kosmik Miracle */}
          <ellipse
            cx="0"
            cy="0"
            rx="23"
            ry="9"
            transform="rotate(-24)"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="1.5"
          />
          <circle
            cx="0"
            cy="0"
            r="11"
            fill="#065F46"
            stroke="#6EE7B7"
            strokeWidth="1.4"
          />
          <path
            d="M0 -7 L2.2 -2.2 L7 0 L2.2 2.2 L0 7 L-2.2 2.2 L-7 0 L-2.2 -2.2 Z"
            fill="#FFF3D1"
          />
        </g>
      )}

      {/* Kilau foil diagonal halus pada kartu langka */}
      <rect width="140" height="200" fill={`url(#${sheenId})`} />
    </svg>
  )
}

/**
 * Penampil kartu fisik Animal Kaiser berasio asli 70:100 dengan bingkai foil Velvet Crimson.
 * Memuat pindaian resmi Bandai Namco atau arsip Wiki, lalu beralih otomatis ke cadangan server
 * atau wajah kartu SVG holografik bila luring atau belum tersedia foto kartu.
 */
export function CardVisual({
  code,
  name,
  category: categoryProp,
  rarity: rarityProp,
  version,
  artVersion,
  artCode,
  externalImageUrl,
  gtp: gtpProp,
  miracleType: miracleProp,
  size = 'md',
  className,
  priority = false,
}: CardVisualProps) {
  const cleanCode = code.trim().toUpperCase()
  const catalogMatch = version
    ? (OFFICIAL_CATALOG[version] ?? []).find((c) => c.code.toUpperCase() === cleanCode)
    : undefined

  const category: CardCategory =
    categoryProp ?? catalogMatch?.category ?? inferCategoryFromCode(cleanCode)
  const rarity: CardRarity = rarityProp ?? catalogMatch?.rarity ?? 'NORMAL'
  const gtp = gtpProp ?? catalogMatch?.gtp
  const miracleType = miracleProp ?? catalogMatch?.miracleType

  const { primary, fallback } = resolveCardArt(
    {
      code: cleanCode,
      name,
      artVersion,
      artCode,
      externalImageUrl,
    },
    version,
  )

  const candidateKey = `${primary ?? ''}|${fallback ?? ''}`
  const [failure, setFailure] = useState<{ key: string; count: number }>({
    key: candidateKey,
    count: 0,
  })
  const failCount = failure.key === candidateKey ? failure.count : 0

  const activeSrc =
    failCount === 0
      ? (primary ?? fallback)
      : failCount === 1 && primary && fallback && fallback !== primary
        ? fallback
        : undefined

  const handleImageError = () => {
    setFailure({ key: candidateKey, count: failCount + 1 })
  }

  const compact = size === 'xs'
  const gtpStyle = gtp ? GTP_BADGE_STYLE[gtp] : undefined
  const miracleStyle = miracleType ? MIRACLE_BADGE_STYLE[miracleType] : undefined
  const rarityInfo = RARITY[rarity]

  return (
    <div
      className={cn(
        'relative aspect-[70/100] select-none overflow-hidden shadow-sm',
        SIZE_FRAME_CLASS[size],
        className,
      )}
      style={{ background: RARITY_FOIL_BG[rarity] }}
    >
      <div
        className={cn(
          'relative h-full w-full overflow-hidden bg-[#1D070A]',
          SIZE_INNER_RADIUS[size],
        )}
      >
        {activeSrc ? (
          <img
            key={activeSrc}
            src={activeSrc}
            alt={`${name} (${cleanCode})`}
            width={280}
            height={400}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding={priority ? 'sync' : 'async'}
            referrerPolicy="no-referrer"
            onError={handleImageError}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="relative flex h-full w-full flex-col justify-between"
            role="img"
            aria-label={`${name} (${cleanCode})`}
          >
            <CategoryCrestSvg category={category} rarity={rarity} />

            {/* Bilah Atas: Kode Kartu & Fokus G-T-P */}
            <div
              className={cn(
                'relative z-10 flex items-center justify-between gap-1',
                compact ? 'px-1 pt-1' : 'px-2 pt-1.5',
              )}
            >
              <span
                className={cn(
                  'rounded bg-[#230A0D]/90 font-mono font-extrabold tracking-tight text-[#FFF3D1]',
                  compact ? 'px-1 py-0.2 text-[7.5px] leading-tight' : 'px-1.5 py-0.5 text-[10px]',
                )}
              >
                {cleanCode}
              </span>

              {gtp && gtpStyle && (
                <span
                  className={cn(
                    'rounded border font-mono font-black leading-none',
                    compact ? 'px-1 py-0.5 text-[7px]' : 'px-1.5 py-0.5 text-[9.5px]',
                  )}
                  style={{
                    backgroundColor: gtpStyle.bg,
                    borderColor: gtpStyle.border,
                    color: gtpStyle.text,
                  }}
                >
                  {compact ? gtp : `G·T·P ${gtp}`}
                </span>
              )}
            </div>

            {/* Pita Bawah: Lencana Miracle / Kelangkaan & Nama Kartu */}
            <div
              className={cn(
                'relative z-10 border-t border-[#F59E0B]/40 bg-[#230A0D]/92',
                compact ? 'px-1 py-1' : 'px-2 py-1.5',
              )}
            >
              {!compact && (
                <div className="mb-0.5 flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono text-[8.5px] font-extrabold tracking-wider text-[#F3C8CC]">
                    {CATEGORY_STAGE[category].label}
                  </span>
                  {miracleType && miracleStyle ? (
                    <span
                      className="rounded border px-1 py-0.2 font-mono text-[8.5px] font-extrabold leading-tight"
                      style={{
                        backgroundColor: miracleStyle.bg,
                        borderColor: miracleStyle.border,
                        color: miracleStyle.text,
                      }}
                    >
                      {miracleType}
                    </span>
                  ) : (
                    rarity !== 'NORMAL' && (
                      <span
                        className="rounded px-1 py-0.2 font-mono text-[8px] font-extrabold leading-tight text-white"
                        style={{ backgroundColor: rarityInfo.solid }}
                      >
                        {rarityInfo.short}
                      </span>
                    )
                  )}
                </div>
              )}

              <p
                className={cn(
                  'line-clamp-2 font-extrabold leading-tight text-[#FFF5F5]',
                  compact
                    ? 'text-[7.5px]'
                    : size === 'sm'
                      ? 'text-[10px]'
                      : 'text-[11.5px]',
                )}
              >
                {name}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
