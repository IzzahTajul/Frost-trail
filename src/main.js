import {
  FrostGame,
  GRID_SIZE,
  DASH_DURATION,
  DASH_COOLDOWN,
  MAX_STAGE,
  MAX_LIVES,
  MONSTER_UNLOCK_LIVES,
  MONSTER_UNLOCK_TOTAL_SCORE,
  MONSTER_UNLOCK_STAGE_SCORE,
  STAGE_ROSTERS,
  getStageTitle,
} from './gameLogic.js';
import { FrostScene3D, FOX_PALETTES, FOX_PALETTE_ORDER } from './scene3D.js';
import { setupInput } from './input.js';
import { SoundFX } from './audio.js';

const canvas = document.getElementById('game-canvas');
const auroraCanvas = document.getElementById('aurora-canvas');
const snowLayer = document.getElementById('snow-layer');
const hud = document.getElementById('hud');
const startOverlay = document.getElementById('start-overlay');
const endOverlay = document.getElementById('end-overlay');
const scoreVal = document.getElementById('score-val');
const bestVal = document.getElementById('best-val');
const stageVal = document.getElementById('stage-val');
const stageTitleVal = document.getElementById('stage-title-val');
const targetVal = document.getElementById('target-val');
const freezeVal = document.getElementById('freeze-val');
const timeVal = document.getElementById('time-val');
const livesVal = document.getElementById('lives-val');
const spritesVal = document.getElementById('sprites-val');
const spriteDotsEl = document.getElementById('sprite-dots');
const chronoHud = document.getElementById('chrono-hud');
const orbHud = document.getElementById('orb-hud');
const dashBox = document.getElementById('dash-box');
const dashVal = document.getElementById('dash-val');
const dashBar = document.getElementById('dash-bar');
const dashBtn = document.getElementById('dash-btn');
const progressBar = document.getElementById('progress-bar');
const superFoxHud = document.getElementById('super-fox-hud');
const stageBriefing = document.getElementById('stage-briefing');
const briefingTitle = document.getElementById('briefing-title');
const briefingPills = document.getElementById('briefing-pills');
const floatingMsg = document.getElementById('floating-msg');
const endTitle = document.getElementById('end-title');
const endStats = document.getElementById('end-stats');
const restartBtn = document.getElementById('restart-btn');
const restartS1Btn = document.getElementById('restart-s1-btn');
const stageClearBanner = document.getElementById('stage-clear-banner');
const stageClearCard = stageClearBanner.querySelector('.stage-clear-card');
const stageClearRank = document.getElementById('stage-clear-rank');
const stageClearStars = document.getElementById('stage-clear-stars');
const stageClearTitle = document.getElementById('stage-clear-title');
const stageClearSubtitle = document.getElementById('stage-clear-subtitle');
const stageClearBonus = document.getElementById('stage-clear-bonus');
const stageClearNext = document.getElementById('stage-clear-next');
const stageClearPickups = document.getElementById('stage-clear-pickups');
const victoryOverlay = document.getElementById('victory-overlay');
const victoryFxCanvas = document.getElementById('victory-fx-canvas');
const victoryPanel = document.getElementById('victory-panel');
const victoryBadge = document.getElementById('victory-badge');
const victoryTitle = document.getElementById('victory-title');
const victoryStars = document.getElementById('victory-stars');
const victoryStarsSub = document.getElementById('victory-stars-sub');
const victoryFinalScore = document.getElementById('victory-final-score');
const victoryNewBest = document.getElementById('victory-new-best');
const victoryTimeBonus = document.getElementById('victory-time-bonus');
const victoryLivesText = document.getElementById('victory-lives-text');
const victoryLivesHearts = document.getElementById('victory-lives-hearts');
const victoryClearBonus = document.getElementById('victory-clear-bonus');
const victoryStats = document.getElementById('victory-stats');
const victoryHint = document.getElementById('victory-hint');
const victoryRetryS5Btn = document.getElementById('victory-retry-s5-btn');
const victoryRestartBtn = document.getElementById('victory-restart-btn');
const victoryMenuBtn = document.getElementById('victory-menu-btn');
const intelBtn = document.getElementById('intel-btn');
const startIntelBtn = document.getElementById('start-intel-btn');
const intelModal = document.getElementById('intel-modal');
const intelCloseBtn = document.getElementById('intel-close-btn');
const intelStageTbody = document.getElementById('intel-stage-tbody');
const muteBtn = document.getElementById('mute-btn');
const damageFlashEl = document.getElementById('damage-flash');
const foxSwatchRow = document.getElementById('fox-swatches');
const foxSwatchHint = document.getElementById('fox-swatch-hint');
const stageClearFoxBadge = document.getElementById('stage-clear-fox-badge');
const victoryFoxBadge = document.getElementById('victory-fox-badge');
const playerNameInput = document.getElementById('player-name-input');
const victoryPlayerName = document.getElementById('victory-player-name');
const pauseBtn = document.getElementById('pause-btn');
const pauseOverlay = document.getElementById('pause-overlay');
const pauseStagePill = document.getElementById('pause-stage-pill');
const pauseLivesHearts = document.getElementById('pause-lives-hearts');
const pauseLivesCount = document.getElementById('pause-lives-count');
const pauseTerritory = document.getElementById('pause-territory');
const pauseTime = document.getElementById('pause-time');
const pauseScore = document.getElementById('pause-score');
const pauseBest = document.getElementById('pause-best');
const pauseSprites = document.getElementById('pause-sprites');
const pauseChrono = document.getElementById('pause-chrono');
const pauseOrb = document.getElementById('pause-orb');
const resumeBtn = document.getElementById('resume-btn');
const restartStageBtn = document.getElementById('restart-stage-btn');
const mainMenuBtn = document.getElementById('main-menu-btn');

// Mobile browsers report 100vh as the height WITHOUT their toolbars, so the bottom of the game is
// hidden behind them. Track the real visible height in a CSS variable (applied on touch devices only).
function updateAppHeight() {
  document.documentElement.style.setProperty('--app-h', `${window.innerHeight}px`);
}
updateAppHeight();

const game = new FrostGame();
const view = new FrostScene3D(canvas);
const sfx = new SoundFX();

// Strictly URL-gated Admin / Developer Debug Mode (disabled for GamePix release)
const params = new URLSearchParams(window.location.search);
const IS_ADMIN_DEV = false;

// ---------------------------------------------------------------------------
// Unlockable fox colour palettes
// Progress lives in localStorage, always wrapped in try/catch so sandboxed iframes
// (e.g. GamePix) that block storage never throw. With ?dev=1 every coat is available for
// preview and nothing is written to storage.
// ---------------------------------------------------------------------------
const PALETTE_STORAGE_KEY = 'frost_trail_fox_palettes_v1';
const EMBER_UNLOCK_BEST_SCORE = 50000;
const AMETHYST_UNLOCK_STARS = 9;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (_) { }
}

const PLAYER_NAME_STORAGE_KEY = 'frostTrailPlayerName';
const DEFAULT_PLAYER_NAME = 'FROST FOX';

function normalizePlayerName(raw) {
  const cleaned = String(raw || '').trim().slice(0, 16).toUpperCase();
  return cleaned || DEFAULT_PLAYER_NAME;
}

function loadPlayerName() {
  try {
    const saved = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().slice(0, 16).toUpperCase();
    }
  } catch (_) { }
  return '';
}

function savePlayerName(raw) {
  try {
    const trimmed = String(raw || '').trim().slice(0, 16).toUpperCase();
    if (trimmed) {
      window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(PLAYER_NAME_STORAGE_KEY);
    }
  } catch (_) { }
}

function syncPlayerName() {
  const raw = playerNameInput ? playerNameInput.value : loadPlayerName();
  const displayName = normalizePlayerName(raw);
  if (victoryPlayerName) {
    victoryPlayerName.textContent = displayName;
  }
  return displayName;
}

if (playerNameInput) {
  const initialName = loadPlayerName();
  if (initialName) {
    playerNameInput.value = initialName;
  }
  const onNameChanged = () => {
    savePlayerName(playerNameInput.value);
    syncPlayerName();
  };
  playerNameInput.addEventListener('input', onNameChanged);
  playerNameInput.addEventListener('change', onNameChanged);
  playerNameInput.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  playerNameInput.addEventListener('pointerdown', (e) => e.stopPropagation());
}
syncPlayerName();

function loadPaletteState() {
  const state = {
    unlocked: ['frost'],
    selected: 'frost',
    bestStars: {},
    stage2Cleared: false,
    grandVictory: false,
  };
  try {
    const raw = readStorage(PALETTE_STORAGE_KEY);
    if (!raw) return state;
    const data = JSON.parse(raw);
    if (Array.isArray(data.unlocked)) {
      data.unlocked.forEach((id) => {
        if (FOX_PALETTES[id] && !state.unlocked.includes(id)) state.unlocked.push(id);
      });
    }
    if (data.bestStars && typeof data.bestStars === 'object') {
      for (let s = 1; s <= 6; s++) {
        const v = Math.floor(Number(data.bestStars[s]) || 0);
        if (v > 0) state.bestStars[s] = Math.min(3, v);
      }
    }
    state.stage2Cleared = data.stage2Cleared === true;
    state.grandVictory = data.grandVictory === true;
    if (FOX_PALETTES[data.selected] && state.unlocked.includes(data.selected)) {
      state.selected = data.selected;
    }
  } catch (_) { }
  return state;
}

const paletteState = loadPaletteState();

function savePaletteState() {
  if (IS_ADMIN_DEV) return;
  writeStorage(PALETTE_STORAGE_KEY, JSON.stringify(paletteState));
}

function totalBestStars() {
  return Object.values(paletteState.bestStars).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

function isPaletteUnlocked(id) {
  return id === 'frost' || IS_ADMIN_DEV || paletteState.unlocked.includes(id);
}

function paletteConditionMet(id) {
  switch (id) {
    case 'ember':
      return game.bestScore >= EMBER_UNLOCK_BEST_SCORE || paletteState.stage2Cleared;
    case 'amethyst':
      return totalBestStars() >= AMETHYST_UNLOCK_STARS;
    case 'celestial':
      return paletteState.grandVictory;
    default:
      return true;
  }
}

function paletteHint(id) {
  switch (id) {
    case 'ember':
      return `Unlock: best score ${EMBER_UNLOCK_BEST_SCORE.toLocaleString()} or clear Stage 02`;
    case 'amethyst':
      return `Unlock: earn ${AMETHYST_UNLOCK_STARS} total stars (${Math.min(totalBestStars(), AMETHYST_UNLOCK_STARS)}/${AMETHYST_UNLOCK_STARS})`;
    case 'celestial':
      return 'Unlock: conquer Stage 06 (Grand Victory)';
    default:
      return 'Default coat';
  }
}

let swatchHintTimer = 0;
function showSwatchHint(text) {
  if (!foxSwatchHint) return;
  foxSwatchHint.textContent = text;
  foxSwatchHint.classList.add('show');
  clearTimeout(swatchHintTimer);
  swatchHintTimer = setTimeout(() => foxSwatchHint.classList.remove('show'), 2600);
}

function renderFoxSwatches() {
  if (!foxSwatchRow) return;
  foxSwatchRow.querySelectorAll('.fox-swatch').forEach((btn) => {
    const id = btn.dataset.palette;
    const unlocked = isPaletteUnlocked(id);
    const selected = unlocked && id === paletteState.selected;
    btn.classList.toggle('locked', !unlocked);
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-pressed', String(selected));
    btn.setAttribute('aria-label', `${FOX_PALETTES[id].name}${unlocked ? '' : ' (locked)'}`);
    btn.title = unlocked ? FOX_PALETTES[id].name : paletteHint(id);
  });
}

function buildFoxSwatches() {
  if (!foxSwatchRow) return;
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  FOX_PALETTE_ORDER.forEach((id) => {
    const palette = FOX_PALETTES[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fox-swatch';
    btn.dataset.palette = id;
    btn.style.setProperty('--sw-a', hex(palette.swatch[0]));
    btn.style.setProperty('--sw-b', hex(palette.swatch[1]));
    const lock = document.createElement('span');
    lock.className = 'fox-swatch-lock';
    lock.setAttribute('aria-hidden', 'true');
    lock.textContent = '\u{1F512}';
    btn.appendChild(lock);
    btn.addEventListener('click', () => {
      if (isPaletteUnlocked(id)) {
        paletteState.selected = id;
        savePaletteState();
        view.applyFoxPalette(id);
        renderFoxSwatches();
        showSwatchHint(`${palette.name} selected`);
      } else {
        showSwatchHint(`\u{1F512} ${paletteHint(id)}`);
      }
      btn.blur();
    });
    foxSwatchRow.appendChild(btn);
  });
  renderFoxSwatches();
}

// Re-applies the chosen coat; called whenever a run or stage starts or resets.
function applySelectedPalette() {
  const id = isPaletteUnlocked(paletteState.selected) ? paletteState.selected : 'frost';
  view.applyFoxPalette(id);
}

// Unlocks every palette whose condition is now met and returns the newly unlocked ids.
function evaluatePaletteUnlocks() {
  const newly = [];
  FOX_PALETTE_ORDER.forEach((id) => {
    if (!paletteState.unlocked.includes(id) && paletteConditionMet(id)) {
      paletteState.unlocked.push(id);
      newly.push(id);
    }
  });
  if (newly.length) savePaletteState();
  renderFoxSwatches();
  return newly;
}

function recordPaletteProgress({ clearedStage = 0, stageStars = null, grandVictory = false } = {}) {
  let changed = false;
  if (stageStars) {
    for (let s = 1; s <= 6; s++) {
      const v = Math.min(3, Math.floor(Number(stageStars[s]) || 0));
      if (v > (paletteState.bestStars[s] || 0)) {
        paletteState.bestStars[s] = v;
        changed = true;
      }
    }
  }
  if (clearedStage >= 2 && !paletteState.stage2Cleared) {
    paletteState.stage2Cleared = true;
    changed = true;
  }
  if (grandVictory && !paletteState.grandVictory) {
    paletteState.grandVictory = true;
    changed = true;
  }
  if (changed) savePaletteState();
  return evaluatePaletteUnlocks();
}

function setFoxUnlockBadge(el, newlyUnlocked) {
  if (!el) return;
  if (!newlyUnlocked.length) {
    el.classList.add('hidden');
    el.replaceChildren();
    return;
  }
  const title = document.createElement('span');
  title.className = 'fox-badge-title';
  title.textContent = 'NEW FOX COLOR UNLOCKED!';
  const names = document.createElement('span');
  names.className = 'fox-badge-names';
  names.textContent = newlyUnlocked.map((id) => FOX_PALETTES[id].name).join(' \u00b7 ');
  el.replaceChildren(title, names);
  el.classList.remove('hidden');
}

// Gentle red/amber vignette when a heart is lost (CSS animation, ~0.45s).
function triggerDamageFlash() {
  if (!damageFlashEl) return;
  damageFlashEl.classList.remove('active');
  void damageFlashEl.offsetWidth;
  damageFlashEl.classList.add('active');
}

buildFoxSwatches();
evaluatePaletteUnlocks();
applySelectedPalette();

// Create / resume the AudioContext silently on the first touch, click or key press so sound
// works on mobile Chrome and Safari. The HUD mute toggle is respected inside SoundFX.
sfx.installAutoUnlock(() => startAmbienceIfEligible());

// 3-Layer 60 FPS Pillarbox Side-Margin Snowfall (> 16:9 Viewports Only)
// Pre-rendered offscreen crystal & bokeh sprites keep rendering silky-smooth at 60 FPS
function createCrystalSprite(variant = 0) {
  const size = 64;
  const half = size / 2;
  const armLen = 22;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');

  g.translate(half, half);
  g.strokeStyle = 'rgba(215, 242, 255, 0.75)';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.shadowBlur = 6;
  g.shadowColor = 'rgba(186, 230, 253, 0.6)';

  // Central crystalline hexagon glint
  g.lineWidth = 1.25;
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const hx = Math.cos(a) * (variant === 1 ? 4.5 : 3.2);
    const hy = Math.sin(a) * (variant === 1 ? 4.5 : 3.2);
    if (k === 0) g.moveTo(hx, hy);
    else g.lineTo(hx, hy);
  }
  g.closePath();
  g.stroke();

  // 6 multi-branched filigree arms with side-chevrons
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k * Math.PI) / 3);

    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -armLen);
    g.stroke();

    // Inner & outer side-chevron branches
    const tiers = variant === 0
      ? [
        { y: -armLen * 0.42, len: 6.4, ang: 0.78 },
        { y: -armLen * 0.72, len: 4.8, ang: 0.72 },
      ]
      : variant === 1
        ? [
          { y: -armLen * 0.36, len: 7.0, ang: 0.82 },
          { y: -armLen * 0.64, len: 5.5, ang: 0.76 },
          { y: -armLen * 0.84, len: 3.4, ang: 0.68 },
        ]
        : [
          { y: -armLen * 0.48, len: 6.8, ang: 0.74 },
          { y: -armLen * 0.76, len: 4.4, ang: 0.68 },
        ];

    g.lineWidth = 1.15;
    for (const tier of tiers) {
      const dx = Math.sin(tier.ang) * tier.len;
      const dy = Math.cos(tier.ang) * tier.len;
      g.beginPath();
      g.moveTo(0, tier.y);
      g.lineTo(-dx, tier.y - dy);
      g.moveTo(0, tier.y);
      g.lineTo(dx, tier.y - dy);
      g.stroke();
    }
    g.restore();
  }
  return off;
}

function createBokehSprite() {
  const size = 40;
  const half = size / 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
  grad.addColorStop(0.52, 'rgba(224, 242, 254, 0.16)');
  grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half, 0, Math.PI * 2);
  g.fill();
  return off;
}

function createFullScreenSnow(container) {
  if (!container) {
    return { resize() { }, update() { } };
  }

  const crystalSprites = [createCrystalSprite(0), createCrystalSprite(1), createCrystalSprite(2)];
  const bokehSprite = createBokehSprite();
  const dustColors = ['#ffffff', '#bae6fd'];

  const particles = [];
  // 1. 6-Pointed Crystalline Filigree Snowflakes (~25% -> 19 particles, 10px-22px radius)
  for (let i = 0; i < 19; i++) {
    particles.push({
      kind: 'crystal',
      sprite: crystalSprites[i % crystalSprites.length],
      xRatio: Math.random(),
      y: Math.random(),
      r: 10 + Math.random() * 12,
      opacity: 0.56 + Math.random() * 0.34,
      vy: 16 + Math.random() * 20,
      swayAmp: 10 + Math.random() * 16,
      swayFreq: 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.45),
    });
  }
  // 2. Soft Out-of-Focus Bokeh Snow Orbs (~35% -> 27 particles, 4px-10px radius)
  for (let i = 0; i < 27; i++) {
    particles.push({
      kind: 'bokeh',
      xRatio: Math.random(),
      y: Math.random(),
      r: 4 + Math.random() * 6,
      opacity: 0.55 + Math.random() * 0.35,
      vy: 12 + Math.random() * 18,
      swayAmp: 8 + Math.random() * 14,
      swayFreq: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    });
  }
  // 3. Twinkling Frost Stardust (~40% -> 30 particles, 1px-2.5px specks)
  for (let i = 0; i < 30; i++) {
    particles.push({
      kind: 'dust',
      xRatio: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 1.5,
      opacity: 0.32 + Math.random() * 0.52,
      vy: 22 + Math.random() * 28,
      swayAmp: 6 + Math.random() * 12,
      swayFreq: 0.7 + Math.random() * 0.85,
      twinkleFreq: 2.2 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      color: dustColors[i % dustColors.length],
    });
  }

  const c = document.createElement('canvas');
  container.replaceChildren(c);
  const ctx = c.getContext('2d');
  let w = 0;
  let h = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = container.clientWidth || window.innerWidth;
    h = container.clientHeight || window.innerHeight;
    if (w < 4 || h < 4) {
      c.width = 0;
      c.height = 0;
      return;
    }
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt, elapsedTime) {
    if (w < 4 || h < 4) return;
    ctx.clearRect(0, 0, w, h);

    for (const p of particles) {
      p.y += (p.vy * dt) / h;
      if (p.y > 1.06) {
        p.y = -0.06;
        p.xRatio = Math.random();
      }
      const drawX = p.xRatio * w + Math.sin(elapsedTime * p.swayFreq + p.phase) * p.swayAmp;
      const drawY = p.y * h;

      if (p.kind === 'crystal') {
        p.rotation += p.rotSpeed * dt;
        const drawSize = p.r * 2.4;
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(drawX, drawY);
        ctx.rotate(p.rotation);
        ctx.drawImage(p.sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.restore();
      } else if (p.kind === 'bokeh') {
        const drawSize = p.r * 2.6;
        ctx.globalAlpha = p.opacity;
        ctx.drawImage(bokehSprite, drawX - drawSize / 2, drawY - drawSize / 2, drawSize, drawSize);
      } else {
        const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedTime * p.twinkleFreq + p.phase));
        ctx.globalAlpha = p.opacity * twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  resize();
  return { resize, update };
}

const fullScreenSnow = createFullScreenSnow(snowLayer);

// Procedural 2D Winding S-Curve Northern-Lights Aurora Ribbons & Starfield Canvas (z-index: 0)
const AURORA_THEMES = {
  arctic: {
    skyBase: '#040c1a',
    skyMid: '#061529',
    nebulae: [
      'rgba(14, 116, 144, 0.22)',
      'rgba(45, 212, 191, 0.16)',
      'rgba(56, 189, 248, 0.14)',
    ],
    ribbons: [
      { core: 'rgba(45, 212, 191, 0.18)', upper: 'rgba(56, 189, 248, 0.11)', rim: 'rgba(165, 243, 252, 0.28)' },
      { core: 'rgba(56, 189, 248, 0.14)', upper: 'rgba(45, 212, 191, 0.09)', rim: 'rgba(186, 230, 253, 0.24)' },
      { core: 'rgba(45, 212, 191, 0.15)', upper: 'rgba(56, 189, 248, 0.08)', rim: 'rgba(165, 243, 252, 0.22)' },
    ],
  },
  cobalt: {
    skyBase: '#06091e',
    skyMid: '#0b1033',
    nebulae: [
      'rgba(67, 56, 202, 0.24)',
      'rgba(147, 51, 234, 0.16)',
      'rgba(99, 102, 241, 0.15)',
    ],
    ribbons: [
      { core: 'rgba(99, 102, 241, 0.16)', upper: 'rgba(168, 85, 247, 0.10)', rim: 'rgba(196, 181, 253, 0.24)' },
      { core: 'rgba(168, 85, 247, 0.14)', upper: 'rgba(99, 102, 241, 0.09)', rim: 'rgba(216, 180, 254, 0.22)' },
      { core: 'rgba(99, 102, 241, 0.13)', upper: 'rgba(168, 85, 247, 0.08)', rim: 'rgba(165, 180, 252, 0.20)' },
    ],
  },
  aurora: {
    skyBase: '#041517',
    skyMid: '#062428',
    nebulae: [
      'rgba(16, 185, 129, 0.24)',
      'rgba(45, 212, 191, 0.18)',
      'rgba(6, 182, 212, 0.15)',
    ],
    ribbons: [
      { core: 'rgba(16, 185, 129, 0.20)', upper: 'rgba(45, 212, 191, 0.12)', rim: 'rgba(110, 231, 183, 0.30)' },
      { core: 'rgba(45, 212, 191, 0.16)', upper: 'rgba(16, 185, 129, 0.10)', rim: 'rgba(153, 246, 228, 0.26)' },
      { core: 'rgba(16, 185, 129, 0.17)', upper: 'rgba(45, 212, 191, 0.09)', rim: 'rgba(110, 231, 183, 0.24)' },
    ],
  },
  crimson: {
    skyBase: '#120207',
    skyMid: '#21040d',
    nebulae: [
      'rgba(185, 28, 28, 0.26)',
      'rgba(234, 88, 12, 0.15)',
      'rgba(159, 18, 57, 0.18)',
    ],
    ribbons: [
      { core: 'rgba(220, 38, 38, 0.18)', upper: 'rgba(249, 115, 22, 0.10)', rim: 'rgba(251, 191, 36, 0.24)' },
      { core: 'rgba(249, 115, 22, 0.12)', upper: 'rgba(220, 38, 38, 0.10)', rim: 'rgba(252, 165, 165, 0.22)' },
      { core: 'rgba(220, 38, 38, 0.16)', upper: 'rgba(249, 115, 22, 0.08)', rim: 'rgba(251, 191, 36, 0.20)' },
    ],
  },
};

function getAuroraKey(stageNum) {
  if (stageNum >= 6) return 'crimson';
  if (stageNum === 5) return 'aurora';
  if (stageNum >= 3) return 'cobalt';
  return 'arctic';
}

function createAuroraSky(canvasEl) {
  if (!canvasEl) {
    return { setStage() { }, resize() { }, update() { } };
  }
  const ctx = canvasEl.getContext('2d');
  // Reusable offscreen buffer for single-pass blur(12px) aurora compositing (locked 60 FPS)
  const auroraBuf = document.createElement('canvas');
  const bctx = auroraBuf.getContext('2d');

  let w = 0;
  let h = 0;
  let currentKey = 'arctic';
  let palette = AURORA_THEMES.arctic;

  const stars = Array.from({ length: 118 }, (_, i) => ({
    x: Math.random(),
    y: Math.random() * 0.92,
    r: 0.45 + Math.random() * 0.85,
    baseAlpha: 0.35 + Math.random() * 0.6,
    speed: 1.3 + Math.random() * 2.5,
    phase: Math.random() * Math.PI * 2,
    tint: i % 4 === 0 ? '#bae6fd' : i % 7 === 0 ? '#fef08a' : '#ffffff',
  }));

  // 3 meandering S-curve aurora ribbons sweeping across the upper 65% of the sky
  const ribbonSpecs = [
    {
      yRatio: 0.36,
      slope: -0.11,
      f1: 0.008,
      s1: 0.6,
      a1: 45,
      f2: 0.019,
      s2: 0.4,
      a2: 22,
      hMin: 56,
      hMax: 120,
      tilt: 14,
      phase: 0.3,
    },
    {
      yRatio: 0.50,
      slope: -0.15,
      f1: 0.0068,
      s1: 0.48,
      a1: 38,
      f2: 0.0155,
      s2: 0.34,
      a2: 19,
      hMin: 48,
      hMax: 106,
      tilt: -11,
      phase: 2.15,
    },
    {
      yRatio: 0.23,
      slope: -0.07,
      f1: 0.0094,
      s1: 0.52,
      a1: 30,
      f2: 0.0215,
      s2: 0.44,
      a2: 15,
      hMin: 45,
      hMax: 94,
      tilt: 10,
      phase: 4.1,
    },
  ];

  function resize() {
    // 0.5x internal resolution stretched via CSS for silky diffusion & locked 60 FPS
    w = Math.max(1, Math.floor(window.innerWidth * 0.5));
    h = Math.max(1, Math.floor(window.innerHeight * 0.5));
    canvasEl.width = w;
    canvasEl.height = h;
    auroraBuf.width = w;
    auroraBuf.height = h;
  }

  function setStage(stageNum) {
    const key = getAuroraKey(stageNum);
    if (key === currentKey) return;
    currentKey = key;
    palette = AURORA_THEMES[key];
  }

  function update(elapsedTime) {
    if (w < 4 || h < 4) return;

    // Layer 1: Deep night sky & 3 soft upper-corner nebula clouds
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, palette.skyBase);
    skyGrad.addColorStop(0.68, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyBase);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    const maxDim = Math.max(w, h);
    const nebulaSpots = [
      [w * 0.14, h * 0.16, maxDim * 0.44, palette.nebulae[0]],
      [w * 0.86, h * 0.18, maxDim * 0.46, palette.nebulae[1]],
      [w * 0.5, h * 0.28, maxDim * 0.42, palette.nebulae[2]],
    ];
    for (const [nx, ny, nr, ncol] of nebulaSpots) {
      const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
      ng.addColorStop(0, ncol);
      ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    }

    // Layer 2: 3 meandering S-curve aurora ribbons drawn into offscreen buffer in 4px increments
    bctx.clearRect(0, 0, w, h);
    bctx.save();
    bctx.globalCompositeOperation = 'lighter';
    bctx.lineCap = 'round';
    const hScale = Math.max(0.55, h / 460);

    for (let rIdx = 0; rIdx < ribbonSpecs.length; rIdx++) {
      const rb = ribbonSpecs[rIdx];
      const colors = palette.ribbons[rIdx % palette.ribbons.length];

      for (let x = -12; x <= w + 12; x += 4) {
        const u = Math.max(0, Math.min(1, x / w));
        const edgeFade = Math.pow(Math.sin(u * Math.PI), 0.5);
        if (edgeFade < 0.03) continue;

        const baseY = (rb.yRatio + (u - 0.5) * rb.slope) * h;
        const curveY =
          baseY +
          (Math.sin(x * rb.f1 + elapsedTime * rb.s1 + rb.phase) * rb.a1 +
            Math.cos(x * rb.f2 - elapsedTime * rb.s2 + rb.phase) * rb.a2) *
          hScale;

        const rayMod =
          0.5 +
          0.35 * Math.sin(x * 0.045 + elapsedTime * 1.3 + rb.phase) +
          0.15 * Math.cos(x * 0.017 - elapsedTime * 0.7 + rb.phase * 1.4);
        const rayHeight = (rb.hMin + (rb.hMax - rb.hMin) * Math.max(0, Math.min(1, rayMod))) * hScale;

        const topY = curveY - rayHeight;
        const tiltX = rb.tilt * hScale * (0.75 + 0.35 * Math.sin(x * 0.012 + elapsedTime * 0.45 + rb.phase));

        const grad = bctx.createLinearGradient(x + tiltX, topY, x, curveY + 5);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.42, colors.upper);
        grad.addColorStop(0.84, colors.core);
        grad.addColorStop(0.95, colors.rim);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        bctx.globalAlpha = edgeFade * (0.65 + 0.35 * rayMod);
        bctx.strokeStyle = grad;
        bctx.lineWidth = 6.5;
        bctx.beginPath();
        bctx.moveTo(x + tiltX, topY);
        bctx.lineTo(x, curveY + 4);
        bctx.stroke();
      }
    }
    bctx.restore();

    // Composite smoky blurred aurora curtains onto sky in a single GPU blur pass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = 'blur(12px)';
    ctx.globalAlpha = 1;
    ctx.drawImage(auroraBuf, 0, 0);
    // Subtle tighter core glow so the undulating bottom aurora edge stays luminous
    ctx.filter = 'blur(4px)';
    ctx.globalAlpha = 0.36;
    ctx.drawImage(auroraBuf, 0, 0);
    ctx.restore();

    // Layer 3: Reset filter & blend mode so twinkling stars stay razor-sharp
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';
    for (const st of stars) {
      const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(elapsedTime * st.speed + st.phase));
      ctx.globalAlpha = st.baseAlpha * tw;
      ctx.fillStyle = st.tint;
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  resize();
  return { setStage, resize, update };
}

const auroraSky = createAuroraSky(auroraCanvas);

// Continuous Stage 06 Grand Victory Fireworks & Fluttering Confetti Canvas (Idle = 0 CPU)
function createVictoryFireworks(canvasEl) {
  if (!canvasEl) {
    return { start() { }, stop() { }, resize() { }, update() { } };
  }
  const ctx = canvasEl.getContext('2d');
  const palette = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb7185', '#fef08a'];
  const sparks = [];
  const confetti = [];
  let active = false;
  let w = 0;
  let h = 0;
  let launchTimer = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvasEl.width = Math.round(w * dpr);
    canvasEl.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnFirework(cx, cy) {
    const primary = palette[Math.floor(Math.random() * palette.length)];
    const secondary = palette[Math.floor(Math.random() * palette.length)];
    const count = 28 + Math.floor(Math.random() * 14);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
      const speed = 75 + Math.random() * 185;
      sparks.push({
        x: cx,
        y: cy,
        px: cx,
        py: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.9 + Math.random() * 0.65,
        maxLife: 1.55,
        size: 1.8 + Math.random() * 2.2,
        color: i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? secondary : primary,
      });
    }
  }

  function seedConfetti() {
    confetti.length = 0;
    for (let i = 0; i < 64; i++) {
      confetti.push({
        x: Math.random() * (w || window.innerWidth),
        y: Math.random() * (h || window.innerHeight),
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 4,
        vy: 38 + Math.random() * 56,
        swayAmp: 16 + Math.random() * 26,
        swayFreq: 1.1 + Math.random() * 1.4,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 3.4),
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
      });
    }
  }

  function start() {
    resize();
    active = true;
    sparks.length = 0;
    seedConfetti();
    launchTimer = 0.22;
    spawnFirework(w * 0.2, h * 0.26);
    spawnFirework(w * 0.8, h * 0.24);
    spawnFirework(w * 0.5, h * 0.16);
  }

  function stop() {
    if (!active) return;
    active = false;
    sparks.length = 0;
    confetti.length = 0;
    ctx.clearRect(0, 0, w, h);
  }

  function update(dt, elapsedTime) {
    if (!active || w < 4 || h < 4) return;
    ctx.clearRect(0, 0, w, h);

    launchTimer -= dt;
    if (launchTimer <= 0) {
      launchTimer = 0.42 + Math.random() * 0.36;
      const sideBias = Math.random();
      const fx =
        sideBias < 0.38
          ? w * (0.08 + Math.random() * 0.22)
          : sideBias < 0.76
            ? w * (0.7 + Math.random() * 0.22)
            : w * (0.25 + Math.random() * 0.5);
      const fy = h * (0.1 + Math.random() * 0.36);
      spawnFirework(fx, fy);
    }

    // Update & draw trailing firework sparks
    ctx.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.px = s.x;
      s.py = s.y;
      s.vx *= 1 - Math.min(0.9, dt * 1.45);
      s.vy = s.vy * (1 - Math.min(0.9, dt * 1.1)) + 135 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, Math.min(1, s.life / (s.maxLife * 0.7)));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Update & draw fluttering multi-colored confetti
    for (const c of confetti) {
      c.y += c.vy * dt;
      c.rot += c.rotSpeed * dt;
      if (c.y > h + 16) {
        c.y = -16;
        c.x = Math.random() * w;
      }
      const drawX = c.x + Math.sin(elapsedTime * c.swayFreq + c.phase) * c.swayAmp;
      const flip = 0.35 + 0.65 * Math.abs(Math.cos(c.rot * 1.4));
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.translate(drawX, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, flip);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  resize();
  return { start, stop, resize, update };
}

const victoryFX = createVictoryFireworks(victoryFxCanvas);

let isPaused = false;
// Everything that currently holds the game paused: 'pause-card' | 'intel' | 'rotate' | 'hidden' | 'gamepix'.
// The game only resumes once EVERY holder has let go, so closing the pause card can never undo a
// pause that came from a hidden tab or a portrait phone (and vice versa).
const pauseReasons = new Set();
let lastTime = performance.now();
let elapsed = 0;
let msgTimeout = null;
let briefingTimeout = null;
let gameOverTime = 0;
let fireworkTimeouts = [];

function clearFireworks() {
  fireworkTimeouts.forEach((id) => clearTimeout(id));
  fireworkTimeouts = [];
}

function launchCelebrationFireworks(
  count = 6,
  expectedState = 'STAGE_CLEAR',
  palette = [0x38bdf8, 0xfde047, 0xf472b6, 0x4ade80],
  intervalMs = 300
) {
  clearFireworks();
  for (let i = 0; i < count; i++) {
    const id = setTimeout(() => {
      if (game.state !== expectedState) return;
      const fx = 4 + Math.floor(Math.random() * (GRID_SIZE - 8));
      const fz = 4 + Math.floor(Math.random() * (GRID_SIZE - 8));
      const color = palette[i % palette.length];
      view.spawnBurst(fx, fz, color, 28);
    }, i * intervalMs);
    fireworkTimeouts.push(id);
  }
}

function hideStageBriefing() {
  clearTimeout(briefingTimeout);
  stageBriefing.classList.add('hidden');
}

function showStageBriefing(stageNum) {
  const roster = game.getStageRoster(stageNum);
  briefingTitle.textContent = `STAGE ${String(stageNum).padStart(2, '0')}: ${roster.title}`;
  briefingPills.replaceChildren();

  const makePill = (cls, text) => {
    const span = document.createElement('span');
    span.className = `briefing-pill ${cls}`;
    span.textContent = text;
    return span;
  };

  briefingPills.append(
    makePill('pill-chrono', `⏱ ${roster.chronoCount}× Timer Zones (+5s)`),
    makePill('pill-orb', `⚡ ${roster.powerUps.join(' + ')}`),
    makePill('pill-hazard', `🔥 ${roster.sprites}`)
  );

  stageBriefing.classList.remove('hidden');
  clearTimeout(briefingTimeout);
  briefingTimeout = setTimeout(() => {
    stageBriefing.classList.add('hidden');
  }, 3000);
}

function announceStageStart(stageNum) {
  // Every stage start / retry / restart goes through here, so the chosen fox coat is re-applied.
  applySelectedPalette();
  showStageBriefing(stageNum);
  if (stageNum === MAX_STAGE) {
    showFloatingText('STAGE 06: MONSTER LEVEL — DEFEAT THE BEHEMOTH!', 'gold', 2300);
  } else if (stageNum === 5) {
    showFloatingText('STAGE 05: AURORA FINALE — ORB SURGE!', 'gold', 2100);
  }
}

function renderIntelTable() {
  intelStageTbody.replaceChildren();
  for (let s = 1; s <= MAX_STAGE; s++) {
    const r = STAGE_ROSTERS[s];
    const tr = document.createElement('tr');
    if (s === game.stage) tr.classList.add('current-stage');

    const tdStage = document.createElement('td');
    tdStage.textContent = `Stage ${String(s).padStart(2, '0')}`;
    const nameSpan = document.createElement('span');
    nameSpan.className = 'intel-stage-name';
    nameSpan.textContent = r.title;
    tdStage.appendChild(nameSpan);

    const tdChrono = document.createElement('td');
    tdChrono.className = 'intel-chrono-cell';
    tdChrono.textContent = `⏱ ${r.chronoCount}× (+5s)`;

    const tdOrbs = document.createElement('td');
    tdOrbs.textContent = r.powerUps.join(' + ');
    const rateSpan = document.createElement('span');
    rateSpan.className = 'intel-orb-rate';
    rateSpan.textContent = r.orbRate;
    tdOrbs.appendChild(rateSpan);

    const tdSprites = document.createElement('td');
    tdSprites.textContent = r.sprites;

    tr.append(tdStage, tdChrono, tdOrbs, tdSprites);
    intelStageTbody.appendChild(tr);
  }
}

function openIntelModal() {
  renderIntelTable();
  intelModal.classList.remove('hidden');
  document.documentElement.classList.add('guide-open');
  if (game.state === 'PLAYING' || game.state === 'POWER_UP' || game.state === 'STAGE_CLEAR') {
    pauseGame('intel');
  }
}

function closeIntelModal() {
  if (intelModal.classList.contains('hidden')) return;
  intelModal.classList.add('hidden');
  document.documentElement.classList.remove('guide-open');
  resumeGame('intel');
  canvas.focus();
}

function showFloatingText(text, variant = '', duration = 1150) {
  floatingMsg.textContent = text;
  floatingMsg.classList.toggle('gold', variant === 'gold');
  floatingMsg.classList.add('show');
  clearTimeout(msgTimeout);
  msgTimeout = setTimeout(() => floatingMsg.classList.remove('show'), duration);
}

const SPRITE_LABELS = {
  ember: 'Ember',
  seeker: 'Seeker',
  twinspark: 'Twin-Spark',
  behemoth: 'Magma Behemoth',
};

function updateHUD() {
  if (
    hud &&
    (game.state === 'PLAYING' || game.state === 'STAGE_CLEAR' || game.state === 'POWER_UP')
  ) {
    hud.classList.remove('hidden');
  }
  if (scoreVal) scoreVal.textContent = game.score.toLocaleString();
  if (bestVal) bestVal.textContent = game.bestScore.toLocaleString();
  if (stageVal) stageVal.textContent = `STAGE ${String(game.stage).padStart(2, '0')}`;
  if (stageTitleVal) stageTitleVal.textContent = getStageTitle(game.stage);
  if (targetVal) targetVal.textContent = `${game.targetPercent}%`;
  if (freezeVal) freezeVal.textContent = `${game.frozenPercent}%`;

  const secs = Math.ceil(game.stageTimer);
  if (timeVal) {
    timeVal.textContent = `${secs}s`;
    timeVal.classList.toggle('warn', secs <= 10);
  }

  if (livesVal) livesVal.textContent = '♥'.repeat(Math.max(0, game.lives));
  if (progressBar) {
    const pct = Math.min(100, Math.round((game.frozenPercent / game.targetPercent) * 100));
    progressBar.style.width = `${pct}%`;
  }

  // Live SPRITES Pill (active count + color-coded archetype dots, dimming when banished)
  if (spritesVal || spriteDotsEl) {
    const enemies = Array.isArray(game.enemies) ? game.enemies : [];
    let activeSprites = 0;
    const dotNodes = [];
    for (const enemy of enemies) {
      const banished = (enemy.respawnTimer || 0) > 0;
      if (!banished) activeSprites++;
      if (spriteDotsEl) {
        const archetype = enemy.archetype || 'ember';
        const dot = document.createElement('span');
        dot.className = `sprite-dot ${archetype}${banished ? ' banished' : ''}`;
        dot.title = `${SPRITE_LABELS[archetype] || 'Fire-Sprite'}${banished ? ' (Banished)' : ''}`;
        dotNodes.push(dot);
      }
    }
    if (spritesVal) {
      spritesVal.textContent = `${activeSprites}/${enemies.length}`;
    }
    if (spriteDotsEl) {
      spriteDotsEl.replaceChildren(...dotNodes);
    }
  }

  // Live Pickup Pill (Chrono Time Zones + Power-Up Orb)
  if (chronoHud || orbHud) {
    const pickup = game.getPickupStatus();
    if (chronoHud) {
      const activeDots = '●'.repeat(pickup.activeChronoCount);
      const inactiveDots = '○'.repeat(Math.max(0, pickup.totalChronoCount - pickup.activeChronoCount));
      chronoHud.replaceChildren(
        document.createTextNode(`CHRONO: ${pickup.activeChronoCount}/${pickup.totalChronoCount} `),
        Object.assign(document.createElement('span'), {
          className: 'chrono-dots',
          textContent: activeDots,
        }),
        Object.assign(document.createElement('span'), {
          className: 'chrono-dots chrono-dot-off',
          textContent: inactiveDots,
        })
      );
    }

    if (orbHud) {
      if (pickup.orbActive) {
        if (pickup.orbType === 'frost_fang') {
          orbHud.textContent = 'ORB: FANG READY';
          orbHud.className = 'pickup-line orb-line fang-ready';
        } else {
          orbHud.textContent = 'ORB: FREEZE READY';
          orbHud.className = 'pickup-line orb-line freeze-ready';
        }
      } else {
        orbHud.textContent = `ORB IN ${Math.max(1, Math.ceil(pickup.orbTimer))}s`;
        orbHud.className = 'pickup-line orb-line recharging';
      }
    }
  }

  if (superFoxHud) {
    if (game.superFoxTimer > 0) {
      superFoxHud.textContent = `SUPER FOX: ${game.superFoxTimer.toFixed(1)}s`;
      superFoxHud.classList.remove('hidden');
    } else {
      superFoxHud.classList.add('hidden');
    }
  }

  if (dashBox || dashVal || dashBar || dashBtn) {
    if (game.dashTimer > 0) {
      const dashPct = Math.max(0, Math.min(100, Math.round((game.dashTimer / DASH_DURATION) * 100)));
      if (dashVal) dashVal.textContent = 'DASH!';
      if (dashBar) dashBar.style.width = `${dashPct}%`;
      if (dashBox) {
        dashBox.classList.add('active');
        dashBox.classList.remove('ready', 'cooldown');
      }
      if (dashBtn) {
        dashBtn.classList.add('active');
        dashBtn.classList.remove('ready', 'cooldown');
      }
    } else if (game.dashCooldown > 0) {
      const cdPct = Math.max(0, Math.min(100, Math.round((1 - game.dashCooldown / DASH_COOLDOWN) * 100)));
      if (dashVal) dashVal.textContent = `${game.dashCooldown.toFixed(1)}s`;
      if (dashBar) dashBar.style.width = `${cdPct}%`;
      if (dashBox) {
        dashBox.classList.add('cooldown');
        dashBox.classList.remove('ready', 'active');
      }
      if (dashBtn) {
        dashBtn.classList.add('cooldown');
        dashBtn.classList.remove('ready', 'active');
      }
    } else {
      if (dashVal) dashVal.textContent = 'READY';
      if (dashBar) dashBar.style.width = '100%';
      if (dashBox) {
        dashBox.classList.add('ready');
        dashBox.classList.remove('active', 'cooldown');
      }
      if (dashBtn) {
        dashBtn.classList.add('ready');
        dashBtn.classList.remove('active', 'cooldown');
      }
    }
  }
}

function startAmbienceIfEligible() {
  if (!isPaused && (game.state === 'MENU' || game.state === 'PLAYING')) {
    sfx.startSnowAmbience();
  }
}

function startRun() {
  releaseAllInput();
  sfx.setAmbienceDuck(false);
  sfx.unlock(() => startAmbienceIfEligible());
  closeIntelModal();
  canvas.focus();
  clearFireworks();
  victoryFX.stop();
  hideStageBriefing();
  game.startNewGame();
  view.applyStageTheme(game.stage);
  auroraSky.setStage(game.stage);
  if (startOverlay) startOverlay.classList.add('hidden');
  if (endOverlay) endOverlay.classList.add('hidden');
  if (victoryOverlay) victoryOverlay.classList.add('hidden');
  if (stageClearBanner) stageClearBanner.classList.add('hidden');
  if (hud) hud.classList.remove('hidden');
  updateHUD();
  announceStageStart(game.stage);
  try {
    window.GamePix?.lifecycle?.gameStart?.();
  } catch (_) { }
}

function retryStageRun() {
  releaseAllInput();
  sfx.setAmbienceDuck(false);
  sfx.unlock(() => startAmbienceIfEligible());
  closeIntelModal();
  canvas.focus();
  clearFireworks();
  victoryFX.stop();
  hideStageBriefing();
  game.retryCurrentStage();
  view.applyStageTheme(game.stage);
  auroraSky.setStage(game.stage);
  if (startOverlay) startOverlay.classList.add('hidden');
  if (endOverlay) endOverlay.classList.add('hidden');
  if (victoryOverlay) victoryOverlay.classList.add('hidden');
  if (stageClearBanner) stageClearBanner.classList.add('hidden');
  if (hud) hud.classList.remove('hidden');
  updateHUD();
  announceStageStart(game.stage);
  try {
    window.GamePix?.lifecycle?.gameStart?.();
  } catch (_) { }
}

function returnToMainMenu() {
  releaseAllInput();
  sfx.stopMusic();
  closeIntelModal();
  clearFireworks();
  victoryFX.stop();
  hideStageBriefing();
  game.initStage(1);
  view.applyStageTheme(1);
  auroraSky.setStage(1);
  game.state = 'MENU';
  applySelectedPalette();
  renderFoxSwatches();
  victoryOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  stageClearBanner.classList.add('hidden');
  hud.classList.add('hidden');
  startOverlay.classList.remove('hidden');
  sfx.setAmbienceDuck(false);
  sfx.unlock(() => startAmbienceIfEligible());
  updateHUD();
}

document.getElementById('start-btn').addEventListener('click', startRun);
restartBtn.addEventListener('click', retryStageRun);
restartS1Btn.addEventListener('click', startRun);
victoryRetryS5Btn.addEventListener('click', retryStageRun);
victoryRestartBtn.addEventListener('click', startRun);
victoryMenuBtn.addEventListener('click', returnToMainMenu);
intelBtn.addEventListener('click', openIntelModal);
startIntelBtn.addEventListener('click', openIntelModal);
intelCloseBtn.addEventListener('click', closeIntelModal);
intelModal.addEventListener('click', (e) => {
  if (e.target === intelModal) closeIntelModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !intelModal.classList.contains('hidden')) {
    // Mark the event handled so the pause shortcut below does not also fire on this same keypress.
    e.preventDefault();
    closeIntelModal();
  }
});
canvas.addEventListener('pointerdown', () => canvas.focus());

// Safely unlock Web Audio & start title-screen winter breeze on first user gesture
function unlockAmbienceOnGesture() {
  sfx.unlock(() => startAmbienceIfEligible());
}
window.addEventListener('pointerdown', unlockAmbienceOnGesture, { passive: true });
window.addEventListener('keydown', unlockAmbienceOnGesture);

muteBtn.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
  if (!muted) {
    sfx.unlock(() => startAmbienceIfEligible());
  }
});

function handleDashRequest() {
  if (isPaused || game.state !== 'PLAYING') return;
  sfx.unlock();
  game.triggerDash({
    onDashStart: () => {
      sfx.playDash();
      sfx.playDashSlice();
      view.spawnDashShockwave();
      view.triggerFoxFlash(true);
      view.spawnBurst(game.player.x, game.player.z, 0x67e8f9, 14);
      updateHUD();
    },
  });
}

const inputControl = setupInput(
  (dx, dz) => {
    if (!isPaused && game.state === 'PLAYING') {
      sfx.unlock();
      game.enqueueDirection(dx, dz);
    }
  },
  (source) => {
    if (!intelModal.classList.contains('hidden')) return;
    if (game.state === 'PLAYING' && source === 'space') {
      handleDashRequest();
    } else if (game.state === 'MENU') {
      startRun();
    } else if (game.state === 'GAMEOVER' && performance.now() - gameOverTime > 350) {
      retryStageRun();
    }
  },
  handleDashRequest,
  // Manual press-and-hold: mirror the held directions into the game. While paused (or outside an
  // active run) nothing is held, so the fox can never keep walking behind a pause card.
  (held) => {
    // POWER_UP (the short Super Fox transformation) keeps the list so a held key carries on after it.
    const inRun = game.state === 'PLAYING' || game.state === 'POWER_UP';
    if (isPaused || !inRun) {
      game.setHeldDirections([]);
      return;
    }
    game.setHeldDirections(held);
  }
);

// Stops all input at once: the held list is emptied and the fox halts where it stands.
function releaseAllInput() {
  inputControl.clearHeld();
  game.setHeldDirections([]);
}

// The page lost focus (tab switch, app switch, alt-tab, screen lock): a keyup may never arrive.
window.addEventListener('blur', releaseAllInput);
window.addEventListener('pagehide', releaseAllInput);

// GamePix SDK v3 Event Listeners & Focus/Pause Handling
// States in which a run is actually in progress (and therefore worth pausing).
function isRunActive() {
  return game.state === 'PLAYING' || game.state === 'POWER_UP' || game.state === 'STAGE_CLEAR';
}

// Freezes the whole game: the loop returns early (player, abilities, sprites/boss, particles, the
// stage countdown) and the audio context is suspended. Stage progress is never touched.
function pauseGame(reason = 'gamepix') {
  pauseReasons.add(reason);
  // Whatever caused the pause, the fox must stop walking and no direction may stay "held".
  releaseAllInput();
  if (isPaused) return;
  isPaused = true;
  sfx.setPaused(true);
}

// Releases one pause reason; the game only resumes once no reason is left.
function resumeGame(reason = 'gamepix') {
  pauseReasons.delete(reason);
  if (!isPaused || pauseReasons.size > 0) return;
  isPaused = false;
  lastTime = performance.now();
  sfx.setPaused(false);
}

// Drops every pause holder at once (used when leaving a run: restart / main menu).
function clearAllPauses() {
  pauseReasons.clear();
  closePauseCardUI();
  if (isPaused) {
    isPaused = false;
    lastTime = performance.now();
    sfx.setPaused(false);
  }
}

// ---------------------------------------------------------------------------
// Pause card (#pause-overlay)
// ---------------------------------------------------------------------------
let pauseInfoTimer = 0;

function refreshPauseCard() {
  if (!pauseOverlay) return;
  const lives = Math.max(0, game.lives);
  if (pauseStagePill) {
    pauseStagePill.textContent = `STAGE ${String(game.stage).padStart(2, '0')} \u2022 ${getStageTitle(game.stage)}`;
  }
  if (pauseLivesHearts) pauseLivesHearts.textContent = '\u2665'.repeat(lives) || '\u2014';
  if (pauseLivesCount) pauseLivesCount.textContent = `${lives} / ${MAX_LIVES}`;
  if (pauseTerritory) pauseTerritory.textContent = `${game.frozenPercent}% / ${game.targetPercent}%`;
  if (pauseTime) pauseTime.textContent = `${Math.max(0, Math.ceil(game.stageTimer))}s`;
  if (pauseScore) pauseScore.textContent = game.score.toLocaleString();
  if (pauseBest) pauseBest.textContent = Math.max(game.bestScore, game.score).toLocaleString();

  const enemies = Array.isArray(game.enemies) ? game.enemies : [];
  const active = enemies.filter((e) => (e.respawnTimer || 0) <= 0).length;
  if (pauseSprites) pauseSprites.textContent = `${active} / ${enemies.length}`;

  const pickup = game.getPickupStatus();
  if (pauseChrono) {
    pauseChrono.textContent = `CHRONO ${pickup.activeChronoCount}/${pickup.totalChronoCount}`;
  }
  if (pauseOrb) {
    if (pickup.orbActive) {
      pauseOrb.textContent = pickup.orbType === 'frost_fang' ? 'ORB: FANG READY' : 'ORB: FREEZE READY';
    } else {
      pauseOrb.textContent = `ORB IN ${Math.max(1, Math.ceil(pickup.orbTimer))}s`;
    }
  }
}

function isPauseCardOpen() {
  return Boolean(pauseOverlay) && !pauseOverlay.classList.contains('hidden');
}

function closePauseCardUI() {
  clearInterval(pauseInfoTimer);
  pauseInfoTimer = 0;
  if (pauseOverlay) pauseOverlay.classList.add('hidden');
  document.documentElement.classList.remove('pause-open');
  if (pauseBtn) pauseBtn.setAttribute('aria-expanded', 'false');
}

function openPauseCard() {
  // Not during STAGE_CLEAR: RESTART STAGE there would throw away a stage that was just cleared.
  if (!pauseOverlay || isPauseCardOpen()) return;
  if (game.state !== 'PLAYING' && game.state !== 'POWER_UP') return;
  // Only one modal at a time: the stage guide is closed first.
  closeIntelModal();
  pauseGame('pause-card');
  refreshPauseCard();
  pauseOverlay.classList.remove('hidden');
  document.documentElement.classList.add('pause-open');
  if (pauseBtn) pauseBtn.setAttribute('aria-expanded', 'true');
  clearInterval(pauseInfoTimer);
  pauseInfoTimer = setInterval(refreshPauseCard, 200);
  if (resumeBtn) resumeBtn.focus({ preventScroll: true });
}

function closePauseCard() {
  if (!isPauseCardOpen()) return;
  closePauseCardUI();
  resumeGame('pause-card');
  canvas.focus();
}

function togglePauseCard() {
  if (isPauseCardOpen()) closePauseCard();
  else openPauseCard();
}

if (pauseBtn) pauseBtn.addEventListener('click', togglePauseCard);
if (resumeBtn) resumeBtn.addEventListener('click', closePauseCard);
if (restartStageBtn) {
  restartStageBtn.addEventListener('click', () => {
    clearAllPauses();
    // Same checkpoint path as the Game Over retry: the stage restarts with its stage-start score.
    retryStageRun();
  });
}
if (mainMenuBtn) {
  mainMenuBtn.addEventListener('click', () => {
    clearAllPauses();
    returnToMainMenu();
  });
}

if (pauseOverlay) {
  // Keep taps/swipes on the card from reaching the window-level swipe steering, the D-pad or DASH.
  // The card's own buttons still receive their click normally.
  ['touchstart', 'touchmove', 'touchend', 'pointerdown'].forEach((type) => {
    pauseOverlay.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  });
}

// Desktop shortcuts: P toggles pause; Escape closes the guide first, otherwise toggles pause.
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const isP = e.key === 'p' || e.key === 'P';
  const isEsc = e.key === 'Escape';
  if (!isP && !isEsc) return;
  // Escape that just closed the guide was already handled (defaultPrevented); do not also pause.
  if (e.defaultPrevented || !intelModal.classList.contains('hidden')) return;
  if (isPauseCardOpen()) {
    e.preventDefault();
    closePauseCard();
  } else if (isRunActive() && !isPaused) {
    e.preventDefault();
    openPauseCard();
  }
});

try {
  if (window.GamePix) {
    if (window.GamePix.events && typeof window.GamePix.events.on === 'function') {
      window.GamePix.events.on('pause', () => pauseGame('gamepix'));
      window.GamePix.events.on('resume', () => resumeGame('gamepix'));
    } else if (typeof window.GamePix.on === 'function') {
      window.GamePix.on('pause', () => pauseGame('gamepix'));
      window.GamePix.on('resume', () => resumeGame('gamepix'));
    }
  }
} catch (_) { }

// Losing focus (tab switch, app switch, screen lock) during a run opens the pause card, so the
// player returns to a deliberate RESUME instead of the game restarting underneath them.
document.addEventListener('visibilitychange', () => {
  releaseAllInput();
  if (document.hidden) {
    pauseGame('hidden');
    if (isRunActive() && !isPauseCardOpen()) openPauseCard();
  } else {
    resumeGame('hidden');
  }
});

// Phones held in portrait show the "rotate your phone" overlay; pause the run while it is visible.
const portraitPhoneQuery = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

function syncOrientationPause() {
  if (portraitPhoneQuery.matches) {
    if (isRunActive()) pauseGame('rotate');
  } else {
    resumeGame('rotate');
  }
}

if (typeof portraitPhoneQuery.addEventListener === 'function') {
  portraitPhoneQuery.addEventListener('change', syncOrientationPause);
} else if (typeof portraitPhoneQuery.addListener === 'function') {
  portraitPhoneQuery.addListener(syncOrientationPause);
}

window.addEventListener('resize', () => {
  updateAppHeight();
  view.resize();
  auroraSky.resize();
  fullScreenSnow.resize();
  victoryFX.resize();
});

let hudSyncTimer = 0;

const gameCallbacks = {
  onFoxStep: ({ surface }) => {
    sfx.playSnowStep(surface);
  },
  onStepTrail: () => {
    if (game.dashTimer <= 0) {
      view.spawnBurst(game.player.x, game.player.z, 0xe0f2fe, 4);
    }
  },
  onDashStep: () => {
    view.spawnBurst(game.player.x, game.player.z, 0x67e8f9, 10);
  },
  onSuperStep: () => {
    view.spawnBurst(game.player.x, game.player.z, 0xfde047, 7);
  },
  onPowerUpTransform: ({ x, z }) => {
    sfx.setAmbienceDuck(true);
    sfx.playPowerUpTransform();
    sfx.playFangBurst();
    view.spawnBurst(x, z, 0xfde047, 36);
    view.triggerShake(0.35, 0.25);
    showFloatingText('SUPER FROST FOX! SMASH FIRE-SPRITES!', 'gold', 1650);
    updateHUD();
  },
  onPowerUpResume: () => {
    sfx.setAmbienceDuck(false);
    updateHUD();
  },
  onEnemyShattered: ({ x, z, points = 250, isBehemoth = false }) => {
    sfx.playEnemyShatter();
    view.spawnBurst(x, z, isBehemoth ? 0xf97316 : 0xfde047, isBehemoth ? 40 : 26);
    view.triggerShake(isBehemoth ? 0.52 : 0.32, isBehemoth ? 0.24 : 0.16);
    showFloatingText(
      isBehemoth ? `BEHEMOTH SMASH! +${points}` : `SMASH! +${points}`,
      'gold',
      isBehemoth ? 1600 : 1150
    );
    updateHUD();
  },
  onChronoZone: ({ x, z, bonusSeconds }) => {
    sfx.playChronoBonus();
    sfx.playChronoPulse();
    view.spawnBurst(x, z, 0x34d399, 24);
    showFloatingText(`CHRONO ZONE! +${bonusSeconds}s & +150`, 'gold', 1500);
    updateHUD();
  },
  onNearMiss: ({ x, z }) => {
    sfx.playNearMiss();
    view.spawnBurst(x, z, 0xfde047, 20);
    showFloatingText('CLOSE CALL! +100', 'gold');
    updateHUD();
  },
  onExtraLife: ({ source }) => {
    sfx.playExtraLife();
    view.spawnBurst(game.player.x, game.player.z, 0x4ade80, 28);
    showFloatingText(`1-UP! +1 LIFE (${source})`, 'gold', 1700);
    updateHUD();
  },
  onFullLifeBonus: () => {
    sfx.playExtraLife();
    view.spawnBurst(game.player.x, game.player.z, 0xfde047, 22);
    showFloatingText('MAX LIVES! +300 BONUS', 'gold', 1500);
    updateHUD();
  },
  onCapture: ({ totalCaptured, bonusMultiplier, chainCombo, points }) => {
    // Pitch-rising crystal chime: climbs a scale while captures keep landing within 1.2s.
    sfx.playFreezeStreak(totalCaptured);
    view.spawnBurst(
      game.player.x,
      game.player.z,
      chainCombo >= 2 ? 0xfde047 : bonusMultiplier > 1 ? 0xa5f3fc : 0x38bdf8,
      bonusMultiplier > 1 ? 36 : 18
    );
    if (bonusMultiplier > 1 && chainCombo >= 2) {
      view.triggerShake(0.48, 0.22);
      showFloatingText(`MEGA CHAIN ${chainCombo}×! +${points}`, 'gold');
    } else if (chainCombo >= 2) {
      showFloatingText(`CHAIN ${chainCombo}×! +${points}`, 'gold');
    } else if (bonusMultiplier > 1) {
      view.triggerShake(0.45, 0.22);
      showFloatingText(`MEGA FREEZE! +${points}`);
    } else if (totalCaptured >= 6) {
      showFloatingText(`+${points} FROZEN!`);
    }
    updateHUD();
  },
  onFlashFreeze: ({ cx, cz }) => {
    sfx.playFlashFreeze();
    view.spawnBurst(cx, cz, 0x67e8f9, 44);
    view.triggerShake(0.55, 0.25);
    showFloatingText('FLASH FREEZE! +150');
    updateHUD();
  },
  onVentErupt: ({ x, z }) => {
    view.spawnBurst(x, z, 0xfb923c, 16);
    updateHUD();
  },
  onStageClear: ({
    clearedStage,
    nextStage,
    timeBonus,
    frozenPercent,
    rank,
    starsEarned,
    stageTitle,
    nextStageTitle,
    monsterUnlocked,
  }) => {
    sfx.stopSnowAmbience();
    sfx.playStageClearApplause();
    sfx.playStageClearChime();
    setFoxUnlockBadge(
      stageClearFoxBadge,
      recordPaletteProgress({ clearedStage, stageStars: game.stageStars })
    );
    view.triggerShake(monsterUnlocked ? 0.55 : 0.45, 0.24);
    stageClearCard.classList.toggle('monster-unlock', Boolean(monsterUnlocked));
    stageClearRank.textContent = monsterUnlocked ? 'SECRET UNLOCKED!' : rank;
    stageClearStars.textContent = '★'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
    stageClearTitle.textContent = monsterUnlocked
      ? 'SECRET UNLOCKED! STAGE 06: MONSTER LEVEL!'
      : `CONGRATULATIONS! STAGE ${String(clearedStage).padStart(2, '0')} CLEARED!`;
    stageClearSubtitle.textContent = monsterUnlocked ? 'CRIMSON ABYSS AWAITS' : stageTitle;
    stageClearBonus.textContent = `+${timeBonus} TIME BONUS · ${frozenPercent}% FROZEN`;
    stageClearNext.textContent = `Preparing Stage ${String(nextStage).padStart(2, '0')}: ${nextStageTitle}...`;
    const nextRoster = game.getStageRoster(nextStage);
    stageClearPickups.textContent = `Next Stage ${String(nextStage).padStart(2, '0')} Pickups: ${nextRoster.chronoCount}× Timer Zones (+5s) • ${nextRoster.powerUps.join(' + ')} (${nextRoster.orbRate})`;
    hideStageBriefing();
    stageClearBanner.classList.remove('hidden');
    launchCelebrationFireworks(
      6,
      'STAGE_CLEAR',
      monsterUnlocked
        ? [0xdc2626, 0xf97316, 0xfde047, 0xf43f5e]
        : [0x38bdf8, 0xfde047, 0xf472b6, 0x4ade80]
    );
    try {
      window.GamePix?.updateLevel?.(nextStage);
      window.GamePix?.happyMoment?.();
    } catch (_) { }
    updateHUD();
  },
  onCampaignVictory: ({
    conqueredMonster,
    instantReveal = false,
    score,
    bestScore,
    isNewBest = false,
    stagePoints = 0,
    lives = game.lives,
    clearBonus = 5000,
    timeBonus = 0,
    totalStars,
    maxStars,
  }) => {
    sfx.stopSnowAmbience();
    stageClearBanner.classList.add('hidden');
    hideStageBriefing();
    syncPlayerName();
    setFoxUnlockBadge(
      victoryFoxBadge,
      recordPaletteProgress({
        clearedStage: conqueredMonster ? MAX_STAGE : 5,
        stageStars: game.stageStars,
        grandVictory: Boolean(conqueredMonster),
      })
    );

    if (conqueredMonster) {
      sfx.unlock(() => {
        if (game.state === 'CAMPAIGN_VICTORY') {
          sfx.playGrandVictoryAnthem();
          sfx.playGrandVictoryArpeggio();
        }
      });
      view.triggerShake(0.55, 0.3);
      victoryPanel.classList.add('grand-victory-mode');
      victoryTitle.textContent = 'STAGE 06 CONQUERED!';
      victoryStars.textContent = `★ ${totalStars} / ${maxStars} STARS ★`;
      victoryStarsSub.textContent =
        totalStars >= maxStars ? 'ALL STAGES MASTERED!' : 'MONSTER LEVEL CONQUERED!';

      victoryFinalScore.textContent = score.toLocaleString();
      victoryNewBest.classList.toggle('hidden', !isNewBest);
      victoryTimeBonus.textContent = `+${timeBonus.toLocaleString()}`;
      victoryLivesText.textContent = `${lives} / ${MAX_LIVES} ♥`;
      victoryLivesHearts.replaceChildren();
      for (let h = 0; h < MAX_LIVES; h++) {
        const span = document.createElement('span');
        span.textContent = h < MAX_LIVES - 1 ? '♥ ' : '♥';
        if (h >= lives) span.className = 'vstat-heart-off';
        victoryLivesHearts.appendChild(span);
      }
      victoryClearBonus.textContent = `+${clearBonus.toLocaleString()} PTS`;

      victoryHint.replaceChildren();
      victoryHint.classList.add('hidden');
      victoryRetryS5Btn.classList.add('hidden');
      victoryRestartBtn.className = 'primary-btn';

      launchCelebrationFireworks(
        12,
        'CAMPAIGN_VICTORY',
        [0xfde047, 0x38bdf8, 0xf472b6, 0x4ade80, 0xf97316, 0xe0f2fe],
        210
      );
      if (instantReveal) {
        victoryOverlay.classList.remove('hidden');
        victoryFX.start();
      } else {
        const revealId = setTimeout(() => {
          if (game.state === 'CAMPAIGN_VICTORY') {
            victoryOverlay.classList.remove('hidden');
            victoryFX.start();
          }
        }, 850);
        fireworkTimeouts.push(revealId);
      }
    } else {
      victoryFX.stop();
      sfx.playStageClearApplause();
      view.triggerShake(0.5, 0.25);
      victoryPanel.classList.remove('grand-victory-mode');
      victoryStars.textContent = `★ ${totalStars} / ${maxStars}`;
      victoryStats.textContent = `Score: ${score.toLocaleString()}  |  Best: ${bestScore.toLocaleString()}`;

      const heartsMet = lives >= MONSTER_UNLOCK_LIVES;
      const scoreMet =
        score >= MONSTER_UNLOCK_TOTAL_SCORE || stagePoints >= MONSTER_UNLOCK_STAGE_SCORE;

      victoryBadge.textContent = 'CAMPAIGN COMPLETE';
      victoryTitle.textContent = 'STAGE 05 CLEARED — MONSTER LEVEL LOCKED';

      const makeCheckLine = (passed, text) => {
        const line = document.createElement('div');
        line.className = `unlock-check-line ${passed ? 'pass' : 'fail'}`;
        line.textContent = text;
        return line;
      };

      victoryHint.replaceChildren(
        makeCheckLine(
          heartsMet,
          `${heartsMet ? '✅' : '❌'} Ending Hearts: ${lives} ♥ (Need 2+ ♥)`
        ),
        makeCheckLine(
          scoreMet,
          `${scoreMet ? '✅' : '❌'} Total Score: ${score.toLocaleString()} / 120,000 PTS (or ${stagePoints.toLocaleString()} / 25,000 Stage PTS)`
        )
      );
      victoryHint.classList.remove('hidden');
      victoryRetryS5Btn.classList.remove('hidden');
      victoryRestartBtn.className = 'secondary-btn';
      victoryOverlay.classList.remove('hidden');
      launchCelebrationFireworks(8, 'CAMPAIGN_VICTORY');
    }

    try {
      window.GamePix?.updateScore?.(score);
      window.GamePix?.happyMoment?.();
    } catch (_) { }
    updateHUD();
  },
  onNextStageStart: (stageNum) => {
    // The new stage starts with the fox standing on the border; press a direction to set off.
    releaseAllInput();
    clearFireworks();
    if (stageClearBanner) stageClearBanner.classList.add('hidden');
    if (hud) hud.classList.remove('hidden');
    sfx.setAmbienceDuck(false);
    sfx.startSnowAmbience();
    view.applyStageTheme(stageNum);
    auroraSky.setStage(stageNum);
    announceStageStart(stageNum);
    updateHUD();
  },
  onHit: (_livesLeft, reason, { hitX, hitZ }) => {
    // The fox respawns standing still on the border; the player presses a direction again.
    releaseAllInput();
    sfx.playHeartLoss();
    view.spawnBurst(hitX, hitZ, 0xf97316, 30);
    // Mild ~120ms micro-shake plus a soft red/amber edge flash (gentle on mobile).
    view.triggerShake(0.22, 0.12);
    triggerDamageFlash();
    showFloatingText(reason);
    updateHUD();
  },
  onGameOver: () => {
    gameOverTime = performance.now();
    sfx.stopSnowAmbience();
    clearFireworks();
    hideStageBriefing();
    stageClearBanner.classList.add('hidden');
    updateHUD();
    try {
      window.GamePix?.updateScore?.(game.score);
      window.GamePix?.lifecycle?.gameOver?.();
    } catch (_) { }
    endTitle.textContent = 'TRAIL MELTED!';
    endStats.textContent = `Score: ${game.score.toLocaleString()}  |  Best: ${game.bestScore.toLocaleString()}`;
    restartBtn.textContent = `RETRY STAGE ${String(game.stage).padStart(2, '0')}`;
    endOverlay.classList.remove('hidden');
  },
};

function loop(now) {
  requestAnimationFrame(loop);
  if (isPaused) return;

  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  game.update(dt, gameCallbacks);

  hudSyncTimer += dt;
  if (hudSyncTimer >= 0.1 && game.state === 'PLAYING') {
    hudSyncTimer = 0;
    updateHUD();
  }

  auroraSky.setStage(game.stage);
  auroraSky.update(elapsed);
  fullScreenSnow.update(dt, elapsed);
  victoryFX.update(dt, elapsed);
  view.sync(game, dt, elapsed);
}

game.initStage(1);
updateHUD();

// Admin / Developer Debug Mode (strictly gated behind ?dev=1)
if (IS_ADMIN_DEV) {
  const adminJumpStage = (n) => {
    const stageNum = Math.max(1, Math.min(MAX_STAGE, Number(n) || 1));
    sfx.setAmbienceDuck(false);
    sfx.unlock(() => startAmbienceIfEligible());
    closeIntelModal();
    clearFireworks();
    victoryFX.stop();
    hideStageBriefing();
    if (game.state === 'MENU' || game.state === 'GAMEOVER' || game.state === 'CAMPAIGN_VICTORY') {
      game.score = 0;
      game.lives = 3;
      game.stageStars = {};
    }
    game.initStage(stageNum);
    game.state = 'PLAYING';
    view.applyStageTheme(stageNum);
    auroraSky.setStage(stageNum);
    if (startOverlay) startOverlay.classList.add('hidden');
    if (endOverlay) endOverlay.classList.add('hidden');
    if (victoryOverlay) victoryOverlay.classList.add('hidden');
    if (stageClearBanner) stageClearBanner.classList.add('hidden');
    if (hud) hud.classList.remove('hidden');
    updateHUD();
    announceStageStart(stageNum);
    canvas.focus();
  };

  const adminTriggerVictory = (instantReveal = true) => {
    closeIntelModal();
    clearFireworks();
    hideStageBriefing();
    if (startOverlay) startOverlay.classList.add('hidden');
    if (endOverlay) endOverlay.classList.add('hidden');
    if (stageClearBanner) stageClearBanner.classList.add('hidden');
    if (hud) hud.classList.add('hidden');
    game.initStage(MAX_STAGE);
    view.applyStageTheme(MAX_STAGE);
    game.triggerAdminGrandVictory(gameCallbacks, { instantReveal });
  };

  const adminClearStage = () => {
    if (game.state !== 'PLAYING') {
      adminJumpStage(game.stage || 1);
    }
    game.forceClearStage(gameCallbacks);
  };

  const adminToggleGodMode = () => {
    game.godMode = !game.godMode;
    showFloatingText(
      game.godMode ? 'ADMIN: GOD MODE ON' : 'ADMIN: GOD MODE OFF',
      'gold',
      1500
    );
    return game.godMode;
  };

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code >= 'Digit1' && e.code <= 'Digit6') {
      e.preventDefault();
      adminJumpStage(Number(e.code.slice(5)));
    } else if (e.code === 'KeyV') {
      e.preventDefault();
      adminTriggerVictory(true);
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      adminClearStage();
    } else if (e.code === 'KeyG') {
      e.preventDefault();
      adminToggleGodMode();
    }
  });

  window.frostAdmin = {
    stage: adminJumpStage,
    victory: () => adminTriggerVictory(true),
    clear: adminClearStage,
    godMode: adminToggleGodMode,
    // Read-only snapshot for debugging / automated tests (only exists with ?dev=1).
    state: () => ({
      x: game.player.x,
      z: game.player.z,
      dx: game.player.dx,
      dz: game.player.dz,
      facing: { ...game.facing },
      held: game.heldDirections.length,
      paused: isPaused,
      gameState: game.state,
      lives: game.lives,
      trail: game.grid.flat().filter((t) => t === 2).length,
      frozen: game.frozenPercent,
    }),
  };

  // Direct URL boot overrides (?dev=1&victory=1 or ?dev=1&stage=N)
  if (params.get('victory') === '1') {
    adminTriggerVictory(true);
  } else if (params.has('stage')) {
    const bootStage = Number(params.get('stage'));
    if (bootStage >= 1 && bootStage <= MAX_STAGE) {
      adminJumpStage(bootStage);
    }
  }
}

requestAnimationFrame(loop);
