# MORPHWING — one plane, three wings: fold to a dart, spread to a glider, stub to a STOL, mid-flight · 3 wing forms · 12 mission kinds · 14 islands · 36 rings · 9 thermals · 6 runways

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ZyanMicky/flight-dec21-v3-src/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ZyanMicky/flight-dec21-v3-src/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

One plane whose wing **refolds mid-flight** — that fold is the whole game:

- **1 · DART** — fast, tight-turning, punches through storm cells, gulps fuel.
- **2 · GLIDER** — engine-idle, sips fuel, rides 9 thermals, threads slalom rings.
- **3 · STOL** — slow and stubby: winch 3 survivors off a raft, drop cargo in the buoy ring, land 380 m short strips.

Every one of the **12 mission kinds** chains legs that each demand a different
wing, so re-folding is a decision you make under pressure, not a gimmick.
Damage changes how she flies — a bent wing drifts, a limp engine caps the
throttle, a torn flap weakens one turn — until you repair at the sky-dock or
on a runway. Fuel, hull, stall, veering wind, combo chains, bird flocks,
radio towers, autopilot (G), chase/cockpit cameras (C), pause, and fully
synthesised WebAudio round out the sortie. Land home to win; ditch, burn the
tanks dry, or miss the dusk timer and the sortie is lost.

The archipelago is seeded and deterministic: **14 islands, 36 rings,
9 thermals, 6 runways**, 5 storm cells — same seed, same sea.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
# or open game/index.html in desktop Chrome
```

Controls: `1/2/3` refold wing · `W/S` throttle · `A/D` bank · `↑/↓` pitch ·
`SPACE` winch / drop / photo · `G` autopilot · `C` camera · `P` pause ·
`R` restart · `ENTER` hangar / launch.

Hand in the entry (copies `game/` + `screenshots/`, writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the [make.fun best flight game bounty](https://make.fun/c/best-flight-game-20261220-1200).
Join make.fun with referral `ref=3p4skphc`: https://make.fun/?ref=3p4skphc
