// Statistik cetak asli kartu Animal Kaiser Plus+ Ver. 1 sampai Ver. 4, dibaca langsung dari
// pindaian resmi Bandai Namco (bandainamco-am.co.jp/am/vg/akplus/cardlist/).
// Fokus G-T-P hewan = slot jurus khas berbingkai kuning yang paling kuat.

export type Gtp = 'G' | 'T' | 'P'
export type Match = 'Multi' | 'Heavy' | 'Speed'
export type StrongAura = 'Shining Aura' | 'Burning Aura' | 'Defense Aura' | 'Miracle Aura'

export interface AnimalStat {
  readonly gtp: Gtp
  readonly match: Match
  readonly str: number
  readonly hp: number
  readonly move?: string
}

export interface StrongStat {
  readonly g: number
  readonly t: number
  readonly p: number
  readonly gtp: Gtp
  readonly aura?: StrongAura
}

export interface MiracleStat {
  readonly match: Match
  readonly power: number
  readonly effect: string
}

const a = (gtp: Gtp, match: Match, str: number, hp: number, move?: string): AnimalStat => ({ gtp, match, str, hp, move })

export const ANIMAL_STATS: Readonly<Record<string, AnimalStat>> = {
  A001: a('G', 'Multi', 7000, 7000, 'Royal Fang'),
  A002: a('P', 'Heavy', 6500, 7500, 'Ground Mogul'),
  A003: a('T', 'Speed', 7500, 6500, 'Emperor Phoenix'),
  A004: a('P', 'Heavy', 5500, 7000, 'Aurora Cutter'),
  A005: a('G', 'Speed', 6000, 6500, 'Deep Rolling'),
  A006: a('P', 'Multi', 6500, 6000, 'Heavy Crush'),
  A007: a('G', 'Multi', 5000, 5500, 'Brave Fang'),
  A007E: a('G', 'Multi', 7000, 7000, 'Griffining Attack'),
  A008: a('P', 'Heavy', 4500, 6000, 'Holy Earth'),
  A009: a('G', 'Speed', 5500, 5000, 'Cyclostorm'),
  A010: a('T', 'Speed', 5000, 5500, 'Wolf Driver'),
  A011: a('G', 'Multi', 5500, 5000, 'Hourengan'),
  A012: a('T', 'Heavy', 4500, 6000, 'Zero 4 Spin Attack'),
  A013: a('G', 'Speed', 3500, 3000, 'Crash Burst'),
  A014: a('G', 'Speed', 3500, 3500, 'Stream Drill'),
  A015: a('G', 'Heavy', 3500, 4000, 'Dark Phantom'),
  A016: a('T', 'Speed', 4000, 3500, 'Ring Blast'),
  A017: a('T', 'Speed', 3000, 3500, 'Hunter Wheel'),
  A018: a('T', 'Multi', 3500, 4000, 'Rolling Yo-Yo'),
  A019: a('P', 'Multi', 3000, 4500, 'Gekko Haganeissen'),
  A020: a('P', 'Heavy', 3500, 5000),
  A021: a('T', 'Multi', 3500, 4000, 'Evil Swamp'),
  A022: a('T', 'Multi', 3000, 4000, 'Danger Shark'),
  A023: a('G', 'Speed', 3000, 3500, 'Kanda Burst'),
  A024: a('G', 'Multi', 4000, 4500, 'Devil Tornado'),
  A025: a('T', 'Speed', 4000, 3500, 'Shuriken Blade'),
  A026: a('G', 'Speed', 4000, 4500, 'Needle Feathers'),
  A027: a('T', 'Speed', 4500, 4000),
  A028: a('P', 'Multi', 4000, 3500, 'Crazy Noise'),
  A029: a('P', 'Speed', 3500, 3000, 'Serpent Phantasm'),
  A030: a('G', 'Multi', 8000, 6000, "Hunter's Edge"),
  A031: a('P', 'Heavy', 5000, 7500, 'Megaton Slugger'),
  A032: a('P', 'Heavy', 4000, 6500, 'Rock Buster'),
  A033: a('G', 'Multi', 4500, 3500, 'Over Hughug'),
  A034: a('T', 'Multi', 4500, 4500, 'Dokkan Pressure'),
  A035: a('T', 'Speed', 5000, 3500, 'Sky Derringer'),
  A036: a('T', 'Heavy', 4000, 5000, 'Gigant Spike'),
  A037: a('T', 'Heavy', 7000, 6500, 'Antares Points'),
  A038: a('T', 'Speed', 4500, 4000, 'Scorpion Blow'),
  A039: a('T', 'Speed', 4000, 3500, 'Coro-smash'),
  A040: a('T', 'Heavy', 5500, 7000, 'Kaba Stream Attack'),
  A041: a('T', 'Multi', 4500, 4000, 'Kabaty Fang'),
  A042: a('P', 'Heavy', 3500, 5000, 'Onarer Attack'),
  A043: a('T', 'Speed', 5000, 5500, 'Tiger Spinner'),
  A044: a('P', 'Heavy', 5500, 5000, 'Union Ring'),
  A045: a('P', 'Heavy', 4500, 6000, 'Gesso'),
  A046: a('P', 'Speed', 5500, 3500, 'Terrible Spear'),
  A047: a('P', 'Multi', 4000, 3500, 'Crazy Noise'),
  A048: a('P', 'Speed', 3500, 3000, 'Serpent Phantasm'),
  A053: a('P', 'Heavy', 7000, 7000, 'Kong Bomber'),
  A054: a('T', 'Multi', 5500, 5000, 'Ape Muscle'),
  A055: a('G', 'Multi', 4000, 4000, 'Utan Soccer'),
  A056: a('T', 'Heavy', 5500, 6500, 'Hanging Death'),
  A057: a('T', 'Speed', 4000, 4500, 'Rock Dosoon'),
  A058: a('T', 'Heavy', 3500, 5500, 'Max Blow'),
  A059: a('P', 'Heavy', 3000, 4500),
  A060: a('T', 'Multi', 4500, 3000, 'Scramble Cutter'),
  A061: a('T', 'Speed', 8000, 7000, 'Split Blaster'),
  A062: a('P', 'Heavy', 6500, 7000, 'Death Venom'),
  A063: a('T', 'Multi', 6000, 6500, 'Hot Rod Dead'),
  A064: a('T', 'Speed', 6500, 4000, 'Mantis Arts'),
  A065: a('P', 'Speed', 5000, 4000, 'Ninpo Taibokugiri'),
  A066: a('G', 'Heavy', 3500, 4500, 'Dark Phantom'),
  A067: a('P', 'Speed', 5000, 4000, 'Aztecan Rock'),
  A068: a('T', 'Speed', 3000, 4000, 'Coburn Gyorai'),
  A069: a('T', 'Multi', 3000, 5000, 'Issue Mikazukigeri'),
}

const s = (g: number, t: number, p: number, gtp: Gtp, aura?: StrongAura): StrongStat => ({ g, t, p, gtp, aura })

export const STRONG_STATS: Readonly<Record<string, StrongStat>> = {
  S001E: s(4, 2, 2, 'G', 'Shining Aura'),
  S002: s(2, 5, 2, 'T', 'Shining Aura'),
  S003: s(2, 2, 5, 'P', 'Defense Aura'),
  S004: s(5, 1, 2, 'G', 'Defense Aura'),
  S005: s(2, 5, 1, 'T', 'Defense Aura'),
  S006: s(1, 2, 5, 'P', 'Shining Aura'),
  S007: s(3, 1, 1, 'G', 'Burning Aura'),
  S008: s(1, 1, 4, 'P'),
  S009: s(3, 2, 1, 'G', 'Shining Aura'),
  S011: s(4, 2, 2, 'G'),
  S012: s(5, 1, 1, 'G'),
  S013: s(1, 3, 1, 'T', 'Shining Aura'),
  S014: s(1, 4, 1, 'T'),
  S015: s(1, 3, 2, 'T'),
  S016: s(1, 2, 3, 'P', 'Shining Aura'),
  S017: s(2, 4, 2, 'T'),
  S018: s(1, 5, 1, 'T'),
  S019: s(1, 3, 4, 'P'),
  S020: s(4, 1, 1, 'G'),
  S021: s(2, 3, 1, 'T', 'Defense Aura'),
  S022: s(2, 1, 3, 'P'),
  S023: s(2, 2, 4, 'P'),
  S024: s(1, 1, 5, 'P'),
  S026: s(2, 1, 2, 'G'),
  S028: s(2, 2, 2, 'P'),
  S029: s(3, 3, 3, 'G'),
  S030: s(2, 5, 2, 'T', 'Defense Aura'),
  S031: s(3, 1, 5, 'P', 'Shining Aura'),
  S032: s(4, 1, 4, 'P', 'Shining Aura'),
  S033: s(2, 2, 2, 'G', 'Defense Aura'),
  S034: s(4, 1, 1, 'G', 'Shining Aura'),
  S035: s(1, 4, 3, 'T'),
  S036: s(3, 2, 1, 'G', 'Defense Aura'),
  S037: s(5, 1, 3, 'G', 'Burning Aura'),
  S038: s(2, 4, 2, 'T', 'Defense Aura'),
  S039: s(5, 2, 1, 'G', 'Burning Aura'),
  S040: s(2, 1, 5, 'P', 'Burning Aura'),
  S041: s(4, 1, 3, 'G'),
  S042: s(3, 1, 4, 'P'),
  S043: s(3, 1, 2, 'G', 'Burning Aura'),
  S044: s(2, 2, 1, 'G', 'Burning Aura'),
  S045: s(1, 2, 2, 'T', 'Burning Aura'),
  S046: s(1, 3, 5, 'P', 'Miracle Aura'),
  S047E: s(4, 4, 4, 'T', 'Burning Aura'),
  S048: s(1, 5, 2, 'T', 'Burning Aura'),
  S049: s(2, 2, 3, 'P', 'Miracle Aura'),
  S050: s(2, 1, 2, 'G', 'Defense Aura'),
  S051: s(4, 1, 1, 'G', 'Miracle Aura'),
  S052: s(1, 4, 1, 'T', 'Miracle Aura'),
  S053: s(1, 1, 4, 'P', 'Miracle Aura'),
}

const m = (match: Match, power: number, effect: string): MiracleStat => ({ match, power, effect })

/** Kunci `versi/kode` karena tipe Match dan efek Miracle bisa berubah antar cetakan. */
export const MIRACLE_STATS: Readonly<Record<string, MiracleStat>> = {
  'v1/M015': m('Speed', 4500, 'All Big'),
  'v2/M023': m('Speed', 4500, 'All Miracle'),
  'v3/M047': m('Speed', 4500, 'All Doubling'),
  'v4/M001': m('Speed', 4500, 'All T'),
  'v1/M002': m('Multi', 4000, 'All Doubling'),
  'v2/M024': m('Multi', 4000, 'Lucky Break'),
  'v1/M003': m('Heavy', 3600, 'All Big'),
  'v2/M025': m('Heavy', 3600, 'Lucky Chance'),
  'v3/M048': m('Heavy', 3600, 'T Guard'),
  'v4/M017': m('Heavy', 3600, 'All P'),
  'v1/M004': m('Speed', 3600, 'All T'),
  'v2/M026': m('Speed', 3600, 'Lucky Chance'),
  'v3/M049': m('Speed', 3600, 'T Guard'),
  'v4/M018': m('Speed', 3600, 'All G'),
  'v2/M046E': m('Multi', 4500, 'Slot Jammer'),
  'v3/M046': m('Multi', 4500, 'All Big'),
  'v4/M022': m('Heavy', 4500, 'All G'),
  'v3/M045': m('Multi', 4500, 'Resurrection'),
  'v4/M045': m('Multi', 4500, 'Resurrection'),
  'v1/M019': m('Heavy', 3600, 'All Miracle'),
  'v2/M027': m('Heavy', 3600, 'Lucky Break'),
  'v3/M050': m('Heavy', 3600, 'Slot Jammer'),
  'v4/M050': m('Heavy', 3600, 'Slot Jammer'),
  'v1/M020': m('Heavy', 3200, 'Mystery Miracle'),
  'v2/M039': m('Heavy', 3200, 'Mystery Miracle'),
  'v3/M039': m('Heavy', 3200, 'Mystery Miracle'),
  'v4/M039': m('Heavy', 3200, 'Mystery Miracle'),
  'v1/M021': m('Heavy', 3300, 'Mystery Miracle'),
  'v2/M040': m('Heavy', 3300, 'Mystery Miracle'),
  'v3/M040': m('Heavy', 3300, 'Mystery Miracle'),
  'v4/M040': m('Heavy', 3300, 'Mystery Miracle'),
  'v2/M028': m('Speed', 3600, 'All P'),
  'v3/M051': m('Speed', 3600, 'Lucky Break'),
  'v4/M051': m('Speed', 3600, 'Lucky Break'),
  'v3/M052': m('Heavy', 3500, 'Mystery Miracle'),
  'v4/M052': m('Heavy', 3500, 'Mystery Miracle'),
  'v3/M053': m('Speed', 3100, 'T Guard'),
  'v4/M053': m('Multi', 3100, 'T Guard'),
  'v4/M054': m('Speed', 3600, 'G Guard'),
  'v1/M013': m('Speed', 3300, 'Mystery Miracle'),
  'v2/M037': m('Speed', 3300, 'Mystery Miracle'),
  'v3/M037': m('Speed', 3300, 'Mystery Miracle'),
  'v1/M005': m('Multi', 3000, 'Mystery Miracle'),
  'v1/M006': m('Multi', 3200, 'Mystery Miracle'),
  'v2/M030': m('Multi', 3200, 'Mystery Miracle'),
  'v1/M007': m('Multi', 3400, 'Mystery Miracle'),
  'v2/M031': m('Multi', 3400, 'Mystery Miracle'),
  'v3/M031': m('Multi', 3400, 'Mystery Miracle'),
  'v4/M031': m('Multi', 3400, 'Mystery Miracle'),
  'v2/M029': m('Multi', 3200, 'Mystery Miracle'),
  'v3/M029': m('Multi', 3200, 'Mystery Miracle'),
  'v4/M029': m('Multi', 3200, 'Mystery Miracle'),
  'v1/M008': m('Speed', 3100, 'Mystery Miracle'),
  'v2/M032': m('Speed', 3100, 'Mystery Miracle'),
  'v3/M032': m('Speed', 3100, 'Mystery Miracle'),
  'v4/M032': m('Speed', 3100, 'Mystery Miracle'),
  'v1/M009': m('Heavy', 3000, 'Mystery Miracle'),
  'v2/M033': m('Heavy', 3000, 'Mystery Miracle'),
  'v1/M010': m('Heavy', 3200, 'Mystery Miracle'),
  'v2/M034': m('Heavy', 3200, 'Mystery Miracle'),
  'v4/M034': m('Heavy', 3200, 'Mystery Miracle'),
  'v1/M011': m('Heavy', 3500, 'Mystery Miracle'),
  'v2/M035': m('Heavy', 3500, 'Mystery Miracle'),
  'v3/M035': m('Heavy', 3500, 'Mystery Miracle'),
  'v4/M035': m('Speed', 3500, 'Mystery Miracle'),
  'v1/M012': m('Speed', 3100, 'Mystery Miracle'),
  'v2/M036': m('Speed', 3100, 'Mystery Miracle'),
  'v3/M036': m('Speed', 3100, 'Mystery Miracle'),
  'v4/M036': m('Speed', 3100, 'Mystery Miracle'),
  'v1/M014': m('Speed', 3500, 'Mystery Miracle'),
  'v2/M038': m('Speed', 3500, 'Mystery Miracle'),
  'v3/M038': m('Speed', 3500, 'Mystery Miracle'),
  'v4/M038': m('Multi', 3500, 'Mystery Miracle'),
}

const baseCode = (code: string) => code.trim().toUpperCase().replace(/PAK$/, '')

export function animalStat(code: string): AnimalStat | undefined {
  return ANIMAL_STATS[baseCode(code)]
}

export function strongStat(code: string): StrongStat | undefined {
  const c = baseCode(code)
  return STRONG_STATS[c] ?? (c === 'S047' ? STRONG_STATS.S047E : undefined)
}

/** Cari statistik Miracle untuk cetakan tertentu, lalu cetakan lain dengan kode sama. */
export function miracleStat(version: string | undefined, code: string): MiracleStat | undefined {
  const c = baseCode(code)
  if (version && MIRACLE_STATS[`${version}/${c}`]) return MIRACLE_STATS[`${version}/${c}`]
  for (const v of ['v4', 'v3', 'v2', 'v1']) {
    const hit = MIRACLE_STATS[`${v}/${c}`]
    if (hit) return hit
  }
  return undefined
}

/** Label Strong Card singkat, misalnya "Burning Aura (+G1 / +T5 / +P2)". */
export function strongLabel(st: StrongStat): string {
  return `${st.aura ?? 'Tanpa aura'} (+G${st.g} / +T${st.t} / +P${st.p})`
}
