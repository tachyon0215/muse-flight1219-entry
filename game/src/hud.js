// Lit instruments: compass tape, speed and altitude tapes, fuel and hull, target marker, screens.
import { KEYS_HELP, MISSIONS } from './config.js';
import { nextRing } from './flight.js';
import { project } from './render.js';
import { terrainHeight } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = 180 / Math.PI;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,24,34,0.80)';
  ctx.strokeStyle = 'rgba(255,205,130,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, label, unit, colour) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = colour; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    const ty = y + h / 2 - (v - value) * (h / (step * 7));
    if (ty < y + 8 || ty > y + h - 8) continue;
    ctx.globalAlpha = v === base ? 1 : 0.55;
    ctx.fillText(String(Math.max(0, Math.round(v))), x + w / 2, ty + 5);
    ctx.fillRect(x + 6, ty, 10, 2); ctx.fillRect(x + w - 16, ty, 10, 2);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.moveTo(x + w + 2, y + h / 2 - 7); ctx.lineTo(x + w + 12, y + h / 2); ctx.lineTo(x + w + 2, y + h / 2 + 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${label} ${Math.round(value)}${unit}`, x + w / 2, y + h + 20);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(10,16,24,0.7)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = frac < 0.22 ? '#ff6a55' : colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.stroke();
}

export function drawHud(ctx, s, cam, w, h) {
  const knots = s.speed * 1.944;
  const feet = Math.max(0, s.y * 3.281);
  const headingDeg = ((s.heading * DEG) % 360 + 360) % 360;
  // Compass tape across the top.
  panel(ctx, w / 2 - 230, 14, 460, 44);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(w / 2 - 230, 14, 460, 44, 10); ctx.clip();
  ctx.textAlign = 'center'; ctx.font = 'bold 16px system-ui, sans-serif';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -90; d <= 90; d += 15) {
    const hd = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const x = w / 2 + (d - (headingDeg % 15)) * 4.6;
    ctx.fillStyle = names[hd] ? '#ffd76a' : 'rgba(255,233,189,0.7)';
    ctx.fillText(names[hd] || String(hd).padStart(3, '0'), x, 42);
  }
  ctx.restore();
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.moveTo(w / 2 - 8, 60); ctx.lineTo(w / 2 + 8, 60); ctx.lineTo(w / 2, 72); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, '0')}°`, w / 2, 90);

  tape(ctx, 18, h * 0.30, 74, h * 0.34, knots, 20, 'SPD', 'kt', '#bfe8ff');
  tape(ctx, w - 92, h * 0.30, 74, h * 0.34, feet, 200, 'ALT', 'ft', '#c9ffd9');

  // Attitude ball, lower centre: horizon tilts with the bank.
  const ax = w / 2, ay = h - 86, ar = 46;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-s.roll); ctx.translate(0, s.pitch * 70);
  ctx.fillStyle = '#5d8fc4'; ctx.fillRect(-ar * 1.6, -ar * 1.8, ar * 3.2, ar * 1.8);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-ar * 1.6, 0, ar * 3.2, ar * 1.8);
  ctx.fillStyle = '#fff'; ctx.fillRect(-ar * 1.6, -1.5, ar * 3.2, 3);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,130,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(ax - 26, ay); ctx.lineTo(ax - 8, ay); ctx.lineTo(ax, ay + 7); ctx.lineTo(ax + 8, ay); ctx.lineTo(ax + 26, ay); ctx.stroke();

  // Fuel, hull, throttle, gear and flaps.
  panel(ctx, 18, h - 118, 218, 100);
  bar(ctx, 32, h - 82, 190, `FUEL ${Math.round(s.fuel)}%`, s.fuel / 100, '#ffb84d');
  bar(ctx, 32, h - 46, 190, `HULL ${Math.round(s.hull)}%`, s.hull / 100, '#7fe0a8');
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`THR ${Math.round(s.throttle * 100)}%   ${s.gear ? 'GEAR ▼' : 'GEAR ▲'}   ${s.flaps ? 'FLAPS ▼' : 'FLAPS ▲'}`, 32, h - 98);

  // Mission card: rings, clock, score, wind.
  panel(ctx, w - 252, h - 118, 234, 100);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(s.mission.name.toUpperCase(), w - 236, h - 92);
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 14px system-ui, sans-serif';
  const mm = String(Math.floor(s.time / 60)).padStart(2, '0'), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  ctx.fillText(`✉ RINGS ${s.ringIndex}/${s.rings.length}    ${mm}:${ss} / par ${s.mission.par}s`, w - 236, h - 66);
  ctx.fillText(`SCORE ${s.score.toLocaleString('en-US')}`, w - 236, h - 42);
  if (s.mission.wind) ctx.fillText(`WIND ${s.mission.wind} m/s cross`, w - 236, h - 24);

  // Target marker with range, or the home strip when the mail is done.
  const ring = nextRing(s);
  const target = ring || { x: 0, y: 40, z: 0 };
  const p = project(cam, target.x, target.y, target.z);
  const dist = Math.round(Math.hypot(s.x - target.x, s.y - target.y, s.z - target.z));
  if (p && p[0] > -80 && p[0] < w + 80 && p[1] > -60 && p[1] < h + 60) {
    const mx = clamp(p[0], 60, w - 60), my = clamp(p[1], 110, h - 150);
    ctx.strokeStyle = ring ? '#ffd76a' : '#8affc1'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(mx, my, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my - 26); ctx.lineTo(mx, my - 10); ctx.moveTo(mx, my + 10); ctx.lineTo(mx, my + 26);
    ctx.moveTo(mx - 26, my); ctx.lineTo(mx - 10, my); ctx.moveTo(mx + 10, my); ctx.lineTo(mx + 26, my); ctx.stroke();
    ctx.fillStyle = '#fff3d0'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ring ? `RING ${dist}m` : `HOME ${dist}m`, mx, my + 46);
  }
  // Radar-glass warning when the ground is close and rising.
  const agl = s.y - Math.max(terrainHeight(s.x, s.z), 0);
  if (s.airborne && agl < 55 && s.speed > 30) {
    ctx.fillStyle = 'rgba(255,80,60,0.92)'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ TERRAIN', w / 2, 126);
  }
  if (s.stall) {
    ctx.fillStyle = '#ff6a55'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('STALL — nose down, add power', w / 2, 158);
  }
  if (s.messageT > 0 && s.message) {
    ctx.globalAlpha = clamp(s.messageT, 0, 1);
    ctx.fillStyle = '#fff3d0'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
    ctx.fillText(s.message, w / 2, h * 0.20);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}

function centred(ctx, w, lines) {
  ctx.textAlign = 'center';
  for (const [text, y, size, colour, bold] of lines) {
    ctx.fillStyle = colour;
    ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, 'Times New Roman', serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10;
    ctx.fillText(text, w / 2, y);
    ctx.shadowBlur = 0;
  }
}

export function drawTitle(ctx, s, w, h, best) {
  ctx.fillStyle = 'rgba(10,18,30,0.34)'; ctx.fillRect(0, 0, w, h);
  centred(ctx, w, [
    ['✉  AURORA COURIER  ✉', h * 0.20, Math.min(74, w * 0.062), '#ffe9bd', true],
    ['Fly the mail over the lantern islands — thread every ring, then bring the Puffin home.', h * 0.27, 21, '#fff7e2', false],
    ['Three sorties: dawn calm, a storm crosswind, and nine rings under the aurora.', h * 0.315, 19, '#ffe2ae', false],
  ]);
  panel(ctx, w / 2 - 300, h * 0.40, 600, 196);
  ctx.textAlign = 'left'; ctx.font = '17px system-ui, sans-serif';
  KEYS_HELP.forEach(([key, what], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = w / 2 - 272 + col * 300, y = h * 0.40 + 42 + row * 30;
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillText(key, x, y);
    ctx.fillStyle = '#fff3d0'; ctx.font = '16px system-ui, sans-serif'; ctx.fillText(what, x + 118, y);
  });
  centred(ctx, w, [
    ['Press ENTER or click to take the first sortie', h * 0.40 + 238, 24, '#8affc1', true],
    [best ? `Best campaign score so far: ${best.toLocaleString('en-US')}` : 'Fuel and hull are your decisions: a greased landing pays best.', h * 0.40 + 272, 17, '#ffe2ae', false],
  ]);
}

export function drawBrief(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(10,18,30,0.45)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 360, h * 0.30, 720, 250);
  centred(ctx, w, [
    [s.mission.name, h * 0.30 + 62, 36, '#ffd76a', true],
    [s.mission.brief, h * 0.30 + 108, 19, '#fff3d0', false],
    [`${s.rings.length} rings · fuel ${s.mission.fuel}% · par ${s.mission.par}s${s.mission.wind ? ` · crosswind ${s.mission.wind} m/s` : ''}`, h * 0.30 + 146, 18, '#bfe8ff', false],
    ['W for throttle, pull ↓ to lift off past 60 kt. Gear down and slow for the landing.', h * 0.30 + 182, 17, '#ffe2ae', false],
    ['ENTER — roll', h * 0.30 + 228, 24, '#8affc1', true],
  ]);
}

export function drawEnd(ctx, s, w, h, campaignDone) {
  ctx.fillStyle = 'rgba(10,18,30,0.52)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 360, h * 0.26, 720, 300);
  const lines = [];
  if (s.phase === 'crashed') {
    lines.push(['THE PUFFIN IS DOWN', h * 0.26 + 66, 38, '#ff8a75', true]);
    lines.push([s.crashReason || 'The sortie ended in the rough.', h * 0.26 + 112, 20, '#fff3d0', false]);
    lines.push([`Rings delivered ${s.ringIndex}/${s.rings.length} · hull ${Math.round(s.hull)}%`, h * 0.26 + 150, 18, '#bfe8ff', false]);
    lines.push(['ENTER — fly this sortie again', h * 0.26 + 216, 23, '#8affc1', true]);
  } else if (campaignDone) {
    lines.push(['ALL MAIL DELIVERED ✉', h * 0.26 + 66, 38, '#8affc1', true]);
    lines.push([`Final landing: ${s.landingGrade} · hull ${Math.round(s.hull)}% · fuel ${Math.round(s.fuel)}%`, h * 0.26 + 112, 20, '#fff3d0', false]);
    lines.push([`Campaign score ${s.score.toLocaleString('en-US')}`, h * 0.26 + 156, 30, '#ffd76a', true]);
    lines.push(['The islands will write back. ENTER — fly the campaign again', h * 0.26 + 216, 20, '#ffe2ae', false]);
  } else {
    const delivered = s.ringIndex >= s.rings.length;
    lines.push([delivered ? 'SORTIE COMPLETE ✉' : 'BACK ON THE STRIP', h * 0.26 + 66, 38, delivered ? '#8affc1' : '#ffd76a', true]);
    lines.push([`Landing ${s.landingGrade} · rings ${s.ringIndex}/${s.rings.length} · time ${Math.round(s.time)}s (par ${s.mission.par}s)`, h * 0.26 + 112, 19, '#fff3d0', false]);
    lines.push([`Sortie ${s.sortieScore.toLocaleString('en-US')} · campaign ${s.score.toLocaleString('en-US')}`, h * 0.26 + 152, 24, '#ffd76a', true]);
    lines.push([delivered && s.missionIndex < MISSIONS.length - 1 ? 'ENTER — next sortie' : 'ENTER — fly it again for the missing rings', h * 0.26 + 216, 22, '#8affc1', true]);
  }
  centred(ctx, w, lines);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,18,30,0.5)'; ctx.fillRect(0, 0, w, h);
  centred(ctx, w, [['PAUSED', h * 0.46, 44, '#ffe9bd', true], ['P or ENTER to resume · R to restart the sortie', h * 0.53, 20, '#fff3d0', false]]);
}
