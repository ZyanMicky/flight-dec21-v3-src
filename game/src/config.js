// MORPHWING tuning: the three wing forms are the whole game. Every number
// here is a handling promise the HUD, the physics and the screenshots share.
export const W = 1280, H = 720;
export const TITLE = 'MORPHWING';
export const TAGLINE = 'one plane, three wings: fold to a dart, spread to a glider, stub to a STOL, mid-flight';

// form: 0 DART, 1 GLIDER, 2 STOL. span/sweep drive the drawn wing, the rest
// drives flight: dart punches storms, glider sips fuel and rides thermals,
// STOL flies slow enough to winch a survivor and drop cargo on a raft.
export const FORMS = [
  { key:'1', name:'DART',   span:0.46, sweep:0.95, chord:0.62, minSpeed:62, maxSpeed:212, accel:34, turn:1.55, climb:26, fuelBurn:1.9,  stall:58, stormProof:true,  color:'#ff7847', blurb:'fast · tight turn · punches storms' },
  { key:'2', name:'GLIDER', span:1.00, sweep:0.12, chord:0.34, minSpeed:26, maxSpeed:96,  accel:12, turn:0.95, climb:15, fuelBurn:0.25, stall:24, stormProof:false, color:'#ffd94d', blurb:'engine-idle · thermal lift · ring slalom' },
  { key:'3', name:'STOL',   span:0.62, sweep:0.05, chord:0.95, minSpeed:14, maxSpeed:74,  accel:16, turn:1.15, climb:19, fuelBurn:1.0,  stall:13, stormProof:false, color:'#5fe3a1', blurb:'slow · winch rescue · precision cargo drop' },
];

export const COUNTS = { forms:3, missionKinds:12, islands:14, rings:36, thermals:9, runways:6 };
export const WORLD_R = 5200;          // playable sea, metres from centre
export const SEA_LEVEL = 0;
export const GRAVITY_PULL = 9.5;      // sink when slow / stalled
export const COMBO_WINDOW = 14;       // seconds to chain the next objective
export const FAULTS = {
  bentWing:  { label:'BENT WING — constant drift', fix:'sky-dock or runway' },
  limpEngine:{ label:'LIMP ENGINE — throttle capped 55%', fix:'sky-dock or runway' },
  tornFlap:  { label:'TORN FLAP — turn halved one way', fix:'sky-dock or runway' },
};
export const KEYS_HELP = [
  '1 / 2 / 3  refold wing: DART · GLIDER · STOL',
  'W / S throttle    A / D bank & turn    ↑ / ↓ pitch',
  'SPACE  winch / drop cargo / photo    G autopilot    C camera',
  'P pause    R restart sortie    ENTER launch',
];
