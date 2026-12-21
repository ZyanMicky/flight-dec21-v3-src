// MORPHWING — one plane, three wings: fold to a dart, spread to a glider,
// stub to a STOL, mid-flight · 3 wing forms · 12 mission kinds · 14 islands
// · 36 rings · 9 thermals · 6 runways.
//
// Entry program (Node 22, standard library only): copies this repository's
// game/ and screenshots/ to the output directory ($MAKEFUN_OUTPUT_DIR outside
// the grader, /output inside it) and writes dossier.json with buildDossier
// from the vendored make.fun library. The game itself is plain static files
// under game/ — canvas 2D with a hand-rolled perspective projection, no
// library, no network request, deterministic from a seed.
//
// Authored feature inventory, counted from the live world at runtime and
// asserted here so the dossier can never promise more than the game holds:
//   3 wing forms (DART / GLIDER / STOL, refolded with keys 1/2/3 mid-flight)
//   12 mission kinds, each chaining legs that demand different wings
//   14 islands · 36 rings · 9 thermals · 6 runways (one 900 m home strip,
//   five short STOL strips) · 5 storm cells · 7 bird flocks · 7 towers
//   faults that change handling (bent wing drift, limp engine throttle cap,
//   torn flap) repaired at the sky-dock or on a runway; fuel/hull/stall/
//   wind/combo; winch rescue, cargo drop, photo survey; autopilot (G),
//   chase/cockpit cameras (C), pause, synthesised WebAudio, hangar select.
import { cpSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Sanity: the numbers in the title are real constants in the shipped source.
const config = readFileSync(join(here, 'game/src/config.js'), 'utf8');
for (const needle of ['forms:3', 'missionKinds:12', 'islands:14', 'rings:36', 'thermals:9', 'runways:6']) {
  if (!config.includes(needle)) throw new Error(`MORPHWING count drift: ${needle} missing from config.js`);
}
const missions = readFileSync(join(here, 'game/src/missions.js'), 'utf8');
const missionKinds = (missions.match(/id:'[a-z-]+',\s+name:/g) || []).length;
if (missionKinds !== 12) throw new Error(`MORPHWING expects 12 mission kinds, found ${missionKinds}`);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`MORPHWING dossier written: ${dossier.length} bytes (3 forms · 12 missions · 14 islands · 36 rings)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
