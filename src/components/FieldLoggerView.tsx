import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { OFFICIAL_CATALOG } from '@/data/catalog'
import {
  GTP_TAXONOMY,
  MIRACLE_TAXONOMY,
  type ArtVersionId,
  type GtpType,
  type MiracleType,
} from '@/data/recommendedDecks'
import {
  catalogFor,
  useCustomCards,
  useOwnedCards,
  type CatalogCard,
} from '@/lib/collection'
import { catalogCardToLabCard } from '@/lib/deckBuilder'
import { useVersionId } from '@/lib/engine'
import {
  MACHINE_SLOTS,
  formatFieldSequenceChain,
  formatFieldSequenceText,
  serializeFieldLogJson,
  useFieldLog,
  type FieldDropEntry,
  type MachineSlotId,
} from '@/lib/fieldLog'
import { CATEGORY, RARITY, buzz } from '@/lib/look'
import type { Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import { ERA_LABELS, versionById, type VersionId } from '@/lib/version'
import type { CardCategory, CardRarity } from '@/types/sequence'
import { CardVisual } from './CardVisual'

export interface FieldLoggerViewProps {
  readonly version?: VersionId
  readonly versionLabel?: string
  readonly onVersion?: (version: VersionId) => void
  readonly onPage?: (page: Page) => void
  readonly go?: (page: Page) => void
}

interface QuickPickCard {
  readonly code: string
  readonly name: string
  readonly category: CardCategory
  readonly rarity: CardRarity
  readonly artVersion?: ArtVersionId
  readonly artCode?: string
  readonly externalImageUrl?: string
  readonly gtp?: GtpType
  readonly miracleType?: MiracleType
  readonly isCustom: boolean
  readonly sourceVersion: VersionId
}

const pad3 = (n: number) => String(n).padStart(3, '0')

const RARITY_OPTIONS: readonly CardRarity[] = [
  'NORMAL',
  'BRONZE',
  'SILVER',
  'ILLUSTRATION',
  'GOLD',
  'ULTRA',
]

export function FieldLoggerView({
  version: versionProp,
  versionLabel: versionLabelProp,
  onPage,
  go,
}: FieldLoggerViewProps = {}) {
  const ctxVersion = useVersionId()
  const activeVersion = versionProp ?? ctxVersion
  const info = versionById(activeVersion)
  const displayLabel = versionLabelProp ?? info.label
  const eraInfo = ERA_LABELS[info.era]
  const navigate = onPage ?? go

  const { owned, toggle: toggleOwned } = useOwnedCards(activeVersion)
  const { customCards, addCustomCard, removeCustomCard } = useCustomCards(activeVersion)

  const {
    state,
    activeMachine,
    activeEntries,
    autoMarkOwned,
    telemetry,
    logDrop,
    undo,
    clearActive,
    restoreActive,
    switchMachine,
    toggleAutoOwn,
  } = useFieldLog(activeVersion, {
    onAutoOwn: (code) => {
      if (!owned.has(code)) {
        toggleOwned(code)
      }
    },
  })

  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CardCategory>('ALL')
  const [dropRarityOverride, setDropRarityOverride] = useState<'AUTO' | CardRarity>('AUTO')
  const [includePlusReprints, setIncludePlusReprints] = useState(
    () => catalogFor(activeVersion).length === 0,
  )
  const [formOpen, setFormOpen] = useState(false)
  const [newCode, setNewCode] = useState('')
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<CardCategory>('ANIMAL')
  const [newRarity, setNewRarity] = useState<CardRarity>('NORMAL')
  const [newGtp, setNewGtp] = useState<'' | GtpType>('')
  const [newMiracleType, setNewMiracleType] = useState<'' | MiracleType>('')
  const [formError, setFormError] = useState<string | null>(null)

  const [undoSnapshot, setUndoSnapshot] = useState<{
    machine: MachineSlotId
    entries: readonly FieldDropEntry[]
  } | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)

  useEffect(() => {
    setIncludePlusReprints(catalogFor(activeVersion).length === 0)
    setUndoSnapshot(null)
  }, [activeVersion])

  useEffect(() => {
    if (!undoSnapshot) return
    const timer = setTimeout(() => setUndoSnapshot(null), 6500)
    return () => clearTimeout(timer)
  }, [undoSnapshot])

  const quickCards = useMemo<QuickPickCard[]>(() => {
    const seen = new Set<string>()
    const list: QuickPickCard[] = []

    const pushCatalogCard = (c: CatalogCard, srcVer: VersionId, isCustom: boolean) => {
      const upper = c.code.trim().toUpperCase()
      if (!upper || seen.has(upper)) return
      seen.add(upper)
      const enriched = catalogCardToLabCard(c, srcVer)
      list.push({
        code: upper,
        name: c.name,
        category: c.category,
        rarity: enriched.rarity,
        artVersion: enriched.artVersion,
        artCode: enriched.artCode,
        externalImageUrl: enriched.externalImageUrl,
        gtp: enriched.gtp,
        miracleType: enriched.miracleType,
        isCustom,
        sourceVersion: srcVer,
      })
    }

    // Utamakan kartu temuan lapangan pengguna paling atas agar mudah diketuk ulang
    for (const c of customCards) {
      pushCatalogCard(c, activeVersion, true)
    }

    // Lalu daftar katalog resmi versi ini
    for (const c of catalogFor(activeVersion)) {
      pushCatalogCard(c, activeVersion, false)
    }

    // Opsional: sertakan kartu cetak ulang AK+ V4..V1 untuk mempercepat pencatatan di mesin V5 Singapura / Arsip
    if (includePlusReprints) {
      for (const fallbackVer of ['v4', 'v3', 'v2', 'v1'] as const) {
        if (fallbackVer === activeVersion) continue
        for (const c of OFFICIAL_CATALOG[fallbackVer] ?? []) {
          pushCatalogCard(c, fallbackVer, false)
        }
      }
    }

    return list
  }, [customCards, activeVersion, includePlusReprints])

  const filteredQuickCards = useMemo(() => {
    const q = query.trim().toLowerCase()
    return quickCards.filter((card) => {
      if (categoryFilter !== 'ALL' && card.category !== categoryFilter) return false
      if (q && !card.name.toLowerCase().includes(q) && !card.code.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [quickCards, categoryFilter, query])

  const totalAcrossMachines = useMemo(
    () =>
      MACHINE_SLOTS.reduce((acc, m) => acc + state.machines[m].length, 0),
    [state.machines],
  )

  const handleQuickLog = (card: QuickPickCard) => {
    const chosenRarity = dropRarityOverride === 'AUTO' ? card.rarity : dropRarityOverride
    logDrop({
      code: card.code,
      name: card.name,
      category: card.category,
      rarity: chosenRarity,
      gtp: card.gtp,
      miracleType: card.miracleType,
    })
    buzz(25)
    playSfx('coin-plus')
  }

  const handleAddCustomAndLog = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cleanCode = newCode.trim().toUpperCase()
    const cleanName = newName.trim()
    if (!cleanCode || !cleanName) {
      setFormError('Isi kode dan nama kartu terlebih dulu sebelum mencatat ke urutan.')
      return
    }
    setFormError(null)

    const customPayload: CatalogCard & {
      rarity: CardRarity
      gtp?: GtpType
      miracleType?: MiracleType
    } = {
      code: cleanCode,
      name: cleanName,
      category: newCategory,
      rarity: newRarity,
      ...(newGtp ? { gtp: newGtp } : {}),
      ...(newCategory === 'MIRACLE' && newMiracleType ? { miracleType: newMiracleType } : {}),
    }

    addCustomCard(customPayload)
    logDrop({
      code: cleanCode,
      name: cleanName,
      category: newCategory,
      rarity: newRarity,
      gtp: newGtp || undefined,
      miracleType: newCategory === 'MIRACLE' && newMiracleType ? newMiracleType : undefined,
    })
    buzz(35)
    playSfx('coin-plus')

    setNewCode('')
    setNewName('')
    setFormOpen(false)
  }

  const handleClearSession = () => {
    if (activeEntries.length === 0) return
    if (
      !window.confirm(
        `Kosongkan ${activeEntries.length} catatan kartu di Mesin ${activeMachine} (${displayLabel})?`,
      )
    ) {
      return
    }
    const backup = clearActive()
    setUndoSnapshot({ machine: activeMachine, entries: backup })
  }

  const handleRestoreSession = () => {
    if (!undoSnapshot) return
    if (undoSnapshot.machine !== activeMachine) {
      switchMachine(undoSnapshot.machine)
    }
    restoreActive(undoSnapshot.entries)
    setUndoSnapshot(null)
    playSfx('card-flip')
  }

  const handleCopySequenceText = async () => {
    const report = formatFieldSequenceText(activeVersion, activeMachine, activeEntries)
    try {
      await navigator.clipboard.writeText(report)
      setExportNotice(`Urutan Mesin ${activeMachine} (${activeEntries.length} kartu) berhasil disalin.`)
      setTimeout(() => setExportNotice(null), 3200)
    } catch {
      window.prompt('Salin urutan kartu lapangan ini:', report)
    }
  }

  const handleDownloadJson = () => {
    const json = serializeFieldLogJson(state)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `field-log-${activeVersion}-mesin-${activeMachine.toLowerCase()}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    setExportNotice(`Berkas JSON urutan ${displayLabel} berhasil diunduh.`)
    setTimeout(() => setExportNotice(null), 3200)
  }

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col gap-5 px-2 py-2 sm:px-3 md:py-4">
      {/* Kepala Mode Catat Tanpa Sequence */}
      <section
        aria-label={`Pencatat urutan lapangan ${displayLabel}`}
        className="vc-hero-banner rounded-[22px] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-[9px] px-2.5 py-1 text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--vc-cream)',
                  color: 'var(--vc-cream-ink)',
                }}
              >
                {info.badge} · Mode Catat Lapangan
              </span>
              <span className="rounded-[9px] border border-white/30 bg-black/25 px-2.5 py-1 text-xs font-bold">
                {eraInfo.short}
              </span>
              {info.regionNote && (
                <span className="text-xs font-semibold opacity-90">{info.regionNote}</span>
              )}
            </div>

            <h1 className="vc-font-display text-2xl font-extrabold leading-tight sm:text-3xl">
              Pencatat Kartu Keluar &amp; Pemeta Urutan {displayLabel}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed opacity-95">
              Catat setiap kartu yang jatuh dari kabinet satu tangan. Urutan koin, jarak sejak
              Gold atau Ultra terakhir, serta tanda koleksi tersimpan otomatis per mesin di browser ini.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {navigate && (
              <button
                type="button"
                onClick={() => navigate('collection')}
                className="min-h-11 rounded-[11px] px-4 py-2.5 text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--vc-cream)',
                  color: 'var(--vc-cream-ink)',
                }}
              >
                Buka Binder Koleksi ({owned.size} Punya)
              </button>
            )}
            {navigate && (
              <button
                type="button"
                onClick={() => navigate('decks')}
                className="min-h-11 rounded-[11px] border border-white/40 bg-black/25 px-4 py-2.5 text-xs font-extrabold text-white"
              >
                Rekomendasi Deck G-T-P
              </button>
            )}
          </div>
        </div>

        {/* Sakelar 4 Mesin / Hopper (Mesin A - D) */}
        <div
          role="tablist"
          aria-label="Pilih slot mesin atau hopper"
          className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {MACHINE_SLOTS.map((slot) => {
            const selected = activeMachine === slot
            const count = state.machines[slot].length
            return (
              <button
                key={slot}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => switchMachine(slot)}
                className="flex min-h-12 items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-all"
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--vc-cream)',
                        borderColor: 'var(--vc-cream)',
                        color: 'var(--vc-cream-ink)',
                      }
                    : {
                        backgroundColor: 'rgba(35, 10, 13, 0.42)',
                        borderColor: 'rgba(255, 243, 209, 0.35)',
                        color: '#FFF5F5',
                      }
                }
              >
                <span className="text-sm font-extrabold">Mesin {slot}</span>
                <span className="font-mono text-xs font-extrabold">
                  {count} kartu
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Telemetri Koin Langsung */}
      <section
        aria-label={`Telemetri Mesin ${activeMachine}`}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div className="vc-stat-surface rounded-[16px] p-4">
          <span className="block text-xs font-bold text-[#F3C8CC]">
            Koin Tercatat (Mesin {activeMachine})
          </span>
          <span className="mt-1 block font-mono text-3xl font-extrabold text-white">
            {telemetry.totalCoins}
          </span>
          <span className="mt-0.5 block text-[11px] text-[#F3C8CC]">
            Total 4 mesin: {totalAcrossMachines} kartu
          </span>
        </div>

        <div className="vc-stat-surface rounded-[16px] p-4">
          <span className="block text-xs font-bold text-[#F3C8CC]">
            Jarak Sejak Gold / Ultra
          </span>
          <span className="mt-1 block font-mono text-3xl font-extrabold text-[#FBBF24]">
            {telemetry.coinsSinceGoldOrUltra === null
              ? 'Belum'
              : `${telemetry.coinsSinceGoldOrUltra} koin`}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-[#F3C8CC]">
            {telemetry.lastGoldOrUltra
              ? `Terakhir: #${pad3(telemetry.lastGoldOrUltra.order)} ${telemetry.lastGoldOrUltra.code} (${telemetry.lastGoldOrUltra.rarity})`
              : 'Belum ada Gold/Ultra keluar'}
          </span>
        </div>

        <div className="vc-stat-surface rounded-[16px] p-4">
          <span className="block text-xs font-bold text-[#F3C8CC]">
            Perolehan Kartu Langka
          </span>
          <span className="mt-1 block font-mono text-3xl font-extrabold text-[#34D399]">
            {telemetry.highRareCount}
            <span className="text-base font-bold text-[#F3C8CC]"> Gold/Ultra</span>
          </span>
          <span className="mt-0.5 block text-[11px] text-[#F3C8CC]">
            Total non-Normal: {telemetry.anyRareCount} kartu
          </span>
        </div>

        <div className="vc-card-surface flex flex-col justify-between rounded-[16px] p-4">
          <label className="flex min-h-11 items-center justify-between gap-2 text-xs font-extrabold">
            <span>Otomatis tandai ke Koleksi</span>
            <input
              type="checkbox"
              checked={autoMarkOwned}
              onChange={(e) => toggleAutoOwn(e.target.checked)}
              className="size-5 accent-[#DC4C4C]"
            />
          </label>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--vc-text-muted)' }}>
            {autoMarkOwned
              ? `Aktif: setiap kartu yang dicatat otomatis masuk binder ${displayLabel}.`
              : 'Nonaktif: pencatatan urutan tidak mengubah tanda binder koleksi.'}
          </p>
        </div>
      </section>

      {/* Panggung Utama 2 Kolom: Kiri Ketuk Cepat & Form Lapangan, Kanan Rantai Urutan #001 -> #002 */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
        {/* KOLOM KIRI: TOMBOL KETUK KARTU 1 TANGAN + TAMBAH KARTU BARU */}
        <section
          aria-label="Pilih kartu yang baru keluar dari mesin"
          className="vc-card-surface rounded-[22px] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="vc-font-display text-xl font-extrabold">
                Ketuk Kartu yang Baru Keluar
              </h2>
              <p className="text-xs" style={{ color: 'var(--vc-text-muted)' }}>
                Satu ketukan langsung menambah urutan #{pad3(activeEntries.length + 1)} di Mesin {activeMachine}.
              </p>
            </div>

            <button
              type="button"
              aria-expanded={formOpen}
              onClick={() => setFormOpen((o) => !o)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[11px] px-3.5 py-2 text-xs font-extrabold"
              style={{
                backgroundColor: 'var(--vc-coral)',
                color: 'var(--vc-coral-ink)',
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>{formOpen ? 'Tutup Form Kartu Baru' : 'Tambah Kartu Baru di Lapangan'}</span>
            </button>
          </div>

          {/* Form Tambah Kartu Baru di Lapangan (misalnya temuan eksklusif Ver. 5 Singapura) */}
          {formOpen && (
            <form
              onSubmit={handleAddCustomAndLog}
              className="vc-dock-surface mt-4 space-y-3 rounded-[16px] p-4"
            >
              <h3 className="text-sm font-extrabold">
                Daftarkan Kartu Baru ke Katalog {displayLabel} &amp; Catat Jatuhnya
              </h3>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="field-new-code" className="block text-xs font-bold">
                    Kode Kartu
                  </label>
                  <input
                    id="field-new-code"
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="cth. A070 atau V5-A01"
                    className="mt-1 h-11 w-full rounded-[11px] border px-3 font-mono text-sm font-bold uppercase"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="field-new-name" className="block text-xs font-bold">
                    Nama Kartu
                  </label>
                  <input
                    id="field-new-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="cth. White Bengal Tiger"
                    className="mt-1 h-11 w-full rounded-[11px] border px-3 text-sm font-semibold"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="field-new-cat" className="block text-xs font-bold">
                    Kategori
                  </label>
                  <select
                    id="field-new-cat"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CardCategory)}
                    className="mt-1 h-11 w-full rounded-[11px] border px-3 text-sm font-bold"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  >
                    <option value="ANIMAL">ANIMAL</option>
                    <option value="STRONG">STRONG</option>
                    <option value="MIRACLE">MIRACLE</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="field-new-rarity" className="block text-xs font-bold">
                    Kelangkaan Cetakan
                  </label>
                  <select
                    id="field-new-rarity"
                    value={newRarity}
                    onChange={(e) => setNewRarity(e.target.value as CardRarity)}
                    className="mt-1 h-11 w-full rounded-[11px] border px-3 text-sm font-bold"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  >
                    {RARITY_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {RARITY[r].label} ({r})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="field-new-gtp" className="block text-xs font-bold">
                    Fokus G / T / P (Opsional)
                  </label>
                  <select
                    id="field-new-gtp"
                    value={newGtp}
                    onChange={(e) => setNewGtp(e.target.value as '' | GtpType)}
                    className="mt-1 h-11 w-full rounded-[11px] border px-3 text-sm font-bold"
                    style={{
                      backgroundColor: 'var(--vc-card)',
                      borderColor: 'var(--vc-border)',
                      color: 'var(--vc-text)',
                    }}
                  >
                    <option value="">Otomatis / Tidak disetel</option>
                    <option value="G">G (Guts, ikon oranye)</option>
                    <option value="T">T (Tech, ikon hijau)</option>
                    <option value="P">P (Power, ikon kuning)</option>
                  </select>
                </div>

                {newCategory === 'MIRACLE' && (
                  <div>
                    <label htmlFor="field-new-miracle" className="block text-xs font-bold">
                      Tipe Miracle (Opsional)
                    </label>
                    <select
                      id="field-new-miracle"
                      value={newMiracleType}
                      onChange={(e) => setNewMiracleType(e.target.value as '' | MiracleType)}
                      className="mt-1 h-11 w-full rounded-[11px] border px-3 text-sm font-bold"
                      style={{
                        backgroundColor: 'var(--vc-card)',
                        borderColor: 'var(--vc-border)',
                        color: 'var(--vc-text)',
                      }}
                    >
                      <option value="">Otomatis</option>
                      <option value="Multi">Multi</option>
                      <option value="Heavy">Heavy</option>
                      <option value="Speed">Speed</option>
                    </select>
                  </div>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-xs font-extrabold text-[#FCA5A5]">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  className="min-h-11 flex-1 rounded-[11px] px-4 py-2 text-xs font-extrabold"
                  style={{
                    backgroundColor: 'var(--vc-gold)',
                    color: 'var(--vc-gold-ink)',
                  }}
                >
                  Simpan Kartu &amp; Catat ke Mesin {activeMachine}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false)
                    setFormError(null)
                  }}
                  className="min-h-11 rounded-[11px] border px-4 py-2 text-xs font-extrabold"
                  style={{
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {/* Pencarian Cepat & Saringan Kategori + Override Kelangkaan */}
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <label htmlFor="field-card-search" className="sr-only">
                  Cari kode atau nama kartu di katalog
                </label>
                <input
                  id="field-card-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ketik cepat kode atau nama kartu (cth. A001, Lion, M024)..."
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-11 w-full rounded-[11px] border px-3.5 text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                />
              </div>

              <div>
                <label htmlFor="field-rarity-override" className="sr-only">
                  Kelangkaan kartu saat dicatat
                </label>
                <select
                  id="field-rarity-override"
                  value={dropRarityOverride}
                  onChange={(e) => setDropRarityOverride(e.target.value as 'AUTO' | CardRarity)}
                  className="h-11 w-full rounded-[11px] border px-3 text-xs font-extrabold sm:w-auto"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                >
                  <option value="AUTO">Kelangkaan: Bawaan Kartu</option>
                  {RARITY_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      Catat sebagai {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Saring jenis kartu">
                {(['ALL', 'ANIMAL', 'STRONG', 'MIRACLE'] as const).map((cat) => {
                  const active = categoryFilter === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategoryFilter(cat)}
                      className="min-h-11 rounded-[11px] border px-3 text-xs font-extrabold"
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
                      {cat === 'ALL' ? 'Semua' : CATEGORY[cat].label}
                    </button>
                  )
                })}
              </div>

              {activeVersion !== 'v1' && activeVersion !== 'v2' && (
                <button
                  type="button"
                  aria-pressed={includePlusReprints}
                  onClick={() => setIncludePlusReprints((v) => !v)}
                  className="min-h-11 rounded-[11px] border px-3 py-2 text-xs font-bold"
                  style={
                    includePlusReprints
                      ? {
                          backgroundColor: 'var(--vc-surface-soft)',
                          borderColor: 'var(--vc-gold)',
                          color: 'var(--vc-text)',
                        }
                      : {
                          backgroundColor: 'var(--vc-shell-deep)',
                          borderColor: 'var(--vc-border)',
                          color: 'var(--vc-text-muted)',
                        }
                  }
                >
                  {includePlusReprints
                    ? 'Cetak Ulang V1-V4: Ditampilkan'
                    : 'Tampilkan Cetak Ulang V1-V4'}
                </button>
              )}
            </div>
          </div>

          {/* Kisi Tombol Kartu 1-Ketuk dengan Thumbnail <CardVisual size="xs" /> */}
          {filteredQuickCards.length === 0 ? (
            <div className="mt-4 rounded-[16px] border border-dashed p-6 text-center" style={{ borderColor: 'var(--vc-border)' }}>
              <p className="text-sm font-extrabold">
                Kartu &ldquo;{query}&rdquo; belum ada di daftar ini.
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--vc-text-muted)' }}>
                Tambahkan langsung dari depan mesin supaya masuk katalog {displayLabel} sekaligus tercatat di Mesin {activeMachine}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewName(query.trim())
                  setFormOpen(true)
                }}
                className="mt-3 min-h-11 rounded-[11px] px-4 py-2 text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--vc-coral)',
                  color: 'var(--vc-coral-ink)',
                }}
              >
                Daftarkan sebagai Kartu Baru di Lapangan
              </button>
            </div>
          ) : (
            <ul className="mt-4 grid max-h-[30rem] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredQuickCards.slice(0, 80).map((card) => {
                const isOwned = owned.has(card.code)
                const rInfo = RARITY[card.rarity]
                return (
                  <li key={`${card.sourceVersion}-${card.code}`} className="flex items-stretch gap-1">
                    <button
                      type="button"
                      onClick={() => handleQuickLog(card)}
                      className="vc-dock-surface flex min-h-16 flex-1 items-center gap-3 rounded-[14px] p-2 text-left transition-transform active:scale-[0.98]"
                    >
                      <CardVisual
                        code={card.code}
                        name={card.name}
                        category={card.category}
                        rarity={card.rarity}
                        version={card.sourceVersion}
                        artVersion={card.artVersion}
                        artCode={card.artCode}
                        externalImageUrl={card.externalImageUrl}
                        gtp={card.gtp}
                        miracleType={card.miracleType}
                        size="xs"
                        className="shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-extrabold">{card.code}</span>
                          {card.rarity !== 'NORMAL' && (
                            <span
                              className="rounded-[5px] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                              style={{ backgroundColor: rInfo.solid }}
                            >
                              {rInfo.short}
                            </span>
                          )}
                          {card.isCustom && (
                            <span className="rounded-[5px] bg-[#6B21A8] px-1.5 py-0.5 text-[10px] font-bold text-[#FAF5FF]">
                              Lapangan
                            </span>
                          )}
                          {isOwned && (
                            <Check
                              aria-label="Sudah ada di Koleksi"
                              className="size-3.5 text-[#34D399]"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-sm font-extrabold">
                          {card.name}
                        </span>
                        <span className="block text-[11px] font-semibold" style={{ color: 'var(--vc-text-muted)' }}>
                          {CATEGORY[card.category].label}
                          {card.gtp ? ` · ${GTP_TAXONOMY[card.gtp].name}` : ''}
                          {card.category === 'MIRACLE' && card.miracleType
                            ? ` · ${MIRACLE_TAXONOMY[card.miracleType].label}`
                            : ''}
                        </span>
                      </span>
                    </button>

                    {card.isCustom && (
                      <button
                        type="button"
                        aria-label={`Hapus kartu tambahan ${card.name}`}
                        onClick={() => removeCustomCard(card.code)}
                        className="vc-dock-surface inline-flex min-h-11 min-w-11 items-center justify-center rounded-[12px] px-2"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* KOLOM KANAN: RANTAI URUTAN KELUAR #001 -> #002 -> #003 + UNDO & EKSPOR */}
        <section
          aria-label={`Daftar urutan kartu keluar Mesin ${activeMachine}`}
          className="vc-card-surface flex flex-col justify-between rounded-[22px] p-4 sm:p-5"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3.5" style={{ borderColor: 'var(--vc-border)' }}>
              <div>
                <h2 className="vc-font-display text-xl font-extrabold">
                  Urutan Keluar Mesin {activeMachine}
                </h2>
                <p className="text-xs" style={{ color: 'var(--vc-text-muted)' }}>
                  Rekaman berurutan dari koin pertama untuk pemetaan sequence komunitas.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    undo()
                    playSfx('card-flip')
                  }}
                  disabled={activeEntries.length === 0}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[11px] border px-3 py-2 text-xs font-extrabold disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                >
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                  <span>Undo</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearSession}
                  disabled={activeEntries.length === 0}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[11px] border px-3 py-2 text-xs font-extrabold disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--vc-shell-deep)',
                    borderColor: 'var(--vc-border)',
                    color: 'var(--vc-text)',
                  }}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  <span>Hapus Sesi</span>
                </button>
              </div>
            </div>

            {/* Rantai Ringkas #001 -> #002 -> #003 */}
            <div
              className="mt-3.5 rounded-[14px] border p-3 font-mono text-xs leading-relaxed"
              style={{
                borderColor: 'var(--vc-border)',
                backgroundColor: 'var(--vc-shell-deep)',
              }}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--vc-text-muted)' }}>
                Rantai Urutan Singkat
              </span>
              <p className="mt-1 break-words font-bold">
                {formatFieldSequenceChain(activeEntries)}
              </p>
            </div>

            {/* Daftar Lengkap Kartu Tercatat */}
            {activeEntries.length === 0 ? (
              <div className="mt-4 rounded-[16px] border border-dashed p-8 text-center" style={{ borderColor: 'var(--vc-border)' }}>
                <p className="text-sm font-extrabold">
                  Mesin {activeMachine} masih kosong.
                </p>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--vc-text-muted)' }}>
                  Ketuk kartu pertama yang keluar dari mesin di panel sebelah kiri untuk memulai urutan #001.
                </p>
              </div>
            ) : (
              <ol className="mt-4 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
                {[...activeEntries].reverse().map((entry) => {
                  const rInfo = RARITY[entry.rarity]
                  const isHighRare = entry.rarity === 'ULTRA' || entry.rarity === 'GOLD'
                  const quickMatch = quickCards.find((q) => q.code === entry.code)
                  return (
                    <li
                      key={entry.id}
                      className="vc-dock-surface flex items-center gap-3 rounded-[14px] p-2.5"
                      style={
                        isHighRare
                          ? {
                              borderColor: '#F59E0B',
                            }
                          : undefined
                      }
                    >
                      <span
                        className="flex h-9 min-w-12 shrink-0 items-center justify-center rounded-[9px] font-mono text-xs font-extrabold"
                        style={
                          isHighRare
                            ? { backgroundColor: '#F59E0B', color: '#230A0D' }
                            : { backgroundColor: 'var(--vc-surface-soft)', color: 'var(--vc-text)' }
                        }
                      >
                        #{pad3(entry.order)}
                      </span>

                      <CardVisual
                        code={entry.code}
                        name={entry.name}
                        category={entry.category}
                        rarity={entry.rarity}
                        version={quickMatch?.sourceVersion ?? activeVersion}
                        artVersion={quickMatch?.artVersion}
                        artCode={quickMatch?.artCode}
                        externalImageUrl={quickMatch?.externalImageUrl}
                        gtp={entry.gtp}
                        miracleType={entry.miracleType}
                        size="xs"
                        className="shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-extrabold">{entry.code}</span>
                          <span
                            className="rounded-[5px] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                            style={{ backgroundColor: rInfo.solid }}
                          >
                            {rInfo.short}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: 'var(--vc-text-muted)' }}>
                            {CATEGORY[entry.category].label}
                          </span>
                        </div>
                        <p className="truncate text-sm font-extrabold">{entry.name}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          {/* Ekspor Pemetaan Urutan Teks & JSON */}
          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--vc-border)' }}>
            {exportNotice && (
              <p role="status" className="mb-2.5 text-xs font-extrabold text-[#34D399]">
                {exportNotice}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleCopySequenceText}
                disabled={activeEntries.length === 0}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[11px] px-4 py-2.5 text-xs font-extrabold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vc-coral)',
                  color: 'var(--vc-coral-ink)',
                }}
              >
                <Copy aria-hidden="true" className="size-4" />
                <span>Salin Urutan Teks</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                disabled={totalAcrossMachines === 0}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[11px] border px-4 py-2.5 text-xs font-extrabold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vc-shell-deep)',
                  borderColor: 'var(--vc-border)',
                  color: 'var(--vc-text)',
                }}
              >
                <Download aria-hidden="true" className="size-4" />
                <span>Unduh JSON (4 Mesin)</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bilah Batalkan Hapus Sesi */}
      {undoSnapshot && (
        <div
          role="status"
          className="vc-stat-surface fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-[16px] p-3 shadow-xl sm:bottom-6"
        >
          <span className="text-xs font-bold text-white">
            {undoSnapshot.entries.length} kartu di Mesin {undoSnapshot.machine} sudah dikosongkan.
          </span>
          <button
            type="button"
            onClick={handleRestoreSession}
            className="min-h-11 shrink-0 rounded-[11px] bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-[#230A0D]"
          >
            Kembalikan
          </button>
        </div>
      )}
    </div>
  )
}
