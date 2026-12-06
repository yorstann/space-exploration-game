// The screenshot scenes behind ?shot=play|scan|dock|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (turn
// toward the nearest unsurveyed site, thrust when lined up, scan in range,
// crack a fuel pod or refuel at Haven when the tanks run low), so every frame
// is what a real flight looks like — and the same seed always gives the same
// frame. Every scene is gameplay: no title card, no full-screen text box.
// The camera frames each scene close (see camera.js), so the cover shows the
// ship, the star and a world in one frame instead of a black field.
import { REFUEL_RANGE, STEP } from './config.js';
import { shotZoom } from './camera.js';
import { EVENT_DISCOVERY, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const PLAY_LIMIT_SECONDS = 240;
const PLAY_AFTER_THIRD_FIND_SECONDS = 1.2;
const SCAN_LIMIT_SECONDS = 300;
const DOCK_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 600;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Steer the Kestrel like a careful pilot: nearest unsurveyed site, a fuel pod
// or Haven when the tanks run low, scan the moment a site is in range.
// `forceId` pins the target to one site (the scan scene flies to the Shard).
// `preferHaven` skips the pods and flies straight home on low fuel (the dock
// scene wants the station, not a pod).
function autopilot(world, forceId = null, preferHaven = false) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  if (forceId !== null) {
    target = state.sites.find((s) => s.id === forceId) ?? null;
  }
  if (target === null && state.fuel < 40) {
    if (preferHaven) {
      target = state.sites[0];
    } else {
      // A pod beats the long haul home when one is close enough to reach.
      let bestPod = null;
      let bestD = 700;
      for (const pod of state.pods) {
        const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
        if (d < bestD) { bestD = d; bestPod = pod; }
      }
      target = bestPod ?? state.sites[0];
    }
  }
  if (target === null) {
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
  // Pods have no id and must be flown right up to (60 units); sites stop
  // at scan range instead, so the cutoff depends on what is targeted.
  // The speed cap shrinks as the target nears, so the ship arrives instead
  // of circling it at full speed and never closing in.
  const speed = Math.hypot(ship.vx, ship.vy);
  const stopDist = target.id === undefined ? 70 : 110;
  const cap = Math.min(320, 60 + dist * 0.5);
  const thrust = Math.abs(err) < 0.55 && dist > stopDist && speed < cap ? 1 : 0;
  const near = world.nearestSite(ship.x, ship.y, true);
  const scan = near !== null && near.distance < 250 && state.scan === null;
  return { thrust, turn, nav: false, scan, pause: false, confirm: false, click: null };
}

/**
 * Set `world` to the named scene (play, scan, dock or end; any other name is
 * play) and return the screen to draw over it, the best score to show, and
 * the camera zoom for the shot.
 */
export function stageShot(name, world) {
  world.reset();
  // The cover freezes just after the third discovery lands, banner still up,
  // log already three lines deep, framed close on the ship and the star.
  // The pilot is mid-route to the next world by then, so the frame waits
  // until the ship swings past Helion — the star in the frame is what makes
  // the cover a place, not a void — and gives up after three seconds so the
  // banner is always still up when the freeze lands.
  if (name === 'play') {
    let finds = 0;
    let afterFind = -1;
    for (let index = 0; index < PLAY_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_OVER) break;
      if (events & EVENT_DISCOVERY) {
        finds += 1;
        if (finds >= 3) afterFind = 0;
      } else if (afterFind >= 0) {
        afterFind += STEP;
        const nearHelion = Math.hypot(world.state.ship.x, world.state.ship.y) < 700;
        if ((afterFind >= PLAY_AFTER_THIRD_FIND_SECONDS && nearHelion) || afterFind >= 3.0) break;
      }
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits, zoom: shotZoom('play') };
  }
  // The scan scene freezes mid-scan on the Shard itself: the crystal, the
  // scan ring, the pulse — the most dramatic site in the Reach. It surveys
  // two nearer worlds first, so the log and the bonuses are already alive
  // in the frame when the Shard's scan starts.
  if (name === 'scan') {
    for (let index = 0; index < SCAN_LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world));
      if (world.state.over) break;
      if (world.state.discovered.length >= 2) break;
    }
    for (let index = 0; index < SCAN_LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world, 'shard'));
      if (world.state.over) break;
      if (world.state.scan !== null && world.state.scan.progress > 0.45) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits, zoom: shotZoom('scan') };
  }
  // The dock scene freezes while the tanks fill at Haven: station ring,
  // docking lights, refuel banner, pods drifting nearby. The tanks start
  // half gone — a mid-mission return, not the launch — so the pilot flies
  // out, surveys, and comes home for fuel instead of winning first.
  if (name === 'dock') {
    world.state.fuel = 55;
    for (let index = 0; index < DOCK_LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world, null, true));
      if (world.state.over) break;
      const haven = world.state.sites[0];
      const d = Math.hypot(world.state.ship.x - haven.x, world.state.ship.y - haven.y);
      const speed = Math.hypot(world.state.ship.vx, world.state.ship.vy);
      // The ship spawns beside Haven, so only count a refuel after it has
      // flown out, surveyed, and come home for fuel.
      if (world.state.refueling && d < REFUEL_RANGE && speed < 60
        && world.state.discovered.length > 0 && world.state.time > 10) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits, zoom: shotZoom('dock') };
  }
  // The end scene plays to the win and freezes on the gameplay frame: the
  // ship beside the ninth world, gold burst still in the air, the win ribbon
  // riding over the surveyed system — never a panel covering the game. (v2
  // froze on the result panel and the shot showed no game at all.)
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world));
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_PLAY, best: world.state.credits, zoom: shotZoom('end') };
}
