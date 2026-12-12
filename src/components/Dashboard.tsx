import { useState, type ReactNode } from 'react'
import { useEngine, useVersionId } from '@/lib/engine'
import { DEFAULT_GOAL, RARITY_RANK, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import { playSfx } from '@/lib/sound'
import { emitFx } from '@/lib/three/fxBus'
import type { CardRarity } from '@/types/sequence'
import { CardArt, CardButton, RarityTag } from './CardButton'
import { ThumbBar } from './Screens'
import { PrizeCarousel3D } from './three/PrizeCarousel3D'

interface Props {
  versionLabel: string
  goal: Goal
  onGoal: (g: Goal) => void
  /** Pindah ke halaman catat kartu. */
  onStart: () => void
  /** Pindah ke halaman lain (misalnya daftar urutan lengkap). */
  onPage: (p: Page) => void
  /** Teks tombol utama, misalnya saat catatan di mesin sudah berjalan. */
  startLabel?: string
  /** Putar ulang intro sinematik arena 3D. */
  onReplayIntro?: () => void
}

/** Beranda: pilih incaran (boleh dilewati), jelajahi hadiah utama 3D dan isi tiap deck, lalu mulai catat kartu. */
export function Dashboard({ versionLabel, goal, onGoal, onStart, onPage, startLabel = 'Mulai catat kartu', onReplayIntro }: Props) {
  const version = useVersionId()
  const { FEATURED } = useEngine()
  const toggleCard = (code: string) => onGoal(goal.kind === 'card' && goal.code === code ? DEFAULT_GOAL : { kind: 'card', code })

  return (
    <>
      <div className="flex flex-col gap-6 p-4 md:grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start md:gap-8 md:p-6 lg:p-8">
        <div className="flex min-w-0 flex-col gap-6">
          <section>
            <h2 className="text-xl font-black leading-tight lg:text-2xl">Mau dapat kartu apa?</h2>
            <p className="mt-1 text-sm font-medium text-stone-700">Boleh dilewati. Kalau tidak memilih, aplikasi menunjukkan kartu terbaik di mesin yang kamu mainkan.</p>
            <GoalModes goal={goal} onGoal={onGoal} />
          </section>

          <section>
            <div>
              <h3 className="font-black">Hadiah utama 3D</h3>
              <p className="text-xs font-medium text-stone-700">Geser kartu di panggung 3D untuk melihat semua, ketuk kartunya untuk mengincar.</p>
            </div>
            <PrizeCarousel3D
              version={version}
              items={FEATURED}
              selectedCode={goal.kind === 'card' ? goal.code : null}
              onSelect={toggleCard}
              onReplayIntro={onReplayIntro}
            />
          </section>

          <CardSearch onPick={toggleCard} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 md:sticky md:top-6">
          <GoalSummary goal={goal} onClear={() => onGoal(DEFAULT_GOAL)} />
          <DeckMap goal={goal} onPage={onPage} />
          <HowTo versionLabel={versionLabel} />
        </div>
      </div>

      <ThumbBar>
        <button
          type="button"
          onClick={() => {
            emitFx({ type: 'page' })
            onStart()
          }}
          className="h-16 w-full rounded-xl border-2 border-ink bg-go text-lg font-black text-white transition-transform active:scale-[0.97] md:mx-auto md:block md:max-w-md"
        >
          {startLabel}
        </button>
      </ThumbBar>
    </>
  )
}

function GoalModes({ goal, onGoal }: { goal: Goal; onGoal: (g: Goal) => void }) {
  const { AVAILABLE_RARITIES } = useEngine()
  const modes: readonly ('BEST' | CardRarity)[] = ['BEST', ...AVAILABLE_RARITIES]
  return (
    <div className={`mt-3 grid gap-2 ${modes.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'}`} role="group" aria-label="Pilih jenis incaran">
      {modes.map((m) => {
        const on = m === 'BEST' ? goal.kind === 'best' : goal.kind === 'rarity' && goal.rarity === m
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            onClick={() => {
              onGoal(m === 'BEST' ? DEFAULT_GOAL : { kind: 'rarity', rarity: m })
              emitFx({ type: 'pick', color: m === 'BEST' ? '#facc15' : RARITY[m].solid })
            }}
            className={`h-11 rounded-lg border-2 border-ink text-sm font-black transition-colors active:scale-95 ${on ? 'bg-ink text-arena' : 'bg-white'}`}
          >
            {m === 'BEST' ? 'Terbaik' : RARITY[m].short === 'PAK' ? 'PAK' : RARITY[m].label.split(' ')[0]}
          </button>
        )
      })}
    </div>
  )
}

function CardSearch({ onPick }: { onPick: (code: string) => void }) {
  const { searchCards, locate } = useEngine()
  const [q, setQ] = useState('')
  const results = q.trim() ? searchCards(q, new Set(), 4) : []
  return (
    <section>
      <label htmlFor="goal-search" className="font-black">
        Cari kartu lain
      </label>
      <input
        id="goal-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Ketik nama atau kode, misalnya cobra"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        className="mt-2 h-13 w-full rounded-xl border-2 border-ink bg-white px-4 text-base font-bold placeholder:font-medium placeholder:text-stone-500"
      />
      {q.trim() && !results.length && <p className="mt-2 text-xs font-bold text-stone-600">Tidak ada kartu "{q.trim()}". Coba kata lain.</p>}
      <div className="mt-2 flex flex-col gap-2">
        {results.map((card, i) => {
          const spots = locate(card.code)
          return (
            <CardButton
              key={card.code}
              index={i}
              card={card}
              onPick={(code) => {
                onPick(code)
                playSfx('coin-plus')
                emitFx({ type: 'coin', color: RARITY[card.rarity].solid })
                setQ('')
              }}
              note={spots.length === 1 ? `Ada di Deck ${spots[0].deck} nomor ${spots[0].position}` : `Ada di ${spots.length} tempat`}
            />
          )
        })}
      </div>
    </section>
  )
}

export function GoalSummary({ goal, onClear }: { goal: Goal; onClear: () => void }) {
  const { CARDS, goalDecks, locate } = useEngine()
  const decks = [...goalDecks(goal)].join(', ')
  let text: ReactNode
  if (goal.kind === 'best') {
    text = 'Incaranmu: kartu terbaik di mesin ini. Setelah 2 kartu dicatat, aplikasi tahu mesinmu Deck apa dan menampilkan kartu terbaiknya dalam 3D.'
  } else if (goal.kind === 'card' && CARDS[goal.code]) {
    const card = CARDS[goal.code]
    const spots = locate(goal.code)
    text = (
      <>
        Incaranmu: <span className="font-black">{card.name}</span> ({RARITY[card.rarity].label}).{' '}
        {spots.length === 1 ? `Kartu ini hanya ada di Deck ${spots[0].deck} nomor ${spots[0].position}.` : `Kartu ini ada di Deck ${decks}.`} Catat 2 kartu dari mesin
        untuk tahu mesinmu Deck apa.
      </>
    )
  } else if (goal.kind === 'rarity') {
    text = (
      <>
        Incaranmu: kartu <span className="font-black">{RARITY[goal.rarity].label}</span> terdekat. Kartu ini ada di Deck {decks}.
      </>
    )
  } else {
    text = 'Incaranmu: kartu terbaik di mesin ini.'
  }
  return (
    <section className="rounded-xl border-2 border-ink bg-arena p-3 text-sm font-medium leading-relaxed">
      <div className="flex items-start gap-3">
        {goal.kind === 'card' && CARDS[goal.code] && (
          <CardArt card={CARDS[goal.code]} className="h-14 w-10 rounded-md border-2 border-ink object-cover" />
        )}
        <p className="min-w-0 flex-1">{text}</p>
      </div>
      {goal.kind !== 'best' && (
        <button type="button" onClick={onClear} className="mt-2 h-11 rounded-lg border-2 border-ink bg-white px-3 text-xs font-black transition-transform active:scale-95">
          Hapus incaran
        </button>
      )}
    </section>
  )
}

/** Hadiah utama di tiap deck. Deck yang punya incaranmu ditandai. */
export function DeckMap({ goal, onPage }: { goal: Goal; onPage?: (p: Page) => void }) {
  const { DECK_IDS, SEQUENCE_LENGTH, FEATURED, goalDecks } = useEngine()
  const wanted = goal.kind === 'best' ? null : goalDecks(goal)
  return (
    <section>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h3 className="font-black">Isi tiap deck</h3>
          <p className="text-xs font-medium text-stone-700">Saat satu deck habis, mesin isi ulang berurutan dari Deck A ke B, C, D, lalu kembali ke A.</p>
        </div>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {DECK_IDS.map((deck) => {
          const prizes = FEATURED.filter((f) => f.spots.some((s) => s.deck === deck)).sort((a, b) => RARITY_RANK[b.card.rarity] - RARITY_RANK[a.card.rarity])
          const on = wanted?.has(deck)
          return (
            <li
              key={deck}
              className={`rounded-xl border-2 p-2.5 transition-all duration-200 ${
                on ? 'scale-[1.02] border-ink bg-arena shadow-[3px_3px_0_#161412]' : wanted ? 'border-ink bg-white opacity-55' : 'border-ink bg-white'
              }`}
            >
              <div className="text-sm font-black">
                {on && '★ '}Deck {deck}
              </div>
              <ul className="mt-1.5 space-y-1.5">
                {prizes.map((f) => (
                  <li key={f.card.code} className="flex items-center gap-1.5 text-xs font-bold">
                    <CardArt card={f.card} className="h-8 w-6 rounded border border-ink object-cover" />
                    <RarityTag rarity={f.card.rarity} />
                    <span className="min-w-0 truncate">{f.card.name}</span>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {onPage && (
        <a
          href={PAGE_PATH.sequence + window.location.hash}
          onClick={linkClick(() => onPage('sequence'))}
          className="mt-3 flex h-11 items-center justify-center rounded-xl border-2 border-ink bg-white px-4 text-sm font-black hover:bg-arena"
        >
          Lihat daftar lengkap {SEQUENCE_LENGTH} kartu per deck
        </a>
      )}
    </section>
  )
}

export function HowTo({ versionLabel }: { versionLabel: string }) {
  const { SEQUENCE_LENGTH } = useEngine()
  return (
    <details className="rounded-xl border-2 border-ink bg-white p-3">
      <summary className="flex min-h-11 cursor-pointer items-center font-black">Cara pakai</summary>
      <ol className="mt-2 space-y-3">
        {[
          ['Catat kartu pertama', 'Ketik kode di pojok kartu (misalnya M036) atau cari namanya.'],
          ['Catat kartu kedua', `Pilih dari daftar kartu yang mungkin keluar. Biasanya posisi mesin langsung ketahuan, paling lama di kartu keempat. Urutan yang kebalik (${SEQUENCE_LENGTH} ke 1) dan isi ulang antar deck dikenali sendiri.`],
          ['Ikuti mesinnya', 'Lihat kartu terbaik di deck itu, kartu yang akan keluar, dan berapa koin lagi sampai incaranmu. Ketuk Sesuai setiap kali tebakannya benar.'],
        ].map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-arena text-sm font-black">{i + 1}</span>
            <span>
              <span className="block text-sm font-black">{title}</span>
              <span className="block text-sm font-medium leading-relaxed text-stone-700">{body}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t border-stone-200 pt-3 text-xs font-medium text-stone-600">
        Data dari daftar urutan {versionLabel}: Deck A sampai D, {SEQUENCE_LENGTH} kartu per deck (siklus isi ulang A → B → C → D → A). Proyek penggemar, tidak berafiliasi dengan Bandai Namco.
      </p>
    </details>
  )
}
