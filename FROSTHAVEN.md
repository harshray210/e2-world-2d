# Frosthaven Isle — branch notes (jishal-frosthaven-island)

A permanent snow island for E2 World 2D, built on this branch for review.
Not merged, not live. Based on main `34bc0458`.

## What it is
- 6 districts west→east: Penguin Point, Igloo Village, Frosthaven Town,
  Aurora Grand Lodge (enterable hotel + hot spring/sauna/glass igloos),
  Pinewood & Reindeer Valley, Mirror Lake + ice cave, Aurora Peaks +
  chairlift. Lit cottages, winter villagers with roles/dialogue, snow
  animals (penguins, seals, reindeer, fox, hares, owls, polar bear,
  huskies, whale), northern lights, falling snow, ferry arrival +
  welcome arch, minimap band above E2 + Euroville with pins + player pin.
- Activities: 5-step quest chain, snowball arena, sled/ski/husky rides,
  chairlift, 12 aurora shards + winter outfit unlock, skating, ice
  fishing, snowman building, photo spots, hot spring.
- Christmas layer behind ONE switch: `const CHRISTMAS = true` at the top
  of `frosthaven.js` (test override `?frostxmas=0`). Coloured lights,
  decorated/giant trees, bells, Santa sleigh flybys + lake landing,
  grotto, toy workshop/elves, market, carolers, tree-lighting +
  fireworks, present hunt. Flip the flag + bump `?v=` + reload and the
  whole event is gone; the permanent island and default theme remain.

## Architecture (honest geography)
Real outdoor region in the empty southern ocean (px x768..6400,
y4096..6912; 5632×2816, bigger than E2, smaller than Euroville),
displayed **above both islands on the minimap** via a piecewise display
transform, ferry crossing has a fog beat. Literal world coords are
south; minimap/story geography is north — Dave/Harsh call if that seam
is acceptable. Tiles are written at runtime by `E2Frost.applyTiles`
into only that ocean rectangle; `world.js`/`art.js`/`euroville.js`/
`map.json` are untouched, no existing coordinate shifts, zero WALLS
rects, every solid labelled with its visible painted footprint
(`E2Frost.AUDIT`, 292 Christmas-on / 276 off). Solids are BASE
footprints only (building wall base, tree trunk, prop base) so yards
and roads around houses stay walkable; ~180 painted props (small pines,
barrels, crates, fences, lamps, rocks, logs) audited per district.

## Files
- New: `frosthaven.js`, `frosthaven-assets-1..4.js`, this file.
- Edited (additive guarded hooks + `?v=` bumps only): `index.html`,
  `game.js`, `music.js`, `net.js`, `talk.js`.
- Ground is ONE continuous painting of the whole island (terrain base
  painted from the tile grid — coast/paths/forest/rock/lake match tile
  truth — with the 8 district paintings vignette-masked and composited
  in, then sliced into 8 seamless `ground-0..7` chunks). No rectangular
  panel/block edges anywhere; district solids/doors/spots unchanged.
- Assets ship as base64 data URLs in `frosthaven-assets-1..4.js` (94 assets:
  8 ground chunks, 41 sprites + 36 animal walk-cycle frames, 6 interiors,
  seamless painted minimap island, 2 music tracks) because this push route is text-only.
  With git access the team can extract them to real `.webp`/`.mp3`
  files later; the loader already falls back to file paths.

## Music + rights flag
- `music-frost`: original NES-chiptune snow theme (permanent).
- `music-frostx`: **"Last Christmas" instrumental Mario/NES edit** as
  requested — original synthesis, no original recording/sample, but the
  composition is copyrighted. **Needs Dave/Harsh approval before any
  live/public release**; fallback is an original same-feel track
  (swap the `music-frostx` asset only).

## Verification done (local)
- `node --check` all touched JS; BFS reachability dock→every
  door/spot/NPC/shard/present/place (99.8% walkable reachable,
  Christmas on and off); solids audit 0 unlabelled.
- Headless Chrome playtest (synthetic 920×432 map, southern region pure
  ocean): 37/37 checks, 0 pageerrors both Christmas modes — boot, tour,
  6 interiors, ferry round trip + skip, talk, shard, snowball,
  chairlift, Santa flyby, music zones, minimap + double-click teleport,
  mobile viewport, Christmas-off visuals.
- Gameplay-fix pass (user playtest): base-footprint solids island-wide,
  arch post solids + tall-sprite fade behind arches/trees, Santa sleigh
  flies deer-first forward in both directions (+ landing/takeoff),
  animals walk road/clearing waypoint loops with 4-frame leg cycles,
  contact shadows and correct aspect/depth. Verified by keyboard
  walk-test (`verify/walk-test.js`): road walks between districts,
  around houses, into props (blocked at base), arch behind/in-front,
  Santa both directions, reindeer mid-walk — screenshots in
  `verify/shots/walk-*.png`.
- Still needs team eyes: real `map.json` dims/southern-ocean + marina
  moor clearance on the live map, multiplayer presence, audible music,
  full 28s ferry, solid-vs-painting nudges from real screenshots.
