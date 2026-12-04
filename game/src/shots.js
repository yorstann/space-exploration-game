// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (turn toward the nearest unsurveyed site, thrust when
// lined up, scan in range, refuel at Haven when the tanks run low), so every
// frame is what a real flight looks like — and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { EVENT_DISCOVERY, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_AFTER_FIRST_FIND_SECONDS = 2;
const PLAY_LIMIT_SECONDS = 120;
const SCAN_SECONDS = 40;
const END_LIMIT_SECONDS = 600;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Steer the Kestrel like a careful pilot: nearest unsurveyed site, Haven when
// fuel is low, scan the moment a site is in range.
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  if (state.fuel < 45) {
    target = state.sites[0];
  } else {
    let bestD = Infinity;
    for (const site of state.sites) {
      if (site.surveyed || site.id === 'haven') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < bestD) { bestD = d; target = site; }
    }
    if (target === null) target = state.sites[0];
  }
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const err = angleDiff(want, ship.angle);
  const turn = err > 0.1 ? 1 : err < -0.1 ? -1 : 0;
  // Coast once up to speed: burning the whole way there wastes the tanks.
  const speed = Math.hypot(ship.vx, ship.vy);
  const thrust = Math.abs(err) < 0.55 && dist > 110 && speed < 320 ? 1 : 0;
  const near = world.nearestSite(ship.x, ship.y, true);
  const scan = near !== null && near.distance < 250 && state.scan === null;
  return { thrust, turn, nav: false, scan, pause: false, confirm: false, click: null };
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { thrust: 0, turn: 0, nav: false, scan: false, pause: false, confirm: false, click: null });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // The play scene freezes just after the first discovery lands, so the cover
  // shows the banner, the planet and the log entry all at once.
  if (name === 'play') {
    let afterFind = -1;
    for (let index = 0; index < PLAY_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_OVER) break;
      if (afterFind < 0 && events & EVENT_DISCOVERY) afterFind = 0;
      else if (afterFind >= 0) {
        afterFind += STEP;
        if (afterFind >= PLAY_AFTER_FIRST_FIND_SECONDS) break;
      }
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : SCAN_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    events = world.step(STEP, autopilot(world));
    if (events & EVENT_OVER) break;
    // The scan scene freezes the instant a scan is mid-flight.
    if (name === 'scan' && world.state.scan !== null && world.state.scan.progress > 0.45) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
}
