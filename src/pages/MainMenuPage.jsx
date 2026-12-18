import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../contexts/AuthContext'
import SettingsPage from '../components/SettingsPage'
import { hardResetAndReload } from '../logic/hardReset'
import leaderboardIconUrl from '../icons/leaderboard-button.png'
import playIconUrl from '../icons/play-button.png'
import settingsIconUrl from '../icons/settings-button.png'
import soundIconUrl from '../icons/sound-button.png'
import storyIconUrl from '../icons/story-button.png'
import storeIconUrl from '../icons/store-button.png'
import { GAME_CONFIG_KEY as CONFIG_KEY, readGameConfig as loadConfig } from '../logic/gameConfig'

// ─── Falling tetromino background ─────────────────────────────────────────────
const BG_SHAPES = [
  [[1,1,1,1]],
  [[1,1],[1,1]],
  [[0,1,0],[1,1,1]],
  [[1,0],[1,1],[0,1]],
  [[0,1],[1,1],[1,0]],
  [[1,0],[1,0],[1,1]],
  [[0,1],[0,1],[1,1]],
]
const BG_COLORS = ['#00d4ff', '#a855f7', '#f97316', '#22c55e', '#eab308', '#ec4899', '#38bdf8']

function useFallingPieces() {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    const pieces = []
    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight }
    resize()
    window.addEventListener('resize', resize)

    let frame = 0
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      frame++
      if (frame % 70 === 0 && pieces.length < 22) {
        const idx = Math.floor(Math.random() * BG_SHAPES.length)
        const sz = 20 + Math.random() * 18
        pieces.push({
          x: Math.random() * canvas.width,
          y: -sz * 4,
          vx: (Math.random() - 0.5) * 0.4,
          vy: 0.35 + Math.random() * 0.55,
          shape: BG_SHAPES[idx],
          color: BG_COLORS[idx],
          opacity: 0.05 + Math.random() * 0.07,
          sz,
        })
      }
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i]
        p.y += p.vy; p.x += p.vx
        ctx.globalAlpha = p.opacity
        ctx.fillStyle = p.color
        for (let r = 0; r < p.shape.length; r++)
          for (let c = 0; c < p.shape[r].length; c++)
            if (p.shape[r][c]) ctx.fillRect(Math.round(p.x + c * (p.sz + 1)), Math.round(p.y + r * (p.sz + 1)), Math.round(p.sz - 1), Math.round(p.sz - 1))
        ctx.globalAlpha = 1
        if (p.y > canvas.height + p.sz * 5) pieces.splice(i, 1)
      }
      animId = requestAnimationFrame(tick)
    }
    tick()
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])
  return canvasRef
}

// ─── Main menu items ───────────────────────────────────────────────────────────
const MENU_ITEMS = [
  { label: 'Solo',       sub: 'Play',                iconSrc: playIconUrl,        path: '/play',        public: true },
  { label: 'Classic',    sub: 'Classic rules',       iconSrc: playIconUrl,        path: '/classic',     public: true },
  { label: 'Story',      sub: 'Campaign',            iconSrc: storyIconUrl,       path: '/story' },
  { label: 'Versus',     sub: 'Play online',         icon: 'VS',                  path: '/multiplayer' },
  { label: 'Themes',     sub: 'Choose a theme',      icon: 'T',                   path: '/themes' },
  { label: 'Store',      sub: 'Unlock items',        iconSrc: storeIconUrl,       path: '/store' },
  { label: 'Stats',      sub: 'Scores and rankings', iconSrc: leaderboardIconUrl, path: '/stats' },
  { label: 'Lore',       sub: 'Story chapters',      icon: 'L',                   path: '/lore' },
  { label: 'Soundtrack', sub: 'Game music',          iconSrc: soundIconUrl,       path: '/artwork',     public: true },
  { label: 'Settings',   sub: 'Controls and audio',  iconSrc: settingsIconUrl,   action: 'settings',   public: true },
]

// ─── Components ───────────────────────────────────────────────────────────────
function MenuCard({ item, index, onClick }) {
  const [hovered, setHovered] = useState(false)
  return (
    <motion.button
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.03 * index, duration: 0.2, ease: 'easeOut' }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? 'rgba(0,212,255,0.08)' : '#101218',
        border: `1px solid ${hovered ? '#00d4ff' : 'rgba(255,255,255,0.12)'}`,
        borderRadius: 8,
        color: '#fff',
        cursor: 'pointer',
        padding: '1.2rem 1rem',
        textAlign: 'left',
        transition: 'all 0.18s ease',
        boxShadow: 'none',
        outline: 'none',
        fontFamily: 'inherit',
      }}
    >
      <div style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 6, color: '#00d4ff', lineHeight: 1 }}>
        {item.iconSrc ? (
          <img src={item.iconSrc} alt="" style={{ width: 24, height: 24, objectFit: 'contain', display: 'block' }} />
        ) : item.icon}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ fontSize: '1rem', fontWeight: 700, color: hovered ? '#00d4ff' : '#eee', transition: 'color 0.18s' }}>
          {item.label}
        </div>
      </div>
      <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginTop: 3 }}>{item.sub}</div>
    </motion.button>
  )
}

function UserDropdown({ displayName, coins: _coins, onStats, onStore, onSignOut }) {
  return (
    <div style={{ position: 'absolute', right: 0, top: '110%', background: '#12121e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '6px', minWidth: 170, zIndex: 200, boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <div style={{ padding: '8px 10px 4px', fontSize: '0.7rem', color: '#555', letterSpacing: '0.12em', borderBottom: '1px solid rgba(255,255,255,0.07)', marginBottom: 4 }}>
        {displayName.toUpperCase()}
      </div>
      {[
        { label: 'Stats', onClick: onStats },
        { label: 'Store', onClick: onStore },
      ].map(item => (
        <button key={item.label} onClick={item.onClick} style={dropBtnStyle}>{item.label}</button>
      ))}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', marginTop: 4, paddingTop: 4 }}>
        <button onClick={onSignOut} style={{ ...dropBtnStyle, color: '#f87171' }}>Sign Out</button>
      </div>
    </div>
  )
}

const dropBtnStyle = {
  display: 'block', width: '100%', textAlign: 'left',
  background: 'none', border: 'none', color: '#ccc',
  padding: '7px 10px', fontSize: '0.82rem', cursor: 'pointer',
  borderRadius: 6, fontFamily: 'inherit',
  transition: 'background 0.12s',
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function MainMenuPage() {
  const navigate = useNavigate()
  const { user, userProfile, loading, signOut } = useAuth()
  const canvasRef = useFallingPieces()
  const [showDrop, setShowDrop] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [config, setConfig] = useState(loadConfig)

  // Persist config changes to localStorage
  useEffect(() => { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)) }, [config])

  const displayName = userProfile?.displayName || user?.displayName || (user?.isAnonymous ? 'GUEST' : 'PLAYER')
  const coins = userProfile?.coins ?? 0

  const handleNav = (item) => {
    if (item.action === 'settings') { setShowSettings(true); return }
    if (!item.public && !user) { navigate('/auth'); return }
    navigate(item.path)
  }

  // Close dropdown on outside click
  useEffect(() => {
    if (!showDrop) return
    const close = (e) => { if (!e.target.closest('[data-user-menu]')) setShowDrop(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [showDrop])

  const handleHardRefresh = useCallback(async () => {
    await hardResetAndReload()
  }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0a0b12', display: 'flex', flexDirection: 'column', fontFamily: 'inherit', overflow: 'hidden' }}>
      {/* Animated background */}
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />

      {/* Header */}
      <header style={{ position: 'relative', zIndex: 50, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1.4rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <div />
        {loading ? null : user ? (
          <div style={{ position: 'relative' }} data-user-menu>
            <button
              onClick={() => setShowDrop(v => !v)}
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px', fontSize: '0.82rem', fontFamily: 'inherit' }}
            >
              <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#00d4ff', color: '#071018', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 900, flexShrink: 0 }}>
                {displayName[0].toUpperCase()}
              </span>
              <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</span>
              <span style={{ color: '#eab308', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>◆ {coins.toLocaleString()}</span>
            </button>
            <AnimatePresence>
              {showDrop && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
                  <UserDropdown
                    displayName={displayName}
                    coins={coins}
                    onStats={() => { setShowDrop(false); navigate('/stats') }}
                    onStore={() => { setShowDrop(false); navigate('/store') }}
                    onSignOut={() => { setShowDrop(false); signOut() }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <button onClick={() => navigate('/auth')} style={{ background: 'transparent', border: '1px solid #00d4ff', color: '#00d4ff', borderRadius: 6, padding: '5px 14px', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'inherit' }}>
            Sign in
          </button>
        )}
      </header>

      {/* Center content */}
      <main style={{ position: 'relative', zIndex: 10, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', gap: '2rem', overflowY: 'auto' }}>
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          style={{ textAlign: 'center', userSelect: 'none' }}
        >
          <h1 style={{ margin: 0, fontSize: 'clamp(2rem, 7vw, 4rem)', fontWeight: 900, letterSpacing: '0.02em', lineHeight: 1, color: '#00d4ff' }}>
            Tetra<br />Overflow Ultra
          </h1>
        </motion.div>

        {/* Welcome */}
        {user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            style={{ fontSize: '0.82rem', color: '#9ca3af' }}
          >
            Welcome back, <span style={{ color: '#eee' }}>{displayName}</span>
          </motion.div>
        )}

        {/* Nav grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.65rem', width: '100%', maxWidth: 680 }}>
          {MENU_ITEMS.map((item, i) => (
            <MenuCard key={item.label} item={item} index={i} onClick={() => handleNav(item)} />
          ))}
        </div>

        {/* Guest notice */}
        {!user && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            style={{ fontSize: '0.78rem', color: '#9ca3af', textAlign: 'center', margin: 0 }}
          >
              Sign in to save progress and access Story Mode.{' '}
            <button onClick={() => navigate('/auth')} style={{ background: 'none', border: 'none', color: '#00d4ff', cursor: 'pointer', padding: 0, fontSize: 'inherit', fontFamily: 'inherit', textDecoration: 'underline' }}>
              Sign in
            </button>
          </motion.p>
        )}
      </main>

      {/* Footer */}
      <footer style={{ position: 'relative', zIndex: 10, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', padding: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '0.72rem', color: '#9ca3af' }}>
        <span>Tetra Overflow Ultra</span>
        <button
          onClick={() => navigate('/info')}
          style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: '0.72rem', fontFamily: 'inherit', padding: 0 }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', border: '1px solid currentColor', fontSize: 10, fontWeight: 700, lineHeight: 1 }}>i</span><span>Info</span></span>
        </button>
      </footer>

      {showSettings && (
        <SettingsPage
          config={config}
          onConfig={setConfig}
          onClearCache={handleHardRefresh}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  )
}
