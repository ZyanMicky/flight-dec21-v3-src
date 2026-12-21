// HUD + screens: instruments lit at all times (ALT / SPD / HDG), the three
// wing forms as a selector the pilot reads at a glance, fuel/hull, objective
// leg with the wing it demands, combo, compass, minimap, fault banners,
// hangar mission select, cover checklist and the win/lose debrief.
import { W, H, FORMS, COUNTS, TITLE, TAGLINE, KEYS_HELP, FAULTS } from './config.js';
import { clamp, headingDeg } from './random.js';
import { windAt } from './world.js';
import { drawPlane } from './render.js';
import { MISSION_KINDS } from './missions.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(9,26,42,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(150,215,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
}
function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(x, y, w, 17, 8); ctx.fill();
  ctx.fillStyle = frac < 0.25 ? '#ff5147' : color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(14, w * clamp(frac, 0, 1)), 17, 8); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 8, y + 13);
}

export function drawHud(ctx, s, world, t) {
  const f = FORMS[s.form];
  // top instrument strip
  panel(ctx, 18, 14, 428, 74);
  ctx.textAlign = 'left';
  const gauges = [
    ['ALT', `${Math.round(s.alt)} m`], ['SPD', `${Math.round(s.speed * 1.94)} kt`],
    ['HDG', `${String(headingDeg(s.heading)).padStart(3, '0')}°`],
    ['THR', `${Math.round(s.throttle * 100)}%`],
  ];
  gauges.forEach(([k, v], i) => {
    ctx.fillStyle = '#8fd3ff'; ctx.font = 'bold 15px Verdana';
    ctx.fillText(k, 36 + i * 104, 40);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 27px Verdana';
    ctx.fillText(v, 36 + i * 104, 74);
  });
  // score / combo / timer
  panel(ctx, W - 330, 14, 312, 74);
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 29px Verdana'; ctx.textAlign = 'right';
  ctx.fillText(`${s.score.toLocaleString('en-US')} pts`, W - 42, 50);
  const left = Math.max(0, s.limit - s.time);
  ctx.fillStyle = left < 30 ? '#ff5147' : '#cfe9f7'; ctx.font = 'bold 17px Verdana';
  ctx.fillText(`⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}   COMBO ×${s.combo}`, W - 42, 76);

  // wing-form selector: the core decision, always visible
  panel(ctx, 18, H - 148, 470, 130);
  ctx.fillStyle = '#8fd3ff'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('WING FORM — press 1 · 2 · 3 to refold mid-flight', 36, H - 122);
  FORMS.forEach((form, i) => {
    const x = 36 + i * 150, active = i === s.form;
    ctx.fillStyle = active ? form.color : 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.roundRect(x, H - 108, 138, 62, 10); ctx.fill();
    ctx.fillStyle = active ? '#12222f' : '#dbeefb';
    ctx.font = 'bold 21px Verdana'; ctx.fillText(`${form.key} ${form.name}`, x + 12, H - 80);
    ctx.font = 'bold 11px Verdana';
    ctx.fillText(form.blurb.split('·')[0].trim(), x + 12, H - 58);
  });
  if (s.morphT < 1) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Verdana';
    ctx.fillText(`REFOLDING → ${f.name}…`, 36, H - 30);
  } else {
    ctx.fillStyle = f.color; ctx.font = 'bold 15px Verdana';
    ctx.fillText(`${f.name}: ${f.blurb}`, 36, H - 30);
  }

  // fuel / hull
  panel(ctx, W - 330, H - 148, 312, 130);
  bar(ctx, W - 306, H - 124, 264, s.fuel / 100, '#ffb340', 'FUEL', `${Math.round(s.fuel)}`);
  bar(ctx, W - 306, H - 96, 264, s.hull / 100, '#5fe3a1', 'HULL', `${Math.round(s.hull)}`);
  const wind = windAt(world, s.time);
  ctx.fillStyle = '#cfe9f7'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'left';
  ctx.fillText(`WIND ${String(headingDeg(wind.dir)).padStart(3, '0')}° ${wind.speed.toFixed(0)} kt${s.inThermal ? '   ↑ THERMAL LIFT' : ''}${s.inStorm ? '   ⚡ IN STORM' : ''}`, W - 306, H - 52);
  ctx.fillText(`RINGS ${s.ringsHit}/36 · ${s.autopilot ? 'AUTOPILOT G ON' : 'manual'} · cam ${s.camera.toUpperCase()} (C)`, W - 306, H - 30);

  // objective leg banner
  const leg = s.legs[s.leg];
  if (leg) {
    panel(ctx, 458, 14, 480, 66, 0.78);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px Verdana';
    ctx.fillText(`LEG ${s.leg + 1}/${s.legs.length} · ${leg.verb}`, 698, 44);
    ctx.font = 'bold 15px Verdana';
    if (leg.need === -1) { ctx.fillStyle = '#cfe9f7'; ctx.fillText('any wing — bring her home', 698, 68); }
    else if (leg.need === s.form) { ctx.fillStyle = '#5fe3a1'; ctx.fillText(`✓ right wing: ${FORMS[leg.need].name}`, 698, 68); }
    else { ctx.fillStyle = '#ffd94d'; ctx.fillText(`needs ${FORMS[leg.need].name} — press ${FORMS[leg.need].key} to refold`, 698, 68); }
  }

  // compass strip
  ctx.fillStyle = 'rgba(9,26,42,0.6)'; ctx.beginPath(); ctx.roundRect(W / 2 - 190, 92, 380, 30, 9); ctx.fill();
  ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((headingDeg(s.heading) + d) % 360 + 360) % 360;
    const label = hd === 0 ? 'N' : hd === 90 ? 'E' : hd === 180 ? 'S' : hd === 270 ? 'W' : String(hd);
    ctx.fillStyle = d === 0 ? '#ffd94d' : '#cfe9f7';
    ctx.fillText(label, W / 2 + d * 3, 113);
  }
  ctx.fillStyle = '#ffd94d'; ctx.beginPath();
  ctx.moveTo(W / 2, 124); ctx.lineTo(W / 2 - 7, 134); ctx.lineTo(W / 2 + 7, 134); ctx.closePath(); ctx.fill();

  drawMinimap(ctx, s, world);

  if (s.stall) {
    ctx.fillStyle = Math.sin(t * 10) > 0 ? '#ff5147' : '#fff';
    ctx.font = 'bold 34px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`⚠ STALL — ${f.name} needs ${Math.round(f.stall * 1.94)} kt`, W / 2, 190);
  }
  const faultNames = Object.keys(s.faults);
  if (faultNames.length) {
    panel(ctx, W / 2 - 330, H - 196, 660, 40, s.faultFlash > 0 ? 0.92 : 0.7);
    ctx.fillStyle = '#ffb3ab'; ctx.font = 'bold 16px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(faultNames.map(n => FAULTS[n].label).join('  ·  ') + '  → repair: sky-dock / runway', W / 2, H - 170);
  }
  if (s.messageT > 0 && s.message) {
    ctx.font = 'bold 24px Verdana'; ctx.textAlign = 'center';
    const w = ctx.measureText(s.message).width + 44;
    panel(ctx, W / 2 - w / 2, 138, w, 44, 0.8);
    ctx.fillStyle = '#fff'; ctx.fillText(s.message, W / 2, 168);
  }
}

function drawMinimap(ctx, s, world) {
  const x0 = W - 196, y0 = 104, size = 178;
  panel(ctx, x0, y0, size, size, 0.66);
  const px = (x) => x0 + size / 2 + x / world.radius * (size / 2 - 8);
  const pz = (z) => y0 + size / 2 + z / world.radius * (size / 2 - 8);
  ctx.fillStyle = '#69b96f';
  for (const isl of world.islands) { ctx.beginPath(); ctx.arc(px(isl.x), pz(isl.z), Math.max(3, isl.r / world.radius * size * 0.5), 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(70,80,100,0.9)';
  for (const st of world.storms) { ctx.beginPath(); ctx.arc(px(st.x), pz(st.z), 9, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd94d';
  for (const ring of world.rings) if (!ring.passed) ctx.fillRect(px(ring.x) - 1.5, pz(ring.z) - 1.5, 3, 3);
  const leg = s.legs[s.leg];
  if (leg) { ctx.strokeStyle = '#ff5147'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px(leg.x), pz(leg.z), 8 + Math.sin(s.time * 5) * 2, 0, 7); ctx.stroke(); }
  ctx.save(); ctx.translate(px(s.x), pz(s.z)); ctx.rotate(s.heading);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#8fd3ff'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('14 ISLANDS · 36 RINGS', x0 + 10, y0 + 16);
}

export function drawCover(ctx, s, world, t) {
  // Title + literal feature checklist; panel stays under a third of frame,
  // hero plane and terrain own the rest.
  ctx.fillStyle = 'rgba(7,22,38,0.62)'; ctx.fillRect(0, 0, 400, H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 45px Verdana';
  ctx.fillText(TITLE, 34, 96);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 19px Verdana';
  wrapText(ctx, TAGLINE, 36, 132, 336, 26);
  const chips = [`${COUNTS.forms} WING FORMS`, `${COUNTS.missionKinds} MISSION KINDS`, `${COUNTS.islands} ISLANDS`, `${COUNTS.rings} RINGS`, `${COUNTS.thermals} THERMALS`, `${COUNTS.runways} RUNWAYS`];
  chips.forEach((c, i) => {
    const x = 30 + (i % 2) * 178, y = 196 + Math.floor(i / 2) * 46;
    ctx.fillStyle = FORMS[i % 3].color; ctx.beginPath(); ctx.roundRect(x, y, 168, 36, 9); ctx.fill();
    ctx.fillStyle = '#12222f'; ctx.font = 'bold 14px Verdana'; ctx.fillText(c, x + 10, y + 24);
  });
  const checks = [
    '✓ 1 DART — fast, punches storms', '✓ 2 GLIDER — thermals, ring slalom',
    '✓ 3 STOL — winch rescue, cargo drop', '✓ faults bend how she flies',
    '✓ fuel · hull · stall · wind · combo', '✓ land to win — ditch and lose',
  ];
  ctx.font = 'bold 17px Verdana';
  checks.forEach((c, i) => { ctx.fillStyle = '#eaf6ff'; ctx.fillText(c, 36, 362 + i * 30); });
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 20px Verdana';
  ctx.fillText('ENTER — hangar & 12 missions', 36, 580);
  ctx.fillStyle = '#cfe9f7'; ctx.font = '14px Verdana';
  KEYS_HELP.forEach((k, i) => ctx.fillText(k, 36, 616 + i * 22));
  // big wing-form label over the hero plane
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(9,26,42,0.75)'; ctx.beginPath(); ctx.roundRect(430, 586, 500, 58, 12); ctx.fill();
  ctx.fillStyle = FORMS[s.form].color; ctx.font = 'bold 30px Verdana';
  ctx.fillText(`NOW FLYING: ${FORMS[s.form].name} WING`, 680, 626);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line.trim(), x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line.trim()) ctx.fillText(line.trim(), x, yy);
  return yy;
}

export function drawHangar(ctx, s, world, selected, t) {
  panel(ctx, 60, 44, 760, 632, 0.88);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 40px Verdana';
  ctx.fillText('HANGAR — 12 MISSION KINDS', 92, 102);
  ctx.fillStyle = '#cfe9f7'; ctx.font = 'bold 16px Verdana';
  ctx.fillText('↑↓ choose · ENTER launch · every sortie chains legs that demand different wings', 92, 130);
  MISSION_KINDS.forEach((kind, i) => {
    const y = 158 + i * 42;
    if (i === selected) { ctx.fillStyle = 'rgba(255,217,77,0.22)'; ctx.beginPath(); ctx.roundRect(84, y - 27, 712, 38, 9); ctx.fill(); }
    ctx.fillStyle = i === selected ? '#ffd94d' : '#fff'; ctx.font = 'bold 19px Verdana';
    ctx.fillText(`${i === selected ? '▶' : ' '} ${kind.name}`, 96, y);
    ctx.fillStyle = '#a9cfe8'; ctx.font = '14px Verdana';
    ctx.fillText(kind.brief, 330, y);
    kind.need.forEach((need, j) => {
      ctx.fillStyle = FORMS[need].color; ctx.beginPath(); ctx.roundRect(700 + j * 34, y - 20, 30, 24, 6); ctx.fill();
      ctx.fillStyle = '#12222f'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
      ctx.fillText(FORMS[need].name[0], 715 + j * 34, y - 3); ctx.textAlign = 'left';
    });
  });
  ctx.fillStyle = '#8fd3ff'; ctx.font = 'bold 14px Verdana';
  ctx.fillText('D = DART (storm)   G = GLIDER (thermal)   S = STOL (rescue/cargo)', 92, 682);
  // preview plane right side, cycling forms
  const form = Math.floor(t / 1.6) % 3;
  const preview = { ...s, form, morphFrom: (form + 2) % 3, morphT: clamp((t % 1.6) / 0.9, 0, 1), bank: 0.12, survivorsAboard: 0, cargoAboard: form === 2, faults: {} };
  drawPlane(ctx, preview, 1045, 330, 0.82);
  panel(ctx, 850, 520, 390, 120, 0.85);
  ctx.fillStyle = FORMS[form].color; ctx.font = 'bold 30px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(`${FORMS[form].key} · ${FORMS[form].name}`, 1045, 566);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Verdana';
  ctx.fillText(FORMS[form].blurb, 1045, 598);
  ctx.fillStyle = '#cfe9f7'; ctx.font = '14px Verdana';
  ctx.fillText(`top ${Math.round(FORMS[form].maxSpeed * 1.94)} kt · stall ${Math.round(FORMS[form].stall * 1.94)} kt`, 1045, 624);
}

export function drawEnd(ctx, s, world) {
  panel(ctx, W / 2 - 380, 150, 760, 420, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.win ? '#5fe3a1' : '#ff5147'; ctx.font = 'bold 45px Verdana';
  ctx.fillText(s.win ? '🏆 SORTIE COMPLETE' : '💥 SORTIE LOST', W / 2, 232);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Verdana';
  ctx.fillText(s.dead, W / 2, 278);
  ctx.font = 'bold 20px Verdana'; ctx.fillStyle = '#cfe9f7';
  const rows = [
    `Mission: ${s.kind.name} · legs ${Math.min(s.leg + (s.win ? 0 : 0), s.legs.length)}/${s.legs.length}`,
    `Score ${s.score.toLocaleString('en-US')} pts · rings ${s.ringsHit}/36 · rescued ${s.rescued}`,
    `Fuel ${Math.round(s.fuel)} · hull ${Math.round(s.hull)} · time ${Math.round(s.time)} s`,
    s.win ? 'Three wings, one plane, home safe.' : 'Refold earlier next time — the wing is the decision.',
  ];
  rows.forEach((r, i) => ctx.fillText(r, W / 2, 336 + i * 42));
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 22px Verdana';
  ctx.fillText('ENTER — hangar    R — fly it again', W / 2, 530);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(7,22,38,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 52px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('⏸ PAUSED', W / 2, H / 2 - 10);
  ctx.font = 'bold 19px Verdana'; ctx.fillStyle = '#cfe9f7';
  KEYS_HELP.forEach((k, i) => ctx.fillText(k, W / 2, H / 2 + 44 + i * 28));
}

export function drawCoverInstruments(ctx, s) {
  // Cover keeps instruments lit (ALT/SPD/HDG + fuel/hull) without the
  // full flight HUD fighting the title panel.
  panel(ctx, 428, 14, 510, 74, 0.82);
  ctx.textAlign = 'left';
  [['ALT', `${Math.round(s.alt)} m`], ['SPD', `${Math.round(s.speed * 1.94)} kt`],
   ['HDG', `${String(headingDeg(s.heading)).padStart(3, '0')}°`], ['SCORE', `${s.score.toLocaleString('en-US')}`]
  ].forEach(([k, v], i) => {
    ctx.fillStyle = '#8fd3ff'; ctx.font = 'bold 14px Verdana'; ctx.fillText(k, 450 + i * 124, 40);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px Verdana'; ctx.fillText(v, 450 + i * 124, 72);
  });
  panel(ctx, 428, 96, 510, 40, 0.82);
  bar(ctx, 446, 107, 220, s.fuel / 100, '#ffb340', 'FUEL', `${Math.round(s.fuel)}`);
  bar(ctx, 690, 107, 220, s.hull / 100, '#5fe3a1', 'HULL', `${Math.round(s.hull)}`);
}
