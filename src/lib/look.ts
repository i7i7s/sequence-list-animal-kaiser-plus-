import type { CardCategory, CardRarity } from '@/types/sequence'

/** Warna kelangkaan. `solid` dipakai di bawah teks putih, jadi semuanya lolos kontras AA (>= 4.5:1). */
export const RARITY: Record<CardRarity, { label: string; short: string; solid: string; soft: string; ink: string }> = {
  ULTRA: { label: 'Ultra Rare', short: 'ULTRA', solid: '#B91C1C', soft: '#FEE2E2', ink: '#991B1B' },
  GOLD: { label: 'Gold', short: 'GOLD', solid: '#8A5A00', soft: '#FEF3C7', ink: '#78350F' },
  ILLUSTRATION: { label: 'Illustration (PAK)', short: 'PAK', solid: '#0369A1', soft: '#E0F2FE', ink: '#075985' },
  SILVER: { label: 'Silver', short: 'SILVER', solid: '#475569', soft: '#F1F5F9', ink: '#334155' },
  BRONZE: { label: 'Bronze', short: 'BRONZE', solid: '#9A3412', soft: '#FFEDD5', ink: '#7C2D12' },
  NORMAL: { label: 'Normal', short: 'NORMAL', solid: '#57534E', soft: '#F5F5F4', ink: '#57534E' },
}

export const CATEGORY: Record<CardCategory, { label: string; color: string }> = {
  ANIMAL: { label: 'Animal', color: '#C81E1E' },
  STRONG: { label: 'Strong', color: '#1D4ED8' },
  MIRACLE: { label: 'Miracle', color: '#15803D' },
}

/** Getar singkat di HP yang mendukung; diam saja di perangkat lain. */
export const buzz = (pattern: number | number[]) => navigator.vibrate?.(pattern)
