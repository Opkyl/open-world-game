// Mistbound Isles 《雾海群岛》 — browser shell.
// Keyboard + click-to-move input, camera, game loop, WebAudio bleeps,
// island banners, and deterministic ?shot= staging for screenshots.
// All rules live in logic.js; all painting lives in art.js.

import {
  createGame, step, interact, objective, nearestInteractable, islandAt,
  generateDecor, WORLD, LIGHTHOUSE,
} from './logic.js';
import { drawWorld, drawHUD, drawTitle, drawPause, drawWin } from './art.js';

const VIEW = { w: 1280, h: 720 };
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const decor = generateDecor();
let state = createGame();
let mode = 'title'; // 'title' | 'play' | 'pause' | 'win'
let cam = { x: 1600, y: 1000, zoom: 0.42 };
let clickTarget = null;
let banner = null;         // { title, sub, alpha, age }
let currentIslandId = null;
let renderTime = 0;
const keys = new Set();

// ------------------------------------------------------------- sound
let audio = null;
function ensureAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  } catch { audio = null; }
}
function bleep(freq, dur = 0.12, type = 'sine', gain = 0.06, when = 0) {
  if (!audio) return;
  try {
    const t0 = audio.currentTime + when;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* sound is decoration; never break the game */ }
}
function playEvents(events) {
  for (const e of events) {
    if (e === 'crystal') { bleep(1320, 0.14); bleep(1980, 0.2, 'sine', 0.05, 0.07); }
    else if (e === 'brazier') { bleep(520, 0.18, 'triangle', 0.07); bleep(780, 0.22, 'triangle', 0.06, 0.09); }
    else if (e === 'quest') [659, 880, 1175].forEach((f, i) => bleep(f, 0.22, 'triangle', 0.07, i * 0.11));
    else if (e === 'talk' || e === 'cat-follow') bleep(740, 0.1, 'triangle', 0.05);
    else if (e === 'locked') bleep(196, 0.22, 'square', 0.035);
    else if (e === 'win') [523, 659, 784, 1047, 1319].forEach((f, i) => bleep(f, 0.4, 'triangle', 0.08, i * 0.16));
  }
}

// ------------------------------------------------------------- input
const MOVE_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (MOVE_KEYS.includes(key) || key === ' ') ev.preventDefault();
  ensureAudio();
  if (mode === 'title' && (key === 'enter' || key === ' ')) { startPlay(); return; }
  if (key === 'p' || key === 'escape') {
    if (mode === 'play') mode = 'pause';
    else if (mode === 'pause') mode = 'play';
    return;
  }
  if (key === 'r' && (mode === 'play' || mode === 'pause' || mode === 'win')) { restart(); return; }
  if ((key === 'e' || key === ' ') && mode === 'play') {
    playEvents(interact(state));
    if (state.won) mode = 'win';
    return;
  }
  keys.add(key);
});
window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  if (mode === 'title') { startPlay(); return; }
  if (mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const sx = ((ev.clientX - rect.left) / rect.width) * VIEW.w;
  const sy = ((ev.clientY - rect.top) / rect.height) * VIEW.h;
  clickTarget = {
    x: cam.x + (sx - VIEW.w / 2) / cam.zoom,
    y: cam.y + (sy - VIEW.h / 2) / cam.zoom,
  };
});

function startPlay() {
  mode = 'play';
  cam = { x: state.player.x, y: state.player.y, zoom: 1 };
  showBanner('Harbor Village', '渔港 · where every voyage begins');
  bleep(880, 0.16, 'triangle', 0.06);
}
function restart() {
  state = createGame();
  clickTarget = null;
  currentIslandId = 'harbor';
  mode = 'play';
  cam = { x: state.player.x, y: state.player.y, zoom: 1 };
  showBanner('Harbor Village', '渔港 · a new voyage');
}

function showBanner(title, sub) {
  banner = { title, sub, alpha: 0, age: 0 };
}

function readInput() {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx !== 0 || dy !== 0) {
    clickTarget = null;
  } else if (clickTarget) {
    const tx = clickTarget.x - state.player.x;
    const ty = clickTarget.y - state.player.y;
    if (Math.hypot(tx, ty) < 14) clickTarget = null;
    else { dx = tx; dy = ty; }
  }
  return { dx, dy, sprint: keys.has('shift') };
}

// ------------------------------------------------------------- camera
function updateCamera(dt) {
  if (mode === 'title') {
    // Slow golden-hour drift over the whole archipelago behind the title.
    cam.zoom = 0.42;
    cam.x = WORLD.w / 2 + Math.sin(renderTime * 0.07) * 130;
    cam.y = WORLD.h / 2 + Math.cos(renderTime * 0.05) * 60;
    return;
  }
  const targetZoom = mode === 'win' ? 0.7 : 1;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2.4);
  const tx = mode === 'win' ? LIGHTHOUSE.x - 629 : state.player.x;
  const ty = mode === 'win' ? LIGHTHOUSE.y + 40 : state.player.y;
  const k = Math.min(1, dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const halfW = VIEW.w / cam.zoom / 2, halfH = VIEW.h / cam.zoom / 2;
  cam.x = Math.max(Math.min(halfW, WORLD.w / 2), Math.min(WORLD.w - Math.min(halfW, WORLD.w / 2), cam.x));
  cam.y = Math.max(Math.min(halfH, WORLD.h / 2), Math.min(WORLD.h - Math.min(halfH, WORLD.h / 2), cam.y));
}

// ------------------------------------------------- screenshot staging
// ?shot=cover|harbor|cove|win freezes an exact mid-game moment so the
// entry screenshots are real renders of real game states.
function stageShot(name) {
  const s = createGame();
  const take = (...idx) => idx.forEach((i) => { s.crystals[i] = true; });
  const recount = () => { s.crystalCount = s.crystals.filter(Boolean).length; };
  if (name === 'cover') {
    // Golden hour on the lighthouse cliff, archipelago spread below.
    take(0, 1, 2, 3, 4, 5, 6); // 7 / 12
    s.quests.parcel = { stage: 2, done: true };
    s.quests.braziers = { stage: 1, lit: [true, true, true], done: true };
    s.player.x = 2640; s.player.y = 1112; s.player.dir = -1;
    s.clock = 17 * 60 + 35; s.t = 754; s.stamina = 0.82;
    s.toast = { text: 'Two quests done — 5 tide crystals to go!', until: 9999 };
    cam = { x: 1650, y: 760, zoom: 0.42 };
    mode = 'play';
  } else if (name === 'harbor') {
    // Village life: parcel on the back, first brazier already burning.
    take(0, 1); // 2 / 12
    s.quests.parcel = { stage: 1, done: false };
    s.quests.braziers = { stage: 1, lit: [true, false, false], done: false };
    s.player.x = 612; s.player.y = 1348; s.player.dir = 1;
    s.clock = 16 * 60 + 52; s.t = 186; s.stamina = 0.94;
    cam = { x: 620, y: 1212, zoom: 1 };
    mode = 'play';
    banner = { title: 'Harbor Village', sub: '渔港 · light the braziers before dark', alpha: 1, age: 1 };
  } else if (name === 'cove') {
    // Dusk among the crystal shards of Crystal Cove.
    take(0, 1, 2, 3, 4, 5); // 6 / 12
    s.quests.parcel = { stage: 2, done: true };
    s.player.x = 1660; s.player.y = 600; s.player.dir = 1;
    s.clock = 18 * 60 + 22; s.t = 512; s.stamina = 0.67;
    s.toast = { text: 'Tide crystal collected!  6 / 12', until: 9999 };
    cam = { x: 1760, y: 540, zoom: 1 };
    mode = 'play';
    banner = { title: 'Crystal Cove', sub: '水晶湾 · where the tide leaves its jewels', alpha: 1, age: 1 };
  } else if (name === 'win') {
    take(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    s.quests.parcel = { stage: 2, done: true };
    s.quests.braziers = { stage: 1, lit: [true, true, true], done: true };
    s.quests.cat = { stage: 3, done: true };
    s.cat.x = 764; s.cat.y = 1137;
    s.player.x = 2790; s.player.y = 1015; s.player.dir = -1;
    s.clock = 18 * 60 + 52; s.t = 1084;
    s.lighthouseLit = true; s.won = true; s.winTime = 1084;
    cam = { x: 2161, y: 700, zoom: 0.7 };
    mode = 'win';
  } else {
    return false;
  }
  recount();
  state = s;
  renderTime = 12.34; // fixed animation phase: reproducible frames
  return true;
}

const shotName = new URLSearchParams(location.search).get('shot');
const shotMode = shotName ? stageShot(shotName) : false;

// ------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    renderTime += dt;
    if (mode === 'play') {
      playEvents(step(state, readInput(), dt));
      const isle = islandAt(state.player.x, state.player.y);
      if (isle && isle.id !== currentIslandId) {
        currentIslandId = isle.id;
        showBanner(isle.name, `${isle.zh} · Mistbound Isles`);
      }
    }
    if (banner) {
      banner.age += dt;
      banner.alpha = banner.age < 0.5 ? banner.age / 0.5
        : banner.age > 2.6 ? Math.max(0, 1 - (banner.age - 2.6) / 0.8) : 1;
      if (banner.age > 3.5) banner = null;
    }
    updateCamera(dt);
  }

  drawWorld(ctx, state, decor, cam, VIEW, renderTime);
  if (mode === 'title') {
    drawTitle(ctx, VIEW, renderTime);
  } else {
    const obj = objective(state);
    const prompt = mode === 'play' ? nearestInteractable(state) : null;
    drawHUD(ctx, state, VIEW, cam, obj, prompt, renderTime, banner);
    if (mode === 'pause') drawPause(ctx, VIEW);
    if (mode === 'win') drawWin(ctx, state, VIEW, renderTime);
  }
  if (shotMode) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
