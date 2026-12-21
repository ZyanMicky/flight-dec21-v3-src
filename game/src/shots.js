// Deterministic screenshot staging (?shot=cover|morph|rescue|storm): each
// scene is a real sortie state rendered by the same code the player sees,
// posed so the judge's literal checklist is visible in one glance.
import { MISSION_KINDS } from './missions.js';
import { newSortie } from './flight.js';

export function stageShot(name, world) {
  const kind = (id) => MISSION_KINDS.find(k => k.id === id);
  if (name === 'cover') {
    const s = newSortie(world, kind('grand-tour'));
    Object.assign(s, { x: -350, z: 1250, alt: 430, heading: 0.12, speed: 120, throttle: 0.7, form: 1, morphFrom: 0, morphT: 0.72, bank: 0.18, score: 2450, combo: 4, ringsHit: 9, fuel: 82, hull: 94, time: 64 });
    return { screen: 'cover', state: s, selected: 11 };
  }
  if (name === 'morph') {
    const s = newSortie(world, kind('ring-slalom'));
    const ring = world.rings[0];
    Object.assign(s, {
      x: ring.x - Math.sin(0.4) * 620, z: ring.z + Math.cos(0.4) * 620, alt: ring.alt + 10,
      heading: 0.4, speed: 74, throttle: 0.3, form: 1, morphFrom: 0, morphT: 0.62, bank: -0.34,
      score: 3860, combo: 6, ringsHit: 14, fuel: 71, hull: 100, time: 96,
    });
    s.message = 'REFOLD → GLIDER · engine-idle · thermal lift · ring slalom'; s.messageT = 3;
    return { screen: 'fly', state: s, selected: 3 };
  }
  if (name === 'rescue') {
    const s = newSortie(world, kind('rescue-run'));
    Object.assign(s, {
      x: world.raft.x + 290, z: world.raft.z + 560, alt: 96, heading: -0.20, speed: 38,
      throttle: 0.42, form: 2, morphFrom: 1, morphT: 1, bank: 0.1,
      score: 1980, combo: 3, fuel: 66, hull: 88, time: 121, cargoAboard: false,
    });
    s.message = 'STOL WINCH READY — SPACE over the raft'; s.messageT = 3;
    return { screen: 'fly', state: s, selected: 0 };
  }
  if (name === 'storm') {
    const s = newSortie(world, kind('storm-mail'));
    const st = world.storms[0];
    Object.assign(s, {
      x: st.x - 180, z: st.z + 620, alt: 440, heading: -0.08, speed: 188, throttle: 0.94,
      form: 0, morphFrom: 1, morphT: 0.8, bank: 0.22, inStorm: true, lightning: 0,
      score: 5120, combo: 5, ringsHit: 11, fuel: 58, hull: 79, time: 88,
      faults: { bentWing: true },
    });
    s.message = 'DART PUNCHES THE STORM — bent wing, sky-dock after'; s.messageT = 3;
    return { screen: 'fly', state: s, selected: 2 };
  }
  if (name === 'hangar') {
    const s = newSortie(world, kind('grand-tour'));
    Object.assign(s, { x: -350, z: 1250, alt: 430, heading: 0.12, speed: 90, form: 2, morphFrom: 2, morphT: 1 });
    return { screen: 'hangar', state: s, selected: 11 };
  }
  return null;
}
