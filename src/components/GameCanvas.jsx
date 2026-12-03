import { useEffect, useRef, useState, useMemo } from 'react'
import { BOARD_HEIGHT, BOARD_WIDTH, PIECES } from '../logic/tetrominoes'
import { ZONE_DURATION_MS, GAME_MODE } from '../logic/gameEngine'
import { gameAudioController } from '../audio/gameAudioController'
import { useTheme } from '../contexts/ThemeContext'
import { BG_TYPE_TO_PIECE_THEME } from '../logic/themeMappings'
import catImageUrl from '../meme/oiia_cat_assets_by_awesomeconsoles7_djwlgwe-fullview.png'

let _cachedCatImg = null
function getCatImg() {
  if (!_cachedCatImg && typeof Image !== 'undefined') {
    _cachedCatImg = new Image()
    _cachedCatImg.src = catImageUrl
  }
  return _cachedCatImg
}

const INFECTED_COLOR = PIECES.INF.color
const ZONE_COLOR     = PIECES.ZONE.color
const GBG_COLOR      = PIECES.GBG.color

const CELL_SIZE_MIN = 16  // minimum cell size for tiny screens
const CELL_SIZE_MAX = 40  // maximum cell size for huge screens
const CELL_SIZE_DEFAULT = 26
const BOARD_BASE_ALPHA = 0.32 // lighter board so backgrounds show through

// Authentic NES Tetris 10-level color palettes (Primary & Secondary)
const NES_PALETTES = [
  { prim: '#0058f8', sec: '#3cbcfc' }, // Lv 0 (Blue / Light Blue)
  { prim: '#00a800', sec: '#84d800' }, // Lv 1 (Green / Light Green)
  { prim: '#d800cc', sec: '#f878f8' }, // Lv 2 (Purple / Pink)
  { prim: '#0058f8', sec: '#58f858' }, // Lv 3 (Blue / Lime)
  { prim: '#00a844', sec: '#f83800' }, // Lv 4 (Sea Green / Red)
  { prim: '#58f898', sec: '#9878f8' }, // Lv 5 (Aqua / Lilac)
  { prim: '#d82800', sec: '#787878' }, // Lv 6 (Rust / Charcoal)
  { prim: '#6844fc', sec: '#a80020' }, // Lv 7 (Deep Purple / Crimson)
  { prim: '#0058f8', sec: '#d82800' }, // Lv 8 (Blue / Red)
  { prim: '#fc7400', sec: '#fc9838' }, // Lv 9 (Orange / Gold)
]

// ── Theme colour maps ────────────────────────────────────────────────────────
const DMG_MAP = {
  I:'#9bbc0f', O:'#8bac0f', T:'#306230', S:'#8bac0f', Z:'#306230',
  J:'#306230', L:'#8bac0f', INF:'#c8f820', ZONE:'#9bbc0f', GBG:'#306230',
}
const BLUEPRINT_MAP = {
  I:'#88DDFF', O:'#FFE888', T:'#CC99FF', S:'#88FFCC', Z:'#FFAAAA',
  J:'#AACCFF', L:'#FFCC88', INF:'#FF88BB', ZONE:'#AAFFFF', GBG:'#AAAAAA',
}
const SKETCH_MAP = {
  I:'#7ECFDF', O:'#E8D850', T:'#C08AE0', S:'#88CC80', Z:'#E08080',
  J:'#88A8E0', L:'#ECA860', INF:'#A888C8', ZONE:'#78D0E8', GBG:'#A4A4A4',
}
const BAUHAUS_MAP = {
  I:'#E81414', O:'#F0E010', T:'#1428E8', S:'#E05050', Z:'#181818',
  J:'#1440C0', L:'#E04818', INF:'#9900CC', ZONE:'#F0E010', GBG:'#888888',
}
const STONE_MAP = {
  I:'#B4B4B4', O:'#A4A4A4', T:'#888888', S:'#949494', Z:'#787878',
  J:'#6C6C6C', L:'#9C9C9C', INF:'#E05050', ZONE:'#CCCCCC', GBG:'#626262',
}
const WOOD_MAP = {
  I:'#C8A96E', O:'#DEB887', T:'#8B6914', S:'#A07840', Z:'#6B4226',
  J:'#5C3317', L:'#B87333', INF:'#4A2800', ZONE:'#DCC878', GBG:'#6A5240',
}
export const PIECE_COLOR_MAPS = {
  dmg: DMG_MAP, blueprint: BLUEPRINT_MAP, sketch: SKETCH_MAP,
  bauhaus: BAUHAUS_MAP, stone: STONE_MAP, wood: WOOD_MAP,
  // ── Natural & Elemental ──────────────────────────────────────────────────
  obsidian:   { I:'#cc44ff',O:'#ff44cc',T:'#8844ff',S:'#44ffcc',Z:'#ff8844',J:'#4488ff',L:'#ff4466',INF:'#ff0055',ZONE:'#aa00ff',GBG:'#445566' },
  biolume:    { I:'#00ffee',O:'#88ff44',T:'#aa44ff',S:'#00ff99',Z:'#ff8844',J:'#4488ff',L:'#ff44aa',INF:'#ff2244',ZONE:'#00ffcc',GBG:'#224488' },
  frozen:     { I:'#aaddff',O:'#ddeeff',T:'#88aacc',S:'#ccddff',Z:'#99bbdd',J:'#7799bb',L:'#bbeeff',INF:'#ff6688',ZONE:'#ffffff',GBG:'#667788' },
  terracotta: { I:'#d46a38',O:'#e8a060',T:'#b85030',S:'#8b7355',Z:'#c87840',J:'#7a5c48',L:'#e08060',INF:'#aa1818',ZONE:'#d4b090',GBG:'#6a5040' },
  amber:      { I:'#f0a020',O:'#f8c840',T:'#d07820',S:'#c89040',Z:'#a86020',J:'#804010',L:'#e8b050',INF:'#c03010',ZONE:'#ffe080',GBG:'#806040' },
  // ── Art & Design ────────────────────────────────────────────────────────
  ukiyo:      { I:'#4060b8',O:'#e04018',T:'#b83040',S:'#208840',Z:'#e8a020',J:'#284880',L:'#c86010',INF:'#cc2020',ZONE:'#f0d080',GBG:'#888888' },
  vaporwave:  { I:'#ff88cc',O:'#88ddff',T:'#cc88ff',S:'#ffcc88',Z:'#88ffcc',J:'#aaaaff',L:'#ffaaaa',INF:'#ff4488',ZONE:'#ffffff',GBG:'#888888' },
  stained:    { I:'#0088ff',O:'#ffdd00',T:'#cc00cc',S:'#00cc44',Z:'#ff2200',J:'#0044cc',L:'#ff8800',INF:'#ff0000',ZONE:'#ffffff',GBG:'#888888' },
  popart:     { I:'#0066cc',O:'#ffcc00',T:'#cc0000',S:'#009933',Z:'#dd0000',J:'#003399',L:'#ff6600',INF:'#cc0000',ZONE:'#ffcc00',GBG:'#888888' },
  // ── Tech & Overflow ──────────────────────────────────────────────────────
  terminal:   { I:'#00ff41',O:'#00dd38',T:'#00bb30',S:'#00ff88',Z:'#00cc44',J:'#00aa22',L:'#00ee55',INF:'#ff4444',ZONE:'#ffffff',GBG:'#004410' },
  circuit:    { I:'#ffd700',O:'#ffaa00',T:'#ddaa00',S:'#aa8800',Z:'#ffcc44',J:'#886600',L:'#ffee88',INF:'#ff2222',ZONE:'#00ff88',GBG:'#224422' },
  lego:       { I:'#d01010',O:'#f8c400',T:'#0044aa',S:'#009940',Z:'#ff8c00',J:'#551a8b',L:'#e8a000',INF:'#cc0000',ZONE:'#ffcc00',GBG:'#888888' },
  copper:     { I:'#b87333',O:'#c8a020',T:'#a06020',S:'#d09040',Z:'#8b5a2b',J:'#704214',L:'#cc8844',INF:'#802020',ZONE:'#f0c840',GBG:'#604020' },
  // New purchasable themes
  midnight:   { I:'#4fd1ff',O:'#ffd166',T:'#a78bfa',S:'#34d399',Z:'#f87171',J:'#60a5fa',L:'#f59e0b',INF:'#ff4477',ZONE:'#80eaff',GBG:'#0b1020' },
  pastel:     { I:'#a7f3d0',O:'#fde68a',T:'#f0abfc',S:'#bfdbfe',Z:'#fecaca',J:'#ddd6fe',L:'#fcd34d',INF:'#f87171',ZONE:'#93c5fd',GBG:'#1a1f2a' },
}
const CANVAS_BG_DARK  = {
  dmg:'#0f380f', blueprint:'#001A44', sketch:'#2A2820', bauhaus:'#1A1A12', stone:'#1A1A1A', wood:'#0D2818',
  obsidian:'#040006', biolume:'#010c16', frozen:'#060c14', terracotta:'#120800', amber:'#0c0800',
  ukiyo:'#08060e', vaporwave:'#140626', stained:'#080610', popart:'#1a1a1a',
  terminal:'#000000', circuit:'#0a1408', lego:'#121212', copper:'#0c0804',
  midnight:'#04060e', pastel:'#0f1420',
}
const CANVAS_BG_LIGHT = {
  classic:'#1e2230', dmg:'#1a4a0a', blueprint:'#0A2D6E', sketch:'#FAFAF0', bauhaus:'#F5F5E8', stone:'#BEBEBE', wood:'#1A4528',
}
const THEME_GRID = {
  dmg:'rgba(48,98,48,0.50)', blueprint:'rgba(255,255,255,0.08)', sketch:'rgba(100,80,40,0.12)',
  bauhaus:'rgba(0,0,0,0.12)', stone:'rgba(255,255,255,0.04)', wood:'rgba(0,0,0,0.12)',
  obsidian:'rgba(160,40,255,0.09)', biolume:'rgba(0,220,180,0.06)', frozen:'rgba(150,200,255,0.10)',
  terracotta:'rgba(190,95,50,0.10)', amber:'rgba(190,135,20,0.10)',
  ukiyo:'rgba(80,100,180,0.10)', vaporwave:'rgba(255,100,200,0.07)', stained:'rgba(255,200,0,0.08)', popart:'rgba(255,255,255,0.06)',
  terminal:'rgba(0,255,65,0.13)', circuit:'rgba(0,160,80,0.09)', lego:'rgba(255,255,255,0.06)', copper:'rgba(180,115,50,0.10)',
  midnight:'rgba(80,170,255,0.08)', pastel:'rgba(255,255,255,0.06)'
}

// Mode identity changes only the board well and its architecture; piece and world
// background palettes remain owned by the equipped theme.
const MODE_BOARD_STYLES = {
  normal:   { well: 'rgba(24, 35, 78, 0.30)', grid: 'rgba(93, 196, 255, 0.17)', gridAlpha: 0.9 },
  sprint:   { well: 'rgba(18, 49, 56, 0.28)', grid: 'rgba(111, 190, 190, 0.15)', gridAlpha: 0.85 },
  easy:     { well: 'rgba(18, 49, 56, 0.28)', grid: 'rgba(111, 190, 190, 0.15)', gridAlpha: 0.85 },
  blitz:    { well: 'rgba(61, 35, 10, 0.27)', grid: 'rgba(235, 169, 77, 0.15)', gridAlpha: 0.85 },
  purify:   { well: 'rgba(48, 23, 58, 0.30)', grid: 'rgba(179, 118, 212, 0.15)', gridAlpha: 0.85 },
  zen:      { well: 'rgba(44, 67, 57, 0.20)', grid: 'rgba(167, 190, 174, 0.075)', gridAlpha: 0.7 },
  ultimate: { well: 'rgba(42, 24, 67, 0.22)', grid: 'rgba(177, 139, 218, 0.14)', gridAlpha: 0.85 },
}

const clamp01 = value => Math.max(0, Math.min(1, value))
const mixHex = (from, to, amount) => {
  const start = Number.parseInt(from.slice(1), 16)
  const end = Number.parseInt(to.slice(1), 16)
  const t = clamp01(amount)
  const r = Math.round(((start >> 16) & 255) + (((end >> 16) & 255) - ((start >> 16) & 255)) * t)
  const g = Math.round(((start >> 8) & 255) + (((end >> 8) & 255) - ((start >> 8) & 255)) * t)
  const b = Math.round((start & 255) + ((end & 255) - (start & 255)) * t)
  return `rgb(${r}, ${g}, ${b})`
}

function drawModeGridDetails(ctx, mode, state, width, height, cellSize) {
  ctx.save()
  ctx.lineWidth = 1
  if (mode === 'normal') {
    const horizonY = 2 * cellSize + 0.5
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.42)'
    ctx.beginPath()
    ctx.moveTo(0, horizonY)
    ctx.lineTo(width, horizonY)
    ctx.stroke()
  } else if (mode === 'sprint' || mode === 'easy') {
    ctx.strokeStyle = 'rgba(125, 211, 199, 0.16)'
    for (let lane = 1; lane < 3; lane += 1) {
      const x = Math.round((width * lane) / 3) + 0.5
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(103, 232, 210, 0.24)'
    for (let row = 4; row < BOARD_HEIGHT; row += 4) {
      const y = row * cellSize + 0.5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
  } else if (mode === 'purify') {
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.12)'
    for (let row = 2; row < BOARD_HEIGHT; row += 4) {
      const y = row * cellSize + 0.5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
  } else if (mode === 'ultimate') {
    // Fine strata guides echo the tower's floor progression without competing
    // with the animated floor band.
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.10)'
    for (let row = 2; row < BOARD_HEIGHT; row += 2) {
      const y = row * cellSize + 0.5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
  }
  ctx.restore()

  // Keep the Sprint/Easy target visible as a small, non-interactive canvas cue.
  if (mode === 'sprint' || mode === 'easy') {
    const target = mode === 'easy' ? 20 : 40
    ctx.save()
    ctx.globalAlpha = 0.72
    ctx.font = '8px monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#9de7de'
    ctx.fillText(`${Math.max(0, state.lines || 0)}/${target}`, 7, height - 5)
    ctx.restore()
  }
}

function drawModeFrame(ctx, mode, state, width, height, cellSize, purifyPressure) {
  const corner = Math.max(8, Math.min(15, cellSize * 0.55))
  const lines = Math.max(0, state.lines || 0)
  ctx.save()
  ctx.lineWidth = 1.5
  ctx.lineCap = 'square'

  if (mode === 'normal') {
    ctx.strokeStyle = '#22d3ee'
    ctx.globalAlpha = 0.88
    for (let side = 0; side < 4; side += 1) {
      const left = side % 2 === 0
      const top = side < 2
      const x = left ? 1 : width - 1
      const y = top ? 1 : height - 1
      const dx = left ? 1 : -1
      const dy = top ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x + dx * corner, y)
      ctx.lineTo(x, y)
      ctx.lineTo(x, y + dy * corner)
      ctx.stroke()
    }
  } else if (mode === 'sprint' || mode === 'easy') {
    const target = mode === 'easy' ? 20 : 40
    const progress = clamp01(lines / target)
    const railWidth = 2
    const railGradient = ctx.createLinearGradient(0, height, 0, 0)
    railGradient.addColorStop(0, '#06b6d4')
    railGradient.addColorStop(1, '#22c55e')
    ctx.globalAlpha = 0.62
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)'
    ctx.fillRect(1, 0, railWidth, height)
    ctx.fillRect(width - railWidth - 1, 0, railWidth, height)
    ctx.globalAlpha = 0.94
    ctx.fillStyle = railGradient
    const filledHeight = height * progress
    ctx.fillRect(1, height - filledHeight, railWidth, filledHeight)
    ctx.fillRect(width - railWidth - 1, height - filledHeight, railWidth, filledHeight)
    const markerY = height - filledHeight
    ctx.fillStyle = '#e0fff8'
    ctx.fillRect(0, markerY - 1, 4, 2)
    ctx.fillRect(width - 4, markerY - 1, 4, 2)
    // Short end-cap brackets make the speedrun rails read as a track.
    ctx.strokeStyle = '#67e8f9'
    ctx.globalAlpha = 0.72
    for (let side = 0; side < 2; side += 1) {
      const x = side === 0 ? 1 : width - 1
      const inward = side === 0 ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x, 2)
      ctx.lineTo(x + inward * 5, 2)
      ctx.moveTo(x, height - 2)
      ctx.lineTo(x + inward * 5, height - 2)
      ctx.stroke()
    }
  } else if (mode === 'blitz') {
    const remaining = Math.max(0, (state.blitzTimer ?? 120000) / 1000)
    const urgency = clamp01((30 - remaining) / 30)
    const lastSeconds = clamp01((15 - remaining) / 15)
    const pulse = 0.72 + Math.sin(Date.now() / (lastSeconds > 0 ? 105 : 260)) * (0.12 + urgency * 0.14)
    const edgeColor = mixHex('#fbbf24', '#ef4444', lastSeconds)
    ctx.strokeStyle = edgeColor
    ctx.shadowColor = edgeColor
    ctx.shadowBlur = 3 + urgency * 10
    ctx.globalAlpha = 0.3 + urgency * 0.48 + lastSeconds * 0.16 * pulse
    ctx.lineWidth = 1 + urgency * 1.5
    ctx.strokeRect(1, 1, width - 2, height - 2)
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#fbbf24'
    ctx.globalAlpha = 0.78
    ctx.lineWidth = 2
    const size = corner * 0.72
    for (let side = 0; side < 4; side += 1) {
      const left = side % 2 === 0
      const top = side < 2
      const x = left ? 2 : width - 2
      const y = top ? 2 : height - 2
      const dx = left ? 1 : -1
      const dy = top ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x + dx * size, y + dy * size * 0.65)
      ctx.lineTo(x, y)
      ctx.lineTo(x + dx * size * 0.65, y + dy * size)
      ctx.stroke()
    }
  } else if (mode === 'purify') {
    const pressureColor = mixHex('#10b981', '#ec4899', purifyPressure)
    const railWidth = 3
    ctx.globalAlpha = 0.28
    ctx.fillStyle = '#27132e'
    ctx.fillRect(0, 0, railWidth, height)
    ctx.fillRect(width - railWidth, 0, railWidth, height)
    ctx.globalAlpha = 0.78
    ctx.fillStyle = pressureColor
    const pressureHeight = height * purifyPressure
    ctx.fillRect(0, height - pressureHeight, railWidth, pressureHeight)
    ctx.fillRect(width - railWidth, height - pressureHeight, railWidth, pressureHeight)
    ctx.strokeStyle = purifyPressure > 0.65 ? '#ec4899' : '#8b5cf6'
    ctx.shadowColor = ctx.strokeStyle
    ctx.shadowBlur = 3
    ctx.globalAlpha = 0.76
    ctx.lineWidth = 1.5
    for (let side = 0; side < 4; side += 1) {
      const left = side % 2 === 0
      const top = side < 2
      const x = left ? 1 : width - 1
      const y = top ? 1 : height - 1
      const dx = left ? 1 : -1
      const dy = top ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x + dx * corner, y)
      ctx.lineTo(x, y)
      ctx.lineTo(x, y + dy * corner)
      ctx.stroke()
    }
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#ec4899'
    ctx.globalAlpha = 0.48
    for (let side = 0; side < 2; side += 1) {
      const y = side === 0 ? corner + 3 : height - corner - 3
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(5, y)
      ctx.moveTo(width, y)
      ctx.lineTo(width - 5, y)
      ctx.stroke()
    }
  } else if (mode === 'zen') {
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)'
    ctx.globalAlpha = 1
    ctx.lineWidth = 1
    for (let side = 0; side < 4; side += 1) {
      const left = side % 2 === 0
      const top = side < 2
      const x = left ? 1 : width - 1
      const y = top ? 1 : height - 1
      const dx = left ? 1 : -1
      const dy = top ? 1 : -1
      ctx.beginPath()
      ctx.moveTo(x + dx * corner * 0.7, y)
      ctx.lineTo(x, y)
      ctx.lineTo(x, y + dy * corner * 0.7)
      ctx.stroke()
    }
  } else if (mode === 'ultimate') {
    ctx.globalAlpha = 0.76
    ctx.lineWidth = 1
    ctx.strokeStyle = '#a855f7'
    ctx.beginPath()
    ctx.moveTo(1.5, 0)
    ctx.lineTo(1.5, height)
    ctx.stroke()
    ctx.strokeStyle = '#22d3ee'
    ctx.beginPath()
    ctx.moveTo(width - 1.5, 0)
    ctx.lineTo(width - 1.5, height)
    ctx.stroke()
    for (let row = 1; row < BOARD_HEIGHT; row += 2) {
      const y = row * cellSize + 0.5
      const major = row % 4 === 1
      const notch = major ? 7 : 4
      ctx.globalAlpha = major ? 0.72 : 0.42
      ctx.strokeStyle = '#a855f7'
      ctx.beginPath()
      ctx.moveTo(2, y)
      ctx.lineTo(2 + notch, y)
      ctx.stroke()
      ctx.strokeStyle = '#22d3ee'
      ctx.beginPath()
      ctx.moveTo(width - 2, y)
      ctx.lineTo(width - 2 - notch, y)
      ctx.stroke()
    }
    let topFilled = BOARD_HEIGHT
    for (let row = 0; row < BOARD_HEIGHT; row += 1) {
      let rowOccupied = false
      for (let col = 0; col < BOARD_WIDTH; col += 1) {
        if (state.board[row]?.[col]) {
          rowOccupied = true
          break
        }
      }
      if (rowOccupied) {
        topFilled = row
        break
      }
    }
    if (topFilled <= 4) {
      const dangerY = Math.max(1, topFilled * cellSize) + 0.5
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 360)
      ctx.globalAlpha = 0.22 + pulse * 0.23
      ctx.strokeStyle = '#ef4444'
      ctx.shadowColor = '#ef4444'
      ctx.shadowBlur = 4 + pulse * 5
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, dangerY)
      ctx.lineTo(width, dangerY)
      ctx.stroke()
      ctx.shadowBlur = 0
    }
  }
  ctx.restore()
}

const adjustHex = (hex, amt) => {
  if (!hex || hex[0] !== '#') return hex
  const n = parseInt(hex.slice(1), 16)
  const r = Math.min(255, Math.max(0, (n >> 16) + amt))
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt))
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt))
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

const DRAG_START_PX     = 25    // min px before a swipe is committed
const TAP_MAX_PX        = 13   // max total movement for a tap
const HARD_DROP_VEL_PX_MS = 0.45 // px/ms threshold for hard-drop vs soft-drop
const HORIZONTAL_HOLD_MS = 1200

// drawCell is defined per-frame inside the useEffect as a theme-aware closure

export default function GameCanvas({ state, onTap, onTwoFingerTap, onDragBegin, onDragEnd, onSwipeStep, onSwipeHold, onHardDrop, themeOverride, boardAlpha, renderQuality = 'balanced', activePieceEffect = null, onRewindGesture, onZoomGesture, screenShakeMultiplier = 1.0 }) {
  const { theme: contextTheme, colorMode, bgTheme } = useTheme()
  // Solo/Casual: allow mixing — use explicit theme unless an override is passed
  const theme = themeOverride ?? contextTheme
  
  // Memoize theme-related calculations to avoid recalculating on every render
  const _themeConfig = useMemo(() => ({
    isCustomTheme: theme in PIECE_COLOR_MAPS,
    colorMap: PIECE_COLOR_MAPS[theme] ?? {},
    isLightTheme: theme === 'bauhaus',
    gridColor: THEME_GRID[theme] ?? 'rgba(255,255,255,0.05)',
    bgColor: (colorMode === 'light' ? CANVAS_BG_LIGHT[theme] : CANVAS_BG_DARK[theme]) ?? '#1e2230'
  }), [theme, colorMode])
  
  // Responsive cell size based on container
  const [cellSize, setCellSize] = useState(CELL_SIZE_DEFAULT)
  const canvasRef = useRef(null)
  const touchRef = useRef(null)
  const pulseRef = useRef(0)
  const tapCountRef = useRef(0) // eslint-disable-line no-unused-vars
  const tapTimerRef = useRef(null) // eslint-disable-line no-unused-vars
  const activePointersRef = useRef(new Map())
  const twoFingerRef = useRef(null)
  const pinchRef = useRef(null)
  const horizontalHoldTimerRef = useRef(null)
  const activeSwipeHoldRef = useRef(null)
  const callbacksRef = useRef(null)
  callbacksRef.current = { onDragBegin, onDragEnd, onSwipeStep, onSwipeHold }
  const TAP_MULTI_WINDOW_MS = 420
  const selectedEffectRef = useRef([])
  const trailsRef = useRef([])

  const clearHorizontalHold = (release = true) => {
    if (horizontalHoldTimerRef.current !== null) {
      clearTimeout(horizontalHoldTimerRef.current)
      horizontalHoldTimerRef.current = null
    }
    if (release && activeSwipeHoldRef.current) {
      callbacksRef.current?.onDragEnd?.(activeSwipeHoldRef.current)
      activeSwipeHoldRef.current = null
    }
  }

  useEffect(() => () => {
    if (horizontalHoldTimerRef.current !== null) clearTimeout(horizontalHoldTimerRef.current)
    if (activeSwipeHoldRef.current) callbacksRef.current?.onDragEnd?.(activeSwipeHoldRef.current)
    horizontalHoldTimerRef.current = null
    activeSwipeHoldRef.current = null
  }, [])

  // Read equipped visual effect (persisted by Store) and listen for changes
  useEffect(() => {
    const readEffects = () => {
      try {
        const arr = JSON.parse(localStorage.getItem('selectedEffects') || '[]')
        if (Array.isArray(arr)) { selectedEffectRef.current = arr; return }
      } catch {}
      // Fallback legacy single key
      try {
        const single = localStorage.getItem('selectedEffect')
        selectedEffectRef.current = single ? [single] : []
      } catch { selectedEffectRef.current = [] }
    }
    readEffects()
    const onStorage = (e) => { if (e.key === 'selectedEffects' || e.key === 'selectedEffect') readEffects() }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Track container size and calculate optimal cell size
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const calculateOptimalCellSize = () => {
      // Get immediate parent (the flex container)
      const parent = canvas.parentElement
      if (!parent) return CELL_SIZE_DEFAULT
      
      // Force a layout recalculation to get accurate dimensions
      const rect = parent.getBoundingClientRect()
      let containerW = rect.width
      let containerH = rect.height
      
      // Fallback chain for getting dimensions
      if (!containerW || containerW <= 0) {
        containerW = parent.clientWidth || parent.offsetWidth || window.innerWidth
      }
      if (!containerH || containerH <= 0) {
        containerH = parent.clientHeight || parent.offsetHeight || window.innerHeight
      }
      
      // Last resort - use window dimensions
      if (containerW <= 0) containerW = window.innerWidth
      if (containerH <= 0) containerH = window.innerHeight
      
      if (!containerW || !containerH) return CELL_SIZE_DEFAULT
      
      // Calculate max cell size that fits both width and height
      // Leave some breathing room for padding/margins
      const maxByWidth = Math.floor((containerW * 0.95) / BOARD_WIDTH)
      const maxByHeight = Math.floor((containerH * 0.95) / BOARD_HEIGHT)
      const maxCellSize = Math.min(maxByWidth, maxByHeight)
      
      // Be more generous with max - allow larger cells on bigger screens
      const calculated = Math.max(CELL_SIZE_MIN, Math.min(maxCellSize, 50))
      return calculated
    }
    
    // Calculate initial size
    const newSize = calculateOptimalCellSize()
    setCellSize(newSize)
    
    // Watch for resize changes
    const resizeObserver = new ResizeObserver(() => {
      const newSize = calculateOptimalCellSize()
      setCellSize(newSize)
    })
    
    // Observe the parent container for changes
    const parent = canvas.parentElement
    if (parent) {
      resizeObserver.observe(parent)
    }
    
    // Also listen to window resize as fallback
    const handleWindowResize = () => {
      const newSize = calculateOptimalCellSize()
      setCellSize(newSize)
    }
    
    window.addEventListener('resize', handleWindowResize)
    
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleWindowResize)
    }
  }, [])

  // ── Touch constants ──────────────────────────────────────────────────────────
  // (DRAG_START_PX, TAP_MAX_PX, HARD_DROP_VEL_PX_MS defined at module level)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !state.current) return
    const ctx = canvas.getContext('2d')
    
    // Use dynamic cellSize for responsive board
    const CELL_SIZE = cellSize

    // ── Device Pixel Ratio scaling ───────────────────────────────────────────
    const isClassic = state.mode === GAME_MODE.CLASSIC
    const nativeDpr = window.devicePixelRatio || 1
    const dpr = isClassic ? 1 : renderQuality === 'ultra'    ? Math.min(nativeDpr, 3)
              : renderQuality === 'quality'  ? Math.min(nativeDpr, 2)
              : renderQuality === 'balanced' ? Math.min(nativeDpr, 1.5)
              : 1 // 'performance' — current behaviour, no scaling
    
    // Graphics quality multiplier for visual effects
    const qualityMultiplier = renderQuality === 'ultra'    ? 1.0
                            : renderQuality === 'quality'  ? 0.8
                            : renderQuality === 'balanced' ? 0.6
                            : 0.4 // 'performance'
    
    const cW = BOARD_WIDTH  * cellSize   // logical board width  (CSS px)
    const cH = BOARD_HEIGHT * cellSize   // logical board height (CSS px)
    const physW = Math.round(cW * dpr)
    const physH = Math.round(cH * dpr)
    if (canvas.width !== physW || canvas.height !== physH) {
      canvas.width  = physW
      canvas.height = physH
      // Clear any previously set inline size so CSS (--board-w / zoom) takes control
      canvas.style.width  = ''
      canvas.style.height = ''
    }
    // Every frame: apply scale so all drawing coords stay in logical (CSS-px) space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    
    // Apply image smoothing based on quality
    ctx.imageSmoothingEnabled = state.mode !== GAME_MODE.CLASSIC && renderQuality !== 'performance'
    ctx.imageSmoothingQuality = renderQuality === 'ultra' ? 'high' : 'medium'

    // Cat texture for meme blocks (cached)
    const catImg = getCatImg()


    pulseRef.current += 0.05
    const _ghostAlpha = 0.12 + 0.08 * Math.sin(pulseRef.current)

    // ── Theme helpers ───────────────────────────────────────────────────────
    const isCustomTheme = theme in PIECE_COLOR_MAPS
    const colorMap = PIECE_COLOR_MAPS[theme] ?? {}
    const isLightTheme = theme === 'bauhaus'

    const drawCell = (ctx, x, y, rawColor, alpha = 1, blur = 12, pieceKey = null) => {
      if (state.mode === GAME_MODE.CLASSIC && pieceKey) {
        const pal = NES_PALETTES[Math.max(0, state.level ?? 0) % 10]
        let nesColor = '#ffffff'
        if (pieceKey === 'T' || pieceKey === 'J' || pieceKey === 'O') nesColor = pal.prim
        else if (pieceKey === 'S' || pieceKey === 'Z' || pieceKey === 'L') nesColor = pal.sec
        else if (pieceKey === 'I') nesColor = '#ffffff'
        else nesColor = pal.prim

        ctx.save()
        ctx.globalAlpha = alpha
        ctx.fillStyle = nesColor
        ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
        ctx.fillStyle = 'rgba(255,255,255,0.55)'
        ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, 2)
        ctx.fillRect(x + 1, y + 1, 2, CELL_SIZE - 2)
        ctx.fillStyle = 'rgba(0,0,0,0.55)'
        ctx.fillRect(x + 1, y + CELL_SIZE - 3, CELL_SIZE - 2, 2)
        ctx.fillRect(x + CELL_SIZE - 3, y + 1, 2, CELL_SIZE - 2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x + 4, y + 4, 3, 3)
        ctx.restore()
        return
      }

      const color = (isCustomTheme && pieceKey) ? (colorMap[pieceKey] ?? rawColor) : rawColor
      ctx.save()
      ctx.globalAlpha = alpha
      switch (theme) {
        case 'dmg': {
          ctx.fillStyle = color
          ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4)
          break
        }
        case 'blueprint': {
          // Cross-hatch fill clipped to cell
          ctx.save()
          ctx.beginPath(); ctx.rect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.clip()
          ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 0.5 + (0.5 * qualityMultiplier)
          for (let i = -CELL_SIZE; i < CELL_SIZE * 2; i += 5) {
            ctx.beginPath(); ctx.moveTo(x + i, y + 1); ctx.lineTo(x + i + CELL_SIZE, y + CELL_SIZE - 1); ctx.stroke()
            ctx.beginPath(); ctx.moveTo(x + i + CELL_SIZE, y + 1); ctx.lineTo(x + i, y + CELL_SIZE - 1); ctx.stroke()
          }
          ctx.restore()
          // Coloured border
          ctx.strokeStyle = color; ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Bolt circles at corners
          ctx.fillStyle = 'rgba(255,255,255,0.60)'
          ;[[x+3,y+3],[x+CELL_SIZE-3,y+3],[x+3,y+CELL_SIZE-3],[x+CELL_SIZE-3,y+CELL_SIZE-3]]
            .forEach(([bx,by]) => { ctx.beginPath(); ctx.arc(bx, by, 1.5, 0, Math.PI * 2); ctx.fill() })
          break
        }
        case 'sketch': {
          const p = 2; const x1 = x + p, y1 = y + p, w = CELL_SIZE - p*2, h = CELL_SIZE - p*2
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.moveTo(x1 + 4, y1 + 1)
          ctx.quadraticCurveTo(x1 + w * 0.5, y1 - 1, x1 + w - 2, y1 + 2)
          ctx.quadraticCurveTo(x1 + w + 1, y1 + h * 0.4, x1 + w - 1, y1 + h - 2)
          ctx.quadraticCurveTo(x1 + w * 0.5, y1 + h + 1, x1 + 2, y1 + h - 1)
          ctx.quadraticCurveTo(x1 - 1, y1 + h * 0.6, x1 + 4, y1 + 1)
          ctx.closePath(); ctx.fill()
          ctx.strokeStyle = 'rgba(60,40,10,0.55)'; ctx.lineWidth = 1.5; ctx.stroke()
          break
        }
        case 'bauhaus': {
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          if (pieceKey === 'I') {
            ctx.fillStyle = 'rgba(0,0,0,0.22)'
            for (let sy = y + 4; sy < y + CELL_SIZE - 1; sy += 5) ctx.fillRect(x + 1, sy, CELL_SIZE - 2, 2)
          } else if (pieceKey === 'O') {
            ctx.fillStyle = 'rgba(0,0,0,0.28)'
            for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
              ctx.beginPath(); ctx.arc(x + 7 + dx * 10, y + 7 + dy * 10, 2, 0, Math.PI * 2); ctx.fill()
            }
          } else if (pieceKey === 'Z') {
            ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.clip()
            ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2
            for (let i = -CELL_SIZE; i < CELL_SIZE * 2; i += 5) {
              ctx.beginPath(); ctx.moveTo(x + i, y + 1); ctx.lineTo(x + i + CELL_SIZE, y + CELL_SIZE - 1); ctx.stroke()
            }
            ctx.restore()
          } else if (pieceKey === 'S') {
            for (let sx = x + 4; sx < x + CELL_SIZE - 1; sx += 5) {
              ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(sx, y + 1, 2, CELL_SIZE - 2)
            }
          }
          ctx.strokeStyle = '#000000'; ctx.lineWidth = 1
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          break
        }
        case 'stone': {
          const p = 1, cs = CELL_SIZE - 2, cr = 3
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.moveTo(x+p+cr, y+p); ctx.lineTo(x+p+cs-cr, y+p); ctx.lineTo(x+p+cs, y+p+cr)
          ctx.lineTo(x+p+cs, y+p+cs-cr); ctx.lineTo(x+p+cs-cr, y+p+cs)
          ctx.lineTo(x+p+cr, y+p+cs); ctx.lineTo(x+p, y+p+cs-cr); ctx.lineTo(x+p, y+p+cr)
          ctx.closePath(); ctx.fill()
          ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke()
          break
        }
        case 'wood': {
          const grad = ctx.createLinearGradient(x, y, x + CELL_SIZE * 0.7, y + CELL_SIZE)
          grad.addColorStop(0, adjustHex(color, 22)); grad.addColorStop(0.4, color)
          grad.addColorStop(0.75, color); grad.addColorStop(1, adjustHex(color, -35))
          ctx.fillStyle = grad; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = adjustHex(color, -50); ctx.lineWidth = 1.5
          ctx.strokeRect(x + 2.5, y + 2.5, CELL_SIZE - 5, CELL_SIZE - 5)
          break
        }
        // ── Natural & Elemental ───────────────────────────────────────────────
        case 'obsidian': {
          // Glossy black fill with glowing edge and inner reflection
          ctx.fillStyle = '#070008'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.shadowColor = color; ctx.shadowBlur = 14 * qualityMultiplier
          ctx.strokeStyle = color; ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
          ctx.shadowBlur = 0
          // Diagonal reflection
          ctx.globalAlpha = alpha * 0.25
          ctx.fillStyle = 'rgba(255,255,255,1)'
          ctx.beginPath()
          ctx.moveTo(x + 2, y + 2); ctx.lineTo(x + CELL_SIZE * 0.55, y + 2)
          ctx.lineTo(x + 2, y + CELL_SIZE * 0.45); ctx.closePath(); ctx.fill()
          break
        }
        case 'biolume': {
          // Semi-transparent ocean-deep fill with bioluminescent glow dots
          ctx.globalAlpha = alpha * 0.70
          ctx.fillStyle = adjustHex(color, -70)
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = alpha
          ctx.shadowColor = color; ctx.shadowBlur = 12 * qualityMultiplier
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
          ctx.shadowBlur = 0
          // Glow dots
          ctx.fillStyle = color
          const dotR = CELL_SIZE * 0.08
          const dots = [[0.25, 0.30], [0.70, 0.65], [0.45, 0.72]]
          for (const [dx, dy] of dots) {
            ctx.globalAlpha = alpha * 0.85
            ctx.beginPath(); ctx.arc(x + dx * CELL_SIZE, y + dy * CELL_SIZE, dotR, 0, Math.PI * 2); ctx.fill()
          }
          break
        }
        case 'frozen': {
          // Icy translucent fill with bevel and bubble
          ctx.globalAlpha = alpha * 0.75
          ctx.fillStyle = adjustHex(color, -30)
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = alpha
          // White top-left bevel
          ctx.fillStyle = 'rgba(255,255,255,0.55)'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, 2)
          ctx.fillRect(x + 1, y + 1, 2, CELL_SIZE - 2)
          // Ice-blue bottom-right shadow
          ctx.fillStyle = 'rgba(100,180,255,0.35)'
          ctx.fillRect(x + 1, y + CELL_SIZE - 3, CELL_SIZE - 2, 2)
          ctx.fillRect(x + CELL_SIZE - 3, y + 1, 2, CELL_SIZE - 2)
          // Air bubble
          ctx.globalAlpha = alpha * 0.55
          ctx.strokeStyle = 'rgba(255,255,255,0.80)'; ctx.lineWidth = 0.8
          ctx.beginPath(); ctx.arc(x + CELL_SIZE * 0.72, y + CELL_SIZE * 0.32, CELL_SIZE * 0.10, 0, Math.PI * 2); ctx.stroke()
          break
        }
        case 'terracotta': {
          // Matte clay fill with darker border and crack line
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = adjustHex(color, -40); ctx.lineWidth = 1.5
          ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4)
          // Subtle crack
          ctx.globalAlpha = alpha * 0.28
          ctx.strokeStyle = adjustHex(color, -60); ctx.lineWidth = 0.8
          ctx.beginPath()
          ctx.moveTo(x + CELL_SIZE * 0.35, y + 2)
          ctx.lineTo(x + CELL_SIZE * 0.50, y + CELL_SIZE * 0.55)
          ctx.lineTo(x + CELL_SIZE * 0.65, y + CELL_SIZE - 2)
          ctx.stroke()
          break
        }
        case 'amber': {
          // Radial gradient (warm centre) with fossil oval
          const ag = ctx.createRadialGradient(
            x + CELL_SIZE * 0.42, y + CELL_SIZE * 0.38, 1,
            x + CELL_SIZE * 0.5,  y + CELL_SIZE * 0.5,  CELL_SIZE * 0.65)
          ag.addColorStop(0, adjustHex(color, 35)); ag.addColorStop(0.5, color); ag.addColorStop(1, adjustHex(color, -30))
          ctx.fillStyle = ag
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.shadowColor = color; ctx.shadowBlur = 8 * qualityMultiplier
          ctx.strokeStyle = adjustHex(color, 18); ctx.lineWidth = 1
          ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
          ctx.shadowBlur = 0
          // Fossil oval
          ctx.globalAlpha = alpha * 0.22
          ctx.strokeStyle = adjustHex(color, -55); ctx.lineWidth = 1
          ctx.beginPath()
          ctx.ellipse(x + CELL_SIZE * 0.5, y + CELL_SIZE * 0.5, CELL_SIZE * 0.22, CELL_SIZE * 0.13, 0.4, 0, Math.PI * 2); ctx.stroke()
          break
        }
        // ── Art & Design ─────────────────────────────────────────────────────
        case 'ukiyo': {
          // Flat fill + bold black ink outline + sinusoidal wave stroke
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = '#111111'; ctx.lineWidth = 2
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Wave across mid-cell
          ctx.globalAlpha = alpha * 0.45
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8
          ctx.beginPath()
          const wMid = y + CELL_SIZE * 0.52
          ctx.moveTo(x + 1, wMid)
          for (let wx = 0; wx <= CELL_SIZE - 2; wx++) {
            ctx.lineTo(x + 1 + wx, wMid + Math.sin((wx / (CELL_SIZE - 2)) * Math.PI * 2) * (CELL_SIZE * 0.12))
          }
          ctx.stroke()
          break
        }
        case 'vaporwave': {
          // Marble-like linear gradient, no strong outline
          const vg = ctx.createLinearGradient(x, y, x + CELL_SIZE, y + CELL_SIZE)
          vg.addColorStop(0, 'rgba(255,255,255,0.72)'); vg.addColorStop(0.4, color); vg.addColorStop(1, adjustHex(color, -20))
          ctx.fillStyle = vg
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.shadowColor = color; ctx.shadowBlur = 10 * qualityMultiplier
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1
          ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
          ctx.shadowBlur = 0
          break
        }
        case 'stained': {
          // Semi-transparent fill with bold black lead outline and light-ray top gradient
          ctx.globalAlpha = alpha * 0.82
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = alpha
          ctx.strokeStyle = '#111111'; ctx.lineWidth = 2.5
          ctx.strokeRect(x + 1.25, y + 1.25, CELL_SIZE - 2.5, CELL_SIZE - 2.5)
          // Light ray from top
          const sg = ctx.createLinearGradient(x + 1, y + 1, x + 1, y + CELL_SIZE * 0.45)
          sg.addColorStop(0, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.fillStyle = sg
          ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE * 0.45 - 2)
          break
        }
        case 'popart': {
          // Flat fill + Ben-Day dot grid + thick black outline
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = '#111111'; ctx.lineWidth = 2
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Ben-Day dots
          ctx.globalAlpha = alpha * 0.28
          ctx.fillStyle = 'rgba(255,255,255,1)'
          const dotSpacing = CELL_SIZE / 4
          for (let di = 0.5; di < 4; di++) {
            for (let dj = 0.5; dj < 4; dj++) {
              ctx.beginPath()
              ctx.arc(x + di * dotSpacing, y + dj * dotSpacing, dotSpacing * 0.28, 0, Math.PI * 2); ctx.fill()
            }
          }
          break
        }
        // ── Tech & Overflow ──────────────────────────────────────────────────
        case 'terminal': {
          // Dark fill + centered monospace letter
          ctx.fillStyle = 'rgba(0,8,0,0.88)'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.shadowColor = color; ctx.shadowBlur = 8 * qualityMultiplier
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
          ctx.shadowBlur = 0
          break
        }
        case 'circuit': {
          // Dark PCB fill with gold trace lines and corner pads
          ctx.fillStyle = 'rgba(4,16,4,0.92)'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.shadowColor = color; ctx.shadowBlur = 6 * qualityMultiplier
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4)
          ctx.shadowBlur = 0
          // Trace lines
          ctx.globalAlpha = alpha * 0.70
          ctx.strokeStyle = color; ctx.lineWidth = 1.2
          // Horizontal trace
          ctx.beginPath(); ctx.moveTo(x + 1, y + CELL_SIZE * 0.5); ctx.lineTo(x + CELL_SIZE * 0.35, y + CELL_SIZE * 0.5); ctx.stroke()
          ctx.beginPath(); ctx.moveTo(x + CELL_SIZE * 0.65, y + CELL_SIZE * 0.5); ctx.lineTo(x + CELL_SIZE - 1, y + CELL_SIZE * 0.5); ctx.stroke()
          // Vertical trace
          ctx.beginPath(); ctx.moveTo(x + CELL_SIZE * 0.5, y + 1); ctx.lineTo(x + CELL_SIZE * 0.5, y + CELL_SIZE * 0.35); ctx.stroke()
          ctx.beginPath(); ctx.moveTo(x + CELL_SIZE * 0.5, y + CELL_SIZE * 0.65); ctx.lineTo(x + CELL_SIZE * 0.5, y + CELL_SIZE - 1); ctx.stroke()
          // Center pad
          ctx.globalAlpha = alpha
          ctx.fillStyle = color
          ctx.beginPath(); ctx.arc(x + CELL_SIZE * 0.5, y + CELL_SIZE * 0.5, CELL_SIZE * 0.12, 0, Math.PI * 2); ctx.fill()
          break
        }
        case 'lego': {
          // Glossy bright fill + circular stud on top
          const lg = ctx.createLinearGradient(x + 1, y + 1, x + CELL_SIZE - 1, y + CELL_SIZE - 1)
          lg.addColorStop(0, adjustHex(color, 28)); lg.addColorStop(0.5, color); lg.addColorStop(1, adjustHex(color, -28))
          ctx.fillStyle = lg; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = adjustHex(color, -55); ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Stud circle
          const studR = CELL_SIZE * 0.24
          const studX = x + CELL_SIZE * 0.5, studY = y + CELL_SIZE * 0.5
          ctx.fillStyle = adjustHex(color, 15)
          ctx.beginPath(); ctx.arc(studX, studY, studR, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = adjustHex(color, -40); ctx.lineWidth = 1
          ctx.beginPath(); ctx.arc(studX, studY, studR, 0, Math.PI * 2); ctx.stroke()
          // Stud highlight
          ctx.globalAlpha = alpha * 0.55
          ctx.fillStyle = 'rgba(255,255,255,1)'
          ctx.beginPath(); ctx.arc(studX - studR * 0.3, studY - studR * 0.3, studR * 0.38, 0, Math.PI * 2); ctx.fill()
          break
        }
        case 'copper': {
          // Metallic gradient (highlight → mid → dark base) + reflective bevel
          const cg = ctx.createLinearGradient(x + 1, y + 1, x + 1, y + CELL_SIZE - 1)
          cg.addColorStop(0,   adjustHex(color, 40))
          cg.addColorStop(0.35, color)
          cg.addColorStop(0.75, adjustHex(color, -15))
          cg.addColorStop(1,   adjustHex(color, -45))
          ctx.fillStyle = cg; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Top highlight bevel
          ctx.globalAlpha = alpha * 0.50
          ctx.fillStyle = 'rgba(255,255,255,1)'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, 2)
          ctx.fillRect(x + 1, y + 1, 2, CELL_SIZE - 2)
          ctx.globalAlpha = alpha
          ctx.strokeStyle = adjustHex(color, -50); ctx.lineWidth = 1
          ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4)
          break
        }
        default: {
          // Bloom fill
          ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = (blur * 1.6) * qualityMultiplier
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          // Top-left highlight bevel
          ctx.shadowBlur = 0; ctx.globalAlpha = alpha * 0.40
          ctx.fillStyle = 'rgba(255,255,255,1)'
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, 3)
          ctx.fillRect(x + 1, y + 1, 3, CELL_SIZE - 2)
          // Bottom-right shadow bevel
          ctx.fillStyle = 'rgba(0,0,0,0.50)'
          ctx.fillRect(x + 1, y + CELL_SIZE - 4, CELL_SIZE - 2, 3)
          ctx.fillRect(x + CELL_SIZE - 4, y + 1, 3, CELL_SIZE - 2)
        }
      }
      ctx.restore()
    }

    const drawCatCell = (ctx, x, y) => {
      ctx.save()
      // Clip and rotate the cat texture within the cell, meme-style
      ctx.beginPath(); ctx.rect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.clip()
      const cx = x + CELL_SIZE / 2, cy = y + CELL_SIZE / 2
      ctx.translate(cx, cy)
      const t = Date.now()
      const base = ((x + y) * 0.003) // per-cell phase offset
      const ang = base + (t * 0.002)  // ~1.4 rad/sec
      ctx.rotate(ang)
      if (catImg.complete) {
        // Draw centered, slightly overfill for coverage when rotated
        const drawSize = CELL_SIZE
        const dx = -drawSize / 2 + 0.0, dy = -drawSize / 2 + 0.0
        try { ctx.drawImage(catImg, 0, 0, catImg.width, catImg.height, dx, dy, drawSize, drawSize) } catch {}
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      // Bright outline
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = '#a855f7'
      ctx.lineWidth = 1.25
      ctx.strokeRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3)
      ctx.restore()
    }

    const drawGhost = (ctx, x, y, pieceType) => {
      const color = (isCustomTheme ? (colorMap[pieceType] ?? PIECES[pieceType].color) : PIECES[pieceType].color)
      ctx.save()
      switch (theme) {
        case 'dmg':
          ctx.globalAlpha = 0.22; ctx.fillStyle = '#306230'
          ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4)
          break
        case 'blueprint':
          ctx.globalAlpha = 0.55; ctx.setLineDash([3, 3])
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.setLineDash([])
          break
        case 'sketch':
          ctx.globalAlpha = 0.35; ctx.setLineDash([3, 2])
          ctx.strokeStyle = 'rgba(117, 111, 102, 0.91)'; ctx.lineWidth = 1.2
          ctx.strokeRect(x + 3, y + 3, CELL_SIZE - 6, CELL_SIZE - 6)
          ctx.setLineDash([])
          break
        case 'bauhaus':
          ctx.globalAlpha = 0.35; ctx.setLineDash([3, 3])
          ctx.strokeStyle = color; ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.setLineDash([])
          break
        case 'stone': {
          ctx.globalAlpha = 0.30; ctx.fillStyle = '#9A9A9A'
          const p = 1, cs = CELL_SIZE - 2, cr = 3
          ctx.beginPath()
          ctx.moveTo(x+p+cr, y+p); ctx.lineTo(x+p+cs-cr, y+p); ctx.lineTo(x+p+cs, y+p+cr)
          ctx.lineTo(x+p+cs, y+p+cs-cr); ctx.lineTo(x+p+cs-cr, y+p+cs)
          ctx.lineTo(x+p+cr, y+p+cs); ctx.lineTo(x+p, y+p+cs-cr); ctx.lineTo(x+p, y+p+cr)
          ctx.closePath(); ctx.fill()
          break
        }
        case 'wood':
          ctx.globalAlpha = 0.30; ctx.setLineDash([3, 3])
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.setLineDash([])
          break
        case 'obsidian':
        case 'biolume':
        case 'vaporwave':
        case 'stained':
        case 'terminal':
        case 'circuit':
        case 'copper':
          ctx.globalAlpha = 0.28
          ctx.fillStyle = color; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = 0.70
          ctx.shadowColor = color; ctx.shadowBlur = 8 * qualityMultiplier
          ctx.strokeStyle = color; ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1.75, y + 1.75, CELL_SIZE - 3.5, CELL_SIZE - 3.5)
          break
        case 'frozen':
          ctx.globalAlpha = 0.35
          ctx.fillStyle = 'rgba(180,220,255,0.40)'; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.strokeStyle = 'rgba(200,240,255,0.70)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2])
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.setLineDash([])
          break
        case 'terracotta':
        case 'amber':
          ctx.globalAlpha = 0.28; ctx.setLineDash([3, 3])
          ctx.strokeStyle = color; ctx.lineWidth = 1
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.setLineDash([])
          break
        case 'ukiyo':
          ctx.globalAlpha = 0.35; ctx.setLineDash([4, 2])
          ctx.strokeStyle = color; ctx.lineWidth = 1.5
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.setLineDash([])
          break
        case 'popart':
        case 'lego':
          ctx.globalAlpha = 0.30
          ctx.fillStyle = color; ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = 0.60
          ctx.strokeStyle = '#111111'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3])
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2); ctx.setLineDash([])
          break
        default:
          // Visible fill + bright outline for dark neon theme
          ctx.globalAlpha = 0.30
          ctx.fillStyle = color
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          ctx.globalAlpha = 0.72
          ctx.strokeStyle = color
          ctx.lineWidth = 1.5
          ctx.shadowColor = color
          ctx.shadowBlur = 8 * qualityMultiplier
          ctx.strokeRect(x + 1.75, y + 1.75, CELL_SIZE - 3.5, CELL_SIZE - 3.5)
      }
      ctx.restore()
    }

    ctx.save()

    // Screen shake (multiplied by user's shake intensity setting)
    const classicPalette = NES_PALETTES[Math.max(0, state.level ?? 0) % 10]
    if (!isClassic && state.shake > 0.5) {
      const shakeIntensity = state.shake * screenShakeMultiplier
      const sx = (Math.random() - 0.5) * shakeIntensity
      const sy = (Math.random() - 0.5) * shakeIntensity * 0.5
      ctx.translate(sx, sy)
    }

    ctx.clearRect(-20, -20, cW + 40, cH + 40)

    // Background — zone gradient (default) or flat theme colour
    const themeBg = (colorMode === 'light' ? CANVAS_BG_LIGHT : CANVAS_BG_DARK)[theme]
    const isUltimateMode = state.mode === GAME_MODE.ULTIMATE
    const modeStyle = !isClassic ? MODE_BOARD_STYLES[state.mode] : null
    if (isClassic) {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, cW, cH)
    } else if (boardAlpha !== undefined) {
      // Semi-transparent board so the world background shows through but the board is still visible
      ctx.globalAlpha = boardAlpha
      ctx.fillStyle = '#04060e'
      ctx.fillRect(-20, -20, cW + 40, cH + 40)
      ctx.globalAlpha = 1
    } else if (bgTheme) {
      // Semi-transparent board when a world background is active
      ctx.globalAlpha = 0.48
      ctx.fillStyle = '#04060e'
      ctx.fillRect(-20, -20, cW + 40, cH + 40)
      ctx.globalAlpha = 1
    } else if (isUltimateMode) {
      // Ensure matrix transparency in Ultimate even without a bgTheme
      ctx.globalAlpha = 0.48
      ctx.fillStyle = '#04060e'
      ctx.fillRect(-20, -20, cW + 40, cH + 40)
      ctx.globalAlpha = 1
    } else if (state.zoneActive && !themeBg) {
      const progress = state.zoneTimer / ZONE_DURATION_MS
      const grad = ctx.createLinearGradient(0, 0, 0, cH)
      grad.addColorStop(0, `hsl(${200 + progress * 60}, 80%, 8%)`)
      grad.addColorStop(1, `hsl(${240 + progress * 40}, 90%, 5%)`)
      ctx.globalAlpha = BOARD_BASE_ALPHA
      ctx.fillStyle = grad
      ctx.fillRect(-20, -20, cW + 40, cH + 40)
      ctx.globalAlpha = 1
    } else {
      ctx.globalAlpha = BOARD_BASE_ALPHA
      ctx.fillStyle = themeBg ?? '#090b16'
      ctx.fillRect(-20, -20, cW + 40, cH + 40)
      ctx.globalAlpha = 1
    }

    // Mode atmosphere is a translucent wash over the existing theme/world
    // background, never a replacement for either one.
    let purifyPressure = 0
    if (modeStyle) {
      ctx.save()
      ctx.fillStyle = modeStyle.well
      ctx.fillRect(0, 0, cW, cH)
      if (state.mode === 'zen') {
        const breath = 0.5 + 0.5 * Math.sin(Date.now() * (Math.PI * 2 / 6000))
        const sanctuary = ctx.createLinearGradient(0, 0, cW, cH)
        sanctuary.addColorStop(0, 'rgba(167, 243, 208, 0.035)')
        sanctuary.addColorStop(0.52, 'rgba(148, 163, 184, 0.015)')
        sanctuary.addColorStop(1, 'rgba(167, 243, 208, 0.075)')
        ctx.globalAlpha = 0.55 + breath * 0.45
        ctx.fillStyle = sanctuary
        ctx.fillRect(0, 0, cW, cH)
      } else if (state.mode === 'purify') {
        let infectedCells = 0
        for (let y = 0; y < BOARD_HEIGHT; y += 1) {
          let infectedInRow = false
          for (let x = 0; x < BOARD_WIDTH; x += 1) {
            if (state.board[y]?.[x] === 'INF') {
              infectedCells += 1
              infectedInRow = true
            }
          }
          if (infectedInRow) {
            ctx.fillStyle = 'rgba(236, 72, 153, 0.075)'
            ctx.fillRect(0, y * CELL_SIZE, cW, CELL_SIZE)
          }
        }
        purifyPressure = clamp01(infectedCells / (BOARD_WIDTH * 7))
      }
      ctx.restore()
    }

    // Cat rotating background in meme mode (subtle, behind grid)
    if (!isClassic && state.useMemeBlocks && catImg.complete) {
      ctx.save()
      const cx = cW / 2, cy = cH / 2
      ctx.translate(cx, cy)
      const now = Date.now()
      // Base slow spin with occasional "meme" burst (~every 5s, ~600ms duration, pseudo-random)
      const period = 5000
      const burstWindow = 600
      const phase = Math.floor(now / period)
      const seed = Math.abs(Math.sin(phase * 12.9898 + 78.233)) % 1
      const inBurst = (now % period) < burstWindow && seed > 0.4
      let speed = 0.0012 + (inBurst ? 0.02 : 0) // super fast during burst
      // Subtle jitter so it doesn't feel mechanical
      speed *= (1 + 0.18 * Math.sin(now * 0.0007))
      const ang = (now * speed) % (Math.PI * 2)
      ctx.rotate(ang)
      ctx.globalAlpha = 0.10
      const size = Math.max(cW, cH) * 1.35
      try { ctx.drawImage(catImg, 0, 0, catImg.width, catImg.height, -size / 2, -size / 2, size, size) } catch {}
      ctx.restore()
      ctx.globalAlpha = 1
    }

    // Ultimate mode: animated floor indicator band behind the grid
    if (state.mode === GAME_MODE.ULTIMATE && !state.gameOver) {
      const w = BOARD_WIDTH * CELL_SIZE
      const h = BOARD_HEIGHT * CELL_SIZE
      const tNow = Date.now()

      // Progress towards next floor (lines cleared / target)
      const lines = Math.max(0, state.towerFloorLines || 0)
      const target = Math.max(1, state.towerFloorTarget || 1)
      const prog = Math.max(0, Math.min(1, lines / target))

      // Palette per theme for nicer coherence
      const themeToPalette = (th) => {
        switch (th) {
          case 'blueprint': return { a:'rgba(34,211,238,0.22)', b:'rgba(168,85,247,0.10)', tick:'#7dd3fc' }
          case 'bauhaus':  return { a:'rgba(255,200,0,0.25)',  b:'rgba(255,120,0,0.12)', tick:'#fde047' }
          case 'sketch':   return { a:'rgba(120,100,60,0.22)', b:'rgba(220,180,120,0.10)', tick:'#a78b6d' }
          case 'stone':    return { a:'rgba(180,200,220,0.18)', b:'rgba(120,140,160,0.10)', tick:'#cbd5e1' }
          case 'wood':     return { a:'rgba(234,179,8,0.22)',   b:'rgba(190,120,40,0.10)', tick:'#facc15' }
          case 'obsidian': return { a:'rgba(236,72,153,0.24)',  b:'rgba(168,85,247,0.12)', tick:'#f472b6' }
          case 'biolume':  return { a:'rgba(16,185,129,0.24)',  b:'rgba(34,211,238,0.12)', tick:'#34d399' }
          case 'vaporwave':return { a:'rgba(244,114,182,0.26)', b:'rgba(99,102,241,0.12)', tick:'#f472b6' }
          case 'terminal': return { a:'rgba(34,197,94,0.22)',   b:'rgba(16,185,129,0.10)', tick:'#22c55e' }
          default:         return { a:'rgba(168,85,247,0.22)',  b:'rgba(34,211,238,0.10)', tick:'#93c5fd' }
        }
      }
      const bgToPalette = (bg) => {
        switch (bg) {
          case 'lava': case 'volcano': case 'inferno':
            return { a:'rgba(255,120,0,0.26)', b:'rgba(200,40,0,0.12)', tick:'#fb923c' }
          case 'ocean': case 'bubbles':
            return { a:'rgba(56,189,248,0.24)', b:'rgba(34,211,238,0.10)', tick:'#7dd3fc' }
          case 'crystal': case 'glacier':
            return { a:'rgba(180,220,255,0.22)', b:'rgba(120,170,255,0.10)', tick:'#bae6fd' }
          case 'forest':
            return { a:'rgba(34,197,94,0.22)', b:'rgba(101,163,13,0.10)', tick:'#86efac' }
          case 'nebula': case 'stars': case 'blackhole': case 'warp': case 'aurora': case 'oiia':
            return { a:'rgba(168,85,247,0.24)', b:'rgba(34,211,238,0.12)', tick:'#c4b5fd' }
          case 'storm': case 'clouds': case 'matrix': case 'abyss': case 'quake':
            return { a:'rgba(148,163,184,0.20)', b:'rgba(71,85,105,0.10)', tick:'#cbd5e1' }
          default:
            return null
        }
      }
      const pal = (bgTheme && bgToPalette(bgTheme)) || themeToPalette(theme)

      // Compute breathing band height and vertical position
      const baseBarH = CELL_SIZE * 1.6
      const breath = 1 + 0.06 * Math.sin(tNow * 0.003) * (0.3 + 0.7 * prog)
      const barH = baseBarH * breath
      // Move the band up inside the matrix for better visibility
      const rowsUp = 4.5
      const y0 = h - barH - CELL_SIZE * rowsUp

      // Reduce intensity when stack is high (closer to top)
      let topFilled = BOARD_HEIGHT
      for (let ty = 0; ty < BOARD_HEIGHT; ty++) { if (state.board[ty]?.some(c => c)) { topFilled = ty; break } }
      const risk = Math.max(0, Math.min(1, (BOARD_HEIGHT - topFilled) / BOARD_HEIGHT))
      const bandAlpha = Math.max(0.35, Math.min(0.9, 0.9 - 0.45 * risk))

      ctx.save()
      // Soft neon band base
      ctx.globalCompositeOperation = 'screen'
      const baseG = ctx.createLinearGradient(0, y0, 0, y0 + barH)
      baseG.addColorStop(0, pal.a)
      baseG.addColorStop(1, pal.b)
      ctx.globalAlpha = bandAlpha
      ctx.fillStyle = baseG
      ctx.fillRect(0, y0, w, barH)

      // Moving diagonal stripes (animated background texture)
      const stripeW = 18
      const offset = (tNow / 42) % stripeW
      ctx.globalAlpha = 0.14 * (bandAlpha / 0.9)
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      for (let sx = -w; sx < w * 2; sx += stripeW) {
        const x = sx + offset
        ctx.beginPath()
        // Parallelogram stripe slanted towards the right
        ctx.moveTo(x, y0)
        ctx.lineTo(x + 10, y0)
        ctx.lineTo(x + 10, y0 + barH)
        ctx.lineTo(x, y0 + barH)
        ctx.closePath()
        ctx.fill()
      }

      // Discrete tick marks for each line required this floor
      if (target > 1) {
        const step = w / target
        ctx.globalAlpha = 0.22 * (bandAlpha / 0.9)
        ctx.strokeStyle = pal.tick
        ctx.lineWidth = 1
        for (let i = 1; i < target; i++) {
          const x = Math.floor(i * step) + 0.5
          const isMajor = i % 5 === 0
          const th = isMajor ? barH : barH * 0.55
          ctx.beginPath()
          ctx.moveTo(x, y0 + (barH - th))
          ctx.lineTo(x, y0 + barH)
          ctx.stroke()
        }
      }

      // Fill up progress (left → right) with a brighter sheen
      ctx.globalAlpha = 0.55 * (bandAlpha / 0.9)
      const progG = ctx.createLinearGradient(0, y0, 0, h)
      progG.addColorStop(0, 'rgba(255,255,255,0.22)')
      progG.addColorStop(1, 'rgba(255,255,255,0.06)')
      ctx.fillStyle = progG
      ctx.fillRect(0, y0, w * prog, barH)

      // Scanning sparkle across the filled portion
      if (prog > 0.02) {
        const scanX = ((tNow / 900) % 1) * (w * prog)
        const scanW = Math.max(20, w * 0.08)
        const sG = ctx.createLinearGradient(scanX - scanW, 0, scanX + scanW, 0)
        sG.addColorStop(0, 'rgba(255,255,255,0)')
        sG.addColorStop(0.5, 'rgba(255,255,255,0.45)')
        sG.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.globalAlpha = 0.30 * (bandAlpha / 0.9)
        ctx.fillStyle = sG
        ctx.fillRect(0, y0, w * prog, barH)
      }

      // One-frame pulse when a floor is reached
      if (state.towerFloorAdvance) {
        ctx.globalAlpha = 0.45
        const pulseG = ctx.createRadialGradient(w * 0.5, y0 + barH * 0.5, 0, w * 0.5, y0 + barH * 0.5, barH * 1.1)
        pulseG.addColorStop(0, 'rgba(255,255,200,0.55)')
        pulseG.addColorStop(1, 'rgba(255,255,200,0)')
        ctx.fillStyle = pulseG
        ctx.fillRect(0, y0 - barH * 0.2, w, barH * 1.4)
      }

      ctx.restore()
    }

    // Grid lines
    ctx.save()
    ctx.strokeStyle = isClassic ? classicPalette.sec : modeStyle?.grid ?? THEME_GRID[theme] ?? 'rgba(89, 105, 153, 0.2)'
    const gridAlpha = isClassic ? 0.22 : modeStyle ? modeStyle.gridAlpha : (boardAlpha !== undefined)
      ? Math.min(1, boardAlpha * 0.7)
      : (bgTheme ? 0.25 : 1)
    ctx.globalAlpha = gridAlpha
    for (let x = 0; x <= BOARD_WIDTH; x += 1) {
      ctx.beginPath()
      const gridX = isClassic ? x * CELL_SIZE + 0.5 : x * CELL_SIZE
      ctx.moveTo(gridX, 0)
      ctx.lineTo(gridX, BOARD_HEIGHT * CELL_SIZE)
      ctx.stroke()
    }
    for (let y = 0; y <= BOARD_HEIGHT; y += 1) {
      ctx.beginPath()
      const gridY = isClassic ? y * CELL_SIZE + 0.5 : y * CELL_SIZE
      ctx.moveTo(0, gridY)
      ctx.lineTo(BOARD_WIDTH * CELL_SIZE, gridY)
      ctx.stroke()
    }
    ctx.restore()
    if (modeStyle) drawModeGridDetails(ctx, state.mode, state, cW, cH, CELL_SIZE)

    // Board cells
    state.board.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (!cell) return
        if (cell === 'INF') {
          const infColor = (isCustomTheme && colorMap['INF']) ? colorMap['INF'] : INFECTED_COLOR
          const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 400 + x * 0.4 + y * 0.4)
          drawCell(ctx, x * CELL_SIZE, y * CELL_SIZE, infColor, pulse, 18, 'INF')
        } else if (cell === 'ZONE') {
          // Captured zone row — electric cyan glow, fully opaque
          const pulse = 0.8 + 0.2 * Math.sin(Date.now() / 200 + y * 0.5)
          drawCell(ctx, x * CELL_SIZE, y * CELL_SIZE, ZONE_COLOR, pulse, 22, 'ZONE')
        } else if (cell === 'GBG') {
          drawCell(ctx, x * CELL_SIZE, y * CELL_SIZE, GBG_COLOR, 0.85, 4, 'GBG')
        } else {
          if (state.useMemeBlocks && !isClassic) drawCatCell(ctx, x * CELL_SIZE, y * CELL_SIZE)
          else drawCell(ctx, x * CELL_SIZE, y * CELL_SIZE, PIECES[cell].color, 1, 12, cell)
        }
      })
    })

    // Incoming garbage alert — draw vertical red guide bars along left/right
    // edges to the height equal to the number of pending garbage rows. This
    // gives a quick sense of how much of the matrix will be covered.
    if ((state.pendingGarbage ?? 0) > 0) {
      const rowsIncoming = Math.min(BOARD_HEIGHT, Math.max(0, state.pendingGarbage | 0))
      const h = rowsIncoming * CELL_SIZE
      const baseY = BOARD_HEIGHT * CELL_SIZE
      const startY = baseY - h
      const barW = 4
      ctx.save()
      ctx.globalAlpha = 0.85
      ctx.fillStyle = '#f87171'
      ctx.shadowColor = '#f87171'
      ctx.shadowBlur = Math.round(12 * qualityMultiplier)
      // Left edge
      ctx.fillRect(0, startY, barW, h)
      // Right edge
      ctx.fillRect(BOARD_WIDTH * CELL_SIZE - barW, startY, barW, h)
      // Top caps for clarity
      ctx.shadowBlur = 0
      ctx.globalAlpha = 0.9
      ctx.fillRect(0, startY - 2, barW, 2)
      ctx.fillRect(BOARD_WIDTH * CELL_SIZE - barW, startY - 2, barW, 2)
      ctx.restore()
    }

    // Zone floor divider line (glowing separator above captured rows)
    if (state.zoneActive && state.zoneFloor > 0) {
      const divY = (BOARD_HEIGHT - state.zoneFloor) * CELL_SIZE
      ctx.save()
      ctx.strokeStyle = ZONE_COLOR
      ctx.lineWidth = 2
      ctx.shadowColor = ZONE_COLOR
      ctx.shadowBlur = Math.round(12 * qualityMultiplier)
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(Date.now() / 150)
      ctx.beginPath()
      ctx.moveTo(0, divY)
      ctx.lineTo(BOARD_WIDTH * CELL_SIZE, divY)
      ctx.stroke()
      ctx.restore()
    }

    // Synesthesia audio perimeter pulse
    const audioFreq = gameAudioController.getFrequencyData()
    if (!isClassic && audioFreq.energy > 0.04) {
      ctx.save()
      const glowAlpha = Math.min(0.65, audioFreq.bass * 0.85 + audioFreq.energy * 0.3)
      ctx.strokeStyle = state.mode === GAME_MODE.CLASSIC ? '#3cbcfc' : '#00d4ff'
      ctx.lineWidth = 1 + audioFreq.bass * 3
      ctx.shadowColor = state.mode === GAME_MODE.CLASSIC ? '#0058f8' : '#00f0ff'
      ctx.shadowBlur = Math.round((8 + audioFreq.bass * 16) * qualityMultiplier)
      ctx.globalAlpha = glowAlpha
      ctx.strokeRect(0.5, 0.5, BOARD_WIDTH * CELL_SIZE - 1, BOARD_HEIGHT * CELL_SIZE - 1)
      ctx.restore()
    }

    // Ghost piece (suppressed in Classic mode)
    if (state.mode !== GAME_MODE.CLASSIC && state.ghostY !== null) {
      state.current.matrix.forEach((row, py) => {
        row.forEach((cell, px) => {
          if (!cell) return
          const gx = (state.current.x + px) * CELL_SIZE
          const gy = (state.ghostY + py) * CELL_SIZE
          if (state.ghostY + py >= 0) drawGhost(ctx, gx, gy, state.current.type)
        })
      })
    }

    // Active piece
    state.current.matrix.forEach((row, py) => {
      row.forEach((cell, px) => {
        if (!cell) return
        const x = state.current.x + px
        const y = state.current.y + py
        if (y >= 0) {
          if (state.useMemeBlocks) drawCatCell(ctx, x * CELL_SIZE, y * CELL_SIZE)
          else drawCell(ctx, x * CELL_SIZE, y * CELL_SIZE, PIECES[state.current.type].color, 1, 12, state.current.type)
        }
      })
    })

    // ── Active-piece boss effect overlays ─────────────────────────────────
    // 'poison'  → sickly green tint + skull dots
    // 'rotlock' → purple vine overlay
    if (!isClassic && (activePieceEffect === 'poison' || activePieceEffect === 'rotlock')) {
      const tNow = Date.now()
      const pulse = 0.5 + 0.5 * Math.sin(tNow / 260)
      state.current.matrix.forEach((row, py) => {
        row.forEach((cell, px) => {
          if (!cell) return
          const bx = (state.current.x + px) * CELL_SIZE
          const by = (state.current.y + py) * CELL_SIZE
          if (state.current.y + py < 0) return
          ctx.save()
          if (activePieceEffect === 'poison') {
            // Green tint wash
            ctx.globalAlpha = 0.45 + 0.15 * pulse
            ctx.fillStyle = '#22ff66'
            ctx.fillRect(bx + 1, by + 1, CELL_SIZE - 2, CELL_SIZE - 2)
            // Skull-dot cluster (3 tiny circles)
            ctx.globalAlpha = 0.90
            ctx.fillStyle = '#004400'
            const dots = [[0.28, 0.30], [0.62, 0.58], [0.48, 0.72]]
            for (const [dx, dy] of dots) {
              ctx.beginPath()
              ctx.arc(bx + dx * CELL_SIZE, by + dy * CELL_SIZE, 1.8, 0, Math.PI * 2)
              ctx.fill()
            }
            // Bright outline
            ctx.globalAlpha = 0.80 + 0.20 * pulse
            ctx.strokeStyle = '#44ff88'
            ctx.lineWidth = 1.2
            ctx.shadowColor = '#44ff88'; ctx.shadowBlur = 6 * qualityMultiplier
            ctx.strokeRect(bx + 1, by + 1, CELL_SIZE - 2, CELL_SIZE - 2)
          } else {
            // rotlock: purple vine tendrils
            ctx.globalAlpha = 0.40 + 0.20 * pulse
            ctx.fillStyle = '#aa44ff'
            ctx.fillRect(bx + 1, by + 1, CELL_SIZE - 2, CELL_SIZE - 2)
            // Cross crack lines
            ctx.globalAlpha = 0.85
            ctx.strokeStyle = '#55ff44'
            ctx.lineWidth = 1.5
            ctx.shadowColor = '#55ff44'; ctx.shadowBlur = 5 * qualityMultiplier
            const mid = CELL_SIZE / 2
            ctx.beginPath()
            ctx.moveTo(bx + 2, by + mid); ctx.lineTo(bx + CELL_SIZE - 2, by + mid)
            ctx.moveTo(bx + mid, by + 2); ctx.lineTo(bx + mid, by + CELL_SIZE - 2)
            ctx.stroke()
            // Corner spirals (simple arcs)
            ctx.globalAlpha = 0.65 + 0.20 * pulse
            ctx.strokeStyle = '#88ff66'; ctx.lineWidth = 1; ctx.shadowBlur = 4 * qualityMultiplier
            ctx.beginPath()
            ctx.arc(bx + 4, by + 4, 3.5, 0, Math.PI * 1.5); ctx.stroke()
            ctx.beginPath()
            ctx.arc(bx + CELL_SIZE - 4, by + CELL_SIZE - 4, 3.5, Math.PI, Math.PI * 2.5); ctx.stroke()
          }
          ctx.restore()
        })
      })
    }
    const effs = Array.isArray(selectedEffectRef.current) ? selectedEffectRef.current : []
    // Helpers for trails effect
    const drawTrails = () => {
      const items = trailsRef.current
      for (let i = items.length - 1; i >= 0; i--) {
        const t = items[i]
        ctx.globalAlpha = t.a
        ctx.fillStyle = t.color
        ctx.fillRect(t.x + 4, t.y + 4, CELL_SIZE - 8, CELL_SIZE - 8)
        t.a *= 0.90
        if (t.a < 0.03) items.splice(i, 1)
      }
      ctx.globalAlpha = 1
    }
    const pushTrailFromCurrent = () => {
      const cur = state.current
      if (!cur || !cur.matrix) return
      const col = (PIECE_COLOR_MAPS[theme]?.[cur.type]) || (PIECES[cur.type]?.color) || '#fff'
      // Capture a few blocks (sparse) to avoid heavy overdraw
      for (let ry = 0; ry < cur.matrix.length; ry++) {
        for (let rx = 0; rx < cur.matrix[ry].length; rx++) {
          if (!cur.matrix[ry][rx]) continue
          const px = (cur.x + rx) * CELL_SIZE
          const py = (cur.y + ry) * CELL_SIZE
          if (py >= 0) trailsRef.current.push({ x: px, y: py, a: 0.40, color: col })
        }
      }
    }
    if (!isClassic && effs.includes('effect_trails')) {
      pushTrailFromCurrent()
      drawTrails()
    }
    if (!isClassic && effs.includes('effect_holographic')) {
      const g = ctx.createLinearGradient(0, 0, cW, cH)
      g.addColorStop(0, 'rgba(0,255,255,0.08)')
      g.addColorStop(0.5, 'rgba(255,0,255,0.06)')
      g.addColorStop(1, 'rgba(0,255,128,0.08)')
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(pulseRef.current * 0.7)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, cW, cH)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    if (!isClassic && effs.includes('effect_retro_crt')) {
      // Scanlines
      ctx.globalAlpha = 0.08
      ctx.fillStyle = '#000'
      for (let y = 0; y < cH; y += 3) ctx.fillRect(0, y, cW, 1)
      // Vignette overlay
      const vg = ctx.createRadialGradient(cW/2, cH/2, Math.min(cW,cH)*0.35, cW/2, cH/2, Math.max(cW,cH)*0.65)
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.20)')
      ctx.globalAlpha = 1
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, cW, cH)
    }
    if (!isClassic && effs.includes('effect_gridpulse')) {
      const a = 0.03 + 0.03 * (0.5 + 0.5 * Math.sin(pulseRef.current * 0.9))
      ctx.save()
      ctx.globalAlpha = a
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'
      for (let x = 0; x <= BOARD_WIDTH; x += 1) { ctx.beginPath(); ctx.moveTo(x * CELL_SIZE, 0); ctx.lineTo(x * CELL_SIZE, BOARD_HEIGHT * CELL_SIZE); ctx.stroke() }
      for (let y = 0; y <= BOARD_HEIGHT; y += 1) { ctx.beginPath(); ctx.moveTo(0, y * CELL_SIZE); ctx.lineTo(BOARD_WIDTH * CELL_SIZE, y * CELL_SIZE); ctx.stroke() }
      ctx.restore()
    }
    if (!isClassic && effs.includes('effect_sparkles')) {
      ctx.save()
      const seed = Math.floor(pulseRef.current * 10)
      const step = 24
      for (let y = step; y < canvas.height; y += step) {
        for (let x = step; x < canvas.width; x += step) {
          const on = ((x + y + seed * 17) % 97) < 3
          if (!on) continue
          ctx.globalAlpha = 0.5
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(x, y, 1, 1)
        }
      }
      ctx.restore()
    }

    // Zone ambient glow overlay (default themes only)
    if (!isClassic && state.zoneActive && !isCustomTheme) {
      const hue = 200 + (1 - state.zoneTimer / ZONE_DURATION_MS) * 60
      ctx.save()
      ctx.globalAlpha = 0.06 + 0.04 * Math.sin(Date.now() / 180)
      const glow = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        0,
        canvas.width / 2,
        canvas.height / 2,
        canvas.width,
      )
      glow.addColorStop(0, `hsl(${hue}, 100%, 70%)`)
      glow.addColorStop(1, 'transparent')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
    }

    // ── Vignette + scanlines for default (classic/neon) theme ────────────
    if (!isClassic && !isCustomTheme && !isLightTheme) {
      // Vignette
      ctx.save()
      const vig = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.height * 0.3,
        canvas.width / 2, canvas.height / 2, canvas.height * 0.75,
      )
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(1, 'rgba(0,0,0,0.38)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      // Subtle scanlines
      ctx.globalAlpha = 0.045
      ctx.fillStyle = '#000'
      for (let sy = 0; sy < canvas.height; sy += 3) {
        ctx.fillRect(0, sy, canvas.width, 1)
      }
      ctx.restore()
    }

    // Particles
    if (!isClassic) state.particles.forEach((p) => {
      const maxTtl = p.maxTtl ?? 240
      const alpha = Math.max(0, p.ttl / maxTtl)
      const px = p.x * CELL_SIZE
      const py = p.y * CELL_SIZE
      const radius = ((p.size ?? 6) * alpha) / 2
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color ?? '#ffffff'
      if (!isCustomTheme) { ctx.shadowColor = p.color ?? '#ffffff'; ctx.shadowBlur = 10 * qualityMultiplier }
      ctx.beginPath()
      ctx.arc(px, py, Math.max(0.5, radius), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    })

    // Floating text labels (T-SPIN DOUBLE etc.)
    if (!isClassic && state.floatingTexts) {
      state.floatingTexts.forEach((ft) => {
        const alpha = Math.max(0, ft.ttl / ft.maxTtl)
        const fy = ft.y * CELL_SIZE
        ctx.save()
        ctx.globalAlpha = alpha
        if (ft.big) {
          // Large centred label for Tetris / T-Spin Double+ / B2B clears
          const scale = 0.7 + 0.3 * (ft.ttl / ft.maxTtl)   // pops in then fades
          const baseSize = ft.huge ? 28 : 18
          ctx.font = `bold ${Math.round(baseSize * scale)}px monospace`
          const isTSpin  = ft.text.includes('T-SPIN') || ft.text.includes('ALL-SPIN')
          const isTetris = ft.text.includes('TETRIS')
          const isB2B    = ft.text.startsWith('B2B')
          if (isLightTheme) {
            ctx.fillStyle = isB2B ? '#8B6200' : isTetris ? '#006880' : isTSpin ? '#6030A0' : '#2A2A2A'
          } else {
            ctx.fillStyle  = isB2B ? '#ffd700' : isTetris ? '#00e5ff' : isTSpin ? '#cc88ff' : '#ffffff'
            ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = (ft.huge ? 36 : 24) * qualityMultiplier
          }
          const tw = ctx.measureText(ft.text).width
          ctx.fillText(ft.text, (canvas.width - tw) / 2, Math.max(18, fy))
        } else {
          ctx.font = 'bold 13px monospace'
          if (isLightTheme) {
            ctx.fillStyle = '#2A2A2A'
          } else {
            ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#aa66ff'; ctx.shadowBlur = 18 * qualityMultiplier
          }
          const fx = ft.x * CELL_SIZE
          ctx.fillText(ft.text, Math.max(2, Math.min(fx, cW - 130)), Math.max(12, fy))
        }
        ctx.restore()
      })
    }

    if (modeStyle) drawModeFrame(ctx, state.mode, state, cW, cH, CELL_SIZE, purifyPressure)

    if (isClassic) {
      ctx.save()
      const border = 2
      ctx.fillStyle = classicPalette.sec
      ctx.fillRect(0, 0, cW, border)
      ctx.fillRect(0, cH - border, cW, border)
      ctx.fillRect(0, 0, border, cH)
      ctx.fillRect(cW - border, 0, border, cH)
      ctx.fillStyle = classicPalette.prim
      ctx.fillRect(border, border, cW - border * 2, border)
      ctx.fillRect(border, cH - border * 2, cW - border * 2, border)
      ctx.fillRect(border, border, border, cH - border * 2)
      ctx.fillRect(cW - border * 2, border, border, cH - border * 2)
      ctx.restore()
    }

    ctx.restore()
  }, [state, theme, colorMode, bgTheme, renderQuality, cellSize])

  const handlePointerDown = (event) => {
    event.preventDefault()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
    // Register pointer for multi-finger detection
    if (event.pointerType === "touch") {
      activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY, time: performance.now() })
      if (activePointersRef.current.size >= 2) {
        const points = Array.from(activePointersRef.current.values())
        pinchRef.current = { distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) }
        // Two-finger gesture: fire two-finger tap when the second contact arrives
        if (activePointersRef.current.size === 2) {
          const times = Array.from(activePointersRef.current.values()).map(pointer => pointer.time)
          if (Math.abs(times[0] - times[1]) < TAP_MULTI_WINDOW_MS) {
            setTimeout(() => onTwoFingerTap?.(), 0)
          }
          // Initialize two-finger swipe tracker (use current touch as start center)
          twoFingerRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY,
            triggered: false,
          }
        }
        // Cancel any in-progress single-finger drag to prevent ghost left/hard-drop inputs
        const prev = touchRef.current
        touchRef.current = null
        clearHorizontalHold()
        if (prev?.dir && prev.dir !== 'up' && prev.dir !== 'horizontal') onDragEnd?.(prev.dir)
        return  // Don't start a new single-finger tracking session for 2nd+ finger
      }
    }
    touchRef.current = {
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      dir: null,
      lastStepX: event.clientX,
    }
  }

  const handlePointerMove = (event) => {
    if (event.pointerType === 'touch' && activePointersRef.current.has(event.pointerId)) {
      activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY, time: performance.now() })
    }
    if (activePointersRef.current.size >= 2 && pinchRef.current && onZoomGesture) {
      const points = Array.from(activePointersRef.current.values())
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      if (distance > 0 && pinchRef.current.distance > 0) {
        onZoomGesture(distance / pinchRef.current.distance)
        pinchRef.current.distance = distance
      }
    }
    // Two-finger swipe-left detection for rewind
    if (activePointersRef.current.size >= 2 && twoFingerRef.current && !twoFingerRef.current.triggered) {
      const tf = twoFingerRef.current
      const dx = event.clientX - tf.startX
      const dy = event.clientY - tf.startY
      const absX = Math.abs(dx)
      const absY = Math.abs(dy)
      if (absX > 48 && absX > absY && dx < 0) {
        tf.triggered = true
        try { onRewindGesture?.() } catch {}
      }
      tf.lastX = event.clientX; tf.lastY = event.clientY
    }
    const start = touchRef.current
    if (!start) return

    const totalDx = event.clientX - start.x
    const totalDy = event.clientY - start.y

    // If locked to vertical gesture (soft drop or hold)
    if (start.dir === 'down' || start.dir === 'up') return

    // Decide initial gesture direction once threshold is crossed
    if (start.dir === null) {
      const absX = Math.abs(totalDx)
      const absY = Math.abs(totalDy)
      if (Math.max(absX, absY) < DRAG_START_PX) return

      if (absY > absX) {
        const dir = totalDy > 0 ? 'down' : 'up'
        start.dir = dir
        onDragBegin(dir)
        return
      }

      // Horizontal gesture initiated
      start.dir = 'horizontal'
      const initialDir = totalDx > 0 ? 'right' : 'left'
      if (callbacksRef.current?.onSwipeStep) callbacksRef.current.onSwipeStep(initialDir)
      else {
        callbacksRef.current?.onDragBegin?.(initialDir)
        callbacksRef.current?.onDragEnd?.(initialDir)
      }
      horizontalHoldTimerRef.current = setTimeout(() => {
        horizontalHoldTimerRef.current = null
        if (touchRef.current !== start || activePointersRef.current.size >= 2) return
        activeSwipeHoldRef.current = initialDir
        if (callbacksRef.current?.onSwipeHold) callbacksRef.current.onSwipeHold(initialDir)
        else callbacksRef.current?.onDragBegin?.(initialDir)
      }, HORIZONTAL_HOLD_MS)
      return
    }

    // Horizontal movement after the first step is ignored; holding initiates repeat.
  }

  const handlePointerUp = (event) => {
    activePointersRef.current.delete(event.pointerId)
    if (activePointersRef.current.size < 2) {
      twoFingerRef.current = null
      pinchRef.current = null
    }
    const start = touchRef.current
    touchRef.current = null
    clearHorizontalHold()
    if (!start) return

    if (start.dir === null) {
      // Single-finger tap (rotate)
      const dx = event.clientX - start.x
      const dy = event.clientY - start.y
      if (Math.abs(dx) < TAP_MAX_PX && Math.abs(dy) < TAP_MAX_PX) {
        onTap?.()
      }
      return
    }

    if (start.dir === 'down') {
      const elapsed = performance.now() - start.t
      const distY   = Math.abs(event.clientY - start.y)
      if (elapsed > 0 && distY / elapsed >= HARD_DROP_VEL_PX_MS) {
        onDragEnd('down')      // clear softDrop before hard drop (prevents sticky speed)
        onHardDrop()           // fast fling → hard drop
      } else {
        onDragEnd('down')      // slow drag released → stop soft-drop
      }
      return
    }

    if (start.dir === 'up') return   // up swipe: action was fired in onDragBegin, nothing to release

    if (start.dir === 'horizontal') {
      return
    }

    onDragEnd(start.dir)   // left / right released
  }

  const handlePointerCancel = (event) => {
    activePointersRef.current.delete(event.pointerId)
    if (activePointersRef.current.size < 2) twoFingerRef.current = null
    const start = touchRef.current
    touchRef.current = null
    clearHorizontalHold()
    if (!start || start.dir === null || start.dir === 'up') return
    if (start.dir === 'horizontal') {
      return
    }
    onDragEnd(start.dir)
  }

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={BOARD_WIDTH * cellSize}
      height={BOARD_HEIGHT * cellSize}
      style={{ touchAction: 'none', width: BOARD_WIDTH * cellSize, height: BOARD_HEIGHT * cellSize }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      role="img"
      aria-label="Tetris game board"
    />
  )
}
