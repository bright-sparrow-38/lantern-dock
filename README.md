# Lantern Dock

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/bright-sparrow-38/lantern-dock/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/bright-sparrow-38/lantern-dock/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A dusk fishing game. You fish from a lantern-lit dock as the evening slides
from orange dusk into deep night: charge a cast, watch the cutaway water
below the surface, strike when the bobber plunges, then work the tension
meter to land the fish before the line snaps. Sell the day's catch, upgrade
your gear, and fill a logbook of twelve invented species — the rare ones
only come out after dark.

## Play

Open `game/index.html` in a desktop browser (fully offline, no build step),
or run `node serve.ts` and visit http://localhost:8080.

- **Hold mouse / SPACE** — charge the cast (the power meter decides where the bobber lands)
- **Release** — throw
- **Press when the bobber plunges** — set the hook; too slow and it spits the bait
- **Hold / release while reeling** — keep the tension needle in the green zone.
  Holding reels the fish in but raises tension; releasing eases tension but
  lets the fish run. When the fish lunges, tension spikes — ease off or the
  line snaps. Too much slack and it shakes free.
- **Bait chips (bottom-left)** — each bait sinks to a different water layer
  and pulls different fish
- **SHOP / LOGBOOK buttons** (or `B` / `L`) — sell fish, buy gear, check the log
- **C** — reel in and recast

One evening lasts about three minutes. As night falls the sky darkens,
rare fish grow bolder, and the underwater view shrinks to whatever your
lantern can reach. When the light runs out, the day is tallied: every fish
counted, the basket priced, the best catch named.

## The loop

1. **Choose bait** for the layer you want to fish (Shallows / Midwater / Deep).
2. **Cast** — power sets the landing spot.
3. **Wait and watch** — the underwater cutaway shows fish cruising their
   layers; the interested one circles in and nibbles (the bobber dips).
4. **Strike** on the plunge.
5. **Reel** through the tension minigame — lunges, creaking rod, splash.
6. **Land it** — species, weight and coin value on the catch card; the fish
   is counted into today's basket and your permanent logbook.
7. **Sell and upgrade** — coins buy a faster rod, a stronger line, a brighter
   lantern (more night vision, stronger rare-fish pull) and new baits.
8. **Tomorrow evening** — the logbook, records and gear carry over
   (localStorage), so each night you can chase heavier, rarer fish.

## Fish of Lantern Dock (12 original species)

| Species | Layer | Rarity | Weight | Notes |
|---|---|---|---|---|
| Ember Minnow | Shallows | Common | 0.1–0.5 kg | The colour of banked coals |
| Reed Darter | Shallows | Common | 0.2–0.8 kg | Gone before the ripple settles |
| Moon Carp | Shallows | Uncommon | 0.8–3.2 kg | Pale as a moon through mist |
| Lantern Bream | Shallows | Rare | 0.6–2.4 kg | Carries a lamp under its chin |
| Mist Perch | Midwater | Common | 0.4–1.6 kg | Striped like fog on cold water |
| Copper Trout | Midwater | Uncommon | 0.5–2.2 kg | Fights twice its size |
| Star Dace | Midwater | Rare | 0.3–1.1 kg | Flecked with points of light |
| Velvet Pike | Midwater | Epic | 1.5–5.5 kg | A patient ambush hunter |
| Gloom Catfish | Deep | Uncommon | 1.2–4.8 kg | Whiskers first, questions later |
| Glow Eel | Deep | Rare | 0.7–2.8 kg | A ribbon of green light |
| Abyss Lantern | Deep | Epic | 0.9–3.6 kg | Waits for the curious |
| Dusk Leviathan | Deep | Legendary | 4.0–12.0 kg | Only on the darkest evenings |

Price scales with rarity and with how heavy the individual is inside its
species range, so a record-size epic is the payday the loop chases. Night
raises the spawn weight of every tier above Common, and better baits
multiply it further.

## Upgrades

| Track | Levels | Effect |
|---|---|---|
| Fishing Rod | Bamboo → Carbon → Master | Reel speed +25% / +50% / +90% |
| Fishing Line | Braided → Silk → Dragon | Tension limit 115 / 132 / 155 |
| Dock Lantern | Oil → Glow → Star | Wider night vision, stronger rare pull |
| Bait Box | Glow Grub → Night Moth → Deep Lure | Unlocks midwater / night / deep baits |

## Design notes

- **Cutaway water.** The surface and the underwater world share one screen,
  so waiting for a bite is never dead time: you watch fish cruise their
  layers and see yours commit. The bait's layer, the fish's layer and the
  night factor decide who shows up.
- **Tension is the game.** Reeling is a hold/release rhythm against a fish
  that lunges in bursts. The green zone (28–78) reels fastest and wears the
  fish down; greed snaps lines, cowardice loses fish to slack.
- **Night is a difficulty/reward dial.** Darkness hides the deep, raises
  rare spawns, and makes the lantern upgrade tangible — you literally see
  more of the water you paid to light.
- **Everything is code.** Pixel sprites are character maps painted rect by
  rect; sound is WebAudio synthesis (cast, splash, bite alarm, reel clicks,
  coin chimes); there are no image or audio assets and no network requests.
- **Modules:** `sim.js` (loop, fish AI, tension physics, day clock),
  `render.js` (scene, sprites, HUD, shop/logbook/catch panels),
  `fishdata.js` (species/bait/upgrade tables), `audio.js` (synth SFX),
  `save.js` (localStorage persistence), `shots.js` (screenshot autopilot
  that drives the real simulation to each photographed state).

## Screenshots

1. `screenshots/1-cast.jpg` — bobber down, fish circling below
2. `screenshots/2-reel.jpg` — mid-fight: bent rod, live tension meter
3. `screenshots/3-catch.jpg` — catch card: species, weight, value, count
4. `screenshots/4-shop.jpg` — the dock shop: today's catch priced, gear shelves

## Entry build

`node main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Local check:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
