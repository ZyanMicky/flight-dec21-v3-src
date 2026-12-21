// Deterministic seeded random: the same seed always builds the same sea,
// so screenshots, playtests and the dossier all describe one world.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function rngFromQuery() {
  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed') || 7);
  return { seed, rng: mulberry32(seed * 2654435761 >>> 0), query: q };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function angleWrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export const headingDeg = (h) => ((Math.round(h * 180 / Math.PI) % 360) + 360) % 360;
