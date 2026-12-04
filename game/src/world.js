// The world: one ship, one star system, and the rules that make a route a
// decision. Fixed-step only — no wall-clock time, no Math.random — so a seeded
// run replays exactly, shot for shot.
import {
  CREDIT_TARGET, FUEL_BURN, FUEL_MAX, HULL_MAX, MISSION_SECONDS, REFUEL_RANGE,
  SCAN_RANGE, SCAN_SECONDS, SHIP_DRAG, SHIP_THRUST, SHIP_TURN, SITES, STEP,
  WORLD_RADIUS,
} from './config.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_OVER = 2;
export const EVENT_SCAN_START = 4;
export const EVENT_HAZARD = 8;
export const EVENT_REFUEL = 16;

const ASTEROID_COUNT = 32;
const BELT_INNER = 1000;
const BELT_OUTER = 1260;
const TWO_PI = Math.PI * 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TWO_PI;
  while (d < -Math.PI) d += TWO_PI;
  return d;
}

function sitePosition(site, time) {
  const angle = site.angle + time * 0.02 * (340 / site.orbit);
  return { x: Math.cos(angle) * site.orbit, y: Math.sin(angle) * site.orbit * 0.82 };
}

export function createWorld(random) {
  const state = {
    time: 0,
    timeLeft: MISSION_SECONDS,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    credits: 0,
    discovered: [],
    log: [],
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2 },
    sites: [],
    asteroids: [],
    particles: [],
    scan: null,
    scanPulse: null,
    navTarget: null,
    banner: null,
    over: false,
    won: false,
    overReason: '',
    thrusting: false,
    hazardNear: '',
  };

  function reset() {
    state.time = 0;
    state.timeLeft = MISSION_SECONDS;
    state.fuel = FUEL_MAX;
    state.hull = HULL_MAX;
    state.credits = 0;
    state.discovered = [];
    state.log = [];
    state.sites = SITES.map((s) => ({ ...s, surveyed: false, x: 0, y: 0 }));
    state.asteroids = [];
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      const angle = random.next() * TWO_PI;
      const radius = BELT_INNER + random.next() * (BELT_OUTER - BELT_INNER);
      state.asteroids.push({
        angle, radius, size: 6 + random.next() * 14,
        spin: random.range(-0.4, 0.4), rot: random.next() * TWO_PI,
        shade: 90 + Math.floor(random.next() * 70),
      });
    }
    state.particles = [];
    state.scan = null;
    state.scanPulse = null;
    state.navTarget = null;
    state.banner = null;
    state.over = false;
    state.won = false;
    state.overReason = '';
    state.thrusting = false;
    state.hazardNear = '';
    const haven = state.sites[0];
    const pos = sitePosition(haven, 0);
    state.ship.x = pos.x + 70;
    state.ship.y = pos.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
    logLine('Kestrel away — chart the Reach.');
  }

  function logLine(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 9) state.log.shift();
  }

  // Haven Station is home, not a survey target: it is never scanned, so the
  // discovery count only ever counts worlds worth reaching.
  function nearestSite(x, y, onlyUnsurveyed) {
    let best = null;
    let bestD = Infinity;
    for (const site of state.sites) {
      if (onlyUnsurveyed && (site.surveyed || site.value === 0)) continue;
      const d = Math.hypot(site.x - x, site.y - y) - site.radius;
      if (d < bestD) { bestD = d; best = site; }
    }
    return best === null ? null : { site: best, distance: bestD };
  }

  function startScan(site) {
    state.scan = { site, progress: 0 };
    state.scanPulse = { x: site.x, y: site.y, radius: site.radius, alpha: 1 };
    return EVENT_SCAN_START;
  }

  function finishScan() {
    const site = state.scan.site;
    state.scan = null;
    site.surveyed = true;
    state.discovered.push(site.id);
    state.credits += site.value;
    logLine(site.found);
    state.banner = { title: 'DISCOVERY', sub: site.name, detail: site.blurb, t: 0 };
    if (state.credits >= CREDIT_TARGET) return endGame(true, 'Chart complete — 1,200 credits banked. The Reach is yours.');
    return EVENT_DISCOVERY;
  }

  function endGame(won, reason) {
    if (state.over) return 0;
    state.over = true;
    state.won = won;
    state.overReason = reason;
    logLine(won ? 'Mission complete. Kestrel is coming home.' : `Mission over — ${reason}`);
    return EVENT_OVER;
  }

  // Advance the world one fixed step. `control` is { thrust, turn, scan, nav }:
  // thrust 0/1, turn -1/0/1, scan an edge-triggered request, nav an optional
  // autopilot hold toward state.navTarget. Returns an event bitmask.
  function step(dt, control) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    state.timeLeft = Math.max(0, MISSION_SECONDS - state.time);
    if (state.banner !== null) {
      state.banner.t += dt;
      if (state.banner.t > 3.2) state.banner = null;
    }

    // Sites drift slowly along their orbits; asteroids creep around the belt.
    for (const site of state.sites) {
      const pos = sitePosition(site, state.time);
      site.x = pos.x;
      site.y = pos.y;
    }
    for (const rock of state.asteroids) {
      rock.angle += dt * 0.004;
      rock.rot += rock.spin * dt;
    }

    const ship = state.ship;
    let thrust = control.thrust === 1 && state.fuel > 0 ? 1 : 0;
    let turn = control.turn || 0;

    // Nav assist: hold SPACE (nav) and the helm steers itself to the beacon.
    if (control.nav && state.navTarget !== null) {
      const dx = state.navTarget.x - ship.x;
      const dy = state.navTarget.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      const err = angleDiff(want, ship.angle);
      turn = err > 0.12 ? 1 : err < -0.12 ? -1 : 0;
      thrust = Math.abs(err) < 0.6 && dist > 90 && state.fuel > 0 ? 1 : 0;
      if (dist < 60) state.navTarget = null;
    }

    ship.angle += turn * SHIP_TURN * dt;
    if (thrust === 1) {
      ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
      ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
      state.fuel = Math.max(0, state.fuel - FUEL_BURN * dt);
      // Exhaust: two particles a step, drifting back from the nozzle.
      for (let i = 0; i < 2; i += 1) {
        const back = ship.angle + Math.PI + (random.next() - 0.5) * 0.7;
        state.particles.push({
          x: ship.x - Math.cos(ship.angle) * 14,
          y: ship.y - Math.sin(ship.angle) * 14,
          vx: Math.cos(back) * 90 + (random.next() - 0.5) * 30,
          vy: Math.sin(back) * 90 + (random.next() - 0.5) * 30,
          life: 0.5 + random.next() * 0.3, age: 0,
        });
      }
    }
    state.thrusting = thrust === 1;
    const drag = Math.max(0, 1 - SHIP_DRAG * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    const fromCentre = Math.hypot(ship.x, ship.y);
    if (fromCentre > WORLD_RADIUS) {
      ship.x *= WORLD_RADIUS / fromCentre;
      ship.y *= WORLD_RADIUS / fromCentre;
      ship.vx *= -0.4;
      ship.vy *= -0.4;
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) state.particles.splice(i, 1);
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);

    // Scanning: E (or a click on a close site) starts it; hold still-ish and it lands.
    if (control.scan && state.scan === null) {
      const near = nearestSite(ship.x, ship.y, true);
      if (near !== null && near.distance < SCAN_RANGE) events |= startScan(near.site);
    }
    if (state.scan !== null) {
      state.scan.progress += dt / SCAN_SECONDS;
      state.scanPulse.radius += 260 * dt;
      state.scanPulse.alpha = Math.max(0, 1 - state.scan.progress);
      if (state.scan.progress >= 1) events |= finishScan();
    }

    // Home berth: slow and close to Haven refuels the tanks.
    const haven = state.sites[0];
    const havenD = Math.hypot(ship.x - haven.x, ship.y - haven.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (havenD < REFUEL_RANGE && speed < 90 && state.fuel < FUEL_MAX) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + 40 * dt);
      events |= EVENT_REFUEL;
    }

    // Hazards: Cinder cooks the hull, the Shard irradiates it, rocks hit hard.
    state.hazardNear = '';
    for (const site of state.sites) {
      if (site.hazard === 'none') continue;
      const d = Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius;
      if (d < 110) {
        state.hazardNear = site.hazard;
        state.hull = Math.max(0, state.hull - (site.hazard === 'heat' ? 7 : 5) * dt);
        events |= EVENT_HAZARD;
      }
    }
    for (const rock of state.asteroids) {
      const rx = Math.cos(rock.angle) * rock.radius;
      const ry = Math.sin(rock.angle) * rock.radius * 0.82;
      const d = Math.hypot(ship.x - rx, ship.y - ry);
      if (d < rock.size + 11) {
        state.hull = Math.max(0, state.hull - 8);
        ship.vx = (ship.x - rx) / (d || 1) * 160;
        ship.vy = (ship.y - ry) / (d || 1) * 160;
        rock.radius += 26;
        logLine('Hull strike — asteroid impact.');
        break;
      }
    }
    if (state.hull <= 0) return events | endGame(false, 'Hull breached. The Kestrel is lost.');
    if (state.fuel <= 0 && state.scan === null && state.navTarget === null) {
      // Adrift is not the end — the clock still runs, and the mission can still fail on time.
    }
    if (state.timeLeft <= 0) {
      return events | endGame(state.credits >= CREDIT_TARGET, 'Time expired — the survey window closed.');
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestSite, STEP };
}
