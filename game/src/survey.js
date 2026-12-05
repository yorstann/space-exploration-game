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
      lines.push('Thalassa charts the currents — fuel pods marked on the chart.');
      break;
    case 'cinder':
      state.bonuses.heatShield = true;
      lines.push('Cinder heat-shielding salvaged — the lava no longer cooks the hull.');
      break;
    case 'verdania':
      state.bonuses.wideScan = true;
      state.scanRange = Math.round(SCAN_RANGE * 1.4);
      lines.push('Verdania ring-charts — scan reach extended.');
      break;
    case 'glaciem':
      state.bonuses.richPods = true;
      lines.push('Glaciem meltwater — fuel pods yield more from now on.');
      break;
    case 'meridian':
      state.credits += 100;
      lines.push('Meridian black box — salvage bonus +100 cr.');
      break;
    case 'halcyon':
      state.bonuses.thinBelt = true;
      state.asteroids.splice(0, Math.floor(state.asteroids.length / 2));
      lines.push('Halcyon storm lanes — the asteroid belt thins out.');
      break;
    case 'ilya':
      state.fuel = Math.min(100, state.fuel + 40);
      lines.push('Comet ice cracked — tanks +40 fuel.');
      break;
    case 'shard': {
      // The ninth world joins the chart: a new site the pilot can fly to.
      state.bonuses.wanderer = true;
      const found = state.sites.some((s) => s.id === WANDERER.id);
      if (!found) state.sites.push({ ...WANDERER, surveyed: false, x: 0, y: 0 });
      lines.push('The Shard hums a new signal — PALE WANDERER at the far edge.');
      break;
    }
    default:
      break;
  }
  return { lines, signal: site.id === 'shard' };
}
