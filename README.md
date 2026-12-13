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
- **C** — reel in and recast · **M** — mute (ambient water included)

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
8. **Chase the evening's quests** — two are dealt each day (layer catches,
   heavy fish, rain catches, combos…), tracked live in the corner panel
   and paid in coins the moment they complete.
9. **Tomorrow evening** — the logbook, records and gear carry over
   (localStorage), so each night you can chase heavier, rarer fish.
   Complete all 12 species to earn the Golden Rod and its glittering cast.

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

### Architecture

```
game/index.html
└── src/main.js        entry: canvas, fixed-step loop, input, button actions
    ├── src/sim.js     simulation: cast/bite/reel loop, fish AI, tension
    │                  physics, stamina, combo, weather, dusk→night clock
    ├── src/render.js  renderer: sky/water/dock scene, pixel sprites,
    │                  HUD, shop / logbook / catch / day-end panels
    ├── src/fishdata.js content tables: 12 species, 4 baits, 4 upgrade tracks
    ├── src/audio.js   WebAudio synthesis: SFX + ambient water loop (M mutes)
    ├── src/save.js    localStorage: coins, gear, codex records
    └── src/shots.js   screenshot autopilot (?shot=…): drives the real sim
                       through the same input struct a human produces
```

The simulation never touches the DOM; input arrives as a tiny
`{held, pressed, released, recast}` struct each frame, so keyboard, mouse
and the screenshot autopilot all exercise identical code paths.

### Three design decisions

1. **Fish curiosity is a state machine, not a timer.** Each fish swims its
   home layer (`swim`), one is chosen by layer match + rarity wariness to
   investigate (`approach`), it mouths the bait (`nibble` — the bobber
   dips, a soft tick sounds), then commits (`bite` — the bobber plunges
   and a 1-second strike window opens). Because the underwater cutaway is
   always visible, waiting is reading behaviour, not staring at a bobber.
2. **Tension is a two-sided failure model.** Holding reels in but raises
   tension (+30/s, +46/s during a lunge); releasing sheds tension
   (−48/s) but lets the fish run. The green zone (28–78) reels at full
   speed and drains fish stamina fastest; above it you risk the line's
   tension limit, below it the fish shakes free. Lunges arrive in bursts
   every 1.4–3.2 s, stamina drains through them, and a spent fish makes
   one final leap beside the dock. Greed snaps lines; cowardice loses fish.
3. **Night and weather are spawn-weight curves.** Species weight =
   base rarity weight + a night bonus that ramps in over the second half
   of the evening, multiplied by bait quality, lantern level and a ×1.6
   rain factor for Rare-and-above fish. The same night factor darkens the
   sky and shrinks underwater vision to the lantern's radius, so the
   lantern upgrade is felt twice: you see more water, and rarer fish
   answer it.

### Systems at a glance

- **Combo:** consecutive catches without a lost fish build a streak; from
  ×3 each catch is worth +10% more (cap +50%). A snap, an escape or a
  missed strike resets it. The catch card shows the bonus line.
- **Weather:** each evening rolls clear (60%) or rain (40%). Rain draws
  slanted streaks and surface rings, and rare fish grow bolder in it.
- **Evening clock:** 180 s from dusk to deep night; the day-end tally
  counts every fish, prices the basket and names the best catch.

### Upgrade numbers

| Track | Lv 1 | Lv 2 | Lv 3 |
|---|---|---|---|
| Rod (reel speed) | Bamboo 60c · ×1.25 | Carbon 160c · ×1.50 | Master 380c · ×1.90 |
| Line (tension limit) | Braided 50c · 115 | Silk 140c · 132 | Dragon 320c · 155 |
| Lantern (night vision) | Oil 70c · 45% | Glow 180c · 75% | Star 420c · 100% |
| Bait box (unlocks) | Glow Grub 40c | Night Moth 120c | Deep Lure 300c |

Base tension limit is 100; green zone is 28–78 at every line level, so
better line widens your margin for error without changing the rhythm.
Fish price = species base × (0.5 + size fraction) × rarity multiplier
(Common ×1 · Uncommon ×1.8 · Rare ×3.2 · Epic ×6 · Legendary ×12),
then the combo bonus applies.

- **Everything is code.** Pixel sprites are character maps painted rect by
  rect; sound is WebAudio synthesis (cast, splash, bite alarm, reel
  clicks, coin chimes, ambient water); there are no image or audio assets
  and no network requests.

## How a run works

One run is one evening, about three minutes from dusk to deep night:

| Time | What happens |
|---|---|
| 0:00 | The evening opens: weather is rolled (clear or rain), two quests are dealt, the sky is orange. |
| 0:00–0:40 | Early dusk. Common fish cruise the shallows; learn the cast and the strike timing. |
| 0:40–1:40 | The light thins. Midwater fish grow bolder; combos start paying. Sell a fish or two if the shop calls. |
| 1:40–2:30 | Night falls. Rare weights climb, the water darkens to your lantern's reach, glowing fish show. |
| 2:30–3:00 | Deep night — the best minutes for epics and the Dusk Leviathan, if your line can hold them. |
| 3:00 | The lanterns dim: the day-end tally lists every fish, prices the basket, scores your quests and best combo. Sell, upgrade, and tomorrow evening begins with new weather and new quests. |

Coins, gear, codex records and the Golden Rod (complete all 12 species)
persist between evenings in localStorage.

## Screenshots

![Casting at dusk: bobber down, fish circling below](screenshots/1-cast.jpg)

![Reeling in the rain: bent rod, tension and stamina meters](screenshots/2-reel.jpg)

![A legendary catch: species, weight, value and combo bonus](screenshots/3-catch.jpg)

![The dock shop: today's catch priced, four upgrade shelves](screenshots/4-shop.jpg)

## Entry build

`node main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Local check:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
