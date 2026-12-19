import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Play, Swords } from 'lucide-react'
import {
  GTP_TAXONOMY,
  MIRACLE_TAXONOMY,
  featuredDeckForVersion,
  type GtpType,
  type MiracleType,
} from '@/data/recommendedDecks'
import { rareCardArt, rareCardArtDirect } from '@/lib/art'
import { catalogArt, catalogFor, collectionStats, useOwnedCards } from '@/lib/collection'
import { evaluateDeckOwnership, locateSlotHuntSpot, readOwnedAcrossVersions } from '@/lib/deckBuilder'
import { useEngine, useVersionId } from '@/lib/engine'
import { DEFAULT_GOAL, RARITY_RANK, type Goal } from '@/lib/goal'
import { CATEGORY, RARITY } from '@/lib/look'
import type { Card, TrackerState } from '@/lib/predictor'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { hasSequenceData, versionById, type VersionInfo } from '@/lib/version'
import type { CardCategory, CardRarity } from '@/types/sequence'
import { CardArt, CardButton, RarityTag } from './CardButton'
import { MultiPetalRing } from './MultiPetalRing'
import type { FeaturedPrize } from './three/PrizeCarousel3D'

const LazyPrizeCarousel3D = lazy(() =>
  import('./three/PrizeCarousel3D').then((m) => ({ default: m.PrizeCarousel3D })),
)
const LazyImmersiveStageModal = lazy(() =>
  import('./three/ImmersiveStageModal').then((m) => ({ default: m.ImmersiveStageModal })),
)

export interface TrioCardItem {
  code: string
  name: string
  role: string
  imgUrl?: string
  fallbackUrl?: string
  owned?: boolean
  category?: CardCategory
  gtp?: GtpType
  miracleType?: MiracleType
  spotNote?: string
}

export interface TrioShowcaseData {
  title: string
  subtitle: string
  badge?: string
  cards: readonly TrioCardItem[]
}

interface Props {
  versionLabel: string
  goal: Goal
  onGoal: (g: Goal) => void
  /** Pindah ke halaman catat kartu (atau log lapangan untuk versi non-sequence). */
  onStart: () => void
  /** Pindah ke halaman lain (koleksi, rekomendasi deck, daftar urutan). */
  onPage: (p: Page) => void
  /** Teks tombol utama, misalnya saat catatan di mesin sudah berjalan. */
  startLabel?: string
  /** Putar ulang intro sinematik arena 3D. */
  onReplayIntro?: () => void
  /** Menahan pemasangan kanvas 3D kedua selama intro 3D sedang tampil penuh. */
  introActive?: boolean
  /** Status pelacak saat ini bila disuplai dari induk. */
  state?: TrackerState
  /** Trio rekomendasi kustom opsional; bila kosong memakai trio unggulan per versi. */
  trio?: TrioShowcaseData
}

const pad3 = (n: number) => String(n).padStart(3, '0')

function ArtworkThumb({
  primaryUrl,
  fallbackUrl,
  code,
  name,
  category = 'ANIMAL',
  className = '',
  priority = false,
  width = 118,
  height = 172,
}: {
  primaryUrl?: string
  fallbackUrl?: string
  code: string
  name: string
  category?: CardCategory
  className?: string
  priority?: boolean
  width?: number
  height?: number
}) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'foil'>(() =>
    primaryUrl ? 'primary' : fallbackUrl ? 'fallback' : 'foil',
  )

  const src = stage === 'primary' ? primaryUrl : stage === 'fallback' ? fallbackUrl : undefined

  if (!src || stage === 'foil') {
    const cat = CATEGORY[category]
    return (
      <div
        className={`flex flex-col items-center justify-between rounded-[12px] border border-[#f59e0b]/60 p-2 text-center text-white ${className}`}
        style={{
          background: `linear-gradient(145deg, ${cat.color} 0%, #230a0d 92%)`,
        }}
        role="img"
        aria-label={`${name} (${code})`}
      >
        <span className="self-start rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#fff3d1]">{code}</span>
        <span className="vc-font-display line-clamp-3 px-1 text-xs font-bold leading-tight text-white">{name}</span>
        <span className="font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#fff3d1]/90">{cat.label}</span>
      </div>
    )
  }

  return (
    <img
      key={`${code}-${stage}`}
      src={src}
      alt={name}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setStage((prev) => (prev === 'primary' && fallbackUrl ? 'fallback' : 'foil'))}
      className={`bg-[#230a0d] object-cover ${className}`}
    />
  )
}

/**
 * Beranda Velvet Crimson Colosseum Showcase:
 * 1. Atas Kiri (~60%): Pop-Out Terracotta-Crimson Hero Banner dengan kartu bos miring +4deg menembus bibir atas banner.
 * 2. Atas Kanan (~40%): Tumpukan 3 Kapsul Trio Sinergi (Animal + Strong + Miracle) dengan taksonomi G-T-P + Multi/Heavy/Speed.
 * 3. Tengah/Bawah Kiri (~60%): Deret Kartu Hadiah Miring (-3.5deg) + Panggung 3D Three.js PrizeCarousel3D + Pencari Incaran.
 * 4. Tengah/Bawah Kanan (~40%): Cincin Kelopak MultiPetalRing Progres Koleksi + Peta Deck A-D + Panduan Cepat.
 */
export function Dashboard({
  versionLabel,
  goal,
  onGoal,
  onStart,
  onPage,
  startLabel,
  onReplayIntro,
  introActive = false,
  state,
  trio,
}: Props) {
  const version = useVersionId()
  const versionInfo: VersionInfo = versionById(version)
  const hasSeq = hasSequenceData(version)
  const { CARDS, FEATURED, goalStatus } = useEngine()
  const { owned } = useOwnedCards(version)

  const catalog = useMemo(() => catalogFor(version), [version])
  const stats = useMemo(() => collectionStats(catalog, owned), [catalog, owned])
  const defaultDeck = useMemo(() => featuredDeckForVersion(version), [version])

  const builtInTrio = useMemo<TrioShowcaseData>(() => {
    const ownedAcross = readOwnedAcrossVersions()
    // Sinkronkan versi aktif dengan state terbaru dari hook
    ownedAcross.set(version, owned)
    const report = evaluateDeckOwnership(defaultDeck, ownedAcross)

    const buildItem = (
      slot: typeof defaultDeck.animal,
      slotOwned: boolean,
    ): TrioCardItem => {
      const art = catalogArt(slot.artVersion, slot.artCode)
      const spot = locateSlotHuntSpot(slot, version)
      return {
        code: slot.code,
        name: slot.name,
        role: slot.effectLabel,
        imgUrl: slot.externalImageUrl ?? art.proxy,
        fallbackUrl: art.direct,
        owned: slotOwned,
        category: slot.category,
        gtp: slot.gtp,
        miracleType: slot.miracleType,
        spotNote: slotOwned ? 'Sudah di binder' : spot ? spot.label : `Katalog ${versionById(slot.originVersion).shortLabel}`,
      }
    }

    return {
      title: defaultDeck.title,
      subtitle: defaultDeck.subtitle,
      badge: `${defaultDeck.badge} • ${report.label}`,
      cards: [
        buildItem(defaultDeck.animal, report.slots.animal.owned),
        buildItem(defaultDeck.strong, report.slots.strong.owned),
        buildItem(defaultDeck.miracle, report.slots.miracle.owned),
      ],
    }
  }, [defaultDeck, version, owned])

  const activeTrio = trio ?? builtInTrio

  // Susun daftar hadiah utama: pakai FEATURED mesin untuk V3/V4, atau kartu unggulan deck & katalog untuk versi non-sequence
  const showcasePrizes = useMemo<readonly FeaturedPrize[]>(() => {
    if (hasSeq && FEATURED.length > 0) return FEATURED
    const slots = [defaultDeck.animal, defaultDeck.strong, defaultDeck.miracle]
    const seen = new Set<string>()
    const items: FeaturedPrize[] = []

    for (const s of slots) {
      if (seen.has(s.code)) continue
      seen.add(s.code)
      const card: Card = {
        code: s.code,
        name: s.name,
        category: s.category,
        rarity: s.rarity,
        aliases: [],
      }
      items.push({ card, spots: [] })
    }

    for (const c of catalog.slice(0, 6)) {
      if (seen.has(c.code)) continue
      seen.add(c.code)
      items.push({
        card: {
          code: c.code,
          name: c.name,
          category: c.category,
          rarity: c.rarity ?? 'NORMAL',
          aliases: [],
        },
        spots: [],
      })
      if (items.length >= 6) break
    }
    return items
  }, [hasSeq, FEATURED, defaultDeck, catalog])

  // Kartu bos utama untuk Pop-Out Hero Banner
  const heroCardInfo = useMemo(() => {
    if (hasSeq) {
      const targeted = goal.kind === 'card' && CARDS[goal.code] ? FEATURED.find((f) => f.card.code === goal.code) : undefined
      const lead = targeted ?? FEATURED[0]
      if (lead) {
        const proxy = rareCardArt(version, lead.card.code, lead.card.rarity) ?? catalogArt(version, lead.card.code).proxy
        const direct = rareCardArtDirect(version, lead.card.code, lead.card.rarity) ?? catalogArt(version, lead.card.code).direct
        return {
          code: lead.card.code,
          name: lead.card.name,
          category: lead.card.category,
          rarity: lead.card.rarity,
          spots: lead.spots,
          primaryUrl: proxy,
          fallbackUrl: direct,
        }
      }
    }

    const slot = defaultDeck.animal
    const art = catalogArt(slot.artVersion, slot.artCode)
    return {
      code: slot.code,
      name: slot.name,
      category: slot.category,
      rarity: slot.rarity,
      spots: [] as { deck: string; position: number }[],
      primaryUrl: slot.externalImageUrl ?? art.proxy,
      fallbackUrl: art.direct,
    }
  }, [hasSeq, goal, CARDS, FEATURED, version, defaultDeck])

  const initialStageIdx = useMemo(() => {
    if (goal.kind !== 'card') return 0
    const found = showcasePrizes.findIndex((p) => p.card.code === goal.code)
    return found >= 0 ? found : 0
  }, [goal, showcasePrizes])

  const [activeStageIdx, setActiveStageIdx] = useState(initialStageIdx)
  const [immersiveOpen, setImmersiveOpen] = useState(false)
  const immersiveTriggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setActiveStageIdx(initialStageIdx)
  }, [version, initialStageIdx])

  const lockedStatus = useMemo(() => {
    if (!hasSeq || !state || state.kind !== 'locked') return null
    return goalStatus(goal, state.match.deck, state.match.currentPosition, state.match.direction)
  }, [hasSeq, state, goal, goalStatus])

  const effectiveStartLabel =
    startLabel ?? (hasSeq ? 'Mulai / Lanjut Catat Kartu' : `Buka Log Lapangan ${versionInfo.shortLabel}`)

  const toggleCard = (code: string) => {
    if (!hasSeq) {
      onPage('collection')
      return
    }
    onGoal(goal.kind === 'card' && goal.code === code ? DEFAULT_GOAL : { kind: 'card', code })
  }

  const tiltedCards = showcasePrizes.slice(0, 3)

  return (
    <div className="flex flex-col gap-3.5 py-0 sm:gap-5 sm:py-1">
      <QuickStart hasSeq={hasSeq} onPage={onPage} />
      {/* BARIS ATAS: Pop-Out Hero Banner (~60%) + Tumpukan 3 Kapsul Trio Sinergi (~40%) */}
      <div className="flex flex-col gap-3.5 sm:gap-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-stretch">
        {/* Kiri: Pop-Out Terracotta-Crimson Hero Banner */}
        <div className="flex flex-col lg:pt-8">
          <section
            aria-label={`Sorotan utama ${versionLabel}`}
            className="vc-hero-banner relative flex flex-1 flex-col justify-between overflow-visible rounded-[24px] p-4 shadow-xl sm:p-6"
          >
            <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
              {/* Teks & CTA Hero */}
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FFF3D1] px-3 py-1 font-mono text-[11px] font-black tracking-wide text-[#230A0D]">
                    {versionInfo.badge} • {hasSeq ? '4x150 SEQUENCE AKTIF' : 'BINDER & LOG LAPANGAN'}
                  </span>
                  <RarityTag rarity={heroCardInfo.rarity} />
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFF3D1]/90">
                    {hasSeq
                      ? goal.kind === 'card' && goal.code === heroCardInfo.code
                        ? 'Target Kartu Aktif'
                        : ' Bos & Hadiah Puncak Mesin'
                      : `Kartu Ikonik ${versionLabel}`}
                  </p>
                  <h1 className="vc-font-display mt-0.5 text-2xl font-extrabold leading-tight text-white drop-shadow-xs sm:text-3xl lg:text-[2.1rem]">
                    {heroCardInfo.name}
                  </h1>
                </div>

                {/* Jarak Koin / Status Mesin & Catatan Siklus Isi Ulang */}
                <div className="rounded-[14px] border border-white/20 bg-[#230A0D]/35 px-3.5 py-2.5 backdrop-blur-2xs">
                  {hasSeq ? (
                    <>
                      <p className="text-xs font-extrabold text-[#FFF3D1] sm:text-sm">
                        {lockedStatus?.kind === 'hit'
                          ? `Terkunci di Deck ${state?.kind === 'locked' ? state.match.deck : ''}: ${lockedStatus.pick.distance} koin lagi menuju ${lockedStatus.pick.slot.name}!`
                          : heroCardInfo.spots.length > 0
                            ? `Titik keluar resmi: ${heroCardInfo.spots.map((s) => `Deck ${s.deck} #${pad3(s.position)}`).join(', ')}`
                            : 'Catat 2 kartu dari mesin untuk mengunci posisi dan jarak koin.'}
                      </p>
                      <p className="mt-1 hidden font-mono text-[11px] font-semibold text-white/90 sm:block">
                        Siklus isi ulang otomatis: Deck A -&gt; B -&gt; C -&gt; D -&gt; A (150 kartu/deck)
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-extrabold text-[#FFF3D1] sm:text-sm">
                        {versionInfo.regionNote ?? 'Mode Catat Tanpa Sequence & Binder Koleksi siap digunakan.'}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-white/90">
                        Catat urutan kartu keluar di Mesin A sampai D, pantau jarak sejak Gold/Ultra terakhir, dan tandai binder otomatis.
                      </p>
                    </>
                  )}
                </div>

                {/* Tombol Aksi Kontras Tinggi */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      emitFx({ type: 'page' })
                      onStart()
                    }}
                    className="flex min-h-12 items-center justify-center rounded-full bg-[#FFF3D1] px-5 text-sm font-black text-[#230A0D] shadow-lg transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    {effectiveStartLabel}
                  </button>

                  {hasSeq && onReplayIntro && (
                    <button
                      type="button"
                      onClick={onReplayIntro}
                      className="flex min-h-12 items-center gap-1.5 rounded-full border border-[#FFF3D1]/60 bg-[#230A0D]/55 px-4 text-xs font-extrabold text-[#FFF3D1] transition-colors hover:bg-[#230A0D]/80 active:scale-95"
                    >
                      <Play className="size-3.5 fill-current" aria-hidden="true" />
                      <span>Putar Intro 3D</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Kartu Bos Pop-Out (+4deg dan menembus -44px di atas bibir banner pada layar desktop) */}
              <div className="mx-auto hidden shrink-0 sm:mx-0 sm:block lg:-mt-16 lg:self-start">
                <button
                  type="button"
                  onClick={() => toggleCard(heroCardInfo.code)}
                  aria-label={`Pilih ${heroCardInfo.name} (${heroCardInfo.code})`}
                  className="group relative block rounded-[16px] p-1 transition-transform duration-200 ease-out lg:rotate-[4deg] lg:hover:rotate-[1deg] lg:hover:-translate-y-1"
                >
                  <div className="relative overflow-hidden rounded-[14px] border-2 border-[#FFF3D1] bg-[#230A0D] shadow-[0_20px_38px_rgba(18,4,6,0.58)]">
                    <ArtworkThumb
                      primaryUrl={heroCardInfo.primaryUrl}
                      fallbackUrl={heroCardInfo.fallbackUrl}
                      code={heroCardInfo.code}
                      name={heroCardInfo.name}
                      category={heroCardInfo.category}
                      priority
                      width={236}
                      height={344}
                      className="aspect-[59/86] w-28 sm:w-32 lg:w-36"
                    />
                    <span className="absolute bottom-1.5 right-1.5 rounded-[6px] bg-[#230A0D]/90 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#FFF3D1]">
                      {heroCardInfo.code}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Kanan: Tumpukan 3 Kapsul Trio Sinergi (Animal + Strong + Miracle) */}
        <section
          aria-label="Rekomendasi Trio Deck Sinergi"
          className="vc-card-surface flex flex-col justify-between rounded-[24px] p-4 sm:p-5"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">
                Trio Sinergi G-T-P
              </span>
              {activeTrio.badge && (
                <span className="rounded-full border border-[var(--vc-border-strong)] bg-[var(--vc-surface-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--vc-text)]">
                  {activeTrio.badge}
                </span>
              )}
            </div>
            <h2 className="vc-font-display mt-1 text-lg font-bold leading-snug text-[var(--vc-text)] sm:text-xl">
              {activeTrio.title}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--vc-text-muted)]">{activeTrio.subtitle}</p>

            {/* 3 Kapsul Beludru (Animal, Strong, Miracle) */}
            <ul className="mt-3.5 space-y-2">
              {activeTrio.cards.map((item) => {
                const gtpMeta = item.gtp ? GTP_TAXONOMY[item.gtp] : undefined
                const mirMeta = item.miracleType ? MIRACLE_TAXONOMY[item.miracleType] : undefined
                return (
                  <li
                    key={`${item.code}-${item.name}`}
                    className="vc-dock-surface flex items-center gap-3 rounded-[16px] p-2.5 transition-colors hover:border-[var(--vc-gold)]"
                  >
                    <ArtworkThumb
                      primaryUrl={item.imgUrl}
                      fallbackUrl={item.fallbackUrl}
                      code={item.code}
                      name={item.name}
                      category={item.category}
                      width={88}
                      height={128}
                      className="h-14 w-10 shrink-0 rounded-[7px] border border-[var(--vc-border)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-black text-[var(--vc-gold)]">{item.code}</span>
                        {gtpMeta && (
                          <span
                            className="rounded-[6px] border px-1.5 py-0.5 font-mono text-[10px] font-black leading-none"
                            style={{ background: gtpMeta.bg, borderColor: gtpMeta.border, color: gtpMeta.text }}
                          >
                            {gtpMeta.id} • {gtpMeta.name}
                          </span>
                        )}
                        {mirMeta && (
                          <span
                            className="rounded-[6px] border px-1.5 py-0.5 font-mono text-[10px] font-black leading-none"
                            style={{ background: mirMeta.bg, borderColor: mirMeta.border, color: mirMeta.text }}
                          >
                            {mirMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-sm font-extrabold text-[var(--vc-text)]">{item.name}</div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-[var(--vc-text-muted)]">
                        <span className="truncate">{item.role}</span>
                        {item.owned !== undefined && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-0.5 font-bold ${
                              item.owned ? 'text-[#34D399]' : 'text-[var(--vc-gold)]'
                            }`}
                          >
                            {item.owned && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                            {item.spotNote ?? (item.owned ? 'Sudah punya' : 'Belum punya')}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <a
            href={PAGE_PATH.decks + (typeof window !== 'undefined' ? window.location.hash : '')}
            onClick={linkClick(() => {
              emitFx({ type: 'page' })
              onPage('decks')
            })}
            className="mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-coral)] px-4 text-xs font-extrabold text-[var(--vc-coral-ink)] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] sm:text-sm"
          >
            <Swords className="size-4 shrink-0" aria-hidden="true" />
            <span>Buka Semua Rekomendasi Deck &amp; Lab G-T-P</span>
          </a>
        </section>
      </div>

      {/* BARIS TENGAH / BAWAH: Hadiah Miring -3.5deg + Panggung 3D (~60%) & MultiPetalRing + Peta Deck (~40%) */}
      <div className="flex flex-col gap-3.5 sm:gap-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
        {/* Kolom Kiri: Kartu Hadiah Miring (-3.5deg) + Panggung 3D Three.js + Mode & Pencarian Incaran */}
        <div className="flex min-w-0 flex-col gap-3.5 sm:gap-5">
          {/* Deret Kartu Hadiah Miring (-3.5deg di desktop). Disembunyikan di ponsel karena isinya sudah ada di panggung 3D. */}
          {tiltedCards.length > 0 && (
            <section aria-label="Sorotan kartu hadiah utama" className="hidden sm:block">
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">
                    Kartu Hadiah Utama {versionInfo.shortLabel}
                  </h2>
                  <p className="text-xs font-medium text-[var(--vc-text-muted)]">
                    {hasSeq
                      ? 'Ketuk kartu untuk menjadikannya target hitung mundur koin di mesin.'
                      : 'Kartu unggulan versi ini. Ketuk untuk membuka Binder Koleksi.'}
                  </p>
                </div>
              </div>

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {tiltedCards.map((prize, idx) => {
                  const targeted = hasSeq && goal.kind === 'card' && goal.code === prize.card.code
                  const proxy =
                    rareCardArt(version, prize.card.code, prize.card.rarity) ?? catalogArt(version, prize.card.code).proxy
                  const direct =
                    rareCardArtDirect(version, prize.card.code, prize.card.rarity) ??
                    catalogArt(version, prize.card.code).direct

                  return (
                    <li
                      key={prize.card.code}
                      className={idx === 0 ? 'transition-transform duration-200 md:-rotate-[3.5deg] md:hover:rotate-0' : 'transition-transform duration-200 md:hover:-translate-y-0.5'}
                    >
                      <button
                        type="button"
                        aria-pressed={targeted}
                        onClick={() => {
                          toggleCard(prize.card.code)
                          playSfx('coin-plus')
                          emitFx({ type: 'coin', color: RARITY[prize.card.rarity].solid })
                        }}
                        className={`vc-card-surface flex min-h-14 w-full items-center gap-3 rounded-[18px] p-3 text-left transition-colors sm:flex-col sm:items-stretch ${
                          targeted ? 'ring-2 ring-[var(--vc-gold)]' : 'hover:border-[var(--vc-gold)]'
                        }`}
                      >
                        <div className="relative shrink-0 sm:mx-auto sm:w-full">
                          <ArtworkThumb
                            primaryUrl={proxy}
                            fallbackUrl={direct}
                            code={prize.card.code}
                            name={prize.card.name}
                            category={prize.card.category}
                            width={177}
                            height={258}
                            className="h-20 w-14 rounded-[10px] border border-[var(--vc-border)] sm:aspect-[59/86] sm:h-auto sm:w-full"
                          />
                          {targeted && (
                            <span className="absolute right-1.5 top-1.5 rounded-[6px] bg-[#FFF3D1] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#230A0D]">
                              TARGET
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <RarityTag rarity={prize.card.rarity} />
                            <span className="font-mono text-[11px] font-extrabold text-[var(--vc-text-muted)]">
                              {prize.card.code}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-sm font-extrabold text-[var(--vc-text)]">{prize.card.name}</div>
                          {prize.spots.length > 0 && (
                            <div className="mt-0.5 truncate font-mono text-[11px] font-bold text-[var(--vc-gold)]">
                              {prize.spots.map((s) => `Deck ${s.deck} #${pad3(s.position)}`).join(', ')}
                            </div>
                          )}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* Panggung Three.js 3D Prize Stage */}
          <section aria-label="Panggung 3D Kartu Hadiah">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">Panggung Hadiah 3D</h2>
                <p className="text-xs font-medium text-[var(--vc-text-muted)]">
                  Geser lengkungan kartu 3D untuk memutar dan membalik punggung kartu asli Animal Kaiser.
                </p>
              </div>
            </div>
            {introActive ? (
              <div className="vc-card-surface flex h-60 items-center justify-center rounded-[22px] bg-[#160507] text-xs font-extrabold text-[#fff3d1] sm:h-72 lg:h-[360px]">
                Memutar intro arena 3D...
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="vc-card-surface vc-shimmer flex h-60 items-center justify-center rounded-[22px] text-xs font-extrabold text-[var(--vc-text-muted)] sm:h-72 lg:h-[360px]">
                    Menyiapkan panggung kartu 3D...
                  </div>
                }
              >
                <LazyPrizeCarousel3D
                  version={version}
                  items={showcasePrizes}
                  selectedCode={hasSeq && goal.kind === 'card' ? goal.code : null}
                  activeIndex={activeStageIdx}
                  onActiveChange={(_, idx) => setActiveStageIdx(idx)}
                  onSelect={toggleCard}
                  onReplayIntro={hasSeq ? onReplayIntro : undefined}
                  onOpenImmersive={() => setImmersiveOpen(true)}
                  showFooterCardInfo
                />
              </Suspense>
            )}
          </section>

          {immersiveOpen && showcasePrizes.length > 0 && (
            <Suspense fallback={null}>
              <LazyImmersiveStageModal
                open={immersiveOpen}
                version={version}
                versionLabel={versionLabel}
                items={showcasePrizes}
                activeIndex={activeStageIdx}
                selectedCode={hasSeq && goal.kind === 'card' ? goal.code : null}
                onIndexChange={setActiveStageIdx}
                onSelectTarget={toggleCard}
                onClose={() => setImmersiveOpen(false)}
                returnFocusTo={immersiveTriggerRef.current}
              />
            </Suspense>
          )}

          {hasSeq && (
            <section className="vc-card-surface rounded-[22px] p-4 sm:p-5">
              <h2 className="vc-font-display text-lg font-bold text-[var(--vc-text)]">Saring Target &amp; Cari Kartu</h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--vc-text-muted)]">
                Pilih tingkat kelangkaan terdekat atau ketik nama kartu spesifik yang ingin kamu kejar di mesin.
              </p>
              <GoalModes goal={goal} onGoal={onGoal} />
              <div className="mt-4">
                <CardSearch onPick={toggleCard} />
              </div>
            </section>
          )}
        </div>

        {/* Kolom Kanan: Cincin MultiPetalRing Koleksi + Ringkasan Target + Peta Deck A-D + Cara Pakai */}
        <div className="flex min-w-0 flex-col gap-3.5 sm:gap-5 lg:sticky lg:top-4">
          <MultiPetalRing
            owned={stats.owned}
            total={stats.total}
            byCategory={stats.byCategory}
            versionLabel={versionInfo.shortLabel}
            subtitle={
              stats.total === 0
                ? 'Tambahkan kartu temuan lapangan ke binder lokalmu.'
                : stats.missing === 0
                  ? `Seluruh ${stats.total} kartu ${versionLabel} sudah lengkap di bindermu!`
                  : `${stats.owned} dimiliki, kurang ${stats.missing} kartu untuk melengkapi ${versionLabel}.`
            }
            ctaLabel={`Buka Binder Koleksi (${stats.owned}/${stats.total})`}
            onCta={() => {
              emitFx({ type: 'page' })
              onPage('collection')
            }}
          />

          {hasSeq && (
            <>
              <GoalSummary goal={goal} onClear={() => onGoal(DEFAULT_GOAL)} />
              <div className="vc-card-surface rounded-[22px] p-4 sm:p-5">
                <DeckMap goal={goal} onPage={onPage} />
              </div>
              <HowTo versionLabel={versionLabel} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const QUICKSTART_KEY = 'ak:quickstart-hidden'

const QUICK_STEPS: readonly { step: number; page: Page; label: string; seq: string; noSeq: string }[] = [
  { step: 1, page: 'home', label: 'Beranda', seq: 'Pilih kartu incaran di panggung 3D atau kolom cari.', noSeq: 'Lihat kartu unggulan versi ini.' },
  { step: 2, page: 'deck', label: 'Catat', seq: 'Di depan mesin, masukkan 2 sampai 3 kartu yang keluar. Deck A sampai D terkunci otomatis.', noSeq: 'Catat kartu yang keluar dari tiap mesin (Mesin A sampai D).' },
  { step: 3, page: 'sequence', label: 'Urutan', seq: 'Lihat 150 kartu tiap deck lengkap dengan gambarnya.', noSeq: 'Tabel urutan hanya ada untuk Ver. 3 dan Ver. 4.' },
  { step: 4, page: 'collection', label: 'Koleksi', seq: 'Tandai kartu yang sudah kamu punya dan lihat sisanya.', noSeq: 'Tandai kartu yang sudah kamu punya dan lihat sisanya.' },
  { step: 5, page: 'decks', label: 'Deck', seq: 'Contoh 3 kartu siap tanding dengan G-T-P dan tipe kartu asli.', noSeq: 'Contoh 3 kartu siap tanding dengan G-T-P dan tipe kartu asli.' },
  { step: 6, page: 'faq', label: 'Panduan', seq: 'Jawaban soal isi ulang deck, urutan kebalik, dan G-T-P.', noSeq: 'Jawaban soal isi ulang deck, urutan kebalik, dan G-T-P.' },
]

/** Kartu cara pakai singkat di Beranda. Bisa disembunyikan, dan pilihan itu diingat di browser ini. */
function QuickStart({ hasSeq, onPage }: { hasSeq: boolean; onPage: (p: Page) => void }) {
  const [hidden, setHidden] = useState(() => {
    try {
      const stored = localStorage.getItem(QUICKSTART_KEY)
      if (stored === '1') return true
      if (stored === '0') return false
      // Belum pernah memilih: di ponsel mulai tersembunyi supaya layar pertama tidak penuh.
      return typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
    } catch {
      return false
    }
  })
  const setStored = (v: boolean) => {
    setHidden(v)
    try {
      localStorage.setItem(QUICKSTART_KEY, v ? '1' : '0')
    } catch {
      // Mode privat: pilihan berlaku sampai halaman ditutup.
    }
  }

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => setStored(false)}
        className="self-start min-h-11 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-shell-deep)] px-4 text-xs font-extrabold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
      >
        Tampilkan cara pakai
      </button>
    )
  }

  return (
    <section aria-labelledby="quickstart-title" className="vc-card-surface rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="quickstart-title" className="vc-font-display text-lg font-bold text-[var(--vc-text)] sm:text-xl">
            Cara pakai, ikuti nomor menunya
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[var(--vc-text-muted)]">
            Nomor di sini sama dengan nomor di menu samping dan menu bawah. Ketuk satu langkah untuk langsung ke halamannya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStored(true)}
          className="min-h-11 rounded-[10px] px-3 text-xs font-extrabold text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]"
        >
          Sembunyikan
        </button>
      </div>
      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {QUICK_STEPS.map((s) => (
          <li key={s.step}>
            <a
              href={PAGE_PATH[s.page] + (typeof window !== 'undefined' ? window.location.hash : '')}
              onClick={linkClick(() => onPage(s.page))}
              className="vc-dock-surface flex min-h-14 items-start gap-3 rounded-[14px] p-3 transition-colors hover:border-[var(--vc-gold)]"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--vc-cream)] font-mono text-sm font-black text-[var(--vc-cream-ink)]">
                {s.step}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[var(--vc-text)]">{s.label}</span>
                <span className="block text-xs font-medium leading-snug text-[var(--vc-text-muted)]">{hasSeq ? s.seq : s.noSeq}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs font-medium text-[var(--vc-text-muted)]">
        Arti semua tombol ada di tombol <span className="font-extrabold text-[var(--vc-text)]">Cara Pakai &amp; Tombol</span> di kanan atas.
      </p>
    </section>
  )
}

function GoalModes({ goal, onGoal }: { goal: Goal; onGoal: (g: Goal) => void }) {
  const { AVAILABLE_RARITIES } = useEngine()
  const modes: readonly ('BEST' | CardRarity)[] = ['BEST', ...AVAILABLE_RARITIES]
  return (
    <div
      className={`mt-3 grid gap-2 ${modes.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'}`}
      role="group"
      aria-label="Pilih jenis incaran"
    >
      {modes.map((m) => {
        const on = m === 'BEST' ? goal.kind === 'best' : goal.kind === 'rarity' && goal.rarity === m
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            onClick={() => {
              onGoal(m === 'BEST' ? DEFAULT_GOAL : { kind: 'rarity', rarity: m })
              emitFx({ type: 'pick', color: m === 'BEST' ? '#f59e0b' : RARITY[m].solid })
            }}
            className={`min-h-11 rounded-[10px] border text-xs font-extrabold transition-colors active:scale-95 sm:text-sm ${
              on
                ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
            }`}
          >
            {m === 'BEST' ? 'Terbaik' : RARITY[m].short === 'PAK' ? 'PAK' : RARITY[m].label.split(' ')[0]}
          </button>
        )
      })}
    </div>
  )
}

function CardSearch({ onPick }: { onPick: (code: string) => void }) {
  const { searchCards, locate } = useEngine()
  const [q, setQ] = useState('')
  const results = q.trim() ? searchCards(q, new Set(), 4) : []
  return (
    <div>
      <label htmlFor="goal-search" className="block text-xs font-extrabold text-[var(--vc-text)]">
        Cari kartu spesifik
      </label>
      <input
        id="goal-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Ketik nama atau kode, misalnya siegfried atau cobra"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        className="mt-1.5 h-12 w-full rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-3.5 text-sm font-bold text-[var(--vc-text)] placeholder:font-medium placeholder:text-[var(--vc-text-muted)]/70"
      />
      {q.trim() && !results.length && (
        <p className="mt-2 text-xs font-bold text-[var(--vc-text-muted)]">Tidak ada kartu "{q.trim()}". Coba kata lain.</p>
      )}
      {results.length > 0 && (
        <div className="mt-2.5 flex flex-col gap-2">
          {results.map((card, i) => {
            const spots = locate(card.code)
            return (
              <CardButton
                key={card.code}
                index={i}
                card={card}
                onPick={(code) => {
                  onPick(code)
                  playSfx('coin-plus')
                  emitFx({ type: 'coin', color: RARITY[card.rarity].solid })
                  setQ('')
                }}
                note={spots.length === 1 ? `Ada di Deck ${spots[0].deck} nomor ${spots[0].position}` : `Ada di ${spots.length} tempat`}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

export function GoalSummary({ goal, onClear }: { goal: Goal; onClear: () => void }) {
  const { CARDS, goalDecks, locate } = useEngine()
  const decks = [...goalDecks(goal)].join(', ')
  let text: ReactNode
  if (goal.kind === 'best') {
    text =
      'Incaranmu: kartu terbaik di mesin ini. Setelah 2 kartu dicatat, konsol mengunci Deck mesinmu dan menampilkan kartu terbaiknya dalam 3D.'
  } else if (goal.kind === 'card' && CARDS[goal.code]) {
    const card = CARDS[goal.code]
    const spots = locate(goal.code)
    text = (
      <>
        Incaranmu: <span className="font-extrabold text-[var(--vc-gold)]">{card.name}</span> ({RARITY[card.rarity].label}).{' '}
        {spots.length === 1 ? `Kartu ini hanya ada di Deck ${spots[0].deck} nomor ${spots[0].position}.` : `Kartu ini ada di Deck ${decks}.`} Catat 2 kartu dari mesin
        untuk tahu mesinmu Deck apa.
      </>
    )
  } else if (goal.kind === 'rarity') {
    text = (
      <>
        Incaranmu: kartu <span className="font-extrabold text-[var(--vc-gold)]">{RARITY[goal.rarity].label}</span> terdekat. Kartu ini tersedia di Deck {decks}.
      </>
    )
  } else {
    text = 'Incaranmu: kartu terbaik di mesin ini.'
  }

  return (
    <section className="vc-card-surface rounded-[18px] p-3.5 text-sm font-medium leading-relaxed text-[var(--vc-text)]">
      <div className="flex items-start gap-3">
        {goal.kind === 'card' && CARDS[goal.code] && (
          <CardArt card={CARDS[goal.code]} className="h-14 w-10 rounded-[6px] border border-[var(--vc-border)] object-cover" />
        )}
        <p className="min-w-0 flex-1">{text}</p>
      </div>
      {goal.kind !== 'best' && (
        <button
          type="button"
          onClick={onClear}
          className="mt-2.5 min-h-11 rounded-[10px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3.5 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
        >
          Hapus incaran
        </button>
      )}
    </section>
  )
}

/** Hadiah utama di tiap deck. Deck yang punya incaranmu ditandai jelas. */
export function DeckMap({ goal, onPage }: { goal: Goal; onPage?: (p: Page) => void }) {
  const { DECK_IDS, SEQUENCE_LENGTH, FEATURED, goalDecks } = useEngine()
  const wanted = goal.kind === 'best' ? null : goalDecks(goal)
  return (
    <section>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h3 className="vc-font-display text-base font-bold text-[var(--vc-text)] sm:text-lg">Isi Tiap Deck (A sampai D)</h3>
          <p className="text-xs font-medium text-[var(--vc-text-muted)]">
            Saat satu deck habis, mesin isi ulang berurutan dari Deck A ke B, C, D, lalu kembali ke A.
          </p>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2.5">
        {DECK_IDS.map((deck) => {
          const prizes = FEATURED.filter((f) => f.spots.some((s) => s.deck === deck)).sort(
            (a, b) => RARITY_RANK[b.card.rarity] - RARITY_RANK[a.card.rarity],
          )
          const on = wanted?.has(deck)
          return (
            <li
              key={deck}
              className={`vc-dock-surface rounded-[14px] p-2.5 transition-all duration-200 ${
                on ? 'ring-2 ring-[var(--vc-gold)]' : wanted ? 'opacity-55' : ''
              }`}
            >
              <div className="text-xs font-extrabold text-[var(--vc-gold)] sm:text-sm">
                {on && '★ '}Deck {deck}
              </div>
              <ul className="mt-1.5 space-y-1.5">
                {prizes.map((f) => (
                  <li key={f.card.code} className="flex items-center gap-1.5 text-xs font-bold text-[var(--vc-text)]">
                    <CardArt card={f.card} className="h-8 w-6 rounded-[4px] border border-[var(--vc-border)] object-cover" />
                    <RarityTag rarity={f.card.rarity} />
                    <span className="min-w-0 truncate">{f.card.name}</span>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {onPage && (
        <a
          href={PAGE_PATH.sequence + (typeof window !== 'undefined' ? window.location.hash : '')}
          onClick={linkClick(() => onPage('sequence'))}
          className="mt-3 flex min-h-11 items-center justify-center rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-4 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform hover:brightness-105 active:scale-[0.98] sm:text-sm"
        >
          Lihat daftar lengkap {SEQUENCE_LENGTH} kartu per deck
        </a>
      )}
    </section>
  )
}

export function HowTo({ versionLabel }: { versionLabel: string }) {
  const { SEQUENCE_LENGTH } = useEngine()
  return (
    <details className="vc-card-surface group rounded-[18px] p-3.5">
      <summary className="flex min-h-11 list-none items-center justify-between gap-2 font-extrabold text-[var(--vc-text)] [&::-webkit-details-marker]:hidden">
        <span>Cara melacak posisi mesin</span>
        <span className="flex size-7 items-center justify-center rounded-[8px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-sm font-black text-[var(--vc-gold)]">
          <span className="transition-transform duration-200 group-open:rotate-45">+</span>
        </span>
      </summary>
      <div className="mt-2.5 space-y-2.5 border-t border-[var(--vc-border)]/50 pt-3 text-sm leading-relaxed text-[var(--vc-text-muted)]">
        <p>
          <strong className="font-extrabold text-[var(--vc-text)]">Catat kartu keluar:</strong> masukkan kode di pojok kartu (misalnya M036) atau ketik namanya saat kartu keluar dari mulut mesin.
        </p>
        <p>
          <strong className="font-extrabold text-[var(--vc-text)]">Kunci otomatis 2 sampai 4 kartu:</strong> konsol mengenali posisi di antara Deck A sampai D, termasuk urutan kebalik ({SEQUENCE_LENGTH} ke 1) dan sambungan isi ulang antar deck.
        </p>
        <p className="border-t border-[var(--vc-border)]/40 pt-2 text-xs">
          Data urutan {versionLabel}: 4 deck x {SEQUENCE_LENGTH} kartu (siklus isi ulang A -&gt; B -&gt; C -&gt; D -&gt; A). Proyek penggemar independen, tidak berafiliasi dengan Bandai Namco.
        </p>
      </div>
    </details>
  )
}
