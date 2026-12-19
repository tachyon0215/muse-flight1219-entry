// Chase-camera renderer: dawn sky, island heightfield, sea, rings, runway and the Puffin.
import { PALETTES } from './config.js';
import { CLOUDS, LIGHTHOUSE, PINES, onRunway, terrainHeight } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function makeCamera(s, w, h) {
  const back = s.camera === 1 ? 17 : 40;
  const up = s.camera === 1 ? 6.5 : 13;
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  const cam = {
    x: s.x - fx * back, y: s.y + up - s.pitch * 16, z: s.z - fz * back,
    fx, fz, pitch: s.pitch * 0.55 - 0.045, w, h, f: h * 1.02,
  };
  cam.rx = Math.cos(s.heading); cam.rz = -Math.sin(s.heading);
  cam.cosP = Math.cos(cam.pitch); cam.sinP = Math.sin(cam.pitch);
  return cam;
}

/** Project a world point; returns [screenX, screenY, depth] or null when behind. */
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const right = dx * cam.rx + dz * cam.rz;
  const fwdFlat = dx * cam.fx + dz * cam.fz;
  const fwd = fwdFlat * cam.cosP + dy * cam.sinP;
  if (fwd < 4) return null;
  const upv = -fwdFlat * cam.sinP + dy * cam.cosP;
  return [cam.w / 2 + (right / fwd) * cam.f, cam.h / 2 - (upv / fwd) * cam.f, fwd];
}

function fogged(pal, rgb, depth) {
  const t = clamp((depth - 700) / 3200, 0, 0.82);
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${1 - t * 0.55})`;
}

function terrainColour(pal, hgt, slope) {
  if (hgt < 3) return pal.sand;
  if (hgt > 215 || slope > 0.85) return pal.rock;
  const t = clamp(hgt / 215, 0, 1);
  return [lerp(pal.grass[0], pal.rock[0], t * 0.55), lerp(pal.grass[1], pal.rock[1], t * 0.55), lerp(pal.grass[2], pal.rock[2], t * 0.55)];
}

function drawSky(ctx, s, w, h, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Sun low over the water, plus aurora ribbons on the night sortie.
  const sunX = w * (0.5 + Math.sin(-s.heading + 0.7) * 0.55);
  const sunY = h * (0.40 + s.pitch * 0.35);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  glow.addColorStop(0, pal.sun); glow.addColorStop(0.12, 'rgba(255,240,200,0.55)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.035, 0, Math.PI * 2); ctx.fill();
  if (s.mission.palette === 2) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = h * (0.10 + band * 0.07) + Math.sin(x * 0.006 + band * 2 + s.time * 0.15) * h * 0.045;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${90 + band * 40},255,${180 - band * 30},${0.20 - band * 0.05})`;
      ctx.lineWidth = h * 0.028; ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % w, y = (i * 97.7) % (h * 0.4);
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
}

function drawSea(ctx, cam, pal, w, h) {
  const horizon = project(cam, cam.x + cam.fx * 9000, 0, cam.z + cam.fz * 9000);
  const hy = horizon ? horizon[1] : h * 0.5;
  const g = ctx.createLinearGradient(0, hy, 0, h);
  g.addColorStop(0, pal.seaFar); g.addColorStop(0.35, pal.sea); g.addColorStop(1, pal.sea);
  ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, hy), w, h);
  // Sun glitter path on the water.
  ctx.fillStyle = 'rgba(255,235,190,0.16)';
  for (let i = 0; i < 46; i++) {
    const t = i / 46, y = hy + (h - hy) * t * t;
    const spread = 26 + t * w * 0.16;
    const cx = w * (0.5 + Math.sin(-camHeading(cam) + 0.7) * 0.55);
    ctx.fillRect(cx - spread / 2 + Math.sin(i * 12.9) * spread * 0.3, y, spread * (0.35 + (i % 5) * 0.1), 2);
  }
}
function camHeading(cam) { return Math.atan2(cam.fx, cam.fz); }

function drawTerrain(ctx, s, cam, pal) {
  const step = 95, extent = 3300;
  const cx = Math.round(s.x / step) * step, cz = Math.round(s.z / step) * step;
  const cells = [];
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const x = cx + gx, z = cz + gz;
      const mx = x + step / 2, mz = z + step / 2;
      const depth = Math.hypot(mx - cam.x, mz - cam.z);
      if (depth > extent) continue;
      const h00 = terrainHeight(x, z), h10 = terrainHeight(x + step, z);
      const h01 = terrainHeight(x, z + step), h11 = terrainHeight(x + step, z + step);
      if (Math.max(h00, h10, h01, h11) < 5) continue; // open water: let the sea show
      cells.push({ x, z, depth, h00, h10, h01, h11 });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const c of cells) {
    const pts = [
      project(cam, c.x, Math.max(c.h00, 0), c.z),
      project(cam, c.x + step, Math.max(c.h10, 0), c.z),
      project(cam, c.x + step, Math.max(c.h11, 0), c.z + step),
      project(cam, c.x, Math.max(c.h01, 0), c.z + step),
    ];
    if (pts.some((p) => !p)) continue;
    const avg = (c.h00 + c.h10 + c.h01 + c.h11) / 4;
    const slope = Math.max(Math.abs(c.h10 - c.h00), Math.abs(c.h01 - c.h00)) / step;
    const shade = clamp(0.82 + (c.h10 - c.h01) / 130, 0.55, 1.12);
    const base = terrainColour(pal, avg, slope);
    const hash = Math.abs(Math.sin(c.x * 12.9898 + c.z * 78.233) * 43758.5453) % 1;
    const vary = 0.9 + hash * 0.2;
    let rgb = base.map((v) => Math.round(clamp(v * shade * vary, 0, 255)));
    if (avg > 18 && avg < 62 && hash > 0.84) rgb = [Math.round(196 * shade), Math.round(168 * shade), Math.round(92 * shade)]; // harvested fields
    if (avg >= 5 && avg < 11) rgb = [Math.round(240 * shade), Math.round(220 * shade), Math.round(170 * shade)]; // pale shoreline
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = fogged(pal, rgb, c.depth);
    ctx.fill();
  }
  // Pines as dark triangles where the islands are wooded.
  ctx.fillStyle = 'rgba(24,64,40,0.9)';
  for (const p of PINES) {
    const d = Math.hypot(p.x - cam.x, p.z - cam.z);
    if (d > 1500 || d < 30) continue;
    const base = project(cam, p.x, p.h, p.z);
    const top = project(cam, p.x, p.h + p.s, p.z);
    if (!base || !top) continue;
    const half = Math.max(1, (p.s * 0.32 / d) * cam.f);
    ctx.beginPath();
    ctx.moveTo(base[0] - half, base[1]); ctx.lineTo(top[0], top[1]); ctx.lineTo(base[0] + half, base[1]);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, cam, pal, s) {
  const corners = [[-15, -280], [15, -280], [15, 280], [-15, 280]];
  const pts = corners.map(([x, z]) => project(cam, x, 34.4, z));
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = '#3c4148'; ctx.fill();
  ctx.strokeStyle = '#f5e9c8'; ctx.lineWidth = 2; ctx.stroke();
  // Threshold bars, centreline dashes and edge lanterns.
  ctx.fillStyle = '#f8f4e2';
  for (let z = -250; z <= 250; z += 42) {
    const a = project(cam, -1.6, 34.6, z), b = project(cam, 1.6, 34.6, z + 20);
    if (a && b) ctx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(1.5, Math.abs(b[0] - a[0])), Math.max(1.5, Math.abs(b[1] - a[1])));
  }
  for (let z = -280; z <= 280; z += 40) {
    for (const x of [-19, 19]) {
      const p = project(cam, x, 36, z);
      if (!p) continue;
      const r = clamp(320 / p[2], 1.2, 5);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Windsock and the little mail shed beside the strip.
  const shed = project(cam, 52, 34, -60), shedTop = project(cam, 52, 46, -60);
  if (shed && shedTop) {
    const wdt = clamp(9000 / shed[2], 2, 90);
    ctx.fillStyle = '#8a4a38'; ctx.fillRect(shed[0] - wdt / 2, shedTop[1], wdt, shed[1] - shedTop[1]);
    ctx.fillStyle = '#5d3125';
    ctx.beginPath(); ctx.moveTo(shed[0] - wdt * 0.62, shedTop[1]); ctx.lineTo(shed[0], shedTop[1] - wdt * 0.3); ctx.lineTo(shed[0] + wdt * 0.62, shedTop[1]); ctx.closePath(); ctx.fill();
  }
  const lh = project(cam, LIGHTHOUSE.x, LIGHTHOUSE.h, LIGHTHOUSE.z);
  const lhTop = project(cam, LIGHTHOUSE.x, LIGHTHOUSE.h + 34, LIGHTHOUSE.z);
  if (lh && lhTop) {
    const wdt = clamp(2600 / lh[2], 1.5, 26);
    ctx.fillStyle = '#f2ede0'; ctx.fillRect(lh[0] - wdt / 2, lhTop[1], wdt, lh[1] - lhTop[1]);
    ctx.fillStyle = '#c33d2e'; ctx.fillRect(lh[0] - wdt / 2, lhTop[1] + (lh[1] - lhTop[1]) * 0.35, wdt, (lh[1] - lhTop[1]) * 0.2);
    const beam = 0.5 + 0.5 * Math.sin(s.time * 1.4);
    ctx.fillStyle = `rgba(255,230,150,${0.35 + beam * 0.5})`;
    ctx.beginPath(); ctx.arc(lhTop[0], lhTop[1], clamp(1500 / lh[2], 1.5, 9), 0, Math.PI * 2); ctx.fill();
  }
}

function drawRings(ctx, s, cam) {
  s.rings.forEach((ring, i) => {
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) return;
    const radius = clamp((30 / p[2]) * cam.f, 3, 340);
    const isNext = i === s.ringIndex;
    const pulse = isNext ? 1 + Math.sin(s.time * 4) * 0.05 : 1;
    ctx.beginPath(); ctx.arc(p[0], p[1], radius * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = ring.taken ? 'rgba(140,255,190,0.35)' : isNext ? '#ffd76a' : 'rgba(255,190,110,0.55)';
    ctx.lineWidth = clamp(radius * 0.14, 2, 16);
    ctx.stroke();
    if (isNext) {
      ctx.beginPath(); ctx.arc(p[0], p[1], radius * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,215,106,0.35)'; ctx.lineWidth = clamp(radius * 0.4, 4, 42); ctx.stroke();
      // Lanterns around the hoop and a light pillar so it reads from far off.
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + s.time * 0.6;
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * radius * pulse, p[1] + Math.sin(a) * radius * pulse, clamp(radius * 0.07, 1.5, 7), 0, Math.PI * 2); ctx.fill();
      }
      const base = project(cam, ring.x, Math.max(terrainHeight(ring.x, ring.z), 0), ring.z);
      if (base) {
        ctx.strokeStyle = 'rgba(255,215,106,0.28)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p[0], p[1] + radius); ctx.lineTo(base[0], base[1]); ctx.stroke();
      }
    }
  });
}

function drawClouds(ctx, s, cam, pal) {
  const sorted = CLOUDS.map((c) => ({ c, d: Math.hypot(c.x - cam.x, c.z - cam.z) }))
    .filter((o) => o.d < 4200 && o.d > 60).sort((a, b) => b.d - a.d);
  for (const { c, d } of sorted) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const r = clamp((c.r * 0.72 / d) * cam.f, 4, 300);
    ctx.fillStyle = s.mission.palette === 1 ? 'rgba(120,130,140,0.34)' : 'rgba(255,244,230,0.34)';
    for (let i = 0; i < c.puffs; i++) {
      const ox = Math.sin(c.seed + i * 2.1) * r * 0.55;
      const oy = Math.cos(c.seed * 2 + i * 1.7) * r * 0.16;
      ctx.beginPath(); ctx.ellipse(p[0] + ox, p[1] + oy, r * (0.55 - i * 0.06), r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** The Puffin herself: cream-and-crimson mail plane, drawn big in the chase view. */
export function drawPlane(ctx, s, w, h) {
  const cx = w / 2 + Math.sin(s.roll) * -w * 0.03 + (s.shake ? (Math.random() - 0.5) * s.shake * 9 : 0);
  const cy = h * 0.62 + s.pitch * h * 0.10 + (s.shake ? (Math.random() - 0.5) * s.shake * 7 : 0);
  const scale = s.camera === 1 ? h / 340 : h / 520;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.roll * 0.92);
  ctx.scale(scale, scale);
  // Tailplane and fin.
  ctx.fillStyle = '#a52f27';
  ctx.beginPath(); ctx.moveTo(-58, 26); ctx.lineTo(58, 26); ctx.lineTo(44, 40); ctx.lineTo(-44, 40); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(7, 18); ctx.lineTo(5, -34); ctx.lineTo(-5, -34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3e5c3'; ctx.fillRect(-5, -34, 10, 9);
  // Main wing with crimson tips and mail-roundel stripes.
  const wing = ctx.createLinearGradient(-190, 0, 190, 0);
  wing.addColorStop(0, '#a52f27'); wing.addColorStop(0.16, '#f3e5c3'); wing.addColorStop(0.5, '#f8efdb');
  wing.addColorStop(0.84, '#f3e5c3'); wing.addColorStop(1, '#a52f27');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-196, -6); ctx.quadraticCurveTo(-120, -20, -34, -14); ctx.lineTo(34, -14);
  ctx.quadraticCurveTo(120, -20, 196, -6); ctx.quadraticCurveTo(120, 8, 34, 10); ctx.lineTo(-34, 10);
  ctx.quadraticCurveTo(-120, 8, -196, -6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#274b6e';
    ctx.beginPath(); ctx.arc(sx * 132, -4, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx * 132, -4, 6, 0, Math.PI * 2); ctx.fill();
    // Aileron hinge lines.
    ctx.strokeStyle = 'rgba(90,50,30,0.4)';
    ctx.beginPath(); ctx.moveTo(sx * 84, 6); ctx.lineTo(sx * 176, -2); ctx.stroke();
  }
  // Fuselage tapering to the tail, canopy and mail sacks behind the pilot.
  const body = ctx.createLinearGradient(0, -30, 0, 44);
  body.addColorStop(0, '#fbf3df'); body.addColorStop(0.55, '#f3e5c3'); body.addColorStop(1, '#c9b183');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-26, -22); ctx.quadraticCurveTo(0, -34, 26, -22);
  ctx.quadraticCurveTo(30, 16, 13, 38); ctx.quadraticCurveTo(0, 46, -13, 38);
  ctx.quadraticCurveTo(-30, 16, -26, -22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.35)'; ctx.stroke();
  ctx.fillStyle = '#a52f27'; ctx.fillRect(-27, 12, 54, 8);
  // Vertical fin rising from the tail, nearest the camera.
  ctx.fillStyle = '#f8efdb';
  ctx.beginPath(); ctx.moveTo(-7, 44); ctx.lineTo(7, 44); ctx.lineTo(5, 4); ctx.quadraticCurveTo(0, -2, -5, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#a52f27'; ctx.fillRect(-5, 2, 10, 9);
  ctx.fillStyle = '#2c4a63';
  ctx.beginPath(); ctx.ellipse(0, -16, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,230,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-5, -23, 6, 10, -0.4, 0, Math.PI * 2); ctx.fill();
  // Pilot helmet dot inside the glass.
  ctx.fillStyle = '#e8b98a'; ctx.beginPath(); ctx.arc(0, -12, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a2b'; ctx.beginPath(); ctx.arc(0, -15, 5.5, Math.PI, Math.PI * 2); ctx.fill();
  // Landing gear legs and spats when down.
  if (s.gear) {
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5;
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 16, 30); ctx.lineTo(sx * 34, 62); ctx.stroke();
      ctx.fillStyle = '#33302c';
      ctx.beginPath(); ctx.ellipse(sx * 36, 68, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a52f27';
      ctx.beginPath(); ctx.ellipse(sx * 36, 60, 10, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
  }
  // Propeller blur disc ahead of the cowling, spinner at its heart.
  ctx.fillStyle = 'rgba(60,50,45,0.13)';
  ctx.beginPath(); ctx.ellipse(0, -30, 88, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,45,0.45)'; ctx.lineWidth = 3;
  const blade = Math.sin(s.prop) * 58;
  ctx.beginPath(); ctx.moveTo(-blade, -30 - Math.cos(s.prop) * 7); ctx.lineTo(blade, -30 + Math.cos(s.prop) * 7); ctx.stroke();
  ctx.fillStyle = '#a52f27';
  ctx.beginPath(); ctx.arc(0, -30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function renderWorld(ctx, s, w, h) {
  const pal = PALETTES[s.mission.palette];
  const cam = makeCamera(s, w, h);
  drawSky(ctx, s, w, h, pal);
  drawSea(ctx, cam, pal, w, h);
  drawTerrain(ctx, s, cam, pal);
  drawRunway(ctx, cam, pal, s);
  drawRings(ctx, s, cam);
  drawClouds(ctx, s, cam, pal);
  drawPlane(ctx, s, w, h);
  return cam;
}
