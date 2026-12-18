import { createContext, useContext, useEffect, useState } from 'react'

export const THEMES = [
  { id: 'classic',    label: 'Classic',           shortLabel: 'CL' },
  { id: 'dmg',        label: 'Game Boy DMG',       shortLabel: 'DMG' },
  { id: 'blueprint',  label: 'Blueprint',          shortLabel: 'BP' },
  { id: 'sketch',     label: 'Sketchbook',         shortLabel: 'SK' },
  { id: 'bauhaus',    label: 'Bauhaus',            shortLabel: 'BH' },
  { id: 'stone',      label: 'Brutalist Stone',    shortLabel: 'ST' },
  { id: 'wood',       label: 'Veneer',             shortLabel: 'VN' },
  // ── Natural & Elemental ──────────────────────────────────────────────────
  { id: 'obsidian',   label: 'Obsidian Mirror',    shortLabel: 'OB' },
  { id: 'biolume',    label: 'Deep Sea / Biolume', shortLabel: 'BIO' },
  { id: 'frozen',     label: 'Frozen Tundra',      shortLabel: 'ICE' },
  { id: 'terracotta', label: 'Terracotta Garden',  shortLabel: 'TC' },
  { id: 'amber',      label: 'Amber Fossil',       shortLabel: 'AM' },
  // ── Art & Design ────────────────────────────────────────────────────────
  { id: 'ukiyo',      label: 'Ukiyo-e',            shortLabel: 'UK' },
  { id: 'vaporwave',  label: 'Vaporwave Statues',  shortLabel: 'VW' },
  { id: 'stained',    label: 'Stained Glass',      shortLabel: 'SG' },
  { id: 'popart',     label: 'Pop Art',            shortLabel: 'PA' },
  // ── Tech & Overflow ──────────────────────────────────────────────────────
  { id: 'terminal',   label: 'Terminal / Mainframe', shortLabel: 'TM' },
  { id: 'circuit',    label: 'Circuit Board',      shortLabel: 'CI' },
  { id: 'lego',       label: 'Lego / Plastic',     shortLabel: 'LE' },
  { id: 'copper',     label: 'Copper Steam',       shortLabel: 'CU' },
]

const VALID_THEME_IDS = new Set(THEMES.map(t => t.id))

const ThemeContext = createContext({ theme: 'classic', setTheme: () => {}, colorMode: 'dark', setColorMode: () => {} })

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('tetris-theme')
    // Migrate old theme names
    if (saved === 'zen' || saved === 'neon') return 'classic'
    return saved && VALID_THEME_IDS.has(saved) ? saved : 'classic'
  })

  const [colorMode, setColorMode] = useState(
    () => localStorage.getItem('tetris-color-mode') ?? 'dark'
  )

  const [bgTheme, setBgThemeRaw] = useState(() => localStorage.getItem('tetris-bg-theme') || null)
  const setBgTheme = (id) => {
    setBgThemeRaw(id || null)
    if (id) localStorage.setItem('tetris-bg-theme', id)
    else localStorage.removeItem('tetris-bg-theme')
  }

  const [favThemes, setFavThemes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tetris-fav-themes') || '[]') } catch { return [] }
  })

  useEffect(() => { localStorage.setItem('tetris-fav-themes', JSON.stringify(favThemes)) }, [favThemes])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('tetris-theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', colorMode)
    localStorage.setItem('tetris-color-mode', colorMode)
  }, [colorMode])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, colorMode, setColorMode, bgTheme, setBgTheme, favThemes, setFavThemes }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
