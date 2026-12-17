import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Crosshair, RotateCcw, Trash2 } from 'lucide-react'
import {
  DECK_GROUP_LABELS,
  GOLDEN_RULES,
  GTP_TAXONOMY,
  MIRACLE_TAXONOMY,
  RECOMMENDED_DECKS,
  STRONG_AURA_GUIDE,
  featuredDeckForVersion,
  type DeckCardSlot,
  type DeckGroup,
  type GtpType,
  type MiracleType,
  type RecommendedDeck,
} from '@/data/recommendedDecks'
import { sameName } from '@/lib/collection'
import {
  armMachineHuntGoal,
  autoMatchForAnimal,
  buildLabPool,
  evaluateDeckOwnership,
  evaluateDeckSynergy,
  filterLabPool,
  locateSlotHuntSpot,
  readOwnedAcrossVersions,
  useCustomDecks,
  type LabCard,
  type MachineHuntSpot,
} from '@/lib/deckBuilder'
import { useEngine, useVersionId } from '@/lib/engine'
import type { Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import type { Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import {
  VERSIONS,
  hasSequenceData,
  versionById,
  type VersionId,
} from '@/lib/version'
import type { CardCategory } from '@/types/sequence'
import { CardVisual } from './CardVisual'

type TabId = DeckGroup | 'lab'

export interface RecommendedDecksPageProps {
  readonly version?: VersionId
  readonly versionLabel?: string
  readonly goal?: Goal
  readonly onGoal?: (goal: Goal) => void
  readonly onVersion?: (version: VersionId) => void
  readonly onPage?: (page: Page) => void
  readonly go?: (page: Page) => void
}

const pad3 = (n: number) => String(n).padStart(3, '0')

const TAB_ORDER: readonly { id: TabId; label: string; count?: number }[] = [
  {
    id: 'champion',
    label: 'Meta Juara',
    count: RECOMMENDED_DECKS.filter((d) => d.group === 'champion').length,
  },
  {
    id: 'bandai',
    label: 'Resmi Bandai (12)',
    count: RECOMMENDED_DECKS.filter((d) => d.group === 'bandai').length,
  },
  {
    id: 'cross',
    label: 'Lintas Versi (AK+ V1-V4)',
    count: RECOMMENDED_DECKS.filter((d) => d.group === 'cross').length,
  },
  {
    id: 'lab',
    label: 'Racik Sendiri (Lab G-T-P)',
  },
]

function GtpPill({ gtp, compact = false }: { gtp: GtpType; compact?: boolean }) {
  const info = GTP_TAXONOMY[gtp]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[9px] border font-bold tracking-tight ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{
        backgroundColor: info.bg,
        borderColor: info.border,
        color: info.text,
      }}
    >
      <span className="font-mono font-extrabold">{info.id}</span>
      <span>{info.name}</span>
    </span>
  )
}

function MiraclePill({
  miracleType,
  compact = false,
}: {
  miracleType: MiracleType
  compact?: boolean
}) {
  const info = MIRACLE_TAXONOMY[miracleType]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[9px] border font-bold tracking-tight ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{
        backgroundColor: info.bg,
        borderColor: info.border,
        color: info.text,
      }}
    >
      <span>Miracle {info.label}</span>
    </span>
  )
}

export function RecommendedDecksPage({
  version: versionProp,
  versionLabel: versionLabelProp,
  goal,
  onGoal,
  onVersion,
  onPage,
  go,
}: RecommendedDecksPageProps = {}) {
  const ctxVersion = useVersionId()
  const activeVersion = versionProp ?? ctxVersion
  const activeVersionInfo = versionById(activeVersion)
  const displayVersionLabel = versionLabelProp ?? activeVersionInfo.label
  const activeEngine = useEngine()
  const navigate = onPage ?? go

  const [activeTab, setActiveTab] = useState<TabId>('champion')
  const [guideOpen, setGuideOpen] = useState(false)
  const [guideSection, setGuideSection] = useState<'gtp' | 'miracle' | 'golden'>('golden')
  const [gtpFilter, setGtpFilter] = useState<'ALL' | GtpType>('ALL')
  const [onlyCurrentVersion, setOnlyCurrentVersion] = useState(false)
  const [onlyOwnedDecks, setOnlyOwnedDecks] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [armedNotice, setArmedNotice] = useState<string | null>(null)
  const [ownedTick, setOwnedTick] = useState(0)

  // State untuk Lab Racik Sendiri G-T-P
  const [labVersionFilter, setLabVersionFilter] = useState<VersionId | 'all'>('all')
  const [labOnlyOwned, setLabOnlyOwned] = useState(false)
  const [labPickerSlot, setLabPickerSlot] = useState<CardCategory>('ANIMAL')
  const [labSearch, setLabSearch] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [savedToast, setSavedToast] = useState<string | null>(null)

  const { customDecks, addDeck, deleteDeck } = useCustomDecks()

  useEffect(() => {
    const syncOwned = () => setOwnedTick((t) => t + 1)
    window.addEventListener('storage', syncOwned)
    window.addEventListener('focus', syncOwned)
    return () => {
      window.removeEventListener('storage', syncOwned)
      window.removeEventListener('focus', syncOwned)
    }
  }, [])

  const ownedByVersion = useMemo(() => {
    void ownedTick
    return readOwnedAcrossVersions()
  }, [ownedTick])

  const totalOwnedCount = useMemo(() => {
    let sum = 0
    for (const set of ownedByVersion.values()) sum += set.size
    return sum
  }, [ownedByVersion])

  const labPool = useMemo(() => {
    void ownedTick
    return buildLabPool()
  }, [ownedTick])

  const featuredDeck = useMemo(() => featuredDeckForVersion(activeVersion), [activeVersion])

  const [labAnimal, setLabAnimal] = useState<DeckCardSlot>(() => featuredDeck.animal)
  const [labStrong, setLabStrong] = useState<DeckCardSlot>(() => featuredDeck.strong)
  const [labMiracle, setLabMiracle] = useState<DeckCardSlot>(() => featuredDeck.miracle)

  // Resolusi titik keluar mesin memakai useEngine() untuk versi aktif bila punya sequence 4x150,
  // lalu jatuh ke pencari lintas mesin Ver. 4 & Ver. 3.
  const resolveHuntSpot = (slot: DeckCardSlot): MachineHuntSpot | null => {
    if (hasSequenceData(activeVersion)) {
      const clean = sameName(slot.name.replace(/\(pak\)/gi, ''))
      const direct = activeEngine.CARDS[slot.code]
      const matched =
        direct ?? activeEngine.ALL_CARDS.find((c) => sameName(c.name) === clean)
      if (matched) {
        const spots = activeEngine.locate(matched.code)
        if (spots.length > 0) {
          const first = spots[0]
          const badge = activeVersion === 'v3' ? 'V3' : 'V4'
          return {
            version: activeVersion === 'v3' ? 'v3' : 'v4',
            versionBadge: badge,
            trackerCode: matched.code,
            cardName: matched.name,
            deck: first.deck,
            position: first.position,
            rarity: matched.rarity,
            totalSpots: spots.length,
            label: `Incar di ${badge} Deck ${first.deck} #${pad3(first.position)}`,
          }
        }
      }
    }
    return locateSlotHuntSpot(slot, activeVersion)
  }

  const handleArmHunt = (spot: MachineHuntSpot) => {
    const nextGoal = armMachineHuntGoal(spot)
    playSfx('coin-plus')
    if (spot.version === activeVersion && onGoal) {
      onGoal(nextGoal)
    } else if (onVersion && spot.version !== activeVersion) {
      onVersion(spot.version)
      onGoal?.(nextGoal)
    }
    setArmedNotice(
      `Incaran dikunci: ${spot.cardName} (${spot.versionBadge} Deck ${spot.deck} #${pad3(spot.position)})`,
    )
    setTimeout(() => setArmedNotice(null), 4500)
  }

  const handleLoadIntoLab = (deck: Pick<RecommendedDeck, 'animal' | 'strong' | 'miracle' | 'title'>) => {
    setLabAnimal(deck.animal)
    setLabStrong(deck.strong)
    setLabMiracle(deck.miracle)
    setCustomTitle(`Variasi ${deck.title}`)
    setActiveTab('lab')
    playSfx('card-flip')
  }

  const handleAutoMatchLab = (targetAnimal: DeckCardSlot = labAnimal) => {
    const result = autoMatchForAnimal(targetAnimal, labPool, {
      versionFilter: labVersionFilter,
      onlyOwned: labOnlyOwned,
      ownedByVersion,
    })
    if (result.strong) setLabStrong(result.strong)
    if (result.miracle) setLabMiracle(result.miracle)
    playSfx('card-flip')
  }

  const handleSaveCustomDeck = () => {
    const saved = addDeck({
      title: customTitle,
      animal: labAnimal,
      strong: labStrong,
      miracle: labMiracle,
    })
    playSfx('coin-plus')
    setCustomTitle('')
    setSavedToast(`Racikan "${saved.title}" tersimpan di browser ini.`)
    setTimeout(() => setSavedToast(null), 3500)
  }

  const shownDecks = useMemo(() => {
    if (activeTab === 'lab') return []
    const q = searchQuery.trim().toLowerCase()
    return RECOMMENDED_DECKS.filter((deck) => {
      if (deck.group !== activeTab) return false
      if (gtpFilter !== 'ALL' && deck.focusGtp !== gtpFilter) return false
      if (onlyCurrentVersion) {
        const touchesActive =
          deck.primaryVersion === activeVersion ||
          deck.animal.originVersion === activeVersion ||
          deck.strong.originVersion === activeVersion ||
          deck.miracle.originVersion === activeVersion
        if (!touchesActive) return false
      }
      if (onlyOwnedDecks) {
        const report = evaluateDeckOwnership(deck, ownedByVersion)
        if (report.ownedCount === 0) return false
      }
      if (q) {
        const haystack = [
          deck.title,
          deck.subtitle,
          deck.badge,
          deck.animal.name,
          deck.animal.code,
          deck.strong.name,
          deck.strong.code,
          deck.miracle.name,
          deck.miracle.code,
          deck.reason,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [
    activeTab,
    gtpFilter,
    onlyCurrentVersion,
    activeVersion,
    onlyOwnedDecks,
    ownedByVersion,
    searchQuery,
  ])

  const labCandidates = useMemo(
    () =>
      filterLabPool(labPool, {
        category: labPickerSlot,
        versionFilter: labVersionFilter,
        onlyOwned: labOnlyOwned,
        ownedByVersion,
        query: labSearch,
      }),
    [labPool, labPickerSlot, labVersionFilter, labOnlyOwned, ownedByVersion, labSearch],
  )

  const labSynergy = useMemo(
    () => evaluateDeckSynergy(labAnimal, labStrong, labMiracle),
    [labAnimal, labStrong, labMiracle],
  )

  const labOwnership = useMemo(
    () =>
      evaluateDeckOwnership(
        { animal: labAnimal, strong: labStrong, miracle: labMiracle },
        ownedByVersion,
      ),
    [labAnimal, labStrong, labMiracle, ownedByVersion],
  )

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' ? 1 : -1
    const nextIdx = (index + delta + TAB_ORDER.length) % TAB_ORDER.length
    const nextTab = TAB_ORDER[nextIdx].id
    setActiveTab(nextTab)
    const btn = document.getElementById(`rec-tab-${nextTab}`)
    btn?.focus()
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-5 px-3 py-4 sm:px-5 md:py-6">
      {/* Banner Hero Pop-Out Velvet Crimson */}
      <section
        aria-label="Rekomendasi deck unggulan versi aktif"
        className="vc-hero-banner relative mt-2 rounded-[22px] p-5 shadow-lg sm:mt-6 sm:p-6 md:p-7"
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-[9px] px-2.5 py-1 text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--vc-cream)',
                  color: 'var(--vc-cream-ink)',
                }}
              >
                Unggulan {displayVersionLabel}
              </span>
              <GtpPill gtp={featuredDeck.focusGtp} />
              <MiraclePill miracleType={featuredDeck.miracleType} />
            </div>

            <h1 className="vc-font-display text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
              Rekomendasi deck dengan statistik kartu asli
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed opacity-95 sm:text-base">
              Setiap deck berisi 1 Animal, 1 Strong, dan 1 Miracle. Level G-T-P, aura, dan tipe kartu diambil dari kartu cetak
              resmi Bandai Namco. Efek Miracle aktif kalau tipe Miracle sama dengan tipe hewan.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleLoadIntoLab(featuredDeck)}
                className="min-h-11 rounded-[11px] px-4 py-2.5 text-sm font-extrabold transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--vc-cream)',
                  color: 'var(--vc-cream-ink)',
                }}
              >
                Racik Ulang {featuredDeck.animal.name} di Lab
              </button>
              <button
                type="button"
                aria-expanded={guideOpen}
                aria-controls="gtp-visual-guide"
                onClick={() => setGuideOpen((o) => !o)}
                className="inline-flex min-h-11 items-center gap-2 rounded-[11px] border px-4 py-2.5 text-sm font-bold transition-colors"
                style={{
                  borderColor: 'rgba(255, 243, 209, 0.55)',
                  backgroundColor: 'rgba(35, 10, 13, 0.32)',
                  color: 'var(--vc-text-on-hero)',
                }}
              >
                <span>{guideOpen ? 'Tutup Panduan G-T-P' : 'Buka Rumus G-T-P & 3 Tipe Miracle'}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 transition-transform duration-200 ${guideOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Kapsul Trio Pop-Out Unggulan */}
          <div
            className="rounded-[16px] border p-3.5 sm:p-4 lg:-mt-10"
            style={{
              backgroundColor: 'rgba(35, 10, 13, 0.78)',
              borderColor: 'rgba(255, 243, 209, 0.38)',
              color: '#FFF5F5',
            }}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold tracking-wide text-[#FFF3D1]">
                TRIO UNGGULAN: {featuredDeck.title.toUpperCase()}
              </span>
              <span className="rounded-[8px] bg-[#065F46] px-2 py-0.5 font-mono text-[11px] font-bold text-[#ECFDF5]">
                {evaluateDeckOwnership(featuredDeck, ownedByVersion).label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {([featuredDeck.animal, featuredDeck.strong, featuredDeck.miracle] as const).map(
                (slot, idx) => (
                  <div
                    key={`${slot.originVersion}-${slot.code}`}
                    className={`flex flex-col items-center rounded-[12px] border border-white/15 bg-black/25 p-2 text-center transition-transform duration-200 ${
                      idx === 0 ? 'sm:-translate-y-2 sm:rotate-[2.5deg]' : ''
                    }`}
                  >
                    <CardVisual
                      code={slot.code}
                      name={slot.name}
                      category={slot.category}
                      rarity={slot.rarity}
                      version={slot.originVersion}
                      artVersion={slot.artVersion}
                      artCode={slot.artCode}
                      externalImageUrl={slot.externalImageUrl}
                      gtp={slot.gtp}
                      miracleType={slot.miracleType}
                      size="xs"
                      priority={idx === 0}
                    />
                    <span className="mt-1.5 font-mono text-[10px] font-bold text-[#F3C8CC]">
                      {versionById(slot.originVersion).badge} · {slot.code}
                    </span>
                    <span className="line-clamp-1 w-full text-[11px] font-extrabold text-white">
                      {slot.name}
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Pemberitahuan Incaran Terkunci */}
      {armedNotice && (
        <div
          role="status"
          className="vc-card-surface flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5"
        >
          <p className="text-sm font-extrabold" style={{ color: 'var(--vc-text)' }}>
            {armedNotice}
          </p>
          {navigate && (
            <button
              type="button"
              onClick={() => navigate('deck')}
              className="min-h-11 rounded-[11px] px-4 py-2 text-xs font-extrabold"
              style={{
                backgroundColor: 'var(--vc-coral)',
                color: 'var(--vc-coral-ink)',
              }}
            >
              Buka Pelacak Mesin Sekarang
            </button>
          )}
        </div>
      )}

      {/* Panduan Interaktif Sistem G-T-P, Strong Aura & 3 Tipe Miracle */}
      {guideOpen && (
        <section
          id="gtp-visual-guide"
          aria-label="Panduan sistem G-T-P, Strong Card, dan 3 tipe Miracle"
          className="vc-card-surface rounded-[22px] p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--vc-border)' }}>
            <div>
              <h2 className="vc-font-display text-xl font-extrabold sm:text-2xl">
                Panduan Sistem G-T-P, Strong Aura &amp; 3 Tipe Miracle
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--vc-text-muted)' }}>
                Kunci memenangkan adu angka slot roulette adalah menyelaraskan fokus warna hewan dengan tipe Miracle.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih bab panduan">
              {(
                [
                  { id: 'golden', label: 'Aturan Emas Racikan' },
                  { id: 'gtp', label: 'Guts / Tech / Power' },
                  { id: 'miracle', label: '3 Miracle & Strong Aura' },
                ] as const
              ).map((item) => {
                const selected = guideSection === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setGuideSection(item.id)}
                    className="min-h-11 rounded-[11px] border px-3.5 py-2 text-xs font-extrabold transition-colors"
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--vc-coral)',
                            borderColor: 'var(--vc-coral)',
                            color: 'var(--vc-coral-ink)',
                          }
                        : {
                            backgroundColor: 'var(--vc-shell-deep)',
                            borderColor: 'var(--vc-border)',
                            color: 'var(--vc-text)',
                          }
                    }
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          {guideSection === 'golden' && (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {GOLDEN_RULES.map((rule) => {
                const gtpInfo = GTP_TAXONOMY[rule.gtp]
                const mirInfo = MIRACLE_TAXONOMY[rule.miracleTarget]
                return (
                  <div
                    key={rule.gtp}
                    className="vc-dock-surface flex flex-col justify-between rounded-[16px] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <GtpPill gtp={rule.gtp} />
                        <span className="font-mono text-xs font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                          +
                        </span>
                        <MiraclePill miracleType={rule.miracleTarget} />
                      </div>
                      <h3 className="mt-3 text-base font-extrabold">{rule.animalArchetype}</h3>
                      <p className="mt-1 text-xs font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                        Pasangan Strong: {rule.strongTarget}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed">{rule.explanation}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setGtpFilter(rule.gtp)
                        if (activeTab === 'lab') setActiveTab('champion')
                      }}
                      className="mt-4 min-h-11 w-full rounded-[11px] border px-3 py-2 text-xs font-extrabold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: gtpInfo.bg,
                        borderColor: mirInfo.border,
                        color: gtpInfo.text,
                      }}
                    >
                      Lihat Deck Fokus {gtpInfo.name} ({rule.gtp})
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {guideSection === 'gtp' && (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {(['G', 'T', 'P'] as const).map((key) => {
                const info = GTP_TAXONOMY[key]
                return (
                  <div key={key} className="vc-dock-surface rounded-[16px] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <GtpPill gtp={key} />
                      <MiraclePill miracleType={info.recommendedMiracle} compact />
                    </div>
                    <h3 className="mt-3 text-base font-extrabold">{info.indonesianTitle}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed">{info.description}</p>
                    <p
                      className="mt-3 rounded-[11px] border p-2.5 text-xs font-semibold"
                      style={{
                        borderColor: 'var(--vc-border)',
                        backgroundColor: 'var(--vc-surface-soft)',
                        color: 'var(--vc-text-muted)',
                      }}
                    >
                      Strong disarankan: {info.recommendedStrong}
                    </p>
                  </div>
                )
              })}
            </div>
          )}

          {guideSection === 'miracle' && (
            <div className="mt-4 space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                {(['Multi', 'Heavy', 'Speed'] as const).map((mType) => {
                  const info = MIRACLE_TAXONOMY[mType]
                  return (
                    <div key={mType} className="vc-dock-surface rounded-[16px] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <MiraclePill miracleType={mType} />
                        <GtpPill gtp={info.bestForGtp} compact />
                      </div>
                      <h3 className="mt-3 text-base font-extrabold">{info.indonesianTitle}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed">{info.description}</p>
                      <p className="mt-2.5 font-mono text-xs font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                        Contoh: {info.signatureExamples.join(', ')}
                      </p>
                    </div>
                  )
                })}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {STRONG_AURA_GUIDE.map((aura) => (
                  <div
                    key={aura.name}
                    className="rounded-[14px] border p-3.5"
                    style={{
                      borderColor: 'var(--vc-border)',
                      backgroundColor: 'var(--vc-surface-soft)',
                    }}
                  >
                    <h4 className="text-sm font-extrabold">{aura.name}</h4>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--vc-text-muted)' }}>
                      {aura.role}
                    </p>
                    <p className="mt-2 font-mono text-[11px] font-bold">Kartu: {aura.cards}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Bilah 4 Tab Utama */}
      <div
        role="tablist"
        aria-label="Kategori rekomendasi deck"
        className="vc-dock-surface grid grid-cols-2 gap-1.5 rounded-[16px] p-1.5 lg:grid-cols-4"
      >
        {TAB_ORDER.map((tab, idx) => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              id={`rec-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`rec-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(e) => onTabKeyDown(e, idx)}
              onClick={() => setActiveTab(tab.id)}
              className="flex min-h-12 items-center justify-center gap-2 rounded-[11px] px-3 py-2.5 text-center text-xs font-extrabold transition-all sm:text-sm"
              style={
                selected
                  ? {
                      backgroundColor: 'var(--vc-coral)',
                      color: 'var(--vc-coral-ink)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--vc-text)',
                    }
              }
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className="rounded-[7px] px-1.5 py-0.5 font-mono text-[11px]"
                  style={{
                    backgroundColor: selected ? 'rgba(0, 0, 0, 0.28)' : 'var(--vc-surface-soft)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* PANEL 1-3: DAFTAR DECK KURASI (JUARA TURNAMEN / RESMI BANDAI / LINTAS VERSI) */}
      {activeTab !== 'lab' && (
        <section
          id={`rec-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`rec-tab-${activeTab}`}
          className="space-y-4"
        >
          {/* Saringan Deck */}
          <div className="vc-card-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="vc-font-display text-xl font-extrabold">
                  {DECK_GROUP_LABELS[activeTab].title}
                </h2>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--vc-text-muted)' }}>
                  {DECK_GROUP_LABELS[activeTab].subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={onlyCurrentVersion}
                  onClick={() => setOnlyCurrentVersion((v) => !v)}
                  className="min-h-11 rounded-[11px] border px-3 py-2 text-xs font-extrabold transition-colors"
                  style={
                    onlyCurrentVersion
                      ? {
                          backgroundColor: 'var(--vc-gold)',
                          borderColor: 'var(--vc-gold)',
                          color: 'var(--vc-gold-ink)',
                        }
                      : {
                          backgroundColor: 'var(--vc-shell-deep)',
                          borderColor: 'var(--vc-border)',
                          color: 'var(--vc-text)',
                        }
                  }
                >
                  Terkait {activeVersionInfo.shortLabel}
                </button>

                <button
                  type="button"
                  aria-pressed={onlyOwnedDecks}
                  onClick={() => setOnlyOwnedDecks((v) => !v)}
                  className="min-h-11 rounded-[11px] border px-3 py-2 text-xs font-extrabold transition-colors"
                  style={
                    onlyOwnedDecks
                      ? {
                          backgroundColor: '#065F46',
                          borderColor: '#34D399',
                          color: '#ECFDF5',
                        }
                      : {
                          backgroundColor: 'var(--vc-shell-deep)',
                          borderColor: 'var(--vc-border)',
                          color: 'var(--vc-text)',
                        }
                  }
                >
                  Punya Minimal 1 Kartu ({totalOwnedCount} di Koleksi)
                </button>
              </div>
            </div>

            <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row">
              <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Saring fokus G-T-P">
                {(['ALL', 'G', 'T', 'P'] as const).map((g) => {
                  const active = gtpFilter === g
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGtpFilter(g)}
                      className="min-h-11 rounded-[11px] border px-3.5 text-xs font-extrabold transition-colors"
                      style={
                        active
                          ? g === 'ALL'
                            ? {
                                backgroundColor: 'var(--vc-coral)',
                                borderColor: 'var(--vc-coral)',
                                color: 'var(--vc-coral-ink)',
                              }
                            : {
                                backgroundColor: GTP_TAXONOMY[g].bg,
                                borderColor: GTP_TAXONOMY[g].border,
                                color: GTP_TAXONOMY[g].text,
                              }
                          : {
                              backgroundColor: 'var(--vc-shell-deep)',
                              borderColor: 'var(--vc-border)',
                              color: 'var(--vc-text)',
                            }
                      }
                    >
                      {g === 'ALL' ? 'Semua' : `${g} (${GTP_TAXONOMY[g].name})`}
                    </button>
                  )
                })}
              </div>

              <div className="flex-1">
                <label htmlFor="rec-deck-search" className="sr-only">
                  Cari nama kartu, hewan, atau kode di rekomendasi deck
                </label>
                <input
                  id="rec-deck-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari hewan, Strong, Miracle, atau kode (contoh: Siegfried, M045)"
                  className="h-11 w-full rounded-[11px] border px-3.5 text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Negara Kosong (Empty State) */}
          {shownDecks.length === 0 ? (
            <div className="vc-card-surface rounded-[22px] p-8 text-center">
              <p className="text-base font-extrabold">
                Tidak ada racikan deck yang cocok dengan saringan aktif.
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--vc-text-muted)' }}>
                Coba tampilkan seluruh fokus G-T-P atau matikan saringan versi untuk melihat semua 32 racikan.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGtpFilter('ALL')
                  setOnlyCurrentVersion(false)
                  setOnlyOwnedDecks(false)
                  setSearchQuery('')
                }}
                className="mt-4 min-h-11 rounded-[11px] px-4 py-2 text-sm font-extrabold"
                style={{
                  backgroundColor: 'var(--vc-coral)',
                  color: 'var(--vc-coral-ink)',
                }}
              >
                Reset Saringan Deck
              </button>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {shownDecks.map((deck) => (
                <CuratedDeckCard
                  key={deck.id}
                  deck={deck}
                  ownership={evaluateDeckOwnership(deck, ownedByVersion)}
                  synergy={evaluateDeckSynergy(deck.animal, deck.strong, deck.miracle)}
                  resolveHuntSpot={resolveHuntSpot}
                  currentGoal={goal}
                  onArmHunt={handleArmHunt}
                  onOpenInLab={() => handleLoadIntoLab(deck)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* PANEL 4: RACIK SENDIRI (LAB G-T-P) */}
      {activeTab === 'lab' && (
        <section
          id="rec-panel-lab"
          role="tabpanel"
          aria-labelledby="rec-tab-lab"
          className="space-y-5"
        >
          {/* Panggung Utama 3 Kartu & Skor Sinergi */}
          <div className="vc-card-surface rounded-[22px] p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--vc-border)' }}>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <GtpPill gtp={labSynergy.focusGtp} />
                  <MiraclePill miracleType={labSynergy.actualMiracle} />
                  <span
                    className="rounded-[9px] border px-2.5 py-1 font-mono text-xs font-extrabold"
                    style={
                      labOwnership.isComplete
                        ? {
                            backgroundColor: '#065F46',
                            borderColor: '#34D399',
                            color: '#ECFDF5',
                          }
                        : {
                            backgroundColor: 'var(--vc-shell-deep)',
                            borderColor: 'var(--vc-border)',
                            color: 'var(--vc-text)',
                          }
                    }
                  >
                    Koleksi: {labOwnership.label}
                  </span>
                </div>
                <h2 className="vc-font-display mt-2 text-2xl font-extrabold">
                  Meja Racik G-T-P Lintas Versi
                </h2>
                <p className="mt-0.5 text-sm" style={{ color: 'var(--vc-text-muted)' }}>
                  {labSynergy.headline}
                </p>
              </div>

              {/* Meteran Skor Sinergi 0-100 */}
              <div
                className="vc-dock-surface flex items-center gap-3.5 rounded-[16px] px-4 py-3"
                aria-label={`Skor sinergi ${labSynergy.score} dari 100, tingkat ${labSynergy.tier}`}
              >
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--vc-text-muted)' }}>
                    Skor Sinergi
                  </span>
                  <span className="font-mono text-3xl font-extrabold leading-none">
                    {labSynergy.score}
                    <span className="text-sm opacity-70">/100</span>
                  </span>
                </div>
                <span
                  className="rounded-[10px] px-3 py-1.5 text-xs font-extrabold"
                  style={
                    labSynergy.tier === 'Perfect Match'
                      ? { backgroundColor: '#065F46', color: '#ECFDF5' }
                      : labSynergy.tier === 'Sinergi Kuat'
                        ? { backgroundColor: '#075985', color: '#F0F9FF' }
                        : { backgroundColor: '#92400E', color: '#FFFBEB' }
                  }
                >
                  {labSynergy.tier}
                </span>
              </div>
            </div>

            {/* 3 Kartu Aktif di Meja Racik */}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {(
                [
                  { role: 'ANIMAL' as const, label: '1. Animal Card', slot: labAnimal, own: labOwnership.slots.animal },
                  { role: 'STRONG' as const, label: '2. Strong Card', slot: labStrong, own: labOwnership.slots.strong },
                  { role: 'MIRACLE' as const, label: '3. Miracle Card', slot: labMiracle, own: labOwnership.slots.miracle },
                ] as const
              ).map(({ role, label, slot, own }) => {
                const selectedSlot = labPickerSlot === role
                const hunt = !own.owned ? resolveHuntSpot(slot) : null
                return (
                  <div
                    key={role}
                    className="vc-dock-surface flex flex-col justify-between rounded-[16px] p-3.5 transition-all"
                    style={
                      selectedSlot
                        ? {
                            borderColor: 'var(--vc-gold)',
                            boxShadow: '0 0 0 2px var(--vc-gold)',
                          }
                        : undefined
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold" style={{ color: 'var(--vc-text-muted)' }}>
                          {label}
                        </span>
                        <span
                          className="rounded-[7px] px-2 py-0.5 font-mono text-[11px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--vc-surface-soft)',
                            color: 'var(--vc-text)',
                          }}
                        >
                          {versionById(slot.originVersion).badge} · {slot.code}
                        </span>
                      </div>

                      <div className="my-3 flex justify-center">
                        <CardVisual
                          code={slot.code}
                          name={slot.name}
                          category={slot.category}
                          rarity={slot.rarity}
                          version={slot.originVersion}
                          artVersion={slot.artVersion}
                          artCode={slot.artCode}
                          externalImageUrl={slot.externalImageUrl}
                          gtp={slot.gtp}
                          miracleType={slot.miracleType}
                          size="md"
                        />
                      </div>

                      <h3 className="text-center text-sm font-extrabold">{slot.name}</h3>
                      <p className="mt-1 text-center text-xs" style={{ color: 'var(--vc-text-muted)' }}>
                        {slot.effectLabel}
                      </p>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                        {own.owned ? (
                          <span className="inline-flex items-center gap-1 rounded-[8px] bg-[#065F46] px-2.5 py-1 text-[11px] font-extrabold text-[#ECFDF5]">
                            <Check aria-hidden="true" className="size-3.5" />
                            <span>
                              Sudah punya
                              {own.matchedVersion && !own.exactVersionOwned
                                ? ` (${versionById(own.matchedVersion).badge})`
                                : ''}
                            </span>
                          </span>
                        ) : hunt ? (
                          <button
                            type="button"
                            onClick={() => handleArmHunt(hunt)}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[11px] border px-2.5 py-1.5 text-[11px] font-extrabold"
                            style={{
                              borderColor: 'var(--vc-border)',
                              backgroundColor: 'var(--vc-card)',
                              color: 'var(--vc-text)',
                            }}
                          >
                            <Crosshair aria-hidden="true" className="size-3.5 shrink-0" />
                            <span>{hunt.label}</span>
                          </button>
                        ) : (
                          <span className="text-[11px]" style={{ color: 'var(--vc-text-muted)' }}>
                            Belum ditandai di Koleksi
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-pressed={selectedSlot}
                        onClick={() => setLabPickerSlot(role)}
                        className="min-h-11 w-full rounded-[11px] border px-3 py-2 text-xs font-extrabold"
                        style={
                          selectedSlot
                            ? {
                                backgroundColor: 'var(--vc-coral)',
                                borderColor: 'var(--vc-coral)',
                                color: 'var(--vc-coral-ink)',
                              }
                            : {
                                backgroundColor: 'var(--vc-card)',
                                borderColor: 'var(--vc-border)',
                                color: 'var(--vc-text)',
                              }
                        }
                      >
                        {selectedSlot ? 'Sedang Memilih Slot Ini' : `Ganti ${slot.category}`}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Analisis Aturan Emas & Tombol Auto-Match + Simpan */}
            <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div
                className="rounded-[16px] border p-4"
                style={{
                  borderColor: 'var(--vc-border)',
                  backgroundColor: 'var(--vc-surface-soft)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">Evaluasi Aturan Emas G-T-P</h3>
                  <button
                    type="button"
                    onClick={() => handleAutoMatchLab(labAnimal)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-[11px] px-3.5 py-2 text-xs font-extrabold"
                    style={{
                      backgroundColor: 'var(--vc-gold)',
                      color: 'var(--vc-gold-ink)',
                    }}
                  >
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                    <span>Pasangkan Otomatis Terbaik</span>
                  </button>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed sm:text-sm">
                  {labSynergy.tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="vc-dock-surface flex flex-col justify-between rounded-[16px] p-4">
                <div>
                  <label htmlFor="custom-deck-name" className="block text-xs font-extrabold">
                    Simpan Racikan ke Binder Browser (ak:custom-decks)
                  </label>
                  <input
                    id="custom-deck-name"
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder={`cth. ${labAnimal.name} Turnamen Malam`}
                    className="mt-1.5 h-11 w-full rounded-[11px] border px-3 text-sm font-semibold"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveCustomDeck}
                  className="mt-3 min-h-11 w-full rounded-[11px] px-4 py-2.5 text-sm font-extrabold"
                  style={{
                    backgroundColor: 'var(--vc-coral)',
                    color: 'var(--vc-coral-ink)',
                  }}
                >
                  Simpan Racikan Deck Ini
                </button>
                {savedToast && (
                  <p role="status" className="mt-2 text-xs font-bold text-[#34D399]">
                    {savedToast}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Pemilih Kartu Visual untuk Slot Aktif */}
          <div className="vc-card-surface rounded-[22px] p-4 sm:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih slot kartu yang ingin diganti">
                {(['ANIMAL', 'STRONG', 'MIRACLE'] as const).map((cat) => {
                  const active = labPickerSlot === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLabPickerSlot(cat)}
                      className="min-h-11 rounded-[11px] border px-4 py-2 text-xs font-extrabold"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--vc-coral)',
                              borderColor: 'var(--vc-coral)',
                              color: 'var(--vc-coral-ink)',
                            }
                          : {
                              backgroundColor: 'var(--vc-shell-deep)',
                              borderColor: 'var(--vc-border)',
                              color: 'var(--vc-text)',
                            }
                      }
                    >
                      Pilih {cat}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="lab-version-select" className="text-xs font-bold">
                  Edisi:
                </label>
                <select
                  id="lab-version-select"
                  value={labVersionFilter}
                  onChange={(e) => setLabVersionFilter(e.target.value as VersionId | 'all')}
                  className="h-11 rounded-[11px] border px-3 text-xs font-extrabold"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                >
                  <option value="all">Semua Versi (V1 sampai Evo 8 DX)</option>
                  {VERSIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  aria-pressed={labOnlyOwned}
                  onClick={() => setLabOnlyOwned((v) => !v)}
                  className="min-h-11 rounded-[11px] border px-3.5 py-2 text-xs font-extrabold"
                  style={
                    labOnlyOwned
                      ? {
                          backgroundColor: '#065F46',
                          borderColor: '#34D399',
                          color: '#ECFDF5',
                        }
                      : {
                          backgroundColor: 'var(--vc-shell-deep)',
                          borderColor: 'var(--vc-border)',
                          color: 'var(--vc-text)',
                        }
                  }
                >
                  Hanya kartu yang sudah saya punya
                </button>
              </div>
            </div>

            <div className="mt-3">
              <label htmlFor="lab-card-search" className="sr-only">
                Cari kartu untuk dimasukkan ke meja racik
              </label>
              <input
                id="lab-card-search"
                type="search"
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                placeholder={`Cari nama atau kode kartu ${labPickerSlot.toLowerCase()}...`}
                className="h-11 w-full rounded-[11px] border px-3.5 text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--vc-shell-deep)',
                  borderColor: 'var(--vc-border)',
                  color: 'var(--vc-text)',
                }}
              />
            </div>

            {labCandidates.length === 0 ? (
              <div className="mt-4 rounded-[16px] border border-dashed p-6 text-center" style={{ borderColor: 'var(--vc-border)' }}>
                <p className="text-sm font-extrabold">
                  {labOnlyOwned
                    ? `Belum ada kartu ${labPickerSlot} yang ditandai di Koleksi untuk saringan ini.`
                    : `Tidak ditemukan kartu ${labPickerSlot} yang cocok.`}
                </p>
                {labOnlyOwned && (
                  <button
                    type="button"
                    onClick={() => setLabOnlyOwned(false)}
                    className="mt-3 min-h-11 rounded-[11px] px-4 py-2 text-xs font-extrabold"
                    style={{
                      backgroundColor: 'var(--vc-coral)',
                      color: 'var(--vc-coral-ink)',
                    }}
                  >
                    Tampilkan Semua Kartu Katalog
                  </button>
                )}
              </div>
            ) : (
              <ul className="mt-4 grid max-h-[28rem] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {labCandidates.slice(0, 60).map((card: LabCard) => {
                  const isCurrent =
                    (labPickerSlot === 'ANIMAL' &&
                      labAnimal.code === card.code &&
                      labAnimal.originVersion === card.originVersion) ||
                    (labPickerSlot === 'STRONG' &&
                      labStrong.code === card.code &&
                      labStrong.originVersion === card.originVersion) ||
                    (labPickerSlot === 'MIRACLE' &&
                      labMiracle.code === card.code &&
                      labMiracle.originVersion === card.originVersion)

                  return (
                    <li key={card.uid}>
                      <button
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          playSfx('card-flip')
                          if (labPickerSlot === 'ANIMAL') setLabAnimal(card)
                          else if (labPickerSlot === 'STRONG') setLabStrong(card)
                          else setLabMiracle(card)
                        }}
                        className="vc-dock-surface flex h-full w-full flex-col items-center rounded-[14px] p-2.5 text-center transition-transform active:scale-[0.98]"
                        style={
                          isCurrent
                            ? {
                                borderColor: 'var(--vc-gold)',
                                boxShadow: '0 0 0 2px var(--vc-gold)',
                              }
                            : undefined
                        }
                      >
                        <CardVisual
                          code={card.code}
                          name={card.name}
                          category={card.category}
                          rarity={card.rarity}
                          version={card.originVersion}
                          artVersion={card.artVersion}
                          artCode={card.artCode}
                          externalImageUrl={card.externalImageUrl}
                          gtp={card.gtp}
                          miracleType={card.miracleType}
                          size="xs"
                        />
                        <span className="mt-1.5 font-mono text-[10px] font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                          {versionById(card.originVersion).badge} · {card.code}
                        </span>
                        <span className="line-clamp-1 w-full text-xs font-extrabold">
                          {card.name}
                        </span>
                        <div className="mt-1 flex flex-wrap justify-center gap-1">
                          {card.category === 'MIRACLE' && card.miracleType ? (
                            <MiraclePill miracleType={card.miracleType} compact />
                          ) : (
                            card.gtp && <GtpPill gtp={card.gtp} compact />
                          )}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Daftar Racikan Tersimpan Pemain */}
          <div className="vc-card-surface rounded-[22px] p-4 sm:p-6">
            <h3 className="vc-font-display text-xl font-extrabold">
              Racikan Tersimpan Saya ({customDecks.length})
            </h3>
            {customDecks.length === 0 ? (
              <p className="mt-2 text-sm" style={{ color: 'var(--vc-text-muted)' }}>
                Belum ada racikan tersimpan. Pilih 3 kartu di atas lalu tekan Simpan Racikan Deck Ini.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {customDecks.map((saved) => (
                  <div
                    key={saved.id}
                    className="vc-dock-surface flex flex-col justify-between gap-3 rounded-[16px] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-extrabold">{saved.title}</h4>
                        <p className="font-mono text-xs font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                          Skor {saved.synergyScore}/100 · {saved.synergyTier}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus racikan ${saved.title}`}
                        onClick={() => deleteDeck(saved.id)}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[11px] border"
                        style={{
                          borderColor: 'var(--vc-border)',
                          backgroundColor: 'var(--vc-card)',
                          color: 'var(--vc-text)',
                        }}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {([saved.animal, saved.strong, saved.miracle] as const).map((slot) => (
                        <div
                          key={`${saved.id}-${slot.category}-${slot.code}`}
                          className="flex flex-col items-center rounded-[11px] border p-2 text-center"
                          style={{ borderColor: 'var(--vc-border)' }}
                        >
                          <CardVisual
                            code={slot.code}
                            name={slot.name}
                            category={slot.category}
                            rarity={slot.rarity}
                            version={slot.originVersion}
                            artVersion={slot.artVersion}
                            artCode={slot.artCode}
                            externalImageUrl={slot.externalImageUrl}
                            gtp={slot.gtp}
                            miracleType={slot.miracleType}
                            size="xs"
                          />
                          <span className="mt-1 line-clamp-1 text-[11px] font-bold">
                            {slot.name}
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLabAnimal(saved.animal)
                        setLabStrong(saved.strong)
                        setLabMiracle(saved.miracle)
                        playSfx('card-flip')
                      }}
                      className="min-h-11 w-full rounded-[11px] px-3 py-2 text-xs font-extrabold"
                      style={{
                        backgroundColor: 'var(--vc-coral)',
                        color: 'var(--vc-coral-ink)',
                      }}
                    >
                      Muat ke Meja Racik
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function CuratedDeckCard({
  deck,
  ownership,
  synergy,
  resolveHuntSpot,
  currentGoal,
  onArmHunt,
  onOpenInLab,
}: {
  deck: RecommendedDeck
  ownership: ReturnType<typeof evaluateDeckOwnership>
  synergy: ReturnType<typeof evaluateDeckSynergy>
  resolveHuntSpot: (slot: DeckCardSlot) => MachineHuntSpot | null
  currentGoal?: Goal
  onArmHunt: (spot: MachineHuntSpot) => void
  onOpenInLab: () => void
}) {
  const animalSpot = resolveHuntSpot(deck.animal)
  const strongSpot = resolveHuntSpot(deck.strong)
  const miracleSpot = resolveHuntSpot(deck.miracle)

  // Utamakan kartu yang belum dimiliki pemain sebagai target buruan tombol utama
  const primaryHunt =
    (!ownership.slots.animal.owned && animalSpot) ||
    (!ownership.slots.miracle.owned && miracleSpot) ||
    (!ownership.slots.strong.owned && strongSpot) ||
    animalSpot ||
    miracleSpot ||
    strongSpot

  const isGoalArmed =
    primaryHunt !== null &&
    currentGoal?.kind === 'card' &&
    currentGoal.code === primaryHunt.trackerCode

  const slotsWithMeta = [
    { slot: deck.animal, own: ownership.slots.animal, spot: animalSpot, roleLabel: 'Animal' },
    { slot: deck.strong, own: ownership.slots.strong, spot: strongSpot, roleLabel: 'Strong' },
    { slot: deck.miracle, own: ownership.slots.miracle, spot: miracleSpot, roleLabel: 'Miracle' },
  ] as const

  return (
    <article className="vc-card-surface flex flex-col justify-between rounded-[22px] p-4 sm:p-5">
      <div>
        {/* Baris Lencana Atas */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-[9px] px-2.5 py-1 text-xs font-extrabold"
              style={{
                backgroundColor: 'var(--vc-cream)',
                color: 'var(--vc-cream-ink)',
              }}
            >
              {deck.badge}
            </span>
            <GtpPill gtp={deck.focusGtp} compact />
            <MiraclePill miracleType={deck.miracleType} compact />
          </div>

          <span
            className="rounded-[9px] border px-2.5 py-1 font-mono text-xs font-extrabold"
            style={
              ownership.isComplete
                ? {
                    backgroundColor: '#065F46',
                    borderColor: '#34D399',
                    color: '#ECFDF5',
                  }
                : ownership.ownedCount > 0
                  ? {
                      backgroundColor: '#92400E',
                      borderColor: '#FBBF24',
                      color: '#FFFBEB',
                    }
                  : {
                      backgroundColor: 'var(--vc-shell-deep)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text-muted)',
                    }
            }
          >
            {ownership.label}
          </span>
        </div>

        {/* Judul Deck */}
        <div className="mt-3">
          <h3 className="vc-font-display text-lg font-extrabold leading-snug sm:text-xl">
            {deck.title}
          </h3>
          <p className="text-xs font-semibold" style={{ color: 'var(--vc-text-muted)' }}>
            {deck.tournamentOrigin ?? deck.subtitle} · Sinergi {synergy.score}/100
          </p>
        </div>

        {/* Tiga Kartu Asli Berdampingan */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {slotsWithMeta.map(({ slot, own, spot, roleLabel }) => {
            const verBadge = versionById(slot.originVersion).badge
            const rarityInfo = RARITY[slot.rarity]
            return (
              <div
                key={`${deck.id}-${slot.category}-${slot.code}`}
                className="vc-dock-surface flex flex-col justify-between rounded-[16px] p-2.5 text-center"
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <span
                      className="rounded-[6px] px-1.5 py-0.5 font-mono text-[10px] font-extrabold"
                      style={{
                        backgroundColor: 'var(--vc-surface-soft)',
                        color: 'var(--vc-text)',
                      }}
                    >
                      {verBadge} {roleLabel}
                    </span>
                    {own.owned && (
                      <span
                        title="Sudah ada di Koleksi"
                        className="inline-flex size-5 items-center justify-center rounded-full bg-[#065F46] text-[#ECFDF5]"
                      >
                        <Check aria-hidden="true" className="size-3" />
                      </span>
                    )}
                  </div>

                  <div className="flex justify-center">
                    <CardVisual
                      code={slot.code}
                      name={slot.name}
                      category={slot.category}
                      rarity={slot.rarity}
                      version={slot.originVersion}
                      artVersion={slot.artVersion}
                      artCode={slot.artCode}
                      externalImageUrl={slot.externalImageUrl}
                      gtp={slot.gtp}
                      miracleType={slot.miracleType}
                      size="sm"
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-center gap-1">
                    <span className="font-mono text-[10px] font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                      {slot.code}
                    </span>
                    {slot.rarity !== 'NORMAL' && (
                      <span
                        className="rounded-[5px] px-1 py-0.2 font-mono text-[9px] font-extrabold text-white"
                        style={{ backgroundColor: rarityInfo.solid }}
                      >
                        {rarityInfo.short}
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 line-clamp-2 text-xs font-extrabold leading-tight">
                    {slot.name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug" style={{ color: 'var(--vc-text-muted)' }}>
                    {slot.effectLabel}
                  </p>
                </div>

                {spot && (
                  <p className="mt-2 rounded-[7px] px-1.5 py-1 font-mono text-[10px] font-bold" style={{ backgroundColor: 'var(--vc-surface-soft)' }}>
                    {spot.versionBadge} Deck {spot.deck} #{pad3(spot.position)}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {/* Alasan Taktis Bahasa Indonesia Lugas */}
        <div
          className="mt-4 rounded-[14px] border p-3.5 text-xs leading-relaxed sm:text-sm"
          style={{
            borderColor: 'var(--vc-border)',
            backgroundColor: 'var(--vc-surface-soft)',
          }}
        >
          <p>{deck.reason}</p>
          <p className="mt-1.5 font-semibold" style={{ color: 'var(--vc-text-muted)' }}>
            Saran main: {deck.playTip}
          </p>
        </div>
      </div>

      {/* Tombol Aksi Bawah (>= 44px) */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {primaryHunt ? (
          <button
            type="button"
            onClick={() => onArmHunt(primaryHunt)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[11px] px-3.5 py-2.5 text-xs font-extrabold transition-transform active:scale-[0.98]"
            style={
              isGoalArmed
                ? {
                    backgroundColor: '#065F46',
                    color: '#ECFDF5',
                  }
                : {
                    backgroundColor: 'var(--vc-coral)',
                    color: 'var(--vc-coral-ink)',
                  }
            }
          >
            <Crosshair aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {isGoalArmed
                ? `Sedang Diincar (${primaryHunt.versionBadge} Deck ${primaryHunt.deck} #${pad3(primaryHunt.position)})`
                : `Jadikan Incaran (${primaryHunt.label})`}
            </span>
          </button>
        ) : (
          <span className="text-xs font-semibold" style={{ color: 'var(--vc-text-muted)' }}>
            Kartu era arsip turnamen (catat di Mode Lapangan)
          </span>
        )}

        <button
          type="button"
          onClick={onOpenInLab}
          className="min-h-11 shrink-0 rounded-[11px] border px-3.5 py-2.5 text-xs font-extrabold transition-colors"
          style={{
            backgroundColor: 'var(--vc-shell-deep)',
            borderColor: 'var(--vc-border)',
            color: 'var(--vc-text)',
          }}
        >
          Ubah di Lab G-T-P
        </button>
      </div>
    </article>
  )
}
