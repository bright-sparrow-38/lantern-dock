// Lantern Dock — content tables: fish species, baits and shop upgrades.
// Everything here is original: invented species names, invented prices, pixel
// palettes chosen per species. The simulation reads these tables; the codex
// and shop screens render from them, so adding a fish is a data change only.

// Water layers, top to bottom. A species lives in one layer; a bait sinks to
// one layer, so bait choice is how the player picks which layer to fish.
export const LAYERS = ['Shallows', 'Midwater', 'Deep'];

// Rarity tiers drive colour coding in the codex/catch card and the price
// multiplier. `night` is the extra spawn weight a tier gains after dark.
export const RARITIES = [
  { name: 'Common',   color: '#b8c4ce', mult: 1,   weight: 100, night: 0 },
  { name: 'Uncommon', color: '#7fd08a', mult: 1.8, weight: 42,  night: 10 },
  { name: 'Rare',     color: '#5fb4e8', mult: 3.2, weight: 16,  night: 22 },
  { name: 'Epic',     color: '#c792ea', mult: 6,   weight: 5,   night: 30 },
  { name: 'Legendary',color: '#ffb84d', mult: 12,  weight: 1.4, night: 40 },
];

// Twelve original species. `shape` picks one of the pixel body plans in
// render.js; `body`/`fin`/`mark` are its palette; `glow` species carry a
// light organ that the renderer draws as a soft halo (the night fish).
export const SPECIES = [
  { id: 'ember-minnow', name: 'Ember Minnow',   layer: 0, rarity: 0, shape: 'slim',  body: '#e8875a', fin: '#c45f3a', mark: '#ffd9a0', minKg: 0.1, maxKg: 0.5, base: 6,  glow: false, blurb: 'A thumb-sized fish the colour of banked coals.' },
  { id: 'reed-darter',  name: 'Reed Darter',    layer: 0, rarity: 0, shape: 'slim',  body: '#8fae5e', fin: '#5f7f3a', mark: '#e6f0c0', minKg: 0.2, maxKg: 0.8, base: 8,  glow: false, blurb: 'Darts between reed stems, gone before the ripple settles.' },
  { id: 'moon-carp',    name: 'Moon Carp',      layer: 0, rarity: 1, shape: 'round', body: '#d9d3b8', fin: '#a89a72', mark: '#fff6d8', minKg: 0.8, maxKg: 3.2, base: 14, glow: false, blurb: 'Pale as a moon seen through mist; rises at dusk.' },
  { id: 'lantern-bream',name: 'Lantern Bream',  layer: 0, rarity: 2, shape: 'round', body: '#e8b64d', fin: '#b97e26', mark: '#fff3b0', minKg: 0.6, maxKg: 2.4, base: 22, glow: true,  blurb: 'Carries a lamp under its chin to read the shallows by.' },
  { id: 'mist-perch',   name: 'Mist Perch',     layer: 1, rarity: 0, shape: 'perch', body: '#7d94a8', fin: '#4d6478', mark: '#dfeaf2', minKg: 0.4, maxKg: 1.6, base: 12, glow: false, blurb: 'Striped like fog over cold water.' },
  { id: 'copper-trout', name: 'Copper Trout',   layer: 1, rarity: 1, shape: 'slim',  body: '#b87355', fin: '#7d4630', mark: '#ffd9b0', minKg: 0.5, maxKg: 2.2, base: 18, glow: false, blurb: 'Fights twice its size and knows it.' },
  { id: 'star-dace',    name: 'Star Dace',      layer: 1, rarity: 2, shape: 'slim',  body: '#5e7fd6', fin: '#33509e', mark: '#eaf2ff', minKg: 0.3, maxKg: 1.1, base: 26, glow: true,  blurb: 'Flecked with pinpoints of light, like a scrap of night sky.' },
  { id: 'velvet-pike',  name: 'Velvet Pike',    layer: 1, rarity: 3, shape: 'pike',  body: '#4d7d5e', fin: '#2c4d38', mark: '#cfe8c8', minKg: 1.5, maxKg: 5.5, base: 40, glow: false, blurb: 'A patient ambush hunter with a velvet-dark back.' },
  { id: 'gloom-catfish',name: 'Gloom Catfish',  layer: 2, rarity: 1, shape: 'round', body: '#5e5a72', fin: '#36334a', mark: '#b8b4d0', minKg: 1.2, maxKg: 4.8, base: 24, glow: false, blurb: 'Whiskers first, questions later.' },
  { id: 'glow-eel',     name: 'Glow Eel',       layer: 2, rarity: 2, shape: 'eel',   body: '#3ec8a8', fin: '#1f7d66', mark: '#d8fff2', minKg: 0.7, maxKg: 2.8, base: 34, glow: true,  blurb: 'A ribbon of green light winding through the deep.' },
  { id: 'abyss-lantern',name: 'Abyss Lantern',  layer: 2, rarity: 3, shape: 'perch', body: '#2c3e6e', fin: '#16224a', mark: '#9fd8ff', minKg: 0.9, maxKg: 3.6, base: 55, glow: true,  blurb: 'Hangs its lantern over the dark and waits for the curious.' },
  { id: 'dusk-leviathan',name: 'Dusk Leviathan',layer: 2, rarity: 4, shape: 'pike',  body: '#8e4db8', fin: '#57257d', mark: '#f2d8ff', minKg: 4.0, maxKg: 12.0, base: 90, glow: true, blurb: 'Old dock hands swear it only surfaces on the darkest evenings.' },
];

// Baits. `depth` is the layer the hook settles in; `rareBoost` multiplies the
// spawn weight of Rare-and-above species; `unlock` is the shop level needed.
export const BAITS = [
  { id: 'worm',  name: 'Garden Worm', depth: 0, rareBoost: 1.0, unlock: 0, color: '#c46a7d', hint: 'Shallows' },
  { id: 'grub',  name: 'Glow Grub',   depth: 1, rareBoost: 1.5, unlock: 1, color: '#a8e063', hint: 'Midwater +rare' },
  { id: 'moth',  name: 'Night Moth',  depth: 0, rareBoost: 2.2, unlock: 2, color: '#e8ddff', hint: 'Night +rare' },
  { id: 'lure',  name: 'Deep Lure',   depth: 2, rareBoost: 2.8, unlock: 3, color: '#ffb84d', hint: 'Deep +rare' },
];

// Daily quest templates. Each evening deals two quests from this pool;
// targets and rewards scale gently with the day count so later evenings
// ask a little more and pay a little better. `kind` keys into the progress
// counters sim.js maintains; the rain template only enters the pool on
// rainy evenings.
export const QUEST_TEMPLATES = [
  { kind: 'layer',    make: (day, rng) => { const layer = Math.floor(rng() * 3); const n = 2 + Math.floor(day / 3); return { layer, target: n, text: `Catch ${n} ${LAYERS[layer]} fish`, reward: 30 + n * 12 }; } },
  { kind: 'heavy',    make: (day) => { const kg = Math.min(6, 2 + day * 0.5); return { target: kg, text: `Land a fish over ${kg.toFixed(1)} kg`, reward: 50 + day * 8 }; } },
  { kind: 'total',    make: (day) => { const n = 3 + Math.floor(day / 2); return { target: n, text: `Catch ${n} fish today`, reward: 25 + n * 10 }; } },
  { kind: 'rain',     rainOnly: true, make: (day) => { const n = 2 + Math.floor(day / 3); return { target: n, text: `Catch ${n} fish in the rain`, reward: 40 + n * 14 }; } },
  { kind: 'rare',     make: (day) => { const n = 1 + Math.floor(day / 4); return { target: n, text: `Catch ${n} Rare-or-better fish`, reward: 55 + n * 25 }; } },
  { kind: 'value',    make: (day) => { const v = 80 + day * 30; return { target: v, text: `Fill the basket to ${v} coins`, reward: 45 + day * 8 }; } },
  { kind: 'combo',    make: (day) => { const n = Math.min(6, 3 + Math.floor(day / 3)); return { target: n, text: `Reach a ×${n} combo`, reward: 40 + n * 12 }; } },
  { kind: 'distinct', make: (day) => { const n = Math.min(5, 3 + Math.floor(day / 3)); return { target: n, text: `Catch ${n} different species`, reward: 40 + n * 14 }; } },
  { kind: 'glow',     make: (day) => { const n = 1 + Math.floor(day / 3); return { target: n, text: `Catch ${n} glowing fish`, reward: 45 + n * 20 }; } },
  { kind: 'nightrare', make: (day) => ({ target: 1, text: 'Catch a Rare+ fish after dark', reward: 70 + day * 8 }) },
];

// Shop upgrade tracks. Each has three purchasable levels; the renderer shows
// shelf cards from this table and sim.js reads the owned level for effects:
// rod = reel speed, line = tension limit before a snap, lamp = night vision
// radius and rare-fish pull, bait = which baits are unlocked.
export const UPGRADES = [
  { id: 'rod',  name: 'Fishing Rod', icon: 'rod',  levels: [
    { name: 'Bamboo Rod',   price: 60,  note: 'Reel speed +25%' },
    { name: 'Carbon Rod',   price: 160, note: 'Reel speed +50%' },
    { name: 'Master Rod',   price: 380, note: 'Reel speed +90%' } ] },
  { id: 'line', name: 'Fishing Line', icon: 'line', levels: [
    { name: 'Braided Line', price: 50,  note: 'Tension limit 115' },
    { name: 'Silk Line',    price: 140, note: 'Tension limit 132' },
    { name: 'Dragon Line',  price: 320, note: 'Tension limit 155' } ] },
  { id: 'lamp', name: 'Dock Lantern', icon: 'lamp', levels: [
    { name: 'Oil Lantern',  price: 70,  note: 'Wider night vision' },
    { name: 'Glow Lantern', price: 180, note: 'Vision + rare pull' },
    { name: 'Star Lantern', price: 420, note: 'Full night vision' } ] },
  { id: 'bait', name: 'Bait Box', icon: 'bait', levels: [
    { name: 'Glow Grub',    price: 40,  note: 'Unlock midwater bait' },
    { name: 'Night Moth',   price: 120, note: 'Unlock night bait' },
    { name: 'Deep Lure',    price: 300, note: 'Unlock deep bait' } ] },
];

// Price of one fish: base value scaled by how heavy it is within its species
// range and by rarity. A record-size epic is the payday the loop chases.
export function fishValue(species, kg) {
  const t = (kg - species.minKg) / Math.max(0.01, species.maxKg - species.minKg);
  return Math.max(1, Math.round(species.base * (0.5 + t) * RARITIES[species.rarity].mult));
}
