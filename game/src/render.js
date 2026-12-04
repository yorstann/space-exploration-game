// The painter: one canvas, one camera, everything drawn from the world state.
// The camera follows the Kestrel; the starfield is screen-space with parallax,
// so the map always feels deep. All colours are flat canvas gradients — no
// image files, nothing fetched.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STAR_COUNT = 220;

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
  const stars = [];
  const starRandom = createRandom(1337);
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: starRandom.next() * VIEW_WIDTH * 1.4,
      y: starRandom.next() * VIEW_HEIGHT * 1.4,
      size: 0.6 + starRandom.next() * 1.8,
      twinkle: starRandom.next() * Math.PI * 2,
    });
  }
  const camera = { x: 0, y: 0 };

  function screenToWorld(px, py) {
    const rect = canvas.getBoundingClientRect();
    const ix = (px / rect.width) * VIEW_WIDTH;
    const iy = (py / rect.height) * VIEW_HEIGHT;
    return { x: camera.x + ix - VIEW_WIDTH / 2, y: camera.y + iy - VIEW_HEIGHT / 2 };
  }

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    g.addColorStop(0, '#070b1d');
    g.addColorStop(0.55, '#05070f');
    g.addColorStop(1, '#0a0618');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const ox = (camera.x * 0.18) % (VIEW_WIDTH * 1.4);
    const oy = (camera.y * 0.18) % (VIEW_HEIGHT * 1.4);
    for (const star of stars) {
      let sx = star.x - ox;
      let sy = star.y - oy;
      if (sx < 0) sx += VIEW_WIDTH * 1.4;
      if (sy < 0) sy += VIEW_HEIGHT * 1.4;
      if (sx > VIEW_WIDTH || sy > VIEW_HEIGHT) continue;
      const a = 0.45 + 0.35 * Math.sin(time * 1.4 + star.twinkle);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // A faint nebula wash, fixed to the world so it moves with the map.
    const neb = ctx.createRadialGradient(
      VIEW_WIDTH / 2 - camera.x * 0.05, VIEW_HEIGHT / 2 - camera.y * 0.05, 40,
      VIEW_WIDTH / 2 - camera.x * 0.05, VIEW_HEIGHT / 2 - camera.y * 0.05, 620,
    );
    neb.addColorStop(0, 'rgba(64, 48, 140, 0.16)');
    neb.addColorStop(1, 'rgba(64, 48, 140, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  function toScreen(x, y) {
    return { x: x - camera.x + VIEW_WIDTH / 2, y: y - camera.y + VIEW_HEIGHT / 2 };
  }

  function drawStar() {
    const p = toScreen(0, 0);
    const glow = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 190);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 190, p.y - 190, 380, 380);
    ctx.fillStyle = '#ffd678';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HELION', p.x, p.y + 78);
  }

  function drawSite(site, time) {
    const p = toScreen(site.x, site.y);
    if (p.x < -160 || p.x > VIEW_WIDTH + 160 || p.y < -160 || p.y > VIEW_HEIGHT + 160) return;
    // Orbit ring.
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(VIEW_WIDTH / 2 - camera.x, VIEW_HEIGHT / 2 - camera.y, site.orbit, site.orbit * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (site.kind === 'station') {
      ctx.strokeStyle = '#8fd3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#274b66';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8fd3ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + time * 0.15;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10);
        ctx.lineTo(p.x + Math.cos(a) * site.radius, p.y + Math.sin(a) * site.radius);
        ctx.stroke();
      }
    } else if (site.kind === 'anomaly') {
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, site.radius * 2.4);
      glow.addColorStop(0, 'rgba(182, 120, 240, 0.55)');
      glow.addColorStop(1, 'rgba(182, 120, 240, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - site.radius * 2.4, p.y - site.radius * 2.4, site.radius * 4.8, site.radius * 4.8);
      ctx.fillStyle = site.color;
      ctx.beginPath();
      const rot = time * 0.4;
      for (let i = 0; i < 6; i += 1) {
        const a = rot + (i * Math.PI) / 3;
        const px = p.x + Math.cos(a) * site.radius;
        const py = p.y + Math.sin(a) * site.radius * 0.8;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = site.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - site.radius * 0.55);
      ctx.lineTo(p.x + 7, p.y);
      ctx.lineTo(p.x, p.y + site.radius * 0.55);
      ctx.lineTo(p.x - 7, p.y);
      ctx.closePath();
      ctx.fill();
    } else if (site.kind === 'derelict') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.5 + Math.sin(time * 0.1) * 0.05);
      ctx.fillStyle = '#8a7a5c';
      ctx.fillRect(-26, -7, 52, 14);
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(-30, -4, 10, 8);
      ctx.fillRect(8, -11, 16, 7);
      ctx.strokeStyle = '#5d4f38';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.lineTo(-14, 7);
      ctx.moveTo(2, -7);
      ctx.lineTo(2, 7);
      ctx.stroke();
      ctx.restore();
      const blink = Math.sin(time * 3) > 0.6;
      if (blink) {
        ctx.fillStyle = '#ff5a4e';
        ctx.beginPath();
        ctx.arc(p.x + 20, p.y - 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const g = ctx.createRadialGradient(p.x - site.radius * 0.35, p.y - site.radius * 0.35, site.radius * 0.1, p.x, p.y, site.radius);
      g.addColorStop(0, site.accent);
      g.addColorStop(0.55, site.color);
      g.addColorStop(1, '#0a0d18');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (site.kind === 'ocean') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - site.radius * 0.72, site.radius * 0.55, site.radius * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.ellipse(p.x + 6, p.y + 4, site.radius * 0.6, site.radius * 0.16, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      } else if (site.kind === 'volcanic') {
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - site.radius * 0.6, p.y + 6);
        ctx.lineTo(p.x - 4, p.y - 8);
        ctx.lineTo(p.x + site.radius * 0.5, p.y + 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - 10, p.y + site.radius * 0.55);
        ctx.lineTo(p.x + 12, p.y + site.radius * 0.3);
        ctx.stroke();
      } else if (site.kind === 'jungle') {
        ctx.fillStyle = 'rgba(20, 80, 30, 0.55)';
        ctx.beginPath();
        ctx.ellipse(p.x - 8, p.y + 10, site.radius * 0.5, site.radius * 0.3, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - site.radius * 0.4, site.radius * 0.7, site.radius * 0.14, -0.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (site.kind === 'ice') {
        ctx.strokeStyle = 'rgba(20, 60, 110, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x - site.radius * 0.7, p.y - 4);
        ctx.lineTo(p.x, p.y + 6);
        ctx.lineTo(p.x + site.radius * 0.6, p.y - 8);
        ctx.stroke();
      }
    }

    // Name, state and range: readable at a glance, even shrunk.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = site.surveyed ? '#8fe388' : '#eaf2ff';
    ctx.fillText(site.name, p.x, p.y - site.radius - 10);
    ctx.font = '11px system-ui, sans-serif';
    if (site.surveyed) {
      ctx.fillStyle = '#8fe388';
      ctx.fillText('✓ SURVEYED', p.x, p.y + site.radius + 18);
    } else if (site.value > 0) {
      ctx.fillStyle = '#ffd678';
      ctx.fillText(`◈ ${site.value} cr`, p.x, p.y + site.radius + 18);
    } else {
      ctx.fillStyle = '#8fd3ff';
      ctx.fillText('REFUEL', p.x, p.y + site.radius + 18);
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const p = toScreen(ship.x, ship.y);
    // Exhaust particles.
    for (const pt of state.particles) {
      const q = toScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life) * 0.9;
      ctx.fillStyle = pt.age < pt.life * 0.4 ? '#ffd678' : '#ff7a3c';
      ctx.beginPath();
      ctx.arc(q.x, q.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Thrust flame: a cone fanning back from the nozzle, flickering with time.
    if (state.thrusting) {
      const len = 26 + Math.sin(time * 42) * 6;
      const bx = p.x - Math.cos(ship.angle) * 12;
      const by = p.y - Math.sin(ship.angle) * 12;
      const tipX = bx - Math.cos(ship.angle) * len;
      const tipY = by - Math.sin(ship.angle) * len;
      const perp = ship.angle + Math.PI / 2;
      const grad = ctx.createLinearGradient(bx, by, tipX, tipY);
      grad.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
      grad.addColorStop(0.6, 'rgba(255, 140, 50, 0.75)');
      grad.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(perp) * 5, by + Math.sin(perp) * 5);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx - Math.cos(perp) * 5, by - Math.sin(perp) * 5);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart silhouette with swept wings, white hull, amber trim.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#eef3ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-14, 4);
    ctx.lineTo(-6, 4);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-4, -2, 8, 4);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(8, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Scan pulse around a site being scanned.
    if (state.scanPulse !== null) {
      const q = toScreen(state.scanPulse.x, state.scanPulse.y);
      ctx.globalAlpha = Math.max(0, state.scanPulse.alpha);
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, state.scanPulse.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Scan progress ring on the ship.
    if (state.scan !== null) {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#bfe8ff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING…', p.x, p.y - 34);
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
      ctx.moveTo(q.x, q.y - 9);
      ctx.lineTo(q.x + 9, q.y);
      ctx.lineTo(q.x, q.y + 9);
      ctx.lineTo(q.x - 9, q.y);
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
        const r = rock.size * (0.75 + ((i * 37) % 10) / 28);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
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
    ctx.fillText(`TARGET 1,200  ·  SURVEYED ${state.sites.filter((s) => s.surveyed && s.value > 0).length}/6`, VIEW_WIDTH - 16, 46);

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

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = 'rgba(6, 12, 26, 0.92)';
    ctx.fillRect(VIEW_WIDTH / 2 - 360, 150, 720, 500);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_WIDTH / 2 - 360, 150, 720, 500);
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_WIDTH / 2, 224);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '16px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_WIDTH / 2, 272 + i * 28);
    });
  }

  function draw(state, screen, best) {
    camera.x = state.ship.x;
    camera.y = state.ship.y;
    drawBackground(state.time);
    drawStar();
    drawAsteroids(state);
    for (const site of state.sites) drawSite(site, state.time);
    drawShip(state, state.time);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      overlayPanel('ASTRA SURVEY', [
        'Chart the Vela Reach aboard the survey ship Kestrel.',
        'Scan six worlds, a derelict and an anomaly — bank 1,200 credits',
        'before the six-minute survey window closes.',
        '',
        'WASD / ARROWS — thrust & steer      E — scan a nearby site',
        'CLICK — set a nav beacon      hold SPACE — autopilot to beacon',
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
      overlayPanel(
        state.won ? 'CHART COMPLETE' : 'MISSION OVER',
        [
          state.overReason,
          '',
          `Credits banked: ${state.credits}  ·  Sites surveyed: ${state.sites.filter((s) => s.surveyed && s.value > 0).length}/6`,
          `Fuel left: ${Math.ceil(state.fuel)}%  ·  Hull: ${Math.ceil(state.hull)}%`,
          best > 0 ? `Best haul: ${Math.max(best, state.credits)} credits` : '',
          '',
          '— PRESS ENTER TO FLY AGAIN —',
        ].filter((line) => line !== ''),
        accent,
      );
    }
  }

  return { draw, screenToWorld };
}
