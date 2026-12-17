import { useEffect, useState } from 'react'

export type ThemeMode = 'dark' | 'light'

const THEME_KEY = 'ak:theme'

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Abaikan jika localStorage dibatasi browser
  }
  return 'dark'
}

export function useThemeMode() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#361317' : '#FFFDFB')
    }
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // Abaikan pada mode privat ketat
    }
  }, [theme])

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))

  return { theme, setTheme, toggleTheme } as const
}
