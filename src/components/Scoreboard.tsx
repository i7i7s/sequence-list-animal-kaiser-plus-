import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useEngine } from '@/lib/engine'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import { playSfx, useSoundEnabled } from '@/lib/sound'
import { VERSIONS, hasSequenceData, versionById, type VersionId } from '@/lib/version'
import type { Direction } from '@/types/sequence'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { emitFx, useReducedMotionPref } from '@/lib/three/fxBus'
import { CardArt } from './CardButton'
import { Logo } from './Logo'

interface Props {
  version: VersionId
  state: TrackerState
  history: string[]
  goal: Goal
  onGoal: (g: Goal) => void
  onReset: () => void
  onVersion?: (v: VersionId) => void
  page?: Page
  onPage?: (p: Page) => void
  /** Set true bila Scoreboard dipakai di luar VelvetConsoleLayout. */
  standalone?: boolean
}

const STATUS_TEXT = {
  live: 'Sequence 4x150',
  field: 'Log Lapangan',
  archive: 'Binder & Deck',
} as const

/** Baris atas versi mandiri (kompatibilitas komponen lama bila dirender di luar VelvetConsoleLayout). */
export function TopBar({
  version,
  onVersion,
  nav,
  children,
}: {
  version: VersionId
  onVersion: (v: VersionId) => void
  nav?: ReactNode
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [soundOn, toggleSound] = useSoundEnabled()
  const current = versionById(version)

  return (
    <div onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3 md:flex-nowrap md:gap-4">
        <Logo className="size-8 shrink-0 md:size-10" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="vc-scoreboard-versions"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-[12px] border border-[var(--vc-border-strong)] bg-[var(--vc-card)] pl-3 pr-2.5 text-left transition-transform active:scale-95"
        >
          <span className="min-w-0 leading-none">
            <span className="block truncate text-sm font-extrabold text-[var(--vc-text)] md:text-base">{current.label}</span>
            <span className="mt-0.5 block truncate text-[10px] font-bold text-[var(--vc-text-muted)]">
              {open ? 'Pilih dari 20 versi' : STATUS_TEXT[current.status]}
            </span>
          </span>
          <span className={`text-sm font-black leading-none text-[var(--vc-text-muted)] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
            ▾
          </span>
        </button>
        {nav && <div className="order-last basis-full md:order-none md:ml-auto md:basis-auto">{nav}</div>}
        <div className={`ml-auto flex shrink-0 items-center gap-2 ${nav ? 'md:ml-0' : ''}`}>
          <button
            type="button"
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            onClick={() => {
              const next = !soundOn
              toggleSound()
              if (next) playSfx('coin-plus')
            }}
            className="flex size-11 items-center justify-center rounded-[11px] border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] transition-transform active:scale-95"
          >
            {soundOn ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
          </button>
          {children}
        </div>
      </div>

      {open && (
        <div id="vc-scoreboard-versions" className="mt-3 overflow-x-auto pb-2">
          <ul className="flex gap-2">
            {VERSIONS.map((v) => {
              const on = v.id === version
              return (
                <li key={v.id} className="shrink-0">
                  <button
                    type="button"
                    aria-current={on ? 'page' : undefined}
                    onClick={() => {
                      setOpen(false)
                      emitFx({ type: 'page' })
                      onVersion(v.id)
                    }}
                    className={`flex min-h-11 items-center gap-2 rounded-[11px] border px-3 text-xs font-extrabold ${
                      on
                        ? 'border-[var(--vc-gold)] bg-[var(--vc-cream)] text-[var(--vc-cream-ink)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)]'
                    }`}
                  >
                    <span className="font-mono">{v.badge}</span>
                    <span>{v.shortLabel}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * Bilah telemetri status mesin & radar koin di halaman Catat Mesin (Ver. 3 & Ver. 4).
 * Tidak menduplikasi header konsol saat berada di dalam VelvetConsoleLayout.
 */
export function Scoreboard({
  version,
  state,
  history,
  goal,
  onGoal,
  onReset,
  onVersion,
  page = 'deck',
  onPage,
  standalone = false,
}: Props) {
  const tracking = hasSequenceData(version)
  const deckView = tracking && page === 'deck'

  if (!standalone && !deckView) {
    return null
  }

  return (
    <section
      aria-label="Status pelacakan mesin"
      className="vc-card-surface rounded-[22px] p-3.5 sm:p-4"
    >
      {standalone && onVersion && (
        <div className="mb-3 border-b border-[var(--vc-border)]/60 pb-3">
          <TopBar
            version={version}
            onVersion={onVersion}
            nav={onPage ? <PageTabs page={page} onPage={onPage} count={history.length} /> : undefined}
          >
            {deckView && history.length > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="min-h-11 rounded-[11px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-4 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
              >
                Ulang
              </button>
            )}
          </TopBar>
        </div>
      )}

      {!deckView ? null : state.kind === 'locked' ? (
        <LockedBoard state={state} history={history} goal={goal} onGoal={onGoal} onReset={onReset} showReset={!standalone} />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-[var(--vc-text)] md:text-base" aria-live="polite">
              {state.kind === 'empty' && 'Catat kartu yang keluar dari mesin. Biasanya 2 kartu sudah cukup, paling banyak 4.'}
              {state.kind === 'narrowing' && `Masih ${state.matches.length} posisi cocok. Catat kartu berikutnya supaya mengunci pasti.`}
              {state.kind === 'mismatch' && 'Urutan ini tidak ada di Deck A sampai D.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {history.length > 0 && <HistoryStrip history={history} />}
              {!standalone && history.length > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="min-h-11 rounded-[10px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
                >
                  Ulang
                </button>
              )}
            </div>
          </div>
          {state.kind === 'narrowing' && (
            <>
              <DeckOdds matches={state.matches} goal={goal} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <DirectionOdds matches={state.matches} />
                <GoalOdds matches={state.matches} goal={goal} />
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}

const PAGE_TABS = [
  { id: 'home', label: 'Beranda' },
  { id: 'deck', label: 'Catat' },
  { id: 'decks', label: 'Deck' },
  { id: 'sequence', label: 'Urutan' },
  { id: 'collection', label: 'Koleksi' },
  { id: 'faq', label: 'Panduan' },
] as const satisfies readonly { id: Page; label: string }[]

function PageTabs({ page, onPage, count }: { page: Page; onPage: (p: Page) => void; count: number }) {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  return (
    <nav aria-label="Halaman" className="vc-dock-surface grid grid-cols-6 gap-1 rounded-[14px] p-1">
      {PAGE_TABS.map((t) => {
        const on = page === t.id
        return (
          <a
            key={t.id}
            href={PAGE_PATH[t.id] + hash}
            aria-current={on ? 'page' : undefined}
            onClick={linkClick(() => {
              emitFx({ type: 'page' })
              onPage(t.id)
            })}
            className={`relative flex min-h-11 items-center justify-center gap-1 rounded-[10px] px-2 text-xs font-extrabold transition-colors ${
              on ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]' : 'text-[var(--vc-text-muted)] hover:text-[var(--vc-text)]'
            }`}
          >
            <span className="truncate">{t.label}</span>
            {t.id === 'deck' && count > 0 && (
              <span className="rounded-full bg-[var(--vc-cream)] px-1.5 font-mono text-[10px] font-black text-[var(--vc-cream-ink)]">
                {count}
              </span>
            )}
          </a>
        )
      })}
    </nav>
  )
}

function DeckOdds({ matches, goal }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches']; goal: Goal }) {
  const { deckChances, goalDecks } = useEngine()
  const wanted = goal.kind === 'best' ? new Set<string>() : goalDecks(goal)
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Peluang tiap deck">
      {deckChances(matches).map(({ deck, count, chance }) => (
        <li
          key={deck}
          className={`vc-dock-surface rounded-[12px] px-3 py-2 transition-opacity ${count ? 'opacity-100' : 'opacity-45'}`}
          aria-label={`Deck ${deck}: peluang ${percent(chance)}, ${count} posisi`}
        >
          <div className="flex items-baseline justify-between gap-1 leading-none">
            <span className="text-xs font-extrabold text-[var(--vc-text)]">
              {wanted.has(deck) && <span className="text-[var(--vc-gold)]" aria-label="punya incaranmu">★ </span>}
              Deck {deck}
            </span>
            <span className="font-mono text-base font-black text-[var(--vc-gold)] md:text-lg">{percent(chance)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--vc-surface-soft)]">
            <div className="h-full rounded-full bg-[var(--vc-coral)] transition-[width] duration-300 ease-out" style={{ width: `${chance * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function DirectionChip({ direction }: { direction: Direction }) {
  const { SEQUENCE_LENGTH } = useEngine()
  const text = direction === 1 ? `normal (1 -> ${SEQUENCE_LENGTH})` : `kebalik (${SEQUENCE_LENGTH} -> 1)`
  return (
    <span
      className={`rounded-[8px] border px-2 py-0.5 text-[11px] font-extrabold ${
        direction === 1
          ? 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)]'
          : 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
      }`}
    >
      Urutan {text}
    </span>
  )
}

function GoalOdds({ matches, goal }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches']; goal: Goal }) {
  const { goalDecks, goalLabel } = useEngine()
  if (goal.kind === 'best') return null
  const decks = goalDecks(goal)
  const chance = matches.filter((m) => decks.has(m.deck)).length / matches.length
  return (
    <p className="text-xs font-bold text-[var(--vc-text-muted)] md:text-sm">
      ★ Incaranmu ({goalLabel(goal)}) di Deck {[...decks].join(', ')}: peluang <span className="font-extrabold text-[var(--vc-gold)]">{percent(chance)}</span>
    </p>
  )
}

function DirectionOdds({ matches }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches'] }) {
  const { SEQUENCE_LENGTH } = useEngine()
  const forward = matches.filter((m) => m.direction === 1).length
  const reverse = matches.length - forward
  const dirText = (d: Direction) => (d === 1 ? `normal (1 -> ${SEQUENCE_LENGTH})` : `kebalik (${SEQUENCE_LENGTH} -> 1)`)
  return (
    <p className="text-xs font-bold text-[var(--vc-text-muted)] md:text-sm" aria-live="polite">
      {reverse === 0 || forward === 0 ? (
        <>
          Arah urutan: <span className="font-extrabold text-[var(--vc-text)]">{dirText(reverse === 0 ? 1 : -1)}</span>
        </>
      ) : (
        <>
          Arah urutan: normal {percent(forward / matches.length)}, kebalik {percent(reverse / matches.length)}
        </>
      )}
    </p>
  )
}

function HistoryStrip({ history }: { history: string[] }) {
  const shown = history.slice(-5)
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Kartu yang sudah dicatat">
      {history.length > shown.length && <li className="text-xs font-extrabold text-[var(--vc-text-muted)]">+{history.length - shown.length}</li>}
      {shown.map((code, i) => (
        <li
          key={history.length - shown.length + i}
          className="rounded-[8px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-2 py-0.5 font-mono text-xs font-extrabold text-[var(--vc-text)]"
        >
          {code}
        </li>
      ))}
    </ol>
  )
}

function LockedBoard({
  state,
  history,
  goal,
  onGoal,
  onReset,
  showReset,
}: {
  state: Extract<TrackerState, { kind: 'locked' }>
  history: string[]
  goal: Goal
  onGoal: (g: Goal) => void
  onReset: () => void
  showReset: boolean
}) {
  const { SEQUENCE_LENGTH, AVAILABLE_RARITIES, rareRadar, goalStatus, bestPicks, goalLabel } = useEngine()
  const { deck, direction, currentPosition } = state.match
  const radar = rareRadar(deck, currentPosition, direction)
  const status = goalStatus(goal, deck, currentPosition, direction)
  const [best] = bestPicks(deck, currentPosition, direction, 1)
  const choices = ['BEST', ...AVAILABLE_RARITIES] as const

  const refillNote = (targetDeck: string) => {
    if (targetDeck === deck) {
      return `Lewat isi ulang satu putaran penuh (A -> B -> C -> D -> A), kembali ke Deck ${deck}`
    }
    return direction === 1
      ? `Deck ${deck} habis di #${SEQUENCE_LENGTH}, lanjut isi ulang ke Deck ${targetDeck}`
      : `Deck ${deck} habis di #1, lanjut urutan kebalik ke Deck ${targetDeck}`
  }

  return (
    <div className="space-y-3 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-5 md:gap-y-3 md:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-2 md:col-start-1 md:row-start-1">
        <div className="flex items-center gap-2">
          <span className="rounded-[8px] border border-[#34D399] bg-[#065F46] px-2.5 py-1 text-xs font-extrabold tracking-wide text-[#ECFDF5]">
            TERKUNCI
          </span>
          {showReset && history.length > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="min-h-11 rounded-[10px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
            >
              Ulang
            </button>
          )}
        </div>
        <span className="flex flex-col items-end gap-1">
          <span className="font-mono text-sm font-black text-[var(--vc-text)]">
            DECK {deck} • NOMOR {currentPosition}/{SEQUENCE_LENGTH}
          </span>
          <DirectionChip direction={direction} />
        </span>
      </div>

      <div className="vc-dock-surface rounded-[16px] p-3.5 md:col-start-2 md:row-span-3 md:row-start-1 md:flex md:flex-col md:justify-center">
        {status.kind === 'hit' ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <CardArt card={status.pick.slot} className="h-14 w-10 rounded-[6px] border border-[var(--vc-border)] object-cover" eager />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[var(--vc-gold)]">
                  {goal.kind === 'best' ? `Terbaik di mesin ini • ${RARITY[status.pick.slot.rarity].label}` : `Incaranmu • ${RARITY[status.pick.slot.rarity].label}`} •{' '}
                  {status.pick.slot.deck !== deck ? `Deck ${status.pick.slot.deck} nomor ${status.pick.slot.position}` : `nomor ${status.pick.slot.position}`}
                </div>
                <div className="vc-font-display truncate text-lg font-bold leading-tight text-[var(--vc-text)] sm:text-xl">
                  {status.pick.slot.name}
                </div>
                {status.pick.wrappedAround && (
                  <div className="mt-0.5 text-xs font-semibold text-[var(--vc-text-muted)]">{refillNote(status.pick.slot.deck)}</div>
                )}
              </div>
            </div>
            <div className="shrink-0 border-l border-[var(--vc-border)] pl-3.5 text-right">
              <CoinCount value={status.pick.distance} />
              <div className="text-[11px] font-extrabold text-[var(--vc-text-muted)]">
                {status.pick.distance === 1 ? 'KOIN LAGI!' : 'KOIN LAGI'}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 text-sm font-semibold text-[var(--vc-text)]">
            <p>
              {goal.kind === 'card'
                ? `${goalLabel(goal)} tidak ada di Deck ${deck}. ${
                    status.refill
                      ? `Kartu ini muncul di Deck ${status.refill.slot.deck} nomor ${status.refill.slot.position} (${status.refill.distance} koin lagi lewat isi ulang), atau coba mesin lain.`
                      : status.elsewhere.length
                        ? `Kartu ini ada di ${status.elsewhere.map((s) => `Deck ${s.deck} nomor ${s.position}`).join(', ')}, jadi coba mesin lain di arena ini.`
                        : ''
                  }`
                : `Deck ${deck} tidak punya kartu ${goalLabel(goal)}.`}
            </p>
            {best && (
              <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <CardArt card={best.slot} className="h-9 w-6.5 rounded-[4px] border border-[var(--vc-border)] object-cover" />
                  <span className="min-w-0 truncate text-xs font-bold text-[var(--vc-text)]">
                    Terbaik di sini: <span className="font-extrabold">{best.slot.name}</span> ({RARITY[best.slot.rarity].label}), {best.distance} koin lagi
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onGoal({ kind: 'card', code: best.slot.code })
                    playSfx('coin-plus')
                    emitFx({ type: 'coin', color: RARITY[best.slot.rarity].solid })
                  }}
                  className="min-h-11 shrink-0 rounded-[10px] border border-[var(--vc-border-strong)] bg-[var(--vc-cream)] px-3 text-xs font-extrabold text-[var(--vc-cream-ink)] transition-transform active:scale-95"
                >
                  Incar ini
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className={`grid gap-1.5 md:col-start-1 md:row-start-3 ${choices.length <= 4 ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'}`}
        role="group"
        aria-label="Pilih incaran cepat"
      >
        {choices.map((r) => {
          const d = r === 'BEST' ? best?.distance : radar.find((x) => x.slot.rarity === r)?.distance
          const on = r === 'BEST' ? goal.kind === 'best' : goal.kind === 'rarity' && goal.rarity === r
          return (
            <button
              key={r}
              type="button"
              aria-pressed={on}
              aria-label={r === 'BEST' ? 'Kartu terbaik' : RARITY[r].label}
              onClick={() => {
                onGoal(r === 'BEST' ? DEFAULT_GOAL : { kind: 'rarity', rarity: r })
                emitFx({ type: 'pick', color: r === 'BEST' ? '#f59e0b' : RARITY[r].solid })
              }}
              className={`relative flex min-h-12 flex-col items-center justify-center rounded-[10px] border leading-none transition-colors active:scale-95 ${
                on
                  ? 'border-[var(--vc-gold)] bg-[var(--vc-coral)] text-[var(--vc-coral-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
              }`}
            >
              <span className={`text-[10px] font-extrabold ${on ? 'text-white/90' : 'text-[var(--vc-text-muted)]'}`}>
                {r === 'BEST' ? 'TERBAIK' : RARITY[r].short}
              </span>
              <span className="mt-0.5 font-mono text-sm font-black">{d ?? '-'}</span>
            </button>
          )
        })}
      </div>

      <div
        className="h-3 overflow-hidden rounded-full border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] md:col-start-1 md:row-start-2 md:self-center"
        role="progressbar"
        aria-label={`Posisi di Deck ${deck}`}
        aria-valuemin={1}
        aria-valuemax={SEQUENCE_LENGTH}
        aria-valuenow={currentPosition}
      >
        <div
          className="h-full bg-gradient-to-r from-[var(--vc-coral)] to-[var(--vc-gold)] transition-[width] duration-300 ease-out"
          style={{ width: `${(currentPosition / SEQUENCE_LENGTH) * 100}%` }}
        />
      </div>
    </div>
  )
}

function CoinCount({ value }: { value: number }) {
  const reduced = useReducedMotionPref()
  const [shown, setShown] = useState(value)
  const prevRef = useRef(value)

  useEffect(() => {
    const from = prevRef.current
    prevRef.current = value
    if (reduced || from === value) {
      setShown(value)
      return
    }
    let raf = 0
    const start = performance.now()
    const duration = 360
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      setShown(Math.round(from + (value - from) * ease))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])

  return (
    <div
      className="vc-font-display text-4xl font-extrabold leading-none text-[var(--vc-gold)] md:text-5xl"
      aria-live="polite"
      aria-label={`${value} koin lagi`}
    >
      {shown}
    </div>
  )
}
