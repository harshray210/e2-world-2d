# Frosthaven Isle — branch notes (jishal-frosthaven-island)

A permanent snow island for E2 World 2D, built on this branch for review.
Not merged, not live. Based on main `34bc0458`.

## What it is
- 6 districts west→east: Penguin Point (enterable lighthouse with rotating beam), Igloo Village, Frosthaven Town,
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
(`E2Frost.AUDIT`, 293 Christmas-on / 277 off). Buildings block their
FULL painted footprint including roof projection (no roof-walking);
trees/props/stalls block only their base/counter so yards, roads and
market exits stay walkable; bridge decks are open corridors. ~180 painted props (small pines,
barrels, crates, fences, lamps, rocks, logs) audited per district.

## Files
- New: `frosthaven.js`, `frosthaven-assets-1..7.js`, this file.
- Edited (additive guarded hooks + `?v=` bumps only): `index.html`,
  `game.js`, `music.js`, `net.js`, `talk.js`.
- Ground is ONE continuous painting of the whole island (terrain base
  painted from the tile grid — coast/paths/forest/rock/lake match tile
  truth — with the 8 district paintings vignette-masked and composited
  in, then sliced into 8 seamless `ground-0..7` chunks). No rectangular
  panel/block edges anywhere; district solids/doors/spots unchanged.
- Assets ship as base64 data URLs in `frosthaven-assets-1..7.js` (97 assets:
  8 ground chunks, 41 sprites + 36 animal walk-cycle frames, 7 interiors (incl. lighthouse),
  seamless painted minimap island, 4 music tracks) because this push route is text-only.
  With git access the team can extract them to real `.webp`/`.mp3`
  files later; the loader already falls back to file paths.

## Music + rights flag
- `music-frost`: original NES-chiptune snow theme (permanent).
- Christmas event = ONLY TWO songs alternating over the whole island
  (outdoors + interiors + ferry; config `FROST_MUSIC` at the top of
  `frosthaven.js`): **Carol of the Bells** (`music-frostx-carol`, the
  popular classic piano version, Bb-A-Bb-G ostinato, 54s) loops 3x
  (~162s), then a true overlapping 6s equal-power CROSSFADE (outgoing
  fades down on an aux audio element while incoming fades up on
  `#music`, starting 6s before the final loop ends) into **"Last
  Christmas"** (`music-frostx`, instrumental Mario/NES edit, 68.6s)
  looping 2x (~137s), then crossfades back, Carol <-> Last Christmas
  forever. Loop counts + `crossfadeSec` live in `FROST_MUSIC`.
  Sia "Snowman" was REMOVED in round 6; its packed asset
  `music-frostx-snowman` remains in `frosthaven-assets-*.js` unused
  (delete from `tools/assets-manifest.json` + repack to reclaim).
  NES-palette synth renders, -14 LUFS, volume 0.32.
- Santa flyby sound (Christmas only, realistic — NOT chiptune):
  popular sleigh-bell "ting-ting-ting" (inharmonic metallic partials,
  strike transients, generated-impulse reverb, stereo pan following
  Santa) + ONE warm synthesized "ho ho ho" (vowel formants + breath)
  per flyby, layered over the music (music never cuts or ducks),
  volume follows Santa's distance — fades in on approach, out as he
  leaves sight. Respects the game sound setting.
- Rights: "Last Christmas" is a copyrighted composition.
  These are original syntheses — no original recordings/samples — but
  the melodies still **need Dave/Harsh approval before any live/public
  release**; fallback is swapping the track assets in `FROST_MUSIC`.
  Carol of the Bells' traditional melody is public domain.

## How to switch Christmas music off / back to normal (for AI editors)
ONE line: in `frosthaven.js` set `const CHRISTMAS_DEFAULT = false;`
(it is at the top, marked "THE Christmas switch"), bump the
`frosthaven.js?v=` number in `index.html`, reload. Result: permanent
default theme (`music-frost`) everywhere on the island, no rotation,
no Santa sound, whole Christmas layer gone. Set it back to `true` to
restore. Test without editing: append `?frostxmas=0` (off) or
`?frostxmas=1` (on) to the URL. To change the playlist songs, edit
only the `FROST_MUSIC.playlist` list in `frosthaven.js` (track keys live
in `music.js` TRACKS, audio assets in `frosthaven-assets-*.js`).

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

## Playtest round 2 fixes
- Doors enter ONLY at the actual entrance walking up into it (tight
  trigger); every interior has a visible EXIT door/mat at the bottom
  entry point plus an on-screen "Exit <Building>" button.
- Arch/lamp fade only when the player is truly behind/under them.
- Auto-walk-down root cause: chat/talk keyup guards swallowed the 's'
  release, leaving it stuck in the keys set. Game keyup is now
  capture-phase; focus/blur/visibility clear keys + stick; ice slide
  dies immediately without input.
- Town covered-bridge deck + pinewood bridge east exit cleared;
  red-awning market stall exits widened.
- Lighthouse: ground-composite alpha exemption (tower was half-blurred
  by the panel edge ramp), enterable keeper/lamp room, rotating beam
  with reflected light pools on ground/sea.

## Round 3 (2026-12-22)
- Whole-island invisible-block hunt: road/path network re-routed (A*-verified
  walkable corridors, 45 segments), arch-post/boat solids shrunk to bases,
  presents/shards moved out of building solids onto open ground.
- Penguins: real waddle cycle (body roll, alternating orange feet, flipper
  sway), baby penguins removed.
- Fade: tall objects fade only when player is directly behind trunk/body,
  subtle 0.62, instant restore (Christmas tree included).
- 4 enterable town houses (Milo's Cottage, Mayor Ingrid's House, Ana & Ben's
  Cottage, Noor's Family Cottage) with top-down hall interiors: sofa,
  fireplace fire, kitchen, dining; furniture solids, EXIT door + button.
- Interiors at player scale: bakery rebuilt top-down, all rooms charScale
  1.8-2.0 (E2 house-room style), furniture blocks at footprint.

## Round 4 (2026-12-22)
- Songs re-transcribed for recognizability (see Music above); standalone
  MP3s in the build workspace `music/nes-frosthaven-carol.mp3` +
  `music/nes-frosthaven-snowman.mp3` for listening before pulling.
- NO FADING, EVER: proximity fade code (arch/tree/lamps) deleted
  entirely. Nothing on Frosthaven becomes transparent; depth-sort only,
  opaque art occludes naturally like E2.
- Body-blocking: whole-island walkability audit (8px grid, overlay,
  route pinch points, building rings, path centrelines). Before: 101
  blocked path-centreline samples, 301 low-clearance, sealed pocket
  behind clock tower. Fixes: path-corridor clip (no small/medium solid
  may block a 40px road corridor; AUDIT list is the single source
  install() pushes), hotel/pinewood/dock/penguin/pond path reroutes,
  building rects 94%x98% -> 86%x88% (yards open, roofs still blocked),
  mast/pole solids to base only, frozen path crossings over shallow
  water, duplicate arch posts deleted, gingerbread house moved out of
  the cottage rect, district centres moved out of solids. After:
  0 blocked centreline samples (both Christmas modes), low-clearance
  301 -> 21, no sealed pockets, building ring median 77% walkable,
  BFS 99.9% reachable both modes.

## Round 6 (2026-12-22) — husky + music
- White husky: new standing side-profile sprite (was grey/black,
  head-to-camera, near-invisible leg swing = looked sitting/sliding).
  4-frame diagonal-pair walk cycle with stride/lift, head bob, tail
  sway, facing flip, contact shadow (make-husky-fox-anim.py in the
  build workspace). Arctic fox was sitting/sliding too — same fix,
  standing fox walk cycle. Other quadrupeds checked: reindeer/polar
  bear already standing with leg swing; hare hops, seal galumphs,
  penguin waddles, robin hops, owl stationary.
- Music: Snowman removed; Carol <-> Last Christmas only, each loops
  ~2-3 min then 6s overlapping crossfade (see Music above).
- Santa arrow: red festive arrow below the "Santa is flying/landing"
  banner while Santa is off-screen, angle tracking him live; banner +
  arrow stay up during approach and both clear the moment he is in view.
- Body blocking near big buildings (root cause finally found by viewing
  + keyboard-walking all 30 buildings): authored solid rects did not
  match the painting (shifted east/oversized, invisible margins up to
  155px in open yard, e.g. town cottage east) and single axis rects
  sealed the triangular yard corners of isometric buildings. Fix:
  rects re-authored to painted bboxes + collision as 3 horizontal
  diamond strips (baseRects), pergola posts-only, pine trunk rule
  w>=50, cottage-east/harbour/station doors moved to painted entrances.
  Proof: verify/r6-bodyblock.js (360 approaches + 120 hugs, before/
  after), verify/r6-perimeter.js (32 big buildings, median ring
  walkable 80% at 12px outside painted bbox, remaining ring blocks are
  adjacent visible buildings/fences/water; own-building invisible
  margin 0 by construction), path centrelines 0/1851 blocked, BFS 99.7%.

## Round 8 (2026-12-22) — ride vehicles visible
- Sled hill: the sled vehicle was never drawn during the ride
  (drawList had husky/chairlift cases, no sled case) — player slid
  down on nothing. Now the sled sprite rides under the player the
  whole run (front curls leading, blanket seat under player, contact
  shadow, snow spray behind the runners) and stays parked at the
  Mirror Lake finish until the player walks away.
- Husky sled: flip was inverted (team faced backward heading east)
  and the player stood beside the sled; flip + offset fixed so dogs
  lead and the sled seat is under the player.
- Ski gates: red skis + poles now drawn under the player for the
  whole run (was gates only). Chairlift seat lowered to player legs.
- Ferry: engine-drawn vehicle (art.js ferry set), unchanged.
  Proof: verify/rides-shot.js before/after screenshots per ride.

## Round 9 (2026-12-22) — top-centre banners, tree lights, lake sleds
- Event banners: ALL Frosthaven event text (Santa, tree-lighting,
  quest/activity, place discovery) now displays TOP CENTRE, compact,
  just below the top HUD row (desktop + mobile), never hiding the
  player. #banner.frostTop in index.html; game.js banner() toggles it
  by E2Frost.inFrost(player) so E2/Euroville banners are unchanged.
  Santa red arrow sits below the top banner, tracks him live, and
  banner + arrow clear the moment he is in view (round 6 behaviour).
- Christmas tree lights + bells: every island pine (152 trees: authored
  pine rects/trunks + pine sprites + dark-canopy detection over the
  painted ground, building/water/lake false positives filtered) gets
  2-3 sagging strands of small coloured twinkling lights + 1-2 tiny
  gold bells on the lowest strand during Christmas. CHRISTMAS_DEFAULT
  =false (or ?frostxmas=0) = plain normal trees, zero lights/bells.
  Precomputed per tree, drawn y-sorted near-only; 59-60fps in forest.
- Lake sleds are REAL 2-seat vehicles (kind 'frostsled', appended last
  in W.VEHICLES so indices never move): enter/exit, driver+passenger
  and net sync (cv/pr/parked positions) reuse the car/plane system.
  ONE Hill Sled: hop on at the hilltop (first rider drives; ~2s pause
  so a friend can sit behind), it descends to Mirror Lake and stays
  there — hilltop has no duplicate. A second blue Lake Sled is parked
  on the lake. After the descent the sled is driven with normal
  movement controls (ice drift, top speed ~195) and can ONLY move
  inside the frozen lake ellipse (axis-separated slide along the ice
  edge, never onto snow/land). Hop out on the ice and walk off
  normally. Passenger: one seat behind the driver, carried with the
  sled, no control; if the driver hops out the passenger is set down
  safely on the ice and can then drive. Proof: verify/r9-sleds.js
  (descent/no-duplicate, drive, 4-edge boundary, exit/re-enter,
  passenger seat/carry/eject, second sled) + verify/r9-banner-trees.js.
  Multiplayer note: sleds ride the existing vehicle presence sync, so
  driver/passenger/parked positions sync like cars; not live-tested
  with two real clients this round.

## Round 10 (2026-12-22) — body blocks island-wide, sled, doors, lighthouse
- Body blocking (user escalation "almost everywhere, can't move toward
  where the user is looking", bakery alley shot): root causes were
  authored solids larger/shifted vs the painting + corner-probe traps.
  Building diamond strips narrowed (alleys/yard corners/gaps open,
  roofs/walls still blocked), generic prop solids shrunk to visible
  base (centred 70% w, bottom 62% h), sprite solids 76%/80%, stall
  counters narrower, cliffs narrower. Player movement: centre-probe
  fallback so corner overlap against a prop can never trap you.
  Re-authored misplaced solids: harbour rowing boat (was ~110px east,
  sealing the dock planks), dock crates/barrels to painted props,
  town square lamp planter + signpost (notice-board surround),
  bakery crates, street lamp east. Harbour ferry stand moved onto
  the lower dock planks (was standing on the rowing-boat painting);
  dock path centreline across the deck; workshop fence got a gate gap
  at the door. Proof: verify/r10-verify.js — 24 directional keyboard
  walks (bakery alley, square, stalls, dock, bridges, arch, yards),
  dock end-to-end, notice-planter full perimeter, path centrelines
  0/1251 blocked, BFS ~100% of non-solid land, 0 pageerrors.
- Lake sled transparency: the blue Lake Sled was a source-atop blue
  wash over the sprite (milky/faded look). Now red parts are repainted
  blue at full opacity; sled shadow is a soft ellipse (was a dark bar);
  drawCar forces alpha=1 for frostsled. Tree-light anchors filtered
  off the harbour dock / Mirror Lake / water for every source (no
  floating coloured dots over sleds/dock).
- Milo's Cottage auto-entry: door trigger sat ~79px south-west of the
  painted door, on the path in front. Door coords moved to painted
  entrances (Milo, bakery, Mayor, Ana & Ben, Noor, hotel carpet,
  workshop) and the frost door trigger tightened to the exact
  doorstep (|dx|<11, dy -8..7, walking up). Walking past the front,
  across the porch or north beside the door never enters; stepping
  on the doorstep enters; exit works. All 11 doors keyboard-verified.
- Lighthouse: beam origin was LAMP y4560 (glow halfway down tower);
  painted lamp-room centre is y4495, x1897. Twin rotating beams +
  pools now start at the lamp; a drawn cap covers the panel-clipped
  flat lamp roof so the tower reads full-height.
- Santa banner: max-width 92vw + box-sizing + tighter letter-spacing;
  verified inside a 390px mobile viewport (left 98, right 293).

## Round 11 (2026-12-22): swim fix, glass igloos, Santa range, minimap zoom, polar bear cinema
- Swimming only in painted water: hot-spring water ellipse shrunk to
  the pool inside the stone ring (was covering the deck — swimming on
  planks), deck ring + glass-igloo decks + river banks carved to land,
  town river pond ellipse shrunk to the pond, WALKABLE deck rects
  (hot spring E/S/N decks, glass decks) alongside harbour/penguin/lake
  docks + town bridge. Pool/river/sea still swim; decks/docks/ice/
  shores/paths never do.
- Both glass igloos enterable at their painted doors -> Glass Igloo
  interior (bed, sofa, stove, tree; pines/snow/aurora through the
  glass dome), EXIT door + "Exit Glass Igloo" button.
- Santa banner + red arrow ONLY when Santa is nearby (<1150px,
  ~1.5 screens): far flybys show nothing, so nobody chases the arrow
  across the island. Arrow rotates live, clears in view; banner
  re-shows if another banner overwrites it while he is near.
- Minimap (any island): opens zoomed-in centred on the player
  (mz 1.7), zoom in up to 5x, zoom out / All islands unchanged,
  pins/dot/double-click teleport unchanged.
- Polar bear: regenerated 4-frame diagonal-pair walk cycle (strong
  stride/lift/head bob, side profile, 4 legs — was near-identical
  sticker frames).
- Cinematic bear encounter (Christmas only): within 200px the bear
  spots you — red ! pops above its face, 2s pause, top banner — then
  charges at ~3x wander speed with snow spray, chasing wherever you
  run (never catches: paws at 44px; escape >540px or 16s and it
  gives up). When it gets close, sleigh bells + ho-ho and Santa
  spawns on the existing sleigh, swooping to hover above you; as the
  bear almost reaches you Santa swoops in, the bear flees out of
  sight and disappears (absent 90s, respawns in its region, 150s
  cooldown), Santa drops a sparkling present, waves and leaves.
  Top-centre text at every beat. Christmas off = calm bear.
  Proof: verify/r11-verify.js ALL PASS (tile sweep, both glass doors
  enter/exit, far/near Santa, minimap zoom/cap/All/E2, scripted bear
  timeline alert->chase->flee->gone + present collect, Christmas-off
  calm, 60fps, 0 pageerrors).

## Round 12 (2026-12-22): polar bear encounter rewrite (user choreography)
- Trigger is now the bear being FULLY on screen (whole sprite inside
  the viewport, checked against the live camera rect) — no proximity
  radius. It turns and looks at you, red ! above its face, ~1.15s beat.
- Then it runs at you at 150px/s — a bit faster than your 128px/s
  run — with a realistic 4-leg gallop (stride tied to ground covered,
  body pitch/bob, snow spray). NO loses-interest, NO timeout, NO
  escape ending: the chase always resolves through Santa.
- When it gets very close (<105px), Santa swoops in BETWEEN bear and
  player and STOPS there facing the bear (bells + ho-ho, top-centre
  text); the bear skids to a halt, stares, then gallops away out of
  sight and disappears (absent 90s, respawns in Aurora Peaks region,
  150s cooldown).
- Santa drops 3 sparkling presents near you, waves, leaves.
  Christmas only; Christmas off = calm bear. frosthaven.js v15.
  Proof: verify/r12-bear.js ALL PASS (partially off-screen = no
  trigger, full-on-screen look + flip, measured chase 150px/s = 1.17x
  player run, Santa between-geometry t=0.50, flee -> gone, 3 presents,
  0 pageerrors) + shots r12-bear-look/chase, r12-santa-between,
  r12-bear-flee, r12-presents.

## Round 13 (2026-12-22): no bear-encounter text + realistic ho-ho
- User: "No text like that" — ALL text banners removed from the
  polar-bear encounter (look/chase/Santa-between/flee/presents/wave).
  Pure visual cinematic: red !, gallop, Santa between, presents,
  bells/ho-ho sound. Other Frosthaven banners (Santa flyby + arrow,
  quests, activities) unchanged.
- User: ho-ho-ho still sounded Mario/NES. Rebuilt as a realistic
  human voice: procedural glottal-pulse source (deep F0 132->86Hz,
  jitter/shimmer) through /o/ formant resonators + chest resonance,
  breathy "h" aspiration, belly-shake wobble, warm lowpass — no
  oscillator/chiptune character. Applies to flyby, landing and bear
  rescue. Demo: music/santa-hoho-realistic-demo.mp3 (bells + ho-ho).
  frosthaven.js v16.

## Round 14 (2026-12-22): animals as game graphics, not photo stickers
- User: animals looked like real-image stickers. ALL species redrawn
  code-drawn in E2 character style (tools/make-game-animals.py):
  chunky silhouette, dark outline, flat shading, big readable eye,
  contact shadow. Polar bear (walk + separate gallop frames for the
  encounter), white arctic fox (bushy-tail trot), white husky (red
  harness, curled tail), penguin (waddle, flipper sway) + chick,
  seal (inchworm bounce), reindeer (antlers, bell collar), snow hare
  (hop cycle, ear sweep), snowy owl (perch, wing flap + blink),
  robin (hop/flap), whale tail (sway + splash). Husky sled team and
  Santa's sleigh (game-style reindeer + Santa) redrawn to match.
- 4-frame cycles, leg motion tied to ground covered, facing flips,
  depth sorting unchanged; owl/robin/whale animate in place.
  Bear encounter choreography unchanged (gallop frames while
  charging/fleeing). frosthaven.js v17, assets v13.
- Proof: verify/r14-animals.js ALL PASS (60 animal assets decode,
  every species on screen beside player, 59fps, 0 pageerrors) +
  r13 bear test ALL PASS + contact sheet
  assets-final/sprites/anim/game-animals-contact-sheet.png.

## Round 15 (2026-12-22): animals + Santa more realistic (painted)
- User: newly created things more realistic, including Santa.
  Painted-realism pass in tools/make-game-animals.py finish():
  warm key-light gradient + cool ambient-occlusion falloff,
  thousands of fur/feather strand strokes clipped to each
  silhouette, rim light on the lit edge, softened outline,
  saturation/sharpen. Detailed amber-iris eyes with specular +
  bounce light, cartoon blush removed. Bear chest fur tufts,
  fox tail strands + cheek ruff.
- Santa detailed: flowing beard strands, rosy cheek/nose, white
  eyebrow, fur-trim puffs (hat brim + coat), gift boxes in the
  sack, gold scroll detail on sleigh, harness bells on reins.
  Husky sled team + reindeer get the same painted pass.
- Still animated game sprites (4-frame cycles, gallop, facing,
  encounter choreography unchanged) — not photo stickers.
  Assets v14. Proof: r14 animals ALL PASS (59fps, 0 pageerrors),
  r13 bear ALL PASS, contact sheet regenerated.

## Round 16 (2026-12-22): animals + Santa STRONG realistic redraw
- User confirmed "yes more realistic" — round-15 texture pass was too
  subtle. All species redrawn from scratch in
  tools/make-realistic-animals.py with anatomical proportions:
  polar bear (long neck/muzzle, shoulder hump, muscular jointed legs,
  paws+claws; walk + gallop), white fox (slender, huge flowing tail),
  husky (dog anatomy, curled plume tail, harness), penguin + chick,
  seal (sleek, wet sheen, whiskers), reindeer (deer anatomy, branching
  antlers, hooves), hare, owl (facial disc, talons), robin, whale tail.
- Painted multi-tone gradient shading, directional fur/feather
  strands, rim/key light, small realistic eyes, NO cartoon outline,
  NO photo cutout/halo. Higher-res canvases (~1.5x shipped).
- Santa: realistic painted man (face, rosy nose/cheeks, flowing
  layered beard, fur suit + belt/boots), detailed sleigh (curved body,
  gold trim/runner), gift sack, reindeer team with harness bells.
- Scale: bear 70px (bigger than player), reindeer 64, husky 48, fox 44.
  Animation/encounter choreography unchanged. Assets v15,
  frosthaven.js v18. Before/after: verify/shots/r16-before-after.png.

## Round 17 (2026-12-22): narrow fixes bundle
- Aurora Grand Lodge ONLY: solid rect widened to painted east-wing/porch
  roofs + lodge-only diamond strips; roof unreachable from all sides,
  surroundings/red-carpet doorstep/path unchanged, door enter + Exit OK.
- Town pond bridge: pond/cliff LAKE tiles + no-swim zone; crossing only
  via bridge deck corridor; banks/stalls open.
- Lighthouse west-coast snow plateau land (was swimming on land); sea
  west/south still swim. Lamp top redrawn crisp (dome/snow/finial/panes/
  railing), glow shrunk, beam origin at lamp.
- Igloo Home + Aurora Research Station door/prompt anchors moved to
  building front centre; kennel fence gate gap at igloo front.
- Research snowmobile is a real drivable vehicle (frostmobile, driver +
  passenger, net sync via cars): land/snow/ice only, stops at water.
- Penguins/seals flee player within home shore; seals flee to water;
  calm waypoint return after. frosthaven.js v19.

## Round 20 (2026-12-22): deck side-entry guard + Carol full portion v2
- Bridge/dock entry only from path ends: transition guard (no new
  solids) on harbour dock, penguin dock, lake dock, town covered
  bridge, town pond bridge (+ stall landing). Side climb from
  water/ice/bank blocked on foot, skating and land vehicles; deck
  walking and gate entry/exit open; elsewhere untouched.
- Carol of the Bells reworked into a true full portion with distinct
  parts (user: was "like a loop, just a single piece"): 0:00 ostinato
  intro, 0:18 sung verse melody (ostinato out), 0:36 verse octave up,
  0:54 Bb-major lyrical middle (no ostinato), 1:12 return, 1:30 build,
  1:48 climax, 2:06 climax 2, 2:24 breakdown melody, 2:42 outro ->
  loop. 180s, rotation unchanged. frosthaven.js v22, assets v16.
- Lighthouse top at painted tower width, muted glass (was small
  cartoon hat); NW sky plateau blocked, door approach open.
- Interiors: EXIT door visual removed; exit text + down arrow +
  named Exit button only, trigger unchanged.
- Both glass igloos show Enter prompt at entrance (prompt radius
  24->48px for frost doors + south dome spot); both enter.
- Chairlift completed end-to-end: proper entrance + summit stations
  (boarding/unload platform, operator hut, queue rails, roof, sign,
  lamps), ONE continuous rope looping around both bullwheels (no
  disconnected ends), ambient chairs circulate around both
  bullwheels through the stations, tower sheave trains (3 wheels
  per cable, rope rests on them). Ride unchanged.
- Hot spring fenced deck: enter only via SW gate stairs; north/
  east/south fence perimeter blocks over-fence entry; inside free.
- Polar bear: chase speed UNCHANGED 150px/s (user: no change).
  Christmas ON: Santa rescue as before. Christmas OFF: bear mostly
  absent (hidden; first spawn roll after 4-8 min on island, 25%
  roll every 2 min; after a kill next appearance 8-12 min later),
  and no Santa: bear catches player -> knockdown, screen fades to
  black, respawn at left-side ferry bridge (harbour dock stand
  2470,6230), controls restored, bear resets with cooldown.

## Round 21 (chairlift seated rider)
- Chairlift rider now SITS on the chair (user: "make him sit on it,
  not stand on it"): butt on seat bench, torso upright against
  backrest, thighs forward, shins hanging to boots on the footrest,
  arms/mittens resting at the safety bar (bar drawn in front),
  scarf/beanie, player's own avatar head. Chair + rider sway/bob
  together around the cable grip; boarding lowers him onto the seat,
  unloading raises him. game.js suppresses the standing sprite while
  E2Frost.chairliftRiding(). frosthaven.js v23, game.js v214.

## Round 22 (surroundings sea + pinewood bridge side-entry)
- Sea on ALL sides: painted ground used to end abruptly at the
  region rect against flat blue ocean tiles with a hard line (user
  screenshot, east edge). Now E2Frost.drawSea (hook in game.js after
  grounds, under entities) draws a superellipse distance-field sea
  texture around the whole island: transparent over island/shore
  painting, opaque cold teal just off shore (covers every
  region-edge seam), colour+alpha blending smoothly out to the
  normal blue sea — no lines/seams anywhere. Ice floes + wave
  sparkles thin out with distance. Swimming across the edge works
  both ways (ocean tiles both sides). frosthaven.js v24, game.js v215.
- Pinewood bridge added to the deck side-entry guard (was the one
  bridge still side-enterable from the frozen river): enter/exit
  only at both path ends (SW 4345,6065 / NE 4475,5980), deck
  walkable, no body blocks anywhere else. Other bridges/docks
  already guarded (harbour/penguin/lake docks, covered + pond
  bridges, hot-spring fence).

## Round 23 (pond bridge sides + surroundings + lighthouse top + bakery gap)
- Town pond bridge: centreline was ~85px west of painted planks (in the
  river), so side entry never crossed the guard boundary, and a mid
  "stall landing" gate allowed entry. Centreline moved onto planks
  (3120,4920)-(3460,5170), mid gate removed: enter/exit ONLY at NW/SE
  path ends, both sides blocked, deck drop-off blocked. Covered-bridge
  rect deck (same bridge, covered river/cliff) removed.
- Gate rule for ALL bridges/docks: crossing allowed only when outside
  point is beyond gate plane in outward path direction (side entry near
  a path end blocked too). Audit: harbour/penguin/lake docks, pinewood
  + pond bridges 0 side entries allowed; gates keyboard-verified open.
- Unnecessary blocks near pond removed/shrunk: covered-bridge house
  east margin, river rocks, dock crates east, barrels by striped stall,
  pinewood bridge rocks (sealed SW entrance). Frozen ice around market
  stalls/banks + east-bank shore path walkable; channel east of south
  stall stays water (pond crossing bridge-only). No other blocks added.
- Lighthouse top simplified (user: tower is a bit tilted, top looked bad
  with many changes): clean gallery + warm glass + slate dome + one snow
  cap + finial, rotated 0.062 rad to match tower lean, fewer details.
- Bakery/cottage gap: roof triangles in gap blocked (player stood on
  cottage roof between bakery and cottage); paths + bakery door open.
- frosthaven.js v25. Verify: verify/r23-pond-bridge.js ALL PASS.

## Round 24 (lighthouse top FINAL: painted sprite, no drawn cap)
- User: drawn cap still looked the same flat cartoon dome/yellow band.
  Removed ALL drawn cap shapes. Lamp top is now the original painted
  lighthouse sprite (sprite-lighthouse asset) cropped to dome+glass+
  gallery (src x82..212 y2..140), drawn 90x76 world px over the panel
  tower, rotated 0.035 rad with the tower lean, glass centre on LAMP
  (1897,4495) so beam origin unchanged. No asset repack needed.
- frosthaven.js v26. Verify: verify/r24-lighthouse.js ALL PASS (door
  enter/exit, NW/above blocked, approaches, 0 pageerrors); before/after
  verify/shots/r24-lighthouse-before-after.png.

## Round 25 (snowball fight real throwing + lighthouse terrace swim + wiggle-free)
- Snowball arena is now a real fight, permanent (Christmas on or off):
  Noor & Elias play there ALL the time (ambient wind-ups, arcing
  snowballs at each other, dodges, splats) so the place is
  recognisable; approaching shows a top-centre join hint. Press E at
  the arena prompt to join (30s match): E/F or the on-screen Throw
  button throws visible arcing snowballs (auto-aim nearest person
  around, 0.42s cooldown, 6 ammo + reload), NPCs dodge ~1/3, hits
  splat + score. NPCs (kids + people around) wind up visibly and
  throw back at the player with lead + inaccuracy (moving dodges);
  player hits splat + their score. Top-centre score/ammo/time HUD.
  Leaving the arena (>470px) ends the match; the duo keeps playing.
- Lighthouse terrace swim fixed: round-20 NW sky ellipse overlapped
  the painted keeper terrace/stairs top (head-only swimming below the
  lighthouse). Terrace carved to ROCK, stairs to SNOW (walk full-body),
  ellipse shrunk north, sea west still swims. NW sky plateau now has a
  real solid (LAKE+no-swim was walkable from the terrace).
- Wiggle-free actually frees: freeSpot returned the same spot when its
  corners were clear even though every move was blocked (banner
  showed, player stayed stuck). Wiggle search now requires a
  not-blocked spot with real exits, strongly preferring dry land,
  radius up to 420 (game.js v216).
- frosthaven.js v27, game.js v216. Verify: verify/r25-snowball.js
  ALL PASS (ambient duo, join, player throw/hit, NPC throw/player
  hit, leave/resume, terrace/stairs ground, sea swim, wiggle trap ->
  land -> walk, NW plateau blocked, 0 pageerrors);
  verify/r24-lighthouse.js regression (NW-diagonal check now allows
  legit east-of-house ground).

## Round 26 (Santa + 3 reindeer realistic, gallop legs, spark trail)
- Santa sleigh redrawn bigger (264px flyby / 228px rescue): detailed
  painted Santa (face, white beard, fur suit, glove on reins), ornate
  gold-trim sleigh with prow curl + gift sack, and THREE reindeer
  (lead red-nose + two) in harness with bells — was 2, static.
- 4 gallop frames (tools/make-santa-team.py, sprite-santa-sleigh-f0..3):
  each reindeer offset phase, legs visibly moving at 7fps while flying/
  landing/departing/rescue-swoop; frame 0 when stopped/landed (brake).
- Gold spark + snow-dust trail emitted behind the sleigh while moving
  (flyby, lake landing approach, depart, bear-rescue swoop), fading
  particles, both directions.
- frosthaven.js v28, assets v17. Verify: verify/r26-santa.js ALL PASS
  (frames cycle 0-3, spark trail >75 particles, east+west flyby,
  0 pageerrors); r13 bear encounter regression ALL PASS.
  Contact sheet: assets-final/sprites/anim/santa-team-contact-sheet.png;
  in-game: verify/shots/r26-santa-flyby.png.

## Round 27 (body blocks returned — cause + fix)
- User: "Now there is many body blocks now, what made it appear again".
  Cause: the round-20/22/23 bridge/dock side-entry guard zones were
  huge rects/polys covering shore/yard LAND (harbour 300x210, penguin
  260x170, lake 220x120, hot spring poly ~530x320 cutting through the
  glass-igloo deck + south yard). Crossing their invisible boundary
  anywhere except one gate was blocked, so whole surroundings felt
  walled; round 23's strict outward-plane gate rule also snagged
  diagonal gate approaches. Not duplicated solids (install is
  once-only; audit 462 rects before).
- Fix: zones hug the actual deck/fence (harbour 280x170, penguin
  240x140, hot-spring east/south pulled to fence line); harbour +
  penguin docks are landOk — shore land <-> dock is normal walking,
  only climbing from WATER is blocked; gates accept any approach
  within radius (radii tightened on short bridges so mid-side entry
  stays blocked). Bridges + hot-spring fence remain strict
  (side blocked, path ends / SW gate only), roofs/buildings unchanged.
  Generic prop solids shrunk 70%x62% -> 60%x55% base (squeeze past);
  boat hulls enlarged (rowing boat was walkable-into).
- Audit before/after: solids 462 -> 457 rects, solid area
  1,209,684 -> 1,200,562 px2, walkable land samples 35,618 ->
  35,654, BFS ~100%, path centrelines 1/948 blocked (unchanged).
  verify/r27-bodyblocks.js ALL PASS (16 checks: hotel yard, glass
  side, harbour/penguin/lake shores, town/igloo/pinewood roads open;
  pond side blocked + crossing open, harbour water-climb blocked +
  gate open, hot-spring fence blocked + SW gate open, lodge roof
  blocked, 0 pageerrors). frosthaven.js v29.

## Round 28 (lake dock path entry + every gate audited)
- User screenshot: body-blocked entering the Mirror Lake dock from the
  stone path ("you didn't fixed it all"). Cause: the west gate was
  centred (5252,6055,r50) north of the painted path (y~6080-6110),
  and the signpost/barrel/pine solids sat in the entrance corridor
  (no PATHS centreline for the dock approach), so the path east hit
  an invisible wall at the planks.
- Fix: lake dock stone-path centreline added ([5080,6105]->[5400,6055],
  corridor-clips the entrance solids); west gate moved onto the
  painted SW entrance (5248,6070,r85), east gate (5448,6042,r62).
  Mid-side north/south crossings stay blocked.
- Audit found harbour/penguin south side entry/exit open: round 27's
  landOk (any land tile) also opened water sides where tiles are
  carved land. Now landEdge:'n' only — north shore land <-> dock is
  normal walking, south/west sides blocked, east gate open.
- verify/r28-gates.js ALL PASS (36 keyboard checks, 0 pageerrors):
  lake/harbour/penguin docks, pinewood + pond bridges, hot-spring
  fence — every gate enter+exit open, every side blocked, open
  ground samples (lake shore, hotel yard, town road) unblocked.
  frosthaven.js v30.

## Round 29 (every entrance audited + Rousseau-style Carol)
- User: can't enter pinewood bridge + "please fix issues like this".
  Cause: segment-bridge gate circles (r46) were smaller than the deck
  capsule (halfwidth 48), so straight east/west/north path approaches
  crossed the capsule arc outside the gate and body-blocked at the
  bridge mouth. Fix: segment decks use an end-zone rule (crossing in
  the first/last 14% of the centreline = painted path entrance, any
  angle; mid-side rail blocked), capsules hug painted deck width
  (pinewood 48->36, pond 40->30 — the pond capsule also overlapped
  Noor's cottage yard, an invisible wall south of her door).
- Island-wide entrance audit (verify/r29-entrances.js, keyboard only,
  every entrance walked from painted path 100px+): all bridge/dock
  gates enter+exit, sides blocked; all 13 building doors enter from
  140px south + exit south inside (Ana via east-of-stalls path);
  hot-spring gate/fence; chairlift both stations ride; ferry stand
  via dock path (prompt); snowball arena join; skate equip+glide.
  Snags fixed: bakery barrels+lamp in door corridor and glass-igloo-
  south planter sealing its door column (painted door-approach PATHS
  centrelines corridor-clip those props only); fishing-boat hull
  solid reached onto the harbour dock planks blocking the ferry path
  (boat hull width 0.88->0.60 of authored rect).
- Carol of the Bells: user asked for the Rousseau piano-cover version
  and uploaded the MP3. The recording is NOT embedded/published
  (copyrighted performance). It was analysed locally as reference:
  3:27 total, music 0:03-2:55 + quiet reprise 3:10-3:24, tempo
  ~160 quarter, G minor, dynamics soft intro (-30dB RMS) -> build
  0:40 -> strong 1:05 -> climax 1:40-2:20 (-14dB) -> drop -> quiet
  reprise. Our Carol is an original synthesis in the theme/NES
  pattern following that structure/dynamics: soft mysterious
  ostinato intro (0:00, -24.9dB), flowing arpeggios + verse (0:18),
  verse octave (0:36), lyrical middle (0:54), build with virtuoso
  runs (1:12-1:30), powerful climax octave chords (1:48-2:24,
  -13.6dB), breakdown (2:24), quiet outro reprise (2:42). 180s,
  rotation/crossfade unchanged. Carol melody public domain; no
  recording/sample. Demo: music/nes-frosthaven-carol.mp3.
  frosthaven.js v31, assets v18.

## Round 30 — Carol close transcription
User: previous Carol sounded like a different song; chose close synthesis of
the provided Rousseau MP3. Reference analysed locally (not embedded/sampled):
music ~0:05-2:50 + quiet reprise 3:10-3:24, ~162bpm 3/4, G-minor ostinato
Bb-A-Bb-G throughout (old invented verse/major-middle removed), bass
G-F-Eb-D, build 0:40, strong 1:05, semitone lift to Ab minor ~1:44,
climax to ~2:45, diminuendo, quiet G-major reprise. New 195.6s synthesis
(music/render-carol-close.py) follows those notes/timings/dynamics,
piano-forward + NES theme pattern. Original synthesis, no recording/sample;
Carol melody public domain. frosthaven.js v32, assets v19.

## Round 31 — main sync (2026-12-23)
Merged latest main `0022d13` (PR #10, commit `fbb895c` "Align playable
Euroville with the illustrated map and connect shops, stations and ferry
routes") into `jishal-frosthaven-island`. Main changed only
`euroville.js` (new aligned Euroville, taken wholesale — branch copy was
unchanged from base), `game.js` and `index.html`. Conflicts (minimap pins/
nav/pointer, script versions, tile-pass order) resolved keeping main's
Euroville alignment, shop labels, map nav (All/E2/Euroville + Frosthaven),
clickable pins and terrain, with all Frosthaven hooks, northern minimap
band and display transform preserved. Frosthaven `mapXY/mapInv` Euroville
threshold updated 6992 -> 6624 to match main's EV_X0. Versions:
euroville.js v31, game.js v217, frosthaven.js v33.
Carol reverted (user, 2026-12-23) to the pre-Rousseau 180s full-portion
loop/rotation version (round 20 render, `music/render-xmas-zones.py`);
assets v20. Rotation Carol (180s) <-> Last Christmas unchanged.

## Round 32 — clean PR branch (2026-12-23)
PR #11 (jishal-frosthaven-island) showed merge conflicts: main PR #10 had
been applied to that branch as edits, not a merge, and the connector cannot
create merge commits. This tree is the same merged result (Frosthaven +
PR #10 Euroville alignment/map nav/clickable pins, verified r31 ALL PASS)
rebased as snapshot commits onto latest main (0022d13) on a clean branch,
so the PR merges cleanly. No gameplay changes in this round.
