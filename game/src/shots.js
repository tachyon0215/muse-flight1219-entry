// Deterministic screenshot scenes behind ?shot=title|rings|landing|win: real flight states,
// staged mid-sortie so each frame shows the game as it is actually played.
import { newSortie } from './flight.js';

/** Return {state, screen} for a named shot, or null for normal play. */
export function stageShot(name) {
  if (!name) return null;
  if (name === 'title') {
    const s = demoFlight();
    return { state: s, screen: 'title' };
  }
  if (name === 'rings') {
    const s = newSortie(0, 0);
    Object.assign(s, {
      phase: 'fly', airborne: true, x: 305, y: 202, z: 1410, heading: 0.40, pitch: 0.05, roll: -0.34,
      speed: 52, throttle: 0.78, fuel: 82, hull: 100, gear: false, time: 64, ringIndex: 1, score: 940, sortieScore: 940,
      message: 'Delivered! 1/5 rings', messageT: 3,
    });
    s.rings[0].taken = true;
    return { state: s, screen: 'fly' };
  }
  if (name === 'landing') {
    const s = newSortie(2, 12400);
    Object.assign(s, {
      phase: 'fly', airborne: true, x: 18, y: 102, z: -640, heading: 0.03, pitch: -0.07, roll: 0.08,
      speed: 34, throttle: 0.34, fuel: 31, hull: 88, gear: true, flaps: true, time: 238, ringIndex: 9,
      score: 15900, sortieScore: 3500, message: 'All mail delivered — land on the strip', messageT: 3,
    });
    s.rings.forEach((r) => { r.taken = true; });
    return { state: s, screen: 'fly' };
  }
  if (name === 'win') {
    const s = newSortie(2, 12400);
    Object.assign(s, {
      phase: 'landed', airborne: false, x: 2, y: 36.2, z: 60, heading: 0, pitch: 0, roll: 0,
      speed: 0, throttle: 0, fuel: 24, hull: 92, gear: true, flaps: true, time: 244, ringIndex: 9,
      score: 18650, sortieScore: 6250, landingGrade: 'greased',
    });
    s.rings.forEach((r) => { r.taken = true; });
    return { state: s, screen: 'end' };
  }
  return null;
}

/** A gentle autopilot circuit behind the title screen. */
export function demoFlight() {
  const s = newSortie(0, 0);
  Object.assign(s, {
    phase: 'fly', airborne: true, x: 180, y: 230, z: 900, heading: 0.5, pitch: 0.03, roll: -0.3,
    speed: 50, throttle: 0.72, fuel: 90, gear: false, time: 40, ringIndex: 1, score: 940,
  });
  s.rings[0].taken = true;
  return s;
}
