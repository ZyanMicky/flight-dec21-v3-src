// MORPHWING boot + game loop: cover → hangar (12 mission kinds) → sortie →
// debrief. One plane, three wings refolded mid-flight; the wing you are in
// decides what the next leg of the mission even allows.
import { buildWorld, countsOf } from './world.js';
import { MISSION_KINDS } from './missions.js';
import { newSortie, stepFlight, refold, say } from './flight.js';
import { drawWorld, drawPlane, drawCockpit } from './render.js';
import { drawHud, drawCover, drawCoverInstruments, drawHangar, drawEnd, drawPaused } from './hud.js';
import { makeInput } from './input.js';
import { SoundDeck } from './audio.js';
import { stageShot } from './shots.js';
import { rngFromQuery } from './random.js';
import { COUNTS } from './config.js';

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const { seed, query } = rngFromQuery();
const world = buildWorld(seed);
const audio = new SoundDeck();

let screen = 'cover';           // cover | hangar | fly | end
let selected = 0;
let paused = false;
let state = newSortie(world, MISSION_KINDS[0]);
Object.assign(state, { x: -350, z: 1250, alt: 430, heading: 0.12, speed: 118, form: 1, morphFrom: 0, morphT: 0.72, bank: 0.18, score: 2450, combo: 4, ringsHit: 9 });

const shotName = query.get('shot');
const staged = shotName ? stageShot(shotName, world) : null;
if (staged) { screen = staged.screen; state = staged.state; selected = staged.selected; }

function launch(kindIndex) {
  state = newSortie(world, MISSION_KINDS[kindIndex]);
  // Start airborne south of home island so the first decision comes fast.
  Object.assign(state, { x: 0, z: 1500, alt: 360, heading: Math.PI, speed: 104, form: 0, morphFrom: 0, morphT: 1 });
  screen = 'fly'; paused = false;
  say(state, `${state.kind.name}: ${state.kind.brief}`);
  audio.unlock();
}

const input = makeInput((event, arg) => {
  audio.unlock();
  if (event === 'form' && screen === 'fly' && !paused) refold(state, arg, audio);
  else if (event === 'autopilot' && screen === 'fly') { state.autopilot = !state.autopilot; say(state, state.autopilot ? 'AUTOPILOT ON (G) — she flies the leg, you pick the wing' : 'AUTOPILOT OFF'); }
  else if (event === 'camera' && screen === 'fly') { state.camera = state.camera === 'chase' ? 'cockpit' : 'chase'; say(state, `CAMERA: ${state.camera.toUpperCase()}`); }
  else if (event === 'pause' && screen === 'fly') paused = !paused;
  else if (event === 'restart' && (screen === 'fly' || screen === 'end')) launch(MISSION_KINDS.indexOf(state.kind));
  else if (event === 'menu' && screen === 'hangar') selected = (selected + arg + MISSION_KINDS.length) % MISSION_KINDS.length;
  else if (event === 'launch') {
    if (screen === 'cover') screen = 'hangar';
    else if (screen === 'hangar') launch(selected);
    else if (screen === 'end') screen = 'hangar';
  } else if (event === 'pointer') {
    if (screen === 'cover') screen = 'hangar';
    else if (screen === 'hangar') launch(selected);
  }
});

// Fixed-step simulation so a sortie replays identically at any frame rate.
let last = performance.now(), acc = 0, tGlobal = staged ? 12.5 : 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (staged) dt = 0;                       // frozen pose for screenshots
  tGlobal += dt;
  if (screen === 'fly' && !paused && !staged) {
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) {
      stepFlight(state, world, input.poll(), step, audio);
      acc -= step;
      if (state.mode === 'end') { screen = 'end'; audio.fanfare(state.win); break; }
    }
  } else input.poll();
  audio.setEngine(state.throttle, state.form, screen === 'fly' && !paused);

  ctx.save();
  if (state.shake > 0 && !staged) ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
  drawWorld(ctx, state, world, tGlobal);
  if (screen === 'cover') {
    drawPlane(ctx, state, 855, 395, 1.08);
    drawCover(ctx, state, world, tGlobal);
    drawCoverInstruments(ctx, state);
  } else if (screen === 'hangar') {
    drawHangar(ctx, state, world, selected, tGlobal);
  } else {
    if (state.camera === 'cockpit') drawCockpit(ctx, state);
    else drawPlane(ctx, state, 640, 500, 1);
    drawHud(ctx, state, world, tGlobal);
    if (screen === 'end') drawEnd(ctx, state, world);
    if (paused) drawPaused(ctx);
  }
  ctx.restore();
}
requestAnimationFrame(frame);

// Playtest hooks: counts are read from the live world, win/lose are driven
// through the same stepFlight the player uses.
window.__morphwing = {
  counts: () => ({ ...countsOf(world), forms: COUNTS.forms, missionKinds: MISSION_KINDS.length }),
  state: () => ({ screen, form: state.form, score: state.score, leg: state.leg, mode: state.mode, win: state.win, fuel: state.fuel, hull: state.hull }),
  launch: (i) => launch(i),
  refold: (f) => refold(state, f, null),
  step: (n, inp = {}) => {
    for (let i = 0; i < n; i++) stepFlight(state, world, { turn: 0, pitch: 0, throttleUp: false, throttleDown: false, action: false, ...inp }, 1 / 60, null);
    if (state.mode === 'end') screen = 'end';
    return window.__morphwing.state();
  },
  teleport: (patch) => Object.assign(state, patch),
  world, MISSION_KINDS,
};

// ?selftest: deterministic in-browser verification (counts, win, lose) that
// prints JSON into the DOM for headless checks. Not linked from the game UI.
if (query.get('selftest')) {
  const out = { counts: window.__morphwing.counts() };
  launch(0); // Rescue Run
  refold(state, 2, null); state.morphT = 1;
  Object.assign(state, { x: world.raft.x, z: world.raft.z + 60, alt: 80, speed: 40, heading: 0 });
  stepFlight(state, world, { turn: 0, pitch: 0, throttleUp: false, throttleDown: false, action: true }, 1 / 60, null);
  out.afterWinch = { leg: state.leg, rescued: state.rescued };
  Object.assign(state, { x: 0, z: 120, alt: 130, speed: 52, heading: 0, pitch: 0, throttle: 0.2 });
  for (let i = 0; i < 900 && state.mode === 'fly'; i++) {
    state.pitch = -0.12; state.speed = Math.min(state.speed, 54);
    stepFlight(state, world, { turn: 0, pitch: -0.2, throttleUp: false, throttleDown: true, action: false }, 1 / 60, null);
  }
  out.win = { mode: state.mode, win: state.win, score: state.score, reason: state.dead };
  launch(2); // Storm Mail, then break the hull
  state.hull = 1;
  Object.assign(state, { x: world.storms[0].x, z: world.storms[0].z, alt: 400, form: 1, speed: 60 });
  for (let i = 0; i < 600 && state.mode === 'fly'; i++) stepFlight(state, world, { turn: 0, pitch: 0, throttleUp: false, throttleDown: false, action: false }, 1 / 60, null);
  out.lose = { mode: state.mode, win: state.win, reason: state.dead };
  launch(3); refold(state, 1, null);
  out.refold = { form: state.form };
  const pre = document.createElement('pre');
  pre.id = 'selftest'; pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
  document.title = 'SELFTEST ' + JSON.stringify(out);
}
