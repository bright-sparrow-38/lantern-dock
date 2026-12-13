// Lantern Dock — entry point. Wires the canvas, the fixed-step loop, mouse
// and keyboard input, the button actions drawn by render.js, and (only when
// ?shot= is present) the screenshot autopilot. The simulation itself lives
// in sim.js and never touches the DOM.

import { createGame, update, endDay, sellBasket, startNextDay, W, H } from './sim.js';
import { render, buttons } from './render.js';
import { loadSave, storeSave, defaultSave } from './save.js';
import { UPGRADES, BAITS } from './fishdata.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { createAutopilot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
ctx.imageSmoothingEnabled = false;

// Letterbox the fixed 1280×800 stage: the canvas scales to fit the window
// while keeping its aspect ratio, centred, never stretched.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.left = '50%';
  canvas.style.top = '50%';
  canvas.style.transform = 'translate(-50%, -50%)';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 7 : (Date.now() % 100000));

// Screenshot runs use a fresh, seeded save (with a little starting coin so
// the shop shot can show a real purchase) and never touch the player's save.
const save = shot ? defaultSave() : loadSave();
const G = createGame(save, seed);
G.timeScale = 1;
if (shot) {
  save.coins = 260;
  buyUpgrade('rod');           // one honest purchase so the shop shows an OWNED shelf
  G.dayLeft = 175;             // early dusk light, with time for three honest catches
}
const autopilot = shot ? createAutopilot(G, shot) : null;
window.__game = G;
window.__shotReady = false;

// Losing focus pauses the evening (screenshot runs are exempt: headless
// pages report focus differently and must never stall).
if (!shot) {
  window.addEventListener('blur', () => { G.paused = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.paused = true; });
}

// ---- input ----
const input = { held: false, pressed: false, released: false, recast: false };
let pointerHeld = false, spaceHeld = false;

function refreshHeld() { input.held = pointerHeld || spaceHeld; }

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}

function hitButton(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const p = canvasPos(e);
  const b = hitButton(p.x, p.y);
  if (b) { doAction(b.action, b.data); return; }
  pointerHeld = true; input.pressed = true; refreshHeld();
});
window.addEventListener('pointerup', () => {
  if (pointerHeld) { pointerHeld = false; input.released = true; refreshHeld(); }
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); initAudio(); if (!spaceHeld) { spaceHeld = true; input.pressed = true; refreshHeld(); } }
  else if (e.code === 'KeyC') input.recast = true;
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyB') doAction(G.overlay === 'shop' ? 'close-overlay' : 'open-shop');
  else if (e.code === 'KeyL') doAction(G.overlay === 'codex' ? 'close-overlay' : 'open-codex');
  else if (e.code === 'Escape') doAction('close-overlay');
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') { spaceHeld = false; input.released = true; refreshHeld(); }
});

// ---- button actions ----
function buyUpgrade(id) {
  const up = UPGRADES.find((u) => u.id === id);
  const owned = save.upgrades[id];
  if (!up || owned >= 3) return false;
  const price = up.levels[owned].price;
  if (save.coins < price) { sfx.deny(); return false; }
  save.coins -= price;
  save.upgrades[id] = owned + 1;
  storeSave(save);
  sfx.buy();
  return true;
}

function doAction(action, data) {
  initAudio();
  switch (action) {
    case 'open-shop': G.overlay = 'shop'; sfx.ui(); break;
    case 'open-codex': G.overlay = 'codex'; sfx.ui(); break;
    case 'close-overlay': G.overlay = null; sfx.ui(); break;
    case 'bait':
      if (save.upgrades.bait >= BAITS[data].unlock) { G.baitIdx = data; sfx.ui(); }
      break;
    case 'recast': input.recast = true; break;
    case 'dismiss-catch':
      if (G.dayLeft <= 0) endDay(G); else G.mode = 'idle';
      sfx.ui(); break;
    case 'sell-all': if (sellBasket(G) > 0) sfx.coin(); break;
    case 'buy': buyUpgrade(data); break;
    case 'next-day': startNextDay(G); break;
    case 'resume': G.paused = false; sfx.ui(); break;
  }
}

// ---- main loop: fixed substeps so a scaled-up clock stays stable ----
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const frameInput = autopilot ? autopilot() : input;
  let scaled = G.paused ? 0 : dt * (G.timeScale || 1);
  while (scaled > 0) {
    const step = Math.min(0.033, scaled);
    update(G, step, frameInput);
    frameInput.pressed = false; frameInput.released = false; frameInput.recast = false;
    scaled -= step;
  }
  if (!autopilot) { input.pressed = false; input.released = false; input.recast = false; }
  render(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
