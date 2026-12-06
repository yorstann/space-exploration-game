// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the star system. ?shot=start|play|scan|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. Any page error is collected on
// window.__errors so a headless playtest can read it back.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVERY, EVENT_HAZARD, EVENT_OVER, EVENT_POD, EVENT_SCAN_START } from './world.js';
import { EVENT_SIGNAL } from './survey.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(text) {
  status.textContent = text;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    // Shots frame each scene close (see camera.js), so the cover shows the
    // ship, the star and a world in one frame instead of a black field.
    renderer.draw(world.state, scene.screen, scene.best, scene.zoom ?? 1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let alarmAt = 0;

  // Read-only handle for headless playtests: state, screen and best score.
  window.__astra = { world, screen: () => screen, best: () => best };

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Survey started. Scan the Reach and bank 1,200 credits before time runs out.');
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN_START) {
      audio.scanPing();
      announce('Scanning… hold position.');
    }
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      const lastLog = world.state.log[world.state.log.length - 1];
      if (lastLog) announce(lastLog.text);
    }
    if (events & EVENT_SIGNAL) {
      audio.signal();
      announce('A new signal — PALE WANDERER at the far edge of the Reach.');
    }
    if (events & EVENT_POD) {
      audio.pod();
    }
    if (events & EVENT_HAZARD) {
      const now = performance.now();
      if (now - alarmAt > 1500) {
        alarmAt = now;
        audio.alarm();
      }
    }
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      if (world.state.credits > best) {
        best = world.state.credits;
        saveBest(best);
      }
      announce(world.state.overReason);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const control = input.read();
    audio.unlock();

    if (control.pause && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      audio.click();
    }
    if (control.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.click();
      startGame();
    }
    if (control.click !== null) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PLAY) {
        const target = renderer.screenToWorld(control.click.x, control.click.y);
        const clicked = world.nearestSite(target.x, target.y, true);
        const inRange = world.nearestSite(world.state.ship.x, world.state.ship.y, true);
        if (clicked !== null && clicked.distance < 60 && inRange !== null && inRange.site === clicked.site && inRange.distance < 280) {
          // Clicked a site the ship is already close to: scan it right away.
          handleEvents(world.step(0, { thrust: 0, turn: 0, nav: false, scan: true, pause: false, confirm: false, click: null }));
        } else {
          world.state.navTarget = target;
        }
      }
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        handleEvents(world.step(STEP, control));
        if (screen !== SCREEN_PLAY) break;
      }
      audio.setThrust(world.state.thrusting);
    } else {
      audio.setThrust(false);
    }

    renderer.draw(world.state, screen, best);
  }

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
