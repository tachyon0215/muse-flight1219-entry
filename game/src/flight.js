// Flight model and sortie rules: throttle, bank, pitch, stall, fuel, hull, rings, landing.
import { MISSIONS, WORLD } from './config.js';
import { RUNWAY_ALT, onRunway, terrainHeight } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function newSortie(missionIndex, carriedScore) {
  const m = MISSIONS[missionIndex];
  return {
    missionIndex, mission: m, phase: 'brief', // brief | fly | landed | crashed
    x: 0, y: RUNWAY_ALT + 2.2, z: -WORLD.runway.halfLength + 30,
    heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
    fuel: m.fuel, hull: 100, flaps: false, gear: true, brakes: false,
    rings: m.rings.map(([x, y, z]) => ({ x, y, z, taken: false })),
    ringIndex: 0, time: 0, score: carriedScore, sortieScore: 0,
    message: '', messageT: 0, stall: false, windPhase: 0, camera: 0,
    landingGrade: '', shake: 0, prop: 0, airborne: false, touchedDown: false,
  };
}

export function nextRing(s) {
  return s.rings[s.ringIndex] || null;
}

function say(s, text) { s.message = text; s.messageT = 3.2; }

/** Advance the sortie by dt seconds under `input` {throttle, roll, pitch, brake}. Returns events. */
export function stepFlight(s, input, dt) {
  const events = [];
  if (s.phase !== 'fly') return events;
  s.time += dt;
  s.messageT = Math.max(0, s.messageT - dt);
  s.windPhase += dt;
  const m = s.mission;
  const wind = m.wind * Math.sin(s.windPhase * 0.35) + m.wind * 0.6 * Math.sin(s.windPhase * 1.7);

  // Controls answer at every speed, but the stick goes soft near the stall.
  const authority = clamp(s.speed / 34, 0.25, 1);
  s.throttle = clamp(s.throttle + input.throttle * dt * 0.55, 0, 1);
  if (s.fuel <= 0) s.throttle = 0;
  const targetRoll = clamp(input.roll, -1, 1) * 1.05;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.4 * authority + dt * 0.6);
  const targetPitch = clamp(input.pitch, -1, 1) * 0.52;
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.6 * authority + dt * 0.4);

  // Energy: thrust, drag, gravity along the flight path, flap and gear drag.
  const thrust = s.throttle * 26;
  const drag = 0.0042 * s.speed * s.speed + (s.flaps ? 2.6 : 0) + (s.gear ? 1.1 : 0)
    + (input.brake && s.airborne ? 5.5 : 0);
  s.speed = clamp(s.speed + (thrust - drag - Math.sin(s.pitch) * 17) * dt, 0, WORLD.maxSpeed);
  s.stall = s.airborne && s.speed < WORLD.stallSpeed;
  if (s.stall) { s.pitch -= dt * 0.55; s.shake = Math.max(s.shake, 0.35); }

  // Turning comes from bank; the nose follows the horizon when wings are level.
  s.heading = wrapAngle(s.heading + Math.sin(s.roll) * clamp(s.speed / 46, 0, 1.4) * dt * 0.85);
  const climb = Math.sin(s.pitch) * s.speed - (s.stall ? 9 : 0);
  const ground = terrainHeight(s.x, s.z);
  const groundY = Math.max(ground, 0);

  if (!s.airborne) {
    // Rolling on the strip: steer with rudder, lift off when the wing can hold her.
    s.heading = wrapAngle(s.heading + clamp(input.roll, -1, 1) * dt * 0.22 * clamp(s.speed / 20, 0, 1));
    s.pitch *= Math.max(0, 1 - dt * 4);
    if (input.brake) s.speed = Math.max(0, s.speed - 16 * dt);
    const liftSpeed = s.flaps ? 25 : 31;
    if (s.speed > liftSpeed && input.pitch > 0.15) {
      s.airborne = true; s.pitch = 0.16; say(s, 'Airborne — climb to the first ring');
      events.push('takeoff');
    }
    s.y = groundY + 2.2;
    if (s.touchedDown && s.speed < 2.5) { finishLanding(s, events); }
    if (!onRunway(s.x, s.z) && ground < 2 && s.speed > 4) { crash(s, events, 'You rolled into the sea'); }
  } else {
    s.y += climb * dt;
    if (s.y > WORLD.ceiling) { s.y = WORLD.ceiling; s.pitch = Math.min(s.pitch, 0); }
    if (s.y <= groundY + 2.2) touchDown(s, events, ground, climb);
  }

  const vx = Math.sin(s.heading) * Math.cos(s.pitch) * s.speed + wind;
  const vz = Math.cos(s.heading) * Math.cos(s.pitch) * s.speed;
  s.x += vx * dt; s.z += vz * dt;
  s.prop += dt * (4 + s.throttle * 46);
  s.shake = Math.max(0, s.shake - dt * 1.6);

  // Fuel burns with throttle; an empty tank turns the sortie into a glide home.
  if (s.airborne || s.throttle > 0.05) {
    s.fuel = Math.max(0, s.fuel - dt * (0.05 + s.throttle * 0.30));
    if (s.fuel === 0 && !s.fuelWarned) { s.fuelWarned = true; say(s, 'Tanks dry — glide for the strip'); events.push('fuel'); }
    else if (s.fuel < 18 && !s.fuelLow) { s.fuelLow = true; say(s, 'Fuel low'); events.push('fuel'); }
  }

  // Rings: thread the glowing hoop to deliver that bundle.
  const ring = nextRing(s);
  if (ring && s.airborne) {
    const d = Math.hypot(s.x - ring.x, s.y - ring.y, s.z - ring.z);
    if (d < 30) {
      ring.taken = true; s.ringIndex += 1;
      const centre = Math.round(1000 - d * 12);
      s.sortieScore += centre; s.score += centre;
      say(s, s.ringIndex >= s.rings.length ? 'All mail delivered — land on the strip' : `Delivered! ${s.ringIndex}/${s.rings.length} rings`);
      events.push('ring');
    }
  }
  return events;
}

function touchDown(s, events, ground, climb) {
  const onStrip = onRunway(s.x, s.z);
  const sink = -climb;
  const aligned = Math.abs(wrapAngle(s.heading)) < 0.42 || Math.abs(Math.abs(wrapAngle(s.heading)) - Math.PI) < 0.42;
  if (ground < 1) { crash(s, events, 'Ditched in the sea'); return; }
  if (!s.gear) {
    s.hull -= 46; s.shake = 1; events.push('scrape');
    if (s.hull <= 0) { crash(s, events, 'Belly landing tore the Puffin apart'); return; }
    say(s, 'Belly landing! Hull torn — gear down next time');
  } else if (sink > 9 || Math.abs(s.roll) > 0.62) {
    s.hull -= 38; s.shake = 1; events.push('scrape');
    if (s.hull <= 0) { crash(s, events, 'The landing broke her back'); return; }
    say(s, 'Hard arrival — the airframe groans');
  } else if (sink > 5.5) {
    s.hull -= 12; s.shake = 0.6; events.push('scrape'); say(s, 'Firm touchdown');
  }
  if (onStrip && aligned && s.speed < 46) {
    s.landingGrade = sink < 2.6 && Math.abs(s.roll) < 0.18 ? 'greased' : sink < 5 ? 'firm' : 'heavy';
  } else if (onStrip) {
    s.landingGrade = 'rough';
  } else {
    s.landingGrade = 'off-field';
    if (s.speed > 34) { s.hull -= 30; if (s.hull <= 0) { crash(s, events, 'Cartwheeled in the rough'); return; } }
  }
  s.airborne = false; s.touchedDown = true; s.y = Math.max(ground, 0) + 2.2;
  s.pitch = 0; events.push('touchdown');
}

function finishLanding(s, events) {
  const delivered = s.ringIndex >= s.rings.length;
  const onStrip = onRunway(s.x, s.z);
  let bonus = 0;
  if (onStrip && delivered) {
    bonus = 1500 + Math.round(s.hull * 6) + Math.round(s.fuel * 8)
      + Math.max(0, Math.round((s.mission.par - s.time) * 6))
      + (s.landingGrade === 'greased' ? 800 : s.landingGrade === 'firm' ? 350 : 0);
    s.phase = 'landed';
  } else if (onStrip) {
    bonus = 300; s.phase = 'landed';
    s.landingGrade = 'incomplete';
  } else {
    s.phase = 'landed'; s.landingGrade = 'off-field';
  }
  s.sortieScore += bonus; s.score += bonus;
  events.push('landed');
}

function crash(s, events, why) {
  s.phase = 'crashed'; s.crashReason = why; s.shake = 1.4; s.speed = 0;
  events.push('crash');
}

export { clamp, wrapAngle };
