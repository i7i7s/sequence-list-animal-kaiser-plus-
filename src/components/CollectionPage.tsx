import { useMemo, useState, type FormEvent } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import type { ArtVersionId, GtpType, MiracleType } from '@/data/recommendedDecks'
import {
  catalogFor,
  collectionStats,
  trackerCode,
  useCustomCards,
  useOwnedCards,
  type CatalogCard,
} from '@/lib/collection'
import { catalogCardToLabCard } from '@/lib/deckBuilder'
import { useEngine, useVersionId } from '@/lib/engine'
import { CATEGORY, RARITY } from '@/lib/look'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { hasSequenceData, versionById } from '@/lib/version'
import type { CardCategory, CardRarity } from '@/types/sequence'
import { RarityTag } from './CardButton'
import { CardVisual } from './CardVisual'
import { MultiPetalRing } from './MultiPetalRing'

const OFFICIAL_LIST = 'https://bandainamco-am.co.jp/am/vg/akplus/cardlist/'

type OwnFilter = 'all' | 'missing' | 'owned'
type CategoryFilter = 'ALL' | CardCategory

type ExtendedCatalogCard = CatalogCard & {
  rarity?: CardRarity
  gtp?: GtpType
  miracleType?: MiracleType
  artVersion?: ArtVersionId
  artCode?: string
  externalImageUrl?: string
}

interface Row {
  card: ExtendedCatalogCard
  rarity: CardRarity
  artVersion?: ArtVersionId
  artCode?: string
  externalImageUrl?: string
  gtp?: GtpType
  miracleType?: MiracleType
  isCustom: boolean
  spot?: { deck: string; position: number }
}

const RARITY_OPTIONS: readonly CardRarity[] = ['NORMAL', 'BRONZE', 'SILVER', 'ILLUSTRATION', 'GOLD', 'ULTRA']

/**
 * Binder Koleksi Kartu Bergambar untuk seluruh 21 versi (AK+ Ver. 1-6 termasuk V5 SG, Klasik V1-V6, Evo 1-8 DX).
 * Menampilkan gambar kartu penuh, cincin MultiPetalRing, saringan kepemilikan & kategori, serta panel Tambah Kartu Baru.
 */
export function CollectionPage({
  versionLabel,
  onPage,
}: {
  versionLabel: string
  onPage?: (p: Page) => void
}) {
  const version = useVersionId()
  const versionInfo = versionById(version)
  const hasSeq = hasSequenceData(version)
  const engine = useEngine()
  const { owned, toggle, clear } = useOwnedCards(version)
  const { customCards, addCustomCard, removeCustomCard } = useCustomCards(version)

  const [ownFilter, setOwnFilter] = useState<OwnFilter>('all')
  const [category, setCategory] = useState<CategoryFilter>('ALL')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)

  // Form Tambah Kartu Baru untuk versi dengan allowCustomCards (misalnya AK+ Ver. 5 SG, Klasik, Evo 8 DX)
  const [addOpen, setAddOpen] = useState(false)
  const [newCode, setNewCode] = useState('')
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<CardCategory>('ANIMAL')
  const [newRarity, setNewRarity] = useState<CardRarity>('NORMAL')
  const [newGtp, setNewGtp] = useState<'' | GtpType>('')
  const [newMiracle, setNewMiracle] = useState<'' | MiracleType>('')
  const [markNewOwned, setMarkNewOwned] = useState(true)
  const [formNotice, setFormNotice] = useState<string | null>(null)

  const rows = useMemo<Row[]>(() => {
    const seen = new Set<string>()
    const list: Row[] = []

    const pushCard = (raw: ExtendedCatalogCard, isCustom: boolean) => {
      const upper = raw.code.trim().toUpperCase()
      if (!upper || seen.has(upper)) return
      seen.add(upper)

      const enriched = catalogCardToLabCard(raw, version)
      const seqCode = hasSeq ? trackerCode(raw, engine) : undefined
      const rarity: CardRarity = raw.rarity ?? (seqCode ? engine.CARDS[seqCode].rarity : enriched.rarity)
      const spot = hasSeq && seqCode ? engine.locate(seqCode)[0] : undefined

      list.push({
        card: { ...raw, code: upper },
        rarity,
        artVersion: raw.artVersion ?? enriched.artVersion,
        artCode: raw.artCode ?? enriched.artCode,
        externalImageUrl: raw.externalImageUrl ?? enriched.externalImageUrl,
        gtp: raw.gtp ?? enriched.gtp,
        miracleType: raw.miracleType ?? enriched.miracleType,
        isCustom,
        spot,
      })
    }

    for (const custom of customCards) {
      pushCard(custom as ExtendedCatalogCard, true)
    }
    for (const official of catalogFor(version)) {
      pushCard(official as ExtendedCatalogCard, false)
    }

    return list
  }, [version, customCards, hasSeq, engine])

  const stats = useMemo(
    () =>
      collectionStats(
        rows.map((r) => r.card),
        owned,
      ),
    [rows, owned],
  )

  const q = query.trim().toLowerCase()
  const shown = useMemo(
    () =>
      rows.filter(({ card }) => {
        if (ownFilter === 'owned' && !owned.has(card.code)) return false
        if (ownFilter === 'missing' && owned.has(card.code)) return false
        if (category !== 'ALL' && card.category !== category) return false
        if (q && !card.name.toLowerCase().includes(q) && !card.code.toLowerCase().includes(q)) return false
        return true
      }),
    [rows, ownFilter, owned, category, q],
  )

  const rarityStats = useMemo(() => {
    const order: CardRarity[] = ['ULTRA', 'GOLD', 'ILLUSTRATION', 'SILVER', 'BRONZE']
    return order
      .map((rarity) => {
        const list = rows.filter((r) => r.rarity === rarity)
        return { rarity, total: list.length, owned: list.filter((r) => owned.has(r.card.code)).length }
      })
      .filter((s) => s.total > 0)
  }, [rows, owned])

  const onToggle = (row: Row) => {
    const adding = !owned.has(row.card.code)
    toggle(row.card.code)
    if (adding) {
      playSfx('coin-plus')
      emitFx({ type: 'pick', color: RARITY[row.rarity].solid })
    }
  }

  const handleAddCard = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cleanCode = newCode.trim().toUpperCase()
    const cleanName = newName.trim()
    if (!cleanCode || !cleanName) {
      setFormNotice('Mohon isi kode kartu dan nama kartu terlebih dulu.')
      return
    }

    const payload: ExtendedCatalogCard = {
      code: cleanCode,
      name: cleanName,
      category: newCategory,
      rarity: newRarity,
      ...(newGtp ? { gtp: newGtp } : {}),
      ...(newCategory === 'MIRACLE' && newMiracle ? { miracleType: newMiracle } : {}),
    }

    addCustomCard(payload)
    if (markNewOwned && !owned.has(cleanCode)) {
      toggle(cleanCode)
    }
    playSfx('coin-plus')
    emitFx({ type: 'coin', color: RARITY[newRarity].solid })

    setNewCode('')
    setNewName('')
    setFormNotice(`Kartu ${cleanCode} ${cleanName} berhasil ditambahkan ke binder ${versionLabel}.`)
  }

  const copyMissing = async () => {
    const missing = rows.filter((r) => !owned.has(r.card.code)).map((r) => `${r.card.code} ${r.card.name}`)
    const text = `Kartu ${versionLabel} yang belum saya punya (${missing.length}):\n${missing.join('\n')}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Salin daftar ini:', text)
    }
  }

  const clearAll = () => {
    if (window.confirm(`Hapus semua tanda koleksi ${versionLabel}? Tanda ${stats.owned} kartu yang sudah kamu punya akan direset.`)) {
      clear()
    }
  }

  const filterButton = (id: OwnFilter, label: string, count: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={ownFilter === id}
      onClick={() => setOwnFilter(id)}
      className={`min-h-11 rounded-[10px] px-2 text-xs font-extrabold transition-colors sm:text-sm ${
        ownFilter === id
          ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-xs'
          : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
      }`}
    >
      {label} <span className="font-mono">({count})</span>
    </button>
  )

  return (
    <main className="vc-card-surface flex flex-1 flex-col rounded-[24px] p-4 sm:p-6">
      {/* Kepala Binder & Cincin MultiPetalRing */}
      <div className="border-b border-[var(--vc-border)]/60 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-[var(--vc-gold)]">
              Binder Koleksi Lokal • {versionInfo.badge}
            </span>
            <h1 className="vc-font-display mt-0.5 text-2xl font-extrabold leading-tight text-[var(--vc-text)] sm:text-3xl">
              Koleksi Kartu {versionLabel}
            </h1>
            <p className="mt-1 max-w-2xl text-sm font-medium text-[var(--vc-text-muted)]">
              Ketuk kartu untuk menandai kepemilikan di bindermu. Seluruh data tersimpan aman per versi langsung di browser perangkat ini.
            </p>
          </div>

          {versionInfo.allowCustomCards && (
            <button
              type="button"
              aria-expanded={addOpen}
              onClick={() => {
                setAddOpen((v) => !v)
                setFormNotice(null)
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-4 text-xs font-extrabold text-[var(--vc-cream-ink)] shadow-xs transition-transform active:scale-95 sm:text-sm"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>{addOpen ? 'Tutup Form Kartu' : 'Tambah Kartu Baru'}</span>
            </button>
          )}
        </div>

        {/* Cincin Statistik MultiPetalRing */}
        <div className="mt-4">
          <MultiPetalRing
            owned={stats.owned}
            total={stats.total}
            byCategory={stats.byCategory}
            versionLabel={versionLabel}
            compact
            subtitle={
              stats.total === 0
                ? 'Binder ini belum memiliki daftar kartu awal. Gunakan tombol Tambah Kartu Baru untuk mendaftarkan kartu temuanmu.'
                : stats.missing === 0
                  ? `Lengkap! Semua ${stats.total} kartu ${versionLabel} sudah tercatat di bindermu.`
                  : `Kurang ${stats.missing} kartu lagi untuk melengkapi seluruh set ${versionLabel}.`
            }
          />
        </div>

        {rarityStats.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Progres kartu langka">
            {rarityStats.map((s) => (
              <li
                key={s.rarity}
                className="vc-dock-surface flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-xs font-extrabold text-[var(--vc-text)]"
              >
                <RarityTag rarity={s.rarity} />
                <span className="font-mono">
                  {s.owned}/{s.total}
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Panel Inline Tambah Kartu Baru (aktif pada V5 SG, V1, V2, V6, Klasik, dan Evolution) */}
        {versionInfo.allowCustomCards && addOpen && (
          <form
            onSubmit={handleAddCard}
            aria-label={`Tambah kartu baru ke binder ${versionLabel}`}
            className="vc-dock-surface mt-4 rounded-[18px] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="vc-font-display text-base font-bold text-[var(--vc-text)] sm:text-lg">
                  Tambah Kartu Baru ({versionInfo.shortLabel})
                </h2>
                <p className="text-xs font-medium text-[var(--vc-text-muted)]">
                  Cocok untuk kartu rilis baru seperti AK+ Ver. 5 Singapura atau kartu koleksi era Klasik dan Evolution.
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="vc-col-code" className="block text-xs font-extrabold text-[var(--vc-text)]">
                  Kode Kartu
                </label>
                <input
                  id="vc-col-code"
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Contoh: A075, S058"
                  autoComplete="off"
                  className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 font-mono text-sm font-bold text-[var(--vc-text)] placeholder:font-sans placeholder:text-[var(--vc-text-muted)]/65"
                />
              </div>

              <div>
                <label htmlFor="vc-col-name" className="block text-xs font-extrabold text-[var(--vc-text)]">
                  Nama Kartu
                </label>
                <input
                  id="vc-col-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Siegfried, Master Leo"
                  autoComplete="off"
                  className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-sm font-bold text-[var(--vc-text)] placeholder:text-[var(--vc-text-muted)]/65"
                />
              </div>

              <div>
                <label htmlFor="vc-col-category" className="block text-xs font-extrabold text-[var(--vc-text)]">
                  Kategori
                </label>
                <select
                  id="vc-col-category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CardCategory)}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-sm font-bold text-[var(--vc-text)]"
                >
                  <option value="ANIMAL">Animal</option>
                  <option value="STRONG">Strong</option>
                  <option value="MIRACLE">Miracle</option>
                </select>
              </div>

              <div>
                <label htmlFor="vc-col-rarity" className="block text-xs font-extrabold text-[var(--vc-text)]">
                  Kelangkaan
                </label>
                <select
                  id="vc-col-rarity"
                  value={newRarity}
                  onChange={(e) => setNewRarity(e.target.value as CardRarity)}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-sm font-bold text-[var(--vc-text)]"
                >
                  {RARITY_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {RARITY[r].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
              <div>
                <label htmlFor="vc-col-gtp" className="block text-xs font-extrabold text-[var(--vc-text)]">
                  Fokus G-T-P (Opsional)
                </label>
                <select
                  id="vc-col-gtp"
                  value={newGtp}
                  onChange={(e) => setNewGtp(e.target.value as '' | GtpType)}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-sm font-bold text-[var(--vc-text)]"
                >
                  <option value="">Deteksi Otomatis</option>
                  <option value="G">G (Guts, ikon oranye)</option>
                  <option value="T">T (Tech, ikon hijau)</option>
                  <option value="P">P (Power, ikon kuning)</option>
                </select>
              </div>

              {newCategory === 'MIRACLE' && (
                <div>
                  <label htmlFor="vc-col-miracle" className="block text-xs font-extrabold text-[var(--vc-text)]">
                    Tipe Miracle (Opsional)
                  </label>
                  <select
                    id="vc-col-miracle"
                    value={newMiracle}
                    onChange={(e) => setNewMiracle(e.target.value as '' | MiracleType)}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-sm font-bold text-[var(--vc-text)]"
                  >
                    <option value="">Deteksi Otomatis</option>
                    <option value="Multi">Multi</option>
                    <option value="Heavy">Heavy</option>
                    <option value="Speed">Speed</option>
                  </select>
                </div>
              )}

              <label className="flex min-h-11 items-center gap-2.5 rounded-[10px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-bold text-[var(--vc-text)]">
                <input
                  type="checkbox"
                  checked={markNewOwned}
                  onChange={(e) => setMarkNewOwned(e.target.checked)}
                  className="size-4 accent-[#dc4c4c]"
                />
                <span>Langsung tandai Sudah Punya</span>
              </label>
            </div>

            {formNotice && (
              <p className="mt-2.5 text-xs font-extrabold text-[var(--vc-gold)]" role="status">
                {formNotice}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="flex min-h-11 items-center gap-1.5 rounded-[11px] bg-[var(--vc-coral)] px-4 text-xs font-extrabold text-[var(--vc-coral-ink)] transition-transform active:scale-95 sm:text-sm"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Simpan ke Binder {versionInfo.shortLabel}</span>
              </button>
              {onPage && (
                <a
                  href={PAGE_PATH.deck + (typeof window !== 'undefined' ? window.location.hash : '')}
                  onClick={linkClick(() => onPage('deck'))}
                  className="flex min-h-11 items-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 text-xs font-extrabold text-[var(--vc-text)] hover:border-[var(--vc-gold)]"
                >
                  Buka Log Lapangan
                </a>
              )}
            </div>
          </form>
        )}

        {/* Saringan Kepemilikan & Kategori */}
        <div className="vc-dock-surface mt-4 grid grid-cols-3 gap-1.5 rounded-[14px] p-1" role="group" aria-label="Saring kepemilikan">
          {filterButton('all', 'Semua', stats.total)}
          {filterButton('missing', 'Belum Punya', stats.missing)}
          {filterButton('owned', 'Sudah Punya', stats.owned)}
        </div>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Saring jenis kartu">
            {(['ALL', 'ANIMAL', 'STRONG', 'MIRACLE'] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`min-h-11 rounded-[10px] border px-3 text-xs font-extrabold transition-colors ${
                  category === c
                    ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                    : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
                }`}
              >
                {c === 'ALL' ? 'Semua' : CATEGORY[c].label}
              </button>
            ))}
          </div>

          <div className="flex-1">
            <label htmlFor="vc-collection-search" className="sr-only">
              Cari kartu di koleksi
            </label>
            <input
              id="vc-collection-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau kode, misalnya siegfried atau cobra"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-11 w-full rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-3.5 text-sm font-bold text-[var(--vc-text)] placeholder:font-medium placeholder:text-[var(--vc-text-muted)]/70"
            />
          </div>
        </div>
      </div>

      {/* Grid Kartu Bergambar */}
      <div className="py-5">
        {shown.length === 0 ? (
          <div className="vc-dock-surface rounded-[18px] border-dashed p-8 text-center">
            <p className="text-sm font-bold text-[var(--vc-text)]">
              {ownFilter === 'missing' && stats.missing === 0 && stats.total > 0
                ? 'Tidak ada kartu yang kurang. Koleksimu untuk versi ini sudah lengkap!'
                : ownFilter === 'owned' && stats.owned === 0
                  ? 'Belum ada kartu yang ditandai. Ketuk kartu di tab Semua untuk mulai mengisi binder.'
                  : 'Tidak ada kartu yang cocok dengan saringanmu.'}
            </p>
            {versionInfo.allowCustomCards && !addOpen && (
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-[11px] bg-[var(--vc-coral)] px-4 text-xs font-extrabold text-[var(--vc-coral-ink)]"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Tambah Kartu Baru ke {versionInfo.shortLabel}</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {shown.map((row) => (
              <li key={row.card.code}>
                <CollectionTile
                  row={row}
                  owned={owned.has(row.card.code)}
                  onToggle={() => onToggle(row)}
                  onRemoveCustom={row.isCustom ? () => removeCustomCard(row.card.code) : undefined}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Tindakan Bawah Binder */}
      <div className="mt-auto flex flex-col gap-2.5 border-t border-[var(--vc-border)]/60 pt-5 sm:flex-row sm:flex-wrap">
        {versionInfo.era === 'plus' && (
          <a
            href={OFFICIAL_LIST}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-4 text-sm font-extrabold text-[var(--vc-cream-ink)] transition-transform hover:brightness-105 active:scale-[0.98]"
          >
            Buka daftar kartu resmi Bandai Namco
          </a>
        )}
        <button
          type="button"
          onClick={copyMissing}
          disabled={stats.missing === 0}
          className="min-h-12 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-4 text-sm font-extrabold text-[var(--vc-text)] transition-colors hover:border-[var(--vc-gold)] disabled:opacity-40"
        >
          {copied ? 'Daftar sudah disalin' : `Salin ${stats.missing} kartu yang belum punya`}
        </button>
        {stats.owned > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="min-h-12 rounded-[12px] border border-[#FCA5A5] bg-[#991B1B] px-4 text-sm font-extrabold text-[#FEF2F2] transition-transform active:scale-95 sm:ml-auto"
          >
            Hapus semua tanda
          </button>
        )}
      </div>
    </main>
  )
}

function CollectionTile({
  row,
  owned,
  onToggle,
  onRemoveCustom,
}: {
  row: Row
  owned: boolean
  onToggle: () => void
  onRemoveCustom?: () => void
}) {
  const version = useVersionId()
  const { card, rarity, spot, artVersion, artCode, externalImageUrl, gtp, miracleType, isCustom } = row

  return (
    <div
      className={`vc-dock-surface group relative flex h-full flex-col overflow-hidden rounded-[16px] transition-all duration-150 ${
        owned ? 'ring-2 ring-[var(--vc-gold)] shadow-md' : 'hover:border-[var(--vc-gold)]'
      }`}
    >
      <button
        type="button"
        aria-pressed={owned}
        aria-label={`${card.name} (${card.code})${owned ? ', sudah punya' : ', belum punya'}`}
        onClick={onToggle}
        className="flex flex-1 flex-col text-left active:scale-[0.98]"
      >
        <div className="relative w-full overflow-hidden bg-[#1D070A] p-2">
          <div className={`transition-all duration-200 ${owned ? 'opacity-100' : 'opacity-60 saturate-50 group-hover:opacity-95 group-hover:saturate-100'}`}>
            <CardVisual
              code={card.code}
              name={card.name}
              category={card.category}
              rarity={rarity}
              version={version}
              artVersion={artVersion}
              artCode={artCode}
              externalImageUrl={externalImageUrl}
              gtp={gtp}
              miracleType={miracleType}
              size="md"
              className="mx-auto w-full"
            />
          </div>

          <span
            className={`absolute right-3 top-3 flex size-7 items-center justify-center rounded-full border text-xs font-black shadow-md ${
              owned
                ? 'border-[#34D399] bg-[#065F46] text-[#ECFDF5]'
                : 'border-white/30 bg-[#230A0D]/75 text-white/60'
            }`}
            aria-hidden="true"
          >
            <Check className="size-4" strokeWidth={3} />
          </span>

          {rarity !== 'NORMAL' && (
            <span className="absolute bottom-3 left-3">
              <RarityTag rarity={rarity} />
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between px-3 py-2.5">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[11px] font-black text-[var(--vc-gold)]">{card.code}</span>
              <span className="text-[10px] font-bold text-[var(--vc-text-muted)]">{CATEGORY[card.category].label}</span>
            </div>
            <span className={`mt-0.5 line-clamp-2 block text-xs leading-snug text-[var(--vc-text)] sm:text-sm ${owned ? 'font-extrabold' : 'font-bold'}`}>
              {card.name}
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-1 pt-1 text-[10px] font-bold">
            <span className={owned ? 'text-[#34D399]' : 'text-[var(--vc-text-muted)]'}>
              {owned ? 'Sudah punya' : spot ? `Deck ${spot.deck} • #${String(spot.position).padStart(3, '0')}` : 'Belum punya'}
            </span>
            {isCustom && (
              <span className="rounded bg-[var(--vc-coral)] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[var(--vc-coral-ink)]">
                BARU
              </span>
            )}
          </div>
        </div>
      </button>

      {onRemoveCustom && (
        <div className="border-t border-[var(--vc-border)]/50 px-2 py-1">
          <button
            type="button"
            onClick={onRemoveCustom}
            aria-label={`Hapus kartu tambahan ${card.name}`}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] text-[11px] font-extrabold text-[var(--vc-text-muted)] hover:bg-[#991B1B] hover:text-white"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span>Hapus kartu tambahan</span>
          </button>
        </div>
      )}
    </div>
  )
}
