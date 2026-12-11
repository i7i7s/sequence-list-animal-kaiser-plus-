import { motion, useReducedMotion } from 'motion/react'
import { CARDS, rareRadar, upcoming, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import type { CardRarity } from '@/types/sequence'
import { CardButton, CodeBadge, RarityTag } from './CardButton'

const ghost = 'h-14 rounded-xl border-2 border-ink bg-white text-sm font-black'

/** Tombol bawah yang selalu ada di jangkauan jempol. */
export function ThumbBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t-2 border-ink bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:border-t-0 md:bg-transparent md:p-4 md:pt-0 md:backdrop-blur-none">
      {children}
    </div>
  )
}

interface NarrowingProps {
  state: Extract<TrackerState, { kind: 'narrowing' }>
  count: number
  last: string
  onPick: (code: string) => void
  onManual: () => void
  onUndo: () => void
}

export function NarrowingView({ state, count, last, onPick, onManual, onUndo }: NarrowingProps) {
  const only = state.candidates.length === 1
  return (
    <>
      <div className="flex flex-col gap-2 p-4">
        <div>
          <h2 className="text-xl font-black leading-tight">Kartu ke-{count + 1} yang keluar apa?</h2>
          <p className="mt-1 text-sm font-medium text-stone-700">
            {only
              ? 'Kartu berikutnya seharusnya ini. Ketuk kalau memang ini yang keluar.'
              : `Ketuk satu dari ${state.candidates.length} kartu yang mungkin keluar.`}
          </p>
        </div>
        {state.candidates.map((c, i) => (
          <CardButton
            key={c.card.code}
            index={i}
            card={c.card}
            onPick={onPick}
            note={c.slots.length === 1 ? `Langsung terkunci di Deck ${c.slots[0].deck} nomor ${c.slots[0].position}` : `Cocok di ${c.slots.length} posisi`}
          />
        ))}
        <button type="button" onClick={onManual} className="min-h-12 rounded-xl border-2 border-dashed border-stone-500 text-sm font-black text-stone-800">
          Kartunya tidak ada di daftar
        </button>
      </div>
      <ThumbBar>
        <button type="button" onClick={onUndo} className={`${ghost} w-full`}>
          Kembali (hapus {last})
        </button>
      </ThumbBar>
    </>
  )
}

interface LockedProps {
  state: Extract<TrackerState, { kind: 'locked' }>
  target: CardRarity
  onConfirm: () => void
  onDifferent: () => void
  onUndo: () => void
}

export function LockedView({ state, target, onConfirm, onDifferent, onUndo }: LockedProps) {
  const { deck, currentPosition, nextPosition } = state.match
  const next = CARDS[state.next.code]
  const isTarget = rareRadar(deck, currentPosition).some((r) => r.distance === 1 && r.slot.rarity === target)
  const after = upcoming(deck, nextPosition, 3)
  const calm = useReducedMotion()

  return (
    <>
      <div className="flex flex-col gap-3 p-4">
        <motion.div
          key={`${deck}${nextPosition}`}
          initial={{ opacity: 0, x: 40, rotate: 2 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.3, duration: 0.45 }}
          className="relative rounded-xl border-2 border-ink bg-white p-4"
        >
          {isTarget && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-2xl border-4"
              style={{ borderColor: RARITY[target].solid }}
              animate={calm ? { opacity: 1 } : { opacity: [0.25, 1, 0.25] }}
              transition={calm ? { duration: 0 } : { duration: 1.2, repeat: Infinity }}
            />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-black">
            <span>{isTarget ? 'Kartu incaranmu keluar berikutnya!' : 'Kartu berikutnya yang keluar'}</span>
            <span className="font-mono">NOMOR {nextPosition}</span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <CodeBadge card={next} big />
            <div className="min-w-0">
              <div className="text-2xl font-black leading-tight">{next.name}</div>
              <span
                className="mt-1 inline-block rounded border-2 border-ink px-2 py-0.5 text-xs font-black"
                style={{ background: RARITY[next.rarity].soft, color: RARITY[next.rarity].ink }}
              >
                {RARITY[next.rarity].label}
              </span>
            </div>
          </div>
        </motion.div>

        <div className="rounded-xl border-2 border-ink bg-white px-3 py-2">
          <div className="text-xs font-black text-stone-700">3 kartu setelahnya</div>
          <ol>
            {after.map((s) => (
              <li key={s.position} className="flex items-center justify-between gap-2 border-t border-stone-200 py-2 first:border-t-0">
                <span className="min-w-0 truncate text-sm font-bold">
                  <span className="mr-2 font-mono text-xs text-stone-600">#{String(s.position).padStart(3, '0')}</span>
                  {s.name}
                </span>
                {s.rarity === 'NORMAL' ? <span className="font-mono text-xs font-bold text-stone-600">{s.code}</span> : <RarityTag rarity={s.rarity} />}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ThumbBar>
        <motion.button
          type="button"
          onClick={onConfirm}
          whileTap={{ scale: 0.97 }}
          className="h-16 w-full rounded-xl border-2 border-ink bg-go text-lg font-black text-white"
        >
          Sesuai, lanjut (+1 koin)
        </motion.button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" onClick={onUndo} className={ghost}>
            Kembali
          </button>
          <button type="button" onClick={onDifferent} className={ghost}>
            Beda
          </button>
        </div>
      </ThumbBar>
    </>
  )
}

interface MismatchProps {
  history: string[]
  onUndo: () => void
  onRestartFrom: () => void
}

export function MismatchView({ history, onUndo, onRestartFrom }: MismatchProps) {
  const last = history[history.length - 1]
  return (
    <>
      <motion.div
        className="flex flex-col gap-3 p-4"
        animate={{ x: [0, -10, 10, -6, 6, 0] }}
        transition={{ duration: 0.4 }}
      >
        <div className="rounded-xl border-2 border-ink bg-red-50 p-4">
          <h2 className="text-xl font-black leading-tight text-red-800">Urutan ini tidak ada di Deck A sampai D</h2>
          <p className="mt-2 font-mono text-sm font-black">{history.join(' → ')}</p>
        </div>
        <div className="rounded-xl border-2 border-ink bg-white p-4 text-sm font-medium leading-relaxed">
          <p className="font-black">Kemungkinan penyebabnya:</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Ada kartu yang salah ketuk.</li>
            <li>Ada orang lain yang main di mesin ini di antara kartumu.</li>
            <li>Isi kartu di mesin ini diacak atau berbeda dari daftar Ver. 4.</li>
          </ul>
          <p className="mt-3">
            Kalau sudah dicek ulang dan tetap tidak cocok, tanyakan ke petugas arena (Timezone, Amazone, atau tempat mainmu) apakah kartu di mesin ini
            sudah diacak.
          </p>
        </div>
      </motion.div>
      <ThumbBar>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onUndo} className={ghost}>
            Hapus {last}
          </button>
          <button type="button" onClick={onRestartFrom} className="h-14 rounded-xl border-2 border-ink bg-ink text-sm font-black text-arena">
            Mulai baru dari {last}
          </button>
        </div>
      </ThumbBar>
    </>
  )
}
