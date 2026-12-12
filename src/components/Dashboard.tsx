import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { ART } from '@/lib/art'
import { useEngine } from '@/lib/engine'
import { DEFAULT_GOAL, RARITY_RANK, type Goal } from '@/lib/goal'
import { RARITY } from '@/lib/look'
import type { Card } from '@/lib/predictor'
import { PAGE_PATH, linkClick, type Page } from '@/lib/route'
import type { CardRarity } from '@/types/sequence'
import { CardButton, RarityTag } from './CardButton'
import { ThumbBar } from './Screens'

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
}

/** Beranda: pilih incaran (boleh dilewati), lihat hadiah utama dan isi tiap deck, lalu mulai catat kartu. */
export function Dashboard({ versionLabel, goal, onGoal, onStart, onPage, startLabel = 'Mulai catat kartu' }: Props) {
  const { FEATURED } = useEngine()
  const prizes = useRef<HTMLUListElement>(null)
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
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 className="font-black">Hadiah utama</h3>
                <p className="text-xs font-medium text-stone-700">Geser untuk melihat semua, ketuk kartunya untuk mengincar.</p>
              </div>
              <div className="hidden shrink-0 gap-2 md:flex">
                {([-1, 1] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    aria-label={dir === -1 ? 'Geser ke kiri' : 'Geser ke kanan'}
                    onClick={() => prizes.current?.scrollBy({ left: dir * 360, behavior: 'smooth' })}
                    className="flex size-11 items-center justify-center rounded-xl border-2 border-ink bg-white text-xl font-black hover:bg-arena"
                  >
                    <span aria-hidden>{dir === -1 ? '‹' : '›'}</span>
                  </button>
                ))}
              </div>
            </div>
            <ul ref={prizes} className="-mx-4 mt-2 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 pt-3 md:mx-0 md:scroll-px-1 md:px-1" style={{ perspective: 900 }}>
              {FEATURED.map((f, i) => (
                <li key={f.card.code} className="shrink-0 snap-start">
                  <PrizeCard card={f.card} spots={f.spots} index={i} selected={goal.kind === 'card' && goal.code === f.card.code} onPick={() => toggleCard(f.card.code)} />
                </li>
              ))}
            </ul>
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
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onStart}
          className="h-16 w-full rounded-xl border-2 border-ink bg-go text-lg font-black text-white md:mx-auto md:block md:max-w-md"
        >
          {startLabel}
        </motion.button>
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
            onClick={() => onGoal(m === 'BEST' ? DEFAULT_GOAL : { kind: 'rarity', rarity: m })}
            className={`h-11 rounded-lg border-2 border-ink text-sm font-black ${on ? 'bg-ink text-arena' : 'bg-white'}`}
          >
            {m === 'BEST' ? 'Terbaik' : RARITY[m].short === 'PAK' ? 'PAK' : RARITY[m].label.split(' ')[0]}
          </button>
        )
      })}
    </div>
  )
}

/** Kartu hadiah yang miring mengikuti jari atau mouse, dengan kilau yang ikut bergerak. */
function PrizeCard({ card, spots, index, selected, onPick }: { card: Card; spots: { deck: string; position: number }[]; index: number; selected: boolean; onPick: () => void }) {
  const still = useReducedMotion()
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const gx = useMotionValue(30)
  const gy = useMotionValue(20)
  const rotateX = useSpring(rx, { stiffness: 220, damping: 20 })
  const rotateY = useSpring(ry, { stiffness: 220, damping: 20 })
  const shine = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgb(255 255 255 / 0.6), transparent 55%)`
  const r = RARITY[card.rarity]
  const art = ART[card.code]

  const tilt = (e: PointerEvent<HTMLButtonElement>) => {
    if (still) return
    const box = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - box.left) / box.width
    const py = (e.clientY - box.top) / box.height
    ry.set((px - 0.5) * 26)
    rx.set((0.5 - py) * 26)
    gx.set(px * 100)
    gy.set(py * 100)
  }
  const rest = () => {
    rx.set(0)
    ry.set(0)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotateY: -25 }}
      animate={still ? { opacity: 1, y: 0, rotateY: 0 } : { opacity: 1, y: [0, -6, 0], rotateY: 0 }}
      transition={{
        opacity: { delay: index * 0.06, duration: 0.3 },
        rotateY: { delay: index * 0.06, type: 'spring', bounce: 0.3 },
        y: still ? { delay: index * 0.06 } : { delay: index * 0.3, duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
      }}
    >
      <motion.button
        type="button"
        aria-pressed={selected}
        aria-label={`${card.name}, ${r.label}, ${spots.map((s) => `Deck ${s.deck} nomor ${s.position}`).join(', ')}`}
        onClick={onPick}
        onPointerMove={tilt}
        onPointerLeave={rest}
        onPointerCancel={rest}
        whileTap={{ scale: 0.96 }}
        animate={{ scale: selected ? 1.04 : 1 }}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d', background: `linear-gradient(160deg, ${r.soft} 0%, ${r.solid} 150%)` }}
        className={`relative flex h-60 w-40 flex-col overflow-hidden rounded-2xl border-[3px] border-ink text-left md:w-44 ${selected ? 'shadow-[6px_6px_0_#facc15]' : 'shadow-[5px_5px_0_#161412]'}`}
      >
        <span className="pointer-events-none absolute inset-0 opacity-25" style={{ backgroundImage: `repeating-linear-gradient(-45deg, ${r.solid} 0 2px, transparent 2px 12px)` }} />
        <span className="relative flex items-center justify-between p-2">
          <RarityTag rarity={card.rarity} />
          <span className="font-mono text-xs font-black" style={{ color: r.ink }}>
            {card.code}
          </span>
        </span>
        <span className="relative flex flex-1 items-center justify-center" style={{ transform: 'translateZ(40px)' }}>
          {art ? (
            <img src={art} alt="" className="h-full max-h-32 w-auto object-contain drop-shadow-[0_8px_8px_rgb(0_0_0/0.35)]" />
          ) : (
            <span className="font-mono text-6xl font-black leading-none drop-shadow-[3px_3px_0_#fff]" style={{ color: r.solid }} aria-hidden>
              {initials(card.name)}
            </span>
          )}
        </span>
        <span className="relative border-t-[3px] border-ink bg-white p-2" style={{ transform: 'translateZ(20px)' }}>
          <span className="block truncate text-sm font-black">{card.name}</span>
          <span className="block font-mono text-[11px] font-bold text-stone-600">{spots.map((s) => `Deck ${s.deck} · #${s.position}`).join(', ')}</span>
        </span>
        {selected && (
          <motion.span
            initial={{ scale: 1.8, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: -8 }}
            transition={{ type: 'spring', bounce: 0.5, duration: 0.4 }}
            className="absolute right-2 top-10 rounded-md border-2 border-ink bg-ink px-1.5 py-0.5 text-[11px] font-black text-arena"
          >
            DIINCAR
          </motion.span>
        )}
        <motion.span className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: shine }} />
      </motion.button>
    </motion.div>
  )
}

const initials = (name: string) =>
  name
    .split(/[\s,]+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')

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
    text = 'Incaranmu: kartu terbaik di mesin ini. Setelah 2 kartu dicatat, aplikasi tahu mesinmu Deck apa dan menunjukkan kartu terbaiknya.'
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
    <motion.section key={JSON.stringify(goal)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border-2 border-ink bg-arena p-3 text-sm font-medium leading-relaxed">
      <p>{text}</p>
      {goal.kind !== 'best' && (
        <button type="button" onClick={onClear} className="mt-2 h-11 rounded-lg border-2 border-ink bg-white px-3 text-xs font-black">
          Hapus incaran
        </button>
      )}
    </motion.section>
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
          <p className="text-xs font-medium text-stone-700">Tiap mesin memakai salah satu deck. Kartu paling langka di tiap deck berbeda.</p>
        </div>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {DECK_IDS.map((deck) => {
          const prizes = FEATURED.filter((f) => f.spots.some((s) => s.deck === deck)).sort((a, b) => RARITY_RANK[b.card.rarity] - RARITY_RANK[a.card.rarity])
          const on = wanted?.has(deck)
          return (
            <motion.li
              key={deck}
              animate={{ opacity: wanted && !on ? 0.5 : 1, scale: on ? 1.02 : 1 }}
              className={`rounded-xl border-2 p-2.5 ${on ? 'border-ink bg-arena shadow-[3px_3px_0_#161412]' : 'border-ink bg-white'}`}
            >
              <div className="text-sm font-black">
                {on && '★ '}Deck {deck}
              </div>
              <ul className="mt-1 space-y-1">
                {prizes.map((f) => (
                  <li key={f.card.code} className="flex items-center gap-1.5 text-xs font-bold">
                    <RarityTag rarity={f.card.rarity} />
                    <span className="min-w-0 truncate">{f.card.name}</span>
                  </li>
                ))}
              </ul>
            </motion.li>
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
          ['Catat kartu kedua', `Pilih dari daftar kartu yang mungkin keluar. Biasanya posisi mesin langsung ketahuan, paling lama di kartu keempat. Urutan yang kebalik (${SEQUENCE_LENGTH} ke 1) dikenali sendiri.`],
          ['Ikuti mesinnya', 'Lihat kartu yang akan keluar dan berapa koin lagi sampai incaranmu. Ketuk Sesuai setiap kali tebakannya benar.'],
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
        Data dari daftar urutan {versionLabel}: Deck A sampai D, {SEQUENCE_LENGTH} kartu per deck. Proyek penggemar, tidak berafiliasi dengan Bandai Namco.
      </p>
    </details>
  )
}
