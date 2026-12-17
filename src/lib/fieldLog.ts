import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GtpType, MiracleType } from '@/data/recommendedDecks'
import { storagePrefix, versionById, type VersionId } from '@/lib/version'
import type { CardCategory, CardRarity } from '@/types/sequence'

export type MachineSlotId = 'A' | 'B' | 'C' | 'D'

export const MACHINE_SLOTS: readonly MachineSlotId[] = ['A', 'B', 'C', 'D']

export interface FieldDropEntry {
  readonly id: string
  readonly order: number
  readonly code: string
  readonly name: string
  readonly category: CardCategory
  readonly rarity: CardRarity
  readonly gtp?: GtpType
  readonly miracleType?: MiracleType
  readonly loggedAt: string
}

export interface FieldLogState {
  readonly version: VersionId
  readonly activeMachine: MachineSlotId
  readonly autoMarkOwned: boolean
  readonly machines: Readonly<Record<MachineSlotId, readonly FieldDropEntry[]>>
}

export interface FieldDropInput {
  readonly id?: string
  readonly code: string
  readonly name: string
  readonly category: CardCategory
  readonly rarity?: CardRarity
  readonly gtp?: GtpType
  readonly miracleType?: MiracleType
  readonly loggedAt?: string
}

export interface FieldTelemetry {
  readonly totalCoins: number
  readonly coinsSinceGoldOrUltra: number | null
  readonly lastGoldOrUltra: FieldDropEntry | null
  readonly coinsSinceAnyRare: number | null
  readonly highRareCount: number
  readonly anyRareCount: number
  readonly byRarity: Readonly<Record<CardRarity, number>>
  readonly byCategory: Readonly<Record<CardCategory, number>>
}

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>
type StorageReadWrite = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): Storage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined
}

const pad3 = (n: number) => String(n).padStart(3, '0')

export function fieldLogStorageKey(version: VersionId): string {
  return `${storagePrefix(version)}:field-log`
}

export function ownedStorageKey(version: VersionId): string {
  return `${storagePrefix(version)}:owned`
}

export function createInitialFieldLogState(version: VersionId): FieldLogState {
  return {
    version,
    activeMachine: 'A',
    autoMarkOwned: true,
    machines: {
      A: [],
      B: [],
      C: [],
      D: [],
    },
  }
}

function isMachineSlotId(v: unknown): v is MachineSlotId {
  return v === 'A' || v === 'B' || v === 'C' || v === 'D'
}

function isCategory(v: unknown): v is CardCategory {
  return v === 'ANIMAL' || v === 'STRONG' || v === 'MIRACLE'
}

function isRarity(v: unknown): v is CardRarity {
  return (
    v === 'ULTRA' ||
    v === 'GOLD' ||
    v === 'ILLUSTRATION' ||
    v === 'SILVER' ||
    v === 'BRONZE' ||
    v === 'NORMAL'
  )
}

function sanitizeEntries(raw: unknown): FieldDropEntry[] {
  if (!Array.isArray(raw)) return []
  const out: FieldDropEntry[] = []
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue
    const e = item as Record<string, unknown>
    if (typeof e.code !== 'string' || typeof e.name !== 'string' || !isCategory(e.category)) {
      continue
    }
    const rarity: CardRarity = isRarity(e.rarity) ? e.rarity : 'NORMAL'
    const gtp: GtpType | undefined =
      e.gtp === 'G' || e.gtp === 'T' || e.gtp === 'P' ? e.gtp : undefined
    const miracleType: MiracleType | undefined =
      e.miracleType === 'Multi' || e.miracleType === 'Heavy' || e.miracleType === 'Speed'
        ? e.miracleType
        : undefined
    out.push({
      id: typeof e.id === 'string' ? e.id : `drop-${out.length + 1}`,
      order: out.length + 1,
      code: e.code.trim().toUpperCase(),
      name: e.name.trim(),
      category: e.category,
      rarity,
      gtp,
      miracleType,
      loggedAt: typeof e.loggedAt === 'string' ? e.loggedAt : new Date(0).toISOString(),
    })
  }
  return out
}

/** Membaca status catatan lapangan satu versi dari localStorage dengan validasi aman. */
export function readFieldLog(version: VersionId, storage?: StorageReader): FieldLogState {
  const store = storage ?? defaultStorage()
  const fallback = createInitialFieldLogState(version)
  if (!store) return fallback

  try {
    const raw: unknown = JSON.parse(store.getItem(fieldLogStorageKey(version)) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return fallback
    const obj = raw as Record<string, unknown>
    const machinesRaw =
      typeof obj.machines === 'object' && obj.machines !== null
        ? (obj.machines as Record<string, unknown>)
        : {}

    return {
      version,
      activeMachine: isMachineSlotId(obj.activeMachine) ? obj.activeMachine : 'A',
      autoMarkOwned: typeof obj.autoMarkOwned === 'boolean' ? obj.autoMarkOwned : true,
      machines: {
        A: sanitizeEntries(machinesRaw.A),
        B: sanitizeEntries(machinesRaw.B),
        C: sanitizeEntries(machinesRaw.C),
        D: sanitizeEntries(machinesRaw.D),
      },
    }
  } catch {
    return fallback
  }
}

/** Menyimpan status catatan lapangan ke localStorage (${storagePrefix(version)}:field-log). */
export function writeFieldLog(state: FieldLogState, storage?: StorageWriter): void {
  const store = storage ?? defaultStorage()
  if (!store) return
  try {
    store.setItem(fieldLogStorageKey(state.version), JSON.stringify(state))
  } catch {
    // Abaikan bila mode privat menolak tulis
  }
}

/** Menandai satu kode kartu ke dalam binder koleksi (${storagePrefix(version)}:owned). */
export function markCardOwnedInStorage(
  version: VersionId,
  code: string,
  storage?: StorageReadWrite,
): string[] {
  const store = storage ?? defaultStorage()
  const cleanCode = code.trim().toUpperCase()
  if (!cleanCode) return []
  if (!store) return [cleanCode]

  let current: string[] = []
  try {
    const raw: unknown = JSON.parse(store.getItem(ownedStorageKey(version)) ?? '[]')
    if (Array.isArray(raw)) {
      current = raw.filter((c): c is string => typeof c === 'string')
    }
  } catch {
    current = []
  }

  if (!current.includes(cleanCode)) {
    current = [...current, cleanCode]
    try {
      store.setItem(ownedStorageKey(version), JSON.stringify(current))
    } catch {
      // Abaikan bila penyimpanan penuh
    }
  }
  return current
}

/** Menambahkan satu kartu yang baru keluar ke mesin aktif. */
export function appendFieldDrop(
  state: FieldLogState,
  input: FieldDropInput,
  machine: MachineSlotId = state.activeMachine,
): FieldLogState {
  const currentList = state.machines[machine]
  const nextOrder = currentList.length + 1
  const cleanCode = input.code.trim().toUpperCase()
  const cleanName = input.name.trim()

  const entry: FieldDropEntry = {
    id: input.id ?? `drop-${Date.now()}-${nextOrder}-${Math.random().toString(36).slice(2, 6)}`,
    order: nextOrder,
    code: cleanCode,
    name: cleanName,
    category: input.category,
    rarity: input.rarity ?? 'NORMAL',
    gtp: input.gtp,
    miracleType: input.miracleType,
    loggedAt: input.loggedAt ?? new Date().toISOString(),
  }

  return {
    ...state,
    machines: {
      ...state.machines,
      [machine]: [...currentList, entry],
    },
  }
}

/** Membatalkan satu kartu terakhir pada mesin aktif (Undo 1 ketuk). */
export function undoFieldDrop(
  state: FieldLogState,
  machine: MachineSlotId = state.activeMachine,
): FieldLogState {
  const currentList = state.machines[machine]
  if (currentList.length === 0) return state
  return {
    ...state,
    machines: {
      ...state.machines,
      [machine]: currentList.slice(0, -1),
    },
  }
}

/** Mengosongkan sesi urutan kartu pada satu mesin tertentu. */
export function clearMachineDrops(
  state: FieldLogState,
  machine: MachineSlotId = state.activeMachine,
): FieldLogState {
  return {
    ...state,
    machines: {
      ...state.machines,
      [machine]: [],
    },
  }
}

/** Mengembalikan daftar kartu mesin tertentu (dipakai saat membatalkan tombol Hapus sesi). */
export function restoreMachineDrops(
  state: FieldLogState,
  entries: readonly FieldDropEntry[],
  machine: MachineSlotId = state.activeMachine,
): FieldLogState {
  return {
    ...state,
    machines: {
      ...state.machines,
      [machine]: entries.map((e, idx) => ({ ...e, order: idx + 1 })),
    },
  }
}

export function setActiveMachine(state: FieldLogState, machine: MachineSlotId): FieldLogState {
  if (state.activeMachine === machine) return state
  return { ...state, activeMachine: machine }
}

export function setAutoMarkOwned(state: FieldLogState, enabled: boolean): FieldLogState {
  if (state.autoMarkOwned === enabled) return state
  return { ...state, autoMarkOwned: enabled }
}

/** Menghitung telemetri koin langsung, termasuk jarak koin sejak kartu Gold atau Ultra terakhir. */
export function computeFieldTelemetry(entries: readonly FieldDropEntry[]): FieldTelemetry {
  const byRarity: Record<CardRarity, number> = {
    ULTRA: 0,
    GOLD: 0,
    ILLUSTRATION: 0,
    SILVER: 0,
    BRONZE: 0,
    NORMAL: 0,
  }
  const byCategory: Record<CardCategory, number> = {
    ANIMAL: 0,
    STRONG: 0,
    MIRACLE: 0,
  }

  let lastHighIdx = -1
  let lastAnyRareIdx = -1

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    byRarity[e.rarity]++
    byCategory[e.category]++
    if (e.rarity === 'ULTRA' || e.rarity === 'GOLD') {
      lastHighIdx = i
    }
    if (e.rarity !== 'NORMAL') {
      lastAnyRareIdx = i
    }
  }

  const totalCoins = entries.length
  const coinsSinceGoldOrUltra = lastHighIdx === -1 ? null : totalCoins - 1 - lastHighIdx
  const lastGoldOrUltra = lastHighIdx === -1 ? null : entries[lastHighIdx]
  const coinsSinceAnyRare = lastAnyRareIdx === -1 ? null : totalCoins - 1 - lastAnyRareIdx

  return {
    totalCoins,
    coinsSinceGoldOrUltra,
    lastGoldOrUltra,
    coinsSinceAnyRare,
    highRareCount: byRarity.ULTRA + byRarity.GOLD,
    anyRareCount: totalCoins - byRarity.NORMAL,
    byRarity,
    byCategory,
  }
}

/** Merangkai rantai ringkas #001 -> #002 -> #003 untuk pratinjau cepat. */
export function formatFieldSequenceChain(entries: readonly FieldDropEntry[]): string {
  if (entries.length === 0) return 'Belum ada kartu tercatat'
  return entries.map((e) => `#${pad3(e.order)} ${e.code}`).join(' -> ')
}

/** Menyusun laporan teks urutan kartu lapangan siap salin untuk pemetaan komunitas (misalnya V5 Singapura). */
export function formatFieldSequenceText(
  version: VersionId,
  machine: MachineSlotId,
  entries: readonly FieldDropEntry[],
): string {
  const info = versionById(version)
  const telemetry = computeFieldTelemetry(entries)
  const gapLine =
    telemetry.coinsSinceGoldOrUltra === null
      ? 'Belum keluar Gold/Ultra di sesi ini'
      : `${telemetry.coinsSinceGoldOrUltra} koin sejak ${telemetry.lastGoldOrUltra?.code} (${telemetry.lastGoldOrUltra?.rarity})`

  const header = [
    `Catatan Urutan Lapangan ${info.label} (Mesin ${machine})`,
    `Total koin tercatat: ${telemetry.totalCoins} | Gold/Ultra: ${telemetry.highRareCount} | Jarak Gold/Ultra: ${gapLine}`,
    `Rantai singkat: ${formatFieldSequenceChain(entries)}`,
    'Daftar lengkap:',
  ]

  const lines =
    entries.length === 0
      ? ['(Kosong)']
      : entries.map((e) => {
          const tag = e.rarity !== 'NORMAL' ? ` [${e.rarity}]` : ''
          return `#${pad3(e.order)} ${e.code} ${e.name} (${e.category})${tag}`
        })

  return [...header, ...lines].join('\n')
}

/** Menghasilkan berkas JSON terstruktur dari seluruh 4 mesin pada versi aktif. */
export function serializeFieldLogJson(state: FieldLogState): string {
  const info = versionById(state.version)
  const payload = {
    schema: 'animal-kaiser-field-log-v1',
    exportedAt: new Date().toISOString(),
    version: state.version,
    versionLabel: info.label,
    activeMachine: state.activeMachine,
    telemetryByMachine: {
      A: computeFieldTelemetry(state.machines.A),
      B: computeFieldTelemetry(state.machines.B),
      C: computeFieldTelemetry(state.machines.C),
      D: computeFieldTelemetry(state.machines.D),
    },
    machines: state.machines,
  }
  return JSON.stringify(payload, null, 2)
}

/** Hook React pengelola Mode Catat Tanpa Sequence untuk satu versi tertentu. */
export function useFieldLog(
  version: VersionId,
  options?: { onAutoOwn?: (code: string) => void },
) {
  const [state, setState] = useState<FieldLogState>(() => readFieldLog(version))

  useEffect(() => {
    setState(readFieldLog(version))
  }, [version])

  useEffect(() => {
    writeFieldLog(state)
  }, [state])

  const activeEntries = state.machines[state.activeMachine]
  const telemetry = useMemo(() => computeFieldTelemetry(activeEntries), [activeEntries])

  const logDrop = useCallback(
    (input: FieldDropInput) => {
      const cleanCode = input.code.trim().toUpperCase()
      setState((prev) => {
        const next = appendFieldDrop(prev, { ...input, code: cleanCode })
        if (prev.autoMarkOwned && cleanCode) {
          markCardOwnedInStorage(version, cleanCode)
        }
        return next
      })
      if (state.autoMarkOwned && cleanCode) {
        options?.onAutoOwn?.(cleanCode)
      }
    },
    [version, state.autoMarkOwned, options],
  )

  const undo = useCallback(() => {
    setState((prev) => undoFieldDrop(prev))
  }, [])

  const clearActive = useCallback(() => {
    const snapshot = state.machines[state.activeMachine]
    setState((prev) => clearMachineDrops(prev))
    return snapshot
  }, [state.machines, state.activeMachine])

  const restoreActive = useCallback((entries: readonly FieldDropEntry[]) => {
    setState((prev) => restoreMachineDrops(prev, entries))
  }, [])

  const switchMachine = useCallback((machine: MachineSlotId) => {
    setState((prev) => setActiveMachine(prev, machine))
  }, [])

  const toggleAutoOwn = useCallback((enabled?: boolean) => {
    setState((prev) => setAutoMarkOwned(prev, enabled ?? !prev.autoMarkOwned))
  }, [])

  return {
    state,
    activeMachine: state.activeMachine,
    activeEntries,
    autoMarkOwned: state.autoMarkOwned,
    telemetry,
    logDrop,
    undo,
    clearActive,
    restoreActive,
    switchMachine,
    toggleAutoOwn,
  }
}
