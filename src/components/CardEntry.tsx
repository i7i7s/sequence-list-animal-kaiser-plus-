import { useEffect, useMemo, useRef, useState } from 'react'
import { useEngine } from '@/lib/engine'
import { CATEGORY } from '@/lib/look'
import { emitFx } from '@/lib/three/fxBus'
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
  const [tab, setTab] = useState<Tab>(() => {
    try {
      return localStorage.getItem('ak4:tab') === 'nama' ? 'nama' : 'kode'
    } catch {
      return 'kode'
    }
  })
  const switched = useRef(false)
  useEffect(() => {
    try {
      localStorage.setItem('ak4:tab', tab)
    } catch {
      // Abaikan pada mode privat ketat
    }
  }, [tab])

  const pickWithFx = (code: string) => {
    emitFx({ type: 'pick' })
    onPick(code)
  }

  return (
    <div className="flex flex-1 flex-col gap-3 p-3.5 sm:gap-3.5 sm:p-5">
      <div>
        <h2 className="vc-font-display text-lg font-bold leading-tight text-[var(--vc-text)] sm:text-2xl">{title}</h2>
        {hint && <p className="mt-1 hidden text-sm font-medium text-[var(--vc-text-muted)] sm:block">{hint}</p>}
      </div>
      <div role="tablist" aria-label="Cara mencatat kartu" className="vc-dock-surface grid grid-cols-2 gap-1.5 rounded-[14px] p-1">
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
            className={`relative min-h-11 rounded-[10px] text-sm font-extrabold transition-colors ${
              tab === t
                ? 'bg-[var(--vc-coral)] text-[var(--vc-coral-ink)] shadow-xs'
                : 'text-[var(--vc-text-muted)] hover:bg-[var(--vc-surface-soft)] hover:text-[var(--vc-text)]'
            }`}
          >
            {t === 'kode' ? 'Kode kartu' : 'Nama kartu'}
          </button>
        ))}
      </div>
      {tab === 'kode' ? <CodePad likely={likely} onPick={pickWithFx} /> : <NameSearch likely={likely} onPick={pickWithFx} autoFocus={switched.current} />}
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
      <button
        key={k}
        type="button"
        disabled={!on}
        aria-label={letter ? `${k} (${CATEGORY[letter].label})` : k}
        onClick={() => press(k)}
        className={`h-14 rounded-[12px] border font-mono text-xl font-black transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
          letter
            ? 'border-white/25 text-white shadow-xs'
            : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-gold)]'
        } ${span}`}
        style={letter ? { background: CATEGORY[letter].color } : undefined}
      >
        {k}
      </button>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="vc-dock-surface flex items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5">
        <span
          className="flex h-9 items-center font-mono text-2xl font-black tracking-[0.25em] text-[var(--vc-text)]"
          aria-live="polite"
          aria-label={buf ? `Kode diketik: ${buf}` : 'Belum ada kode'}
        >
          {buf.split('').map((ch, i) => (
            <span key={i + ch}>{ch}</span>
          ))}
          <span className="text-[var(--vc-text-muted)]/45">{'_'.repeat(Math.max(0, 4 - buf.length))}</span>
        </span>
        <span className="text-xs font-bold text-[var(--vc-text-muted)]">{buf ? `${hits.length} cocok` : 'Contoh: M036'}</span>
      </div>

      <div className="flex min-h-[7.5rem] flex-col gap-2">
        {!buf && (
          <p className="text-sm font-medium leading-relaxed text-[var(--vc-text-muted)]">
            Lihat pojok kartu. Ketuk hurufnya dulu (A, S, atau M), lalu angkanya. Tombol redup tidak mungkin dipakai di versi ini.
          </p>
        )}
        {hits.slice(0, 2).map((code, i) => (
          <CardButton key={code} index={i} card={CARDS[code]} onPick={onPick} likely={likely.has(code)} />
        ))}
        {hits.length > 2 && <p className="text-xs font-bold text-[var(--vc-text-muted)]">Ada {hits.length - 2} kode lain. Ketuk angka berikutnya.</p>}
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
        <button
          type="button"
          disabled={!buf}
          onClick={() => setBuf('')}
          className="h-14 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-sm font-extrabold text-[var(--vc-text)] transition-transform active:scale-95 disabled:opacity-35"
        >
          Hapus
        </button>
        {key('0', 'col-span-2')}
        <button
          type="button"
          disabled={!buf}
          onClick={() => setBuf((b) => b.slice(0, -1))}
          className="h-14 rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] text-sm font-extrabold text-[var(--vc-text)] transition-transform active:scale-95 disabled:opacity-35"
        >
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
    <div className="flex flex-1 flex-col gap-2.5">
      <label htmlFor="vc-card-name-search" className="sr-only">
        Cari kartu lewat nama atau kode
      </label>
      <input
        id="vc-card-name-search"
        type="search"
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && onPick(results[0].code)}
        placeholder="Ketik 2 atau 3 huruf, misalnya leo atau cobra"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        className="h-13 w-full rounded-[12px] border border-[var(--vc-border)] bg-[var(--vc-shell-deep)] px-4 text-base font-bold text-[var(--vc-text)] placeholder:font-medium placeholder:text-[var(--vc-text-muted)]/70"
      />
      <p className="text-xs font-bold text-[var(--vc-text-muted)]" aria-live="polite">
        {q.trim()
          ? results.length
            ? 'Salah ketik sedikit tidak masalah. Ketuk kartu yang cocok.'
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
