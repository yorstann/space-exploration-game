// The painter: one canvas, one camera, everything drawn from the world state.
// The camera follows the Kestrel; the starfield is screen-space in three
// parallax layers, so the map always feels deep, and three world-anchored
// nebulae give every corner of the Reach its own colour. All colours are flat
// canvas gradients — no image files, nothing fetched.
import { BONUS_LABELS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { clampLabelX } from './camera.js';
import { createRandom } from './random.js';
import { drawSystemMap } from './minimap.js';

// The HUD panels a label must never sit behind: the top bar, the discovery
// log (and its bonuses line), the minimap, and the hints bar at the foot.
// The panels are semi-transparent, so a label underneath shows through as
// ghost text over the log — a planet drifting behind one keeps its art but
// drops its labels, which reads as a background world instead of a bug.
const HUD_RECTS = [
  { x: 0, y: 0, w: VIEW_WIDTH, h: 52 },
  { x: 964, y: 64, w: 304, h: 258 },
  { x: 16, y: 602, w: 224, h: 168 },
  { x: 0, y: 770, w: VIEW_WIDTH, h: 30 },
];

function labelOverlapsHud(cx, y, halfWidth) {
  return HUD_RECTS.some(
    (rect) => cx + halfWidth > rect.x && cx - halfWidth < rect.x + rect.w
      && y > rect.y && y - 13 < rect.y + rect.h,
  );
}

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STAR_LAYERS = [
  { count: 90, parallax: 0.08, size: 2.2, alpha: 0.9 },
  { count: 140, parallax: 0.16, size: 1.4, alpha: 0.65 },
  { count: 170, parallax: 0.3, size: 0.9, alpha: 0.45 },
];

// Three nebula clouds, fixed to the world so they move with the map: a violet
// veil over the inner Reach, a teal bloom past Verdania, an amber drift out by
// the Shard. Each one is a place the pilot learns to steer by.
const NEBULAE = [
  { x: -750, y: -650, radius: 680, color: '124, 92, 220' },
  { x: 1150, y: 950, radius: 760, color: '46, 160, 170' },
  { x: 300, y: -1250, radius: 620, color: '220, 140, 60' },
];

function bar(ctx, x, y, width, height, fraction, fill, label, valueText) {
  ctx.fillStyle = 'rgba(5, 10, 22, 0.72)';
  ctx.fillRect(x - 1, y - 1, width + 2, height + 2);
  ctx.fillStyle = '#1b2b45';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, width * Math.min(1, Math.max(0, fraction))), height);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + height / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + width - 6, y + height / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  // Three star layers, each with its own depth, drift and twinkle.
  const layers = STAR_LAYERS.map((layer, li) => {
    const starRandom = createRandom(1337 + li * 977);
    const stars = [];
    for (let i = 0; i < layer.count; i += 1) {
      stars.push({
        x: starRandom.next() * VIEW_WIDTH * 1.4,
        y: starRandom.next() * VIEW_HEIGHT * 1.4,
        size: 0.6 + starRandom.next() * layer.size,
        twinkle: starRandom.next() * Math.PI * 2,
      });
    }
    return { ...layer, stars };
  });
  // Drifting dust motes, fixed to the world: faint texture in the void, so
  // no frame is ever just black between the orbits.
  const dustRandom = createRandom(4242);
  const dust = [];
  for (let i = 0; i < 320; i += 1) {
    const a = dustRandom.next() * Math.PI * 2;
    const rad = 200 + dustRandom.next() * 2250;
    dust.push({
      x: Math.cos(a) * rad, y: Math.sin(a) * rad * 0.82,
      size: 0.8 + dustRandom.next() * 1.4, alpha: 0.12 + dustRandom.next() * 0.2,
    });
  }
  const camera = { x: 0, y: 0 };
  let zoom = 1;

  function screenToWorld(px, py) {
    const rect = canvas.getBoundingClientRect();
    const ix = (px / rect.width) * VIEW_WIDTH;
    const iy = (py / rect.height) * VIEW_HEIGHT;
    return {
      x: camera.x + (ix - VIEW_WIDTH / 2) / zoom,
      y: camera.y + (iy - VIEW_HEIGHT / 2) / zoom,
    };
  }

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    g.addColorStop(0, '#0a0d26');
    g.addColorStop(0.55, '#070a1c');
    g.addColorStop(1, '#120a24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    for (const layer of layers) {
      const ox = (camera.x * layer.parallax) % (VIEW_WIDTH * 1.4);
      const oy = (camera.y * layer.parallax) % (VIEW_HEIGHT * 1.4);
      for (const star of layer.stars) {
        let sx = star.x - ox;
        let sy = star.y - oy;
        if (sx < 0) sx += VIEW_WIDTH * 1.4;
        if (sy < 0) sy += VIEW_HEIGHT * 1.4;
        if (sx > VIEW_WIDTH || sy > VIEW_HEIGHT) continue;
        const a = layer.alpha * (0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#cfe0ff';
        ctx.fillRect(sx, sy, star.size, star.size);
      }
    }
    ctx.globalAlpha = 1;
    // Nebula washes, fixed to the world so they move with the map.
    for (const neb of NEBULAE) {
      const p = toScreen(neb.x, neb.y);
      const grad = ctx.createRadialGradient(p.x, p.y, 20, p.x, p.y, neb.radius * zoom);
      grad.addColorStop(0, `rgba(${neb.color}, 0.30)`);
      grad.addColorStop(1, `rgba(${neb.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - neb.radius * zoom, p.y - neb.radius * zoom, neb.radius * zoom * 2, neb.radius * zoom * 2);
    }
  }

  function drawDust() {
    for (const mote of dust) {
      const p = toScreen(mote.x, mote.y);
      if (p.x < 0 || p.x > VIEW_WIDTH || p.y < 0 || p.y > VIEW_HEIGHT) continue;
      ctx.globalAlpha = mote.alpha;
      ctx.fillStyle = '#9fb4d8';
      ctx.fillRect(p.x, p.y, mote.size, mote.size);
    }
    ctx.globalAlpha = 1;
  }

  function toScreen(x, y) {
    return {
      x: (x - camera.x) * zoom + VIEW_WIDTH / 2,
      y: (y - camera.y) * zoom + VIEW_HEIGHT / 2,
    };
  }

  function drawStar() {
    const p = toScreen(0, 0);
    const glow = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 190 * zoom);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 190 * zoom, p.y - 190 * zoom, 380 * zoom, 380 * zoom);
    ctx.fillStyle = '#ffd678';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 54 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HELION', p.x, p.y + 78 * zoom);
  }

  function drawSite(site, time) {
    const p = toScreen(site.x, site.y);
    const r = site.radius * zoom;
    if (p.x < -220 || p.x > VIEW_WIDTH + 220 || p.y < -220 || p.y > VIEW_HEIGHT + 220) return;
    // Orbit ring, centred on Helion in screen space.
    const centre = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, site.orbit * zoom, site.orbit * 0.82 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (site.kind === 'station') {
      ctx.strokeStyle = '#8fd3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#274b66';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8fd3ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + time * 0.15;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * 10 * zoom, p.y + Math.sin(a) * 10 * zoom);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        ctx.stroke();
      }
      // Docking lights blinking around the ring, green then amber.
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3 + time * 0.15;
        const on = Math.sin(time * 2.4 + i * 1.7) > 0;
        ctx.fillStyle = on ? '#8fe388' : '#ffb347';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 2.5 * zoom + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (site.kind === 'anomaly') {
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r * 2.4);
      glow.addColorStop(0, 'rgba(182, 120, 240, 0.55)');
      glow.addColorStop(1, 'rgba(182, 120, 240, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - r * 2.4, p.y - r * 2.4, r * 4.8, r * 4.8);
      ctx.fillStyle = site.color;
      ctx.beginPath();
      const rot = time * 0.4;
      for (let i = 0; i < 6; i += 1) {
        const a = rot + (i * Math.PI) / 3;
        const px = p.x + Math.cos(a) * r;
        const py = p.y + Math.sin(a) * r * 0.8;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = site.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 0.55);
      ctx.lineTo(p.x + 7 * zoom, p.y);
      ctx.lineTo(p.x, p.y + r * 0.55);
      ctx.lineTo(p.x - 7 * zoom, p.y);
      ctx.closePath();
      ctx.fill();
      // Three small shards orbit the crystal, humming.
      for (let i = 0; i < 3; i += 1) {
        const a = -time * 0.9 + (i * Math.PI * 2) / 3;
        const sx = p.x + Math.cos(a) * r * 1.7;
        const sy = p.y + Math.sin(a) * r * 1.4;
        ctx.fillStyle = site.accent;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 5 * zoom);
        ctx.lineTo(sx + 4 * zoom, sy);
        ctx.lineTo(sx, sy + 5 * zoom);
        ctx.lineTo(sx - 4 * zoom, sy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (site.kind === 'comet') {
      // Ilya races around the Reach: a bright icy head and a long tail
      // streaming back along its path, so the pilot reads its motion.
      const aNow = site.angle + time * 0.11;
      const tx = -Math.sin(aNow);
      const ty = Math.cos(aNow) * 0.82;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const tailLen = 110 * zoom;
      const tail = ctx.createLinearGradient(p.x, p.y, p.x - ux * tailLen, p.y - uy * tailLen);
      tail.addColorStop(0, 'rgba(168, 230, 255, 0.75)');
      tail.addColorStop(1, 'rgba(168, 230, 255, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(p.x + -uy * 7 * zoom, p.y + ux * 7 * zoom);
      ctx.lineTo(p.x - ux * tailLen, p.y - uy * tailLen);
      ctx.lineTo(p.x + uy * 7 * zoom, p.y - ux * 7 * zoom);
      ctx.closePath();
      ctx.fill();
      const headGlow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 2.2);
      headGlow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      headGlow.addColorStop(0.4, 'rgba(168, 230, 255, 0.45)');
      headGlow.addColorStop(1, 'rgba(168, 230, 255, 0)');
      ctx.fillStyle = headGlow;
      ctx.fillRect(p.x - r * 2.2, p.y - r * 2.2, r * 4.4, r * 4.4);
      ctx.fillStyle = '#eaf7ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'derelict') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(zoom, zoom);
      ctx.rotate(-0.5 + Math.sin(time * 0.1) * 0.05);
      ctx.fillStyle = '#8a7a5c';
      ctx.fillRect(-26, -7, 52, 14);
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(-30, -4, 10, 8);
      ctx.fillRect(8, -11, 16, 7);
      ctx.fillStyle = '#5d4f38';
      ctx.fillRect(-18, -7, 4, 14);
      ctx.fillRect(6, -7, 4, 14);
      ctx.strokeStyle = '#5d4f38';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.lineTo(-14, 7);
      ctx.moveTo(2, -7);
      ctx.lineTo(2, 7);
      ctx.stroke();
      // A bent antenna, still standing after forty silent years.
      ctx.strokeStyle = '#8a7a5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -7);
      ctx.lineTo(-10, -20);
      ctx.lineTo(-6, -26);
      ctx.stroke();
      ctx.restore();
      const blink = Math.sin(time * 3) > 0.6;
      if (blink) {
        ctx.fillStyle = '#ff5a4e';
        ctx.beginPath();
        ctx.arc(p.x + 20 * zoom, p.y - 12 * zoom, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // A cold running light that still wakes, once in a while.
      if (Math.sin(time * 0.7) > 0.85) {
        ctx.fillStyle = '#ffe9b0';
        ctx.beginPath();
        ctx.arc(p.x - 24 * zoom, p.y + 2 * zoom, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Planets read as places: a shaded sphere, then the marks that make
      // each kind its own world — bands and rings, lava, clouds, cracks.
      // Halcyon's back ring goes down before the disc, its front ring after.
      if (site.kind === 'gas') {
        ctx.strokeStyle = 'rgba(255, 233, 176, 0.65)';
        ctx.lineWidth = 3 * zoom;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.28, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, site.accent);
      g.addColorStop(0.55, site.color);
      g.addColorStop(1, '#0a0d18');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      // Clip the surface marks to the disc, so nothing spills past the limb.
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.clip();
      if (site.kind === 'gas') {
        // Halcyon: cream and rust bands, a pale storm oval.
        const bands = ['rgba(255, 233, 176, 0.55)', 'rgba(200, 120, 60, 0.5)', 'rgba(255, 233, 176, 0.4)', 'rgba(160, 90, 50, 0.5)'];
        bands.forEach((colour, i) => {
          ctx.fillStyle = colour;
          ctx.fillRect(p.x - r, p.y - r + (i * 2 * r) / 4, 2 * r, r * 0.32);
        });
        ctx.fillStyle = 'rgba(255, 240, 200, 0.75)';
        ctx.beginPath();
        ctx.ellipse(p.x + r * 0.25, p.y + r * 0.3, r * 0.34, r * 0.16, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (site.kind === 'ocean') {
        // Thalassa: an ice cap, a drifting cloud arc, glints on the water.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - r * 0.72, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.ellipse(p.x + 6, p.y + 4, r * 0.6, r * 0.16, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for (let i = 0; i < 5; i += 1) {
          const gx = p.x - r * 0.5 + ((i * 37) % 10) * r * 0.1;
          const gy = p.y - r * 0.2 + ((i * 53) % 10) * r * 0.08;
          ctx.fillRect(gx, gy, 2, 2);
        }
      } else if (site.kind === 'volcanic') {
        // Cinder: lava rivers that pulse with the heat, embers rising.
        const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
        ctx.strokeStyle = `rgba(255, 179, 71, ${pulse})`;
        ctx.lineWidth = 2 * zoom;
        ctx.beginPath();
        ctx.moveTo(p.x - r * 0.6, p.y + 6);
        ctx.lineTo(p.x - 4, p.y - 8);
        ctx.lineTo(p.x + r * 0.5, p.y + 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - 10, p.y + r * 0.55);
        ctx.lineTo(p.x + 12, p.y + r * 0.3);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 120, 40, ${0.5 + 0.4 * Math.sin(time * 3.1)})`;
        ctx.beginPath();
        ctx.arc(p.x + r * 0.3, p.y - r * 0.45, 3 * zoom + 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (site.kind === 'jungle') {
        // Verdania: dark jungle masses under two slow cloud bands.
        ctx.fillStyle = 'rgba(20, 80, 30, 0.55)';
        ctx.beginPath();
        ctx.ellipse(p.x - 8, p.y + 10, r * 0.5, r * 0.3, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(10, 60, 25, 0.5)';
        ctx.beginPath();
        ctx.ellipse(p.x + r * 0.4, p.y - r * 0.3, r * 0.4, r * 0.25, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - r * 0.4, r * 0.7, r * 0.14, -0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(p.x - 6, p.y + r * 0.45, r * 0.55, r * 0.12, 0.25, 0, Math.PI * 2);
        ctx.stroke();
      } else if (site.kind === 'ice') {
        // Glaciem: cracks across the glaciers, craters pocking the dark sea.
        ctx.strokeStyle = 'rgba(20, 60, 110, 0.8)';
        ctx.lineWidth = 1.5 * zoom;
        ctx.beginPath();
        ctx.moveTo(p.x - r * 0.7, p.y - 4);
        ctx.lineTo(p.x, p.y + 6);
        ctx.lineTo(p.x + r * 0.6, p.y - 8);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(10, 40, 80, 0.7)';
        ctx.beginPath();
        ctx.moveTo(p.x - r * 0.2, p.y - r * 0.6);
        ctx.lineTo(p.x + r * 0.1, p.y - r * 0.2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(10, 40, 80, 0.55)';
        for (const [cx, cy, cr] of [[-0.3, 0.35, 0.12], [0.35, 0.15, 0.09], [0.05, 0.55, 0.08]]) {
          ctx.beginPath();
          ctx.arc(p.x + cx * r, p.y + cy * r, cr * r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (site.kind === 'rogue') {
        // The Wanderer: a cold dark world, lit only by a faint violet shimmer
        // that breathes — nobody has ever seen it lit at all.
        const shimmer = 0.25 + 0.2 * Math.sin(time * 1.3);
        ctx.strokeStyle = `rgba(216, 204, 255, ${shimmer})`;
        ctx.lineWidth = 2 * zoom;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.72, 0.3, Math.PI * 0.9);
        ctx.stroke();
        ctx.fillStyle = 'rgba(216, 204, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(p.x - r * 0.3, p.y - r * 0.25, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (site.kind === 'gas') {
        ctx.strokeStyle = 'rgba(255, 233, 176, 0.9)';
        ctx.lineWidth = 3 * zoom;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.28, 0, Math.PI);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Name, state and range: readable at a glance, even shrunk. The centre
    // is clamped so a label never runs off the frame's left or right edge —
    // the HAVEN label used to clip whenever the station drifted out to the
    // right. The labels also stack on whichever side has room: a planet
    // hugging the top edge wears its name underneath, one hugging the
    // bottom edge wears it on top, so nothing is ever cut by the top bar
    // or the hints bar at the foot of the screen.
    const nameAbove = p.y - r - 10 >= 66;
    const subBelow = p.y + r + 18 <= 764;
    let nameY;
    let subY;
    if (!nameAbove) {
      nameY = p.y + r + 18;
      subY = p.y + r + 36;
    } else if (!subBelow) {
      nameY = p.y - r - 28;
      subY = p.y - r - 10;
    } else {
      nameY = p.y - r - 10;
      subY = p.y + r + 18;
    }
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const nameWidth = ctx.measureText(site.name).width;
    const nameX = clampLabelX(p.x, nameWidth);
    ctx.font = '11px system-ui, sans-serif';
    let sub = '';
    let subColor = '#8fd3ff';
    if (site.surveyed) {
      sub = '✓ SURVEYED';
      subColor = '#8fe388';
    } else if (site.value > 0) {
      sub = `◈ ${site.value} cr`;
      subColor = '#ffd678';
    } else {
      sub = 'REFUEL';
    }
    const subWidth = ctx.measureText(sub).width;
    const subX = clampLabelX(p.x, subWidth);
    // Labels that would land on a HUD panel are dropped, not drawn through
    // the glass: the planet stays visible, the log stays clean.
    if (!labelOverlapsHud(nameX, nameY, nameWidth / 2)) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = site.surveyed ? '#8fe388' : '#eaf2ff';
      ctx.fillText(site.name, nameX, nameY);
    }
    if (!labelOverlapsHud(subX, subY, subWidth / 2)) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText(sub, subX, subY);
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const p = toScreen(ship.x, ship.y);
    // Exhaust particles; gold ones are discovery bursts, brighter and bigger.
    for (const pt of state.particles) {
      const q = toScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life) * 0.9;
      if (pt.gold) {
        ctx.fillStyle = '#ffd678';
        ctx.beginPath();
        ctx.arc(q.x, q.y, 3.4 * zoom, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.age < pt.life * 0.4 ? '#ffd678' : '#ff7a3c';
        ctx.beginPath();
        ctx.arc(q.x, q.y, 2.4 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Engine glow: a soft halo behind the nozzle while thrusting.
    if (state.thrusting) {
      const bx = p.x - Math.cos(ship.angle) * 14 * zoom;
      const by = p.y - Math.sin(ship.angle) * 14 * zoom;
      const halo = ctx.createRadialGradient(bx, by, 2, bx, by, 26 * zoom);
      halo.addColorStop(0, 'rgba(255, 200, 90, 0.7)');
      halo.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(bx - 26 * zoom, by - 26 * zoom, 52 * zoom, 52 * zoom);
    }
    // Thrust flame: a cone fanning back from the nozzle, flickering with time.
    if (state.thrusting) {
      const len = (30 + Math.sin(time * 42) * 7) * zoom;
      const bx = p.x - Math.cos(ship.angle) * 14 * zoom;
      const by = p.y - Math.sin(ship.angle) * 14 * zoom;
      const tipX = bx - Math.cos(ship.angle) * len;
      const tipY = by - Math.sin(ship.angle) * len;
      const perp = ship.angle + Math.PI / 2;
      const grad = ctx.createLinearGradient(bx, by, tipX, tipY);
      grad.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
      grad.addColorStop(0.6, 'rgba(255, 140, 50, 0.75)');
      grad.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(perp) * 6 * zoom, by + Math.sin(perp) * 6 * zoom);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx - Math.cos(perp) * 6 * zoom, by - Math.sin(perp) * 6 * zoom);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart silhouette with swept wings, white hull, amber trim,
    // a glass canopy and twin wing stripes — drawn big, so the pilot reads it
    // at a glance even shrunk to the contact sheet.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    ctx.scale(2.0 * zoom, 2.0 * zoom);
    ctx.fillStyle = '#eef3ff';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-11, -12);
    ctx.lineTo(-7, -4);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-5, -2.5, 9, 5);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(9, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, -7);
    ctx.lineTo(8, -2.5);
    ctx.moveTo(-2, 7);
    ctx.lineTo(8, 2.5);
    ctx.stroke();
    ctx.restore();
    // Scan pulse around a site being scanned.
    if (state.scanPulse !== null) {
      const q = toScreen(state.scanPulse.x, state.scanPulse.y);
      ctx.globalAlpha = Math.max(0, state.scanPulse.alpha);
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, state.scanPulse.radius * zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Scan progress ring on the ship.
    if (state.scan !== null) {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30 * zoom, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#bfe8ff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING…', p.x, p.y - 38 * zoom);
    }
    // Nav beacon.
    if (state.navTarget !== null) {
      const q = toScreen(state.navTarget.x, state.navTarget.y);
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - 10 * zoom);
      ctx.lineTo(q.x + 10 * zoom, q.y);
      ctx.lineTo(q.x, q.y + 10 * zoom);
      ctx.lineTo(q.x - 10 * zoom, q.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      const x = Math.cos(rock.angle) * rock.radius;
      const y = Math.sin(rock.angle) * rock.radius * 0.82;
      const p = toScreen(x, y);
      if (p.x < -40 || p.x > VIEW_WIDTH + 40 || p.y < -40 || p.y > VIEW_HEIGHT + 40) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = `rgb(${rock.shade}, ${rock.shade - 12}, ${rock.shade - 26})`;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = rock.size * zoom * (0.75 + ((i * 37) % 10) / 28);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Fuel pods: small ice crystals, pulsing cyan so a low-fuel pilot can spot
  // one at a glance. Marked on the system chart once Thalassa is surveyed.
  function drawPods(state, time) {
    for (const pod of state.pods) {
      const p = toScreen(pod.x, pod.y);
      if (p.x < -30 || p.x > VIEW_WIDTH + 30 || p.y < -30 || p.y > VIEW_HEIGHT + 30) continue;
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.6 + pod.phase);
      const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22 * zoom);
      glow.addColorStop(0, `rgba(143, 232, 255, ${0.5 * pulse})`);
      glow.addColorStop(1, 'rgba(143, 232, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 22 * zoom, p.y - 22 * zoom, 44 * zoom, 44 * zoom);
      ctx.fillStyle = '#bfefff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 9 * zoom);
      ctx.lineTo(p.x + 6 * zoom, p.y);
      ctx.lineTo(p.x, p.y + 9 * zoom);
      ctx.lineTo(p.x - 6 * zoom, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state, screen) {
    // Top bar.
    ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 52);
    bar(ctx, 16, 12, 240, 15, state.fuel / 100, state.fuel < 25 ? '#ff5a4e' : '#ffb347', 'FUEL', `${Math.ceil(state.fuel)}%`);
    bar(ctx, 16, 31, 240, 15, state.hull / 100, state.hull < 30 ? '#ff5a4e' : '#7fd4ff', 'HULL', `${Math.ceil(state.hull)}%`);
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = Math.floor(state.timeLeft % 60);
    ctx.fillStyle = state.timeLeft < 60 ? '#ff8a7a' : '#dfe9ff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`T-${minutes}:${String(seconds).padStart(2, '0')}`, VIEW_WIDTH / 2, 30);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('MISSION CLOCK', VIEW_WIDTH / 2, 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd678';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${state.credits} cr`, VIEW_WIDTH - 16, 30);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(`TARGET 1,800  ·  SURVEYED ${state.sites.filter((s) => s.surveyed && s.value > 0).length}/9`, VIEW_WIDTH - 16, 46);

    // Hazard warning.
    if (state.hazardNear !== '') {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.hazardNear === 'heat' ? '⚠ HULL OVERHEATING — PULL AWAY' : '⚠ RADIATION — SHIELDING STRAINED', VIEW_WIDTH / 2, 74);
    }
    if (state.fuel <= 0) {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ FUEL EMPTY — DRIFTING · RETURN TO HAVEN IS IMPOSSIBLE WITHOUT FUEL', VIEW_WIDTH / 2, 74);
    }
    if (state.refueling) {
      ctx.fillStyle = '#8fe388';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⛽ DOCKED AT HAVEN — TANKS FILLING', VIEW_WIDTH / 2, 94);
    }

    // Discovery log, right side.
    const logX = VIEW_WIDTH - 316;
    const logY = 64;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.66)';
    ctx.fillRect(logX, logY, 300, 218);
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
    ctx.strokeRect(logX, logY, 300, 218);
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▸ DISCOVERY LOG', logX + 12, logY + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#c8d8f2';
    const lines = state.log.slice(-7);
    lines.forEach((entry, i) => {
      const mm = Math.floor(entry.t / 60);
      const ss = String(Math.floor(entry.t % 60)).padStart(2, '0');
      // One line each, cut with an ellipsis: wrapped lines used to overlap.
      let text = `[${mm}:${ss}] ${entry.text}`;
      while (text.length > 1 && ctx.measureText(text).width > 276) text = text.slice(0, -1);
      if (text.length < `[${mm}:${ss}] ${entry.text}`.length) text = `${text.slice(0, -1)}…`;
      ctx.fillText(text, logX + 12, logY + 44 + i * 24);
    });

    // Survey bonuses earned so far, under the log: the depth the pilot has
    // unlocked, readable in a single glance. A long list wraps to a second
    // line instead of cutting off mid-word — the v2 line ended in "WIDE S…".
    const earned = Object.keys(BONUS_LABELS).filter((key) => state.bonuses[key]);
    ctx.fillStyle = earned.length === 0 ? '#7d90b5' : '#8fe388';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    if (earned.length === 0) {
      ctx.fillText('SURVEY BONUSES — none yet · scan a world', logX + 12, logY + 218 + 18);
    } else {
      const labels = earned.map((key) => BONUS_LABELS[key]);
      const lines = ['BONUSES'];
      for (const label of labels) {
        const candidate = lines[lines.length - 1] === 'BONUSES' ? `BONUSES  ${label}` : `${lines[lines.length - 1]} · ${label}`;
        if (ctx.measureText(candidate).width <= 276) lines[lines.length - 1] = candidate;
        else lines.push(`  ${label}`);
      }
      lines.forEach((line, i) => {
        ctx.fillText(line, logX + 12, logY + 218 + 18 + i * 16);
      });
    }

    // The system chart, bottom-left: the whole Reach in miniature.
    drawSystemMap(ctx, state, 16, VIEW_HEIGHT - 30 - 168, 210, 160);

    // Bottom hints.
    ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
    ctx.fillRect(0, VIEW_HEIGHT - 30, VIEW_WIDTH, 30);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / ARROWS thrust & steer   ·   E scan a nearby site   ·   CLICK set nav beacon, hold SPACE to fly to it   ·   P pause', VIEW_WIDTH / 2, VIEW_HEIGHT - 11);

    // Discovery banner.
    if (state.banner !== null && screen === SCREEN_PLAY) {
      const alpha = state.banner.t < 2.6 ? 1 : Math.max(0, 1 - (state.banner.t - 2.6) / 0.6);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(4, 12, 24, 0.82)';
      ctx.fillRect(VIEW_WIDTH / 2 - 320, 108, 640, 92);
      ctx.strokeStyle = '#ffd678';
      ctx.lineWidth = 2;
      ctx.strokeRect(VIEW_WIDTH / 2 - 320, 108, 640, 92);
      ctx.fillStyle = '#ffd678';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ DISCOVERY ✦', VIEW_WIDTH / 2, 132);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(state.banner.sub, VIEW_WIDTH / 2, 162);
      ctx.fillStyle = '#c8d8f2';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(state.banner.detail, VIEW_WIDTH / 2, 186);
      ctx.globalAlpha = 1;
    }
  }

  // A centred panel over the world. `dim` is how dark the backdrop goes:
  // the title dims hard, the end screen stays light so the surveyed system
  // shows around the result instead of vanishing behind a box.
  // A centred panel over the world. `dim` is how dark the backdrop goes and
  // `panel` sizes the box: the title dims hard and fills the screen, the end
  // screen stays light and small so the surveyed system shows around it.
  function overlayPanel(title, lines, accent, dim = 0.72, panel = {}) {
    const pw = panel.w ?? 720;
    const ph = panel.h ?? 500;
    const py = panel.y ?? 150;
    const pa = panel.alpha ?? 0.92;
    ctx.fillStyle = `rgba(3, 6, 14, ${dim})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = `rgba(6, 12, 26, ${pa})`;
    ctx.fillRect(VIEW_WIDTH / 2 - pw / 2, py, pw, ph);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_WIDTH / 2 - pw / 2, py, pw, ph);
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_WIDTH / 2, py + 74);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '16px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_WIDTH / 2, py + 122 + i * 28);
    });
  }

  function draw(state, screen, best, shotZoom = 1) {
    zoom = shotZoom;
    // Screen shake: a deterministic wobble from the clock, so a hull hit
    // lands visually and the same state always paints the same frame.
    const shakeX = state.shake > 0.2 ? Math.sin(state.time * 47) * state.shake : 0;
    const shakeY = state.shake > 0.2 ? Math.cos(state.time * 39) * state.shake : 0;
    camera.x = state.ship.x + shakeX;
    camera.y = state.ship.y + shakeY;
    drawBackground(state.time);
    drawDust();
    drawStar();
    drawAsteroids(state);
    drawPods(state, state.time);
    for (const site of state.sites) drawSite(site, state.time);
    drawShip(state, state.time);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      overlayPanel('ASTRA SURVEY II', [
        'Chart the Vela Reach aboard the survey ship Kestrel.',
        'Scan nine worlds, a derelict and a crystal anomaly — bank 1,800 credits',
        'before the six-minute survey window closes.',
        '',
        'WASD / ARROWS — thrust & steer      E — scan a nearby site',
        'CLICK — set a nav beacon      hold SPACE — autopilot to beacon',
        'Crack drifting fuel pods for tanks. Every world you survey pays a',
        'bonus that changes the next leg — and the Shard hides a ninth world.',
        'Dock slow at HAVEN STATION to refuel. Mind Cinder’s heat,',
        'the Shard’s radiation, and the rocks between the orbits.',
        '',
        best > 0 ? `Best haul so far: ${best} credits` : 'No survey flown yet — the Reach is waiting.',
        '',
        '— PRESS ENTER OR CLICK TO LAUNCH —',
      ], '#7fd4ff');
    } else if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', [
        'The Kestrel holds position. The clock holds too.',
        '',
        'P or ESC — resume      ENTER — restart the survey',
      ], '#9fb4d8');
    } else if (screen === SCREEN_OVER) {
      const accent = state.won ? '#ffd678' : '#ff8a7a';
      // The end panel stays small and light: the surveyed system — the
      // ship, the star, the Shard — shows around the result.
      overlayPanel(
        state.won ? 'CHART COMPLETE' : 'MISSION OVER',
        [
          state.overReason,
          '',
          `Credits banked: ${state.credits}  ·  Sites surveyed: ${state.sites.filter((s) => s.surveyed && s.value > 0).length}/9`,
          `Fuel left: ${Math.ceil(state.fuel)}%  ·  Hull: ${Math.ceil(state.hull)}%`,
          best > 0 ? `Best haul: ${Math.max(best, state.credits)} credits` : '',
          '',
          '— PRESS ENTER TO FLY AGAIN —',
        ].filter((line) => line !== ''),
        accent,
        0.35,
        { w: 680, h: 330, y: 120, alpha: 0.85 },
      );
    }
  }

  return { draw, screenToWorld };
}
