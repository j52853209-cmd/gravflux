export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.muted = false;
    this.bgmEnabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmIntensity = 1;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(0.95, this.ctx.currentTime);

      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) {}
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

  setBgmIntensity(level = 1) {
    this.bgmIntensity = Math.max(1, Math.min(4, level));
  }

  startBgmLoop() {
    this.unlock();
    if (this.bgmTimer) return;
    if (this.muted || !this.bgmEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 32-step D-minor cyber-arcade progression (Dm -> Bb -> F -> C)
    const bassRoots = [
      73.42, 73.42, 73.42, 73.42, 73.42, 73.42, 87.31, 82.41,
      58.27, 58.27, 58.27, 58.27, 58.27, 58.27, 65.41, 73.42,
      87.31, 87.31, 87.31, 87.31, 87.31, 87.31, 98.0, 87.31,
      65.41, 65.41, 65.41, 65.41, 73.42, 73.42, 82.41, 98.0
    ];
    const leadSeq = [
      293.66, 0, 349.23, 0, 440.0, 0, 349.23, 329.63,
      233.08, 0, 293.66, 0, 349.23, 0, 293.66, 0,
      349.23, 0, 440.0, 0, 523.25, 0, 440.0, 392.0,
      329.63, 0, 392.0, 0, 440.0, 392.0, 349.23, 329.63
    ];
    const padChords = [
      [146.83, 174.61, 220.0],
      [116.54, 146.83, 174.61],
      [174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0]
    ];

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const step = this.bgmStep % 32;
      const bar = Math.floor(step / 8);

      // Warm sustained synth pad on start of every 8-step bar
      if (step % 8 === 0) {
        for (const freq of padChords[bar]) {
          this.tone(freq, 1.25, 'triangle', 0.042, freq * 1.003, 0, 720);
        }
      }

      // Driving bassline (octave bounce on odd steps)
      const bass = bassRoots[step];
      const bassFreq = step % 2 === 1 ? bass * 2 : bass;
      this.tone(bassFreq, 0.14, 'sawtooth', 0.085, bassFreq * 0.98, 0, 520 + this.bgmIntensity * 90);

      // Punchy 4-on-the-floor kick
      if (step % 4 === 0) {
        this.tone(125, 0.12, 'sine', 0.2, 36);
      }

      // Snappy electronic snare on beats 2 & 4
      if (step % 8 === 4) {
        this.noise(0.11, 0.11, 1800, 'bandpass');
        this.tone(190, 0.07, 'triangle', 0.09, 95);
      }

      // Crisp offbeat hi-hat
      if (step % 2 === 1) {
        this.noise(0.032, 0.045, 7200, 'highpass');
      }

      // Melodic cyber arpeggio / lead
      const lead = leadSeq[step];
      if (lead > 0) {
        this.tone(lead, 0.18, 'triangle', 0.068, lead * 1.004, 0, 2200);
        if (this.bgmIntensity >= 2) {
          this.tone(lead * 2, 0.11, 'sine', 0.028, lead * 2.01, 0.02);
        }
      }

      this.bgmStep++;
    }, 155);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  tone(freq, duration, type = 'triangle', gainPeak = 0.2, slideTo = null, delay = 0, filterFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  noise(duration = 0.1, gainPeak = 0.14, filterFreq = 1100, filterType = 'bandpass', delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  uiClick() {
    this.tone(520, 0.045, 'triangle', 0.14, 720);
    this.noise(0.02, 0.06, 3200, 'highpass');
  }

  startRun() {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((f, i) => {
      this.tone(f, 0.22, 'triangle', 0.2, f * 1.02, i * 0.06);
      this.tone(f * 0.5, 0.24, 'sine', 0.12, f * 0.5, i * 0.06);
    });
  }

  move() {
    this.tone(260, 0.042, 'triangle', 0.13, 330);
    this.noise(0.018, 0.055, 2400, 'highpass');
  }

  softDrop() {
    this.tone(175, 0.035, 'sine', 0.09, 130);
  }

  rotate() {
    this.tone(420, 0.065, 'sine', 0.18, 640);
    this.tone(630, 0.055, 'triangle', 0.1, 880, 0.02);
  }

  swap() {
    this.tone(330, 0.08, 'sine', 0.18, 520);
    this.tone(520, 0.09, 'triangle', 0.16, 780, 0.045);
    this.noise(0.05, 0.07, 1800);
  }

  denied() {
    this.tone(150, 0.09, 'sawtooth', 0.15, 110, 0, 600);
    this.tone(120, 0.11, 'sawtooth', 0.15, 90, 0.08, 600);
  }

  lock() {
    this.tone(175, 0.085, 'triangle', 0.24, 68);
    this.tone(95, 0.09, 'sine', 0.22, 46);
    this.noise(0.055, 0.12, 900);
  }

  hardDrop() {
    this.tone(190, 0.16, 'sine', 0.36, 36);
    this.tone(260, 0.11, 'sawtooth', 0.2, 62, 0, 850);
    this.noise(0.11, 0.24, 620);
    this.noise(0.04, 0.16, 2600, 'highpass');
  }

  lineClear(count, chain = 1) {
    const pitchBoost = Math.pow(1.09, Math.min(chain - 1, 10));
    const root = 330 * pitchBoost;
    const intervals = [1, 1.25, 1.5, 2, 2.5];
    const total = Math.min(count + 2, 5);

    // Impact sub punch
    this.tone(130, 0.22, 'sine', 0.32, 44);
    this.noise(0.14, 0.16, 1600);

    for (let i = 0; i < total; i++) {
      const f = root * intervals[i];
      this.tone(f, 0.24, 'triangle', 0.22, f * 1.03, i * 0.05);
      this.tone(f * 2, 0.16, 'sine', 0.1, f * 2.02, i * 0.05 + 0.015);
    }
  }

  reaction(type) {
    if (type === 'THERMAL_SHOCK') {
      this.tone(160, 0.36, 'sawtooth', 0.3, 34, 0, 950);
      this.tone(95, 0.38, 'sine', 0.34, 28);
      this.noise(0.32, 0.28, 1300);
      this.noise(0.24, 0.18, 3600, 'highpass', 0.04);
    } else if (type === 'OVERLOAD') {
      this.tone(920, 0.14, 'square', 0.2, 210, 0, 2800);
      this.tone(1240, 0.14, 'sawtooth', 0.18, 340, 0.05, 3200);
      this.tone(680, 0.18, 'square', 0.18, 140, 0.1, 2200);
      this.noise(0.22, 0.22, 4200, 'highpass');
    } else if (type === 'SUPERCONDUCT') {
      const chimes = [987.77, 1318.5, 1567.98, 1975.5];
      chimes.forEach((f, i) => {
        this.tone(f, 0.3, 'sine', 0.18, f * 1.01, i * 0.04);
      });
      this.noise(0.18, 0.18, 5200, 'highpass');
    } else {
      // VOID SINGULARITY
      this.tone(55, 0.24, 'sine', 0.32, 220);
      this.tone(220, 0.32, 'sawtooth', 0.22, 42, 0.14, 900);
      this.tone(440, 0.34, 'triangle', 0.16, 165, 0.08);
      this.noise(0.26, 0.16, 750);
    }
  }

  gravityShift() {
    this.tone(120, 0.3, 'sawtooth', 0.24, 460, 0, 1200);
    this.tone(360, 0.32, 'triangle', 0.22, 95, 0.08);
    this.tone(90, 0.28, 'sine', 0.28, 42, 0.06);
    this.noise(0.26, 0.2, 950);
  }

  bossWarn() {
    this.tone(740, 0.08, 'sine', 0.14, 700);
  }

  bossHit() {
    this.tone(140, 0.16, 'square', 0.22, 48, 0, 900);
    this.tone(85, 0.18, 'sine', 0.26, 36);
    this.noise(0.1, 0.16, 1100);
  }

  bossAttack() {
    this.tone(180, 0.32, 'sawtooth', 0.28, 52, 0, 800);
    this.tone(125, 0.34, 'square', 0.2, 40, 0.07, 650);
    this.noise(0.24, 0.24, 520);
  }

  bossDefeated() {
    const chord = [293.66, 369.99, 440, 587.33, 739.99];
    this.tone(110, 0.45, 'sine', 0.34, 38);
    this.noise(0.32, 0.24, 1400);
    chord.forEach((f, idx) => {
      this.tone(f, 0.48, 'triangle', 0.22, f * 1.02, idx * 0.07);
      this.tone(f * 1.5, 0.36, 'sine', 0.12, f * 1.51, idx * 0.07 + 0.03);
    });
  }

  relicPick() {
    this.tone(523.25, 0.16, 'sine', 0.22, 659.25);
    this.tone(659.25, 0.22, 'triangle', 0.22, 783.99, 0.07);
    this.tone(1046.5, 0.26, 'sine', 0.16, 1174.66, 0.14);
  }

  gameOver() {
    this.tone(280, 0.26, 'sawtooth', 0.22, 185, 0, 900);
    this.tone(185, 0.32, 'sawtooth', 0.22, 120, 0.18, 700);
    this.tone(120, 0.48, 'sine', 0.28, 55, 0.36);
  }
}
