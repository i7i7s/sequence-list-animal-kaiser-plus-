import { describe, expect, it } from 'vitest'
import { shouldIgnoreShortcutTarget } from './fullscreen'

describe('Fullscreen keyboard shortcut guard', () => {
  it('ignores text entry controls and contentEditable targets', () => {
    expect(shouldIgnoreShortcutTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true)
    expect(shouldIgnoreShortcutTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true)
    expect(shouldIgnoreShortcutTarget({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true)
    expect(shouldIgnoreShortcutTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true)
    expect(
      shouldIgnoreShortcutTarget({ tagName: 'DIV', getAttribute: (k: string) => (k === 'contenteditable' ? 'true' : null) } as unknown as EventTarget),
    ).toBe(true)
  })

  it('allows shortcut on regular page elements', () => {
    expect(shouldIgnoreShortcutTarget({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget)).toBe(false)
    expect(shouldIgnoreShortcutTarget({ tagName: 'BODY', isContentEditable: false } as unknown as EventTarget)).toBe(false)
    expect(shouldIgnoreShortcutTarget(null)).toBe(false)
  })
})
