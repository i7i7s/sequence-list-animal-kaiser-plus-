import { useEffect } from 'react'
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react'
import { RADAR_RARITIES, rareRadar, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import type { CardRarity } from '@/types/sequence'
import { Logo } from './Logo'

interface Props {
  state: TrackerState
  history: string[]
  target: CardRarity
  onTarget: (r: CardRarity) => void
  onReset: () => void
}

export function Scoreboard({ state, history, target, onTarget, onReset }: Props) {
  return (
    <header className="arena-stripes border-b-2 border-ink px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pb-5">
      <div className="mx-auto max-w-6xl">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Logo className="size-8 md:size-10" />
          <span className="text-sm font-black leading-tight md:text-lg">
            AK+ Ver. 4<span className="block text-[11px] font-bold md:text-xs">Pelacak urutan kartu Animal Kaiser Plus+</span>
          </span>
        </div>
        {history.length > 0 && (
          <button type="button" onClick={onReset} className="h-11 rounded-xl border-2 border-ink bg-ink px-4 text-sm font-black text-arena">
            Ulang
          </button>
        )}
      </div>

      {state.kind === 'locked' ? (
        <LockedBoard state={state} target={target} onTarget={onTarget} />
      ) : (
        <div className="mt-3 space-y-2 md:flex md:items-center md:justify-between md:gap-6 md:space-y-0">
          <p className="text-sm font-bold md:text-base" aria-live="polite">
            {state.kind === 'empty' && 'Catat kartu yang keluar dari mesin. Biasanya 2 kartu sudah cukup, paling banyak 4.'}
            {state.kind === 'narrowing' &&
              `Masih ${state.matches.length} posisi cocok di Deck ${[...new Set(state.matches.map((m) => m.deck))].join(', ')}. Catat kartu berikutnya.`}
            {state.kind === 'mismatch' && 'Urutan ini tidak ada di Deck A sampai D.'}
          </p>
          {history.length > 0 && <HistoryStrip history={history} />}
        </div>
      )}
      </div>
    </header>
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
