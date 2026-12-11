import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react'
import { RADAR_RARITIES, deckChances, percent, rareRadar, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import { MAIN_VERSION, VERSIONS, type VersionId } from '@/lib/version'
import type { CardRarity } from '@/types/sequence'
import { Logo } from './Logo'

interface Props {
  version: VersionId
  state: TrackerState
  history: string[]
  target: CardRarity
  onTarget: (r: CardRarity) => void
  onReset: () => void
  onVersion: (v: VersionId) => void
}

const STATUS_TEXT = { live: 'Bisa dilacak', building: 'Data belum ada', upcoming: 'Belum rilis' } as const
const STATUS_STRIP = { live: 'bg-go', building: 'caution-tape', upcoming: 'bg-stone-300' } as const

/** Baris atas header: logo, tombol versi, dan tombol tambahan. Kartu versi tersembunyi sampai tombol versi diketuk. */
export function TopBar({ version, onVersion, children }: { version: VersionId; onVersion: (v: VersionId) => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const current = VERSIONS.find((v) => v.id === version)!

  return (
    <div onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div className="flex items-center gap-2 md:gap-4">
        <Logo className="size-8 shrink-0 md:size-10" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="version-cards"
          onClick={() => setOpen((o) => !o)}
          className="flex h-11 min-w-0 items-center gap-2 rounded-xl border-2 border-ink bg-white pl-3 pr-2 text-left"
        >
          <span className="min-w-0 leading-none">
            <span className="block truncate text-sm font-black md:text-base">AK+ {current.label}</span>
            <span className="mt-0.5 block truncate text-[10px] font-bold text-stone-600">{open ? 'Pilih versi di bawah' : 'Ganti versi'}</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-lg font-black leading-none" aria-hidden>
            ▾
          </motion.span>
        </button>
        <span className="hidden text-sm font-bold leading-tight lg:block">Pelacak urutan kartu Animal Kaiser Plus+</span>
        {children && <div className="ml-auto shrink-0">{children}</div>}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="version-cards"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            className="overflow-hidden"
          >
            <VersionCards
              version={version}
              onPick={(id) => {
                setOpen(false)
                onVersion(id)
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Deretan kartu versi yang bisa digeser ke samping. Kartu terakhir menandai seri berikutnya yang belum ada kabarnya. */
function VersionCards({ version, onPick }: { version: VersionId; onPick: (id: VersionId) => void }) {
  const currentRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    currentRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])

  return (
    <div className="pt-3">
      <p className="text-xs font-bold md:hidden">Geser untuk melihat versi lain, lalu ketuk kartunya.</p>
      <ul className="mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 pt-1 pr-1 [scrollbar-color:#161412_transparent] [scrollbar-width:thin]">
        {VERSIONS.map((v, i) => {
          const on = v.id === version
          return (
            <motion.li
              key={v.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04, type: 'spring', bounce: 0.3, duration: 0.35 }}
              className="shrink-0 snap-start"
            >
              <motion.button
                ref={on ? currentRef : undefined}
                type="button"
                whileTap={{ scale: 0.96 }}
                aria-current={on ? 'page' : undefined}
                onClick={() => onPick(v.id)}
                className={`flex h-44 w-32 flex-col overflow-hidden rounded-xl border-2 border-ink text-left shadow-[3px_3px_0_#161412] md:w-40 ${on ? 'bg-ink text-white' : 'bg-white'}`}
              >
                <span className={`h-3 w-full shrink-0 border-b-2 border-ink ${STATUS_STRIP[v.status]}`} />
                <span className="flex flex-1 flex-col p-3">
                  <span className={`font-mono text-4xl font-black leading-none ${on ? 'text-arena' : ''}`}>{v.badge}</span>
                  <span className="mt-2 text-sm font-black">AK+ {v.label}</span>
                  <span className={`text-xs font-bold ${on ? 'text-stone-300' : 'text-stone-600'}`}>{v.since ? `Sejak ${v.since}` : 'Belum diumumkan'}</span>
                  <span
                    className={`mt-auto self-start whitespace-nowrap rounded-md border-2 border-ink px-1.5 py-0.5 text-[10px] font-black ${v.status === 'live' ? 'bg-go text-white' : 'bg-arena text-ink'}`}
                  >
                    {STATUS_TEXT[v.status]}
                  </span>
                </span>
              </motion.button>
            </motion.li>
          )
        })}
        <motion.li
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: VERSIONS.length * 0.04, type: 'spring', bounce: 0.3, duration: 0.35 }}
          className="shrink-0 snap-start"
        >
          <div className="flex h-44 w-32 flex-col rounded-xl border-2 border-dashed border-ink/50 p-3 md:w-40">
            <span className="font-mono text-4xl font-black leading-none text-ink/40">EVO?</span>
            <span className="mt-2 text-sm font-black">Nanti</span>
            <span className="text-xs font-bold leading-snug text-stone-700">Seri lama lanjut ke Evolution setelah Ver. 6. Belum ada kabar untuk AK+.</span>
          </div>
        </motion.li>
      </ul>
    </div>
  )
}

/** Header kuning. Carousel versi selalu ada; papan pelacak hanya muncul di versi yang bisa dilacak. */
export function Scoreboard({ version, state, history, target, onTarget, onReset, onVersion }: Props) {
  const tracking = version === MAIN_VERSION
  return (
    <header className="arena-stripes border-b-2 border-ink px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pb-5">
      <div className="mx-auto max-w-6xl">
        <TopBar version={version} onVersion={onVersion}>
          {tracking && history.length > 0 && (
            <button type="button" onClick={onReset} className="h-11 rounded-xl border-2 border-ink bg-ink px-4 text-sm font-black text-arena">
              Ulang
            </button>
          )}
        </TopBar>

        {!tracking ? null : state.kind === 'locked' ? (
          <LockedBoard state={state} target={target} onTarget={onTarget} />
        ) : (
          <div className="mt-3 space-y-3">
            <div className="space-y-2 md:flex md:items-center md:justify-between md:gap-6 md:space-y-0">
              <p className="text-sm font-bold md:text-base" aria-live="polite">
                {state.kind === 'empty' && 'Catat kartu yang keluar dari mesin. Biasanya 2 kartu sudah cukup, paling banyak 4.'}
                {state.kind === 'narrowing' && `Masih ${state.matches.length} posisi cocok. Catat kartu berikutnya supaya pasti.`}
                {state.kind === 'mismatch' && 'Urutan ini tidak ada di Deck A sampai D.'}
              </p>
              {history.length > 0 && <HistoryStrip history={history} />}
            </div>
            {state.kind === 'narrowing' && <DeckOdds matches={state.matches} />}
          </div>
        )}
      </div>
    </header>
  )
}

/** Peluang mesin ada di tiap deck, dari posisi yang masih cocok. */
function DeckOdds({ matches }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches'] }) {
  return (
    <ul className="grid grid-cols-4 gap-1.5 md:gap-3" aria-label="Peluang tiap deck">
      {deckChances(matches).map(({ deck, count, chance }) => (
        <li
          key={deck}
          className={`rounded-lg border-2 px-2 py-1.5 transition-opacity ${count ? 'border-ink bg-white' : 'border-ink/30 bg-white/50 opacity-60'}`}
          aria-label={`Deck ${deck}: peluang ${percent(chance)}, ${count} posisi`}
        >
          <div className="flex items-baseline justify-between gap-1 leading-none">
            <span className="text-[11px] font-black md:text-xs">Deck {deck}</span>
            <span className="font-mono text-base font-black md:text-lg">{percent(chance)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200">
            <motion.div className="h-full rounded-full bg-ink" initial={{ width: 0 }} animate={{ width: `${chance * 100}%` }} transition={{ type: 'spring', bounce: 0, duration: 0.5 }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function HistoryStrip({ history }: { history: string[] }) {
  const shown = history.slice(-5)
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Kartu yang sudah dicatat">
      {history.length > shown.length && <li className="text-xs font-black">+{history.length - shown.length}</li>}
      <AnimatePresence initial={false}>
        {shown.map((code, i) => (
          <motion.li
            key={history.length - shown.length + i}
            initial={{ opacity: 0, scale: 0.5, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', bounce: 0.45, duration: 0.35 }}
            className="rounded-md border-2 border-ink bg-white px-2 py-0.5 font-mono text-sm font-black"
          >
            {code}
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  )
}

function LockedBoard({ state, target, onTarget }: { state: Extract<TrackerState, { kind: 'locked' }>; target: CardRarity; onTarget: (r: CardRarity) => void }) {
  const { deck, currentPosition } = state.match
  const radar = rareRadar(deck, currentPosition)
  const hit = radar.find((r) => r.slot.rarity === target)

  return (
    <div className="mt-3 space-y-3 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-6 md:gap-y-3 md:space-y-0">
      <div className="flex items-center justify-between gap-2 md:col-start-1 md:row-start-1">
        <motion.span
          initial={{ scale: 1.6, rotate: -8, opacity: 0 }}
          animate={{ scale: 1, rotate: -3, opacity: 1 }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.5 }}
          className="rounded-md border-2 border-ink bg-ink px-2 py-1 text-xs font-black tracking-wide text-arena"
        >
          TERKUNCI
        </motion.span>
        <span className="font-mono text-sm font-black">
          DECK {deck} · NOMOR {currentPosition}/150
        </span>
      </div>

      <div className="rounded-xl border-2 border-ink bg-white p-3 md:col-start-2 md:row-span-3 md:row-start-1 md:flex md:flex-col md:justify-center">
        {hit ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-black" style={{ color: RARITY[target].ink }}>
                Incaran {RARITY[target].label} · nomor {hit.slot.position}
              </div>
              <div className="truncate text-lg font-black leading-tight">{hit.slot.name}</div>
              {hit.wrappedAround && <div className="text-xs font-bold text-stone-700">Lewat nomor 150, lalu mulai lagi dari nomor 1</div>}
            </div>
            <div className="shrink-0 border-l-2 border-ink pl-3 text-right">
              <CoinCount value={hit.distance} color={RARITY[target].solid} />
              <div className="text-[11px] font-black">{hit.distance === 1 ? 'KOIN LAGI!' : 'KOIN LAGI'}</div>
            </div>
          </div>
        ) : (
          <p className="text-sm font-bold">
            Deck {deck} tidak punya kartu {RARITY[target].label}. Pilih incaran lain di bawah.
          </p>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5 md:col-start-1 md:row-start-3" role="group" aria-label="Pilih kartu langka incaran">
        {RADAR_RARITIES.map((r) => {
          const d = radar.find((x) => x.slot.rarity === r)?.distance
          const on = r === target
          return (
            <button
              key={r}
              type="button"
              aria-pressed={on}
              onClick={() => onTarget(r)}
              className="relative flex h-12 flex-col items-center justify-center rounded-lg border-2 border-ink bg-white leading-none"
            >
              {on && <motion.span layoutId="radar-pick" className="absolute inset-0 rounded-md bg-ink" transition={{ type: 'spring', bounce: 0.25, duration: 0.35 }} />}
              <span className={`relative text-[10px] font-black ${on ? 'text-arena' : ''}`}>{RARITY[r].short}</span>
              <span className={`relative mt-0.5 font-mono text-sm font-black ${on ? 'text-white' : ''}`}>{d ?? '–'}</span>
            </button>
          )
        })}
      </div>

      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white md:col-start-1 md:row-start-2 md:self-center" role="progressbar" aria-label={`Posisi di Deck ${deck}`} aria-valuemin={1} aria-valuemax={150} aria-valuenow={currentPosition}>
        <motion.div className="h-full bg-ink" initial={false} animate={{ width: `${(currentPosition / 150) * 100}%` }} transition={{ type: 'spring', bounce: 0, duration: 0.5 }} />
      </div>
    </div>
  )
}

/** Angka koin yang bergulir ke nilai baru. Pembaca layar langsung mendapat angka aslinya. */
function CoinCount({ value, color }: { value: number; color: string }) {
  const spring = useSpring(value, { bounce: 0, duration: 450 })
  const shown = useTransform(spring, (v) => Math.round(v))
  useEffect(() => spring.set(value), [spring, value])
  return (
    <motion.div className="text-4xl font-black leading-none md:text-6xl" style={{ color }} aria-live="polite" aria-label={`${value} koin lagi`}>
      {shown}
    </motion.div>
  )
}
