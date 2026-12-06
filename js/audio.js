export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgmLoop();
    else if (this.bgmEnabled) this.startBgmLoop();
    return this.muted;
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled && !this.muted) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
    return this.bgmEnabled;
  }

  startBgmLoop() {
    this.stopBgmLoop();
    const bassSeq = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const arpSeq = [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 329.63];
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      const idx = this.bgmStep % bassSeq.length;
      if (this.bgmStep % 2 === 0) {
        this.tone(bassSeq[idx], 0.24, 'triangle', 0.045, bassSeq[idx] * 0.98);
      }
      this.tone(arpSeq[idx], 0.14, 'sine', 0.025, arpSeq[idx] * 1.01, 0.02);
      this.bgmStep++;
    }, 240);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  tone(freq, duration, type = 'triangle', gainPeak = 0.12, slideTo = null, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration = 0.09, gainPeak = 0.08, filterFreq = 900) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  move() {
    this.tone(240, 0.045, 'triangle', 0.05, 290);
  }

  rotate() {
    this.tone(380, 0.06, 'sine', 0.07, 540);
  }

  swap() {
    this.tone(310, 0.07, 'sine', 0.08, 460);
    this.tone(460, 0.07, 'triangle', 0.06, 620, 0.04);
  }

  lock() {
    this.tone(150, 0.07, 'triangle', 0.1, 75);
    this.noise(0.05, 0.04, 600);
  }

  hardDrop() {
    this.tone(180, 0.12, 'sawtooth', 0.11, 52);
    this.noise(0.08, 0.09, 420);
  }

  lineClear(count, chain = 1) {
    const base = 330 * Math.pow(1.12, Math.min(chain - 1, 8));
    const notes = [1, 1.25, 1.5, 2];
    const total = Math.min(count + 1, 4);
    for (let i = 0; i < total; i++) {
      this.tone(base * notes[i], 0.18, 'triangle', 0.11, base * notes[i] * 1.03, i * 0.055);
    }
  }

  reaction(type) {
    if (type === 'THERMAL_SHOCK') {
      this.tone(140, 0.28, 'sawtooth', 0.14, 48);
      this.noise(0.24, 0.14, 1200);
    } else if (type === 'OVERLOAD') {
      this.tone(720, 0.16, 'square', 0.09, 180);
      this.tone(980, 0.14, 'sawtooth', 0.08, 320, 0.05);
    } else if (type === 'SUPERCONDUCT') {
      this.tone(880, 0.22, 'sine', 0.1, 1320);
      this.tone(1180, 0.24, 'triangle', 0.08, 660, 0.06);
    } else {
      this.tone(220, 0.3, 'sine', 0.13, 95);
      this.tone(440, 0.25, 'triangle', 0.09, 160, 0.05);
    }
  }

  gravityShift() {
    this.tone(140, 0.26, 'sawtooth', 0.1, 420);
    this.tone(280, 0.28, 'triangle', 0.09, 110, 0.07);
    this.noise(0.18, 0.07, 700);
  }

  bossHit() {
    this.tone(110, 0.14, 'square', 0.1, 58);
  }

  bossAttack() {
    this.tone(160, 0.26, 'sawtooth', 0.13, 62);
    this.tone(115, 0.28, 'square', 0.08, 48, 0.08);
  }

  bossDefeated() {
    const chord = [330, 415.3, 493.88, 659.25];
    chord.forEach((f, idx) => {
      this.tone(f, 0.42, 'triangle', 0.11, f * 1.02, idx * 0.07);
    });
  }

  relicPick() {
    this.tone(523.25, 0.14, 'sine', 0.1, 659.25);
    this.tone(659.25, 0.2, 'triangle', 0.1, 783.99, 0.08);
  }

  gameOver() {
    this.tone(260, 0.24, 'sawtooth', 0.1, 180);
    this.tone(180, 0.34, 'sawtooth', 0.1, 95, 0.18);
  }
}

