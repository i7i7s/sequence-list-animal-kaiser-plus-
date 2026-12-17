import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { useEngine, useVersionId } from '@/lib/engine'
import { catalogArt, catalogFor, collectionStats, trackerCode, useOwnedCards, type CatalogCard } from '@/lib/collection'
import { CATEGORY, RARITY } from '@/lib/look'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import type { CardCategory, CardRarity } from '@/types/sequence'
import { RarityTag } from './CardButton'

const OFFICIAL_LIST = 'https://bandainamco-am.co.jp/am/vg/akplus/cardlist/'

type OwnFilter = 'all' | 'missing' | 'owned'
type CategoryFilter = 'ALL' | CardCategory

interface Row {
  card: CatalogCard
  rarity: CardRarity
  spot?: { deck: string; position: number }
}

/** Halaman koleksi: tandai kartu yang sudah dimiliki dan lihat berapa kartu lagi untuk melengkapi satu versi. */
export function CollectionPage({ versionLabel }: { versionLabel: string }) {
  const version = useVersionId()
  const engine = useEngine()
  const { owned, toggle, clear } = useOwnedCards(version)
  const [ownFilter, setOwnFilter] = useState<OwnFilter>('all')
  const [category, setCategory] = useState<CategoryFilter>('ALL')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)

  const rows = useMemo<Row[]>(
    () =>
      catalogFor(version).map((card) => {
        const code = trackerCode(card, engine)
        return { card, rarity: code ? engine.CARDS[code].rarity : 'NORMAL', spot: code ? engine.locate(code)[0] : undefined }
      }),
    [version, engine],
  )
  const stats = collectionStats(
    rows.map((r) => r.card),
    owned,
  )
  const percentDone = stats.total ? Math.round((stats.owned / stats.total) * 100) : 0

  const q = query.trim().toLowerCase()
  const shown = rows.filter(({ card }) => {
    if (ownFilter === 'owned' && !owned.has(card.code)) return false
    if (ownFilter === 'missing' && owned.has(card.code)) return false
    if (category !== 'ALL' && card.category !== category) return false
    if (q && !card.name.toLowerCase().includes(q) && !card.code.toLowerCase().includes(q)) return false
    return true
  })

  const rareRows = rows.filter((r) => r.rarity !== 'NORMAL')
  const rarityOrder: CardRarity[] = ['ULTRA', 'GOLD', 'ILLUSTRATION', 'SILVER', 'BRONZE']
  const rarityStats = rarityOrder
    .map((rarity) => {
      const list = rareRows.filter((r) => r.rarity === rarity)
      return { rarity, total: list.length, owned: list.filter((r) => owned.has(r.card.code)).length }
    })
    .filter((s) => s.total > 0)

  const onToggle = (row: Row) => {
    const adding = !owned.has(row.card.code)
    toggle(row.card.code)
    if (adding) {
      playSfx('coin-plus')
      emitFx({ type: 'pick', color: RARITY[row.rarity].solid })
    }
  }

  const copyMissing = async () => {
    const missing = rows.filter((r) => !owned.has(r.card.code)).map((r) => `${r.card.code} ${r.card.name}`)
    const text = `Kartu Animal Kaiser+ ${versionLabel} yang belum saya punya (${missing.length}):\n${missing.join('\n')}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Salin daftar ini:', text)
    }
  }

  const clearAll = () => {
    if (window.confirm(`Hapus semua tanda koleksi ${versionLabel}? Tanda ${stats.owned} kartu yang sudah kamu punya akan hilang.`)) clear()
  }

  const filterButton = (id: OwnFilter, label: string, count: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={ownFilter === id}
      onClick={() => setOwnFilter(id)}
      className={`h-11 rounded-lg text-sm font-black transition-colors ${ownFilter === id ? 'bg-ink text-arena' : 'text-ink hover:bg-stone-100'}`}
    >
      {label} <span className="font-mono">{count}</span>
    </button>
  )

  return (
    <div className="flex flex-1 flex-col md:px-6 md:py-6">
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col bg-white md:flex-none md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]">
        <div className="border-b-2 border-ink p-4 md:p-6">
          <h1 className="text-2xl font-black leading-tight md:text-3xl">Koleksi kartu {versionLabel}</h1>
          <p className="mt-1 text-sm font-medium text-stone-700">
            Ketuk kartu yang sudah kamu punya. Daftarnya mengikuti daftar kartu resmi Bandai Namco, dan tandamu hanya tersimpan di browser ini.
          </p>

          {/* Progres koleksi */}
          <section aria-label="Progres koleksi" className="mt-4 rounded-xl border-2 border-ink bg-arena p-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="font-mono text-4xl font-black leading-none">
                  {stats.owned}
                  <span className="text-2xl text-ink/60">/{stats.total}</span>
                </div>
                <p className="mt-1 text-sm font-black">
                  {stats.missing === 0 ? `Lengkap! Semua ${stats.total} kartu ${versionLabel} sudah kamu punya.` : `Kurang ${stats.missing} kartu lagi untuk melengkapi ${versionLabel}.`}
                </p>
              </div>
              <span className="font-mono text-2xl font-black">{percentDone}%</span>
            </div>
            <div
              className="mt-3 h-3 overflow-hidden rounded-full border-2 border-ink bg-white"
              role="progressbar"
              aria-label="Kartu yang sudah dimiliki"
              aria-valuemin={0}
              aria-valuemax={stats.total}
              aria-valuenow={stats.owned}
            >
              <div className="h-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${percentDone}%` }} />
            </div>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {(Object.keys(CATEGORY) as CardCategory[]).map((cat) => (
                <li key={cat} className="rounded-lg border-2 border-ink bg-white px-2 py-1.5">
                  <span className="block text-[11px] font-black" style={{ color: CATEGORY[cat].color }}>
                    {CATEGORY[cat].label.toUpperCase()}
                  </span>
                  <span className="font-mono text-sm font-black">
                    {stats.byCategory[cat].owned}/{stats.byCategory[cat].total}
                  </span>
                </li>
              ))}
            </ul>
            {rarityStats.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Kartu langka yang sudah dimiliki">
                {rarityStats.map((s) => (
                  <li key={s.rarity} className="flex items-center gap-1.5 rounded-lg border border-ink bg-white px-2 py-1 text-xs font-black">
                    <RarityTag rarity={s.rarity} />
                    <span className="font-mono">
                      {s.owned}/{s.total}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Saringan */}
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border-2 border-ink bg-white p-1" role="group" aria-label="Saring kepemilikan">
            {filterButton('all', 'Semua', stats.total)}
            {filterButton('missing', 'Belum', stats.missing)}
            {filterButton('owned', 'Punya', stats.owned)}
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Saring jenis kartu">
              {(['ALL', 'ANIMAL', 'STRONG', 'MIRACLE'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={`h-11 rounded-lg border-2 border-ink px-3 text-xs font-black ${category === c ? 'bg-ink text-arena' : 'bg-white'}`}
                >
                  {c === 'ALL' ? 'Semua' : CATEGORY[c].label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau kode, misalnya cobra"
              aria-label="Cari kartu di koleksi"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-11 flex-1 rounded-xl border-2 border-ink bg-white px-4 text-sm font-bold placeholder:font-medium placeholder:text-stone-500"
            />
          </div>
        </div>

        {/* Daftar kartu */}
        <div className="p-3 md:p-6">
          {shown.length === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-stone-300 p-8 text-center text-sm font-bold text-stone-600">
              {ownFilter === 'missing' && stats.missing === 0
                ? 'Tidak ada kartu yang kurang. Koleksimu sudah lengkap.'
                : ownFilter === 'owned' && stats.owned === 0
                  ? 'Belum ada kartu yang ditandai. Ketuk kartu di tab Semua untuk mulai.'
                  : 'Tidak ada kartu yang cocok dengan saringanmu.'}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:gap-3 lg:grid-cols-6">
              {shown.map((row) => (
                <li key={row.card.code}>
                  <CollectionTile row={row} owned={owned.has(row.card.code)} onToggle={() => onToggle(row)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Tindakan */}
        <div className="mt-auto flex flex-col gap-2 border-t-2 border-ink p-4 sm:flex-row sm:flex-wrap md:p-6">
          <a
            href={OFFICIAL_LIST}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center rounded-xl border-2 border-ink bg-ink px-4 text-sm font-black text-arena"
          >
            Buka daftar kartu resmi Bandai Namco
          </a>
          <button
            type="button"
            onClick={copyMissing}
            disabled={stats.missing === 0}
            className="h-12 rounded-xl border-2 border-ink bg-white px-4 text-sm font-black disabled:border-stone-300 disabled:text-stone-400"
          >
            {copied ? 'Daftar sudah disalin' : `Salin ${stats.missing} kartu yang belum punya`}
          </button>
          {stats.owned > 0 && (
            <button type="button" onClick={clearAll} className="h-12 rounded-xl border-2 border-red-800 bg-white px-4 text-sm font-black text-red-800 sm:ml-auto">
              Hapus semua tanda
            </button>
          )}
        </div>
      </main>
    </div>
  )
}

/** Satu kartu di koleksi. Kartu yang belum dimiliki tampil pudar, lengkap dengan letaknya di daftar urutan. */
function CollectionTile({ row, owned, onToggle }: { row: Row; owned: boolean; onToggle: () => void }) {
  const version = useVersionId()
  const { card, rarity, spot } = row
  const art = catalogArt(version, card.code)
  const [stage, setStage] = useState<'proxy' | 'direct' | 'none'>('proxy')
  const r = RARITY[rarity]

  return (
    <button
      type="button"
      aria-pressed={owned}
      aria-label={`${card.name} (${card.code})${owned ? ', sudah punya' : ', belum punya'}`}
      onClick={onToggle}
      className={`flex w-full flex-col overflow-hidden rounded-xl border-2 text-left transition-transform active:scale-[0.97] ${
        owned ? 'border-ink bg-white shadow-[3px_3px_0_#161412]' : 'border-stone-300 bg-stone-50'
      }`}
    >
      <span className="relative block aspect-[59/86] w-full bg-stone-200">
        {stage !== 'none' ? (
          <img
            key={stage}
            src={stage === 'proxy' ? art.proxy : art.direct}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setStage((s) => (s === 'proxy' ? 'direct' : 'none'))}
            className={`size-full object-cover transition-[filter,opacity] duration-200 ${owned ? '' : 'opacity-45 grayscale'}`}
          />
        ) : (
          <span className="flex size-full flex-col items-center justify-center p-1 text-center" style={{ background: r.soft, color: r.ink }}>
            <span className="font-mono text-sm font-black">{card.code}</span>
          </span>
        )}
        {owned && (
          <span className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full border-2 border-ink bg-arena" aria-hidden>
            <Check className="size-4" strokeWidth={3.5} />
          </span>
        )}
        {rarity !== 'NORMAL' && (
          <span className="absolute bottom-1 left-1">
            <RarityTag rarity={rarity} />
          </span>
        )}
      </span>
      <span className="block min-w-0 px-1.5 py-1">
        <span className="block font-mono text-[10px] font-black text-stone-600">{card.code}</span>
        <span className={`block truncate text-xs leading-tight ${owned ? 'font-black' : 'font-bold text-stone-700'}`}>{card.name}</span>
        {!owned && spot && <span className="block truncate font-mono text-[10px] font-bold text-stone-500">Deck {spot.deck} · #{spot.position}</span>}
      </span>
    </button>
  )
}
