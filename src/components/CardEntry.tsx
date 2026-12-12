import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useEngine } from '@/lib/engine'
import { CATEGORY } from '@/lib/look'
import { CardButton } from './CardButton'

const LETTERS = { A: 'ANIMAL', S: 'STRONG', M: 'MIRACLE' } as const
type Tab = 'kode' | 'nama'

interface Props {
  title: string
  hint?: string
  /** Kode kandidat berikutnya; ditaruh paling atas dan diberi tanda. */
  likely?: ReadonlySet<string>
  onPick: (code: string) => void
}

export function CardEntry({ title, hint, likely = new Set(), onPick }: Props) {
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('ak4:tab') === 'nama' ? 'nama' : 'kode'))
  const switched = useRef(false)
  useEffect(() => localStorage.setItem('ak4:tab', tab), [tab])

  return (
    <div className="flex flex-1 flex-col gap-3 p-4">
      <div>
        <h2 className="text-xl font-black leading-tight">{title}</h2>
        {hint && <p className="mt-1 text-sm font-medium text-stone-700">{hint}</p>}
      </div>
      <div role="tablist" aria-label="Cara mencatat kartu" className="grid grid-cols-2 rounded-xl border-2 border-ink bg-white p-1">
        {(['kode', 'nama'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => {
              switched.current = true
              setTab(t)
            }}
            className="relative h-11 rounded-lg text-sm font-black"
          >
            {tab === t && (
              <motion.span layoutId="entry-tab" className="absolute inset-0 rounded-lg bg-ink" transition={{ type: 'spring', bounce: 0.2, duration: 0.35 }} />
            )}
            <span className={`relative ${tab === t ? 'text-arena' : 'text-ink'}`}>{t === 'kode' ? 'Kode kartu' : 'Nama kartu'}</span>
          </button>
        ))}
      </div>
      {tab === 'kode' ? <CodePad likely={likely} onPick={onPick} /> : <NameSearch likely={likely} onPick={onPick} autoFocus={switched.current} />}
    </div>
  )
}

function CodePad({ likely, onPick }: { likely: ReadonlySet<string>; onPick: (code: string) => void }) {
  const { ALL_CARDS, CARDS } = useEngine()
  const codes = useMemo(() => ALL_CARDS.map((c) => c.code), [ALL_CARDS])
  const [buf, setBuf] = useState('')
  const hits = buf ? codes.filter((c) => c.startsWith(buf)).sort((a, b) => Number(likely.has(b)) - Number(likely.has(a))) : []
  const can = (k: string) => k in LETTERS || (buf !== '' && codes.some((c) => c.startsWith(buf + k)))
  const press = (k: string) => setBuf((b) => (k in LETTERS ? k : b + k))

  // Di laptop, kode bisa langsung diketik: huruf, angka, Backspace, Esc, lalu Enter untuk memilih hasil teratas.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toUpperCase()
      if (k === 'BACKSPACE') setBuf((b) => b.slice(0, -1))
      else if (k === 'ESCAPE') setBuf('')
      else if (k === 'ENTER' && !(e.target instanceof HTMLButtonElement) && hits[0]) onPick(hits[0])
      else if (/^[A-Z0-9]$/.test(k) && can(k)) press(k)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const key = (k: string, span = '') => {
    const on = can(k)
    const letter = LETTERS[k as keyof typeof LETTERS]
    return (
      <motion.button
        key={k}
        type="button"
        disabled={!on}
        aria-label={letter ? `${k} (${CATEGORY[letter].label})` : k}
        onClick={() => press(k)}
        whileTap={{ scale: 0.92 }}
        className={`h-14 rounded-xl border-2 font-mono text-xl font-black transition-colors duration-150 disabled:cursor-not-allowed ${span}`}
        style={
          !on
            ? { background: '#F5F5F4', color: '#A8A29E', borderColor: '#E7E5E4' }
            : letter
              ? { background: CATEGORY[letter].color, color: '#fff', borderColor: '#161412' }
              : { background: '#fff', color: '#161412', borderColor: '#161412' }
        }
      >
        {k}
      </motion.button>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-stone-100 px-3 py-2">
        <span className="flex h-9 items-center font-mono text-2xl font-black tracking-[0.25em]" aria-live="polite" aria-label={buf ? `Kode diketik: ${buf}` : 'Belum ada kode'}>
          <AnimatePresence initial={false}>
            {buf.split('').map((ch, i) => (
              <motion.span key={i + ch} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.3 }}>
                {ch}
              </motion.span>
            ))}
          </AnimatePresence>
          <span className="text-stone-400">{'_'.repeat(Math.max(0, 4 - buf.length))}</span>
        </span>
        <span className="text-xs font-bold text-stone-600">{buf ? `${hits.length} cocok` : 'Contoh: M036'}</span>
      </div>

      <div className="flex min-h-[7.5rem] flex-col gap-2">
        {!buf && <p className="text-sm font-medium text-stone-700">Lihat pojok kartu. Ketuk hurufnya dulu (A, S, atau M), lalu angkanya. Tombol abu-abu tidak mungkin dipakai.</p>}
        {hits.slice(0, 2).map((code, i) => (
          <CardButton key={code} index={i} card={CARDS[code]} onPick={onPick} likely={likely.has(code)} />
        ))}
        {hits.length > 2 && <p className="text-xs font-bold text-stone-600">Ada {hits.length - 2} kode lain. Ketuk angka berikutnya.</p>}
      </div>

      <div className="mt-auto grid grid-cols-4 gap-2">
        {key('A')}
        {key('1')}
        {key('2')}
        {key('3')}
        {key('S')}
        {key('4')}
        {key('5')}
        {key('6')}
        {key('M')}
        {key('7')}
        {key('8')}
        {key('9')}
        <button type="button" disabled={!buf} onClick={() => setBuf('')} className="h-14 rounded-xl border-2 border-ink bg-stone-200 text-sm font-black disabled:border-stone-200 disabled:text-stone-400">
          Hapus
        </button>
        {key('0', 'col-span-2')}
        <button type="button" disabled={!buf} onClick={() => setBuf((b) => b.slice(0, -1))} className="h-14 rounded-xl border-2 border-ink bg-stone-200 text-sm font-black disabled:border-stone-200 disabled:text-stone-400">
          Mundur
        </button>
      </div>
    </div>
  )
}

function NameSearch({ likely, onPick, autoFocus }: { likely: ReadonlySet<string>; onPick: (code: string) => void; autoFocus: boolean }) {
  const { CARDS, searchCards } = useEngine()
  const [q, setQ] = useState('')
  const results = q.trim() ? searchCards(q, likely) : [...likely].slice(0, 8).map((c) => CARDS[c]).filter(Boolean)

  return (
    <div className="flex flex-1 flex-col gap-2">
      <input
        type="search"
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && onPick(results[0].code)}
        placeholder="Ketik 2–3 huruf, misalnya pan"
        aria-label="Cari kartu lewat nama atau kode"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        className="h-13 w-full rounded-xl border-2 border-ink bg-white px-4 text-base font-bold placeholder:font-medium placeholder:text-stone-500"
      />
      <p className="text-xs font-bold text-stone-600" aria-live="polite">
        {q.trim()
          ? results.length
            ? 'Salah ketik sedikit tidak apa-apa. Ketuk kartu yang cocok.'
            : `Tidak ada kartu "${q.trim()}". Coba kata lain, atau pakai tab Kode kartu.`
          : likely.size
            ? 'Kartu yang mungkin keluar berikutnya:'
            : 'Bisa nama lengkap, sebagian nama, atau kode.'}
      </p>
      <div className="flex flex-col gap-2">
        {results.map((card, i) => (
          <CardButton key={card.code} index={i} card={card} onPick={onPick} likely={likely.has(card.code)} />
        ))}
      </div>
    </div>
  )
}
