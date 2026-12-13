// Lantern Dock — renderer. Everything is drawn in code on one 1280×800
// canvas: pixel sprites are tiny character maps painted rect by rect, the
// dusk sky and cutaway water are layered gradients, and the HUD/panels are
// canvas-drawn with a per-frame button registry that main.js hit-tests.
// No image assets, no fonts to load — the game renders identically offline.

import { SPECIES, BAITS, UPGRADES, RARITIES, LAYERS } from './fishdata.js';
import { W, H, WATER_Y, DOCK_X, nightFactor, dayProgress, tensionLimit, basketValue, currentBait, lampVision, questProgress } from './sim.js';

// Buttons drawn this frame: {x,y,w,h,action,data}. main.js reads this after
// each render to resolve clicks, so what you see is exactly what you can tap.
export const buttons = [];
function button(x, y, w, h, action, data = null) { buttons.push({ x, y, w, h, action, data }); }

// ---- pixel sprite maps ('.' empty, B body, F fin, M mark, E eye, G glow) ----
const FISH_SHAPES = {
  slim: [
    '....FF..........',
    '..FBBBBB.....FF.',
    '.FBBBBBBBBB.FFF.',
    'FBBEBBBBBBBBF...',
    'FBBMBBBBBBBBF...',
    '.FBBBBBBBBB.FFF.',
    '..FBBBBB.....FF.',
    '....FF..........'],
  round: [
    '...FFFF....',
    '.FBBBBBBF..',
    'FBBBBBBBBF.',
    'FBBEBBBBBFF',
    'FBBMBBBBBFF',
    'FBBBBBBBBF.',
    '.FBBBBBBF..',
    '...FFFF....'],
  perch: [
    '....FFFFF.....',
    '..FBBBBBBBF...',
    '.FBBFBBFBBBF..',
    'FBBEBBFBBFBFF.',
    'FBBMBBFBBFBFF.',
    '.FBBFBBFBBBF..',
    '..FBBBBBBBF...',
    '....FFFFF.....'],
  pike: [
    '.....FFF............',
    '...FBBBBBB.......FF.',
    '.FBBBBBBBBBBB..FFF..',
    'FBBEBBBBBBBBBBFF....',
    'FBBMBBBBBBBBBBFF....',
    '.FBBBBBBBBBBB..FFF..',
    '...FBBBBBB.......FF.',
    '.....FFF............'],
  eel: [
    '....................',
    '.BBBBBBBBBBBBBBBFF..',
    'BBEBBBBBBBBBBBBBF...',
    'BBMBBBBBBBBBBBBBF...',
    '.BBBBBBBBBBBBBBBFF..',
    '....................'],
};

const FISHER = [
  '....HHHH....',
  '..HHHHHHHH..',
  '....SSSS....',
  '....SSSS....',
  '...CCCCCC...',
  '..CCCCCCCC..',
  '..CC.CC.CC..',
  '...PPPPPP...',
  '...PP..PP...',
  '...PP..PP...',
  '..BBB..BBB..',
];
const FISHER_PAL = { H: '#d8b25e', S: '#e8b48a', C: '#3e6e8e', P: '#4a3b5e', B: '#2c2118' };

function drawPixels(ctx, map, pal, x, y, px, flip = false) {
  const w = map[0].length;
  for (let r = 0; r < map.length; r++) {
    for (let c = 0; c < w; c++) {
      const ch = map[r][flip ? w - 1 - c : c];
      if (ch === '.' || !pal[ch]) continue;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(x + c * px, y + r * px, px, px);
    }
  }
}

export function drawFishSprite(ctx, species, x, y, px, dir = 1, silhouette = false) {
  const map = FISH_SHAPES[species.shape];
  const pal = silhouette
    ? { B: '#1c2438', F: '#141b2c', M: '#1c2438', E: '#1c2438', G: '#1c2438' }
    : { B: species.body, F: species.fin, M: species.mark, E: '#10131c', G: '#fff6b0' };
  const w = map[0].length * px, h = map.length * px;
  if (!silhouette && species.glow) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, w * 0.9);
    g.addColorStop(0, 'rgba(255,244,170,0.35)');
    g.addColorStop(1, 'rgba(255,244,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, y - w, w * 2, w * 2);
  }
  drawPixels(ctx, map, pal, x - w / 2, y - h / 2, px, dir < 0);
  if (!silhouette && species.glow) { // the little lamp organ
    ctx.fillStyle = '#fff6b0';
    ctx.fillRect(x + dir * w * 0.28 - px / 2, y + h * 0.18, px, px);
  }
}

// ---- colour helpers for the dusk → night sky ----
function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: (i * 173) % W, y: (i * 97) % 300, s: (i % 3) + 1, p: i * 1.7 }));

function text(ctx, str, x, y, { size = 16, color = '#f4ead8', align = 'left', bold = true } = {}) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Courier New", monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,8,20,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,14,30,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#e8b64d'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(232,182,77,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
}

function drawButton(ctx, x, y, w, h, label, action, { data = null, disabled = false, accent = false, size = 15 } = {}) {
  ctx.fillStyle = disabled ? '#3a3f52' : accent ? '#b97e26' : '#2c4a6e';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = disabled ? '#565d75' : '#f4ead8'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  text(ctx, label, x + w / 2, y + h / 2, { size, align: 'center', color: disabled ? '#9aa3b8' : '#fff8e8' });
  if (!disabled) button(x, y, w, h, action, data);
}

// ---- the scene ----
export function render(ctx, G) {
  buttons.length = 0;
  const nf = nightFactor(G);
  drawSky(ctx, G, nf);
  drawWater(ctx, G, nf);
  drawDock(ctx, G, nf);
  drawLineAndBobber(ctx, G);
  // A great shadow cruises the deep now and then — pure atmosphere, and a
  // promise of what the Deep Lure might meet.
  ctx.save();
  ctx.globalAlpha = 0.16;
  const shadowX = ((G.t * 17) % 1700) - 220;
  drawFishSprite(ctx, SPECIES[11], shadowX, 648 + Math.sin(G.t * 0.5) * 12, 7.5, 1, true);
  ctx.restore();
  for (const f of G.fishes) {
    const bob = Math.sin(f.phase) * 2.5;
    const hooked = G.mode === 'reeling' && f === G.target;
    const curious = f === G.target && (f.state === 'approach' || f.state === 'nibble');
    drawFishSprite(ctx, f.species, f.x, f.y + bob, hooked ? 3.6 : curious ? 3.3 : 2.6, f.dir);
    if (f.state === 'nibble' || (G.mode === 'bite' && f === G.target)) {
      text(ctx, '!', f.x, f.y - 34, { size: 30, color: '#ffd94d', align: 'center' });
    }
  }
  drawParticles(ctx, G);
  if (G.weather === 'rain') drawRain(ctx, G);
  drawNightOverlay(ctx, G, nf);
  drawHud(ctx, G);
  drawQuests(ctx, G);
  if (G.paused) drawPause(ctx, G);
  if (G.mode === 'caught' && G.lastCatch) drawCatchCard(ctx, G);
  if (G.mode === 'lost') drawLostBanner(ctx, G);
  if (G.mode === 'dayend') drawDayEnd(ctx, G);
  if (G.overlay === 'shop') drawShop(ctx, G);
  if (G.overlay === 'codex') drawCodex(ctx, G);
}

function drawSky(ctx, G, nf) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, lerpColor('#43306e', '#070b1e', nf));
  g.addColorStop(0.55, lerpColor('#a84e6e', '#16224a', nf));
  g.addColorStop(1, lerpColor('#f2a65a', '#2c3a63', nf));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y);
  // stars fade in with the night
  ctx.fillStyle = '#fff8e8';
  for (const s of STARS) {
    ctx.globalAlpha = nf * (0.4 + 0.6 * Math.abs(Math.sin(G.t * 0.8 + s.p)));
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  // the setting sun hands over to the moon
  const sunY = 330 + dayProgress(G) * 90;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(1010, sunY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.beginPath(); ctx.arc(170 + dayProgress(G) * 120, 300 - dayProgress(G) * 190, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#a84e6e', '#16224a', nf);
  ctx.beginPath(); ctx.arc(178 + dayProgress(G) * 120, 294 - dayProgress(G) * 190, 16, 0, Math.PI * 2); ctx.fill();
  // far shore hills
  ctx.fillStyle = lerpColor('#5e3a5e', '#0d1526', nf);
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER_Y - 26 - Math.abs(Math.sin(x * 0.011)) * 46);
  ctx.lineTo(W, WATER_Y); ctx.fill();
}

function drawWater(ctx, G, nf) {
  // underwater cutaway
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, lerpColor('#2e7d8e', '#123a5e', nf));
  g.addColorStop(1, lerpColor('#14424e', '#050f22', nf));
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // dusk light rays slanting down, gone by full night
  ctx.save();
  ctx.globalAlpha = (1 - nf) * 0.13;
  ctx.fillStyle = '#ffe9b0';
  for (let i = 0; i < 5; i++) {
    const x = 520 + i * 150 + Math.sin(G.t * 0.3 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y); ctx.lineTo(x + 42, WATER_Y); ctx.lineTo(x + 130, H); ctx.lineTo(x + 30, H);
    ctx.fill();
  }
  ctx.restore();
  // lake bed: rocks and weed silhouettes
  ctx.fillStyle = 'rgba(6,18,28,0.85)';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 16 - Math.abs(Math.sin(x * 0.02 + 2)) * 22);
  ctx.lineTo(W, H); ctx.fill();
  ctx.strokeStyle = 'rgba(20,80,60,0.8)'; ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const x = 400 + i * 62, sway = Math.sin(G.t * 0.9 + i * 1.3) * 7;
    ctx.beginPath(); ctx.moveTo(x, H - 18);
    ctx.quadraticCurveTo(x + sway, H - 60, x + sway * 1.8, H - 92 - (i % 3) * 16); ctx.stroke();
  }
  // surface: animated wave glints + the lantern's shimmering reflection
  ctx.fillStyle = 'rgba(255,244,200,0.75)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 97 + Math.sin(G.t * 1.4 + i) * 16) % W;
    const y = WATER_Y + 3 + (i % 4) * 5;
    ctx.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(G.t + i * 2.1));
    ctx.fillRect(x, y, 14 + (i % 3) * 8, 2);
  }
  ctx.globalAlpha = 1;
  const rg = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 150);
  rg.addColorStop(0, 'rgba(255,190,90,0.55)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(298 + Math.sin(G.t * 2) * 4, WATER_Y, 30, 150);
  // the sun's golden road across the water, brightest at dusk
  const sg = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 190);
  sg.addColorStop(0, `rgba(255,205,110,${0.5 * (1 - nf) + 0.08})`); sg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(982 + Math.sin(G.t * 1.6) * 6, WATER_Y, 58, 190);
  ctx.fillStyle = 'rgba(255,230,160,0.8)';
  for (let i = 0; i < 16; i++) {
    const y = WATER_Y + 6 + i * 11;
    const wob = Math.sin(G.t * 3 + i * 1.7) * (4 + i * 1.2);
    ctx.globalAlpha = (0.75 - i * 0.04) * (1 - nf * 0.7);
    ctx.fillRect(1004 + wob, y, 16 + i * 2.2, 2.5);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, WATER_Y - 1, W, 2);
}

function drawDock(ctx, G, nf) {
  // posts down into the water, then the plank deck
  ctx.fillStyle = '#4a3220';
  for (const x of [30, 130, 230, 316]) ctx.fillRect(x, WATER_Y - 42, 14, 130);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, WATER_Y - 52, DOCK_X + 18, 16);
  ctx.fillStyle = '#8e6136';
  for (let x = 4; x < DOCK_X + 12; x += 34) ctx.fillRect(x, WATER_Y - 52, 30, 4);
  // the lantern post and its warm halo (the game's namesake light)
  ctx.fillStyle = '#3a2818'; ctx.fillRect(298, WATER_Y - 168, 8, 118);
  ctx.fillRect(286, WATER_Y - 176, 32, 8);
  const flicker = 0.9 + Math.sin(G.t * 9) * 0.05 + Math.sin(G.t * 23) * 0.04;
  const glowR = (175 + 175 * lampVision(G)) * flicker;
  const lg = ctx.createRadialGradient(302, WATER_Y - 156, 4, 302, WATER_Y - 156, glowR);
  lg.addColorStop(0, 'rgba(255,205,105,0.7)'); lg.addColorStop(0.4, 'rgba(255,190,90,0.32)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lg; ctx.fillRect(302 - glowR, WATER_Y - 156 - glowR, glowR * 2, glowR * 2);
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(294, WATER_Y - 168, 16, 20);
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 2; ctx.strokeRect(294, WATER_Y - 168, 16, 20);
  // bucket of today's catch and a coil of rope
  ctx.fillStyle = '#5e7d8e'; ctx.fillRect(96, WATER_Y - 84, 40, 32);
  ctx.fillStyle = '#48626e'; ctx.fillRect(92, WATER_Y - 88, 48, 6);
  if (G.basket.length) drawFishSprite(ctx, G.basket[G.basket.length - 1].species, 116, WATER_Y - 92, 1.6, 1);
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(200, WATER_Y - 58, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(200, WATER_Y - 58, 8, 0, Math.PI * 2); ctx.stroke();
  // the fisher and the bending rod (golden once the logbook is complete)
  drawPixels(ctx, FISHER, FISHER_PAL, 232, WATER_Y - 118, 3.4);
  const bend = G.rodBend;
  const tipX = 348 + bend * 26, tipY = 292 + bend * 34;
  ctx.strokeStyle = G.save.goldenRod ? '#e8b64d' : '#2c2118'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(268, WATER_Y - 88);
  ctx.quadraticCurveTo(320, 300 - bend * 10, tipX, tipY);
  ctx.stroke();
  G._rodTip = { x: tipX, y: tipY };
}

function drawLineAndBobber(ctx, G) {
  const tip = G._rodTip || { x: 348, y: 292 };
  const b = G.bobber;
  ctx.strokeStyle = 'rgba(244,234,216,0.9)'; ctx.lineWidth = 1.6;
  if (G.mode === 'flying') {
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    drawBobber(ctx, b.x, b.y);
  } else if (G.mode === 'waiting' || G.mode === 'bite') {
    const by = WATER_Y - 4 + b.dip + Math.sin(G.t * 2.2) * 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, by) - 8, b.x, by); ctx.stroke();
    drawBobber(ctx, b.x, by);
    // line continues down to the hook and bait
    ctx.beginPath(); ctx.moveTo(b.x, by + 6); ctx.lineTo(G.hook.x, G.hook.y); ctx.stroke();
    ctx.fillStyle = currentBait(G).color;
    ctx.fillRect(G.hook.x - 4, G.hook.y - 3, 8, 6);
    if (G.mode === 'bite') {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.x, by, 22 + Math.sin(G.t * 14) * 4, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (G.mode === 'reeling' && G.target) {
    const f = G.target;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + f.x) / 2, WATER_Y - 30, f.x, f.y); ctx.stroke();
    drawBobber(ctx, (tip.x + f.x) / 2, WATER_Y - 3 + Math.sin(G.t * 9) * 2);
  }
}

function drawBobber(ctx, x, y) {
  ctx.fillStyle = '#e84d4d'; ctx.fillRect(x - 5, y - 8, 10, 6);
  ctx.fillStyle = '#f4ead8'; ctx.fillRect(x - 5, y - 2, 10, 5);
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = 1 - p.t / p.life;
    if (p.kind === 'drop') { ctx.fillStyle = `rgba(190,230,255,${a})`; ctx.fillRect(p.x, p.y, 3, 3); }
    else if (p.kind === 'bubble') { ctx.strokeStyle = `rgba(200,240,255,${a * 0.8})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.stroke(); }
    else { ctx.fillStyle = `rgba(255,230,140,${a})`; ctx.fillRect(p.x, p.y, 3, 3); }
  }
  ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = 2;
  for (const r of G.ripples) {
    ctx.globalAlpha = 1 - r.t / 1.1;
    ctx.beginPath(); ctx.ellipse(r.x, WATER_Y + 3, r.r, r.r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Rain: slanted streaks over the whole scene and rings where drops strike
// the surface. Positions are hash-scattered from the clock so the pattern
// is lively but allocation-free.
function drawRain(ctx, G) {
  ctx.fillStyle = 'rgba(70,90,130,0.14)';
  ctx.fillRect(0, 0, W, WATER_Y);
  ctx.strokeStyle = 'rgba(190,220,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const speed = 620 + (i % 5) * 60;
    const x = ((i * 173 + G.t * 140) % (W + 80)) - 40;
    const y = ((i * 211 + G.t * speed) % (WATER_Y + 30)) - 15;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,245,255,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    const cycle = (G.t * 1.4 + i * 0.37) % 1;
    const x = (i * 263) % W;
    ctx.globalAlpha = 1 - cycle;
    ctx.beginPath();
    ctx.ellipse(x, WATER_Y + 3, 3 + cycle * 13, (3 + cycle * 13) * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Night darkens the underwater view except inside the lantern's reach —
// upgrading the lantern literally lets you see (and attract) more at night.
function drawNightOverlay(ctx, G, nf) {
  if (nf <= 0.02) return;
  const vision = lampVision(G);
  const radius = 260 + vision * 900;
  const g = ctx.createRadialGradient(302, WATER_Y - 156, 60, 302, WATER_Y - 156, radius);
  g.addColorStop(0, 'rgba(4,6,20,0)');
  g.addColorStop(0.75, `rgba(4,6,20,${0.25 * nf})`);
  g.addColorStop(1, `rgba(4,6,20,${0.62 * nf})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
}

function drawHud(ctx, G) {
  ctx.fillStyle = 'rgba(12,10,26,0.82)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#e8b64d'; ctx.fillRect(0, 56, W, 2);
  text(ctx, 'LANTERN DOCK', 18, 20, { size: 21, color: '#ffd94d' });
  text(ctx, `Evening ${G.day} · ${G.weather === 'rain' ? '☔ Rain — rare fish stir!' : '☀ Clear'}`, 18, 42, { size: 13, color: G.weather === 'rain' ? '#9fd8ff' : '#c8bfa8' });
  // evening clock: a bar that fills as dusk deepens into night
  ctx.fillStyle = '#2c3552'; ctx.fillRect(250, 18, 300, 16);
  const cg = ctx.createLinearGradient(250, 0, 550, 0);
  cg.addColorStop(0, '#f2a65a'); cg.addColorStop(0.6, '#a84e6e'); cg.addColorStop(1, '#2c3a63');
  ctx.fillStyle = cg; ctx.fillRect(250, 18, 300 * dayProgress(G), 16);
  ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 1; ctx.strokeRect(250, 18, 300, 16);
  text(ctx, `${Math.ceil(G.dayLeft)}s of light`, 400, 44, { size: 12, align: 'center', color: '#c8bfa8' });
  // money and today's counted catch — the running score of the evening
  text(ctx, `Coins ${G.save.coins}`, 640, 20, { size: 17, color: '#ffd94d' });
  text(ctx, `Catch #${G.basket.length}  ·  basket worth ${basketValue(G)} coins`, 640, 42, { size: 13, color: '#a8e0c8' });
  if (G.combo >= 2) {
    const bonus = G.combo >= 3 ? Math.min(50, (G.combo - 2) * 10) : 0;
    text(ctx, `🔥 Combo ×${G.combo}${bonus ? `  (+${bonus}% value)` : ''}`, 990, 26, { size: 15, align: 'right', color: '#ff9d5c' });
  }
  drawButton(ctx, 1010, 10, 118, 36, 'SHOP', 'open-shop');
  drawButton(ctx, 1140, 10, 118, 36, 'LOGBOOK', 'open-codex');

  // bait selector, bottom-left
  BAITS.forEach((bait, i) => {
    const x = 16 + i * 158, y = H - 64;
    const locked = G.save.upgrades.bait < bait.unlock;
    const sel = G.baitIdx === i;
    ctx.fillStyle = sel ? '#b97e26' : 'rgba(20,18,38,0.9)';
    ctx.fillRect(x, y, 148, 48);
    ctx.strokeStyle = sel ? '#ffd94d' : '#6e7d9e'; ctx.lineWidth = 2; ctx.strokeRect(x, y, 148, 48);
    ctx.fillStyle = bait.color; ctx.fillRect(x + 8, y + 8, 12, 12);
    text(ctx, locked ? `${bait.name} (locked)` : bait.name, x + 26, y + 14, { size: 12.5, color: locked ? '#8a93a8' : '#fff8e8' });
    text(ctx, bait.hint, x + 26, y + 33, { size: 12.5, color: '#c4d2de', bold: false });
    if (!locked) button(x, y, 148, 48, 'bait', i);
  });
  if (G.mode === 'waiting') drawButton(ctx, 660, H - 64, 170, 48, 'RECAST (C)', 'recast');

  // context hint, bottom-centre
  const hints = {
    idle: 'Hold mouse / SPACE to charge your cast — release to throw',
    charging: 'Release to cast!',
    flying: '…',
    waiting: 'Watch the fish below. When the bobber plunges, press fast!',
    bite: 'BITE! Press mouse / SPACE now!',
    reeling: 'Hold to reel, release to ease off. Keep tension in the green!',
    caught: 'Click to keep fishing',
    lost: '',
    dayend: '',
  };
  if (hints[G.mode] && !G.overlay && G.mode !== 'caught') text(ctx, hints[G.mode], W / 2, 128, { size: 15, align: 'center', color: '#f4ead8' });

  // cast power meter beside the fisher
  if (G.mode === 'charging') {
    ctx.fillStyle = 'rgba(12,10,26,0.85)'; ctx.fillRect(366, 240, 26, 190);
    const pg = ctx.createLinearGradient(0, 430, 0, 240);
    pg.addColorStop(0, '#7fd08a'); pg.addColorStop(0.7, '#ffd94d'); pg.addColorStop(1, '#e84d4d');
    ctx.fillStyle = pg; ctx.fillRect(369, 430 - 184 * G.power / 100, 20, 184 * G.power / 100);
    ctx.strokeStyle = '#f4ead8'; ctx.strokeRect(366, 240, 26, 190);
    text(ctx, 'POWER', 379, 222, { size: 12, align: 'center' });
  }

  // tension meter: the heart of the reel minigame
  if (G.mode === 'reeling' && G.target) {
    const r = G.reel, limit = tensionLimit(G);
    const x = 440, y = H - 158, w = 560;
    ctx.fillStyle = 'rgba(12,10,26,0.88)'; ctx.fillRect(x - 12, y - 34, w + 24, 122);
    text(ctx, `Reeling in a ${G.target.species.name} — distance ${Math.max(0, Math.ceil(r.dist))}m`, x + w / 2, y - 16, { size: 14, align: 'center', color: '#ffd94d' });
    ctx.fillStyle = '#3a3f52'; ctx.fillRect(x, y, w, 20);
    // The green zone carries diagonal stripes so it reads by pattern, not
    // colour alone.
    const gx = x + w * 28 / limit, gw = w * (78 - 28) / limit;
    ctx.fillStyle = 'rgba(127,208,138,0.85)';
    ctx.fillRect(gx, y, gw, 20);
    ctx.save();
    ctx.beginPath(); ctx.rect(gx, y, gw, 20); ctx.clip();
    ctx.strokeStyle = 'rgba(20,60,30,0.65)'; ctx.lineWidth = 3;
    for (let sx = gx - 20; sx < gx + gw + 20; sx += 13) {
      ctx.beginPath(); ctx.moveTo(sx, y + 20); ctx.lineTo(sx + 11, y); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = r.tension > 78 ? '#e84d4d' : '#ffd94d';
    ctx.fillRect(x, y, w * Math.min(1, r.tension / limit), 20);
    ctx.strokeStyle = '#f4ead8'; ctx.strokeRect(x, y, w, 20);
    // Danger zone: a flashing red frame while tension runs hot.
    if (r.tension > 78 && Math.sin(G.t * 10) > 0) {
      ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 3;
      ctx.strokeRect(x - 3, y - 3, w + 6, 26);
    }
    text(ctx, 'TENSION', x, y + 38, { size: 12 });
    text(ctx, `limit ${limit}`, x + w, y + 38, { size: 12, align: 'right' });
    if (r.struggleOn) text(ctx, 'IT\'S LUNGING!', x + w / 2, y + 38, { size: 14, align: 'center', color: '#ff8a8a' });
    // the fish's stamina: lunges and green-zone reeling wear it down
    ctx.fillStyle = '#3a3f52'; ctx.fillRect(x, y + 52, w, 12);
    ctx.fillStyle = r.stamina > 0.35 ? '#7fd08a' : '#e84d4d';
    ctx.fillRect(x, y + 52, w * Math.max(0, r.stamina), 12);
    ctx.strokeStyle = '#f4ead8'; ctx.strokeRect(x, y + 52, w, 12);
    text(ctx, 'FISH STAMINA', x, y + 76, { size: 12.5 });
    if (r.stamina <= 0.2) text(ctx, 'SPENT — bring it home!', x + w, y + 76, { size: 12.5, align: 'right', color: '#a8e0c8' });
  }

  if (G.messageT > 0 && G.message) {
    ctx.fillStyle = 'rgba(12,10,26,0.8)';
    const wpx = G.message.length * 9.5 + 36;
    ctx.fillRect(W / 2 - wpx / 2, 72, wpx, 36);
    text(ctx, G.message, W / 2, 90, { size: 16, align: 'center', color: '#ffe9b0' });
  }
}

// The evening's two quests, pinned under the top bar: text, progress and
// reward, ticked off in green the moment they pay out.
function drawQuests(ctx, G) {
  if (!G.quests.length || G.mode === 'dayend') return;
  const x = 946, y = 66, w = 318, h = 36 + G.quests.length * 52;
  ctx.fillStyle = 'rgba(12,10,26,0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#e8b64d'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  text(ctx, `EVENING QUESTS · day ${G.day}`, x + 12, y + 16, { size: 13, color: '#ffd94d' });
  G.quests.forEach((q, i) => {
    const qy = y + 36 + i * 52;
    const prog = questProgress(G, q);
    const shown = q.kind === 'heavy' ? `${prog.toFixed(1)}/${q.target.toFixed(1)} kg` : `${Math.min(prog, q.target)}/${q.target}`;
    text(ctx, q.done ? '✓' : '•', x + 12, qy + 9, { size: 15, color: q.done ? '#7fd08a' : '#ffd94d' });
    text(ctx, q.text, x + 30, qy + 9, { size: 12.5, color: q.done ? '#7fd08a' : '#f4ead8' });
    text(ctx, shown, x + 30, qy + 26, { size: 12, color: '#b8c4ce' });
    text(ctx, `+${q.reward} coins`, x + w - 10, qy + 26, { size: 12, align: 'right', color: '#ffd94d' });
    ctx.fillStyle = '#3a3f52'; ctx.fillRect(x + 30, qy + 36, w - 42, 7);
    ctx.fillStyle = q.done ? '#7fd08a' : '#e8b64d';
    ctx.fillRect(x + 30, qy + 36, (w - 42) * Math.min(1, prog / q.target), 7);
  });
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(6,5,16,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 300, 400, 200);
  text(ctx, 'PAUSED', 640, 352, { size: 30, align: 'center', color: '#ffd94d' });
  text(ctx, 'The dock waits for you.', 640, 388, { size: 15, align: 'center', color: '#c8bfa8' });
  drawButton(ctx, 540, 414, 200, 44, 'RESUME', 'resume', { accent: true });
}

function drawCatchCard(ctx, G) {
  const c = G.lastCatch, s = c.species, r = RARITIES[s.rarity];
  ctx.fillStyle = 'rgba(6,5,16,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 150, 600, 430);
  if (s.rarity >= 3) {   // epic and legendary catches get a gilded frame
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5; ctx.strokeRect(340, 150, 600, 430);
    ctx.strokeStyle = 'rgba(255,217,77,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(348, 158, 584, 414);
  }
  text(ctx, `CATCH #${c.count}!`, 640, 192, { size: 30, align: 'center', color: '#ffd94d' });
  text(ctx, '★'.repeat(s.rarity + 1), 640, 222, { size: 19, align: 'center', color: r.color });
  drawFishSprite(ctx, s, 640, 288, 6.2, 1);
  text(ctx, s.name, 640, 356, { size: 26, align: 'center', color: r.color });
  text(ctx, `${r.name} · ${LAYERS[s.layer]}`, 640, 382, { size: 14, align: 'center', color: '#c8bfa8' });
  text(ctx, `Weight ${c.kg.toFixed(1)} kg`, 470, 422, { size: 19, align: 'center' });
  text(ctx, `Value ${c.value} coins`, 810, 422, { size: 19, align: 'center', color: '#ffd94d' });
  let lineY = 452;
  if (c.bonusPct > 0) {
    text(ctx, `🔥 Combo ×${c.combo} bonus +${c.bonusPct}%  (base ${c.baseValue} coins)`, 640, lineY, { size: 15, align: 'center', color: '#ff9d5c' });
    lineY += 26;
  }
  if (c.isRecord) { text(ctx, '★ NEW PERSONAL BEST! ★', 640, lineY, { size: 16, align: 'center', color: '#a8e0c8' }); lineY += 26; }
  text(ctx, `Today: ${c.count} fish · basket worth ${c.dayValue} coins`, 640, Math.max(lineY, 490), { size: 15, align: 'center', color: '#b8c4ce' });
  drawButton(ctx, 500, 528, 280, 40, 'BACK TO THE DOCK', 'dismiss-catch', { accent: true });
}

function drawLostBanner(ctx, G) {
  ctx.fillStyle = 'rgba(6,5,16,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 300, 500, 150);
  text(ctx, 'IT GOT AWAY', 640, 344, { size: 26, align: 'center', color: '#ff8a8a' });
  text(ctx, G.lostText, 640, 384, { size: 15, align: 'center' });
  text(ctx, `Catch count stays at ${G.basket.length} · basket ${basketValue(G)} coins`, 640, 414, { size: 13, align: 'center', color: '#b8c4ce' });
}

function drawDayEnd(ctx, G) {
  ctx.fillStyle = 'rgba(6,5,16,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 270, 84, 740, 624);
  text(ctx, `Evening ${G.day} — the lanterns dim`, 640, 126, { size: 26, align: 'center', color: '#ffd94d' });
  const total = basketValue(G);
  text(ctx, `Today's catch: ${G.basket.length} fish · worth ${total} coins · best combo ×${G.bestCombo}`, 640, 158, { size: 17, align: 'center', color: '#a8e0c8' });
  const best = [...G.basket].sort((a, b) => b.value - a.value)[0];
  if (best) {
    drawFishSprite(ctx, best.species, 640, 212, 4.2, 1);
    text(ctx, `Best of the day: ${best.species.name}, ${best.kg.toFixed(1)} kg — ${best.value} coins`, 640, 252, { size: 15, align: 'center', color: RARITIES[best.species.rarity].color });
  } else {
    text(ctx, 'An empty basket tonight. The fish send their regards.', 640, 216, { size: 15, align: 'center' });
  }
  // the day's catch list, fish by fish
  text(ctx, '— TODAY\'S CATCH —', 640, 288, { size: 13, align: 'center', color: '#c8bfa8' });
  const lines = G.basket.slice(0, 7);
  lines.forEach((f, i) => {
    const ly = 316 + i * 30;
    drawFishSprite(ctx, f.species, 420, ly, 1.5, 1);
    text(ctx, `${f.species.name}`, 470, ly, { size: 14, color: RARITIES[f.species.rarity].color });
    text(ctx, `${f.kg.toFixed(1)} kg`, 690, ly, { size: 14, align: 'right' });
    text(ctx, `${f.value} coins`, 850, ly, { size: 14, align: 'right', color: '#ffd94d' });
  });
  if (G.basket.length > 7) text(ctx, `…and ${G.basket.length - 7} more in the bucket`, 640, 316 + 7 * 30, { size: 13, align: 'center', color: '#b8c4ce' });
  // quest results
  const qy = 316 + Math.max(lines.length, 1) * 30 + 18;
  text(ctx, '— EVENING QUESTS —', 640, qy, { size: 13, align: 'center', color: '#c8bfa8' });
  G.quests.forEach((q, i) => {
    const prog = questProgress(G, q);
    const shown = q.kind === 'heavy' ? `${prog.toFixed(1)}/${q.target.toFixed(1)} kg` : `${Math.min(prog, q.target)}/${q.target}`;
    text(ctx, q.done ? `✓ ${q.text}  (+${q.reward} coins)` : `✗ ${q.text}  (${shown})`, 640, qy + 26 + i * 24, { size: 14, align: 'center', color: q.done ? '#7fd08a' : '#b8c4ce' });
  });
  text(ctx, `Best evening ever: ${G.save.bestDayValue} coins · Lifetime catches: ${G.save.totalCatches} · Coins held: ${G.save.coins}`, 640, 648, { size: 13, align: 'center', color: '#b8c4ce' });
  drawButton(ctx, 350, 672, 250, 42, 'OPEN SHOP', 'open-shop');
  drawButton(ctx, 680, 672, 250, 42, 'TOMORROW EVENING →', 'next-day', { accent: true });
}

function drawShop(ctx, G) {
  ctx.fillStyle = 'rgba(6,5,16,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 140, 84, 1000, 620);
  text(ctx, 'DOCK SHOP', 640, 128, { size: 28, align: 'center', color: '#ffd94d' });
  text(ctx, `Today's catch is worth ${basketValue(G)} coins (${G.basket.length} fish) · You hold ${G.save.coins} coins`, 640, 162, { size: 17, align: 'center', color: '#a8e0c8' });
  drawButton(ctx, 490, 182, 300, 40, `SELL ALL FISH (+${basketValue(G)})`, 'sell-all', { accent: true, disabled: G.basket.length === 0 });
  UPGRADES.forEach((up, i) => {
    const x = 176 + i * 242, y = 248, w = 222, h = 330;
    const owned = G.save.upgrades[up.id];
    ctx.fillStyle = 'rgba(28,26,50,0.95)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#6e7d9e'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    text(ctx, up.name, x + w / 2, y + 26, { size: 17, align: 'center', color: '#ffd94d' });
    // level pips
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < owned ? '#ffd94d' : '#3a3f52';
      ctx.fillRect(x + w / 2 - 33 + p * 24, y + 46, 18, 10);
    }
    text(ctx, owned === 0 ? 'Not owned yet' : `Owned: ${up.levels[owned - 1].name}`, x + w / 2, y + 76, { size: 12.5, align: 'center', color: '#c8bfa8' });
    up.levels.forEach((lv, li) => {
      const ly = y + 104 + li * 56;
      const state = li < owned ? 'OWNED' : li === owned ? `${lv.price} coins` : 'locked';
      text(ctx, lv.name, x + 12, ly, { size: 14, color: li < owned ? '#7fd08a' : '#f4ead8' });
      text(ctx, lv.note, x + 12, ly + 19, { size: 12.5, color: '#c4d2de', bold: false });
      text(ctx, state, x + w - 12, ly, { size: 12, align: 'right', color: li < owned ? '#7fd08a' : '#ffd94d' });
    });
    if (owned < 3) {
      const next = up.levels[owned];
      drawButton(ctx, x + 16, y + h - 52, w - 32, 38, `BUY — ${next.price}c`, 'buy', { data: up.id, disabled: G.save.coins < next.price, accent: G.save.coins >= next.price });
    } else {
      text(ctx, 'FULLY UPGRADED', x + w / 2, y + h - 32, { size: 14, align: 'center', color: '#7fd08a' });
    }
  });
  text(ctx, 'Sell fish to earn coins. Better gear lands bigger, rarer fish — and night fish pay best.', 640, 612, { size: 13.5, align: 'center', color: '#b8c4ce' });
  drawButton(ctx, 1090, 100, 44, 36, 'X', 'close-overlay');
  if (G.mode === 'dayend') drawButton(ctx, 490, 640, 300, 40, 'SELL & TOMORROW', 'next-day', { accent: true });
}

function drawCodex(ctx, G) {
  ctx.fillStyle = 'rgba(6,5,16,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 90, 70, 1100, 650);
  const found = SPECIES.filter((s) => G.save.codex[s.id]).length;
  text(ctx, 'FISHING LOGBOOK', 640, 112, { size: 27, align: 'center', color: '#ffd94d' });
  text(ctx, `${found}/12 species discovered · Today: ${G.basket.length} fish worth ${basketValue(G)} coins · Lifetime catches: ${G.save.totalCatches}`, 640, 142, { size: 15, align: 'center', color: '#a8e0c8' });
  if (G.save.goldenRod) {
    ctx.fillStyle = '#b97e26'; ctx.fillRect(440, 152, 400, 26);
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; ctx.strokeRect(440, 152, 400, 26);
    text(ctx, '★ COLLECTION COMPLETE — GOLDEN ROD ★', 640, 165, { size: 13, align: 'center', color: '#fff3b0' });
  }
  SPECIES.forEach((s, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 122 + col * 266, y = 192 + row * 150, w = 250, h = 140;
    const entry = G.save.codex[s.id];
    ctx.fillStyle = 'rgba(28,26,50,0.95)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = entry ? RARITIES[s.rarity].color : '#4a5068'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    drawFishSprite(ctx, s, x + w / 2, y + 46, 3.1, 1, !entry);
    if (entry) {
      text(ctx, s.name, x + w / 2, y + 88, { size: 15, align: 'center', color: RARITIES[s.rarity].color });
      text(ctx, `${RARITIES[s.rarity].name} · ${LAYERS[s.layer]}`, x + w / 2, y + 108, { size: 12.5, align: 'center', color: '#d4cbb2' });
      text(ctx, `Record ${entry.bestKg.toFixed(1)} kg · caught ×${entry.count}`, x + w / 2, y + 128, { size: 12, align: 'center', color: '#a8e0c8' });
    } else {
      text(ctx, '???', x + w / 2, y + 88, { size: 15, align: 'center', color: '#8a93a8' });
      text(ctx, `Not yet caught — look in the ${LAYERS[s.layer]}`, x + w / 2, y + 112, { size: 12.5, align: 'center', color: '#c4d2de' });
    }
  });
  const today = G.basket.map((f) => `${f.species.name} ${f.value}c`).join('  ·  ');
  text(ctx, today ? `In today's basket: ${today}` : 'Today\'s basket is empty — cast a line!', 640, 688, { size: 13, align: 'center', color: '#d8d2c0' });
  drawButton(ctx, 1130, 86, 44, 36, 'X', 'close-overlay');
}
