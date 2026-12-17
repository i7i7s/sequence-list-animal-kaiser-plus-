import { useEffect, useMemo, useRef, useState } from 'react'
import { EngineProvider, useEngine } from '@/lib/engine'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY, buzz } from '@/lib/look'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { Scoreboard } from '@/components/Scoreboard'
import { CardEntry } from '@/components/CardEntry'
import { LockedView, MismatchView, NarrowingView, ThumbBar } from '@/components/Screens'
import { UpcomingList } from '@/components/UpcomingList'
import { BestPicks } from '@/components/BestPicks'
import { Dashboard, DeckMap, GoalSummary, HowTo } from '@/components/Dashboard'
import { SequenceListPage } from '@/components/SequenceListPage'
import { CollectionPage } from '@/components/CollectionPage'
import { AboutPage, FaqPage, SiteFooter } from '@/components/InfoPages'
import { UnderConstruction } from '@/components/UnderConstruction'
import { ArcadeFxOverlay3D } from '@/components/three/ArcadeFxOverlay3D'
import { ArenaIntro3D } from '@/components/three/ArenaIntro3D'
import { playIntroAudio, playSfx } from '@/lib/sound'
import { emitFx, prefersReducedMotion } from '@/lib/three/fxBus'
import { isLive, storagePrefix, useVersion, versionById, type VersionId } from '@/lib/version'
import { useWakeLock } from '@/lib/wakeLock'
import { PAGE_PATH, linkClick, usePage, type Page } from '@/lib/route'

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

/** Lebar tablet ke atas: panel kanan tampil di halaman catat kartu. */
function useWide() {
  const query = '(min-width: 768px)'
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const sync = () => setWide(m.matches)
    m.addEventListener('change', sync)
    return () => m.removeEventListener('change', sync)
  }, [])
  return wide
}

export default function App() {
  const [version, setVersion] = useVersion()
  const [page, goPage] = usePage()

  return (
    <EngineProvider version={version}>
      <ArcadeFxOverlay3D />
      {/* key={version} memisahkan state dan kunci localStorage antar versi tanpa saling menimpa. */}
      <AppShell key={version} version={version} onVersion={setVersion} page={page} onPage={goPage} />
    </EngineProvider>
  )
}

const INTRO_SEEN_KEY = 'ak:intro-seen'

function AppShell({ version, onVersion, page, onPage }: { version: VersionId; onVersion: (v: VersionId) => void; page: Page; onPage: (p: Page) => void }) {
  const { CARDS, FEATURED, resolve, isGoal, bestPicks } = useEngine()
  const prefix = storagePrefix(version)
  const currentVersion = versionById(version)
  const live = isLive(version)

  const isHistory = (v: unknown): v is string[] => Array.isArray(v) && v.every((c) => typeof c === 'string' && c in CARDS)

  const [history, setHistory] = useStored<string[]>(`${prefix}:history`, [], isHistory)
  const [goal, setGoal] = useStored<Goal>(`${prefix}:goal`, DEFAULT_GOAL, isGoal)
  const wide = useWide()
  const [manual, setManual] = useState(false)
  const [undoable, setUndoable] = useState<string[] | null>(null)
  const [introOpen, setIntroOpen] = useState(() => {
    if (!live || page !== 'home' || prefersReducedMotion()) return false
    try {
      if (sessionStorage.getItem(INTRO_SEEN_KEY) === '1') return false
      const saved: unknown = JSON.parse(localStorage.getItem(`${prefix}:history`) ?? '[]')
      if (Array.isArray(saved) && saved.length > 0) return false
    } catch {
      // Abaikan jika storage tidak bisa dibaca
    }
    return true
  })
  const state = useMemo(() => resolve(history), [resolve, history])
  const prevKindRef = useRef<TrackerState['kind']>(state.kind)

  const finishIntro = () => {
    setIntroOpen(false)
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1')
    } catch {
      // Abaikan pada mode privat ketat
    }
  }

  useWakeLock(live && page === 'deck' && history.length > 0)

  // Tawaran membatalkan Ulang hilang sendiri setelah beberapa detik.
  useEffect(() => {
    if (!undoable) return
    const t = setTimeout(() => setUndoable(null), 6000)
    return () => clearTimeout(t)
  }, [undoable])

  useEffect(() => {
    const prev = prevKindRef.current
    prevKindRef.current = state.kind
    if (prev === state.kind) return
    if (state.kind === 'locked') {
      buzz(40)
      playSfx('deck-lock')
      const [best] = bestPicks(state.match.deck, state.match.currentPosition, state.match.direction, 1)
      emitFx({
        type: 'lock',
        deck: state.match.deck,
        color: best ? RARITY[best.slot.rarity].solid : '#facc15',
      })
    }
    if (state.kind === 'mismatch') {
      buzz([60, 40, 60])
      playSfx('mismatch')
      emitFx({ type: 'mismatch' })
    }
  }, [state, bestPicks])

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
  if (state.kind === 'empty' || manual) {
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
            <button type="button" onClick={() => setManual(false)} className="h-14 w-full rounded-xl border-2 border-ink bg-white text-sm font-black transition-transform active:scale-95">
              Batal
            </button>
          </ThumbBar>
        ) : (
          <ThumbBar>
            <a
              href={PAGE_PATH.home + window.location.hash}
              onClick={linkClick(() => onPage('home'))}
              className="flex h-14 w-full items-center justify-center rounded-xl border-2 border-ink bg-white text-sm font-black md:hidden"
            >
              Ubah incaran di Beranda
            </a>
          </ThumbBar>
        )}
      </>
    )
  } else if (state.kind === 'narrowing') {
    body = <NarrowingView state={state} count={history.length} last={history[history.length - 1]} onPick={add} onManual={() => setManual(true)} onUndo={undo} />
  } else if (state.kind === 'locked') {
    body = <LockedView state={state} goal={goal} onGoal={setGoal} onConfirm={() => add(state.next.code)} onDifferent={() => setManual(true)} onUndo={undo} />
  } else {
    body = <MismatchView versionLabel={currentVersion.label} history={history} onUndo={undo} onRestartFrom={() => setHistory((h) => h.slice(-1))} />
  }

  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      {introOpen && live && page === 'home' && (
        <ArenaIntro3D version={version} versionLabel={currentVersion.label} items={FEATURED} onDone={finishIntro} />
      )}
      <Scoreboard version={version} state={state} history={history} goal={goal} onGoal={setGoal} onReset={reset} onVersion={onVersion} page={page} onPage={onPage} />
      {!live ? (
        <UnderConstruction version={currentVersion} onVersion={onVersion} />
      ) : page === 'home' ? (
        <div className="flex flex-1 flex-col md:px-6 md:py-6">
          <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col bg-white md:flex-none md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]">
            <Dashboard
              versionLabel={currentVersion.label}
              goal={goal}
              onGoal={setGoal}
              onStart={() => onPage('deck')}
              onPage={onPage}
              startLabel={resumeLabel(state, history.length)}
              onReplayIntro={() => {
                void playIntroAudio(0)
                setIntroOpen(true)
              }}
            />
          </main>
        </div>
      ) : page === 'sequence' ? (
        <SequenceListPage versionLabel={currentVersion.label} state={state} goal={goal} onGoal={setGoal} />
      ) : page === 'collection' ? (
        <CollectionPage versionLabel={currentVersion.label} />
      ) : page === 'faq' ? (
        <FaqPage go={onPage} />
      ) : page === 'about' ? (
        <AboutPage go={onPage} />
      ) : (
        <div className="flex flex-1 flex-col md:px-6 md:py-6">
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:grid md:grid-cols-2 md:items-start md:gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <main className="flex flex-1 flex-col bg-white md:rounded-2xl md:border-2 md:border-ink md:shadow-[5px_5px_0_#161412]">
              {body}
            </main>
            {wide && <SidePanel versionLabel={currentVersion.label} state={state} history={history} goal={goal} onGoal={setGoal} onPage={onPage} />}
          </div>
        </div>
      )}
      {page !== 'deck' && <SiteFooter page={page} go={onPage} />}
      {undoable && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border-2 border-ink bg-ink py-2 pl-4 pr-2 text-sm font-bold text-white shadow-[4px_4px_0_#facc15] md:bottom-6"
        >
          <span>{undoable.length} kartu yang dicatat sudah dihapus.</span>
          <button type="button" onClick={restore} className="h-11 shrink-0 rounded-lg bg-arena px-4 font-black text-ink transition-transform active:scale-95">
            Batalkan
          </button>
        </div>
      )}
    </div>
  )
}

/** Teks tombol di Beranda: lanjutkan catatan yang sudah berjalan, atau mulai baru. */
function resumeLabel(state: TrackerState, count: number) {
  if (count === 0) return 'Mulai catat kartu'
  if (state.kind === 'locked') return `Lanjut catat di Deck ${state.match.deck}`
  return `Lanjut catat kartu (${count} tercatat)`
}

const panel = 'hidden md:sticky md:top-6 rounded-2xl border-2 border-ink bg-white p-5 shadow-[5px_5px_0_#161412] md:block lg:p-6'
const pad3 = (n: number) => String(n).padStart(3, '0')

/** Panel kanan untuk tablet dan desktop. Isinya mengikuti tahap: cara pakai, posisi yang mungkin, atau urutan ke depan. */
function SidePanel({
  versionLabel,
  state,
  history,
  goal,
  onGoal,
  onPage,
}: {
  versionLabel: string
  state: TrackerState
  history: string[]
  goal: Goal
  onGoal: (g: Goal) => void
  onPage: (p: Page) => void
}) {
  const { deckChances } = useEngine()

  if (state.kind === 'locked') {
    const { deck, direction, currentPosition } = state.match
    return (
      <aside className={`${panel} md:max-h-[calc(100dvh-3rem)] md:overflow-y-auto`}>
        <BestPicks deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} onGoal={onGoal} />
        <div className="mt-6 border-t-2 border-stone-200 pt-5">
          <UpcomingList deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} />
        </div>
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
          {deckChances(state.matches).map(({ deck: d, chance }) => {
            const pos = state.matches.filter((m) => m.deck === d).map((m) => `#${pad3(m.currentPosition)}${m.direction === -1 ? ' kebalik' : ''}`)
            return (
              <div
                key={d}
                className={`rounded-xl border-2 p-3 transition-opacity ${pos.length ? 'border-ink bg-arena opacity-100' : 'border-stone-300 bg-stone-100 opacity-45'}`}
              >
                <div className="flex items-baseline justify-between text-sm font-black">
                  Deck {d}
                  <span className="font-mono">{percent(chance)}</span>
                </div>
                <div className="mt-1 font-mono text-xs font-bold leading-relaxed">{pos.length ? pos.join(', ') : 'Tidak cocok'}</div>
              </div>
            )
          })}
        </div>
      </aside>
    )
  }

  return (
    <aside className={`${panel} space-y-5 md:max-h-[calc(100dvh-3rem)] md:overflow-y-auto`}>
      <GoalSummary goal={goal} onClear={() => onGoal(DEFAULT_GOAL)} />
      <a href={PAGE_PATH.home + window.location.hash} onClick={linkClick(() => onPage('home'))} className="flex h-11 items-center justify-center rounded-xl border-2 border-ink bg-white text-sm font-black">
        Ubah incaran di Beranda
      </a>
      <DeckMap goal={goal} onPage={onPage} />
      <HowTo versionLabel={versionLabel} />
    </aside>
  )
}
