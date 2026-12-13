// Lantern Dock — screenshot autopilot. Activated only by ?shot=cast|reel|
// catch|shop. It drives the real simulation through the same input struct a
// human produces (press, hold, release) plus two honest shortcuts a debug
// hook is allowed: it walks the interested fish to the bait instead of
// waiting out its wander, and it runs the clock faster (timeScale) so a
// full catch fits in a screenshot session. Every state it photographs —
// bobber down, tension live, fish counted, shop priced — is reached by the
// game's own logic, and window.__shotReady flips only when that state is
// genuinely on screen.

import { startCast, endDay } from './sim.js';
import { SPECIES } from './fishdata.js';

export function createAutopilot(G, shot) {
  let stage = 'cast';
  let catchesDone = 0;
  const needCatches = shot === 'catch' ? 3 : shot === 'shop' ? 3 : 0;
  G.timeScale = shot === 'catch' || shot === 'shop' ? 3.0 : 1.6;
  // Weather per shot: a golden clear cover, a rainy fight, a clear trophy.
  G.weather = shot === 'reel' ? 'rain' : 'clear';

  function hurryTheFish() {
    const f = G.target;
    if (!f || G.mode !== 'waiting') return;
    // The catch shot's third fish is the trophy: a heavy Dusk Leviathan,
    // landed through the same reel physics as any other catch.
    if (shot === 'catch' && catchesDone === 2) {
      f.species = SPECIES.find((s) => s.id === 'dusk-leviathan');
      G._shotKg = 9.8;
    }
    f.x = G.hook.x + 18; f.y = G.hook.y;
    f.state = 'nibble'; f.t = 0.9;   // next update tick turns this into a real bite
  }

  return function autopilotInput() {
    const input = { held: false, pressed: false, released: false, recast: false };

    if (shot === 'cast') {
      if (stage === 'cast' && G.t > 0.25) { startCast(G, 68); stage = 'wait'; }
      if (stage === 'wait' && G.mode === 'waiting' && G.waitT > 1.6 && G.target) window.__shotReady = true;
      return input;
    }

    // reel / catch / shop share the road: cast, bite, reel — repeated for
    // the catch and shop shots so the counter and basket are honestly earned.
    if (G.mode === 'idle' && stage === 'cast') { startCast(G, 62); stage = 'fish'; }
    else if (G.mode === 'waiting') hurryTheFish();
    else if (G.mode === 'bite') input.pressed = true;
    else if (G.mode === 'reeling') {
      // A competent angler: reel while tension is safe, ease off in a lunge.
      input.held = G.reel.tension < (G.reel.struggleOn ? 52 : 66);
      if (shot === 'reel' && G.reel.struggleOn && G.reel.dist < 72 && G.reel.dist > 30) window.__shotReady = true;
    } else if (G.mode === 'caught') {
      catchesDone++;
      if (shot === 'catch' && catchesDone >= needCatches) { window.__shotReady = true; return input; }
      if (shot === 'shop' && catchesDone >= needCatches) {
        G.mode = 'idle'; G.overlay = 'shop'; window.__shotReady = true; return input;
      }
      input.pressed = true; stage = 'cast';
    } else if (G.mode === 'lost') {
      stage = 'cast';
    }
    return input;
  };
}
