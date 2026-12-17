import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  resolveEffectiveGraphicsQuality,
  resolveEffectiveReducedMotion,
} from './settings'

describe('Console settings helpers', () => {
  it('returns safe defaults when input is invalid', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings({ graphicsQuality: 'ultra', reducedMotion: 'weird' })).toEqual(DEFAULT_SETTINGS)
  })

  it('preserves valid fields while sanitizing invalid ones', () => {
    expect(
      normalizeSettings({
        graphicsQuality: 'low',
        reducedMotion: 'on',
        sidebarCollapsed: true,
        onboardingDone: true,
        introAutoPlay: false,
      }),
    ).toEqual({
      graphicsQuality: 'low',
      reducedMotion: 'on',
      sidebarCollapsed: true,
      onboardingDone: true,
      introAutoPlay: false,
    })
  })

  it('resolves reduced motion overrides cleanly', () => {
    expect(resolveEffectiveReducedMotion('on', false)).toBe(true)
    expect(resolveEffectiveReducedMotion('off', true)).toBe(false)
    expect(resolveEffectiveReducedMotion('system', true)).toBe(true)
    expect(resolveEffectiveReducedMotion('system', false)).toBe(false)
  })

  it('adapts auto graphics quality based on reduced motion and hardware hints', () => {
    expect(resolveEffectiveGraphicsQuality('low', false)).toBe('low')
    expect(resolveEffectiveGraphicsQuality('high', true)).toBe('high')
    expect(resolveEffectiveGraphicsQuality('auto', true)).toBe('low')
    expect(resolveEffectiveGraphicsQuality('auto', false, { cores: 4, innerWidth: 390, memoryGb: 4 })).toBe('low')
    expect(resolveEffectiveGraphicsQuality('auto', false, { cores: 8, innerWidth: 390, memoryGb: 2 })).toBe('low')
    expect(resolveEffectiveGraphicsQuality('auto', false, { cores: 8, innerWidth: 1280, memoryGb: 8 })).toBe('high')
  })
})
