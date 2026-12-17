import { describe, expect, it } from 'vitest'
import { PAGE_PATH, pageFromPath } from './route'

describe('pageFromPath', () => {
  it('maps every page path back to its page', () => {
    for (const [page, path] of Object.entries(PAGE_PATH)) expect(pageFromPath(path)).toBe(page)
  })

  it('ignores trailing slashes and letter case', () => {
    expect(pageFromPath('/deck/')).toBe('deck')
    expect(pageFromPath('/DECK')).toBe('deck')
    expect(pageFromPath('/Rekomendasi/')).toBe('decks')
    expect(pageFromPath('/Urutan/')).toBe('sequence')
    expect(pageFromPath('/Tentang/')).toBe('about')
  })

  it('sends unknown paths to the home page', () => {
    expect(pageFromPath('/')).toBe('home')
    expect(pageFromPath('')).toBe('home')
    expect(pageFromPath('/deckx')).toBe('home')
    expect(pageFromPath('/deck/a')).toBe('home')
  })
})
