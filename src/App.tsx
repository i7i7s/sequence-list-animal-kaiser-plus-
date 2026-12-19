import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { EngineProvider, useEngine } from '@/lib/engine'
import { readFieldLog } from '@/lib/fieldLog'
import { percent, type TrackerState } from '@/lib/predictor'
import { RARITY, buzz } from '@/lib/look'
import { DEFAULT_GOAL, type Goal } from '@/lib/goal'
import { VelvetConsoleLayout } from '@/components/VelvetConsoleLayout'
import { Scoreboard } from '@/components/Scoreboard'
import { CardEntry } from '@/components/CardEntry'
import { LockedView, MismatchView, NarrowingView, ThumbBar } from '@/components/Screens'
import { UpcomingList } from '@/components/UpcomingList'
import { BestPicks } from '@/components/BestPicks'
import { Dashboard, DeckMap, GoalSummary, HowTo } from '@/components/Dashboard'
import { RecommendedDecksPage } from '@/components/RecommendedDecksPage'
import { FieldLoggerView } from '@/components/FieldLoggerView'
import { SequenceListPage } from '@/components/SequenceListPage'
import { CollectionPage } from '@/components/CollectionPage'
import { AboutPage, FaqPage, SiteFooter } from '@/components/InfoPages'
import { ArcadeFxOverlay3D } from '@/components/three/ArcadeFxOverlay3D'
import { hasSeenIntro, markIntroSeen, useSettings } from '@/lib/settings'
import { playIntroAudio, playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import { useThemeMode, type ThemeMode } from '@/lib/theme'
import { hasSequenceData, storagePrefix, useVersion, versionById, type VersionId } from '@/lib/version'
import { useWakeLock } from '@/lib/wakeLock'
import { PAGE_PATH, linkClick, usePage, type Page } from '@/lib/route'

const LazyArenaIntro3D = lazy(() =>
  import('@/components/three/ArenaIntro3D').then((m) => ({ default: m.ArenaIntro3D })),
)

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
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Abaikan pada mode privat ketat
    }
  }, [key, value])
  return [value, setValue] as const
}

/** Lebar tablet ke atas: panel kanan tampil di halaman catat kartu ber-sequence. */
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
  const { theme, toggleTheme } = useThemeMode()

  return (
    <EngineProvider version={version}>
      <ArcadeFxOverlay3D />
      {/* key={version} memisahkan state dan kunci localStorage antar versi tanpa saling menimpa. */}
      <AppShell
        key={version}
        version={version}
        onVersion={setVersion}
        page={page}
        onPage={goPage}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </EngineProvider>
  )
}

const INTRO_SEEN_KEY = 'ak:intro-seen'

function AppShell({
  version,
  onVersion,
  page,
  onPage,
  theme,
  onToggleTheme,
}: {
  version: VersionId
  onVersion: (v: VersionId) => void
  page: Page
  onPage: (p: Page) => void
  theme: ThemeMode
  onToggleTheme: () => void
}) {
  const { CARDS, FEATURED, resolve, isGoal, bestPicks } = useEngine()
  const { effectiveReducedMotion } = useSettings()
  const prefix = storagePrefix(version)
  const currentVersion = versionById(version)
  const hasSeq = hasSequenceData(version)
  const fieldLogCount = useMemo(() => {
    if (hasSeq) return 0
    const fl = readFieldLog(version)
    return fl.machines[fl.activeMachine].length
  }, [hasSeq, version, page])

  const isHistory = (v: unknown): v is string[] => Array.isArray(v) && v.every((c) => typeof c === 'string' && c in CARDS)

  const [history, setHistory] = useStored<string[]>(`${prefix}:history`, [], isHistory)
  const [goal, setGoal] = useStored<Goal>(`${prefix}:goal`, DEFAULT_GOAL, isGoal)
  const wide = useWide()
  const [manual, setManual] = useState(false)
  const [undoable, setUndoable] = useState<string[] | null>(null)
  const [introOpen, setIntroOpen] = useState(() => {
    if (!hasSeq || page !== 'home' || effectiveReducedMotion) return false
    try {
      if (hasSeenIntro() || sessionStorage.getItem(INTRO_SEEN_KEY) === '1') return false
      const saved: unknown = JSON.parse(localStorage.getItem(`${prefix}:history`) ?? '[]')
      if (Array.isArray(saved) && saved.length > 0) return false
    } catch {
      // Abaikan jika storage tidak bisa dibaca
    }
    return true
  })
  const state = useMemo<TrackerState>(() => (hasSeq ? resolve(history) : { kind: 'empty' }), [hasSeq, resolve, history])
  const prevKindRef = useRef<TrackerState['kind']>(state.kind)

  const finishIntro = () => {
    setIntroOpen(false)
    markIntroSeen()
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1')
    } catch {
      // Abaikan pada mode privat ketat
    }
  }

  useWakeLock(page === 'deck' && (!hasSeq || history.length > 0))

  // Tawaran membatalkan Ulang hilang sendiri setelah beberapa detik.
  useEffect(() => {
    if (!undoable) return
    const t = setTimeout(() => setUndoable(null), 6000)
    return () => clearTimeout(t)
  }, [undoable])

  useEffect(() => {
    if (!hasSeq) return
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
        color: best ? RARITY[best.slot.rarity].solid : '#f59e0b',
      })
    }
    if (state.kind === 'mismatch') {
      buzz([60, 40, 60])
      playSfx('mismatch')
      emitFx({ type: 'mismatch' })
    }
  }, [hasSeq, state, bestPicks])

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

  let trackerBody: React.ReactNode
  if (state.kind === 'empty' || manual) {
    const likely = state.kind === 'narrowing' ? new Set(state.candidates.map((c) => c.card.code)) : undefined
    trackerBody = (
      <>
        <CardEntry
          title={manual ? 'Kartu apa yang benar-benar keluar?' : 'Kartu pertama apa?'}
          hint={manual ? 'Cari lewat kode atau nama. Posisi akan dihitung ulang.' : 'Pilih cara yang paling gampang: kode di pojok kartu atau namanya.'}
          likely={likely}
          onPick={add}
        />
        {manual ? (
          <ThumbBar>
            <button
              type="button"
              onClick={() => setManual(false)}
              className="vc-dock-surface min-h-12 w-full rounded-xl px-4 text-sm font-extrabold transition-transform active:scale-95"
            >
              Batal
            </button>
          </ThumbBar>
        ) : (
          <ThumbBar>
            <a
              href={PAGE_PATH.home + window.location.hash}
              onClick={linkClick(() => onPage('home'))}
              className="vc-dock-surface flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-extrabold md:hidden"
            >
              Ubah incaran di Beranda
            </a>
          </ThumbBar>
        )}
      </>
    )
  } else if (state.kind === 'narrowing') {
    trackerBody = <NarrowingView state={state} count={history.length} last={history[history.length - 1]} onPick={add} onManual={() => setManual(true)} onUndo={undo} />
  } else if (state.kind === 'locked') {
    trackerBody = <LockedView state={state} goal={goal} onGoal={setGoal} onConfirm={() => add(state.next.code)} onDifferent={() => setManual(true)} onUndo={undo} />
  } else {
    trackerBody = <MismatchView versionLabel={currentVersion.label} history={history} onUndo={undo} onRestartFrom={() => setHistory((h) => h.slice(-1))} />
  }

  return (
    <>
      {introOpen && hasSeq && page === 'home' && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-[#190608]" />}>
          <LazyArenaIntro3D version={version} versionLabel={currentVersion.label} items={FEATURED} onDone={finishIntro} />
        </Suspense>
      )}

      <VelvetConsoleLayout
        version={version}
        onVersion={onVersion}
        page={page}
        onPage={onPage}
        state={state}
        history={history}
        goal={goal}
        onGoal={setGoal}
        onReset={reset}
        fieldLogCount={fieldLogCount}
        theme={theme}
        onToggleTheme={onToggleTheme}
        footer={page !== 'deck' ? <SiteFooter page={page} go={onPage} /> : undefined}
      >
        {page === 'home' ? (
          <Dashboard
            versionLabel={currentVersion.label}
            goal={goal}
            onGoal={setGoal}
            onStart={() => onPage('deck')}
            onPage={onPage}
            state={state}
            introActive={introOpen}
            startLabel={resumeLabel(hasSeq, state, history.length)}
            onReplayIntro={
              hasSeq
                ? () => {
                    void playIntroAudio(0)
                    setIntroOpen(true)
                  }
                : undefined
            }
          />
        ) : page === 'decks' ? (
          <RecommendedDecksPage
            version={version}
            versionLabel={currentVersion.label}
            goal={goal}
            onGoal={setGoal}
            onVersion={onVersion}
            onPage={onPage}
          />
        ) : page === 'sequence' ? (
          <SequenceListPage
            versionLabel={currentVersion.label}
            state={state}
            goal={goal}
            onGoal={setGoal}
            onVersion={onVersion}
            onPage={onPage}
          />
        ) : page === 'collection' ? (
          <CollectionPage versionLabel={currentVersion.label} onPage={onPage} />
        ) : page === 'faq' ? (
          <FaqPage go={onPage} />
        ) : page === 'about' ? (
          <AboutPage go={onPage} />
        ) : hasSeq ? (
          <div className="space-y-3 sm:space-y-4">
            <Scoreboard
              version={version}
              state={state}
              history={history}
              goal={goal}
              onGoal={setGoal}
              onReset={reset}
              onVersion={onVersion}
              page={page}
              onPage={onPage}
            />
            <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="vc-card-surface flex flex-col overflow-hidden rounded-2xl">
                {trackerBody}
              </div>
              {wide && (
                <SidePanel
                  versionLabel={currentVersion.label}
                  state={state}
                  history={history}
                  goal={goal}
                  onGoal={setGoal}
                  onPage={onPage}
                />
              )}
            </div>
          </div>
        ) : (
          <FieldLoggerView
            version={version}
            versionLabel={currentVersion.label}
            onVersion={onVersion}
            onPage={onPage}
          />
        )}
      </VelvetConsoleLayout>

      {undoable && (
        <div
          role="status"
          className="vc-stat-surface fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl py-2.5 pl-4 pr-2.5 text-sm font-bold shadow-2xl lg:bottom-6"
        >
          <span>{undoable.length} kartu yang dicatat sudah dihapus.</span>
          <button
            type="button"
            onClick={restore}
            className="min-h-11 shrink-0 rounded-xl px-4 font-extrabold transition-transform active:scale-95"
            style={{ background: 'var(--vc-cream)', color: 'var(--vc-cream-ink)' }}
          >
            Batalkan
          </button>
        </div>
      )}
    </>
  )
}

/** Teks tombol di Beranda: lanjutkan catatan sequence atau buka pencatat lapangan untuk versi non-sequence. */
function resumeLabel(hasSeq: boolean, state: TrackerState, count: number) {
  if (!hasSeq) return 'Buka log kartu lapangan'
  if (count === 0) return 'Mulai catat kartu'
  if (state.kind === 'locked') return `Lanjut catat di Deck ${state.match.deck}`
  return `Lanjut catat kartu (${count} tercatat)`
}

const sidePanelCls = 'vc-card-surface hidden md:sticky md:top-4 rounded-2xl p-5 md:block lg:p-6'
const pad3 = (n: number) => String(n).padStart(3, '0')

/** Panel kanan untuk tablet dan desktop pada mode sequence 4x150. */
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
      <aside className={`${sidePanelCls} md:max-h-[calc(100dvh-3rem)] md:overflow-y-auto`}>
        <BestPicks deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} onGoal={onGoal} />
        <div className="mt-6 border-t pt-5" style={{ borderColor: 'var(--vc-border)' }}>
          <UpcomingList deck={deck} currentPosition={currentPosition} direction={direction} goal={goal} />
        </div>
      </aside>
    )
  }

  if (state.kind === 'narrowing') {
    return (
      <aside className={sidePanelCls}>
        <h2 className="vc-font-display text-lg font-extrabold lg:text-xl">Posisi yang masih mungkin</h2>
        <p className="mt-1 text-sm font-medium" style={{ color: 'var(--vc-text-muted)' }}>
          Dari {history.length} kartu yang dicatat, ada {state.matches.length} posisi yang cocok. Satu kartu lagi biasanya cukup untuk mengunci.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {deckChances(state.matches).map(({ deck: d, chance }) => {
            const pos = state.matches.filter((m) => m.deck === d).map((m) => `#${pad3(m.currentPosition)}${m.direction === -1 ? ' kebalik' : ''}`)
            return (
              <div
                key={d}
                className={`rounded-xl border p-3 transition-opacity ${pos.length ? 'vc-dock-surface opacity-100' : 'opacity-45'}`}
                style={{ borderColor: 'var(--vc-border)' }}
              >
                <div className="flex items-baseline justify-between text-sm font-extrabold">
                  Deck {d}
                  <span className="font-mono">{percent(chance)}</span>
                </div>
                <div className="mt-1 font-mono text-xs font-bold leading-relaxed" style={{ color: 'var(--vc-text-muted)' }}>
                  {pos.length ? pos.join(', ') : 'Tidak cocok'}
                </div>
              </div>
            )
          })}
        </div>
      </aside>
    )
  }

  return (
    <aside className={`${sidePanelCls} space-y-5 md:max-h-[calc(100dvh-3rem)] md:overflow-y-auto`}>
      <GoalSummary goal={goal} onClear={() => onGoal(DEFAULT_GOAL)} />
      <a
        href={PAGE_PATH.home + window.location.hash}
        onClick={linkClick(() => onPage('home'))}
        className="vc-dock-surface flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-extrabold"
      >
        Ubah incaran di Beranda
      </a>
      <DeckMap goal={goal} onPage={onPage} />
      <HowTo versionLabel={versionLabel} />
    </aside>
  )
}
