// Lantern Dock — persistent save in localStorage: coins, owned upgrade
// levels, the codex (per-species count and best weight) and lifetime
// records. The save is versioned and merged over defaults so an older or
// partial save can never crash a newer build. In screenshot mode the caller
// passes a fresh in-memory save instead, keeping shots deterministic.

const KEY = 'lantern-dock-save-v1';

export function defaultSave() {
  return {
    coins: 0,
    upgrades: { rod: 0, line: 0, lamp: 0, bait: 0 },
    codex: {},              // speciesId -> { count, bestKg }
    totalCatches: 0,
    bestDayValue: 0,
    daysFished: 0,
    goldenRod: false,
  };
}

// A corrupted or hand-edited save must never crash the game: every field is
// type-checked and clamped, and anything unusable falls back to defaults.
export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultSave();
    const base = defaultSave();
    const num = (v, d, max = 1e9) => (Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : d);
    const lvl = (v) => Math.min(3, Math.floor(num(v, 0, 3)));
    const codex = {};
    if (parsed.codex && typeof parsed.codex === 'object') {
      for (const [id, e] of Object.entries(parsed.codex)) {
        if (e && typeof e === 'object') codex[id] = { count: Math.floor(num(e.count, 0)), bestKg: num(e.bestKg, 0, 100) };
      }
    }
    return {
      coins: Math.floor(num(parsed.coins, 0)),
      upgrades: {
        rod: lvl(parsed.upgrades?.rod), line: lvl(parsed.upgrades?.line),
        lamp: lvl(parsed.upgrades?.lamp), bait: lvl(parsed.upgrades?.bait),
      },
      codex,
      totalCatches: Math.floor(num(parsed.totalCatches, 0)),
      bestDayValue: Math.floor(num(parsed.bestDayValue, 0)),
      daysFished: Math.floor(num(parsed.daysFished, 0)),
      goldenRod: parsed.goldenRod === true,
    };
  } catch { return defaultSave(); }
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without persistence */ }
}

// Record one landed fish in the codex. Returns true when it sets a new
// personal-best weight for the species (the catch card celebrates that).
export function recordCatch(save, species, kg) {
  const entry = save.codex[species.id] || { count: 0, bestKg: 0 };
  const isRecord = kg > entry.bestKg;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  save.codex[species.id] = entry;
  save.totalCatches += 1;
  return isRecord;
}
