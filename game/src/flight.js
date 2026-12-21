// Flight model: throttle/turn discipline per wing form, stall, wind drift,
// thermal lift, storm punishment, bird/tower strikes, faults that change how
// the plane handles until repaired, and landing judged on speed + form.
import { FORMS, GRAVITY_PULL, COMBO_WINDOW } from './config.js';
import { clamp, lerp, angleWrap, dist2d } from './random.js';
import { terrainHeight, windAt, nearestRunway } from './world.js';
import { legsFor } from './missions.js';

export function newSortie(world, kind) {
  return {
    mode:'fly', kind, legs:legsFor(kind, world), leg:0,
    x:0, z:-1400, alt:340, heading:0, pitch:0, bank:0,
    speed:96, throttle:0.62, form:0, morphFrom:0, morphT:1,
    fuel:100, hull:100, score:0, combo:1, comboTimer:0,
    ringsHit:0, photos:0, rescued:0, cargoDropped:false,
    faults:{}, faultFlash:0, stall:false, inThermal:false, inStorm:false,
    autopilot:false, camera:'chase', time:0, limit: kind.id==='grand-tour' ? 300 : 240,
    message:'', messageT:0, landed:false, dead:'', win:false,
    cargoAboard: kind.id==='cargo-drop' || kind.id==='night-post',
    survivorsAboard:0, prop:0, shake:0, lightning:0,
  };
}

export function refold(s, form, audio) {
  if (form === s.form || s.morphT < 0.55) return false;
  s.morphFrom = s.form; s.form = form; s.morphT = 0;
  say(s, `REFOLD → ${FORMS[form].name} · ${FORMS[form].blurb}`);
  s.score += 15;
  if (audio) audio.morph();
  return true;
}

export function say(s, text) { s.message = text; s.messageT = 3.2; }

function addFault(s, name, audio) {
  if (s.faults[name]) return;
  s.faults[name] = true; s.faultFlash = 2.5; s.shake = 1;
  say(s, `⚠ FAULT: ${name === 'bentWing' ? 'BENT WING — she drifts' : name === 'limpEngine' ? 'LIMP ENGINE — throttle capped' : 'TORN FLAP — one turn is weak'}`);
  if (audio) audio.clang();
}

export function stepFlight(s, world, input, dt, audio) {
  if (s.mode !== 'fly') return;
  const f = FORMS[s.form];
  s.time += dt; s.prop += dt * (4 + s.throttle * 26);
  s.morphT = clamp(s.morphT + dt / 0.9, 0, 1);
  if (s.messageT > 0) s.messageT -= dt;
  if (s.faultFlash > 0) s.faultFlash -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 1.6);
  if (s.comboTimer > 0) { s.comboTimer -= dt; if (s.comboTimer <= 0) s.combo = 1; }

  const leg = s.legs[s.leg];
  // --- controls (autopilot flies the leg, badly enough to still need you) ---
  let turnIn = input.turn, pitchIn = input.pitch;
  if (input.throttleUp) s.throttle += dt * 0.55;
  if (input.throttleDown) s.throttle -= dt * 0.55;
  if (s.autopilot && leg) {
    const want = Math.atan2(leg.x - s.x, -(leg.z - s.z));
    const err = angleWrap(want - s.heading);
    turnIn = clamp(err * 1.6, -1, 1);
    pitchIn = clamp(((leg.alt || 300) - s.alt) / 220, -0.7, 0.7);
    s.throttle = lerp(s.throttle, s.form === 1 ? 0.18 : 0.66, dt);
  }
  const cap = s.faults.limpEngine ? 0.55 : 1;
  s.throttle = clamp(s.throttle, 0, cap);

  const turnRate = f.turn * clamp(s.speed / 90, 0.45, 1.25);
  let turn = turnIn * turnRate;
  if (s.faults.tornFlap && turn > 0) turn *= 0.45;         // weak right turn
  if (s.faults.bentWing) turn += 0.16;                     // constant drift
  s.bank = lerp(s.bank, clamp(turnIn, -1, 1) * 0.85 + (s.faults.bentWing ? 0.14 : 0), dt * 5);
  s.heading += turn * dt * 0.62;
  s.pitch = lerp(s.pitch, clamp(pitchIn, -1, 1) * 0.55, dt * 3.2);

  // --- speed, stall, fuel: the glider sips, the dart gulps ---
  const target = f.minSpeed + (f.maxSpeed - f.minSpeed) * s.throttle - s.pitch * 38;
  s.speed = lerp(s.speed, clamp(target, 8, f.maxSpeed + 30), dt * (f.accel / 26));
  s.stall = s.speed < f.stall;
  const burn = f.fuelBurn * (0.25 + s.throttle) * dt * 1.35;
  s.fuel = clamp(s.fuel - burn, 0, 100);

  // --- vertical: pitch climb, stall sink, thermal lift, storm downdraft ---
  let vy = Math.sin(s.pitch) * s.speed * 0.62;
  if (s.stall) vy -= GRAVITY_PULL * 2.2;
  if (s.form === 1) vy -= 2.4;                              // glider settles
  s.inThermal = false;
  for (const th of world.thermals) {
    if (dist2d(s.x, s.z, th.x, th.z) < th.r && s.alt < 1150) {
      s.inThermal = true;
      vy += th.lift * (s.form === 1 ? 1.6 : 0.45);          // spread wings catch it
      if (s.form === 1 && Math.random() < dt * 0.5) s.score += 2;
    }
  }
  s.inStorm = false;
  for (const st of world.storms) {
    if (dist2d(s.x, s.z, st.x, st.z) < st.r && s.alt < 900) {
      s.inStorm = true;
      if (f.stormProof) { vy += Math.sin(s.time * 7) * 3; }
      else {
        vy -= 17; s.shake = Math.max(s.shake, 0.55);
        s.hull -= dt * 2.6;
        if (Math.random() < dt * 0.22) addFault(s, Math.random() < 0.5 ? 'bentWing' : 'tornFlap', audio);
      }
      if (Math.random() < dt * 1.4) s.lightning = 0.12;
    }
  }
  if (s.lightning > 0) s.lightning -= dt;
  s.alt += vy * dt;

  // --- move, with wind pushing the light forms around ---
  const wind = windAt(world, s.time);
  const windPush = wind.speed * (s.form === 1 ? 1.15 : s.form === 2 ? 0.8 : 0.35);
  s.x += (Math.sin(s.heading) * s.speed + Math.sin(wind.dir) * windPush) * dt;
  s.z += (-Math.cos(s.heading) * s.speed - Math.cos(wind.dir) * windPush) * dt;
  const edge = Math.hypot(s.x, s.z);
  if (edge > world.radius) { s.heading += angleWrap(Math.atan2(-s.x, s.z) - s.heading) * dt * 0.8; say(s, 'EDGE OF THE CHART — turning back'); }

  // --- hazards: towers and birds bend metal ---
  for (const tw of world.towers) {
    if (dist2d(s.x, s.z, tw.x, tw.z) < 42 && s.alt < tw.height) {
      s.hull -= 16; s.shake = 1; addFault(s, 'bentWing', audio);
      s.heading += 0.9; say(s, 'TOWER STRIKE! Hull −16');
    }
  }
  for (const flock of world.birds) {
    const bx = flock.cx + Math.cos(s.time * 0.11 + flock.phase) * flock.r;
    const bz = flock.cz + Math.sin(s.time * 0.11 + flock.phase) * flock.r;
    if (dist2d(s.x, s.z, bx, bz) < 55 && Math.abs(s.alt - flock.alt) < 46 && s.speed > 40) {
      s.hull -= 7; addFault(s, 'limpEngine', audio); say(s, 'BIRD STRIKE! Engine limping');
      flock.cx += 900; // flock scatters
    }
  }

  // --- rings: only the right wing threads them cleanly ---
  for (const ring of world.rings) {
    if (ring.passed) continue;
    if (dist2d(s.x, s.z, ring.x, ring.z) < ring.radius && Math.abs(s.alt - ring.alt) < ring.radius) {
      ring.passed = true; s.ringsHit++;
      const clean = (ring.kind === 'slalom' && s.form === 1) || (ring.kind === 'speed' && s.form === 0) || (ring.kind === 'climb' && s.form !== 0);
      const pts = (clean ? 120 : 45) * s.combo;
      s.score += pts; s.combo = Math.min(8, s.combo + 1); s.comboTimer = COMBO_WINDOW;
      say(s, `${clean ? 'CLEAN' : 'ROUGH'} RING +${pts} · combo ×${s.combo}`);
      if (audio) audio.chime(s.combo);
    }
  }

  // --- sky-dock repair ---
  const dock = world.skyDock;
  if (dist2d(s.x, s.z, dock.x, dock.z) < dock.r && Math.abs(s.alt - dock.alt) < 130 && s.speed < 95) {
    if (Object.keys(s.faults).length || s.hull < 92 || s.fuel < 60) {
      s.faults = {}; s.hull = Math.min(100, s.hull + dt * 22); s.fuel = Math.min(100, s.fuel + dt * 16);
      say(s, 'SKY-DOCK: faults repaired · hull + fuel restored');
    }
  }

  checkLeg(s, world, input, audio);
  checkGround(s, world, audio);

  if (s.fuel <= 0 && s.alt > terrainHeight(world, s.x, s.z) + 4) say(s, 'TANKS DRY — glide her down!');
  if (s.hull <= 0) endSortie(s, false, 'HULL GONE — she broke up over the sea');
  if (s.time > s.limit) endSortie(s, false, 'TIMER OUT — the dusk deadline passed');
}

function completeLeg(s, audio, note) {
  const pts = 250 * s.combo;
  s.score += pts; s.combo = Math.min(8, s.combo + 1); s.comboTimer = COMBO_WINDOW;
  say(s, `${note} +${pts}`);
  if (audio) audio.chime(s.combo);
  s.leg++;
  if (s.leg >= s.legs.length) endSortie(s, true, 'SORTIE COMPLETE');
}

function checkLeg(s, world, input, audio) {
  const leg = s.legs[s.leg];
  if (!leg) return;
  const d = dist2d(s.x, s.z, leg.x, leg.z);
  const rightWing = leg.need === -1 || leg.need === s.form;
  if (leg.action === 'reach' && d < 320 && rightWing) completeLeg(s, audio, leg.verb + ' ✓');
  else if (leg.action === 'climb' && s.alt >= 900 && s.form === 1) completeLeg(s, audio, '900 m ON THERMALS ✓');
  else if (leg.action === 'rings' && s.ringsHit >= (leg.count || 6)) completeLeg(s, audio, 'SLALOM DONE ✓');
  else if (leg.action === 'repair' && d < world.skyDock.r && !Object.keys(s.faults).length && s.hull > 90) completeLeg(s, audio, 'REPAIRED AT SKY-DOCK ✓');
  else if (input.action) {
    if (leg.action === 'winch' && s.form === 2 && d < 260 && s.alt < 130 && s.speed < 62) {
      s.survivorsAboard = world.raft.survivors; s.rescued = world.raft.survivors;
      completeLeg(s, audio, `WINCHED ${s.rescued} SURVIVORS ABOARD ✓`);
    } else if (leg.action === 'drop' && s.form === 2 && s.cargoAboard && d < world.cargoZone.r + 90) {
      s.cargoAboard = false; s.cargoDropped = true;
      completeLeg(s, audio, d < world.cargoZone.r ? 'CARGO BULLSEYE ✓' : 'CARGO IN THE RING ✓');
    } else if (leg.action === 'photo' && d < 700) {
      s.photos++;
      if (s.photos >= (leg.count || 4)) completeLeg(s, audio, 'SURVEY COMPLETE ✓');
      else { say(s, `PHOTO ${s.photos}/${leg.count} — next peak`); leg.x = world.islands[3 + s.photos].x; leg.z = world.islands[3 + s.photos].z; }
      if (audio) audio.shutter();
    } else if (leg.action === 'winch' || leg.action === 'drop') {
      say(s, s.form !== 2 ? 'REFOLD TO STOL (3) — too fast to work' : 'TOO HIGH / TOO FAST — slow to STOL pace');
    }
  }
}

function checkGround(s, world, audio) {
  const ground = terrainHeight(world, s.x, s.z);
  if (s.alt > ground + 2) return;
  const { runway, distance } = nearestRunway(world, s.x, s.z);
  const onStrip = distance < runway.length / 2 && Math.abs(angleWrap(s.heading - runway.heading)) < 0.6;
  const leg = s.legs[s.leg];
  if (onStrip && s.speed < (runway.short ? 58 : 92) && Math.abs(s.pitch) < 0.3) {
    s.alt = ground; s.landed = true; s.speed = Math.max(0, s.speed - 30);
    // Touchdown repairs and refuels, like the sky-dock.
    if (Object.keys(s.faults).length) { s.faults = {}; say(s, 'RUNWAY CREW: faults repaired'); }
    s.fuel = Math.min(100, s.fuel + 45); s.hull = Math.min(100, s.hull + 25);
    if (leg && leg.action === 'land' && dist2d(s.x, s.z, leg.x, leg.z) < runway.length) {
      completeLeg(s, audio, `TOUCHDOWN ${runway.island} ✓`);
      if (s.mode === 'fly') { s.alt = ground + 160; s.speed = 80; s.landed = false; } // touch-and-go for next leg
    } else {
      say(s, `LANDED ${runway.island} — throttle up to roll again`);
      s.alt = ground + 1;
      if (s.throttle > 0.55) { s.alt = ground + 60; s.speed = Math.max(s.speed, 66); s.landed = false; }
    }
  } else if (ground <= 2 && s.speed < 46 && s.form === 2) {
    endSortie(s, false, 'DITCHED — she floats, the sortie does not');
  } else {
    s.hull -= 34; s.shake = 1;
    if (s.hull <= 0 || s.speed > 120) endSortie(s, false, onStrip ? 'CAME IN TOO HOT — gear folded' : 'TERRAIN STRIKE');
    else { s.alt = ground + 90; s.speed = 70; addFault(s, 'bentWing', audio); say(s, 'HARD BOUNCE! Hull −34'); }
  }
}

export function endSortie(s, win, reason) {
  if (s.mode !== 'fly') return;
  s.mode = 'end'; s.win = win; s.dead = reason;
  if (win) s.score += Math.round(s.fuel * 4 + s.hull * 3 + Math.max(0, s.limit - s.time) * 2);
}
