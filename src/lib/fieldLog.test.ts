import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MACHINE_SLOTS,
  appendFieldDrop,
  clearMachineDrops,
  computeFieldTelemetry,
  createInitialFieldLogState,
  fieldLogStorageKey,
  formatFieldSequenceChain,
  formatFieldSequenceText,
  markCardOwnedInStorage,
  ownedStorageKey,
  readFieldLog,
  restoreMachineDrops,
  serializeFieldLogJson,
  setActiveMachine,
  setAutoMarkOwned,
  undoFieldDrop,
  writeFieldLog,
} from '@/lib/fieldLog'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
  }
}

describe('fieldLog non-sequence drop logger engine', () => {
  it('memetakan kunci penyimpanan per versi dengan benar (ak5:field-log, ak1:field-log, ake8:field-log, ake8dx:field-log)', () => {
    expect(fieldLogStorageKey('v5')).toBe('ak5:field-log')
    expect(fieldLogStorageKey('v1')).toBe('ak1:field-log')
    expect(fieldLogStorageKey('c6')).toBe('akc6:field-log')
    expect(fieldLogStorageKey('e8')).toBe('ake8:field-log')
    expect(fieldLogStorageKey('e8dx')).toBe('ake8dx:field-log')
    expect(ownedStorageKey('v5')).toBe('ak5:owned')
    expect(MACHINE_SLOTS).toEqual(['A', 'B', 'C', 'D'])
  })

  it('memisahkan urutan keluar antar 4 mesin (Mesin A..D) dan mendukung Undo 1 ketuk serta Hapus/Restore', () => {
    let state = createInitialFieldLogState('v5')
    expect(state.autoMarkOwned).toBe(true)
    expect(state.activeMachine).toBe('A')

    state = appendFieldDrop(state, {
      code: 'a001',
      name: 'Lion',
      category: 'ANIMAL',
      rarity: 'NORMAL',
    })
    state = appendFieldDrop(state, {
      code: 's048',
      name: "Zeus' Insignia",
      category: 'STRONG',
      rarity: 'GOLD',
    })

    state = setActiveMachine(state, 'B')
    state = appendFieldDrop(state, {
      code: 'V5-A99',
      name: 'Singapore Apex Lion',
      category: 'ANIMAL',
      rarity: 'ULTRA',
      gtp: 'P',
    })

    expect(state.machines.A).toHaveLength(2)
    expect(state.machines.A[0].order).toBe(1)
    expect(state.machines.A[0].code).toBe('A001')
    expect(state.machines.A[1].order).toBe(2)
    expect(state.machines.A[1].code).toBe('S048')

    expect(state.machines.B).toHaveLength(1)
    expect(state.machines.B[0].code).toBe('V5-A99')

    // Undo pada Mesin A tidak menyentuh Mesin B
    state = undoFieldDrop(state, 'A')
    expect(state.machines.A).toHaveLength(1)
    expect(state.machines.B).toHaveLength(1)

    // Clear dan Restore
    const backupB = state.machines.B
    state = clearMachineDrops(state, 'B')
    expect(state.machines.B).toHaveLength(0)

    state = restoreMachineDrops(state, backupB, 'B')
    expect(state.machines.B).toHaveLength(1)
    expect(state.machines.B[0].order).toBe(1)
  })

  it('menghitung jarak koin sejak kartu Gold atau Ultra terakhir secara akurat', () => {
    let state = createInitialFieldLogState('v5')
    expect(computeFieldTelemetry(state.machines.A).coinsSinceGoldOrUltra).toBeNull()

    state = appendFieldDrop(state, {
      code: 'A010',
      name: 'Gray Wolf',
      category: 'ANIMAL',
      rarity: 'NORMAL',
    })
    expect(computeFieldTelemetry(state.machines.A).coinsSinceGoldOrUltra).toBeNull()

    // Kartu ke-2 adalah GOLD -> jarak = 0 koin
    state = appendFieldDrop(state, {
      code: 'M001',
      name: 'Crashing Moon',
      category: 'MIRACLE',
      rarity: 'GOLD',
    })
    const afterGold = computeFieldTelemetry(state.machines.A)
    expect(afterGold.coinsSinceGoldOrUltra).toBe(0)
    expect(afterGold.lastGoldOrUltra?.code).toBe('M001')
    expect(afterGold.highRareCount).toBe(1)

    // Tambah 3 kartu non-Gold/Ultra -> jarak = 3 koin
    state = appendFieldDrop(state, {
      code: 'S012',
      name: 'Pure Soul',
      category: 'STRONG',
      rarity: 'NORMAL',
    })
    state = appendFieldDrop(state, {
      code: 'A060',
      name: 'Praying Mantis',
      category: 'ANIMAL',
      rarity: 'SILVER',
    })
    state = appendFieldDrop(state, {
      code: 'M032',
      name: 'Fissure',
      category: 'MIRACLE',
      rarity: 'BRONZE',
    })

    const gapThree = computeFieldTelemetry(state.machines.A)
    expect(gapThree.totalCoins).toBe(5)
    expect(gapThree.coinsSinceGoldOrUltra).toBe(3)
    expect(gapThree.coinsSinceAnyRare).toBe(0)
    expect(gapThree.anyRareCount).toBe(3)

    // Kartu ke-6 adalah ULTRA -> jarak kembali menjadi 0
    state = appendFieldDrop(state, {
      code: 'A061',
      name: 'Siegfried',
      category: 'ANIMAL',
      rarity: 'ULTRA',
    })
    const afterUltra = computeFieldTelemetry(state.machines.A)
    expect(afterUltra.coinsSinceGoldOrUltra).toBe(0)
    expect(afterUltra.lastGoldOrUltra?.code).toBe('A061')
    expect(afterUltra.highRareCount).toBe(2)
  })

  it('menyimpan ke localStorage, menandai kartu ke Koleksi, serta mengekspor Teks #001 -> #002 dan JSON', () => {
    const storage = createMemoryStorage()
    let state = createInitialFieldLogState('v5')
    state = setAutoMarkOwned(state, true)
    state = appendFieldDrop(state, {
      id: 'd1',
      code: 'V5-A01',
      name: 'Changi Lion',
      category: 'ANIMAL',
      rarity: 'GOLD',
      loggedAt: '2026-12-17T10:00:00.000Z',
    })
    state = appendFieldDrop(state, {
      id: 'd2',
      code: 'S039',
      name: "King's Insignia",
      category: 'STRONG',
      rarity: 'SILVER',
      loggedAt: '2026-12-17T10:02:00.000Z',
    })

    writeFieldLog(state, storage)
    markCardOwnedInStorage('v5', 'V5-A01', storage)
    markCardOwnedInStorage('v5', 'S039', storage)
    markCardOwnedInStorage('v5', 'V5-A01', storage) // duplikat diabaikan

    const reloaded = readFieldLog('v5', storage)
    expect(reloaded.machines.A).toHaveLength(2)
    expect(JSON.parse(storage.getItem('ak5:owned')!)).toEqual(['V5-A01', 'S039'])

    const chain = formatFieldSequenceChain(reloaded.machines.A)
    expect(chain).toBe('#001 V5-A01 -> #002 S039')

    const textReport = formatFieldSequenceText('v5', 'A', reloaded.machines.A)
    expect(textReport).toContain('AK+ Ver. 5 SG (Mesin A)')
    expect(textReport).toContain('#001 V5-A01 -> #002 S039')
    expect(textReport).toContain('1 koin sejak V5-A01 (GOLD)')
    expect(textReport.includes(String.fromCharCode(0x2014))).toBe(false)

    const jsonReport = serializeFieldLogJson(reloaded)
    const parsed = JSON.parse(jsonReport) as {
      version: string
      telemetryByMachine: { A: { totalCoins: number; coinsSinceGoldOrUltra: number } }
    }
    expect(parsed.version).toBe('v5')
    expect(parsed.telemetryByMachine.A.totalCoins).toBe(2)
    expect(parsed.telemetryByMachine.A.coinsSinceGoldOrUltra).toBe(1)
  })

  it('memastikan seluruh 7 berkas modul rekomendasi deck dan log lapangan bebas em dash dan frase terlarang', () => {
    const ownedFiles = [
      'src/data/recommendedDecks.ts',
      'src/lib/deckBuilder.ts',
      'src/lib/deckBuilder.test.ts',
      'src/lib/fieldLog.ts',
      'src/lib/fieldLog.test.ts',
      'src/components/RecommendedDecksPage.tsx',
      'src/components/FieldLoggerView.tsx',
    ]

    const emDash = String.fromCharCode(0x2014)
    const bannedArchive = ['goods', 'archive'].join(' ')
    const bannedDeadEnd = ['sedang', 'dibangun'].join(' ')

    for (const rel of ownedFiles) {
      const content = readFileSync(resolve(process.cwd(), rel), 'utf8')
      expect(content.includes(emDash), `Karakter em dash ditemukan pada ${rel}`).toBe(false)
      expect(
        content.toLowerCase().includes(bannedArchive),
        `Istilah terlarang ditemukan pada ${rel}`,
      ).toBe(false)
      expect(
        content.toLowerCase().includes(bannedDeadEnd),
        `Frase halaman buntu ditemukan pada ${rel}`,
      ).toBe(false)
    }
  })
})
