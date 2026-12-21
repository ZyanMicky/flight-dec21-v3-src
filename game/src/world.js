// The archipelago: 14 islands, 6 runways, 36 rings, 9 thermals, storm cells,
// bird flocks, radio towers and one sky-dock — all seeded, all countable.
import { mulberry32, clamp } from './random.js';
import { COUNTS, WORLD_R } from './config.js';

const ISLAND_NAMES = ['Kite','Anvil','Saffron','Tern','Umbra','Larch','Mica','Ostrov','Pumice','Quill','Rook','Sable','Tidepool','Vesper'];
const HUES = ['#3f9e5f','#57b06a','#2e8b6e','#6db56a','#4aa564','#8fbf5a','#37946b'];

export function buildWorld(seed = 7) {
  const rnd = mulberry32(seed * 2654435761 >>> 0);
  const islands = [];
  for (let i = 0; i < COUNTS.islands; i++) {
    const ang = (i / COUNTS.islands) * Math.PI * 2 + rnd() * 0.35;
    const rad = i === 0 ? 0 : 900 + rnd() * 3600;
    islands.push({
      id: i, name: ISLAND_NAMES[i],
      x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      r: 420 + rnd() * 520, peak: 90 + rnd() * 240,
      hue: HUES[i % HUES.length], palms: 5 + Math.floor(rnd() * 9),
      seed: rnd() * 1000,
    });
  }
  // Home island centred, with the main runway pointing north.
  islands[0].x = 0; islands[0].z = 0; islands[0].r = 980; islands[0].peak = 120;

  const runways = [];
  for (let i = 0; i < COUNTS.runways; i++) {
    const isl = islands[i * 2 % COUNTS.islands];
    runways.push({
      id: i, island: isl.name, x: isl.x, z: isl.z,
      heading: i === 0 ? 0 : rnd() * Math.PI * 2,
      length: i === 0 ? 900 : 380 + rnd() * 260, // short strips demand STOL
      width: 46, short: i > 0,
    });
  }

  const rings = [];
  for (let i = 0; i < COUNTS.rings; i++) {
    const ang = rnd() * Math.PI * 2, rad = 500 + rnd() * 4200;
    rings.push({
      id: i, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      alt: 140 + rnd() * 620, radius: 55 + rnd() * 30,
      heading: rnd() * Math.PI * 2, passed: false,
      kind: i % 3 === 0 ? 'slalom' : (i % 3 === 1 ? 'speed' : 'climb'),
    });
  }

  const thermals = [];
  for (let i = 0; i < COUNTS.thermals; i++) {
    const isl = islands[(i * 3 + 1) % COUNTS.islands];
    thermals.push({ id: i, x: isl.x + (rnd() - 0.5) * 700, z: isl.z + (rnd() - 0.5) * 700, r: 260 + rnd() * 140, lift: 14 + rnd() * 12 });
  }

  const storms = [];
  for (let i = 0; i < 5; i++) {
    const ang = rnd() * Math.PI * 2, rad = 1600 + rnd() * 3000;
    storms.push({ id: i, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, r: 520 + rnd() * 320, drift: rnd() * Math.PI * 2, seed: rnd() * 100 });
  }

  const towers = islands.slice(1, 8).map((isl, i) => ({
    id: i, x: isl.x + isl.r * 0.3, z: isl.z - isl.r * 0.2, height: 150 + rnd() * 90,
  }));

  const birds = [];
  for (let i = 0; i < 7; i++) {
    birds.push({ id: i, cx: (rnd() - 0.5) * 6000, cz: (rnd() - 0.5) * 6000, alt: 180 + rnd() * 320, r: 220 + rnd() * 260, phase: rnd() * 9, count: 5 + Math.floor(rnd() * 5) });
  }

  const skyDock = { x: 1500, z: -1900, alt: 520, r: 190, name: 'SKY-DOCK KITE' };
  const raft = { x: -2100, z: 1500, survivors: 3 };
  const cargoZone = { x: 2400, z: 2100, r: 150 };

  return { seed, islands, runways, rings, thermals, storms, towers, birds, skyDock, raft, cargoZone, radius: WORLD_R };
}

export function terrainHeight(world, x, z) {
  let h = 0;
  for (const isl of world.islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      h = Math.max(h, isl.peak * t * t * (3 - 2 * t));
    }
  }
  return h;
}

export function nearestRunway(world, x, z) {
  let best = null, bd = 1e9;
  for (const r of world.runways) {
    const d = Math.hypot(x - r.x, z - r.z);
    if (d < bd) { bd = d; best = r; }
  }
  return { runway: best, distance: bd };
}

export function windAt(world, t) {
  // Slow veering wind; the HUD arrow and the drift both read this.
  return { dir: 0.7 + Math.sin(t * 0.01) * 0.5, speed: 6 + Math.sin(t * 0.023 + 2) * 3.5 };
}

export function countsOf(world) {
  return {
    islands: world.islands.length, rings: world.rings.length,
    thermals: world.thermals.length, runways: world.runways.length,
    storms: world.storms.length, towers: world.towers.length,
  };
}
export { clamp };
