# Euroville Rebuild & Cleanup Plan (E2-Native + High-Res Sprites)

> **Purpose:** This document is a complete, self-contained engineering & art plan to rebuild **Euroville** so it looks, plays, and feels as clean as **E2 Island**—with **high-resolution, crisp landmark/shop sprites**, unified terrain, smooth walking/driving, and accurate NPCs. It includes **checkbox tracking** and a **Handoff Log** so any developer or AI can pick up from any step without losing context.


---

## 0. Current architecture (2026-12-21 tile-terrain rebuild — supersedes the painted-panel phases below)

Euroville now works exactly like E2 Island: **one tile terrain is the single
source of truth**. The painted master image, the 28 painted band panels, and
their 3,516 invisible wall rects are gone. What you see is what you walk on:
water is water, buildings are solid sprites with real doors, and nothing
blocks you invisibly.

* **Terrain**: a 471×232-tile grid (16px tiles, origin world px 6880,224,
  covering x 6880..14416, y 224..3936) embedded in `euroville.js` as an RLE
  blob (`TERRAIN_RLE`, ~27k base64 chars). `E2Euro.setMap(M)` stamps it into
  the map tiles before `art.js` sees the map, and only ever writes tiles
  tx>=430, so E2 Island tiles are byte-identical. Classes: ocean, shallow,
  lake, sand, grass, forest, path, rock, snow (Alps snowfield, Lake Geneva,
  Venice canals, Riviera beaches all included).
* **Rendering**: `art.js` draws Euroville chunks (512px, 2x) with fully
  procedural painterly textures generated in code for all nine classes — no
  band-image crops. Water has two animation frames with foam edges where it
  meets land.
* **Buildings**: 124 solid sprites — the 56 painted landmarks/shops
  (landmarks at S=2.25, shops at S=3.0, phonebox S=3.2), the Greek white
  house, and 67 residential houses in grouped town rows. 52 are enterable
  with real interiors. Solids follow the sprite body (shops x6-94%/y48-98%,
  towers base 45-60%/y70-98%, wide landmarks x8-92%/y55-98%, houses
  x4-96%/y55-99%); Brandenburg Gate, Tower Bridge and the tunnel have pillar
  solids with a passable arch/gap.
* **Roads**: A*-routed 3-tile PATH network between 28 town nodes plus a
  doorstep spur to every building, so every door is reachable on foot from
  the ferry without swimming (BFS-verified).
* **Train**: Euro Express runs a node-and-waypoint polyline
  (`LOOP_POINTS`) stopping at town plazas, with a PATH rail bed (bridges
  over canals/ponds) and viaduct sprites at water crossings. The minimap
  rail uses the same points.
* **Minimap**: E2 Island pixels in `map.webp` are untouched. Euroville is
  drawn as a tile overlay into the `#mapRail` canvas over the Euroville
  rect only, with correct constants (EV_DY=0) so pins, the player dot and
  teleport clicks line up.
* **Trees**: ~640 trees/pines and ~70 palms planted deterministically from
  FOREST/SAND tiles at install (seeded hash, spacing, clear of buildings,
  roads, plazas and the rail line), each with a small base solid.
* **E2 safety**: `world.js`/`art.js`/`game.js`/`index.html` are based on
  `main`, not the old branch, so later E2 fixes are kept. The only
  `world.js` change vs main is deleting the `euromaster` scene. E2 data is
  hash-verified unchanged by Euroville install (allowlist: ferry dock, gate
  sign, monster trucks, jet skis).

### Regenerating the terrain

```
python3 tools/euroville-terrain.py            # regenerate + patch euroville.js
python3 tools/euroville-terrain.py --check    # verify only, write nothing
python3 tools/euroville-terrain.py --json out.json   # dump the grid
```

The generator reads building/house/NPC placements back out of
`euroville.js` (it runs `install()` under Node), so footprints and
doorsteps always stay in sync — move a building, rerun the generator, done.
It refuses to write if any town, door, townsfolk or critter is unreachable
on foot from the ferry. After regenerating, bump `euroville.js?v=` in
`index.html`.

### Verification (2026-12-21, automated harness, 61 checks, all passing)

| Check | Result |
| :--- | :--- |
| Buildings / enterable / folk / critters | 124 / 52 / 17 / 9 |
| Walls | 6 total, all E2 Island, zero in Euroville |
| E2 data hash before/after install | identical (allowlisted additions only) |
| `setMap` writes | only tx>=430; west tiles hash-identical |
| BFS from ferry stand | 79,731 tiles; all 28 towns, 124 doorsteps, folk/critter homes, train stops reached |
| Doors | every foot+doorstep on land, doorstep/exit clear of solids |
| Spots / props / vehicles | standable / on land (gondolas+boats on water) / correct terrain, none in solids |
| Train track sampling (8px) | 0 / 2,208 samples on water |
| Building sprite overlaps >8px | 0 |
| Painted-panel references in shipped files | 0 |
| Generator determinism | rerun produces byte-identical `euroville.js` |
| Syntax | `node --check` clean on all shipped JS |

Still to do by a human: browser playtest (ferry crossing, train loop,
interiors, missions) — automated checks cannot feel the game. The minimap
overlay means `map.webp` no longer needs regenerating for Euroville; its
Euroville region is covered by the tile overlay.

---

## 1. Current Diagnosis (historical, pre-2026-12-21) (Verified Baseline)

* **Region Bounds in `map.json`**: `920 × 432` tiles (`14,720 × 6,912` px at 16 px/tile). Euroville occupies roughly `tx 414..862`, `ty 22..246` (`x: 6624..13792`, `y: 352..3936`).
* **Root Causes of Current Issues**:
  1. **Three conflicting layers stacked**: `map.json` tiles + `euromaster` mask (`game.js`), **28 giant `1440×480` painted band props** (`euro-*-band.webp`, `euro-gap-*-band.webp`, `euro-harbortown.webp`) with **3,448 fragmented `16×16` `WALLS` rects**, and **52 standalone `BUILDINGS`**.
  2. **Invisible/broken collision**: The 3,448 `16×16` `WALLS` rects block normal walking; 5 bands (`harbortown`, `provenceband`, `italyband`, `parisband`, `londonband`) are off the `1440×480` grid, creating seams; `game.js` `BOX` only restores tiles for 14 of the 28 bands.
  3. **Buildings on top of painted bands / wrong regions**: 42 of 52 Euroville buildings sit inside painted bands (e.g., `euro-bigben` inside `harbortown`, `euro-shop-currywurst` inside `pisaband`, `euro-shop-ski`/`fondue`/`chocolate` inside `castlewband`); 3 buildings (`euro-pier-beach`, `euro-viaduct-2`, `euro-harbour-house`) sit on water/sand tiles (`tile <= 2`).
  4. **`euro-fill.js` is completely off-map**: Generated at `y: 4000..6904` (in the southern ocean below Euroville). **All 26 townsfolk NPCs** and **all 21 critters** spawn in water/out-of-bounds (`euro-daan`, `euro-chiara`, `euro-rosa2` even have unshifted coords near `(0,0)`). `euroville.js` lines 877–878 also check `n.x || 0` instead of `n.home[0]`, so `inPaint()` never filters anything.
* **What Is Intact & Worth Keeping**:
  * All **high-resolution `.webp` landmark & shop sprites** (`euro-eiffel.webp`, `euro-bigben.webp`, `euro-towerbridge.webp`, `euro-colosseum.webp`, `euro-pantheon.webp`, `euro-pisa.webp`, `euro-brandenburg.webp`, `euro-observatory.webp`, `euro-lighthouse.webp`, `euro-windmill.webp`, `euro-castle-west.webp`, `euro-villa.webp`, `euro-chalet.webp`, `euro-tunnel.webp`, `euro-viaduct.webp`, `euro-pier.webp`, `euro-harbortown.webp` / `euro-shop-*.webp`).
  * All **13 enterable interior `ROOMS`** (`eiffel`, `eiffel-top`, `colosseum`, `bigben`, `sagradain`, `pantheon`, `pisain`, `euroobs`, `eurocastle`, `chaletin`, `harborhouse`, `bikeshop`, `teashopin`) + `quarters`.
  * **Ferry** (`FERRY_E2` ↔ `FERRY_EURO`), **Euro Express** train loop (`LOOP`), and **Euroville Tour** missions (`EURO_MISSIONS` in `game.js`).

---

## 2. Best Approach & Visual Method

**Use the E2 Island Architecture + High-Resolution Individual Sprites:**
1. **Single Unified Terrain (`map.json`)**: Replace the messy band/mask patchwork with clean, hand-shaped `16×16` biome tiles (`OCEAN`, `SHALLOW`, `SAND`, `GRASS`, `FOREST`, `PATH`, `ROCK`, `SNOW`)—just like E2 Island.
2. **High-Resolution Crisp Sprites (`S = 2.25` scale)**:
   * Keep and showcase the high-res painted building/landmark/shop `.webp` assets as `BUILDINGS` (with `imageSmoothingEnabled = true` when downscaling `2.25×` art so details stay crisp and anti-aliased rather than crunchy).
   * Retire the `1440×480` full-ground `*-band.webp` / `gap*` props and their 3,448 `WALLS` rects.
   * For any landmark that currently uses `clear1.webp` (like `euro-sagrada`), restore its real high-res sprite (`euro-sagrada.webp` — already in the repo!).
3. **Clean Ground Overlays (`DECALS`) & `WALKABLE` Docks**:
   * Use `cobble`, `plaza`, `farmland`, `wheat`, `lavender`, `tulips`, `vineyard`, and `dock` decals to frame towns, plazas, and countryside—connecting every city by clear `PATH` / `cobble` roads.
4. **Clean `solids` & `door` Hitboxes**:
   * Every building gets one clean rectangular `solids` footprint at its base and a reachable `door` on a paved `plaza`/`cobble` tile.

---

## 3. Target Euroville Layout (Regional Zones)

All coordinates in `x: 6624..13792`, `y: 352..3936`:

| Region | Approx. Center `(x, y)` | Biome / Terrain | Key Landmarks & Shops |
| :--- | :--- | :--- | :--- |
| **North / Alps & Station** | `7844, 1264` → `10676, 438` | `GRASS` → `FOREST` → `ROCK`/`SNOW` | `euro-station`, `euro-alps`, `euro-alpine-village` (`euro-chalet-1`, `euro-shop-ski`, `euro-shop-fondue`, `euro-shop-chocolate`), `euro-tunnel-1`, `euro-black-forest` |
| **Northwest / Dutch Coast** | `8058, 1140` | `GRASS` + Tulip `DECALS` + `SAND` | 4× `euro-windmill`, `euro-shop-cheese`, `euro-shop-bikes` |
| **West / London & Harbour** | `7514, 1784` → `8344, 1664` | `SAND` quay + `GRASS` + `cobble` | `FERRY_EURO` dock, `euro-harbour-house`, `euro-bigben`, `euro-towerbridge`, `euro-shop-pub`, `euro-shop-teashop`, `euro-prop-phonebox` |
| **Southwest / Paris & Provence** | `7228, 2708` → `8774, 2574` | `GRASS` + `plaza`/`cobble` + Lavender | `euro-eiffel`, `euro-shop-librairie`, `euro-shop-boulangerie`, `euro-shop-boutique`, `euro-shop-crepe`, `euro-shop-cafe-paris`, `euro-provence-villa`, `euro-shop-lavender` |
| **South-West Coast / Barcelona** | `7566, 3280` | `SAND` beach + `plaza` | `euro-sagrada` (using `euro-sagrada.webp`), `euro-shop-tapas`, `euro-shop-mercado` |
| **Central / Castles & Geneva** | `9236, 1440` → `11186, 1898` | `GRASS` + `LAKE` (Lake Geneva) | `euro-castle-w`, `euro-castle-e`, Lake Geneva sailboats, `euro-shop-lakeside` |
| **East / Berlin & Observatory** | `11928, 1499` → `12116, 953` | `GRASS` + `ROCK` hill | `euro-brandenburg`, `euro-shop-bakery-de`, `euro-shop-currywurst`, `euro-shop-beergarden`, `euro-observatory` |
| **Far East / Greek Coast** | `13075, 1069` | `SAND` + `GRASS` | `euro-greek` (`euro-greek.webp`), `euro-house-greek`, `euro-shop-taverna`, `euro-shop-souvenir` |
| **South-Central / Italy** | `10208, 2861` → `12236, 1918` | `GRASS` + Vineyard `DECALS` | `euro-colosseum`, `euro-pantheon`, `euro-pisa`, `euro-villa-1`, `euro-shop-winery`, `euro-shop-gelateria`, `euro-shop-pizzeria`, `euro-shop-trattoria`, `euro-shop-masks` |
| **East Lagoon / Venice** | `13616, 2208` | `SHALLOW` canals + `GRASS` | `euro-venice` (`euro-venice.webp`), `euro-campanile`, `euro-house-venice*`, `euro-shop-glass`, gondolas |
| **South Coast / Riviera & Lighthouse** | `10208, 3578` → `14096, 3578` | `SAND` beaches + `OCEAN` | `euro-pier-beach`, beach umbrellas/towels, `euro-lighthouse` |

---

## 4. Phased Implementation & Tracking Checklist

### Phase 0: Safety & Baseline Backup
- [x] **0.1** Create a dedicated git branch (`jishal-euroville-rebuild`) from `main`.
- [ ] **0.2** Verify local server (`python -m http.server 8080`) boots cleanly with 0 console errors.

### Phase 1: Strip Conflicting Painted Bands & Broken Collision
- [x] **1.1** In `euroville.js`, remove all 28 `*-band` / `gap*` / `harbortown` / `berlinVineyardJoin` prop calls and all **3,448 `W.WALLS` rects** associated with them.
- [x] **1.2** In `game.js`, remove the `euromaster` / `BOX` tile-override block (lines ~215–255) so `map.json` tiles are the single source of truth for Euroville ground/water.
- [x] **1.3** In `euroville.js`, disable or remove the broken `euro-fill.js` (`y: 4000..6904`) injection until Phase 4 replaces/relocates it properly.
- [x] **1.4** Verify: Euroville loads with zero invisible walls and zero NPCs/decals in the southern ocean.

### Phase 2: Rebuild `map.json` Terrain & Connected Road Network
- [x] **2.1** Write a small Node/Python terrain script (in scratch/ or tools, not shipped) to shape `map.json` tiles in `tx 414..862, ty 22..246`:
  - Smooth `OCEAN` → `SHALLOW` → `SAND` coastlines around Euroville's perimeter and Venice canals / Lake Geneva.
  - Clean `GRASS` plains, `FOREST` groves (Black Forest, Pine Forest), and `ROCK`/`SNOW` Alps in the north.
  - Carve a continuous `PATH` road network connecting every region and train station.
- [x] **2.2** Verify `FERRY_EURO` dock (`7096, 1742`) and `FERRY_E2` dock (`4832, 1688`) sit cleanly on `SHALLOW`/`OCEAN` with `WALKABLE` pier rects so players never get stuck in water.
- [x] **2.3** Verify `LOOP` train path (2026-12-21: 0/2,208 track samples on water; see §0) (`Euro Express`) runs cleanly on land/bridges with no water clipping.

### Phase 3: Place High-Res Buildings, Shops, Decals & Interiors
- [x] **3.1** Place all landmarks (`BUILDINGS`) on dry `GRASS`/`PATH` tiles in their proper regions (moving `euro-bigben` to London, `euro-sagrada` using `euro-sagrada.webp`, `euro-greek` using `euro-greek.webp`, `euro-venice` + `euro-campanile`, `euro-station` using `euro-station.webp`, etc.).
- [x] **3.2** Place all regional `euro-shop-*.webp` buildings in their matching cities (e.g., `currywurst`/`beergarden`/`bakery-de` in Berlin; `ski`/`fondue`/`chocolate` in Alpine Village; `winery`/`gelateria`/`pizzeria`/`masks` in Italy/Venice).
- [x] **3.3** Add `DECALS` (`plaza`, `cobble`, `tulips`, `lavender`, `vineyard`, `wheat`, `farmland`, `dock`) under every town center and agricultural zone.
- [x] **3.4** Verify every enterable door (`openDoor(...)`) lands on walkable ground and exits back to the exact doorstep, and that 0 buildings sit on water (`tile <= 2`).

### Phase 4: Populate NPCs, Critters, Props & Interactive Spots
- [x] **4.1** Relocate the Euroville `TOWNSFOLK` (17 townsfolk including `euro-daan`, `euro-chiara`) onto valid town `plaza`/`cobble` streets inside `y: 352..3936`.
- [x] **4.2** Relocate the Euroville `CRITTERS` (9 critters including `Lulu` the llama) onto valid countryside/farm pastures inside `y: 352..3936`.
- [x] **4.3** Place clean, sparse `PROPS` (fountains, benches, lamps, trees, pines, palms, umbrellas, gondolas, sailboats) with accurate base `solids`.
- [x] **4.4** Verify `PLACES` and `SPOTS` (including the Euroville welcome board and `EURO_MISSIONS` triggers) match the new building/landmark coordinates.

### Phase 5: High-Resolution Rendering & World Map Sync
- [x] **5.1** Ensure `game.js` / `art.js` renders high-res `.webp` building sprites with crisp scaling (`imageSmoothingEnabled = true` where appropriate for downscaled `2.25×` painted sprites).
- [x] **5.2** Regenerate or update `map.webp` (2026-12-21: superseded — Euroville tile overlay on `#mapRail`, E2 pixels untouched; see §0) (or the Euroville region of `map.webp`) so the M-key world map accurately reflects the rebuilt coastline, roads, and cities, and verify `MAPN` pins in `game.js` line up.

### Phase 6: Final QA & Cache-Busting
- [x] **6.1** Bump `?v=` query strings in `index.html` for every modified `.js` and `.webp` file (per `UI-LAYER.md` rule 6).
- [x] **6.2** Run automated diagnostic checks:
  - 0 Euroville buildings on water (`tile <= 2`).
  - 0 townsfolk/critters on water or out of bounds.
  - 0 missing images or missing `ROOMS`.
- [ ] **6.3** Playtest end-to-end in browser: Ferry E2 → Euroville, Euro Express loop, walking every city, entering all 13 interiors, completing `EURO_MISSIONS`, and returning by ferry.

### Phase 7: Visual Polish & Layout Fixes (from Playtest)
- [x] **7.1** **Relocate the 6 Airfield Planes** (`euroville.js` lines `476–481`): Move the 6 parked planes (`sx + 50..sx + 340, sy + 50`) and `euro-airfield` out of the Station Plaza / Flower Shop (`euro-shop-flowers`) onto their own dedicated runway/apron west or south-west of the station.
- [x] **7.2** **De-crowd Station & Dutch Coast**: Separate `Z.station` (`7844, 1264`), the 4 windmills (`Z.dutch`), and the Dutch shops (`euro-shop-flowers`, `euro-shop-cheese`, `euro-shop-bikes`) so none of them overlap or crowd each other.
- [x] **7.3** **Fix `drawRail()` in `euroville.js` (lines `964–977`)**: Replace the flat 5px brown line (`#6a5a48`) cutting diagonally through plazas/buildings with proper sleeper-and-rail track styling (like E2 Island's `art.js` `drawRail`), and route the `LOOP` waypoints around buildings/plazas rather than straight through their centers.
- [x] **7.4** **Clean up Station Plaza, Tulips & Welcome Sign**: Align `plaza` and `tulips` `DECALS` cleanly with the station/Dutch street, stop diagonal `PATH` tiles from cutting under the plaza, and place `euroWaySign` (`7578, 1168`) beside the station/path entrance instead of floating in grass.
- [x] **7.5** **Full Euroville Overlap Sweep**: Run an automated bounding-box check across all 59 Euroville buildings, 45 boats/vehicles, props, and fountains to catch and fix any other overlaps across the rest of the continent.

---

## 5. Progress & Handoff Log

> **Instructions for any AI or developer:** After completing any task above, check off its `[ ]` → `[x]` and add a dated row below with what changed, files touched, and any `?v=` bumps made.

| Date | Phase / Step | Summary of Changes | Files Modified | Verified? |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-15 | Baseline Audit | Audited Euroville layers, `euro-fill.js` offset bug, 28 bands, 3,448 `WALLS`, and 42 overlapping buildings. Created this plan. | `EUROVILLE-REBUILD-PLAN.md` | Yes (read-only audit) |
| 2026-12-15 | Phases 0–4 & 6.1–6.2 | Created `jishal-euroville-rebuild` branch; stripped 28 painted bands, 3,448 `WALLS`, and dead `euromaster` code; rebuilt `map.json` Euroville terrain + connected `PATH` roads + Lake Geneva + Alps; restored high-res landmark/shop sprites (`euro-station`, `euro-sagrada`, `euro-venice`, `euro-campanile`, `euro-greek`, `euro-shop-cafe-paris`, `euro-shop-mercado`, `euro-shop-flowers`, `euro-harbour-house`); fixed boat positions; placed 17 townsfolk & 9 critters on dry land; bumped `?v=` in `index.html`. | `euroville.js`, `game.js`, `map.json`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (Node integrity check: 0 buildings on water, 0 boats on land, 0 NPCs/critters on water, 0 missing imgs/rooms). Browser playtest & `map.webp` sync pending. |
| 2026-12-15 | Phase 7 (All) | Moved 6 Airfield planes to dedicated runway (`7340..7680, 1510`); de-crowded Dutch windmills & shops, London shops & Tower Bridge, Alpine Village shops & West Castle, Venice Campanile, Berlin Beer Garden & Pisa, Greek shops & Temple; moved `euroWaySign` beside Station Plaza; upgraded `drawRail()` to E2-style ballast + sleepers + rails; bumped `euroville.js?v=26`. | `euroville.js`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (0 building overlaps, 0 vehicle overlaps, 0 prop overlaps). |
| 2026-12-15 | Phase 8 (Buildings & Interiors) | Upgraded all Euroville `bld()`, `baseSol()`, and `shop()` `solids` to full-body hitboxes (keeping arches/bridges/viaducts passable); added 8 new interiors (`eurovilla` using `room-villa.webp`, `eurostation`, `euromill`, `eurocafe`, `europub`, `eurobakery`, `eurowinery`, `eurolibrairie`); wired `openDoor()` across 51/59 Euroville buildings (reusing themed interiors cleanly); bumped `euroville.js?v=27`. | `euroville.js`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (51/59 enterable, 0 thin solids, 0 missing rooms/imgs/NPCs). |
| 2026-12-15 | Phase 1–5 (Lake & Terrain Fix) | Fixed `euromaster` in `W.SCENES` (`world.js`) wiping all Euroville `LAKE`/`OCEAN`/`SHALLOW`/`ROCK`/`SNOW` tiles to `GRASS` in `game.js` (`setup()`), carved Venice Grand Canal & closed 3 inland water gaps in `map.json`, moved `farmland` decal & `Venice Scooter` out of water in `euroville.js`, fixed `clearEuroChunks()` key decoding in `art.js`, and bumped `map.json?v=2`, `art.js?v=74`, `euroville.js?v=33`, `game.js?v=207` in `index.html`. | `game.js`, `art.js`, `euroville.js`, `map.json`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (Node verified 886 Euroville `LAKE` tiles, Lake Geneva & Venice Canal intact, all boats/vehicles/buildings on valid tiles). |
| 2026-12-15 | Phase 5.2 (Pisa, North Snow & `map.webp` Sync) | Moved Leaning Tower (`Z.pisa`) onto Pisa plaza (`[11704, 2190]`) & added dedicated `euro-pisa` map pin; added Black Forest / North Alps plateau in `rebuild_euro_terrain.js` (`map.json`) so `black_forest` (`10676, 438`) is solid land; regenerated `map.webp` (`3680×1728`) from current world data, set `EV_DY = 0` in `game.js`, and bumped `map.webp?v=19`, `map.json?v=3`, `euroville.js?v=34`, `game.js?v=208` in `index.html`. | `euroville.js`, `game.js`, `map.json`, `map.webp`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (`node -c` passed; `map.webp` visually verified clean with snow, lakes, Pisa, and clear ocean south of Euroville). |
| 2026-12-15 | Phase 9 (Full Painted Restore) | Restored all 29 original high-resolution painted panels (`euro-*-band.webp`, `euro-harbortown.webp`) as a cached 512px ground layer (`E2Euro.drawGround`) so every old town, field and the cold Alps are back at 1:1 resolution; painted gaps between panels are filled with mirror-tiled sharp countryside (`gap-southern-plains` / `gap-east-vineyards`) instead of the blurry master; removed the sky strips from the two interior gap panels. Restored the old `map.json` terrain (roads, lakes, snow, coast) for Euroville. Kept all 56 high-res buildings and all 51 enterable interiors; moved Big Ben, Tower Bridge and Pisa onto their painted spots on dry land, moved London shops/phone boxes/scooter/Nigel onto the London street, moved Berlin shops onto the Berlin street, moved Café Lac to the Geneva south shore, and moved 3 boats onto real water. No painted-band walls restored (0 invisible walls). Bumped `map.json?v=4`, `euroville.js?v=39`, `game.js?v=212`, `map.webp?v=21`. | `euroville.js`, `game.js`, `map.json`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (Node audit: 0 missing images/rooms, 0 building overlaps >400px2, only the beach pier on water, 0 NPCs/critters on water; browser screenshots of Station, Harbour Town, London, Paris, Pisa, Rome, Venice, Barcelona, Greek, Alpine Village). |
| 2026-12-15 | Phase 9.1 (Solid Painted Towns, Seamless Ground) | Restored all 3,448 original painted-building wall colliders from `main` (3,541 after splitting around doors), so painted houses, towers and quays are solid; added automatic openings at every enterable door front, every look spot, every place marker, townsfolk/critter homes, the Black Forest courtyard and the Harbour Town airfield so nothing is sealed. Wall decals are no longer sent to the terrain canvas (`game.js`), keeping colliders invisible. Put the two gap panels back on the grid (`euro-gap-east-vineyards` at 12896,1248; `euro-gap-southern-plains` at 12896,2448, full 1440x480) to stop the 56px cut strip. Replaced the mirror-tiled gap fill with two clean field-only crops (green hillside for the north, golden fields for the south) and feathered every panel's outer 10px so panel borders blend instead of showing hard lines. Panel images now preload in parallel. Harbour House is again an invisible door carrier over the painted round house at (7790,2200) instead of a flat sprite. Bumped `euroville.js?v=44`, `game.js?v=213`. | `euroville.js`, `game.js`, `index.html`, `EUROVILLE-REBUILD-PLAN.md` | Yes (Node audit: 56 buildings, 51 enterable, 28 rooms, 3,541 walls, 0 blocked doors; only 4 scenic water spots sit on water by design. Browser verified: Harbour Town solid + harbour house door prompt/interior opens, London, Berlin, Alpine Village, Station render cleanly). |
| 2026-12-21 | Tile-terrain rebuild (§0) | Rebuilt Euroville like E2 Island on top of `main`: deleted painted master/bands and all 3,516 Euroville wall rects; one 471x232 tile terrain (RLE blob in `euroville.js`, generator in `tools/euroville-terrain.py`) with A* road network, Alps snow, Lake Geneva, Venice canals; procedural painterly chunk textures with animated water; 124 solid buildings (56 landmarks/shops + white house + 67 houses), 52 enterable; shops S=3.0; train on node/waypoint polyline with rail bed + viaducts; minimap Euroville overlay with E2 pixels untouched; ~640 deterministic trees; `euro-fill.js` script tag removed. Bumped `euroville.js?v=66`, `game.js?v=226`, `art.js?v=76`, `world.js?v=161`, `map.json?v=5`, `map.webp?v=26`. | `euroville.js`, `art.js`, `game.js`, `world.js`, `index.html`, `tools/euroville-terrain.py`, this plan | Yes (61-check automated harness: counts, E2 hash safety, setMap west-hash, BFS all doors/towns/folk/critters/stops, train sampling, overlaps, generator determinism). Browser playtest pending. |
