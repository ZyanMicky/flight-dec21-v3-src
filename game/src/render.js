// Chase/cockpit renderer: a hand-rolled perspective projection over the
// seeded archipelago. Islands, runways, rings, thermals, storm cells, birds,
// towers, the rescue raft and the sky-dock all project from real world
// coordinates, sorted far-to-near, with the morphing plane big in frame.
import { W, H, FORMS } from './config.js';
import { clamp, lerp } from './random.js';
import { terrainHeight } from './world.js';

export function makeProjector(s) {
  const camAlt = s.alt + (s.camera === 'cockpit' ? 6 : 26);
  const horizon = 318 - s.pitch * 260;
  const fh = { x: Math.sin(s.heading), z: -Math.cos(s.heading) };
  const rh = { x: Math.cos(s.heading), z: Math.sin(s.heading) };
  const roll = -s.bank * 0.42;
  const cosR = Math.cos(roll), sinR = Math.sin(roll);
  return function project(x, z, alt) {
    const dx = x - s.x, dz = z - s.z;
    const fwd = dx * fh.x + dz * fh.z;
    const right = dx * rh.x + dz * rh.z;
    if (fwd < 18) return null;
    const scale = 720 / fwd;
    let sx = W / 2 + right * scale;
    let sy = horizon - (alt - camAlt) * scale;
    const rx = sx - W / 2, ry = sy - horizon;
    sx = W / 2 + rx * cosR - ry * sinR;
    sy = horizon + rx * sinR + ry * cosR;
    return { x: sx, y: sy, scale, fwd };
  };
}

function sky(ctx, s, t) {
  const stormy = s.inStorm ? 0.55 : 0;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, stormy ? '#3d4a63' : '#2e7cd6');
  g.addColorStop(0.42, stormy ? '#5c6a82' : '#79b7e8');
  g.addColorStop(0.52, stormy ? '#8b93a3' : '#cfe9f7');
  g.addColorStop(0.53, '#1d6f9e');
  g.addColorStop(1, '#0d4a73');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun + parallax clouds
  ctx.fillStyle = 'rgba(255,244,190,0.95)';
  ctx.beginPath(); ctx.arc(1080 - (s.heading * 90 % 300), 92, 40, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 14; i++) {
    const cx = ((i * 397 + 120 - s.x * 0.02 - s.heading * 160) % 1500 + 1500) % 1500 - 110;
    const cy = 40 + (i * 53) % 190;
    const r = 26 + (i * 29) % 44;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.9, r * 0.55, 0, 0, 7);
    ctx.ellipse(cx + r, cy + 6, r * 1.3, r * 0.45, 0, 0, 7);
    ctx.fill();
  }
  if (s.lightning > 0) { ctx.fillStyle = 'rgba(255,255,230,0.55)'; ctx.fillRect(0, 0, W, H); }
}

function seaSparkle(ctx, s, project) {
  ctx.strokeStyle = 'rgba(190,230,250,0.35)'; ctx.lineWidth = 2;
  const step = 420;
  const gx = Math.round(s.x / step), gz = Math.round(s.z / step);
  ctx.beginPath();
  for (let i = -7; i <= 7; i++) for (let j = -2; j <= 9; j++) {
    const p = project((gx + i) * step, (gz + j) * step, 0);
    if (!p || p.y < 300) continue;
    const w = clamp(p.scale * 90, 3, 90);
    ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
  }
  ctx.stroke();
}

function drawIsland(ctx, isl, project) {
  const base = project(isl.x, isl.z, 0);
  if (!base || base.fwd > 9000) return;
  const peak = project(isl.x, isl.z, isl.peak);
  const rx = clamp(isl.r * base.scale, 4, 1500);
  // sand rim + green cone + shaded flank
  ctx.fillStyle = '#e8d28a';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, rx, rx * 0.20, 0, 0, 7); ctx.fill();
  const grad = ctx.createLinearGradient(base.x - rx, 0, base.x + rx, 0);
  grad.addColorStop(0, isl.hue); grad.addColorStop(0.55, '#69b96f'); grad.addColorStop(1, '#256b45');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - rx * 0.92, base.y);
  ctx.quadraticCurveTo(base.x - rx * 0.34, (base.y + peak.y) / 2, peak.x, peak.y);
  ctx.quadraticCurveTo(base.x + rx * 0.40, (base.y + peak.y) / 2, base.x + rx * 0.92, base.y);
  ctx.closePath(); ctx.fill();
  if (rx > 130) { // palm silhouettes + name label when close
    ctx.strokeStyle = '#1d5c38'; ctx.lineWidth = Math.max(2, rx * 0.012);
    for (let i = 0; i < isl.palms; i++) {
      const a = isl.seed + i * 2.39;
      const px = base.x + Math.cos(a) * rx * 0.62, py = base.y - Math.abs(Math.sin(a)) * (base.y - peak.y) * 0.42;
      const ph = rx * 0.10;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ph * 0.25, py - ph);
      for (let f = -2; f <= 2; f++) { ctx.moveTo(px + ph * 0.25, py - ph); ctx.lineTo(px + ph * 0.25 + f * ph * 0.4, py - ph - ph * 0.28 + Math.abs(f) * ph * 0.12); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    if (rx > 230) ctx.fillText(isl.name.toUpperCase(), base.x, base.y + 22);
  }
}

function drawRunway(ctx, r, world, project) {
  const h = terrainHeight(world, r.x, r.z);
  const dx = Math.sin(r.heading), dz = -Math.cos(r.heading);
  const px = Math.cos(r.heading), pz = Math.sin(r.heading);
  const L = r.length / 2, Wd = r.width / 2;
  const corners = [[-L,-Wd],[L,-Wd],[L,Wd],[-L,Wd]].map(([a,b]) =>
    project(r.x + dx * a + px * b, r.z + dz * a + pz * b, h + 3));
  if (corners.some(c => !c)) return;
  ctx.fillStyle = '#39424e';
  ctx.beginPath(); corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 2; ctx.setLineDash([10, 9]);
  const a = project(r.x - dx * L, r.z - dz * L, h + 4), b = project(r.x + dx * L, r.z + dz * L, h + 4);
  if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
  const mid = project(r.x, r.z, h + 26);
  if (mid && mid.fwd < 2600) ctx.fillText(`${r.island} ${Math.round(r.length)}m${r.short ? ' · STOL' : ''}`, mid.x, mid.y);
}

function drawRing(ctx, ring, project, t, isTarget) {
  const p = project(ring.x, ring.z, ring.alt);
  if (!p || p.fwd > 6500) return;
  const r = clamp(ring.radius * p.scale, 3, 340);
  ctx.strokeStyle = ring.passed ? 'rgba(120,255,170,0.5)' : ring.kind === 'speed' ? '#ff7847' : ring.kind === 'slalom' ? '#ffd94d' : '#6ee7ff';
  ctx.lineWidth = clamp(r * 0.09, 2, 16);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.86, r * 0.79, 0, 0, 7); ctx.stroke();
  if (r > 26) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${clamp(r * 0.24, 11, 26)}px Verdana`; ctx.textAlign = 'center';
    ctx.fillText(ring.kind === 'speed' ? 'DART' : ring.kind === 'slalom' ? 'GLIDER' : 'CLIMB', p.x, p.y + r * 0.1);
  }
  if (isTarget) marker(ctx, p.x, p.y - r - 18, 'RING');
}

export function marker(ctx, x, y, label) {
  ctx.fillStyle = '#ffdf4d';
  ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(label, x, y - 8);
}

function drawStorm(ctx, st, project, t) {
  const p = project(st.x, st.z, 620);
  if (!p || p.fwd > 8000) return;
  const r = clamp(st.r * p.scale, 10, 620);
  ctx.fillStyle = 'rgba(46,54,72,0.88)';
  for (let i = 0; i < 7; i++) {
    const ox = Math.sin(st.seed + i * 2.1) * r * 0.62, oy = Math.cos(st.seed * 2 + i * 1.7) * r * 0.16;
    ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r * (0.42 + (i % 3) * 0.13), r * 0.24, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(170,200,230,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const rx = p.x + Math.sin(st.seed * 7 + i * 3.3) * r * 0.85;
    const ry = p.y + r * 0.22 + ((t * 260 + i * 47) % Math.max(30, r * 0.9));
    ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
  }
  ctx.stroke();
  if (r > 190) { ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center'; ctx.fillText('⚡ STORM — DART ONLY', p.x, p.y - r * 0.34); }
}

function drawThermal(ctx, th, project, t) {
  const p = project(th.x, th.z, 60);
  if (!p || p.fwd > 6000) return;
  const r = clamp(th.r * p.scale, 4, 380);
  ctx.strokeStyle = 'rgba(255,240,170,0.75)';
  for (let i = 0; i < 4; i++) {
    const yy = p.y - ((t * 55 + i * 130) % 520) * clamp(p.scale, 0.1, 1.4);
    ctx.lineWidth = clamp(r * 0.05, 1.5, 7);
    ctx.beginPath(); ctx.ellipse(p.x, yy, r * (0.35 + i * 0.13), r * 0.10, 0, 0, 7); ctx.stroke();
  }
  if (r > 150) { ctx.fillStyle = '#fff3b0'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center'; ctx.fillText('THERMAL ↑ GLIDER', p.x, p.y - r * 0.9); }
}

export function drawWorld(ctx, s, world, t) {
  sky(ctx, s, t);
  const project = makeProjector(s);
  seaSparkle(ctx, s, project);
  const items = [];
  const add = (x, z, fn) => items.push({ d: Math.hypot(x - s.x, z - s.z), fn });
  for (const isl of world.islands) add(isl.x, isl.z, () => drawIsland(ctx, isl, project));
  for (const r of world.runways) add(r.x, r.z, () => drawRunway(ctx, r, world, project));
  for (const th of world.thermals) add(th.x, th.z, () => drawThermal(ctx, th, project, t));
  const leg = s.legs[s.leg];
  const nextRing = world.rings.filter(r => !r.passed).sort((a, b) =>
    Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
  for (const ring of world.rings) add(ring.x, ring.z, () => drawRing(ctx, ring, project, t, leg && leg.action === 'rings' && ring === nextRing));
  for (const st of world.storms) add(st.x, st.z, () => drawStorm(ctx, st, project, t));
  for (const tw of world.towers) add(tw.x, tw.z, () => {
    const a = project(tw.x, tw.z, 0), b = project(tw.x, tw.z, tw.height);
    if (!a || !b) return;
    ctx.strokeStyle = '#c33'; ctx.lineWidth = clamp(a.scale * 4, 1.5, 5);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = (Math.sin(t * 4) > 0 ? '#ff4444' : '#771111');
    ctx.beginPath(); ctx.arc(b.x, b.y, clamp(a.scale * 9, 3, 10), 0, 7); ctx.fill();
  });
  for (const flock of world.birds) {
    const bx = flock.cx + Math.cos(t * 0.11 + flock.phase) * flock.r;
    const bz = flock.cz + Math.sin(t * 0.11 + flock.phase) * flock.r;
    add(bx, bz, () => {
      const p = project(bx, bz, flock.alt);
      if (!p || p.fwd > 4500) return;
      ctx.strokeStyle = '#22303e'; ctx.lineWidth = clamp(p.scale * 5, 1.6, 5);
      for (let i = 0; i < flock.count; i++) {
        const ox = (i % 4 - 1.5) * clamp(p.scale * 46, 8, 60), oy = Math.floor(i / 4) * 22 + Math.sin(t * 9 + i) * 4;
        const w = clamp(p.scale * 34, 7, 44), flap = Math.sin(t * 10 + i * 1.3) * w * 0.4;
        ctx.beginPath();
        ctx.moveTo(p.x + ox - w, p.y + oy - flap); ctx.lineTo(p.x + ox, p.y + oy); ctx.lineTo(p.x + ox + w, p.y + oy - flap);
        ctx.stroke();
      }
    });
  }
  // rescue raft + survivors, cargo buoy ring, sky-dock
  add(world.raft.x, world.raft.z, () => {
    const p = project(world.raft.x, world.raft.z, 4);
    if (!p) return;
    const w = clamp(p.scale * 130, 8, 330);
    ctx.fillStyle = '#ff8c2e'; ctx.beginPath(); ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(p.x, p.y - w * 0.05, w * 0.72, w * 0.15, 0, 0, 7); ctx.fill();
    for (let i = 0; i < world.raft.survivors; i++) {
      const hx = p.x + (i - 1) * w * 0.36;
      ctx.fillStyle = '#f2c48d'; ctx.beginPath(); ctx.arc(hx, p.y - w * 0.30, Math.max(3, w * 0.10), 0, 7); ctx.fill();
      ctx.strokeStyle = '#d63b2f'; ctx.lineWidth = Math.max(2, w * 0.05);
      ctx.beginPath(); ctx.moveTo(hx, p.y - w * 0.2); ctx.lineTo(hx + w * 0.16, p.y - w * 0.48 - Math.sin(t * 6 + i) * w * 0.05); ctx.stroke();
    }
    if (w > 40) { ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Verdana'; ctx.textAlign = 'center'; ctx.fillText('🆘 3 SURVIVORS — STOL WINCH', p.x, p.y - w * 0.72); }
  });
  add(world.cargoZone.x, world.cargoZone.z, () => {
    const p = project(world.cargoZone.x, world.cargoZone.z, 3);
    if (!p) return;
    const r = clamp(world.cargoZone.r * p.scale, 5, 420);
    ctx.strokeStyle = '#5fe3a1'; ctx.lineWidth = clamp(r * 0.06, 2, 10);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.26, 0, 0, 7); ctx.stroke();
    if (r > 40) { ctx.fillStyle = '#d9ffe9'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center'; ctx.fillText('CARGO DROP ZONE', p.x, p.y - r * 0.4); }
  });
  add(world.skyDock.x, world.skyDock.z, () => {
    const p = project(world.skyDock.x, world.skyDock.z, world.skyDock.alt);
    if (!p) return;
    const w = clamp(p.scale * 300, 10, 560);
    ctx.fillStyle = '#e84f6f'; ctx.beginPath(); ctx.ellipse(p.x, p.y - w * 0.42, w * 0.30, w * 0.24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(p.x, p.y - w * 0.42, w * 0.12, w * 0.24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5b4632'; ctx.fillRect(p.x - w * 0.42, p.y, w * 0.84, Math.max(3, w * 0.07));
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - w * 0.2, p.y - w * 0.25); ctx.lineTo(p.x - w * 0.38, p.y); ctx.moveTo(p.x + w * 0.2, p.y - w * 0.25); ctx.lineTo(p.x + w * 0.38, p.y); ctx.stroke();
    if (w > 60) { ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Verdana'; ctx.textAlign = 'center'; ctx.fillText('SKY-DOCK — REPAIR + FUEL', p.x, p.y + w * 0.22); }
  });
  items.sort((a, b) => b.d - a.d).forEach(i => i.fn());

  // objective marker with distance
  if (leg) {
    const p = project(leg.x, leg.z, leg.alt || 200);
    const d = Math.round(Math.hypot(leg.x - s.x, leg.z - s.z));
    if (p) marker(ctx, clamp(p.x, 70, W - 70), clamp(p.y - 60, 120, H - 190), `${leg.verb} · ${d} m`);
    else {
      const want = Math.atan2(leg.x - s.x, -(leg.z - s.z));
      let err = want - s.heading; while (err > Math.PI) err -= 7; while (err < -Math.PI) err += 7;
      marker(ctx, W / 2 + clamp(err * 420, -520, 520), 150, `${leg.verb} · ${d} m`);
    }
  }
  return project;
}

// The hero: one plane whose wing visibly refolds. span/sweep/chord lerp
// between forms during the morph, so screenshots catch it mid-fold.
export function drawPlane(ctx, s, cx = W / 2, cy = 505, scale = 1) {
  const a = FORMS[s.morphFrom], b = FORMS[s.form];
  const mt = s.morphT * s.morphT * (3 - 2 * s.morphT);
  const span = lerp(a.span, b.span, mt), sweep = lerp(a.sweep, b.sweep, mt), chord = lerp(a.chord, b.chord, mt);
  ctx.save();
  ctx.translate(cx, cy + Math.sin(s.prop * 0.6) * 2);
  ctx.rotate(s.bank * 0.55);
  ctx.scale(scale, scale);
  const wingHalf = 285 * span + 58;
  const tipY = -sweep * 74 + (s.faults.bentWing ? 0 : 0);
  const tipYR = tipY + (s.faults.bentWing ? 34 : 0); // bent wing droops visibly
  // wings (behind fuselage)
  for (const side of [-1, 1]) {
    const ty = side < 0 ? tipY : tipYR;
    const grad = ctx.createLinearGradient(0, 0, side * wingHalf, 0);
    grad.addColorStop(0, '#f4f6f8'); grad.addColorStop(0.75, b.color); grad.addColorStop(1, '#22303e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 34, -34 - chord * 20);
    ctx.lineTo(side * wingHalf, ty - chord * 24);
    ctx.lineTo(side * wingHalf, ty + chord * 30);
    ctx.lineTo(side * 34, 14 + chord * 26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,34,48,0.55)'; ctx.lineWidth = 3; ctx.stroke();
    // flap / aileron lines + nav light
    ctx.strokeStyle = 'rgba(20,34,48,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * wingHalf * 0.55, ty * 0.55 + chord * 18); ctx.lineTo(side * wingHalf * 0.97, ty + chord * 24); ctx.stroke();
    ctx.fillStyle = side < 0 ? '#ff3b30' : '#30d158';
    ctx.beginPath(); ctx.arc(side * wingHalf, ty + 2, 7, 0, 7); ctx.fill();
  }
  // tailplane + fin
  ctx.fillStyle = b.color;
  ctx.beginPath(); ctx.moveTo(-132, 78); ctx.lineTo(132, 78); ctx.lineTo(96, 116); ctx.lineTo(-96, 116); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, 116); ctx.lineTo(-6, 8); ctx.lineTo(38, 84); ctx.lineTo(30, 116); ctx.closePath();
  ctx.fillStyle = '#22303e'; ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 30px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('M', 14, 66);
  // fuselage
  const fg = ctx.createLinearGradient(-46, 0, 46, 0);
  fg.addColorStop(0, '#c8d4de'); fg.addColorStop(0.5, '#ffffff'); fg.addColorStop(1, '#9fb2c2');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.quadraticCurveTo(52, -84, 54, -18);
  ctx.quadraticCurveTo(52, 52, 26, 116);
  ctx.lineTo(-26, 116);
  ctx.quadraticCurveTo(-52, 52, -54, -18);
  ctx.quadraticCurveTo(-52, -84, 0, -104);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,34,48,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  // engine cowling ring at the nose + wing struts (STOL braces hardest)
  ctx.fillStyle = '#22303e'; ctx.beginPath(); ctx.ellipse(0, -92, 34, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = b.color; ctx.beginPath(); ctx.ellipse(0, -92, 20, 10, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,62,0.75)'; ctx.lineWidth = s.form === 2 ? 7 : 4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 30, 58); ctx.lineTo(side * wingHalf * 0.52, tipY * 0.52 + 16); ctx.stroke();
  }
  // racing stripe in form colour
  ctx.fillStyle = b.color; ctx.fillRect(-52, 30, 104, 17);
  // canopy + pilot
  ctx.fillStyle = '#173a56';
  ctx.beginPath(); ctx.ellipse(0, -34, 26, 36, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(150,215,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-10, -52, 14, 26, -0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c48d'; ctx.beginPath(); ctx.arc(0, -30, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#d63b2f'; ctx.beginPath(); ctx.arc(0, -36, 13, Math.PI, 0); ctx.fill();
  // survivors aboard wave from the cabin windows
  for (let i = 0; i < s.survivorsAboard; i++) {
    ctx.fillStyle = '#f2c48d'; ctx.beginPath(); ctx.arc(-24 + i * 24, 8, 9, 0, 7); ctx.fill();
  }
  // cargo pod only in STOL, crate slung below
  if (s.form === 2 && s.cargoAboard) {
    ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(0, 112); ctx.stroke();
    ctx.fillStyle = '#b07a3f'; ctx.fillRect(-34, 112, 68, 46);
    ctx.strokeStyle = '#6e4a22'; ctx.strokeRect(-34, 112, 68, 46);
    ctx.beginPath(); ctx.moveTo(-34, 112); ctx.lineTo(34, 158); ctx.moveTo(34, 112); ctx.lineTo(-34, 158); ctx.stroke();
  }
  // prop blur at the nose (top, chase view)
  ctx.strokeStyle = 'rgba(30,40,52,0.35)'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(0, -108, 92, 13, Math.sin(s.prop) * 0.14, 0, 7); ctx.stroke();
  // fault smoke
  if (s.faults.limpEngine || s.hull < 45) {
    ctx.fillStyle = 'rgba(70,70,78,0.55)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.sin(s.prop + i) * 16, 112 + i * 22, 12 + i * 6, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

export function drawCockpit(ctx, s) {
  // instrument coaming + nose: gauges are drawn by the HUD layer
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 150);
  ctx.quadraticCurveTo(W / 2, H - 235, W, H - 150); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = FORMS[s.form].color;
  ctx.beginPath(); ctx.ellipse(W / 2, H - 168, 120, 34, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,34,48,0.7)'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(90, H - 140); ctx.lineTo(210, 60); ctx.moveTo(W - 90, H - 140); ctx.lineTo(W - 210, 60); ctx.stroke();
}
