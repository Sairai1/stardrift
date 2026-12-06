// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a small autopilot that
// flies the ship the way a player would — so the frame is what a short game really looks
// like, and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/** A proportional controller: the thrust that steers the ship toward (tx, ty), braking as it arrives. */
function seek(state, tx, ty, maxSpeed) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return { x: 0, y: 0, mine: false };
  const want = Math.min(maxSpeed, d * 0.9);
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  const m = Math.hypot(dvx, dvy);
  if (m < 8) return { x: 0, y: 0, mine: false };
  const s = Math.min(1, m / 120);
  return { x: (dvx / m) * s, y: (dvy / m) * s, mine: false };
}

function nearestPlanet(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function nearestAsteroid(state) {
  let best = null;
  let bestD = Infinity;
  for (const a of state.asteroids) {
    if (a.ore <= 0) continue;
    const d = Math.hypot(state.ship.x - a.x, state.ship.y - a.y);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

function nearestCell(state) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.cells) {
    if (!c.active) continue;
    const d = Math.hypot(state.ship.x - c.x, state.ship.y - c.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function nearestRelic(state) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.relics) {
    if (r.recovered) continue;
    const d = Math.hypot(state.ship.x - r.x, state.ship.y - r.y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

/**
 * The autopilot's orders. Low fuel goes to a cell or home; otherwise it flies to the nearest
 * unsurveyed world and holds inside its ring until the scan completes, then moves on. When
 * told to mine, it goes to the nearest rock and works it instead.
 */
function autopilot(state, mode) {
  const ship = state.ship;
  if (ship.fuel < 40) {
    const cell = nearestCell(state);
    if (cell) return seek(state, cell.x, cell.y, 220);
    return seek(state, 640, 360, 220);
  }
  if (mode === 'mine') {
    const rock = nearestAsteroid(state);
    if (!rock) return { x: 0, y: 0, mine: false };
    const out = seek(state, rock.x, rock.y, 170);
    out.mine = Math.hypot(ship.x - rock.x, ship.y - rock.y) < 105;
    return out;
  }
  // A relic close by is worth the detour: it pays data and credits.
  const relic = nearestRelic(state);
  if (relic && Math.hypot(ship.x - relic.x, ship.y - relic.y) < 220) {
    return seek(state, relic.x, relic.y, 220);
  }
  const planet = nearestPlanet(state);
  if (!planet) {
    const rock = nearestAsteroid(state);
    if (!rock) return { x: 0, y: 0, mine: false };
    const out = seek(state, rock.x, rock.y, 170);
    out.mine = Math.hypot(ship.x - rock.x, ship.y - rock.y) < 105;
    return out;
  }
  // Hover just inside the survey ring, off the planet's shoulder.
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy) || 1;
  const hover = planet.radius + 45;
  return seek(state, planet.x + (dx / d) * hover, planet.y + (dy / d) * hover, 130);
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0, mine: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'action') {
    // Fly to the nearest rock and work it until the hold is worth showing, then hold the
    // frame with the beam and the sparks still flying.
    let mined = 0;
    let steps = 0;
    while (steps < 2400) {
      const before = world.state.ore;
      const events = world.step(STEP, autopilot(world.state, 'mine'), false);
      mined += world.state.ore - before;
      steps += 1;
      if (mined >= 12 && world.state.particles.length > 4) break;
      if (events & EVENT_OVER) break;
    }
    // Hold the frame with the beam live: keep working the rock (or the next one, if it
    // ran dry) until the beam is on and the sparks are flying.
    let hold = 0;
    while (hold < 120) {
      world.step(STEP, autopilot(world.state, 'mine'), false);
      hold += 1;
      if (world.state.mining && world.state.particles.length > 8) break;
    }
    world.state.pulses.push({ x: world.state.ship.x, y: world.state.ship.y, r: 24, maxR: 180, life: 0.9, maxLife: 0.9 });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world.state, 'survey'), false);
      if (events & EVENT_WIN) return { screen: SCREEN_COMPLETE, best: world.state.credits };
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.won ? SCREEN_COMPLETE : SCREEN_OVER, best: world.state.credits };
  }
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, 'survey'), false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_PLAY, best: world.state.credits };
}
