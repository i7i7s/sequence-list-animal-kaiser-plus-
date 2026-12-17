import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useEngine } from '@/lib/engine'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY } from '@/lib/look'
import { playSfx, useSoundEnabled } from '@/lib/sound'
import { VERSIONS, isLive, type VersionId } from '@/lib/version'
import type { Direction } from '@/types/sequence'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { emitFx, useReducedMotionPref } from '@/lib/three/fxBus'
import { CardArt } from './CardButton'
import { Logo } from './Logo'
import { ArenaBackdrop3D } from './three/ArenaBackdrop3D'

interface Props {
  version: VersionId
  state: TrackerState
  history: string[]
  goal: Goal
  onGoal: (g: Goal) => void
  onReset: () => void
  onVersion: (v: VersionId) => void
  page: Page
  onPage: (p: Page) => void
}

const STATUS_TEXT = { live: 'Bisa dilacak', building: 'Data belum ada', upcoming: 'Belum rilis' } as const
const STATUS_STRIP = { live: 'bg-go', building: 'caution-tape', upcoming: 'bg-stone-300' } as const

/** Baris atas header: logo, tombol versi, dan tombol tambahan. Kartu versi tersembunyi sampai tombol versi diketuk. */
export function TopBar({ version, onVersion, nav, children }: { version: VersionId; onVersion: (v: VersionId) => void; nav?: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [soundOn, toggleSound] = useSoundEnabled()
  const current = VERSIONS.find((v) => v.id === version)!

  return (
    <div onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3 md:flex-nowrap md:gap-4">
        <Logo className="size-8 shrink-0 md:size-10" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="version-cards"
          onClick={() => setOpen((o) => !o)}
          className="flex h-11 min-w-0 items-center gap-2 rounded-xl border-2 border-ink bg-white pl-3 pr-2 text-left transition-transform active:scale-95"
        >
          <span className="min-w-0 leading-none">
            <span className="block truncate text-sm font-black md:text-base">AK+ {current.label}</span>
            <span className="mt-0.5 block truncate text-[10px] font-bold text-stone-600">{open ? 'Pilih versi di bawah' : 'Ganti versi'}</span>
          </span>
          <span className={`text-lg font-black leading-none transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden>
            ▾
          </span>
        </button>
        <span className="hidden text-sm font-bold leading-tight xl:block">Pelacak urutan kartu Animal Kaiser Plus+</span>
        {nav && <div className="order-last basis-full md:order-none md:ml-auto md:basis-auto">{nav}</div>}
        <div className={`ml-auto flex shrink-0 items-center gap-2 ${nav ? 'md:ml-0' : ''}`}>
          <button
            type="button"
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            title={soundOn ? 'Suara aktif (ketuk untuk senyap)' : 'Mode senyap (ketuk untuk nyalakan suara)'}
            onClick={() => {
              const next = !soundOn
              toggleSound()
              if (next) playSfx('coin-plus')
            }}
            className={`flex size-11 items-center justify-center rounded-xl border-2 border-ink transition-transform active:scale-95 ${
              soundOn ? 'bg-white text-ink' : 'bg-stone-200 text-stone-600'
            }`}
          >
            {soundOn ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
          </button>
          {children}
        </div>
      </div>

      {open && (
        <div id="version-cards" className="overflow-hidden">
          <VersionCards
            version={version}
            onPick={(id) => {
              setOpen(false)
              emitFx({ type: 'page' })
              onVersion(id)
            }}
          />
        </div>
      )}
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
        {VERSIONS.map((v) => {
          const on = v.id === version
          return (
            <li key={v.id} className="shrink-0 snap-start">
              <button
                ref={on ? currentRef : undefined}
                type="button"
                aria-current={on ? 'page' : undefined}
                onClick={() => onPick(v.id)}
                className={`flex h-44 w-32 flex-col overflow-hidden rounded-xl border-2 border-ink text-left shadow-[3px_3px_0_#161412] transition-transform active:scale-95 md:w-40 ${on ? 'bg-ink text-white' : 'bg-white'}`}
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
              </button>
            </li>
          )
        })}
        <li className="shrink-0 snap-start">
          <div className="flex h-44 w-32 flex-col rounded-xl border-2 border-dashed border-ink/50 p-3 md:w-40">
            <span className="font-mono text-4xl font-black leading-none text-ink/40">EVO?</span>
            <span className="mt-2 text-sm font-black">Nanti</span>
            <span className="text-xs font-bold leading-snug text-stone-700">Seri lama lanjut ke Evolution setelah Ver. 6. Belum ada kabar untuk AK+.</span>
          </div>
        </li>
      </ul>
    </div>
  )
}

/** Header kuning dengan latar 3D Three.js reaktif. Carousel versi selalu ada; tab halaman dan papan pelacak muncul di versi aktif. */
export function Scoreboard({ version, state, history, goal, onGoal, onReset, onVersion, page, onPage }: Props) {
  const { goalStatus } = useEngine()
  const tracking = isLive(version)
  const deck = tracking && page === 'deck'

  let accentColor = '#161412'
  if (deck && state.kind === 'locked') {
    const st = goalStatus(goal, state.match.deck, state.match.currentPosition, state.match.direction)
    if (st.kind === 'hit') accentColor = RARITY[st.pick.slot.rarity].solid
  }

  return (
    <header className="relative overflow-hidden border-b-2 border-ink bg-arena px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pb-5">
      <ArenaBackdrop3D mode={deck ? state.kind : 'empty'} accentColor={accentColor} />
      <div className="relative z-10 mx-auto max-w-6xl">
        <TopBar version={version} onVersion={onVersion} nav={tracking && <PageTabs page={page} onPage={onPage} count={history.length} />}>
          {deck && history.length > 0 && (
            <button type="button" onClick={onReset} className="h-11 rounded-xl border-2 border-ink bg-ink px-4 text-sm font-black text-arena transition-transform active:scale-95">
              Ulang
            </button>
          )}
        </TopBar>

        {!deck ? null : state.kind === 'locked' ? (
          <LockedBoard state={state} goal={goal} onGoal={onGoal} />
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
            {state.kind === 'narrowing' && (
              <>
                <DeckOdds matches={state.matches} goal={goal} />
                <DirectionOdds matches={state.matches} />
                <GoalOdds matches={state.matches} goal={goal} />
              </>
            )}
          </div>
        )}
      </div>
    </header>
  )
}

const PAGE_TABS = [
  { id: 'home', label: 'Beranda' },
  { id: 'deck', label: 'Catat' },
  { id: 'sequence', label: 'Urutan' },
  { id: 'collection', label: 'Koleksi' },
  { id: 'faq', label: 'FAQ' },
] as const satisfies readonly { id: Page; label: string }[]

/** Tab halaman. Berupa link biasa, jadi alamat /deck atau /urutan bisa disimpan atau dibagikan. */
function PageTabs({ page, onPage, count }: { page: Page; onPage: (p: Page) => void; count: number }) {
  return (
    <nav aria-label="Halaman" className="grid grid-cols-[1fr_1fr_1fr_1fr_0.7fr] gap-1 rounded-xl border-2 border-ink bg-white p-1 md:w-[33rem]">
      {PAGE_TABS.map((t) => {
        const on = page === t.id
        return (
          <a
            key={t.id}
            href={PAGE_PATH[t.id] + window.location.hash}
            aria-current={on ? 'page' : undefined}
            onClick={linkClick(() => {
              emitFx({ type: 'page' })
              onPage(t.id)
            })}
            className={`relative flex h-11 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-black transition-colors sm:text-sm ${
              on ? 'bg-ink text-arena' : 'text-ink hover:bg-stone-100'
            }`}
          >
            <span className="relative truncate">{t.label}</span>
            {t.id === 'deck' && count > 0 && (
              <span className={`relative rounded-md px-1.5 font-mono text-xs ${on ? 'bg-arena text-ink' : 'bg-ink text-arena'}`} aria-label={`${count} kartu tercatat`}>
                {count}
              </span>
            )}
          </a>
        )
      })}
    </nav>
  )
}

/** Peluang mesin ada di tiap deck, dari posisi yang masih cocok. */
function DeckOdds({ matches, goal }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches']; goal: Goal }) {
  const { deckChances, goalDecks } = useEngine()
  const wanted = goal.kind === 'best' ? new Set<string>() : goalDecks(goal)
  return (
    <ul className="grid grid-cols-4 gap-1.5 md:gap-3" aria-label="Peluang tiap deck">
      {deckChances(matches).map(({ deck, count, chance }) => (
        <li
          key={deck}
          className={`rounded-lg border-2 px-2 py-1.5 transition-opacity ${count ? 'border-ink bg-white' : 'border-ink/30 bg-white/50 opacity-60'}`}
          aria-label={`Deck ${deck}: peluang ${percent(chance)}, ${count} posisi`}
        >
          <div className="flex items-baseline justify-between gap-1 leading-none">
            <span className="text-[11px] font-black md:text-xs">
              {wanted.has(deck) && <span aria-label="punya incaranmu">★ </span>}
              Deck {deck}
            </span>
            <span className="font-mono text-base font-black md:text-lg">{percent(chance)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200">
            <div className="h-full rounded-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${chance * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Penanda arah mesin setelah posisi terkunci. */
function DirectionChip({ direction }: { direction: Direction }) {
  const { SEQUENCE_LENGTH } = useEngine()
  const text = direction === 1 ? `normal (1 → ${SEQUENCE_LENGTH})` : `kebalik (${SEQUENCE_LENGTH} → 1)`
  return (
    <span className={`rounded-md border-2 border-ink px-1.5 py-0.5 text-[11px] font-black ${direction === 1 ? 'bg-white' : 'bg-ink text-arena'}`}>
      Urutan {text}
    </span>
  )
}

/** Peluang mesin ini punya kartu incaranmu, selama posisi belum terkunci. */
function GoalOdds({ matches, goal }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches']; goal: Goal }) {
  const { goalDecks, goalLabel } = useEngine()
  if (goal.kind === 'best') return null
  const decks = goalDecks(goal)
  const chance = matches.filter((m) => decks.has(m.deck)).length / matches.length
  return (
    <p className="text-xs font-bold md:text-sm">
      ★ Incaranmu, {goalLabel(goal)}, ada di Deck {[...decks].join(', ')}. Peluang mesin ini punya kartu itu: <span className="font-black">{percent(chance)}</span>.
    </p>
  )
}

/** Arah mesin selama posisi belum terkunci: sudah pasti, atau peluang tiap arah. */
function DirectionOdds({ matches }: { matches: Extract<TrackerState, { kind: 'narrowing' }>['matches'] }) {
  const { SEQUENCE_LENGTH } = useEngine()
  const forward = matches.filter((m) => m.direction === 1).length
  const reverse = matches.length - forward
  const dirText = (d: Direction) => (d === 1 ? `normal (1 → ${SEQUENCE_LENGTH})` : `kebalik (${SEQUENCE_LENGTH} → 1)`)
  return (
    <p className="text-xs font-bold md:text-sm" aria-live="polite">
      {reverse === 0 || forward === 0 ? (
        <>
          Arah urutan: <span className="font-black">{dirText(reverse === 0 ? 1 : -1)}</span>
        </>
      ) : (
        <>
          Arah urutan belum pasti: normal {percent(forward / matches.length)}, kebalik {percent(reverse / matches.length)}.
        </>
      )}
    </p>
  )
}

function HistoryStrip({ history }: { history: string[] }) {
  const shown = history.slice(-5)
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Kartu yang sudah dicatat">
      {history.length > shown.length && <li className="text-xs font-black">+{history.length - shown.length}</li>}
      {shown.map((code, i) => (
        <li
          key={history.length - shown.length + i}
          className="rounded-md border-2 border-ink bg-white px-2 py-0.5 font-mono text-sm font-black"
        >
          {code}
        </li>
      ))}
    </ol>
  )
}

function LockedBoard({ state, goal, onGoal }: { state: Extract<TrackerState, { kind: 'locked' }>; goal: Goal; onGoal: (g: Goal) => void }) {
  const { SEQUENCE_LENGTH, AVAILABLE_RARITIES, rareRadar, goalStatus, bestPicks, goalLabel } = useEngine()
  const { deck, direction, currentPosition } = state.match
  const radar = rareRadar(deck, currentPosition, direction)
  const status = goalStatus(goal, deck, currentPosition, direction)
  const [best] = bestPicks(deck, currentPosition, direction, 1)
  const choices = ['BEST', ...AVAILABLE_RARITIES] as const

  const refillNote = (targetDeck: string) => {
    if (targetDeck === deck) {
      return `Lewat isi ulang satu putaran penuh (A → B → C → D → A), kembali ke Deck ${deck}`
    }
    return direction === 1
      ? `Deck ${deck} habis di #${SEQUENCE_LENGTH}, lanjut isi ulang ke Deck ${targetDeck}`
      : `Deck ${deck} habis di #1, lanjut urutan kebalik ke Deck ${targetDeck}`
  }

  return (
    <div className="mt-3 space-y-3 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-6 md:gap-y-3 md:space-y-0">
      <div className="flex items-center justify-between gap-2 md:col-start-1 md:row-start-1">
        <span className="-rotate-2 rounded-md border-2 border-ink bg-ink px-2 py-1 text-xs font-black tracking-wide text-arena">
          TERKUNCI
        </span>
        <span className="flex flex-col items-end gap-1">
          <span className="font-mono text-sm font-black">
            DECK {deck} · NOMOR {currentPosition}/{SEQUENCE_LENGTH}
          </span>
          <DirectionChip direction={direction} />
        </span>
      </div>

      <div className="rounded-xl border-2 border-ink bg-white p-3 md:col-start-2 md:row-span-3 md:row-start-1 md:flex md:flex-col md:justify-center">
        {status.kind === 'hit' ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <CardArt card={status.pick.slot} className="h-14 w-10 rounded-md border-2 border-ink object-cover" eager />
              <div className="min-w-0">
                <div className="text-xs font-black" style={{ color: RARITY[status.pick.slot.rarity].ink }}>
                  {goal.kind === 'best' ? `Terbaik di mesin ini · ${RARITY[status.pick.slot.rarity].label}` : `Incaranmu · ${RARITY[status.pick.slot.rarity].label}`} ·{' '}
                  {status.pick.slot.deck !== deck ? `Deck ${status.pick.slot.deck} nomor ${status.pick.slot.position}` : `nomor ${status.pick.slot.position}`}
                </div>
                <div className="truncate text-lg font-black leading-tight">{status.pick.slot.name}</div>
                {status.pick.wrappedAround && <div className="text-xs font-bold text-stone-700">{refillNote(status.pick.slot.deck)}</div>}
              </div>
            </div>
            <div className="shrink-0 border-l-2 border-ink pl-3 text-right">
              <CoinCount value={status.pick.distance} color={RARITY[status.pick.slot.rarity].solid} />
              <div className="text-[11px] font-black">{status.pick.distance === 1 ? 'KOIN LAGI!' : 'KOIN LAGI'}</div>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm font-bold">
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
              <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5" style={{ background: RARITY[best.slot.rarity].soft }}>
                <span className="flex min-w-0 items-center gap-2">
                  <CardArt card={best.slot} className="h-9 w-6.5 rounded border border-ink object-cover" />
                  <span className="min-w-0 truncate">
                    Terbaik di sini: <span className="font-black">{best.slot.name}</span> ({RARITY[best.slot.rarity].label}), {best.distance} koin lagi
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onGoal({ kind: 'card', code: best.slot.code })
                    playSfx('coin-plus')
                    emitFx({ type: 'coin', color: RARITY[best.slot.rarity].solid })
                  }}
                  className="h-11 shrink-0 rounded-lg border-2 border-ink bg-ink px-3 text-xs font-black text-arena transition-transform active:scale-95"
                >
                  Incar ini
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className={`grid gap-1.5 md:col-start-1 md:row-start-3 ${choices.length <= 4 ? 'grid-cols-4' : 'grid-cols-6'}`} role="group" aria-label="Pilih incaran">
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
                emitFx({ type: 'pick', color: r === 'BEST' ? '#facc15' : RARITY[r].solid })
              }}
              className={`relative flex h-12 flex-col items-center justify-center rounded-lg border-2 border-ink leading-none transition-colors active:scale-95 ${
                on ? 'bg-ink text-white' : 'bg-white text-ink'
              }`}
            >
              <span className={`relative text-[10px] font-black ${on ? 'text-arena' : ''}`}>{r === 'BEST' ? 'TERBAIK' : RARITY[r].short}</span>
              <span className={`relative mt-0.5 font-mono text-sm font-black ${on ? 'text-white' : ''}`}>{d ?? '–'}</span>
            </button>
          )
        })}
      </div>

      <div
        className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white md:col-start-1 md:row-start-2 md:self-center"
        role="progressbar"
        aria-label={`Posisi di Deck ${deck}`}
        aria-valuemin={1}
        aria-valuemax={SEQUENCE_LENGTH}
        aria-valuenow={currentPosition}
      >
        <div className="h-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${(currentPosition / SEQUENCE_LENGTH) * 100}%` }} />
      </div>
    </div>
  )
}

/** Angka koin yang bergulir mulus ke nilai baru tanpa bergantung pada pustaka gerak tambahan. */
function CoinCount({ value, color }: { value: number; color: string }) {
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
    <div className="text-4xl font-black leading-none md:text-6xl" style={{ color }} aria-live="polite" aria-label={`${value} koin lagi`}>
      {shown}
    </div>
  )
}
