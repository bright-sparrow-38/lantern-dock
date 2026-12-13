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
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const base = defaultSave();
    return {
      ...base, ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      codex: parsed.codex || {},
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
