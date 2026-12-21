// 12 mission kinds. The trick of MORPHWING: almost every sortie chains legs
// that each demand a DIFFERENT wing, so re-folding mid-flight is the decision,
// not a gimmick. Leg = {need: form index or -1, verb, target kind}.
export const MISSION_KINDS = [
  { id:'rescue-run',    name:'Rescue Run',      need:[2,2],       brief:'Winch 3 survivors off the raft, land them home', reward:900 },
  { id:'cargo-drop',    name:'Cargo Drop',      need:[2,1],       brief:'Drop the crate in the buoy ring, glide home', reward:750 },
  { id:'storm-mail',    name:'Storm Mail',      need:[0,0],       brief:'Punch the storm cell in DART, deliver the mail pod', reward:1100 },
  { id:'ring-slalom',   name:'Ring Slalom',     need:[1,1,1],     brief:'Thread 6 slalom rings engine-idle as GLIDER', reward:800 },
  { id:'thermal-climb', name:'Thermal Climb',   need:[1,0],       brief:'Ride 3 thermals to 900 m, then dive home in DART', reward:850 },
  { id:'short-strip',   name:'Short Strip',     need:[0,2],       brief:'Sprint out in DART, land the 380 m strip in STOL', reward:950 },
  { id:'photo-survey',  name:'Photo Survey',    need:[1,2],       brief:'Photograph 4 island peaks slow and low', reward:700 },
  { id:'fault-ferry',   name:'Fault Ferry',     need:[2,1],       brief:'Nurse a bent wing to the sky-dock, glide back', reward:1000 },
  { id:'bird-dodge',    name:'Bird Dodge',      need:[0,1],       brief:'Cross 3 bird flocks without a strike', reward:650 },
  { id:'night-post',    name:'Dusk Post',       need:[0,2,1],     brief:'Three legs, three wings, one dusk deadline', reward:1300 },
  { id:'fuel-miser',    name:'Fuel Miser',      need:[1,1],       brief:'Whole sortie under 18 fuel — glider discipline', reward:900 },
  { id:'grand-tour',    name:'Grand Tour',      need:[0,1,2,0],   brief:'Every wing, four islands, land before the timer', reward:1600 },
];

export function legsFor(kind, world) {
  // Resolve a kind into concrete legs against this seeded world.
  const isl = world.islands;
  const byNeed = {
    rescue:  { verb:'WINCH SURVIVORS', need:2, x:world.raft.x, z:world.raft.z, alt:55, action:'winch' },
    cargo:   { verb:'DROP CARGO',      need:2, x:world.cargoZone.x, z:world.cargoZone.z, alt:120, action:'drop' },
    storm:   { verb:'PUNCH STORM',     need:0, x:world.storms[0].x, z:world.storms[0].z, alt:420, action:'reach' },
    rings:   { verb:'THREAD RINGS',    need:1, x:world.rings[0].x, z:world.rings[0].z, alt:world.rings[0].alt, action:'rings', count:6 },
    thermal: { verb:'RIDE THERMALS',   need:1, x:world.thermals[0].x, z:world.thermals[0].z, alt:900, action:'climb' },
    strip:   { verb:'LAND SHORT STRIP',need:2, x:world.runways[1].x, z:world.runways[1].z, alt:0, action:'land' },
    photo:   { verb:'PHOTO PEAK',      need:2, x:isl[3].x, z:isl[3].z, alt:isl[3].peak + 90, action:'photo', count:4 },
    dock:    { verb:'REACH SKY-DOCK',  need:2, x:world.skyDock.x, z:world.skyDock.z, alt:world.skyDock.alt, action:'repair' },
    birds:   { verb:'CROSS FLOCKS',    need:0, x:world.birds[0].cx, z:world.birds[0].cz, alt:world.birds[0].alt, action:'reach' },
    home:    { verb:'LAND HOME',       need:-1, x:0, z:0, alt:0, action:'land' },
    sprint:  { verb:'SPRINT TO VESPER',need:0, x:isl[13].x, z:isl[13].z, alt:500, action:'reach' },
    glide:   { verb:'GLIDE TO QUILL',  need:1, x:isl[9].x, z:isl[9].z, alt:420, action:'reach' },
  };
  const plans = {
    'rescue-run':['rescue','home'], 'cargo-drop':['cargo','glide','home'],
    'storm-mail':['storm','sprint','home'], 'ring-slalom':['rings','glide','home'],
    'thermal-climb':['thermal','sprint','home'], 'short-strip':['sprint','strip'],
    'photo-survey':['photo','home'], 'fault-ferry':['dock','glide','home'],
    'bird-dodge':['birds','glide','home'], 'night-post':['sprint','rescue','glide','home'],
    'fuel-miser':['glide','rings','home'], 'grand-tour':['sprint','thermal','rescue','home'],
  };
  return (plans[kind.id] || ['home']).map(k => ({ ...byNeed[k] }));
}
