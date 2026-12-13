// Lantern Dock — simulation: the cast → bite → reel → catch loop, fish AI,
// the dusk-to-night day clock and the tension physics of the reel minigame.
// Rendering reads this state; input arrives as a tiny {held, pressed,
// released, recast} struct each frame, so keyboard, mouse and the
// screenshot autopilot all drive the exact same code paths.

import { SPECIES, BAITS, RARITIES, QUEST_TEMPLATES, fishValue } from './fishdata.js';
import { recordCatch, storeSave } from './save.js';
import { sfx } from './audio.js';

export const W = 1280, H = 800;
export const WATER_Y = 402;                 // surface line; everything below is the cutaway
export const DOCK_X = 330;                  // right edge of the wooden dock
export const DAY_LEN = 180;                 // one evening, dusk to deep night, in seconds
const LAYER_Y = [472, 592, 712];            // hook/fish centre heights per water layer
const ROD_TIP = { x: 348, y: 292 };         // where the line leaves the rod

// Deterministic RNG (mulberry32) so ?seed= screenshot runs are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(save, seed) {
  const G = {
    save, rng: makeRng(seed), t: 0,
    mode: 'idle', overlay: null,
    weather: 'clear', combo: 0, rippleT: 0, paused: false,
    quests: [], bestCombo: 0,
    dayStats: freshDayStats(),
    dayLeft: DAY_LEN, day: save.daysFished + 1,
    baitIdx: 0, power: 0, powerDir: 1,
    bobber: { x: ROD_TIP.x, y: ROD_TIP.y, tx: 0, flyT: 0, dip: 0 },
    hook: { x: 0, y: 0 },
    fishes: [], target: null, biteT: 0, nibbleT: 0, waitT: 0,
    reel: { dist: 100, tension: 0, struggleT: 0, struggleOn: false, stamina: 1, creakT: 0, reelSfxT: 0 },
    basket: [], lastCatch: null, lostText: '',
    message: '', messageT: 0,
    particles: [], ripples: [],
    rodBend: 0, castCount: 0,
  };
  G.weather = G.rng() < 0.4 ? 'rain' : 'clear';   // each evening rolls its own weather
  dealQuests(G);
  for (let i = 0; i < 11; i++) spawnFish(G, true);
  return G;
}

export const dayProgress = (G) => 1 - G.dayLeft / DAY_LEN;
// Night factor ramps in over the second half of the evening; it darkens the
// sky, raises rare-fish spawn weights and is what the lantern fights against.
export const nightFactor = (G) => Math.min(1, Math.max(0, (dayProgress(G) - 0.4) / 0.5));
export const tensionLimit = (G) => [100, 115, 132, 155][G.save.upgrades.line];
export const reelSpeedMult = (G) => [1, 1.25, 1.5, 1.9][G.save.upgrades.rod];
export const lampVision = (G) => [0.15, 0.45, 0.75, 1][G.save.upgrades.lamp];
export const basketValue = (G) => G.basket.reduce((s, f) => s + f.value, 0);
export const currentBait = (G) => BAITS[G.baitIdx];

function say(G, text, dur = 2.6) { G.message = text; G.messageT = dur; }

function freshDayStats() {
  return { total: 0, byLayer: [0, 0, 0], maxKg: 0, rainCatches: 0, rareCatches: 0, distinct: [], glowCatches: 0, nightRare: 0 };
}

// Deal the evening's two quests: distinct templates, rain quests only when
// it is actually raining.
export function dealQuests(G) {
  const pool = QUEST_TEMPLATES.filter((t) => !t.rainOnly || G.weather === 'rain');
  const picks = [];
  while (picks.length < 2 && pool.length) {
    const i = Math.floor(G.rng() * pool.length);
    picks.push(pool.splice(i, 1)[0]);
  }
  G.quests = picks.map((t) => ({ kind: t.kind, ...t.make(G.day, G.rng), done: false }));
}

export function questProgress(G, q) {
  const s = G.dayStats;
  switch (q.kind) {
    case 'layer': return s.byLayer[q.layer];
    case 'heavy': return s.maxKg;
    case 'total': return s.total;
    case 'rain': return s.rainCatches;
    case 'rare': return s.rareCatches;
    case 'value': return basketValue(G);
    case 'combo': return G.bestCombo;
    case 'distinct': return s.distinct.length;
    case 'glow': return s.glowCatches;
    case 'nightrare': return s.nightRare;
    default: return 0;
  }
}

// Pay out any quest whose target is met. Called after every landed fish,
// the only moment progress can change.
function checkQuests(G) {
  for (const q of G.quests) {
    if (!q.done && questProgress(G, q) >= q.target) {
      q.done = true;
      G.save.coins += q.reward;
      storeSave(G.save);
      say(G, `Quest complete: ${q.text}  (+${q.reward} coins)`, 3.2);
      sfx.coin();
    }
  }
}

function pickSpecies(G) {
  const nf = nightFactor(G);
  const bait = currentBait(G);
  let total = 0;
  const weights = SPECIES.map((s) => {
    const r = RARITIES[s.rarity];
    let w = r.weight + r.night * nf;
    // Rain stirs the rare fish: their spawn weight rises on wet evenings.
    if (s.rarity >= 2) w *= bait.rareBoost * (1 + 0.25 * G.save.upgrades.lamp) * (G.weather === 'rain' ? 1.6 : 1);
    total += w; return w;
  });
  let roll = G.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) return SPECIES[i]; }
  return SPECIES[0];
}

function spawnFish(G, anywhere = false) {
  const species = pickSpecies(G);
  const dir = G.rng() < 0.5 ? 1 : -1;
  const fish = {
    species, dir,
    x: anywhere ? 380 + G.rng() * 860 : (dir > 0 ? 350 : 1260),
    y: LAYER_Y[species.layer] + (G.rng() - 0.5) * 56,
    speed: 22 + G.rng() * 30, phase: G.rng() * Math.PI * 2,
    state: 'swim', t: 0,
  };
  G.fishes.push(fish);
  return fish;
}

// Choose which fish notices the bait: same-layer fish are far more likely,
// and rarer fish are warier (slower to commit) — that wariness is the wait.
function chooseTarget(G) {
  const bait = currentBait(G);
  const pool = G.fishes.filter((f) => f.state === 'swim');
  if (!pool.length) return null;
  let best = null, bestScore = -1;
  for (const f of pool) {
    let score = G.rng() * 0.6;
    if (f.species.layer === bait.depth) score += 1.4;
    else if (Math.abs(f.species.layer - bait.depth) === 1) score += 0.35;
    score -= f.species.rarity * 0.12;
    if (score > bestScore) { bestScore = score; best = f; }
  }
  best.state = 'approach'; best.t = 0;
  return best;
}

export function startCast(G, power) {
  G.bobber.tx = 450 + (power / 100) * 690;
  G.bobber.flyT = 0;
  G.mode = 'flying';
  G.castCount++;
  sfx.cast();
}

function landBobber(G) {
  G.bobber.x = G.bobber.tx; G.bobber.y = WATER_Y; G.bobber.dip = 0;
  G.hook.x = G.bobber.tx;
  G.hook.y = WATER_Y + 14;
  G.mode = 'waiting'; G.waitT = 0; G.nibbleT = 0;
  G.target = chooseTarget(G);
  splash(G, G.bobber.x, WATER_Y, 14);
  sfx.splash();
  say(G, 'The bobber settles… watch the water below.', 2.2);
}

function startReel(G) {
  const fish = G.target;
  fish.state = 'hooked';
  G.mode = 'reeling';
  G.reel = { dist: 100, tension: 34, struggleT: 1.6 + G.rng() * 1.6, struggleOn: false, stamina: 1, creakT: 0, reelSfxT: 0, leaped: false, leapT: 0 };
  G.hook.x = fish.x; G.hook.y = fish.y;
  splash(G, G.bobber.x, WATER_Y, 18);
  sfx.bite();
  say(G, `Hooked! A ${fish.species.name} — keep the tension in the green!`, 2.4);
}

// Land the hooked fish: roll its weight, price it (with the combo bonus for
// consecutive catches), count it into today's basket and the permanent
// codex, then show the catch card.
export function landFish(G, fish) {
  const s = fish.species;
  const kg = G._shotKg ?? Math.round((s.minKg + G.rng() * (s.maxKg - s.minKg)) * 10) / 10;
  G._shotKg = undefined;
  G.combo += 1;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  // Combo: from the 3rd consecutive catch, +10% value per combo step, capped +50%.
  const bonusPct = G.combo >= 3 ? Math.min(50, (G.combo - 2) * 10) : 0;
  const baseValue = fishValue(s, kg);
  const value = Math.round(baseValue * (1 + bonusPct / 100));
  const isRecord = recordCatch(G.save, s, kg);
  // Completing the logbook earns the Golden Rod skin, once.
  if (!G.save.goldenRod && Object.keys(G.save.codex).length >= SPECIES.length) {
    G.save.goldenRod = true;
    say(G, 'LOGBOOK COMPLETE! The Golden Rod is yours!', 4);
    sparkle(G, 300, WATER_Y - 120);
  }
  storeSave(G.save);
  // Feed the day's quest counters.
  const st = G.dayStats;
  st.total += 1; st.byLayer[s.layer] += 1;
  st.maxKg = Math.max(st.maxKg, kg);
  if (G.weather === 'rain') st.rainCatches += 1;
  if (s.rarity >= 2) { st.rareCatches += 1; if (nightFactor(G) > 0.5) st.nightRare += 1; }
  if (!st.distinct.includes(s.id)) st.distinct.push(s.id);
  if (s.glow) st.glowCatches += 1;
  G.basket.push({ species: s, kg, value });
  G.lastCatch = { species: s, kg, value, baseValue, bonusPct, combo: G.combo, isRecord, count: G.basket.length, dayValue: basketValue(G) };
  G.fishes = G.fishes.filter((f) => f !== fish);
  G.target = null;
  G.mode = 'caught';
  splash(G, 372, WATER_Y, 26);
  sparkle(G, 372, WATER_Y - 60);
  sfx.caught();
  checkQuests(G);
  spawnFish(G);
}

function loseFish(G, text, sound) {
  G.combo = 0;   // a lost fish breaks the streak
  if (G.target) { G.target.state = 'flee'; G.target.t = 0; }
  G.target = null;
  G.lostText = text;
  G.mode = 'lost';
  G.waitT = 0;
  sound();
}

function splash(G, x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ kind: 'drop', x, y, vx: (G.rng() - 0.5) * 190, vy: -60 - G.rng() * 170, life: 0.5 + G.rng() * 0.4, t: 0 });
  }
  G.ripples.push({ x, y, r: 4, t: 0 });
}
function sparkle(G, x, y) {
  for (let i = 0; i < 18; i++) {
    G.particles.push({ kind: 'spark', x: x + (G.rng() - 0.5) * 90, y: y + (G.rng() - 0.5) * 70, vx: 0, vy: -14 - G.rng() * 22, life: 0.9 + G.rng() * 0.6, t: 0 });
  }
}

export function endDay(G) {
  G.mode = 'dayend';
  G.overlay = null;
  const total = basketValue(G);
  if (total > G.save.bestDayValue) G.save.bestDayValue = total;
  storeSave(G.save);
}

// Sell the basket and roll into tomorrow evening. Called from the shop and
// the day-end screen; the only place coins are minted.
export function sellBasket(G) {
  const total = basketValue(G);
  if (total <= 0) return 0;
  G.save.coins += total;
  G.basket = [];
  storeSave(G.save);
  sfx.coin();
  return total;
}

export function startNextDay(G) {
  sellBasket(G);
  G.save.daysFished += 1;
  storeSave(G.save);
  G.day = G.save.daysFished + 1;
  G.dayLeft = DAY_LEN;
  G.weather = G.rng() < 0.4 ? 'rain' : 'clear';
  G.combo = 0; G.bestCombo = 0;
  G.dayStats = freshDayStats();
  dealQuests(G);
  G.mode = 'idle'; G.overlay = null; G.target = null;
  G.bobber.x = ROD_TIP.x; G.bobber.y = ROD_TIP.y;
  say(G, `Evening ${G.day} on the dock. The lanterns are lit.`, 2.6);
}

export function update(G, dt, input) {
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;

  // The evening clock pauses while a panel is open or the day is being tallied.
  if (!G.overlay && G.mode !== 'dayend') {
    G.dayLeft -= dt;
    if (G.dayLeft <= 0) {
      G.dayLeft = 0;
      if (G.mode === 'idle' || G.mode === 'caught' || G.mode === 'lost') endDay(G);
    }
  }

  updateFish(G, dt);
  updateParticles(G, dt);

  switch (G.mode) {
    case 'idle':
      G.rodBend *= 0.9;
      if (input.pressed && !G.overlay) { G.mode = 'charging'; G.power = 0; G.powerDir = 1; }
      break;

    case 'charging':
      G.power += G.powerDir * dt * 95;
      if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
      if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
      G.rodBend = G.power / 100 * 0.5;
      if (input.released) startCast(G, G.power);
      break;

    case 'flying': {
      G.bobber.flyT += dt / 0.75;
      const k = Math.min(1, G.bobber.flyT);
      G.bobber.x = ROD_TIP.x + (G.bobber.tx - ROD_TIP.x) * k;
      G.bobber.y = ROD_TIP.y + (WATER_Y - ROD_TIP.y) * k - Math.sin(k * Math.PI) * 120;
      // The Golden Rod leaves a glittering trail behind the cast.
      if (G.save.goldenRod && G.rng() < 0.75) {
        G.particles.push({ kind: 'spark', x: G.bobber.x, y: G.bobber.y, vx: (G.rng() - 0.5) * 24, vy: 12, life: 0.55, t: 0 });
      }
      G.rodBend = 0.5 * (1 - k);
      if (k >= 1) landBobber(G);
      break;
    }

    case 'waiting': {
      G.waitT += dt;
      G.rippleT -= dt;   // the bobber rings the surface while it waits
      if (G.rippleT <= 0) { G.ripples.push({ x: G.bobber.x, y: WATER_Y, r: 3, t: 0 }); G.rippleT = 0.75; }
      const targetY = LAYER_Y[currentBait(G).depth];
      G.hook.y += (targetY - G.hook.y) * Math.min(1, dt * 1.6);
      G.bobber.dip *= 0.92;
      if (input.recast) { G.mode = 'idle'; if (G.target) { G.target.state = 'swim'; G.target = null; } say(G, 'Reeled in. Pick a spot and cast again.'); break; }
      const f = G.target;
      if (!f) { G.target = chooseTarget(G); break; }
      if (f.state === 'approach') {
        const dx = G.hook.x - f.x, dy = G.hook.y - f.y;
        const d = Math.hypot(dx, dy);
        const sp = 46 + f.species.rarity * 4;
        if (d > 24) { f.x += (dx / d) * sp * dt; f.y += (dy / d) * sp * dt; f.dir = dx >= 0 ? 1 : -1; }
        else { f.state = 'nibble'; f.t = 0; }
      } else if (f.state === 'nibble') {
        f.t += dt;
        G.bobber.dip = Math.max(G.bobber.dip, Math.sin(f.t * 9) * 3.5);
        if (f.t > 0.45 && f.t < 0.55) sfx.nibble();
        if (f.t > 0.95) { G.mode = 'bite'; G.biteT = 1.0; G.bobber.dip = 13; sfx.bite(); say(G, 'BITE! Press now!', 1.0); }
      }
      break;
    }

    case 'bite':
      G.biteT -= dt;
      G.bobber.dip = 13 + Math.sin(G.t * 22) * 2;
      if (input.pressed) startReel(G);
      else if (G.biteT <= 0) { loseFish(G, 'Too slow — it spat the hook and slipped away.', sfx.escape); }
      break;

    case 'reeling': {
      const r = G.reel, f = G.target;
      const limit = tensionLimit(G);
      // Struggle bursts: the fish lunges, tension spikes, the rod creaks.
      r.struggleT -= dt;
      if (r.struggleT <= 0) {
        r.struggleOn = !r.struggleOn;
        r.struggleT = r.struggleOn ? 0.8 + G.rng() * 0.7 : 1.4 + G.rng() * 1.8;
        if (r.struggleOn) { splash(G, f.x, WATER_Y, 6); sfx.creak(); }
      }
      if (input.held) {
        r.tension += (r.struggleOn ? 46 : 30) * dt;
        r.reelSfxT -= dt;
        if (r.reelSfxT <= 0) { sfx.reel(); r.reelSfxT = 0.11; }
      } else {
        r.tension -= (r.struggleOn ? 12 : 48) * dt;
      }
      r.tension = Math.max(0, r.tension);
      const inGreen = r.tension >= 28 && r.tension <= 78;
      // Stamina: lunges burn it, green-zone reeling burns it faster. A spent
      // fish stops lunging and, close to the dock, throws one last leap.
      if (r.struggleOn) r.stamina = Math.max(0, r.stamina - dt * 0.06);
      if (input.held) {
        r.dist -= (inGreen ? 14.5 : 7) * reelSpeedMult(G) * (0.65 + 0.35 * r.stamina) * dt;
        if (inGreen) r.stamina = Math.max(0, r.stamina - dt * 0.11);
      } else {
        r.dist += (r.struggleOn ? 4.6 : 1.1) * dt;   // slack line lets it run
      }
      r.dist = Math.min(112, r.dist);
      // The fish is dragged toward the dock and rises as the distance closes.
      const k = 1 - Math.max(0, r.dist) / 100;
      f.x = G.hook.x + (378 - G.hook.x) * k + Math.sin(G.t * (r.struggleOn ? 16 : 6)) * (r.struggleOn ? 13 : 4);
      f.y = G.hook.y + (WATER_Y + 26 - G.hook.y) * k * k;
      if (!r.leaped && r.stamina <= 0.2 && r.dist < 52) {
        r.leaped = true; r.leapT = 0.85;
        splash(G, f.x, WATER_Y, 30); sfx.splash();
        say(G, 'It leaps clear of the water — almost yours!', 1.6);
      }
      if (r.leapT > 0) {
        r.leapT -= dt;
        f.y = WATER_Y - Math.sin(Math.max(0, r.leapT) / 0.85 * Math.PI) * 86;
      }
      f.dir = -1;
      G.rodBend = 0.2 + (r.tension / limit) * 1.15;
      if (r.tension >= limit) loseFish(G, 'SNAP! The line gave out under the strain.', sfx.snap);
      else if (r.dist >= 112) loseFish(G, 'It shook free in the slack and was gone.', sfx.escape);
      else if (r.dist <= 0) landFish(G, f);
      break;
    }

    case 'caught':
      G.rodBend *= 0.92;
      if (input.pressed && !G.overlay) { G.mode = G.dayLeft <= 0 ? 'dayend' : 'idle'; if (G.mode === 'dayend') endDay(G); }
      break;

    case 'lost':
      G.waitT += dt;
      G.rodBend *= 0.92;
      if (G.waitT > 1.7 || input.pressed) { G.mode = G.dayLeft <= 0 ? 'dayend' : 'idle'; if (G.mode === 'dayend') endDay(G); }
      break;
  }
}

function updateFish(G, dt) {
  for (const f of G.fishes) {
    f.phase += dt * 6;
    if (f.state === 'swim') {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(f.phase * 0.7) * 7 * dt;
      if (f.x > 1255) f.dir = -1;
      if (f.x < 365) f.dir = 1;
      const home = LAYER_Y[f.species.layer];
      f.y += (home - f.y) * dt * 0.25;
      if (G.rng() < dt * 0.25) G.particles.push({ kind: 'bubble', x: f.x + f.dir * 14, y: f.y - 4, vx: 0, vy: -26, life: 1.6, t: 0 });
    } else if (f.state === 'flee') {
      f.t += dt;
      f.x += f.dir * 190 * dt;
      f.y += 26 * dt;
      if (f.t > 1.4) f.state = 'swim';
    }
  }
  G.fishes = G.fishes.filter((f) => f.x > 330 && f.x < 1300);
  while (G.fishes.length < 11) spawnFish(G);
}

function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.t += dt;
    if (p.kind === 'drop') p.vy += 520 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life && p.y < WATER_Y + 30);
  for (const r of G.ripples) { r.t += dt; r.r += 46 * dt; }
  G.ripples = G.ripples.filter((r) => r.t < 1.1);
}
