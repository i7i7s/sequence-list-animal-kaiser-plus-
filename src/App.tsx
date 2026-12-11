import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { CARDS, RADAR_RARITIES, deckChances, percent, resolve, upcoming, type TrackerState } from '@/lib/predictor'
import { buzz, RARITY } from '@/lib/look'
import type { CardRarity } from '@/types/sequence'
import { Scoreboard } from '@/components/Scoreboard'
import { CardEntry } from '@/components/CardEntry'
import { LockedView, MismatchView, NarrowingView, ThumbBar } from '@/components/Screens'
import { RarityTag } from '@/components/CardButton'
import { UnderConstruction } from '@/components/UnderConstruction'
import { MAIN_VERSION, useVersion, versionById } from '@/lib/version'
import { useWakeLock } from '@/lib/wakeLock'

/** State yang bertahan saat halaman dimuat ulang, supaya catatan di mesin tidak hilang. */
function useStored<T>(key: string, init: T, valid: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return valid(v) ? v : init
    } catch {
      return init
    }
  })
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value])
  return [value, setValue] as const
}

const isHistory = (v: unknown): v is string[] => Array.isArray(v) && v.every((c) => typeof c === 'string' && c in CARDS)
const isRarity = (v: unknown): v is CardRarity => RADAR_RARITIES.includes(v as CardRarity)

export default function App() {
  const [history, setHistory] = useStored<string[]>('ak4:history', [], isHistory)
  const [target, setTarget] = useStored<CardRarity>('ak4:target', 'ULTRA', isRarity)
  const [manual, setManual] = useState(false)
  const [version, setVersion] = useVersion()
  const [undoable, setUndoable] = useState<string[] | null>(null)
  const state = useMemo(() => resolve(history), [history])

  useWakeLock(version === MAIN_VERSION && history.length > 0)

  // Tawaran membatalkan Ulang hilang sendiri setelah beberapa detik.
  useEffect(() => {
    if (!undoable) return
    const t = setTimeout(() => setUndoable(null), 6000)
    return () => clearTimeout(t)
  }, [undoable])

  useEffect(() => {
    if (state.kind === 'locked') buzz(40)
    if (state.kind === 'mismatch') buzz([60, 40, 60])
  }, [state.kind])

  const add = (code: string) => {
    setHistory((h) => [...h, code])
    setManual(false)
    setUndoable(null)
  }
  const undo = () => setHistory((h) => h.slice(0, -1))
  const reset = () => {
    setUndoable(history)
    setHistory([])
    setManual(false)
  }
  const restore = () => {
    if (undoable) setHistory(undoable)
    setUndoable(null)
  }

  let body: React.ReactNode
  let viewKey: string
  if (state.kind === 'empty' || manual) {
    viewKey = manual ? 'manual' : 'empty'
    const likely = state.kind === 'narrowing' ? new Set(state.candidates.map((c) => c.card.code)) : undefined
    body = (
      <>
        <CardEntry
          title={manual ? 'Kartu apa yang benar-benar keluar?' : 'Kartu pertama apa?'}
          hint={manual ? 'Cari lewat kode atau nama. Posisi akan dihitung ulang.' : 'Pilih cara yang paling gampang: kode di pojok kartu atau namanya.'}
          likely={likely}
          onPick={add}
        />
        {manual ? (
          <ThumbBar>
            <button type="button" onClick={() => setManual(false)} className="h-14 w-full rounded-xl border-2 border-ink bg-white text-sm font-black">
              Batal
            </button>
          </ThumbBar>
        ) : (
          <p className="px-4 pb-4 text-xs font-medium text-stone-600 md:hidden">Proyek penggemar. Tidak berafiliasi dengan Bandai Namco.</p>
        )}
      </>
    )
  } else if (state.kind === 'narrowing') {
    viewKey = `narrow-${history.length}`
    body = <NarrowingView state={state} count={history.length} last={history[history.length - 1]} onPick={add} onManual={() => setManual(true)} onUndo={undo} />
  } else if (state.kind === 'locked') {
    viewKey = 'locked'
    body = <LockedView state={state} target={target} onConfirm={() => add(state.next.code)} onDifferent={() => setManual(true)} onUndo={undo} />
  } else {
    viewKey = 'mismatch'
    body = <MismatchView history={history} onUndo={undo} onRestartFrom={() => setHistory((h) => h.slice(-1))} />
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-stone-100">
        <Scoreboard version={version} state={state} history={history} target={target} onTarget={setTarget} onReset={reset} onVersion={setVersion} />
        {version !== MAIN_VERSION ? (
          <UnderConstruction version={versionById(version)} onVersion={setVersion} />
        ) : (
          <div className="flex flex-1 flex-col md:px-6 md:py-6">
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:grid md:grid-cols-2 md:items-start md:gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <motion.main
                key={viewKey}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex flex-1 flex-col bg-white md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]"
              >
                {body}
              </motion.main>
              <SidePanel state={state} history={history} target={target} />
            </div>
          </div>
        )}
        <AnimatePresence>
          {undoable && (
            <motion.div
              role="status"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0.3, duration: 0.35 }}
              className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border-2 border-ink bg-ink py-2 pl-4 pr-2 text-sm font-bold text-white shadow-[4px_4px_0_#facc15] md:bottom-6"
            >
              <span>{undoable.length} kartu yang dicatat sudah dihapus.</span>
              <button type="button" onClick={restore} className="h-11 shrink-0 rounded-lg bg-arena px-4 font-black text-ink">
                Batalkan
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

const panel = 'hidden md:sticky md:top-6 rounded-2xl border-2 border-ink bg-white p-5 shadow-[5px_5px_0_#161412] md:block lg:p-6'
const pad3 = (n: number) => String(n).padStart(3, '0')

/** Panel kanan untuk tablet dan desktop. Isinya mengikuti tahap: cara pakai, posisi yang mungkin, atau urutan ke depan. */
function SidePanel({ state, history, target }: { state: TrackerState; history: string[]; target: CardRarity }) {
  if (state.kind === 'locked') {
    const { deck, currentPosition } = state.match
    return (
      <aside className={panel}>
        <h2 className="text-lg font-black lg:text-xl">12 kartu berikutnya di Deck {deck}</h2>
        <p className="mt-1 text-sm font-medium text-stone-700">Baris berwarna adalah kartu {RARITY[target].label} incaranmu.</p>
        <ol className="mt-4 grid gap-x-6 lg:grid-cols-2">
          {upcoming(deck, currentPosition, 12).map((s, i) => (
            <motion.li
              key={`${s.deck}${s.position}`}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03, duration: 0.2 }}
              className="flex min-h-11 items-center justify-between gap-3 border-b border-stone-200 px-2"
              style={s.rarity === target ? { background: RARITY[target].soft } : undefined}
            >
              <span className="min-w-0 truncate text-sm font-bold">
                <span className="mr-2 inline-block w-14 font-mono text-xs text-stone-600">
                  +{i + 1} #{pad3(s.position)}
                </span>
                {s.name}
              </span>
              {s.rarity === 'NORMAL' ? <span className="font-mono text-xs font-bold text-stone-600">{s.code}</span> : <RarityTag rarity={s.rarity} />}
            </motion.li>
          ))}
        </ol>
      </aside>
    )
  }

  if (state.kind === 'narrowing') {
    return (
      <aside className={panel}>
        <h2 className="text-lg font-black lg:text-xl">Posisi yang masih mungkin</h2>
        <p className="mt-1 text-sm font-medium text-stone-700">
          Dari {history.length} kartu yang dicatat, ada {state.matches.length} posisi yang cocok. Satu kartu lagi biasanya cukup untuk mengunci.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {deckChances(state.matches).map(({ deck: d, chance }, i) => {
            const pos = state.matches.filter((m) => m.deck === d).map((m) => m.currentPosition)
            return (
              <motion.div
                key={d}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: pos.length ? 1 : 0.45, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
                className={`rounded-xl border-2 p-3 ${pos.length ? 'border-ink bg-arena' : 'border-stone-300 bg-stone-100'}`}
              >
                <div className="flex items-baseline justify-between text-sm font-black">
                  Deck {d}
                  <span className="font-mono">{percent(chance)}</span>
                </div>
                <div className="mt-1 font-mono text-xs font-bold leading-relaxed">{pos.length ? pos.map((p) => '#' + pad3(p)).join(' ') : 'Tidak cocok'}</div>
              </motion.div>
            )
          })}
        </div>
      </aside>
    )
  }

  return (
    <aside className={panel}>
      <h2 className="text-lg font-black lg:text-xl">Cara pakai</h2>
      <ol className="mt-4 space-y-4">
        {[
          ['Catat kartu pertama', 'Ketik kode di pojok kartu (misalnya M036) atau cari namanya. Di keyboard laptop, langsung ketik kodenya.'],
          ['Ketuk kartu kedua', 'Pilih dari daftar kartu yang mungkin keluar. Biasanya posisi langsung terkunci, paling lama di kartu keempat.'],
          ['Ikuti kartu berikutnya', 'Lihat kartu yang akan keluar dan berapa koin lagi sampai kartu langka incaranmu. Ketuk Sesuai setiap kali tebakannya benar.'],
        ].map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-arena font-black">{i + 1}</span>
            <span>
              <span className="block font-black">{title}</span>
              <span className="block text-sm font-medium leading-relaxed text-stone-700">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-6 border-t border-stone-200 pt-4 text-xs font-medium text-stone-600">
        Data dari daftar urutan Ver. 4: Deck A sampai D, 150 kartu per deck. Proyek penggemar, tidak berafiliasi dengan Bandai Namco.
      </p>
    </aside>
  )
}
