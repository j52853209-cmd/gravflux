import { SoundEngine } from './audio.js';
import { ELEMENTS } from './constants.js';
import { GravFluxEngine } from './engine.js';
import { FXManager } from './particles.js';
import { GameRenderer } from './renderer.js';

const STORAGE_KEY_CAMPAIGN = 'gravflux_best_score_v1';
const STORAGE_KEY_ENDLESS = 'gravflux_best_endless_v1';
const STORAGE_KEY_THEME = 'gravflux_theme_v1';

const els = {
  boardCanvas: document.getElementById('boardCanvas'),
  bossCanvas: document.getElementById('bossCanvas'),
  holdCanvas: document.getElementById('holdCanvas'),
  holdSlotBtn: document.getElementById('holdSlotBtn'),
  queueCanvases: [
    document.getElementById('queueCanvas0'),
    document.getElementById('queueCanvas1'),
    document.getElementById('queueCanvas2')
  ],
  queueEls: [
    document.getElementById('queueEl0'),
    document.getElementById('queueEl1'),
    document.getElementById('queueEl2')
  ],
  scoreVal: document.getElementById('scoreVal'),
  bestVal: document.getElementById('bestVal'),
  stageVal: document.getElementById('stageVal'),
  comboVal: document.getElementById('comboVal'),
  fluxBarFill: document.getElementById('fluxBarFill'),
  fluxVal: document.getElementById('fluxVal'),
  fluxCostLabel: document.getElementById('fluxCostLabel'),
  btnShiftLeft: document.getElementById('btnShiftLeft'),
  btnShiftRight: document.getElementById('btnShiftRight'),
  relicCount: document.getElementById('relicCount'),
  relicList: document.getElementById('relicList'),
  bossStageTag: document.getElementById('bossStageTag'),
  bossTimerBadge: document.getElementById('bossTimerBadge'),
  bossName: document.getElementById('bossName'),
  bossHpFill: document.getElementById('bossHpFill'),
  bossHpText: document.getElementById('bossHpText'),
  bossHazardText: document.getElementById('bossHazardText'),
  bossDmgPopup: document.getElementById('bossDmgPopup'),
  overlayTitle: document.getElementById('overlayTitle'),
  overlayPause: document.getElementById('overlayPause'),
  overlayDraft: document.getElementById('overlayDraft'),
  overlayGameOver: document.getElementById('overlayGameOver'),
  draftCards: document.getElementById('draftCards'),
  goScore: document.getElementById('goScore'),
  goStage: document.getElementById('goStage'),
  goLines: document.getElementById('goLines'),
  goCombo: document.getElementById('goCombo'),
  btnStart: document.getElementById('btnStart'),
  btnResume: document.getElementById('btnResume'),
  btnRestartPause: document.getElementById('btnRestartPause'),
  btnRetry: document.getElementById('btnRetry'),
  btnMute: document.getElementById('btnMute'),
  btnBgm: document.getElementById('btnBgm'),
  btnPause: document.getElementById('btnPause'),
  themeSelect: document.getElementById('themeSelect'),
  mBossName: document.getElementById('mBossName'),
  mBossTimer: document.getElementById('mBossTimer'),
  mBossHpFill: document.getElementById('mBossHpFill'),
  mFluxText: document.getElementById('mFluxText'),
  mFluxFill: document.getElementById('mFluxFill'),
  mNextCanvas: document.getElementById('mNextCanvas'),
  mNextSlotBtn: document.getElementById('mNextSlotBtn')
};

let selectedMode = 'campaign';
const bestScores = {
  campaign: Number(localStorage.getItem(STORAGE_KEY_CAMPAIGN) || 0),
  endless: Number(localStorage.getItem(STORAGE_KEY_ENDLESS) || 0)
};
els.bestVal.textContent = bestScores.campaign.toLocaleString();

let bossPopupTimeout = null;

const sound = new SoundEngine();
const fx = new FXManager();
const renderer = new GameRenderer(els.boardCanvas, els.bossCanvas);

const engine = new GravFluxEngine(sound, fx, {
  onStateChange: syncUI,
  onBossDamaged: (amount, color) => {
    els.bossDmgPopup.textContent = `-${amount}`;
    els.bossDmgPopup.style.color = color;
    els.bossDmgPopup.classList.add('show');
    clearTimeout(bossPopupTimeout);
    bossPopupTimeout = setTimeout(() => {
      els.bossDmgPopup.classList.remove('show');
    }, 420);
  },
  onRelicDraft: (options) => {
    renderRelicDraft(options);
  },
  onGameOver: (stats) => {
    els.goScore.textContent = stats.score.toLocaleString();
    els.goStage.textContent = String(stats.stage);
    els.goLines.textContent = String(stats.lines);
    els.goCombo.textContent = `x${stats.maxCombo}`;
  }
});

function renderRelicDraft(options) {
  els.draftCards.innerHTML = '';
  options.forEach((relic) => {
    const btn = document.createElement('button');
    btn.className = 'draft-card';
    btn.innerHTML = `
      <div class="draft-card-head">
        <strong style="color:${relic.accent}">${relic.name}</strong>
        <span class="draft-tag" style="color:${relic.accent}">${relic.tag}</span>
      </div>
      <p>${relic.desc}</p>
    `;
    btn.addEventListener('click', () => {
      engine.selectRelic(relic.id);
    });
    els.draftCards.appendChild(btn);
  });
}

function syncUI(eng) {
  const modeKey = eng.mode === 'endless' ? 'endless' : 'campaign';
  if (eng.score > bestScores[modeKey]) {
    bestScores[modeKey] = eng.score;
    localStorage.setItem(
      modeKey === 'endless' ? STORAGE_KEY_ENDLESS : STORAGE_KEY_CAMPAIGN,
      String(bestScores[modeKey])
    );
  }

  els.scoreVal.textContent = eng.score.toLocaleString();
  els.bestVal.textContent = bestScores[modeKey].toLocaleString();
  els.stageVal.textContent = eng.mode === 'endless' ? `LV ${eng.stage}` : String(eng.stage);
  els.comboVal.textContent = `x${eng.combo}`;

  const cost = eng.getShiftCost();
  const fluxPct = Math.round((eng.shiftEnergy / eng.maxShiftEnergy) * 100);
  els.fluxBarFill.style.width = `${fluxPct}%`;
  els.fluxVal.textContent = `${Math.round(eng.shiftEnergy)} / ${eng.maxShiftEnergy}`;
  els.mFluxFill.style.width = `${fluxPct}%`;
  els.mFluxText.textContent = `${Math.round(eng.shiftEnergy)}/${eng.maxShiftEnergy}`;
  els.fluxCostLabel.textContent = `COST ${cost}`;
  const canShift = eng.state === 'PLAYING' && eng.shiftEnergy >= cost;
  els.btnShiftLeft.disabled = !canShift;
  els.btnShiftRight.disabled = !canShift;

  // Boss / Endless Core HUD
  if (eng.mode === 'endless') {
    els.bossStageTag.textContent = 'ENDLESS SURVIVAL';
    els.bossName.textContent = 'FLUX REACTOR';
    els.bossName.style.color = '#6ce5f5';
    const progress = ((eng.linesCleared % 12) / 12) * 100;
    els.bossHpFill.style.width = `${Math.max(8, progress)}%`;
    els.bossHpText.textContent = `${eng.linesCleared} LINES CLEARED`;
    els.bossHazardText.textContent = `Next Relic @ ${eng.endlessNextDraftLines}L`;
    els.bossTimerBadge.textContent = `SPD ${eng.stage}x`;
    els.mBossName.textContent = 'FLUX REACTOR';
    els.mBossName.style.color = '#6ce5f5';
    els.mBossHpFill.style.width = `${Math.max(8, progress)}%`;
    els.mBossTimer.textContent = `SPD ${eng.stage}x`;
  } else if (eng.boss) {
    els.bossStageTag.textContent = eng.boss.title.toUpperCase();
    els.bossName.textContent = eng.boss.name;
    els.bossName.style.color = eng.boss.accent;
    const hpPct = Math.max(0, (eng.boss.hp / eng.boss.maxHp) * 100);
    els.bossHpFill.style.width = `${hpPct}%`;
    els.bossHpText.textContent = `${eng.boss.hp} / ${eng.boss.maxHp} HP`;
    els.bossHazardText.textContent = eng.boss.hazardLabel.split('(')[0].trim();
    els.mBossName.textContent = eng.boss.name;
    els.mBossName.style.color = eng.boss.accent;
    els.mBossHpFill.style.width = `${hpPct}%`;
  }

  // Hold & Queue previews
  renderer.drawMiniPiece(els.holdCanvas, eng.holdPiece);
  if (eng.queue[0]) {
    renderer.drawMiniPiece(els.mNextCanvas, eng.queue[0]);
  }
  eng.queue.forEach((piece, idx) => {
    if (els.queueCanvases[idx]) {
      renderer.drawMiniPiece(els.queueCanvases[idx], piece);
      const pal = ELEMENTS[piece.element] || ELEMENTS.CORE;
      els.queueEls[idx].textContent = pal.name.toUpperCase();
      els.queueEls[idx].style.color = pal.light;
    }
  });

  // Active Relics
  els.relicCount.textContent = String(eng.relics.length);
  if (eng.relics.length === 0) {
    els.relicList.innerHTML = '<span class="empty-note">Defeat a Sentinel Boss to draft a Relic.</span>';
  } else {
    els.relicList.innerHTML = eng.relics
      .map(
        (r) =>
          `<span class="relic-pill" title="${r.desc}" style="border-color:${r.accent}66;color:${r.accent}">${r.name}</span>`
      )
      .join('');
  }

  // Sync dynamic BGM intensity with Stage & Combo
  sound.setBgmIntensity(eng.stage + (eng.combo >= 3 ? 1 : 0));
  if (eng.state === 'GAME_OVER') {
    sound.stopBgmLoop();
  }

  // Overlays
  els.overlayTitle.classList.toggle('visible', eng.state === 'TITLE');
  els.overlayPause.classList.toggle('visible', eng.state === 'PAUSED');
  els.overlayDraft.classList.toggle('visible', eng.state === 'RELIC_DRAFT');
  els.overlayGameOver.classList.toggle('visible', eng.state === 'GAME_OVER');
}

// Theme init & switcher
function applyTheme(themeId) {
  document.body.dataset.theme = themeId;
  renderer.setTheme(themeId);
  els.themeSelect.value = themeId;
  localStorage.setItem(STORAGE_KEY_THEME, themeId);
}
applyTheme(localStorage.getItem(STORAGE_KEY_THEME) || 'obsidian');
els.themeSelect.addEventListener('change', (e) => {
  applyTheme(e.target.value);
  sound.uiClick();
});

// Mode selector buttons
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedMode = btn.dataset.mode;
    sound.uiClick();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

// Button listeners
els.btnStart.addEventListener('click', () => {
  sound.startBgmLoop();
  engine.startNewGame(selectedMode);
});
els.btnResume.addEventListener('click', () => {
  sound.startBgmLoop();
  engine.togglePause();
});
els.btnRestartPause.addEventListener('click', () => {
  sound.startBgmLoop();
  engine.startNewGame(selectedMode);
});
els.btnRetry.addEventListener('click', () => {
  sound.startBgmLoop();
  engine.startNewGame(selectedMode);
});
els.btnPause.addEventListener('click', () => {
  sound.uiClick();
  engine.togglePause();
  if (engine.state === 'PAUSED') sound.stopBgmLoop();
  else if (engine.state === 'PLAYING') sound.startBgmLoop();
});
els.btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  els.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
});
els.btnBgm.addEventListener('click', () => {
  const on = sound.toggleBgm();
  els.btnBgm.textContent = on ? 'BGM ON' : 'BGM OFF';
});
els.btnShiftLeft.addEventListener('click', () => engine.triggerGravityShift(-1));
els.btnShiftRight.addEventListener('click', () => engine.triggerGravityShift(1));
els.holdSlotBtn.addEventListener('click', () => engine.holdCurrentPiece());
els.mNextSlotBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  engine.selectQueueSlot(0);
});

// Unlock Web Audio reliably on first mobile touch / pointer gesture
function handleFirstAudioUnlock() {
  sound.unlock();
  if (engine.state === 'PLAYING' && sound.bgmEnabled && !sound.muted) {
    sound.startBgmLoop();
  }
}
window.addEventListener('touchstart', handleFirstAudioUnlock, { passive: true });
window.addEventListener('pointerdown', handleFirstAudioUnlock, { passive: true });

// Touch pad bindings (pointerdown for zero mobile tap delay)
document.querySelectorAll('.touch-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    const act = btn.dataset.touch;
    if (act === 'left') engine.moveHorizontal(-1);
    else if (act === 'right') engine.moveHorizontal(1);
    else if (act === 'down') engine.stepDown();
    else if (act === 'rotate') engine.rotate(1);
    else if (act === 'drop') engine.hardDrop();
    else if (act === 'hold') engine.holdCurrentPiece();
    else if (act === 'shiftL') engine.triggerGravityShift(-1);
    else if (act === 'shiftR') engine.triggerGravityShift(1);
  });
});

document.querySelectorAll('.queue-slot').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.slot);
    engine.selectQueueSlot(idx);
  });
});

// Responsive DAS/ARR Keyboard Handler
const inputState = {
  left: false,
  right: false,
  dasTimer: 0,
  arrTimer: 0,
  activeDir: 0
};
const DAS_DELAY = 0.14;
const ARR_RATE = 0.045;

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    els.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
    return;
  }

  if (e.code === 'KeyB') {
    const on = sound.toggleBgm();
    els.btnBgm.textContent = on ? 'BGM ON' : 'BGM OFF';
    return;
  }

  if (e.code === 'KeyP' || e.code === 'Escape') {
    engine.togglePause();
    if (engine.state === 'PAUSED') sound.stopBgmLoop();
    else if (engine.state === 'PLAYING') sound.startBgmLoop();
    return;
  }

  if (engine.state === 'TITLE' && (e.code === 'Enter' || e.code === 'Space')) {
    sound.startBgmLoop();
    engine.startNewGame(selectedMode);
    return;
  }

  if (engine.state !== 'PLAYING') return;

  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    if (!inputState.left) {
      inputState.left = true;
      inputState.activeDir = -1;
      inputState.dasTimer = 0;
      inputState.arrTimer = 0;
      engine.moveHorizontal(-1);
    }
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    if (!inputState.right) {
      inputState.right = true;
      inputState.activeDir = 1;
      inputState.dasTimer = 0;
      inputState.arrTimer = 0;
      engine.moveHorizontal(1);
    }
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    engine.softDropping = true;
  } else if (e.code === 'ArrowUp' || e.code === 'KeyX') {
    engine.rotate(1);
  } else if (e.code === 'KeyZ') {
    engine.rotate(-1);
  } else if (e.code === 'Space') {
    if (!e.repeat) engine.hardDrop();
  } else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (!e.repeat) engine.holdCurrentPiece();
  } else if (e.code === 'KeyQ') {
    if (!e.repeat) engine.triggerGravityShift(-1);
  } else if (e.code === 'KeyE') {
    if (!e.repeat) engine.triggerGravityShift(1);
  } else if (e.code === 'Digit1') {
    if (!e.repeat) engine.selectQueueSlot(0);
  } else if (e.code === 'Digit2') {
    if (!e.repeat) engine.selectQueueSlot(1);
  } else if (e.code === 'Digit3') {
    if (!e.repeat) engine.selectQueueSlot(2);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    inputState.left = false;
    inputState.activeDir = inputState.right ? 1 : 0;
    inputState.dasTimer = 0;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    inputState.right = false;
    inputState.activeDir = inputState.left ? -1 : 0;
    inputState.dasTimer = 0;
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    engine.softDropping = false;
  }
});

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (engine.state === 'PLAYING' && inputState.activeDir !== 0) {
    inputState.dasTimer += dt;
    if (inputState.dasTimer >= DAS_DELAY) {
      inputState.arrTimer += dt;
      while (inputState.arrTimer >= ARR_RATE) {
        inputState.arrTimer -= ARR_RATE;
        engine.moveHorizontal(inputState.activeDir);
      }
    }
  }

  engine.update(dt);
  renderer.render(engine, dt);

  if (engine.boss && engine.state === 'PLAYING') {
    const tStr = `${Math.max(0, engine.boss.attackTimer).toFixed(1)}s`;
    els.bossTimerBadge.textContent = tStr;
    els.mBossTimer.textContent = tStr;
  }

  requestAnimationFrame(loop);
}

syncUI(engine);
requestAnimationFrame(loop);

