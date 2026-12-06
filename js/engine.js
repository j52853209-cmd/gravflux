import {
  BOSSES,
  CELL_SIZE,
  COLS,
  ELEMENT_KEYS,
  ELEMENTS,
  REACTIONS,
  RELICS,
  ROWS,
  SHAPE_KEYS,
  SHAPES,
  WALL_KICKS
} from './constants.js';

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function rotateMatrixCW(matrix) {
  const n = matrix.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = matrix[r][c];
    }
  }
  return out;
}

function rotateMatrixCCW(matrix) {
  const n = matrix.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[n - 1 - c][r] = matrix[r][c];
    }
  }
  return out;
}

export class GravFluxEngine {
  constructor(sound, fx, callbacks = {}) {
    this.sound = sound;
    this.fx = fx;
    this.callbacks = callbacks;
    this.reset();
  }

  reset() {
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.state = 'TITLE'; // TITLE, PLAYING, PAUSED, RELIC_DRAFT, GAME_OVER
    this.score = 0;
    this.linesCleared = 0;
    this.mode = this.mode || 'campaign';
    this.endlessNextDraftLines = 12;
    this.stage = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.shiftEnergy = 50;
    this.maxShiftEnergy = 100;
    this.gravityAngle = 0; // cosmetic rotation pulse
    this.gravityPulse = 0;
    this.pieceCount = 0;

    this.bag = [];
    this.queue = [];
    this.holdPiece = null;
    this.canHold = true;
    this.quantumHoldUsed = false;

    this.relics = [];
    this.draftOptions = [];

    this.dropTimer = 0;
    this.lockTimer = 0;
    this.lockDelay = 0.52;
    this.lockResets = 0;
    this.softDropping = false;

    this.boss = null;
    this.bossHitFlash = 0;
    this.bossAttackFlash = 0;
    this.lastBossWarnSec = 4;
    this.statusBanner = '';
    this.statusBannerTimer = 0;

    this.setupBoss(1);
    for (let i = 0; i < 3; i++) {
      this.queue.push(this.generatePiece());
    }
    this.activePiece = null;
  }

  startNewGame(mode = this.mode || 'campaign') {
    this.mode = mode;
    this.reset();
    this.state = 'PLAYING';
    this.sound.startRun();
    if (this.mode === 'endless') {
      this.boss = null;
      this.setBanner('ENDLESS FLUX: SURVIVE & SCALE', 1.7);
    }
    this.spawnNextPiece();
    this.notifyUI();
  }

  hasRelic(id) {
    return this.relics.some((r) => r.id === id);
  }

  getShiftCost() {
    return this.hasRelic('plasma_capacitor') ? 35 : 50;
  }

  setupBoss(stageNum) {
    const base = BOSSES[(stageNum - 1) % BOSSES.length];
    const loopScale = 1 + Math.floor((stageNum - 1) / BOSSES.length) * 0.55;
    this.boss = {
      ...base,
      stage: stageNum,
      title: `Stage ${stageNum} Sentinel`,
      maxHp: Math.round(base.maxHp * loopScale),
      hp: Math.round(base.maxHp * loopScale),
      attackInterval: Math.max(7, base.attackInterval - Math.floor((stageNum - 1) / BOSSES.length) * 0.8),
      attackTimer: Math.max(7, base.attackInterval - Math.floor((stageNum - 1) / BOSSES.length) * 0.8)
    };
  }

  refillBag() {
    const shapes = [...SHAPE_KEYS];
    if (this.stage >= 2 && Math.random() < 0.35) {
      shapes.push('PLUS');
    }
    for (let i = shapes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shapes[i], shapes[j]] = [shapes[j], shapes[i]];
    }
    this.bag.push(...shapes);
  }

  pickElement() {
    const roll = Math.random();
    if (roll < 0.22) return 'PYRO';
    if (roll < 0.44) return 'CRYO';
    if (roll < 0.64) return 'VOLT';
    if (roll < 0.80) return 'VOID';
    return 'CORE';
  }

  generatePiece() {
    if (this.bag.length === 0) this.refillBag();
    const shapeKey = this.bag.pop();
    const matrix = cloneMatrix(SHAPES[shapeKey]);
    const element = this.pickElement();
    return {
      shapeKey,
      matrix,
      element,
      primedBomb: false
    };
  }

  spawnNextPiece(fromIndex = 0) {
    const template = this.queue.splice(fromIndex, 1)[0];
    this.queue.push(this.generatePiece());
    this.pieceCount++;

    const primed = this.hasRelic('volatile_core') && this.pieceCount % 4 === 0;
    const piece = {
      ...template,
      matrix: cloneMatrix(template.matrix),
      element: primed ? 'PYRO' : template.element,
      primedBomb: primed,
      x: Math.floor((COLS - template.matrix[0].length) / 2),
      y: 0
    };

    if (this.collides(piece.matrix, piece.x, piece.y)) {
      this.activePiece = piece;
      this.triggerGameOver();
      return;
    }

    this.activePiece = piece;
    this.dropTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.canHold = true;
    this.quantumHoldUsed = false;
    this.notifyUI();
  }

  selectQueueSlot(index) {
    if (this.state !== 'PLAYING' || !this.activePiece) return;
    if (index < 0 || index >= this.queue.length) return;
    if (!this.canHold) return;

    const chosen = this.queue[index];
    const currentTemplate = {
      shapeKey: this.activePiece.shapeKey,
      matrix: cloneMatrix(SHAPES[this.activePiece.shapeKey]),
      element: this.activePiece.element,
      primedBomb: this.activePiece.primedBomb
    };

    this.queue[index] = currentTemplate;
    const nextPiece = {
      ...chosen,
      matrix: cloneMatrix(chosen.matrix),
      x: Math.floor((COLS - chosen.matrix[0].length) / 2),
      y: 0
    };

    if (this.collides(nextPiece.matrix, nextPiece.x, nextPiece.y)) {
      this.queue[index] = chosen;
      return;
    }

    this.activePiece = nextPiece;
    this.canHold = false;
    this.lockTimer = 0;
    this.sound.swap();

    if (this.hasRelic('quantum_hold') && !this.quantumHoldUsed) {
      this.quantumHoldUsed = true;
      this.gainShiftEnergy(15);
      this.fx.spawnText(COLS / 2 - 0.5, 2, '+15 FLUX', '#72b7ff', 0.9);
    }

    this.notifyUI();
  }

  holdCurrentPiece() {
    if (this.state !== 'PLAYING' || !this.activePiece || !this.canHold) return;

    const currentTemplate = {
      shapeKey: this.activePiece.shapeKey,
      matrix: cloneMatrix(SHAPES[this.activePiece.shapeKey]),
      element: this.activePiece.element,
      primedBomb: this.activePiece.primedBomb
    };

    if (!this.holdPiece) {
      this.holdPiece = currentTemplate;
      this.spawnNextPiece(0);
      this.canHold = false;
    } else {
      const swapTarget = this.holdPiece;
      this.holdPiece = currentTemplate;
      this.activePiece = {
        ...swapTarget,
        matrix: cloneMatrix(swapTarget.matrix),
        x: Math.floor((COLS - swapTarget.matrix[0].length) / 2),
        y: 0
      };
      this.canHold = false;
      this.lockTimer = 0;
    }

    if (this.hasRelic('quantum_hold') && !this.quantumHoldUsed) {
      this.quantumHoldUsed = true;
      this.gainShiftEnergy(15);
      this.fx.spawnText(COLS / 2 - 0.5, 2, '+15 FLUX', '#72b7ff', 0.9);
    }

    this.sound.swap();
    this.notifyUI();
  }

  collides(matrix, offsetX, offsetY) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const gx = offsetX + c;
        const gy = offsetY + r;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && this.grid[gy][gx] !== null) return true;
      }
    }
    return false;
  }

  moveHorizontal(dir) {
    if (this.state !== 'PLAYING' || !this.activePiece) return false;
    if (!this.collides(this.activePiece.matrix, this.activePiece.x + dir, this.activePiece.y)) {
      this.activePiece.x += dir;
      this.resetLockOnMove();
      this.sound.move();
      return true;
    }
    return false;
  }

  rotate(dir = 1) {
    if (this.state !== 'PLAYING' || !this.activePiece) return false;
    const rotated = dir > 0 ? rotateMatrixCW(this.activePiece.matrix) : rotateMatrixCCW(this.activePiece.matrix);
    for (const [kx, ky] of WALL_KICKS) {
      if (!this.collides(rotated, this.activePiece.x + kx, this.activePiece.y + ky)) {
        this.activePiece.matrix = rotated;
        this.activePiece.x += kx;
        this.activePiece.y += ky;
        this.resetLockOnMove();
        this.sound.rotate();
        return true;
      }
    }
    return false;
  }

  resetLockOnMove() {
    if (this.isGrounded() && this.lockResets < 10) {
      this.lockTimer = 0;
      this.lockResets++;
    }
  }

  isGrounded() {
    if (!this.activePiece) return false;
    return this.collides(this.activePiece.matrix, this.activePiece.x, this.activePiece.y + 1);
  }

  getGhostY() {
    if (!this.activePiece) return 0;
    let gy = this.activePiece.y;
    while (!this.collides(this.activePiece.matrix, this.activePiece.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  hardDrop() {
    if (this.state !== 'PLAYING' || !this.activePiece) return;
    const startY = this.activePiece.y;
    const targetY = this.getGhostY();
    const dropped = targetY - startY;
    this.activePiece.y = targetY;
    this.score += dropped * 4;

    if (this.hasRelic('kinetic_thrusters') && dropped > 0) {
      this.damageBoss(dropped * 12, '#ffa84c');
      this.gainShiftEnergy(6);
    }

    this.sound.hardDrop();
    this.fx.triggerShake(4, 0.1);
    this.lockActivePiece();
  }

  stepDown() {
    if (this.state !== 'PLAYING' || !this.activePiece) return false;
    if (!this.collides(this.activePiece.matrix, this.activePiece.x, this.activePiece.y + 1)) {
      this.activePiece.y++;
      if (this.softDropping) {
        this.score += 1;
        this.sound.softDrop();
      }
      return true;
    }
    return false;
  }

  lockActivePiece() {
    const p = this.activePiece;
    if (!p) return;

    const lockedCells = [];
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        const gx = p.x + c;
        const gy = p.y + r;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
          this.grid[gy][gx] = {
            element: p.element,
            frozen: false,
            hazard: false,
            flash: 1
          };
          lockedCells.push({ x: gx, y: gy, element: p.element });
        }
      }
    }

    this.sound.lock();

    if (p.primedBomb && lockedCells.length > 0) {
      const center = lockedCells[Math.floor(lockedCells.length / 2)];
      this.triggerVolatileBlast(center.x, center.y);
    }

    this.resolveBoardClears(1);

    if (this.state === 'PLAYING') {
      this.spawnNextPiece(0);
    }
    this.notifyUI();
  }

  triggerVolatileBlast(cx, cy) {
    this.fx.spawnRing(cx, cy, '#ff7d6b', 115);
    this.fx.spawnText(cx, cy, 'PYRO BLAST!', '#ff9666', 1.05);
    this.fx.triggerShake(8, 0.2);
    this.sound.reaction('THERMAL_SHOCK');

    let destroyed = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && this.grid[ny][nx]) {
          const cell = this.grid[ny][nx];
          if (cell.hazard || cell.frozen) {
            this.fx.spawnCellBurst(nx, ny, '#ff7d6b', 7);
            this.grid[ny][nx] = null;
            destroyed++;
          }
        }
      }
    }
    this.damageBoss(95 + destroyed * 35, '#ff7d6b');
    this.applyDownwardGravity();
  }

  triggerGravityShift(direction = 1) {
    if (this.state !== 'PLAYING') return false;
    const cost = this.getShiftCost();
    if (this.shiftEnergy < cost) {
      this.sound.denied();
      this.setBanner('NEED MORE FLUX ENERGY', 1.1);
      return false;
    }

    this.shiftEnergy = Math.max(0, this.shiftEnergy - cost);
    this.sound.gravityShift();
    this.fx.triggerShake(9, 0.24);
    this.fx.triggerHitstop(0.04);
    this.gravityPulse = direction > 0 ? 1 : -1;

    // Shift all blocks laterally toward the chosen gravity edge, then settle downward!
    // This preserves the 10x14 tactical geometry while creating dramatic lateral-to-vertical cascades.
    const nextGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    if (direction > 0) {
      // Shift Right
      for (let r = 0; r < ROWS; r++) {
        let writeCol = COLS - 1;
        for (let c = COLS - 1; c >= 0; c--) {
          if (this.grid[r][c]) {
            nextGrid[r][writeCol] = this.grid[r][c];
            nextGrid[r][writeCol].flash = 0.8;
            writeCol--;
          }
        }
      }
    } else {
      // Shift Left
      for (let r = 0; r < ROWS; r++) {
        let writeCol = 0;
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c]) {
            nextGrid[r][writeCol] = this.grid[r][c];
            nextGrid[r][writeCol].flash = 0.8;
            writeCol++;
          }
        }
      }
    }

    this.grid = nextGrid;
    this.applyDownwardGravity();

    if (this.hasRelic('plasma_capacitor')) {
      this.damageBoss(140, '#ffd866');
      this.fx.spawnText(COLS / 2 - 0.5, 4, 'PLASMA SURGE +140', '#ffd866', 1.05);
    } else {
      this.fx.spawnText(COLS / 2 - 0.5, 4, direction > 0 ? 'GRAVITY SHIFT >>' : '<< GRAVITY SHIFT', '#73f0ff', 1.1);
    }

    // Reposition active piece safely if overlapping
    if (this.activePiece && this.collides(this.activePiece.matrix, this.activePiece.x, this.activePiece.y)) {
      this.activePiece.y = 0;
    }

    this.resolveBoardClears(1, true);
    this.notifyUI();
    return true;
  }

  applyDownwardGravity() {
    let moved = false;
    for (let c = 0; c < COLS; c++) {
      let writeRow = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (this.grid[r][c]) {
          if (writeRow !== r) {
            this.grid[writeRow][c] = this.grid[r][c];
            this.grid[r][c] = null;
            moved = true;
          }
          writeRow--;
        }
      }
    }
    return moved;
  }

  resolveBoardClears(chain = 1, fromShift = false) {
    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      let isFull = true;
      for (let c = 0; c < COLS; c++) {
        if (!this.grid[r][c]) {
          isFull = false;
          break;
        }
      }
      if (isFull) fullRows.push(r);
    }

    if (fullRows.length === 0) {
      if (chain === 1 && !fromShift) {
        this.combo = 0;
      }
      return;
    }

    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.linesCleared += fullRows.length;

    // Inspect elements in cleared rows for Elemental Reactions
    const elementCounts = { PYRO: 0, CRYO: 0, VOLT: 0, VOID: 0, CORE: 0 };
    const reactionTriggers = [];

    for (const r of fullRows) {
      this.fx.spawnRowFlash(r, '#ffffff');
      for (let c = 0; c < COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        if (elementCounts[cell.element] !== undefined) {
          elementCounts[cell.element]++;
        }
        const palette = ELEMENTS[cell.element] || ELEMENTS.CORE;
        this.fx.spawnCellBurst(c, r, palette.light, 6);
      }
    }

    if (elementCounts.PYRO >= 2 && elementCounts.CRYO >= 2) {
      reactionTriggers.push('THERMAL_SHOCK');
    }
    if (elementCounts.PYRO >= 2 && elementCounts.VOLT >= 2) {
      reactionTriggers.push('OVERLOAD');
    }
    if (elementCounts.CRYO >= 2 && elementCounts.VOLT >= 2) {
      reactionTriggers.push('SUPERCONDUCT');
    }
    if (elementCounts.VOID >= 3) {
      reactionTriggers.push('SINGULARITY');
    }

    // Clear full rows
    const pivotRow = fullRows[Math.floor(fullRows.length / 2)];
    for (const r of fullRows) {
      for (let c = 0; c < COLS; c++) {
        this.grid[r][c] = null;
      }
    }

    // Base score & damage
    const lineMult = [0, 1, 2.4, 4.2, 6.8][Math.min(fullRows.length, 4)];
    const chainMult = this.hasRelic('chain_amplifier')
      ? 1 + (chain - 1) * 0.7 + (this.combo - 1) * 0.25
      : 1 + (chain - 1) * 0.35 + (this.combo - 1) * 0.15;

    const gainedScore = Math.round(140 * lineMult * chainMult);
    const baseDmg = Math.round(95 * lineMult * chainMult);
    this.score += gainedScore;
    this.gainShiftEnergy(18 * fullRows.length + (chain > 1 ? 10 : 0));

    this.sound.lineClear(fullRows.length, this.combo);
    this.fx.triggerShake(Math.min(12, 4 + fullRows.length * 2.2), 0.18);
    if (fullRows.length >= 2 || reactionTriggers.length > 0) {
      this.fx.triggerHitstop(0.05);
    }

    this.fx.spawnText(
      COLS / 2 - 0.5,
      pivotRow,
      `${fullRows.length}x CLEAR${this.combo > 1 ? ` · COMBO x${this.combo}` : ''}`,
      '#f4f7fb',
      fullRows.length >= 3 ? 1.2 : 1
    );

    this.damageBoss(baseDmg, '#73f0ff');

    if (this.mode === 'endless') {
      this.stage = 1 + Math.floor(this.linesCleared / 10);
      if (this.linesCleared >= this.endlessNextDraftLines) {
        this.endlessNextDraftLines += 12;
        this.openRelicDraft('MILESTONE REACHED!');
      }
    }

    // Relic triggers on clear
    if (this.hasRelic('aegis_matrix')) {
      this.purgeHazards(2);
    }
    if (this.hasRelic('void_siphon') && elementCounts.VOID > 0) {
      this.purgeHazards(1);
      this.gainShiftEnergy(20);
    }

    // Execute Elemental Reactions
    for (const rxId of reactionTriggers) {
      this.executeReaction(rxId, pivotRow, chainMult);
    }

    // Drop remaining blocks down (classic row collapse + cascade check)
    this.collapseEmptyRows(fullRows);
    if (fromShift || reactionTriggers.length > 0) {
      this.applyDownwardGravity();
    }

    // Check if cascade formed another full row
    if (this.state === 'PLAYING') {
      this.resolveBoardClears(chain + 1, fromShift);
    }
  }

  collapseEmptyRows(clearedRows) {
    const sorted = [...clearedRows].sort((a, b) => a - b);
    for (const r of sorted) {
      this.grid.splice(r, 1);
      this.grid.unshift(Array(COLS).fill(null));
    }
  }

  executeReaction(rxId, pivotRow, chainMult) {
    const rx = REACTIONS[rxId];
    if (!rx) return;

    this.sound.reaction(rxId);
    this.fx.triggerShake(11, 0.25);
    this.fx.triggerHitstop(0.06);

    let dmg = Math.round(rx.damage * chainMult);
    if (this.hasRelic('cryo_prism') && (rxId === 'THERMAL_SHOCK' || rxId === 'SUPERCONDUCT')) {
      dmg = Math.round(dmg * 1.6);
      if (this.boss) {
        this.boss.attackTimer = Math.min(this.boss.attackInterval, this.boss.attackTimer + 4.5);
      }
    }

    this.score += Math.round(rx.score * chainMult);
    this.fx.spawnRing(COLS / 2 - 0.5, pivotRow, rx.color, 165);
    this.fx.spawnText(COLS / 2 - 0.5, Math.max(2, pivotRow - 1.2), `${rx.name}! +${dmg}`, rx.color, 1.25);
    this.setBanner(`${rx.name} TRIGGERED!`, 1.4);

    if (rxId === 'THERMAL_SHOCK') {
      // Vaporize a 3x3 zone around center of pivotRow
      const cx = Math.floor(COLS / 2);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = cx + dx;
          const ny = pivotRow + dy;
          if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && this.grid[ny][nx]) {
            this.fx.spawnCellBurst(nx, ny, rx.color, 7);
            this.grid[ny][nx] = null;
          }
        }
      }
    } else if (rxId === 'OVERLOAD') {
      // Lightning arc zapping 2 random columns of top-most obstacles
      const c1 = Math.floor(Math.random() * COLS);
      this.fx.spawnArc(
        (c1 + 0.5) * CELL_SIZE,
        0,
        (c1 + 0.5) * CELL_SIZE,
        ROWS * CELL_SIZE,
        '#ffe066'
      );
      for (let r = 0; r < ROWS; r++) {
        if (this.grid[r][c1]) {
          this.fx.spawnCellBurst(c1, r, '#ffe066', 6);
          this.grid[r][c1] = null;
        }
      }
    } else if (rxId === 'SUPERCONDUCT') {
      // Thaw all frozen tiles & shatter up to 3 hazards
      this.purgeHazards(3);
    } else if (rxId === 'SINGULARITY') {
      // Pulls everything tightly downward and compacts center
      this.applyDownwardGravity();
      this.gainShiftEnergy(25);
    }

    this.damageBoss(dmg, rx.color);
  }

  purgeHazards(limit = 2) {
    let purged = 0;
    for (let r = ROWS - 1; r >= 0 && purged < limit; r--) {
      for (let c = 0; c < COLS && purged < limit; c++) {
        const cell = this.grid[r][c];
        if (cell && (cell.frozen || cell.hazard)) {
          this.fx.spawnCellBurst(c, r, '#7be3a8', 7);
          if (cell.frozen) {
            cell.frozen = false;
          } else {
            this.grid[r][c] = null;
          }
          purged++;
        }
      }
    }
  }

  gainShiftEnergy(amount) {
    this.shiftEnergy = Math.min(this.maxShiftEnergy, this.shiftEnergy + amount);
  }

  damageBoss(amount, color = '#73f0ff') {
    if (this.mode === 'endless' || !this.boss || this.state !== 'PLAYING') return;
    this.boss.hp = Math.max(0, this.boss.hp - amount);
    this.bossHitFlash = 0.25;
    this.sound.bossHit();
    this.fx.spawnArc(
      COLS * CELL_SIZE * 0.5,
      ROWS * CELL_SIZE * 0.45,
      COLS * CELL_SIZE - 4,
      ROWS * CELL_SIZE * 0.16,
      color
    );

    if (this.callbacks.onBossDamaged) {
      this.callbacks.onBossDamaged(amount, color);
    }

    if (this.boss.hp <= 0) {
      this.handleBossDefeated();
    }
  }

  openRelicDraft(bannerText) {
    this.sound.bossDefeated();
    if (bannerText) this.setBanner(bannerText, 1.8);
    const available = RELICS.filter((r) => !this.hasRelic(r.id));
    const pool = available.length >= 3 ? available : [...RELICS];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.draftOptions = shuffled.slice(0, 3);
    this.state = 'RELIC_DRAFT';

    if (this.callbacks.onRelicDraft) {
      this.callbacks.onRelicDraft(this.draftOptions, this.stage);
    }
    this.notifyUI();
  }

  handleBossDefeated() {
    this.score += 1000 * this.stage;
    this.fx.triggerShake(14, 0.35);

    // Clear 3 bottom hazard/lowest rows as victory reward
    for (let r = ROWS - 1; r >= ROWS - 3; r--) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] && (this.grid[r][c].hazard || this.grid[r][c].frozen)) {
          this.fx.spawnCellBurst(c, r, '#ffd866', 6);
          this.grid[r][c] = null;
        }
      }
    }
    this.applyDownwardGravity();
    this.openRelicDraft(`${this.boss.name} SHATTERED!`);
  }

  selectRelic(relicId) {
    if (this.state !== 'RELIC_DRAFT') return;
    const chosen = RELICS.find((r) => r.id === relicId);
    if (chosen && !this.hasRelic(chosen.id)) {
      this.relics.push(chosen);
    }
    this.sound.relicPick();
    if (this.mode === 'campaign') {
      this.stage++;
      this.setupBoss(this.stage);
      this.setBanner(`STAGE ${this.stage}: ${this.boss.name}`, 1.8);
    } else {
      this.setBanner(`RELIC EQUIPPED · NEXT AT ${this.endlessNextDraftLines} LINES`, 1.8);
    }
    this.gainShiftEnergy(35);
    this.state = 'PLAYING';
    if (!this.activePiece) {
      this.spawnNextPiece(0);
    }
    this.notifyUI();
  }

  triggerBossAttack() {
    if (!this.boss || this.state !== 'PLAYING') return;
    this.boss.attackTimer = this.boss.attackInterval;
    this.bossAttackFlash = 0.4;
    this.sound.bossAttack();
    this.fx.triggerShake(10, 0.25);

    const type = this.boss.hazardType;
    if (type === 'FROST_LOCK') {
      this.applyFrostLock(2);
      this.setBanner('BOSS: FROST LOCK!', 1.3);
    } else if (type === 'OBSIDIAN_RISE') {
      this.pushObsidianRow();
      this.setBanner('BOSS: OBSIDIAN SURGE!', 1.3);
    } else if (type === 'SHATTER_DROP') {
      this.dropObsidianDebris(3);
      this.setBanner('BOSS: STATIC DEBRIS!', 1.3);
    } else {
      this.applyFrostLock(1);
      this.pushObsidianRow();
      this.setBanner('BOSS: ABYSSAL PULSE!', 1.3);
    }
    this.notifyUI();
  }

  applyFrostLock(count) {
    const candidates = [];
    for (let r = 2; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] && !this.grid[r][c].frozen) {
          candidates.push({ r, c });
        }
      }
    }
    for (let i = 0; i < count && candidates.length > 0; i++) {
      const idx = Math.floor(Math.random() * candidates.length);
      const { r, c } = candidates.splice(idx, 1)[0];
      this.grid[r][c].frozen = true;
      this.fx.spawnCellBurst(c, r, '#6ce5f5', 8);
    }
  }

  pushObsidianRow() {
    // Check top row collision
    const topOccupied = this.grid[0].some((cell) => cell !== null);
    if (topOccupied) {
      this.triggerGameOver();
      return;
    }
    this.grid.shift();
    const gap = Math.floor(Math.random() * COLS);
    const newRow = Array.from({ length: COLS }, (_, c) =>
      c === gap
        ? null
        : {
            element: 'HAZARD',
            frozen: false,
            hazard: true,
            flash: 1
          }
    );
    this.grid.push(newRow);
    if (this.activePiece && this.collides(this.activePiece.matrix, this.activePiece.x, this.activePiece.y)) {
      this.activePiece.y = Math.max(0, this.activePiece.y - 1);
    }
  }

  dropObsidianDebris(count) {
    for (let i = 0; i < count; i++) {
      const c = Math.floor(Math.random() * COLS);
      let targetRow = -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!this.grid[r][c]) {
          targetRow = r;
          break;
        }
      }
      if (targetRow >= 1) {
        this.grid[targetRow][c] = {
          element: 'HAZARD',
          frozen: false,
          hazard: true,
          flash: 1
        };
        this.fx.spawnCellBurst(c, targetRow, '#ffd152', 7);
      }
    }
  }

  triggerGameOver() {
    this.state = 'GAME_OVER';
    this.sound.gameOver();
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({
        score: this.score,
        stage: this.stage,
        lines: this.linesCleared,
        maxCombo: this.maxCombo
      });
    }
    this.notifyUI();
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.notifyUI();
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.notifyUI();
    }
  }

  setBanner(text, duration = 1.4) {
    this.statusBanner = text;
    this.statusBannerTimer = duration;
  }

  getDropInterval() {
    const base = Math.max(0.14, 0.72 - (this.stage - 1) * 0.085);
    return this.softDropping ? Math.min(0.045, base * 0.14) : base;
  }

  update(dt) {
    this.fx.update(dt);

    if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - dt);
    if (this.bossAttackFlash > 0) this.bossAttackFlash = Math.max(0, this.bossAttackFlash - dt);
    if (this.statusBannerTimer > 0) this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
    if (Math.abs(this.gravityPulse) > 0.01) {
      this.gravityPulse *= Math.pow(0.02, dt);
    } else {
      this.gravityPulse = 0;
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] && this.grid[r][c].flash > 0) {
          this.grid[r][c].flash = Math.max(0, this.grid[r][c].flash - dt * 3.5);
        }
      }
    }

    if (this.state !== 'PLAYING' || this.fx.hitstop > 0) return;

    // Boss attack countdown (Campaign mode only)
    if (this.mode === 'campaign' && this.boss) {
      this.boss.attackTimer -= dt;
      const ceilSec = Math.ceil(this.boss.attackTimer);
      if (ceilSec <= 3 && ceilSec >= 1 && ceilSec < this.lastBossWarnSec) {
        this.lastBossWarnSec = ceilSec;
        this.sound.bossWarn();
      }
      if (this.boss.attackTimer <= 0) {
        this.lastBossWarnSec = 4;
        this.triggerBossAttack();
      }
    }

    if (!this.activePiece) return;

    // Gravity drop
    this.dropTimer += dt;
    const interval = this.getDropInterval();
    if (this.dropTimer >= interval) {
      this.dropTimer = 0;
      if (!this.stepDown()) {
        // Grounded
      }
    }

    // Lock delay handling
    if (this.isGrounded()) {
      this.lockTimer += dt;
      if (this.lockTimer >= this.lockDelay) {
        this.lockActivePiece();
      }
    } else {
      this.lockTimer = 0;
    }
  }

  notifyUI() {
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(this);
    }
  }
}

