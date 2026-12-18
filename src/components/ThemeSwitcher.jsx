import { THEMES, useTheme } from '../contexts/ThemeContext'

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="theme-switcher" aria-label="Switch theme">
      {THEMES.map(t => (
        <button
          key={t.id}
          type="button"
          className={`theme-btn${theme === t.id ? ' active' : ''}`}
          aria-label={`Use ${t.label} theme`}
          aria-pressed={theme === t.id}
          title={t.label}
          onClick={() => setTheme(t.id)}
        >
          {t.shortLabel}
        </button>
      ))}
    </div>
  )
}
