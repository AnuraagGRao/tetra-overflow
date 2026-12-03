import { createBag } from './randomBag'
import { I_KICKS, JLSTZ_KICKS } from './srs'
import { BOARD_HEIGHT, BOARD_WIDTH, PIECES, PIECE_SEQUENCE } from './tetrominoes'

// ── Particle Pool for reduced GC ──────────────────────────────────────────────
const PARTICLE_POOL_SIZE = 500
const particlePool = []
for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
  particlePool.push({ x: 0, y: 0, vx: 0, vy: 0, ttl: 0, maxTtl: 0, color: '', size: 0, gy: 0 })
}
let poolIndex = 0

const createParticle = (props) => {
  const particle = particlePool[poolIndex]
  poolIndex = (poolIndex + 1) % PARTICLE_POOL_SIZE
  Object.assign(particle, props)
  return particle
}

export const GAME_MODE = { NORMAL: 'normal', SPRINT: 'sprint', BLITZ: 'blitz', MASTER: 'master', PURIFY: 'purify', VERSUS: 'versus', ZEN: 'zen', ULTIMATE: 'ultimate', EASY: 'easy', CLASSIC: 'classic' }
// Authentic NES Tetris frame drop table (frames per cell at 60 Hz)
const NES_FRAMES_PER_DROP = [
  48, 43, 38, 33, 28, 23, 18, 13, 8, 6, // Lv 0-9
  5, 5, 5,                              // Lv 10-12
  4, 4, 4,                              // Lv 13-15
  3, 3, 3,                              // Lv 16-18
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,         // Lv 19-28
  1                                     // Lv 29+ Kill Screen
]
const NES_SCORE_BY_CLEAR = [0, 40, 100, 300, 1200]
export const PURIFY_DURATION_MS = 180000
export const BLITZ_DURATION_MS  = 120000
export const SPRINT_LINES       = 40
export const EASY_SPRINT_LINES  = 20  // Easy mode clears only 20 lines to finish
// Ultimate base garbage interval is randomized per run between 10–20s
export const ULTIMATE_BASE_MIN_MS = 17000
export const ULTIMATE_BASE_MAX_MS = 30000
export const ULTIMATE_MIN_GARBAGE_MS     = 5200   // Keep waves readable deep into runs
export const ULTIMATE_GARBAGE_ACCEL      = 0.975  // gentler ramp for mid floors
export const ULTIMATE_ACCEL_STEP_MS      = 32000  // ramp less frequently

// ── Tower Climb constants ─────────────────────────────────────────────────────
export const TOWER_LINES_PER_FLOOR   = 6    // lines needed to advance one floor (increases with floors)
export const TOWER_PREFILL_ROWS      = 5    // garbage rows added at game start (reduced)
export const TOWER_INIT_GARBAGE_MS   = 11000 // initial garbage interval (ms)
export const TOWER_MIN_GARBAGE_MS    = 2800  // minimum garbage interval
export const TOWER_GARBAGE_ACCEL     = 0.91  // interval multiplier per floor (≈9% faster each floor)
export const TOWER_FLOOR_SCORE_BONUS = 500   // score bonus per floor cleared
export const TOWER_MAX_FLOOR         = 99

const SCORE_BY_CLEAR = [0, 100, 300, 500, 800]
const T_SPIN_SCORE = [400, 800, 1200, 1600]
const MINI_T_SPIN_SCORE = [100, 200, 400]
const ALL_SPIN_SCORE = [400, 600, 1000, 1400]
const B2B_MULTIPLIER = 1.5
const ALL_CLEAR_BONUS = 2000   // All Clear bonus points
const SOFT_DROP_MULTIPLIER = 20
export const ZONE_DURATION_MS = 8000
// Zone meter fill per line count (out of 100)
const ZONE_FILL = [0, 2, 4, 7, 10]   // [0, single, double, triple, tetris] — 10 Tetrises = full bar
const PARTICLES_PER_CELL = 3

// Zone duration (ms) based on meter fill % at activation
const zoneDurationFromMeter = (meter) => {
  if (meter >= 100) return 42000
  if (meter >= 75)  return 28000
  if (meter >= 50)  return 18000
  return 10000
}
// Minimum meter to allow activation
export const ZONE_MIN_METER = 25

// Garbage lines sent per clear type in Versus mode
const GARBAGE_BY_LINES = [0, 0, 1, 2, 4]          // 0/1/2/3/4 lines
// Revised Versus attack table
const TSPIN_GARBAGE    = [0, 2, 4, 6]              // tspin 0/1/2/3 lines (double=4, triple=6)
const ALL_CLEAR_GARBAGE = 10                        // All Clear sends 10 lines
const COMBO_GARBAGE    = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5]

const DEFAULT_SETTINGS = {
  das: 110,
  arr: 25,
  sdf: 20,
  lockDelay: 450,
}

export const getZoneTierName = (lines) => {
  if (lines >= 21) return 'KIRISAME'
  if (lines === 20) return 'ULTIMATRIS'
  if (lines >= 18) return 'PERFECTIS'
  if (lines >= 16) return 'DECAHEXATRIS'
  if (lines >= 12) return 'DODECATRIS'
  if (lines >= 8) return 'OCTORIS'
  if (lines >= 4) return 'TETRIS'
  if (lines === 3) return 'TRIPLE'
  if (lines === 2) return 'DOUBLE'
  if (lines === 1) return 'SINGLE'
  return ''
}

const createEmptyBoard = () =>
  Array.from({ length: BOARD_HEIGHT }, () => Array.from({ length: BOARD_WIDTH }, () => null))

const _createInfectedRow = () => {
  const row = Array(BOARD_WIDTH).fill(null)
  const holes = new Set()
  while (holes.size < 3) holes.add(Math.floor(Math.random() * BOARD_WIDTH))
  for (let x = 0; x < BOARD_WIDTH; x++) {
    if (!holes.has(x)) row[x] = 'INF'
  }
  return row
}

// Purify infection timers per difficulty (ms between garbage waves)
export const PURIFY_INFECTION_TIMERS = { easy: 12000, normal: 9000, hard: 6000 }

// Extra multiplier applied to infection timers on touch/mobile devices
// (set via engine.setTouchMultiplier — default 1.0, mobile portrait uses 1.5)
const DEFAULT_TOUCH_MULTIPLIER = 1.0

// Row-based purify board with difficulty-controlled hole count
// difficulty: 'hard' (3 holes) | 'normal' (2 holes) | 'easy' (1 hole)
const createPurifyBoard = (difficulty = 'normal') => {
  const board = createEmptyBoard()
  const holeCount = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 3 : 2
  const infRows = difficulty === 'hard' ? 7 : difficulty === 'normal' ? 5 : 3
  for (let y = BOARD_HEIGHT - infRows; y < BOARD_HEIGHT; y++) {
    const holes = new Set()
    while (holes.size < holeCount) holes.add(Math.floor(Math.random() * BOARD_WIDTH))
    for (let x = 0; x < BOARD_WIDTH; x++) {
      board[y][x] = holes.has(x) ? null : 'INF'
    }
  }
  return board
}

const cloneMatrix = (matrix) => matrix.map((row) => [...row])

const rotateMatrix = (matrix, direction) => {
  const n = matrix.length
  const rotated = Array.from({ length: n }, () => Array.from({ length: n }, () => 0))
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (direction > 0) rotated[x][n - 1 - y] = matrix[y][x]
      else rotated[n - 1 - x][y] = matrix[y][x]
    }
  }
  return rotated
}

const collides = (board, piece, x, y) => {
  for (let py = 0; py < piece.matrix.length; py += 1) {
    for (let px = 0; px < piece.matrix[py].length; px += 1) {
      if (!piece.matrix[py][px]) continue
      const boardX = x + px
      const boardY = y + py
      if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) return true
      if (boardY >= 0 && board[boardY][boardX]) return true
    }
  }
  return false
}

const mergePiece = (board, piece) => {
  for (let py = 0; py < piece.matrix.length; py += 1) {
    for (let px = 0; px < piece.matrix[py].length; px += 1) {
      if (!piece.matrix[py][px]) continue
      const x = piece.x + px
      const y = piece.y + py
      if (y >= 0 && y < BOARD_HEIGHT && x >= 0 && x < BOARD_WIDTH) {
        board[y][x] = piece.type
      }
    }
  }
}

const clearLines = (board) => {
  const rows = []
  const kept = board.filter((row, y) => {
    const filled = row.every(Boolean)
    if (filled) rows.push(y)
    return !filled
  })
  while (kept.length < BOARD_HEIGHT) {
    kept.unshift(Array.from({ length: BOARD_WIDTH }, () => null))
  }
  return { board: kept, rows }
}

const getSpawnX = (matrix) => Math.floor((BOARD_WIDTH - matrix[0].length) / 2)

const createPiece = (type) => {
  const matrix = cloneMatrix(PIECES[type].matrix)
  return {
    type,
    matrix,
    x: getSpawnX(matrix),
    y: -1,
    rotation: 0,
  }
}

const getKicks = (type, from, to) => {
  if (type === 'O') return [[0, 0]]
  const key = `${from}>${to}`
  return (type === 'I' ? I_KICKS : JLSTZ_KICKS)[key] ?? [[0, 0]]
}

const getGhostY = (board, piece) => {
  let ghostY = piece.y
  while (!collides(board, piece, piece.x, ghostY + 1)) ghostY += 1
  return ghostY
}

// T-Spin detection helpers
const isCellFilled = (board, bx, by) => {
  if (bx < 0 || bx >= BOARD_WIDTH || by >= BOARD_HEIGHT) return true
  if (by < 0) return false
  return board[by][bx] !== null
}

const checkTSpin = (board, piece) => {
  if (piece.type !== 'T') return null
  const cx = piece.x + 1
  const cy = piece.y + 1
  const corners = [
    isCellFilled(board, cx - 1, cy - 1), // 0: TL
    isCellFilled(board, cx + 1, cy - 1), // 1: TR
    isCellFilled(board, cx - 1, cy + 1), // 2: BL
    isCellFilled(board, cx + 1, cy + 1), // 3: BR
  ]
  const filled = corners.filter(Boolean).length
  if (filled < 2) return null
  if (filled >= 3) return 'tSpin'
  // Mini T-Spin: exactly 2 filled corners, and both front corners are among them
  // Front corners (the open face of the T) by rotation state:
  // rot 0 = bottom open: BL(2), BR(3); rot 1 = left open: TL(0), BL(2)
  // rot 2 = top open: TL(0), TR(1);    rot 3 = right open: TR(1), BR(3)
  const frontMap = [[2, 3], [0, 2], [0, 1], [1, 3]]
  const front = frontMap[piece.rotation] ?? [2, 3]
  if (front.every((i) => corners[i])) return 'tSpinMini'
  return null
}

const checkImmobile = (board, piece) =>
  collides(board, piece, piece.x - 1, piece.y) &&
  collides(board, piece, piece.x + 1, piece.y) &&
  collides(board, piece, piece.x, piece.y + 1)

const getSpinLabel = (spinType, lines, b2b) => {
  const prefix = b2b ? 'B2B ' : ''
  if (spinType === 'tSpin') {
    const names = ['', 'T-SPIN SINGLE', 'T-SPIN DOUBLE', 'T-SPIN TRIPLE']
    return prefix + (names[lines] ?? 'T-SPIN')
  }
  if (spinType === 'tSpinMini') return `${prefix}MINI T-SPIN`
  if (spinType === 'allSpin') {
    const names = ['', 'ALL-SPIN SINGLE', 'ALL-SPIN DOUBLE', 'ALL-SPIN TRIPLE']
    return prefix + (names[lines] ?? 'ALL-SPIN')
  }
  if (lines === 4) return `${prefix}TETRIS!`
  return ''
}

export class TetrisEngine {
  constructor(settings = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings }
    this.mode = GAME_MODE.NORMAL
    this._topOutHandler = null
    this.touchMultiplier = DEFAULT_TOUCH_MULTIPLIER
    this.infiniteZoneUnlocked = false  // Set to true after S3 completion
    this.reset()
  }

  // Set a multiplier for infection timer intervals (1.0 = default, 1.5 = mobile portrait)
  setTouchMultiplier(mult) {
    this.touchMultiplier = typeof mult === 'number' && mult > 0 ? mult : DEFAULT_TOUCH_MULTIPLIER
  }

  reset(mode = this.mode, purifyDifficulty = this.purifyDifficulty ?? 'normal', options = {}) {
    this.mode = mode
    this.purifyDifficulty = purifyDifficulty
    this.classicStartLevel = mode === GAME_MODE.CLASSIC
      ? Math.min(9, Math.max(0, Math.floor(Number(options?.startLevel) || 0)))
      : 0
    if (mode === GAME_MODE.PURIFY) {
      this.board = createPurifyBoard(purifyDifficulty)
      this.infectedCols = []
    } else {
      this.board = createEmptyBoard()
      this.infectedCols = []
    }
    // Tower Climb: pre-fill bottom rows with garbage (ULTIMATE only — TOWER merged)
    if (mode === GAME_MODE.ULTIMATE) {
      for (let r = 0; r < TOWER_PREFILL_ROWS; r++) {
        const gapCol = Math.floor(Math.random() * BOARD_WIDTH)
        const row = Array(BOARD_WIDTH).fill('GBG')
        row[gapCol] = null
        // place at bottom, stack upward
        this.board[BOARD_HEIGHT - 1 - r] = row
      }
    }
    this.bag = createBag()
    this.queue = []
    this.classicLastPieceIndex = -1
    this.hold = null
    this.canHold = true
    this.score = 0
    this.lines = 0
    this.level = mode === GAME_MODE.CLASSIC ? this.classicStartLevel : 1
    this.gameOver = false
    this.gameOverReason = null
    this.particles = []
    this.floatingTexts = []
    this.gravityTimer = 0
    this.lockTimer = 0
    this.lockResets = 0
    this.lowestY = 0
    this.lockFlash = false
    this.shake = 0
    this.backToBack = false
    this.combo = 0
    this.lastCombo = 0
    this.paused = false
    this.elapsedTime = 0
    this.lastActionWasRotation = false
    this.lastKickIndex = 0
    this.zoneMeter = 0
    this.zoneActive = false
    this.zoneTimer = 0
    this.zoneDuration = 0
    this.zoneLines = 0
    this.zoneEndResult = null
    this.lastClear = null
    this.hardDropped = false
    this.hardDropLockout = 0
    this.pieceLocked = false
    this.pieceHeld = false
    this.b2bCount = 0
    this.infectionAdded = false
    this.blocksPurified = 0
    this.purifyTimer = PURIFY_DURATION_MS
    this.blitzTimer  = BLITZ_DURATION_MS
    const baseInfTimer = (PURIFY_INFECTION_TIMERS[purifyDifficulty] ?? 8000) * this.touchMultiplier
    this.infectionTimer = baseInfTimer + Math.random() * 2000
    this.infectionPeriod = this.infectionTimer
    // Ultimate mode: random garbage timer + meme chaos flag
    this.ultimateGarbageInterval = ULTIMATE_BASE_MIN_MS + Math.random() * (ULTIMATE_BASE_MAX_MS - ULTIMATE_BASE_MIN_MS)
    this.ultimateGarbageTimer = this.ultimateGarbageInterval
    this.ultimateGarbagePeriod = this.ultimateGarbageTimer
    this.ultimateGarbageAdded = false
    this.ultimateChaosTimer = ULTIMATE_ACCEL_STEP_MS
    this.useMemeBlocks = false  // set to true externally once cat image is loaded
    // Tower Climb state
    this.towerFloor        = 1
    this.towerFloorLines   = 0   // lines cleared toward next floor
    this.towerFloorTarget  = TOWER_LINES_PER_FLOOR
    this.towerGarbageTimer = TOWER_INIT_GARBAGE_MS
    this.towerGarbageInterval = TOWER_INIT_GARBAGE_MS
    this.towerFloorAdvance = false  // single-frame flag: floor just advanced
    // Versus / garbage
    this.pendingGarbage = 0 // legacy immediate-applied path
    this.incomingGarbage = 0
    this.incomingDelayLocks = 0
    this.lastGarbage = 0
    // Zone floor (lines captured during Zone sitting at the bottom)
    this.zoneFloor = 0
    // Story mode: when set, level is computed as storyLevelOffset + floor((lines - storyLinesOffset)/10)
    // so gravity stays pegged to the story-defined level and only rises slowly within each level.
    this.storyLevelOffset = 0
    this.storyLinesOffset = 0
    this.horizontalState = {
      left: { active: false, timer: 0, repeat: 0 },
      right: { active: false, timer: 0, repeat: 0 },
    }
    while (this.queue.length < (mode === GAME_MODE.CLASSIC ? 1 : 5)) this.fillQueue()
    this.current = this.nextPiece()
    this.lowestY = this.current.y
    if (collides(this.board, this.current, this.current.x, this.current.y)) {
      this.gameOver = true
      this.gameOverReason = 'topout'
    }
  }

  setSettings(settings) {
    this.settings = { ...this.settings, ...settings }
  }

  fillQueue() {
    if (this.mode === GAME_MODE.CLASSIC) {
      let roll = Math.floor(Math.random() * 8)
      if (roll === 7 || roll === this.classicLastPieceIndex) {
        roll = Math.floor(Math.random() * 7)
      }
      this.classicLastPieceIndex = roll
      this.queue.push(PIECE_SEQUENCE[roll])
      return
    }
    if (!this.bag.length) this.bag = createBag()
    this.queue.push(this.bag.shift())
  }

  nextPiece() {
    const nextType = this.queue.shift()
    this.fillQueue()
    return createPiece(nextType)
  }

  tryMove(direction) {
    const nextX = this.current.x + direction
    if (collides(this.board, this.current, nextX, this.current.y)) return false
    this.current.x = nextX
    this.lastActionWasRotation = false
    if (this.mode !== GAME_MODE.CLASSIC && this.lockResets < 15) { this.lockTimer = 0; this.lockResets += 1 }
    return true
  }

  moveToWall(direction) {
    for (let attempts = 0; attempts < BOARD_WIDTH; attempts += 1) {
      if (!this.tryMove(direction)) break
    }
  }

  tryRotate(direction) {
    const from = this.current.rotation
    const to = (from + direction + 4) % 4
    const rotated = rotateMatrix(this.current.matrix, direction)
    const kicks = this.mode === GAME_MODE.CLASSIC ? [[0, 0]] : getKicks(this.current.type, from, to)
    for (let i = 0; i < kicks.length; i += 1) {
      const [kickX, kickY] = kicks[i]
      const x = this.current.x + kickX
      const y = this.current.y - kickY
      if (!collides(this.board, { ...this.current, matrix: rotated }, x, y)) {
        this.current.matrix = rotated
        this.current.rotation = to
        this.current.x = x
        this.current.y = y
        this.lastActionWasRotation = true
        this.lastKickIndex = i
        if (this.mode !== GAME_MODE.CLASSIC && this.lockResets < 15) { this.lockTimer = 0; this.lockResets += 1 }
        return true
      }
    }
    return false
  }

  holdPiece() {
    if (this.mode === GAME_MODE.CLASSIC) return false
    if (!this.canHold) return false
    const currentType = this.current.type
    this.current = this.hold ? createPiece(this.hold) : this.nextPiece()
    this.hold = currentType
    this.canHold = false
    this.lockTimer = 0
    this.lastActionWasRotation = false
    this.pieceHeld = true
    if (collides(this.board, this.current, this.current.x, this.current.y)) {
      if (this.mode === GAME_MODE.ZEN && this._topOutHandler) {
        this._topOutHandler()
      } else if (this.zoneActive) {
        this.deactivateZone()
        if (collides(this.board, this.current, this.current.x, this.current.y)) {
          this.gameOver = true
          this.gameOverReason = 'topout'
        }
      } else {
        this.gameOver = true
        this.gameOverReason = 'topout'
      }
    }
    return true
  }

  // 180° rotation using full TETR.IO SRS+ kick tables
  tryRotate180() {
    if (this.mode === GAME_MODE.CLASSIC) return false
    const from = this.current.rotation
    const to = (from + 2) % 4
    const rotated = rotateMatrix(rotateMatrix(this.current.matrix, 1), 1)
    const kicks = getKicks(this.current.type, from, to)
    for (let i = 0; i < kicks.length; i += 1) {
      const [kickX, kickY] = kicks[i]
      const x = this.current.x + kickX
      const y = this.current.y - kickY
      if (!collides(this.board, { ...this.current, matrix: rotated }, x, y)) {
        this.current.matrix = rotated
        this.current.rotation = to
        this.current.x = x
        this.current.y = y
        this.lastActionWasRotation = true
        this.lastKickIndex = i
        if (this.lockResets < 15) { this.lockTimer = 0; this.lockResets += 1 }
        return true
      }
    }
    return false
  }

  softDrop(manual = true) {
    if (!collides(this.board, this.current, this.current.x, this.current.y + 1)) {
      this.current.y += 1
      if (manual || this.mode !== GAME_MODE.CLASSIC) this.score += 1
      return true
    }
    return false
  }

  hardDrop() {
    if (this.mode === GAME_MODE.CLASSIC) return false
    let dropped = 0
    while (!collides(this.board, this.current, this.current.x, this.current.y + 1)) {
      this.current.y += 1
      dropped += 1
    }
    this.score += dropped * 2
    this.lastActionWasRotation = false
    this.hardDropped = true
    this.hardDropLockout = 90
    this.shake = Math.max(this.shake, 5)
    this.lockPiece()
  }

  lockPiece() {
    this.pieceLocked = true
    const lockedPiece = {
      type: this.current.type,
      x: this.current.x,
      y: this.current.y,
      matrix: this.current.matrix.map(row => [...row]),
    }
    // Detect spin type BEFORE merging the piece
    // S and Z are excluded from allSpin — they can't achieve meaningful spins under SRS
    const ALL_SPIN_PIECES = new Set(['I', 'J', 'L'])
    let spinType = null
    if (this.mode !== GAME_MODE.CLASSIC && this.lastActionWasRotation) {
      if (this.current.type === 'T') {
        spinType = checkTSpin(this.board, this.current)
      } else if (ALL_SPIN_PIECES.has(this.current.type)) {
        if (checkImmobile(this.board, this.current)) spinType = 'allSpin'
      }
    }

    // Snapshot board colors for particle generation
    const boardSnapshot = this.board.map((row) => [...row])

    this.lockFlash = this.mode !== GAME_MODE.CLASSIC
    mergePiece(this.board, this.current)
    this.storyEncounterHooks?.afterMerge?.({ engine: this, board: this.board, piece: lockedPiece })

    let rows
    if (this.zoneActive) {
      // During Zone: complete rows are captured at the board bottom as ZONE cells.
      // The board must always remain exactly BOARD_HEIGHT rows.
      // Layout: [newActiveHeight non-zone rows] + [newZoneFloor ZONE rows] = BOARD_HEIGHT
      const activeHeight = BOARD_HEIGHT - this.zoneFloor
      const activePart = this.board.slice(0, activeHeight)
      const completedIndices = []
      activePart.forEach((row, y) => { if (row.every(Boolean)) completedIndices.push(y) })
      const remaining = activePart.filter((row) => !row.every(Boolean))
      // New active height shrinks by the number of cleared rows
      const newActiveHeight = activeHeight - completedIndices.length
      // Pad with empty rows at the TOP so rows-with-holes stay at their natural positions
      while (remaining.length < newActiveHeight) remaining.unshift(Array(BOARD_WIDTH).fill(null))
      const zoneRow = () => Array(BOARD_WIDTH).fill('ZONE')
      const newZonePart = Array.from({ length: completedIndices.length }, zoneRow)
      // remaining (newActiveHeight) + newZonePart (cleared) + existing zone rows = BOARD_HEIGHT
      this.board = [...remaining, ...newZonePart, ...this.board.slice(activeHeight)]
      this.zoneFloor += completedIndices.length
      rows = completedIndices
    } else {
      const result = clearLines(this.board)
      this.board = result.board
      rows = result.rows
    }

    if (rows.length) {
      this.hardDropLockout = Math.max(this.hardDropLockout || 0, 150)
      const cleared = rows.length
      let points = 0
      let isSpecialClear = false

      if (this.mode === GAME_MODE.PURIFY) {
        // Count INF blocks in the cleared rows
        const infCleared = rows.reduce(
          (sum, y) => sum + boardSnapshot[y].filter((c) => c === 'INF').length, 0
        )
        this.blocksPurified += infCleared
        this.score = this.blocksPurified * 10
        isSpecialClear = false
      } else if (spinType === 'tSpin') {
        points = T_SPIN_SCORE[Math.min(cleared, T_SPIN_SCORE.length - 1)]
        isSpecialClear = true
        this.shake = Math.max(this.shake, 8)
      } else if (spinType === 'tSpinMini') {
        points = MINI_T_SPIN_SCORE[Math.min(cleared, MINI_T_SPIN_SCORE.length - 1)]
      } else if (spinType === 'allSpin') {
        points = ALL_SPIN_SCORE[Math.min(cleared, ALL_SPIN_SCORE.length - 1)]
        isSpecialClear = true
      } else {
        points = SCORE_BY_CLEAR[cleared]
        isSpecialClear = cleared === 4
      }

      // All Clear detection (board is empty after clear)
      const isAllClear = this.board.every(row => row.every(c => !c))

      const prevB2B = this.backToBack
      if (this.mode === GAME_MODE.CLASSIC) {
        // Authentic NES Tetris scoring & level progression.
        points = (NES_SCORE_BY_CLEAR[cleared] ?? 0) * (this.level + 1)
        this.lines += cleared
        this.score += points
        if (this.classicStartLevel === 0) {
          this.level = Math.floor(this.lines / 10)
        } else {
          const transitionLines = Math.min(
            this.classicStartLevel * 10 + 10,
            Math.max(100, this.classicStartLevel * 10 - 50),
          )
          this.level = this.lines < transitionLines
            ? this.classicStartLevel
            : this.classicStartLevel + 1 + Math.floor((this.lines - transitionLines) / 10)
        }
      } else if (this.mode !== GAME_MODE.PURIFY) {
        if (isSpecialClear && this.backToBack) {
          points = Math.floor(points * B2B_MULTIPLIER)
        }
        if (isAllClear) points += ALL_CLEAR_BONUS
        if (isSpecialClear) {
          this.backToBack = true
          this.b2bCount += 1
        } else if (cleared > 0 && spinType !== 'tSpinMini') {
          this.backToBack = false
          this.b2bCount = 0
        }
        this.lines += cleared
        this.score += points * this.level
      } else {
        this.lines += cleared
      }
      if (this.mode !== GAME_MODE.CLASSIC) {
        if (this.storyLevelOffset > 0) {
          // Story mode: level rises gently from the story-defined base; only lines this level count
          this.level = this.storyLevelOffset + Math.floor(Math.max(0, this.lines - this.storyLinesOffset) / 10)
        } else {
          // Cap at 20: gravity is already maxed at level ~19, so going beyond is just confusing
          this.level = Math.min(20, Math.floor(this.lines / 10) + 1)
        }
      }

      // Tower Climb: track floor progress (also when merged into Ultimate)
      if (this.mode === GAME_MODE.ULTIMATE && cleared > 0) {
        this.towerFloorLines += cleared
        if (this.towerFloorLines >= this.towerFloorTarget && this.towerFloor < TOWER_MAX_FLOOR) {
          this.towerFloorLines -= this.towerFloorTarget
          this.towerFloor += 1
          this.towerFloorAdvance = true
          // Escalate target
          this.towerFloorTarget = this.towerFloor <= 10 ? 5 : this.towerFloor <= 25 ? 6 : this.towerFloor <= 45 ? 7 : this.towerFloor <= 70 ? 8 : 9
          // Speed up garbage interval
          this.towerGarbageInterval = Math.max(TOWER_MIN_GARBAGE_MS, Math.floor(this.towerGarbageInterval * TOWER_GARBAGE_ACCEL))
          this.towerGarbageTimer = Math.min(this.towerGarbageTimer, this.towerGarbageInterval)
          // Bonus score per floor
          this.score += TOWER_FLOOR_SCORE_BONUS * this.towerFloor
        } else if (this.towerFloor >= TOWER_MAX_FLOOR) {
          this.towerFloorLines = this.towerFloorTarget
        }
      }

      // Combo
      if (this.mode === GAME_MODE.CLASSIC) {
        this.combo = 0
        this.lastCombo = 0
        this.backToBack = false
        this.b2bCount = 0
      } else {
        this.combo += 1
        this.lastCombo = this.combo
      }
      if (this.mode !== GAME_MODE.PURIFY && this.mode !== GAME_MODE.CLASSIC) {
        this.score += 50 * this.combo * this.level
      }

      // Sprint / Easy end check
      if (this.mode === GAME_MODE.SPRINT && this.lines >= SPRINT_LINES) {
        this.gameOver = true
        this.gameOverReason = 'complete'
      }
      if (this.mode === GAME_MODE.EASY && this.lines >= EASY_SPRINT_LINES) {
        this.gameOver = true
        this.gameOverReason = 'complete'
      }

      if (this.mode === GAME_MODE.CLASSIC) {
        this.zoneMeter = 0
      } else if (this.zoneActive) {
        this.zoneLines += cleared
      } else {
        const fill = ZONE_FILL[Math.min(cleared, ZONE_FILL.length - 1)]
        this.zoneMeter = Math.min(100, this.zoneMeter + fill)
      }

      // Ultimate: special clears push back the next chaos wave a bit
      if (this.mode === GAME_MODE.ULTIMATE) {
        const special = isAllClear || spinType === 'tSpin' || spinType === 'allSpin' || cleared >= 4
        if (special) {
          const delay = isAllClear ? 5000 : cleared >= 4 ? 4000 : 2500
          this.ultimateGarbageTimer += delay
          this.floatingTexts.push({ text: '😼 CHAOS DELAY', x: 1, y: 7, ttl: 900, maxTtl: 900 })
        }
      }

      const label = getSpinLabel(spinType, cleared, prevB2B && isSpecialClear)
      if (label && this.mode !== GAME_MODE.CLASSIC) {
        const isBig = cleared >= 4 || (spinType === 'tSpin' && cleared >= 2) || (isSpecialClear && prevB2B)
        this.floatingTexts.push({
          text: label,
          x: this.current.x,
          y: Math.max(0, this.current.y),
          ttl: isBig ? 2500 : 1500,
          maxTtl: isBig ? 2500 : 1500,
          big: isBig,
        })
      }
      if (isAllClear && this.mode !== GAME_MODE.CLASSIC) {
        this.floatingTexts.push({
          text: '✨ ALL CLEAR!',
          x: 1, y: 9,
          ttl: 3000, maxTtl: 3000,
          big: true,
        })
        this.shake = Math.max(this.shake, 14)
      }

      this.lastClear = {
        spinType: this.mode === GAME_MODE.CLASSIC ? null : spinType,
        lines: cleared,
        backToBack: this.mode !== GAME_MODE.CLASSIC && prevB2B && isSpecialClear,
        isAllClear: this.mode !== GAME_MODE.CLASSIC && isAllClear,
      }
      if (this.mode !== GAME_MODE.CLASSIC) this.spawnEnhancedParticles(rows, boardSnapshot)

      // Versus mode: compute outgoing garbage (supports garbage cancel)
      if (this.mode === GAME_MODE.VERSUS) {
        let garbage = 0
        if (isAllClear) {
          garbage = ALL_CLEAR_GARBAGE
        } else if (spinType === 'tSpin' || spinType === 'allSpin') {
          garbage = TSPIN_GARBAGE[Math.min(cleared, TSPIN_GARBAGE.length - 1)]
        } else {
          garbage = GARBAGE_BY_LINES[Math.min(cleared, GARBAGE_BY_LINES.length - 1)]
        }
        // Back-to-back bonus grows with chain up to +2 (e.g., 4 tetrises → 4 + 5 + 6 + 6 = 21)
        if (prevB2B && isSpecialClear) {
          const b2bBonus = Math.min(2, Math.max(1, this.b2bCount))
          garbage += b2bBonus
        }
        garbage += COMBO_GARBAGE[Math.min(this.combo, COMBO_GARBAGE.length - 1)]
        // Cancel against queued incoming garbage before sending
        if ((this.incomingGarbage ?? 0) > 0 && garbage > 0) {
          const used = Math.min(garbage, this.incomingGarbage)
          this.incomingGarbage -= used
          garbage -= used
        }
        this.lastGarbage = garbage
      }
    } else if (spinType === 'tSpin') {
      // T-Spin with no line clear still scores
      this.score += T_SPIN_SCORE[0] * this.level
      this.shake = Math.max(this.shake, 6)
      this.floatingTexts.push({
        text: 'T-SPIN',
        x: this.current.x,
        y: Math.max(0, this.current.y),
        ttl: 1200,
        maxTtl: 1200,
      })
      this.lastClear = { spinType: 'tSpin', lines: 0, backToBack: false, isAllClear: false }
      this.combo = 0
      this.lastCombo = 0
    } else {
      this.combo = 0
      this.lastCombo = 0
    }

    this.current = this.nextPiece()
    this.lowestY = this.current.y
    this.lockResets = 0
    this.canHold = true
    this.gravityTimer = 0
    this.lockTimer = 0
    this.lastActionWasRotation = false

    // Purify: if the board is fully cleansed of INF after this lock/clear,
    // immediately trigger a new infection wave and reset its timer. Do this
    // AFTER spawning the next piece to avoid false collision with the merged
    // piece.
    if (this.mode === GAME_MODE.PURIFY) {
      let hasInf = false
      outer: for (let y = 0; y < BOARD_HEIGHT; y += 1) {
        for (let x = 0; x < BOARD_WIDTH; x += 1) {
          if (this.board[y][x] === 'INF') { hasInf = true; break outer }
        }
      }
      if (!hasInf) {
        this.addInfectionLayer(3)
        const baseInfTimer = (PURIFY_INFECTION_TIMERS[this.purifyDifficulty] ?? 8000) * this.touchMultiplier
        this.infectionTimer = baseInfTimer + Math.random() * 2000
        this.infectionPeriod = this.infectionTimer
      }
    }

    // Apply received garbage after a 2-lock delay in Versus
    if (this.mode === GAME_MODE.VERSUS) {
      if ((this.incomingDelayLocks ?? 0) > 0) {
        this.incomingDelayLocks -= 1
      } else if ((this.incomingGarbage ?? 0) > 0) {
        this._applyGarbage(this.incomingGarbage)
        this.incomingGarbage = 0
      }
    } else if (this.pendingGarbage > 0) {
      // Legacy path for single-player modes that may use receiveGarbage
      this._applyGarbage(this.pendingGarbage)
      this.pendingGarbage = 0
    }

    this.storyEncounterHooks?.afterLock?.({ engine: this, board: this.board, piece: lockedPiece, clearedRows: rows })

    if (collides(this.board, this.current, this.current.x, this.current.y)) {
      if (this.mode === GAME_MODE.ZEN && this._topOutHandler) {
        this._topOutHandler()
      } else if (this.zoneActive) {
        this.deactivateZone()
        if (collides(this.board, this.current, this.current.x, this.current.y)) {
          this.gameOver = true
          this.gameOverReason = 'topout'
        }
      } else {
        this.gameOver = true
        this.gameOverReason = 'topout'
      }
    }
  }

  spawnEnhancedParticles(rows, boardSnapshot) {
    for (const row of rows) {
      for (let x = 0; x < BOARD_WIDTH; x += 1) {
        const cellType = boardSnapshot[row][x]
        const color = cellType ? PIECES[cellType].color : '#ffffff'
        for (let p = 0; p < PARTICLES_PER_CELL; p += 1) {
          this.particles.push(createParticle({
            x: x + 0.5 + (Math.random() - 0.5) * 0.8,
            y: row + 0.5 + (Math.random() - 0.5) * 0.8,
            ttl: 300 + Math.random() * 300,
            maxTtl: 600,
            vx: (Math.random() - 0.5) * 0.025,
            vy: -0.025 - Math.random() * 0.05,
            color,
            size: 3 + Math.random() * 4,
            gy: 0.0002 + Math.random() * 0.0001,
          }))
        }
      }
    }
  }

  activateZone() {
    if (this.mode === GAME_MODE.CLASSIC) return false
    if (this.zoneMeter < ZONE_MIN_METER || this.zoneActive || this.gameOver) return false
    this.zoneActive = true
    this.zoneDuration = zoneDurationFromMeter(this.zoneMeter)
    this.zoneTimer = this.zoneDuration
    this.zoneLines = 0
    this.zoneFloor = 0
    this.zoneMeter = 0
    return true
  }

  addInfectionLayer(count = 3) {
    this.infectionAdded = true
    // Add `count` garbage rows of INF blocks at the bottom
    const holeCount = this.purifyDifficulty === 'easy' ? 1 : this.purifyDifficulty === 'hard' ? 3 : 2
    for (let i = 0; i < count; i++) {
      this.board.shift()
      const holes = new Set()
      while (holes.size < holeCount) holes.add(Math.floor(Math.random() * BOARD_WIDTH))
      const newRow = Array.from({ length: BOARD_WIDTH }, (_, x) => holes.has(x) ? null : 'INF')
      this.board.push(newRow)
    }
    this.shake = Math.max(this.shake, 4 + count)
    this.floatingTexts.push({
      text: '⚠ INFECTION SPREADING!',
      x: 0, y: 10,
      ttl: 120, maxTtl: 120,
    })
    if (collides(this.board, this.current, this.current.x, this.current.y)) {
      this.gameOver = true
      this.gameOverReason = 'topout'
    }
  }

  deactivateZone() {
    this.zoneActive = false
    this.zoneTimer = 0
    if (this.zoneFloor > 0) {
      this.board = [
        ...Array(this.zoneFloor).fill(null).map(() => Array(BOARD_WIDTH).fill(null)),
        ...this.board.slice(0, BOARD_HEIGHT - this.zoneFloor),
      ]
      const bonus = this.zoneFloor * this.zoneFloor * 100 * this.level
      this.score += bonus
      this.shake = Math.min(15, 4 + this.zoneFloor)
      const tierName = getZoneTierName(this.zoneFloor)
      // Store result for the big overlay in the renderer
      this.zoneEndResult = { lines: this.zoneFloor, bonus, name: tierName, ttl: 4500 }
      if (this.zoneFloor >= 4) {
        this.floatingTexts.push({
          text: `✨ ${tierName || 'ZONE CLEAR'}! +${bonus.toLocaleString()}`,
          x: 1, y: 8,
          ttl: 3000, maxTtl: 3000,
          big: true,
        })
      }
      for (let y = 0; y < BOARD_HEIGHT; y += 3) {
        for (let x = 0; x < BOARD_WIDTH; x += 2) {
          const hue = Math.floor(Math.random() * 360)
          this.particles.push({
            x: x + Math.random(), y: y + Math.random(),
            ttl: 400 + Math.random() * 400, maxTtl: 800,
            vx: (Math.random() - 0.5) * 0.04, vy: -0.04 - Math.random() * 0.08,
            color: `hsl(${hue}, 100%, 60%)`, size: 5 + Math.random() * 6, gy: 0.0001,
          })
        }
      }
      this.zoneFloor = 0
    }
  }

  // Versus: receive garbage from opponent
  receiveGarbage(lines) {
    const amount = Math.max(0, lines | 0)
    if (amount <= 0) return
    if (this.mode === GAME_MODE.VERSUS) {
      this.incomingGarbage = (this.incomingGarbage ?? 0) + amount
      this.incomingDelayLocks = 2
      return
    }
    // Story/Zodiac/single-player attacks use the legacy immediate queue path.
    this.pendingGarbage = (this.pendingGarbage ?? 0) + amount
  }

  _applyGarbage(lines) {
    const n = Math.max(0, Math.min(BOARD_HEIGHT, lines | 0))
    if (n <= 0) return
    const gapCol = Math.floor(Math.random() * BOARD_WIDTH)
    const garbageRows = Array.from({ length: n }, () => {
      const row = Array(BOARD_WIDTH).fill('GBG')
      row[gapCol] = null
      return row
    })
    // Shift board up by `lines` rows, add garbage at bottom
    this.board = [...this.board.slice(n), ...garbageRows]
    // Rising garbage should push the active piece upward to avoid visual merge artifacts.
    if (this.current) this.current.y -= n
    if (this.current && collides(this.board, this.current, this.current.x, this.current.y)) {
      this.gameOver = true
      this.gameOverReason = 'topout'
    }
    this.shake = Math.max(this.shake, 4)
  }

  updateParticles(dt) {
    this.particles = this.particles
      .map((p) => ({
        ...p,
        ttl: p.ttl - dt,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
        vy: p.vy + (p.gy ?? 0.0002) * dt,
      }))
      .filter((p) => p.ttl > 0)
  }

  updateFloatingTexts(dt) {
    this.floatingTexts = this.floatingTexts
      .map((t) => ({ ...t, ttl: t.ttl - dt, y: t.y - 0.003 * dt }))
      .filter((t) => t.ttl > 0)
  }

  getGravity() {
    // In Zone: gravity stops; manual drop only
    if (this.zoneActive) return 0
    if (this.mode === GAME_MODE.CLASSIC) {
      const lvl = Math.min(29, Math.max(0, this.level))
      const frames = NES_FRAMES_PER_DROP[lvl] ?? 1
      return 60 / frames
    }
    if (this.mode === GAME_MODE.MASTER) return Math.min(20, 1.2 + this.level * 0.35)
    // Exponential scaling: ~0.6 G/s at Lv1 → ~3 at Lv10 → ~9 at Lv15 → capped at 20
    const base = 0.6 * Math.pow(1.22, this.level - 1)
    if (this.mode === GAME_MODE.BLITZ) return Math.min(20, base * 1.25)
    if (this.mode === GAME_MODE.ULTIMATE) {
      const floor = Math.max(1, this.towerFloor || 1)
      // Gentle early climb (comfortable around floors 30-40), then sharp late-game ramp.
      const early = 0.52 * Math.pow(1.14, Math.max(0, this.level - 1))
      const midBoost = 1 + Math.max(0, floor - 35) * 0.02
      const lateBoost = 1 + Math.max(0, floor - 60) * 0.035
      return Math.min(18, early * midBoost * lateBoost)
    }
    if (this.mode === GAME_MODE.EASY) return Math.min(18, base * 0.45)  // ~half speed
    return Math.min(18, base)
  }

  updateHorizontal(dt, held) {
    const dirs = [
      { key: 'left', amount: -1 },
      { key: 'right', amount: 1 },
    ]

    for (const { key, amount } of dirs) {
      const state = this.horizontalState[key]
      if (!held[key]) {
        state.active = false
        state.timer = 0
        state.repeat = 0
        continue
      }
      if (!state.active) {
        state.active = true
        state.timer = 0
        state.repeat = 0
        this.tryMove(amount)
        continue
      }

      state.timer += dt
      if (state.timer < this.settings.das) continue

      if (this.settings.arr === 0) {
        this.moveToWall(amount)
        continue
      }

      state.repeat += dt
      while (state.repeat >= this.settings.arr) {
        this.tryMove(amount)
        state.repeat -= this.settings.arr
      }
    }
  }

  update(dt, held, actions) {
    this.lastClear = null
    this.hardDropped = false
    this.pieceLocked = false
    this.pieceHeld = false
    this.lockFlash = false
    this.lastCombo = 0
    this.lastGarbage = 0
    this.infectionAdded = false
    this.ultimateGarbageAdded = false
    // Tick down zone-end result overlay
    if (this.zoneEndResult) {
      this.zoneEndResult = { ...this.zoneEndResult, ttl: this.zoneEndResult.ttl - dt }
      if (this.zoneEndResult.ttl <= 0) this.zoneEndResult = null
    }

    if (this.gameOver || this.paused) return

    // Elapsed time tracking (Sprint / Blitz)
    if (this.mode === GAME_MODE.SPRINT || this.mode === GAME_MODE.BLITZ) {
      this.elapsedTime += dt
    }

    // Blitz countdown
    if (this.mode === GAME_MODE.BLITZ) {
      this.blitzTimer -= dt
      if (this.blitzTimer <= 0) {
        this.blitzTimer = 0
        this.gameOver = true
        this.gameOverReason = 'timeout'
        return
      }
    }

    // Purify mode: countdown and infection spread
    if (this.mode === GAME_MODE.PURIFY) {
      this.purifyTimer -= dt
      if (this.purifyTimer <= 0) {
        this.purifyTimer = 0
        this.gameOver = true
        this.gameOverReason = 'timeout'
        return
      }
      this.infectionTimer -= dt
      if (this.infectionTimer <= 0) {
        this.addInfectionLayer(3)
        const baseInfTimer = (PURIFY_INFECTION_TIMERS[this.purifyDifficulty] ?? 8000) * this.touchMultiplier
        this.infectionTimer = baseInfTimer + Math.random() * 2000
      }
    }

    // Ultimate mode: periodic random garbage
    if (this.mode === GAME_MODE.ULTIMATE) {
      this.ultimateGarbageTimer -= dt
      if (this.ultimateGarbageTimer <= 0) {
        const lines = 1 + Math.floor(Math.random() * 2)  // 1 or 2 lines
        this._applyGarbage(lines)
        this.ultimateGarbageAdded = true
        this.shake = Math.max(this.shake, 5)
        this.floatingTexts.push({
          text: [
            '🐱 OIIA!', '😂 CHAOS!', '🎵 VIBE!', '💥 REKT!', '🤣 LOL!',
            '💫 HYPER!', '🚀 BOOST!', '🌀 SPIN!', '🐾 MEOW!', '✨ WOW!',
            '🔥 MADNESS!', '🌌 COSMIC!', '💣 BOOM!', '🔊 OIIA!!!', '🎉 PARTY!'
          ][Math.floor(Math.random() * 15)],
          x: 1, y: 8,
          ttl: 2200, maxTtl: 3800,
          big: true,
          huge: true,
        })
        // Next wave based on current interval (store chosen period for HUD)
        this.ultimateGarbageTimer = this.ultimateGarbageInterval * (0.6 + Math.random() * 0.8)
        this.ultimateGarbagePeriod = this.ultimateGarbageTimer
      }
      // Chaos ramps up over time by shrinking the base interval
      this.ultimateChaosTimer -= dt
      if (this.ultimateChaosTimer <= 0) {
        this.ultimateChaosTimer = ULTIMATE_ACCEL_STEP_MS
        this.ultimateGarbageInterval = Math.max(ULTIMATE_MIN_GARBAGE_MS, Math.floor(this.ultimateGarbageInterval * ULTIMATE_GARBAGE_ACCEL))
        // Nudge the active timer down if it's now longer than the new interval
        this.ultimateGarbageTimer = Math.min(this.ultimateGarbageTimer, this.ultimateGarbageInterval)
        this.floatingTexts.push({
          text: '⚡ CHAOS RISING', x: 0, y: 9, ttl: 1800, maxTtl: 3600,
        })
      }
    }

    // Tower Climb: escalating garbage pressure
    // Reset towerFloorAdvance single-frame flag each frame (ULTIMATE mode only)
    if (this.mode === GAME_MODE.ULTIMATE) {
      this.towerFloorAdvance = false
    }
    /* TOWER-only garbage timer — TOWER mode removed, merged into ULTIMATE
    if (this.mode === GAME_MODE.TOWER) {
      this.towerGarbageTimer -= dt
      if (this.towerGarbageTimer <= 0) {
        const garbageAmt = this.towerFloor <= 5 ? 1 : this.towerFloor <= 15 ? 2 : 3
        this._applyGarbage(garbageAmt)
        this.shake = Math.max(this.shake, 3)
        this.towerGarbageTimer = this.towerGarbageInterval
      }
    } */

    if (this.hardDropLockout > 0) {
      this.hardDropLockout = Math.max(0, this.hardDropLockout - dt)
    }

    if (actions.hold && this.mode !== GAME_MODE.CLASSIC) this.holdPiece()
    if (actions.rotateCW) this.tryRotate(1)
    if (actions.rotateCCW) this.tryRotate(-1)
    if (actions.rotate180 && this.mode !== GAME_MODE.CLASSIC) this.tryRotate180()
    if (actions.activateZone && this.mode !== GAME_MODE.CLASSIC) this.activateZone()
    if (actions.hardDrop && this.mode !== GAME_MODE.CLASSIC) {
      if (this.hardDropLockout <= 0) {
        this.hardDrop()
        return
      }
    }
    if (actions.moveLeft) {
      const steps = typeof actions.moveLeft === 'number' ? actions.moveLeft : 1
      for (let i = 0; i < steps; i++) this.tryMove(-1)
    }
    if (actions.moveRight) {
      const steps = typeof actions.moveRight === 'number' ? actions.moveRight : 1
      for (let i = 0; i < steps; i++) this.tryMove(1)
    }

    this.updateHorizontal(dt, held)

    if (this.zoneActive) {
      // Infinite Zone: if unlocked, don't deplete the timer
      if (!this.infiniteZoneUnlocked) {
        this.zoneTimer -= dt
        if (this.zoneTimer <= 0) this.deactivateZone()
      }
    }

    // 20G mode: piece instantly falls to lowest possible row
    if (this.mode === GAME_MODE.MASTER && this.level >= 20) {
      this.current.y = getGhostY(this.board, this.current)
    } else {
      const sdf = this.settings.sdf ?? SOFT_DROP_MULTIPLIER
      const isInstantSdf = this.mode !== GAME_MODE.CLASSIC && (sdf >= 100 || sdf === 'Infinity')
      if (held.softDrop && isInstantSdf) {
        this.current.y = getGhostY(this.board, this.current)
      } else {
        const dropMult = this.mode === GAME_MODE.CLASSIC
          ? (held.softDrop ? 30 / this.getGravity() : 1)
          : (held.softDrop ? sdf : 1)
        this.gravityTimer += (dt / 1000) * (this.zoneActive && held.softDrop
          ? dropMult
          : this.getGravity() * dropMult)
        while (this.gravityTimer >= 1) {
          if (!this.softDrop(held.softDrop)) break
          this.gravityTimer -= 1
        }
      }
    }

    // Reset lock delay cap when piece reaches a new lowest Y
    if (this.current.y > this.lowestY) {
      this.lowestY = this.current.y
      this.lockTimer = 0
      this.lockResets = 0
    }

    if (collides(this.board, this.current, this.current.x, this.current.y + 1)) {
      if (this.mode === GAME_MODE.CLASSIC) {
        // Authentic NES: zero floor delay, piece locks instantly on downward contact
        this.lockPiece()
        return
      }
      this.lockTimer += dt
      if (this.lockTimer >= this.settings.lockDelay) this.lockPiece()
    } else {
      this.lockTimer = 0
    }

    if (this.mode !== GAME_MODE.CLASSIC) {
      this.shake = this.shake > 0.5 ? this.shake * 0.85 : 0
      this.updateParticles(dt)
      this.updateFloatingTexts(dt)
    } else {
      this.shake = 0
      this.particles = []
      this.floatingTexts = []
      this.lockFlash = false
    }
  }

  pause()  { if (!this.gameOver) this.paused = true }
  resume() { this.paused = false }
  togglePause() { if (this.paused) this.resume(); else this.pause() }

  // ── Zen mode ────────────────────────────────────────────────────────────────
  setTopOutHandler(fn) { this._topOutHandler = fn }

  zenClearBoard() {
    this.board = createEmptyBoard()
    this.gameOver = false
    this.gameOverReason = null
    this.current = this.nextPiece()
    this.lowestY = this.current.y
    this.lockResets = 0
    this.lockTimer = 0
    this.canHold = true
    this.gravityTimer = 0
    this.particles = []
    this.floatingTexts.push({
      text: '✨ Zen Reset',
      x: 1, y: 8,
      ttl: 180, maxTtl: 180,
    })
  }

  getState() {
    return {
      board: this.board,
      current: this.current,
      hold: this.mode === GAME_MODE.CLASSIC ? null : this.hold,
      queue: this.mode === GAME_MODE.CLASSIC ? this.queue.slice(0, 1) : this.queue,
      score: this.score,
      lines: this.lines,
      level: this.level,
      gameOver: this.gameOver,
      ghostY: this.mode === GAME_MODE.CLASSIC ? null : (this.current ? getGhostY(this.board, this.current) : 0),
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shake: this.shake,
      backToBack: this.backToBack,
      combo: this.combo,
      lastCombo: this.lastCombo,
      lockFlash: this.lockFlash,
      paused: this.paused,
      elapsedTime: this.elapsedTime,
      blitzTimer: this.blitzTimer,
      infectedCols: this.infectedCols,
      zoneFloor: this.zoneFloor,
      lastGarbage: this.lastGarbage,
      pendingGarbage: this.mode === GAME_MODE.VERSUS ? (this.incomingGarbage ?? 0) : this.pendingGarbage,
      zoneMeter: this.zoneMeter,
      zoneActive: this.zoneActive,
      zoneDuration: this.zoneDuration,
      zoneTimer: this.zoneTimer,
      zoneLines: this.zoneLines,
      zoneEndResult: this.zoneEndResult,
      lastClear: this.lastClear,
      hardDropped: this.hardDropped,
      pieceLocked: this.pieceLocked,
      pieceHeld: this.pieceHeld,
      mode: this.mode,
      blocksPurified: this.blocksPurified,
      purifyTimer: this.purifyTimer,
      infectionTimer: this.infectionTimer,
      infectionPeriod: this.infectionPeriod,
      gameOverReason: this.gameOverReason,
      b2bCount: this.b2bCount,
      infectionAdded: this.infectionAdded,
      ultimateGarbageAdded: this.ultimateGarbageAdded,
      ultimateTimer: this.ultimateGarbageTimer,
      ultimatePeriod: this.ultimateGarbagePeriod,
      ultimateInterval: this.ultimateGarbageInterval,
      useMemeBlocks: this.useMemeBlocks,
      towerFloor: this.towerFloor,
      towerFloorLines: this.towerFloorLines,
      towerFloorTarget: this.towerFloorTarget,
      towerFloorAdvance: this.towerFloorAdvance,
      towerGarbageInterval: this.towerGarbageInterval,
    }
  }
}
