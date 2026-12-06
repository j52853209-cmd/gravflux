import { CELL_SIZE, COLS, ELEMENTS, ROWS, THEMES } from './constants.js';

export class GameRenderer {
  constructor(boardCanvas, bossCanvas) {
    this.boardCanvas = boardCanvas;
    this.ctx = boardCanvas.getContext('2d');
    this.bossCanvas = bossCanvas;
    this.bossCtx = bossCanvas.getContext('2d');
    this.time = 0;
    this.theme = THEMES.obsidian;

    this.resizeHiDPI(boardCanvas, COLS * CELL_SIZE, ROWS * CELL_SIZE);
    this.resizeHiDPI(bossCanvas, 220, 120);
  }

  setTheme(themeId) {
    this.theme = THEMES[themeId] || THEMES.obsidian;
  }

  resizeHiDPI(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.maxWidth = `${logicalW}px`;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${logicalW} / ${logicalH}`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(engine, dt) {
    this.time += dt;
    this.renderBoard(engine);
    this.renderBossCore(engine);
  }

  renderBoard(engine) {
    const ctx = this.ctx;
    const width = COLS * CELL_SIZE;
    const height = ROWS * CELL_SIZE;
    const shake = engine.fx.getShakeOffset();

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // Subtle board backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, this.theme.boardTop);
    bgGrad.addColorStop(1, this.theme.boardBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.translate(shake.x, shake.y);

    // Subtle gravity shift tilt visual feedback
    if (Math.abs(engine.gravityPulse) > 0.01) {
      ctx.translate(width / 2, height / 2);
      ctx.rotate(engine.gravityPulse * 0.032);
      ctx.translate(-width / 2, -height / 2);
    }

    // Precision grid lines & danger line
    ctx.strokeStyle = this.theme.gridLine;
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * CELL_SIZE + 0.5, 0);
      ctx.lineTo(c * CELL_SIZE + 0.5, height);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * CELL_SIZE + 0.5);
      ctx.lineTo(width, r * CELL_SIZE + 0.5);
      ctx.stroke();
    }

    // Subtle danger threshold line at row 2
    ctx.strokeStyle = this.theme.dangerLine;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 2 * CELL_SIZE + 0.5);
    ctx.lineTo(width, 2 * CELL_SIZE + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    // Placed board cells
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = engine.grid[r][c];
        if (!cell) continue;
        this.drawBlock(ctx, c * CELL_SIZE, r * CELL_SIZE, CELL_SIZE, cell.element, {
          frozen: cell.frozen,
          hazard: cell.hazard,
          flash: cell.flash
        });
      }
    }

    // Ghost piece & Active piece
    if (engine.activePiece && engine.state !== 'TITLE') {
      const p = engine.activePiece;
      const ghostY = engine.getGhostY();
      const palette = ELEMENTS[p.element] || ELEMENTS.CORE;

      // Ghost cells
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (!p.matrix[r][c]) continue;
          const gx = (p.x + c) * CELL_SIZE;
          const gy = (ghostY + r) * CELL_SIZE;
          ctx.save();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.strokeStyle = palette.light;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.5;
          this.roundRect(ctx, gx + 3, gy + 3, CELL_SIZE - 6, CELL_SIZE - 6, 5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Active piece cells
      const lockProgress = engine.isGrounded() ? Math.min(1, engine.lockTimer / engine.lockDelay) : 0;
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (!p.matrix[r][c]) continue;
          const px = (p.x + c) * CELL_SIZE;
          const py = (p.y + r) * CELL_SIZE;
          this.drawBlock(ctx, px, py, CELL_SIZE, p.element, {
            active: true,
            primed: p.primedBomb,
            flash: lockProgress * 0.45
          });
        }
      }
    }

    // Row clear flashes
    for (const fl of engine.fx.flashes) {
      const alpha = fl.life / fl.maxLife;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
      ctx.fillRect(0, fl.row * CELL_SIZE, width, CELL_SIZE);
    }

    // Shockwave rings
    for (const ring of engine.fx.rings) {
      const alpha = ring.life / ring.maxLife;
      ctx.save();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Lightning arcs
    for (const arc of engine.fx.arcs) {
      const alpha = arc.life / arc.maxLife;
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of engine.fx.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Floating combat / combo texts
    for (const t of engine.fx.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * t.scale)}px "Space Grotesk", "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#070a10';
      ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    // Status banner toast inside board top
    if (engine.statusBannerTimer > 0 && engine.statusBanner) {
      const alpha = Math.min(1, engine.statusBannerTimer * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(13, 18, 28, 0.88)';
      this.roundRect(ctx, 24, 14, width - 48, 30, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 210, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#eaf4ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(engine.statusBanner, width / 2, 29);
      ctx.restore();
    }

    ctx.restore();
  }

  drawBlock(ctx, x, y, size, elementId, opts = {}) {
    const pal = ELEMENTS[elementId] || ELEMENTS.CORE;
    const pad = 2;
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;

    ctx.save();

    // Base beveled fill
    const grad = ctx.createLinearGradient(bx, by, bx + bs, by + bs);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.32, pal.base);
    grad.addColorStop(1, pal.dark);

    this.roundRect(ctx, bx, by, bs, bs, 5);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner recessed plate
    const inset = 4;
    this.roundRect(ctx, bx + inset, by + inset, bs - inset * 2, bs - inset * 2, 3);
    ctx.fillStyle = pal.base;
    ctx.fill();

    // Top-left specular highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 4, by + bs - 4);
    ctx.lineTo(bx + 4, by + 4);
    ctx.lineTo(bx + bs - 4, by + 4);
    ctx.stroke();

    // Elemental glyph for clear readability
    this.drawGlyph(ctx, bx + bs / 2, by + bs / 2, bs * 0.24, pal.glyph, opts.primed);

    // Primed Volatile Core pulsing border
    if (opts.primed) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 12);
      ctx.strokeStyle = `rgba(255, 230, 120, ${pulse})`;
      ctx.lineWidth = 2;
      this.roundRect(ctx, bx + 1, by + 1, bs - 2, bs - 2, 5);
      ctx.stroke();
    }

    // Frozen overlay (Boss Frost Lock)
    if (opts.frozen) {
      ctx.fillStyle = 'rgba(140, 235, 255, 0.35)';
      this.roundRect(ctx, bx, by, bs, bs, 5);
      ctx.fill();
      ctx.strokeStyle = '#aef4ff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Flash on lock/shift
    if (opts.flash && opts.flash > 0.02) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, opts.flash * 0.65)})`;
      this.roundRect(ctx, bx, by, bs, bs, 5);
      ctx.fill();
    }

    ctx.restore();
  }

  drawGlyph(ctx, cx, cy, r, glyph, primed = false) {
    ctx.save();
    ctx.strokeStyle = primed ? '#fff6b8' : 'rgba(255, 255, 255, 0.72)';
    ctx.fillStyle = primed ? '#fff6b8' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;

    if (glyph === 'flame') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.15);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.85, cy + r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (glyph === 'crystal') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (glyph === 'bolt') {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.25, cy - r * 1.1);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.1, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.25, cy + r * 1.1);
      ctx.lineTo(cx + r * 0.6, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.05, cy - r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (glyph === 'ring') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (glyph === 'crack') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.6);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.3);
      ctx.moveTo(cx - r * 0.1, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.3, cy + r);
      ctx.stroke();
    } else {
      // Alloy diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.85, cy);
      ctx.lineTo(cx, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.85, cy);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  renderBossCore(engine) {
    const ctx = this.bossCtx;
    const w = 220;
    const h = 120;
    const boss = engine.boss;

    ctx.clearRect(0, 0, w, h);
    if (!boss) {
      // Endless Flux Core visualizer
      const cx = w / 2;
      const cy = h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#6ce5f5';
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 40, this.time * 1.1, this.time * 1.1 + Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = '#b494ff';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(this.time * 3) * 2.5, -this.time * 1.5, -this.time * 1.5 + Math.PI * 1.4);
      ctx.stroke();

      ctx.fillStyle = '#6ce5f5';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const cx = w / 2;
    const cy = h / 2;
    const hitShake = engine.bossHitFlash > 0 ? (Math.random() - 0.5) * 9 : 0;
    const atkPulse = engine.bossAttackFlash > 0 ? 1 + engine.bossAttackFlash * 0.35 : 1;

    ctx.save();
    ctx.translate(cx + hitShake, cy);
    ctx.scale(atkPulse, atkPulse);

    // Outer orbital ring
    ctx.strokeStyle = boss.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 44, this.time * 0.8, this.time * 0.8 + Math.PI * 1.45);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 35, -this.time * 1.2, -this.time * 1.2 + Math.PI * 1.2);
    ctx.stroke();

    // Inner sentinel polygon
    ctx.globalAlpha = 1;
    const sides = boss.shape === 'tri' ? 3 : boss.shape === 'diamond' ? 4 : boss.shape === 'oct' ? 8 : 6;
    const radius = 25 + Math.sin(this.time * 3.2) * 2;

    ctx.save();
    ctx.rotate(this.time * 0.55);
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = engine.bossHitFlash > 0 ? '#ffffff' : 'rgba(20, 26, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = engine.bossHitFlash > 0 ? '#ffffff' : boss.accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = boss.accent;
    ctx.shadowBlur = engine.bossHitFlash > 0 ? 22 : 12;
    ctx.stroke();
    ctx.restore();

    // Core eye
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = engine.bossHitFlash > 0 ? '#ff6655' : boss.accent;
    ctx.fill();

    ctx.restore();
  }

  drawMiniPiece(canvas, piece) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!piece) return;

    const matrix = piece.matrix;
    let minR = matrix.length, maxR = -1, minC = matrix[0].length, maxC = -1;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }
    if (maxR < minR) return;

    const rows = maxR - minR + 1;
    const cols = maxC - minC + 1;
    const cell = Math.min(Math.floor((w - 14) / cols), Math.floor((h - 14) / rows), 20);
    const offsetX = Math.floor((w - cols * cell) / 2);
    const offsetY = Math.floor((h - rows * cell) / 2);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!matrix[r][c]) continue;
        this.drawBlock(
          ctx,
          offsetX + (c - minC) * cell,
          offsetY + (r - minR) * cell,
          cell,
          piece.element,
          { primed: piece.primedBomb }
        );
      }
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

