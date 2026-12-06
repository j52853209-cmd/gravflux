import { CELL_SIZE } from './constants.js';

export class FXManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.arcs = [];
    this.texts = [];
    this.flashes = [];
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.hitstop = 0;
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.arcs.length = 0;
    this.texts.length = 0;
    this.flashes.length = 0;
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.hitstop = 0;
  }

  triggerShake(magnitude = 6, duration = 0.18) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  triggerHitstop(duration = 0.045) {
    this.hitstop = Math.max(this.hitstop, duration);
  }

  spawnCellBurst(col, row, color, count = 8, speed = 170) {
    const cx = (col + 0.5) * CELL_SIZE;
    const cy = (row + 0.5) * CELL_SIZE;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.8);
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        size: 2.5 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        gravity: 340
      });
    }
  }

  spawnRowFlash(row, color = '#ffffff') {
    this.flashes.push({
      row,
      color,
      life: 0.22,
      maxLife: 0.22
    });
  }

  spawnRing(col, row, color, maxRadius = 110) {
    this.rings.push({
      x: (col + 0.5) * CELL_SIZE,
      y: (row + 0.5) * CELL_SIZE,
      radius: 10,
      maxRadius,
      color,
      life: 0.32,
      maxLife: 0.32
    });
  }

  spawnArc(x1, y1, x2, y2, color = '#ffe066') {
    const points = [{ x: x1, y: y1 }];
    const segments = 7;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      points.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 26
      });
    }
    points.push({ x: x2, y: y2 });
    this.arcs.push({
      points,
      color,
      life: 0.24,
      maxLife: 0.24
    });
  }

  spawnText(col, row, text, color = '#f4f7fb', scale = 1) {
    this.texts.push({
      x: (col + 0.5) * CELL_SIZE,
      y: (row + 0.5) * CELL_SIZE,
      vy: -52,
      text,
      color,
      scale,
      life: 0.95,
      maxLife: 0.95
    });
  }

  update(dt) {
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeMagnitude = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = 10 + (r.maxRadius - 10) * (1 - Math.pow(1 - prog, 3));
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMagnitude <= 0) return { x: 0, y: 0 };
    const intensity = this.shakeMagnitude * (this.shakeTime / 0.18);
    return {
      x: (Math.random() * 2 - 1) * intensity,
      y: (Math.random() * 2 - 1) * intensity
    };
  }
}

