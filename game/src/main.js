// Aurora Courier entry: screens, campaign flow, the frame loop and the status line.
import { MISSIONS } from './config.js';
import { newSortie, stepFlight } from './flight.js';
import { renderWorld } from './render.js';
import { drawBrief, drawEnd, drawHud, drawPause, drawTitle } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { demoFlight, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();

let w = 1280, h = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  w = window.innerWidth; h = window.innerHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

const shotName = new URLSearchParams(location.search).get('shot');
const staged = stageShot(shotName);

let screen = staged ? staged.screen : 'title'; // title | brief | fly | end
let state = staged ? staged.state : demoFlight();
let paused = false;
let best = Number(localStorage.getItem('aurora-courier-best') || 0);

function startSortie(index, carried) {
  state = newSortie(index, carried);
  screen = 'brief';
  paused = false;
  status.textContent = `${state.mission.name}. ${state.mission.brief} Press Enter to roll.`;
}

function confirm() {
  audio.unlock();
  if (screen === 'title') { startSortie(0, 0); return; }
  if (screen === 'brief') { state.phase = 'fly'; screen = 'fly'; status.textContent = 'Rolling. Throttle with W, pull down to lift off.'; return; }
  if (paused) { paused = false; return; }
  if (screen === 'end') {
    const delivered = state.ringIndex >= state.rings.length && state.phase === 'landed';
    if (delivered && state.missionIndex < MISSIONS.length - 1) startSortie(state.missionIndex + 1, state.score);
    else if (delivered) startSortie(0, 0);
    else startSortie(state.missionIndex, state.score - state.sortieScore);
  }
}

const input = makeInput(canvas, (action) => {
  if (action === 'confirm' || action === 'pointer') {
    if (action === 'pointer' && screen === 'fly' && !paused) { audio.unlock(); return; }
    confirm();
  }
  if (action === 'gear' && screen === 'fly') state.gear = !state.gear;
  if (action === 'flaps' && screen === 'fly') state.flaps = !state.flaps;
  if (action === 'camera') state.camera = state.camera === 1 ? 0 : 1;
  if (action === 'pause' && screen === 'fly') paused = !paused;
  if (action === 'restart' && (screen === 'fly' || screen === 'brief' || screen === 'end')) {
    startSortie(state.missionIndex, state.score - state.sortieScore);
  }
  if (action === 'mute') audio.toggleMute();
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (staged) {
    // Frozen, deterministic frame for screenshots; only the propeller turns.
    state.prop += dt * 30;
  } else if (screen === 'title') {
    // Demo circuit: bank gently around the home islands behind the title.
    state.time += dt; state.prop += dt * 34;
    state.heading += dt * 0.11; state.roll = -0.3 + Math.sin(state.time * 0.4) * 0.08;
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;
    state.y = 230 + Math.sin(state.time * 0.5) * 14;
  } else if (screen === 'fly' && !paused) {
    const events = stepFlight(state, input.read(w, h), dt);
    for (const e of events) audio.event(e);
    audio.engine(state.throttle, state.phase === 'fly');
    if (state.phase === 'landed' || state.phase === 'crashed') {
      screen = 'end';
      if (state.score > best) { best = state.score; localStorage.setItem('aurora-courier-best', String(best)); }
      status.textContent = state.phase === 'crashed'
        ? `Down. ${state.crashReason}. Press Enter to fly again.`
        : `Landed, ${state.landingGrade}. Score ${state.score}. Press Enter to continue.`;
    }
  }
  const cam = renderWorld(ctx, state, w, h);
  if (screen === 'title') drawTitle(ctx, state, w, h, best);
  else if (screen === 'brief') { drawHud(ctx, state, cam, w, h); drawBrief(ctx, state, w, h); }
  else if (screen === 'end') {
    drawHud(ctx, state, cam, w, h);
    drawEnd(ctx, state, w, h, state.missionIndex === MISSIONS.length - 1 && state.ringIndex >= state.rings.length && state.phase === 'landed');
  } else {
    drawHud(ctx, state, cam, w, h);
    if (paused) drawPause(ctx, w, h);
  }
}
requestAnimationFrame(frame);
status.textContent = 'Aurora Courier. Press Enter to take the first mail sortie.';
