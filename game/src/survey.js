// Survey bonuses: what each discovery buys the pilot next. Every surveyed site
// pays its credits and one permanent change to the rules, so the route after a
// find is never the route before it — the chart itself is the progression.
import { POD_RICH_FUEL, SCAN_RANGE, WANDERER } from './config.js';

export const EVENT_SIGNAL = 64;

// Apply the bonus a site grants when its scan lands. `state` is the world
// state; the function mutates state.bonuses, state.sites, state.asteroids,
// state.scanRange and state.credits, and returns the extra log lines to show.
export function applySurveyBonus(state, site) {
  const lines = [];
  switch (site.id) {
    case 'thalassa':
      state.bonuses.podsMarked = true;
      lines.push('Thalassa charts the currents.');
      break;
    case 'cinder':
      state.bonuses.heatShield = true;
      lines.push('Heat-shielding salvaged.');
      break;
    case 'verdania':
      state.bonuses.wideScan = true;
      state.scanRange = Math.round(SCAN_RANGE * 1.4);
      lines.push('Scan reach extended.');
      break;
    case 'glaciem':
      state.bonuses.richPods = true;
      lines.push('Fuel pods yield more now.');
      break;
    case 'meridian':
      state.credits += 100;
      lines.push('Salvage bonus +100 cr.');
      break;
    case 'halcyon':
      state.bonuses.thinBelt = true;
      state.asteroids.splice(0, Math.floor(state.asteroids.length / 2));
      lines.push('Asteroid belt thins out.');
      break;
    case 'ilya':
      state.fuel = Math.min(100, state.fuel + 40);
      lines.push('Tanks +40 fuel.');
      break;
    case 'shard': {
      // The ninth world joins the chart: a new site the pilot can fly to.
      state.bonuses.wanderer = true;
      const found = state.sites.some((s) => s.id === WANDERER.id);
      if (!found) state.sites.push({ ...WANDERER, surveyed: false, x: 0, y: 0 });
      lines.push('New signal — PALE WANDERER.');
      break;
    }
    default:
      break;
  }
  return { lines, signal: site.id === 'shard' };
}
