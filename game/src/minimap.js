// The system chart: a small live map of the whole Vela Reach in the HUD's
// corner, so the pilot — and anyone looking at a screenshot — can read the
// route at a glance: where the Kestrel is, what is surveyed, what is left,
// and where the fuel pods drift.
import { WORLD_RADIUS } from './config.js';

// Draw the chart inside (x, y, w, h) on ctx. Sites are dots in their own
// colours (green ring once surveyed), the ship a white dart, the nav beacon a
// cyan diamond, fuel pods cyan specks (only once Thalassa marks them).
export function drawSystemMap(ctx, state, x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const scale = (Math.min(w, h) / 2 - 8) / WORLD_RADIUS;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale * 0.82;

  ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▸ VELA REACH — SYSTEM CHART', x + 10, y + 16);

  // Faint orbit rings, so the dots sit on the map instead of floating.
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.16)';
  for (const site of state.sites) {
    if (site.kind === 'comet') continue;
    ctx.beginPath();
    ctx.ellipse(cx, cy, site.orbit * scale, site.orbit * scale * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Helion at the centre.
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Fuel pods, once the chart marks them.
  if (state.bonuses.podsMarked) {
    ctx.fillStyle = '#8fe8ff';
    for (const pod of state.pods) {
      ctx.fillRect(px(pod.x) - 1.5, py(pod.y) - 1.5, 3, 3);
    }
  }

  // Sites: filled dot unsurveyed, green-ringed once surveyed.
  for (const site of state.sites) {
    const sx = px(site.x);
    const sy = py(site.y);
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(sx, sy, site.id === 'haven' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (site.surveyed) {
      ctx.strokeStyle = '#8fe388';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Nav beacon.
  if (state.navTarget !== null) {
    const qx = px(state.navTarget.x);
    const qy = py(state.navTarget.y);
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(qx, qy - 5);
    ctx.lineTo(qx + 5, qy);
    ctx.lineTo(qx, qy + 5);
    ctx.lineTo(qx - 5, qy);
    ctx.closePath();
    ctx.stroke();
  }

  // The Kestrel: a white dart pointing along its heading.
  const ship = state.ship;
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
