// The world: one seeded star system, a ship with real inertia, and the rules that make it a
// game — survey six worlds, mine the rocks, mind fuel and hull, and bring the finds home in
// the log. Fixed 1/60 s steps, no Date.now and no Math.random inside a step, so the same
// seed and the same inputs always play the same game.
import { ASTEROID_COUNT, CELL_COUNT, COMET_CROSS, COMET_PERIOD, DOCK_RADIUS, FIELD, LOW_FUEL, ORE_PRICE, PLANETS, RELICS, RELIC_COUNT, RELIC_RADIUS, SHIP, STATION, SURVEY_RADIUS, SURVEY_SECONDS } from './config.js';
import { createRandom } from './random.js';

export const EVENT_MINE = 1;
export const EVENT_SURVEY = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_FUEL = 32;
export const EVENT_RELIC = 64;

/** Where the comet is at this clock time, or null between crossings: top-left to bottom-right. */
export function cometAt(time) {
  const u = (time % COMET_PERIOD) / COMET_CROSS;
  if (u > 1) return null;
  return {
    x: -80 + u * 1440,
    y: 40 + u * 640 + Math.sin(u * Math.PI) * 40,
    u,
  };
}

function buildPlanets(random) {
  return PLANETS.map((def) => {
    const blotches = [];
    const count = def.detail === 'ocean' ? 5 : 8;
    for (let i = 0; i < count; i += 1) {
      blotches.push({
        angle: random.range(0, Math.PI * 2),
        dist: random.range(0.1, 0.72),
        r: random.range(0.12, 0.3),
        light: random.next() > 0.5,
      });
    }
    return { ...def, surveyed: false, survey: 0, blotches };
  });
}

function buildAsteroids(random) {
  const list = [];
  // Open mid-field spots for rocks whose first draw lands in a planet's or the station's
  // lane: the old fallback clumped them on the left edge and left the middle empty.
  const openSpots = [[480, 230], [800, 230], [480, 500], [800, 500], [500, 470], [780, 470]];
  let fallback = 0;
  const clearOf = (x, y) => {
    if (Math.hypot(x - STATION.x, y - STATION.y) <= 130) return false;
    for (const p of PLANETS) if (Math.hypot(x - p.x, y - p.y) < p.radius + 90) return false;
    return true;
  };
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    let x = random.range(70, FIELD.width - 70);
    let y = random.range(70, FIELD.height - 70);
    // Keep the lanes around the station and the planets clear at the start.
    if (!clearOf(x, y)) {
      // Retry in the open mid-field before falling back to a fixed spot, so the
      // rocks spread across the field instead of piling onto a few points.
      let placed = false;
      for (let t = 0; t < 12; t += 1) {
        const cx = random.range(350, 930);
        const cy = random.range(150, 570);
        if (clearOf(cx, cy)) { x = cx; y = cy; placed = true; break; }
      }
      if (!placed) {
        const s = openSpots[fallback % openSpots.length];
        fallback += 1;
        x = s[0] + random.range(-40, 40);
        y = s[1] + random.range(-40, 40);
      }
    }
    const verts = [];
    const n = 9;
    for (let k = 0; k < n; k += 1) verts.push(random.range(0.72, 1.15));
    list.push({
      x, y,
      vx: random.range(-9, 9), vy: random.range(-7, 7),
      r: random.range(13, 24),
      ore: random.int(18, 42),
      oreMax: 42,
      verts, rot: random.range(0, Math.PI * 2), rotSpeed: random.range(-0.25, 0.25),
    });
  }
  return list;
}

function buildCells(random) {
  const list = [];
  for (let i = 0; i < CELL_COUNT; i += 1) {
    list.push({ x: random.range(90, FIELD.width - 90), y: random.range(90, FIELD.height - 90), active: true, phase: random.range(0, Math.PI * 2) });
  }
  return list;
}

function buildRelics(random) {
  // Open mid-field zones the flight lanes cross, spread across the field so the finds are
  // not all on one side: the list is rotated by a seeded offset, then taken in order.
  const zones = [
    [810, 230], [470, 500], [930, 360], [470, 230],
    [810, 500], [350, 360], [640, 250], [640, 470],
  ];
  const offset = Math.floor(random.next() * zones.length);
  const ordered = zones.slice(offset).concat(zones.slice(0, offset));
  const list = [];
  for (let i = 0; i < RELIC_COUNT; i += 1) {
    const def = RELICS[i % RELICS.length];
    let x = 0;
    let y = 0;
    let placed = false;
    for (const zone of ordered) {
      const cx = zone[0] + random.range(-50, 50);
      const cy = zone[1] + random.range(-50, 50);
      let clear = Math.hypot(cx - STATION.x, cy - STATION.y) > 150;
      for (const p of PLANETS) if (Math.hypot(cx - p.x, cy - p.y) < p.radius + 70) clear = false;
      for (const r of list) if (Math.hypot(cx - r.x, cy - r.y) < 90) clear = false;
      if (clear) { x = cx; y = cy; placed = true; break; }
    }
    if (!placed) { x = 120 + i * 60; y = 360; }
    list.push({ ...def, x, y, recovered: false, phase: random.range(0, Math.PI * 2) });
  }
  return list;
}

export function createWorld(seed) {
  const state = {
    seed,
    time: 0,
    ship: { x: STATION.x, y: STATION.y + 90, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false },
    planets: [],
    asteroids: [],
    cells: [],
    relics: [],
    particles: [],
    pulses: [],
    log: [],
    credits: 0,
    ore: 0,
    data: 0,
    relicsRecovered: 0,
    surveyed: 0,
    over: false,
    won: false,
    overReason: '',
    mining: null,
    hitCooldown: 0,
    docked: false,
    lowFuelWarned: false,
  };

  function stamp(text) {
    const total = Math.floor(state.time);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    state.log.push({ t: `${mm}:${ss}`, text });
    if (state.log.length > 30) state.log.shift();
  }

  function reset() {
    const random = createRandom(seed);
    state.time = 0;
    state.ship = { x: STATION.x, y: STATION.y + 90, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false };
    state.planets = buildPlanets(random);
    state.asteroids = buildAsteroids(random);
    state.cells = buildCells(random);
    state.relics = buildRelics(random);
    state.particles = [];
    state.pulses = [];
    state.log = [];
    state.credits = 0;
    state.ore = 0;
    state.creditFrac = 0;
    state.data = 0;
    state.relicsRecovered = 0;
    state.surveyed = 0;
    state.over = false;
    state.won = false;
    state.overReason = '';
    state.mining = null;
    state.hitCooldown = 0;
    state.docked = false;
    state.lowFuelWarned = false;
    stamp('Launched from Meridian Station.');
  }

  function burst(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + state.time;
      const v = speed * (0.4 + ((i * 37) % 10) / 14);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, size: 1.5 + ((i * 13) % 10) / 5, color });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function step(dt, input, ambient) {
    if (state.over && !ambient) return 0;
    let events = 0;
    state.time += dt;
    const ship = state.ship;
    state.mining = null;

    // Drift the rocks and the sky even when nobody is flying.
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.rotSpeed * dt;
      if (a.x < -30) a.x = FIELD.width + 30;
      if (a.x > FIELD.width + 30) a.x = -30;
      if (a.y < -30) a.y = FIELD.height + 30;
      if (a.y > FIELD.height + 30) a.y = -30;
    }

    if (ambient) {
      ship.x = STATION.x + Math.sin(state.time * 0.4) * 8;
      ship.y = STATION.y + 90 + Math.cos(state.time * 0.3) * 5;
      ship.angle = -Math.PI / 2 + Math.sin(state.time * 0.25) * 0.12;
      updateFx(dt);
      return 0;
    }

    // The comet's tail: two fading sparks per step at the head, trailing behind it.
    const comet = cometAt(state.time);
    if (comet) {
      for (let k = 0; k < 2; k += 1) {
        state.particles.push({
          x: comet.x + ((state.time * 791 + k * 173) % 26) - 13,
          y: comet.y + ((state.time * 613 + k * 211) % 26) - 13,
          vx: -30, vy: -14, life: 0.8, maxLife: 0.8, size: 2.2, color: k ? '#7fb6ff' : '#cfe6ff',
        });
      }
    }

    // Thrust: a vector from keys or from the autopilot, with inertia and drag.
    const mag = Math.hypot(input.x, input.y);
    ship.thrusting = false;
    if (mag > 0.05 && ship.fuel > 0) {
      const nx = input.x / Math.max(1, mag);
      const ny = input.y / Math.max(1, mag);
      const power = Math.min(1, mag);
      ship.vx += nx * SHIP.accel * power * dt;
      ship.vy += ny * SHIP.accel * power * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * power * dt);
      ship.thrusting = true;
      const bx = ship.x - Math.cos(ship.angle) * 16;
      const by = ship.y - Math.sin(ship.angle) * 16;
      state.particles.push({
        x: bx, y: by,
        vx: -Math.cos(ship.angle) * 90 + (state.time * 997 % 30) - 15,
        vy: -Math.sin(ship.angle) * 90 + (state.time * 613 % 30) - 15,
        life: 0.35, maxLife: 0.35, size: 2.5, color: '#ffb347',
      });
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }

    ship.fuel = Math.max(0, ship.fuel - SHIP.idleDrain * dt);
    if (ship.fuel <= LOW_FUEL && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      stamp('Low fuel — dock or grab a cell.');
      events |= EVENT_FUEL;
    }

    // Survey: linger inside a world's ring and the scan completes.
    for (const p of state.planets) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (!p.surveyed && d < p.radius + SURVEY_RADIUS) {
        p.survey += dt / SURVEY_SECONDS;
        if (state.time % 0.12 < dt) {
          const a = state.time * 2.1;
          state.particles.push({ x: p.x + Math.cos(a) * p.radius, y: p.y + Math.sin(a) * p.radius, vx: 0, vy: -12, life: 0.5, maxLife: 0.5, size: 2, color: '#7fd4ff' });
        }
        if (p.survey >= 1) {
          p.surveyed = true;
          state.surveyed += 1;
          state.credits += p.credits;
          state.data += p.amount;
          state.pulses.push({ x: p.x, y: p.y, r: p.radius, maxR: p.radius + 150, life: 0.9, maxLife: 0.9 });
          burst(p.x, p.y, '#7fd4ff', 36, 120, 0.8);
          stamp(`Surveyed ${p.name}: +${p.amount} ${p.resource}.`);
          events |= EVENT_SURVEY;
          if (state.surveyed === PLANETS.length) {
            state.won = true;
            state.over = true;
            state.overReason = 'complete';
            stamp('All six worlds surveyed!');
            events |= EVENT_WIN | EVENT_OVER;
          }
        }
      } else if (!p.surveyed && p.survey > 0) {
        p.survey = Math.max(0, p.survey - dt * 0.25);
      }
    }

    // Mining: hold the beam on a rock inside range and the ore comes off it.
    if (input.mine) {
      let best = null;
      let bestD = SHIP.mineRange;
      for (const a of state.asteroids) {
        if (a.ore <= 0) continue;
        const d = Math.hypot(ship.x - a.x, ship.y - a.y);
        if (d < bestD) { bestD = d; best = a; }
      }
      if (best) {
        state.mining = best;
        const take = Math.min(best.ore, SHIP.mineRate * dt);
        best.ore -= take;
        state.ore += take;
        // Ore pays out in whole credits: the fraction waits for the next rock.
        state.creditFrac += take * ORE_PRICE;
        const whole = Math.floor(state.creditFrac);
        if (whole > 0) {
          state.credits += whole;
          state.creditFrac -= whole;
        }
        if (state.time % 0.09 < dt) {
          burst(best.x, best.y, '#ffd76a', 12, 80, 0.5);
        }
        events |= EVENT_MINE;
      }
    }

    // Fuel cells and the station keep the run going.
    for (const c of state.cells) {
      if (!c.active) continue;
      if (Math.hypot(ship.x - c.x, ship.y - c.y) < 28) {
        c.active = false;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 35);
        state.lowFuelWarned = ship.fuel <= LOW_FUEL;
        burst(c.x, c.y, '#7dff9a', 14, 80, 0.6);
        stamp('Fuel cell recovered: +35 fuel.');
      }
    }
    // Ancient relics: fly close and the find is yours.
    for (const r of state.relics) {
      if (r.recovered) continue;
      if (Math.hypot(ship.x - r.x, ship.y - r.y) < RELIC_RADIUS) {
        r.recovered = true;
        state.relicsRecovered += 1;
        state.data += r.data;
        state.credits += r.credits;
        state.pulses.push({ x: r.x, y: r.y, r: 10, maxR: 120, life: 0.9, maxLife: 0.9 });
        burst(r.x, r.y, '#ffd76a', 24, 110, 0.8);
        stamp(`Recovered ${r.name}: +${r.data} data, +${r.credits} cr.`);
        events |= EVENT_RELIC;
      }
    }
    const dockD = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
    const wasDocked = state.docked;
    state.docked = dockD < DOCK_RADIUS;
    if (state.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 45 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 6 * dt);
      state.lowFuelWarned = ship.fuel <= LOW_FUEL;
      if (!wasDocked) stamp('Docked — refuelling and repairs.');
    }

    // Collisions: rocks and worlds bite when you arrive too fast.
    state.hitCooldown = Math.max(0, state.hitCooldown - dt);
    for (const a of state.asteroids) {
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = a.x + nx * min;
        ship.y = a.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= into * nx * 1.6;
          ship.vy -= into * ny * 1.6;
        }
        if (state.hitCooldown <= 0 && speed > 90) {
          const dmg = Math.min(22, (speed - 90) / 9);
          ship.hull -= dmg;
          state.hitCooldown = 0.5;
          burst(ship.x, ship.y, '#ff7a5a', 16, 130, 0.6);
          stamp(`Hull hit on an asteroid: -${dmg.toFixed(0)} hull.`);
          events |= EVENT_HIT;
        }
      }
    }
    for (const p of state.planets) {
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = p.radius + SHIP.radius - 2;
      if (d < min && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = p.x + nx * min;
        ship.y = p.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= into * nx * 1.7;
          ship.vy -= into * ny * 1.7;
        }
        if (state.hitCooldown <= 0 && speed > 150) {
          ship.hull -= 6;
          state.hitCooldown = 0.5;
          burst(ship.x, ship.y, '#ff7a5a', 12, 110, 0.5);
          stamp('Hard landing on a world: -6 hull.');
          events |= EVENT_HIT;
        }
      }
    }

    updateFx(dt);

    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'destroyed';
      burst(ship.x, ship.y, '#ff9a3c', 60, 220, 1.1);
      burst(ship.x, ship.y, '#ff5a3c', 40, 160, 0.9);
      stamp('Ship destroyed.');
      events |= EVENT_OVER;
    } else if (ship.fuel <= 0 && !state.docked) {
      state.over = true;
      state.overReason = 'stranded';
      stamp('Out of fuel — stranded in deep space.');
      events |= EVENT_OVER;
    }
    return events;
  }

  function updateFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.pulses.length - 1; i >= 0; i -= 1) {
      const p = state.pulses[i];
      p.life -= dt;
      p.r = p.maxR - (p.maxR - p.r) * 0.92;
      if (p.life <= 0) state.pulses.splice(i, 1);
    }
  }

  reset();
  return { state, reset, step, stamp };
}
