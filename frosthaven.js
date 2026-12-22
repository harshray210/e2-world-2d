/* E2 World 2D: Frosthaven Isle — a permanent snow island with a removable
   Christmas Festival layer. Loaded after euroville.js, before game.js, and
   installed by pushing into the same E2World arrays Euroville uses.
   world.js / art.js / euroville.js / map.json are NOT edited.

   Geography, honestly: the island is authored in the empty southern ocean
   of the existing map (tiles x48..400, y256..432; px x768..6400,
   y4096..6912) because there is no empty map north of E2/Euroville and
   shifting existing coordinates was ruled out. On the minimap it is drawn
   in a display band ABOVE both islands (piecewise mapXY transform), and
   the ferry sails through a fog beat so the crossing reads as "through
   the mist, to the north". Free-sailing south also finds it. This was the
   approved Option (d) design; Dave/Harsh should sign off the fiction seam.

   Collision: ZERO WALLS rects. One tile grid (applyTiles, written at
   runtime into the decoded map copy after every other setup tile pass)
   is the single truth for walking / swimming / boats / NPCs / minimap,
   plus labelled solid rects that match visible painted footprints
   (E2Frost.AUDIT lists every one). The ground is ONE continuous painting
   of the whole island (terrain base from the tile grid + district
   paintings vignette-masked and composited in, tools/composite-ground.py),
   sliced into 8 seamless chunks drawn as SCENES (nodecal) in the existing
   grounds layer under everything — no panel/block edges anywhere.

   Assets: the GitHub connector push is text-only, so every binary (panels,
   sprites, interiors, music, minimap) ships as a base64 data URL in
   frosthaven-assets.js (window.E2FrostAssets). A team member with git
   access can extract them to real .webp/.mp3 files later and swap the
   loader; until then data URLs are the delivery mechanism. Missing asset
   = that sprite/panel simply does not draw; nothing crashes.

   Christmas: const CHRISTMAS below gates every festival element
   (install-time pushes, draw overlay, music). Flip it to false, bump the
   ?v= in index.html, reload — the plain snow island remains complete.
   ?frostxmas=0 / =1 overrides it for testing.
   NOTE: the Christmas track is an instrumental NES-chiptune edit of
   "Last Christmas" (Wham!, 1984) — a copyrighted composition. It needs
   Dave/Harsh approval before shipping live; an original same-feel track
   is the fallback and only the music asset changes. */
window.E2Frost = (() => {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const CHRISTMAS_DEFAULT = true; // <-- THE Christmas switch
  let CHRISTMAS = CHRISTMAS_DEFAULT;
  try {
    const q = new URLSearchParams(root.location ? root.location.search : '');
    if (q.get('frostxmas') === '0') CHRISTMAS = false;
    if (q.get('frostxmas') === '1') CHRISTMAS = true;
  } catch (e) { /* node / no location: keep the default */ }

  /* ================================================================
     FROST_MUSIC — Christmas music config (AI-editable, one place).
     TO SWITCH BACK TO NORMAL: set CHRISTMAS_DEFAULT = false above
     (one line), bump ?v= for frosthaven.js in index.html, reload.
     That restores the permanent default theme everywhere and removes
     the Santa flyby sound. Test without editing: ?frostxmas=0
     PLAYLIST (round 7): ONLY TWO Christmas songs, over the WHOLE
     island (outdoors + interiors + ferry), alternating Carol of the
     Bells <-> Last Christmas. Carol is the FULL portion: complete
     196s close transcription of the provided Rousseau piano
     version (ostinato throughout, G minor -> Ab minor lift -> quiet
     G-major reprise, seamless loop back to intro),
     played ONCE through (loops: 1). Last Christmas 68.6s loops 2x
     (~137s). Then a true overlapping CROSSFADE (crossfadeSec,
     equal-power, two audio elements in music.js): the outgoing song
     fades out while the incoming fades in, starting crossfadeSec
     before the final loop ends. Snowman was removed in round 6; its
     packed asset (music-frostx-snowman) stays in frosthaven-assets-*.js
     unused — delete it from tools/assets-manifest.json + repack to
     reclaim the bytes. Swap a song = change its track key here (and
     add the asset + TRACKS entry in music.js). Santa sound:
     realistic sleigh bells (ting-ting-ting)
     + one warm ho-ho per flyby, layered over the music, distance-
     faded, NOT chiptune.
     ================================================================ */
  const FROST_MUSIC = {
    christmas: CHRISTMAS,               // follows the switch above
    defaultTrack: 'frost',              // permanent theme (Christmas off)
    crossfadeSec: 6,                    // overlap: out fades down, in fades up
    playlist: [                         // alternating pair, whole island
      { track: 'frostx-carol', loops: 1, name: 'Carol of the Bells (FULL 196s close transcription of provided Rousseau piano version, piano-forward + NES theme pattern: ostinato throughout, G minor to Ab minor climax lift, quiet G-major reprise; original synthesis, no recording/sample)' },
      { track: 'frostx',       loops: 2, name: 'Last Christmas (NES edit)' },
    ],
    santaSound: { enabled: true, audibleDist: 1150, fullDist: 340,
                  hohoDist: 760, bellEverySec: 0.24, volume: 0.9 },
  };
  /* Alternating-pair rotation state. musicKey() returns the current
     song; music.js owns loop counting + crossfade timing and calls
     nextSong() when a song's loops are done. Leaving the island keeps
     the state; re-entering resumes the alternation. bag = [up next],
     kept for debug/test compatibility. */
  const rotation = { bag: [], current: null, last: null, history: [], index: -1 };
  function setSong(i) {
    const pl = FROST_MUSIC.playlist;
    rotation.index = ((i % pl.length) + pl.length) % pl.length;
    rotation.current = pl[rotation.index].track;
    rotation.last = rotation.current;
    rotation.bag = [pl[(rotation.index + 1) % pl.length].track];
    rotation.history.push(rotation.current);
    return rotation.current;
  }
  function currentSong() { return rotation.current || setSong(0); }
  function nextSong() { return setSong(rotation.index + 1); }
  function isFrostSong(key) {
    return CHRISTMAS && FROST_MUSIC.playlist.some(s => s.track === key);
  }

  const T = 16;
  const TX0 = 48, TY0 = 256, TW = 352, TH = 176;          // tile region
  const X0 = TX0 * T, Y0 = TY0 * T, X1 = X0 + TW * T, Y1 = Y0 + TH * T; // 768,4096 .. 6400,6912
  const K = { OCEAN: 0, SHALLOW: 1, LAKE: 2, SAND: 3, GRASS: 4, FOREST: 5, PATH: 6, ROCK: 7, SNOW: 8 };
  const assets = () => root.E2FrostAssets || {};
  const asset = k => assets()[k] || '';

  /* District panels: 1408x704 world px each, painted art 2048x1024 (ref).
     Solids/doors/spots below are authored in ref pixels. */
  const PW = 1408, PH = 704, REF = [2048, 1024], PK = PW / REF[0]; // 0.6875
  const PANELS = {
    penguin:  [768, 4480], town:   [2176, 4480], hotel:   [3584, 4480], peaks: [4992, 4480],
    igloo:    [768, 5632], harbour:[2176, 5632], pinewood:[3584, 5632], lake:  [4992, 5632],
  };
  const at = (panel, rx, ry) => [Math.round(PANELS[panel][0] + rx * PK), Math.round(PANELS[panel][1] + ry * PK)];

  /* ---------- tile truth ---------- */
  // District centres / path network (world px). Paths are painted into the
  // tile grid as PATH so walking, NPC streets and any vehicle agree.
  const CENTRE = {
    dock: [2470, 6230], harbour: [2900, 5980], town: [2880, 4920], hotel: [4280, 5020],
    pinewood: [4550, 6020], lake: [5600, 6020], cave: [6100, 5920], peaks: [5720, 4880],
    igloo: [1550, 5920], penguin: [1780, 5045], lighthouse: [1960, 4740],
  };
  // Centreline of every segment is walkable ground (round-3 audit: paths
  // previously ran through the research station, woodcutter cabin, moored
  // boats, cottages and the ice-cave cliff — invisible blocks on roads).
  const PATHS = [
    [[2470, 6230], [2620, 6150]], [[2620, 6150], [2700, 6100]],
    [[2700, 6100], [2784, 6032]],
    [[2784, 6032], [2885, 6050]], [[2885, 6050], [2896, 5984]],
    [[2896, 5984], [2880, 5450]],
    [[2880, 5450], [2880, 4928]],
    [[2880, 4928], [3840, 4944]],
    [[3840, 4944], [4528, 4944]],
    [[4528, 4944], [4528, 5008]],
    [[4528, 5008], [4550, 5150]], [[4550, 5150], [4464, 5888]],
    [[4464, 5888], [4400, 6000]],
    [[4400, 6000], [4752, 6048]],
    [[4752, 6048], [5584, 6000]],
    [[5584, 6000], [5600, 6016]],
    [[5600, 6016], [6000, 6048]],
    [[6000, 6048], [6080, 6048]],
    [[6080, 6048], [6128, 5968]],
    [[6128, 5968], [6080, 5856]],
    [[6080, 5856], [5728, 4880]],
    [[5728, 4880], [5450, 5120]],
    [[5450, 5120], [5328, 5776]],
    [[5328, 5776], [5296, 5808]],
    [[2880, 4928], [2352, 5024]],
    [[2352, 5024], [1488, 5840]],
    [[1488, 5840], [1552, 5920]],
    [[1552, 5920], [1584, 6000]],
    [[1584, 6000], [1968, 6032]],
    [[1968, 6032], [2784, 6032]],
    [[2784, 6032], [2885, 6050]], [[2885, 6050], [2896, 5984]],
    [[1552, 5920], [1488, 5808]],
    [[1488, 5808], [1600, 5600]], [[1600, 5600], [1856, 5440]],
    [[1856, 5440], [1936, 5280]],
    [[1936, 5280], [1776, 5040]],
    [[1776, 5040], [1856, 5040]],
    [[1856, 5040], [1920, 5064]],
    [[1920, 5064], [1984, 4920]],
    [[1984, 4920], [1968, 4816]],
    [[1776, 5040], [2400, 5112]],
    [[2400, 5112], [2688, 5112]],
    [[2688, 5112], [2688, 4960]],
    [[2688, 4960], [2880, 4928]],
    [[5150, 5780], [5350, 5980]],
    // Round 28: painted stone path into the lake dock (SW entrance).
    // Without this centreline the signpost/barrel/pine solids sat in
    // the entrance corridor and body-blocked the path onto the planks.
    [[5080, 6105], [5400, 6055]],
    // Round 29 entrance audit: painted door approaches. Bakery barrels +
    // lamp sat squarely in the door corridor (walk north from the street
    // body-blocked 98px short of the door); glass-igloo-south planter
    // sealed its door column. Corridor clip clears only those props.
    [[2613, 4762], [2613, 4880]],
    [[4651, 4939], [4651, 5060]],
  ];
  // Painted water that must block walking (panel sea / river / hot spring).
  // [cx, cy, rx, ry, tile]
  const WATER = [
    [950, 4850, 680, 560, K.OCEAN],     // Penguin Point sea (west)
    [1500, 5300, 430, 250, K.SHALLOW],  // penguin south cove
    [1500, 6520, 980, 340, K.OCEAN],    // Igloo Village sea (south)
    [2220, 6280, 540, 460, K.OCEAN],    // harbour sea (west/south-west)
    [3480, 5140, 160, 118, K.LAKE],     // town river pond only (round 11: banks were swim tiles)
    [4495, 4705, 118, 58, K.LAKE],      // hotel hot spring pool ONLY, inside stone ring (round 11: ellipse covered deck -> swimming on planks)
    [6200, 6550, 520, 330, K.OCEAN],    // south-east shore bite
    [1100, 4380, 700, 260, K.OCEAN],    // north-west shore bite
  ];
  const FORESTS = [[4200, 5850, 620, 420], [2500, 4650, 260, 200], [5900, 4750, 420, 300], [3400, 6100, 300, 220]];
  const ROCKS = [[5550, 4680, 760, 320], [6050, 5800, 330, 330], [1950, 4680, 300, 220]];

  function buildGrid() {
    const g = new Uint8Array(TW * TH).fill(K.OCEAN);
    const band = new Uint8Array(TW * TH);
    const cx = 3584, cy = 5504, rx = 2620, ry = 1180;
    const superE = (x, y, s) => Math.pow(Math.abs((x - cx) / (rx * s)), 3.2) + Math.pow(Math.abs((y - cy) / (ry * s)), 3.2) <= 1;
    const inE = (x, y, e) => ((x - e[0]) / e[2]) ** 2 + ((y - e[1]) / e[3]) ** 2 <= 1;
    const segDist = (x, y, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
      let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t));
      return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
    };
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
      const x = X0 + tx * T + 8, y = Y0 + ty * T + 8, i = ty * TW + tx;
      if (superE(x, y, 1.045)) g[i] = K.SHALLOW;          // icy shallows ring
      if (superE(x, y, 1.015)) g[i] = K.SAND;             // snowy sand shore
      if (superE(x, y, 1.0)) { g[i] = K.SNOW; band[i] = 1; }
      for (const e of FORESTS) if (g[i] === K.SNOW && inE(x, y, e)) g[i] = K.FOREST;
      for (const e of ROCKS) if (g[i] >= K.SAND && inE(x, y, e)) { g[i] = K.ROCK; band[i] = 3; }
      // Aurora Peaks get real elevation shading in the band channel.
      const pd = Math.hypot(x - 5450, y - 4620);
      if (g[i] === K.ROCK) band[i] = pd < 320 ? 5 : pd < 620 ? 4 : 3;
      for (const e of WATER) if (inE(x, y, e)) { g[i] = e[4]; band[i] = 0; }
      // Round 11: painted decks/docks/shores are LAND, never swim tiles.
      // Hot-spring deck ring around the pool; glass-igloo decks; town
      // river banks + bridge; harbour/penguin/lake docks (rects below).
      if (inE(x, y, [4495, 4705, 205, 118]) && !inE(x, y, [4495, 4705, 118, 58])) g[i] = K.PATH;
      if (x > 4680 && x < 5020 && y > 4760 && y < 5180 && g[i] <= K.LAKE) g[i] = K.SNOW; // glass igloo decks
      if (x > 3180 && x < 3780 && y > 4960 && y < 5340 && g[i] === K.LAKE && !inE(x, y, [3480, 5140, 160, 118])) g[i] = K.SNOW; // river banks
      // Frozen Mirror Lake + pinewood river are SNOW: walkable/skateable ice.
      if (inE(x, y, [5620, 6000, 470, 300])) g[i] = K.SNOW;
      if (inE(x, y, [4300, 5920, 430, 300])) g[i] = K.SNOW;
      // Harbour shore carve: the painted sea ellipse must not seal the dock
      // off from the town path; the shore east of the planks is snow land.
      if (x > 2430 && x < 3180 && y > 5780 && y < 6380 && g[i] <= K.LAKE) g[i] = K.SNOW;
      if (x > 1280 && x < 1900 && y > 4920 && y < 5350 && g[i] <= K.LAKE) g[i] = K.SNOW; // penguin dock shore
      // Frozen sea-ice crossing Igloo Village -> harbour (the direct road
      // was interrupted by sea tiles: "some roads aren't letting me go").
      if ((segDist(x, y, [1650, 6060], [2450, 6080]) < 44 || segDist(x, y, [2450, 6080], [2900, 5980]) < 44) && g[i] <= K.LAKE && x > 1600) g[i] = K.SNOW;
      for (const [a, b] of PATHS) { const pd = segDist(x, y, a, b); if (pd < 22 || (pd < 30 && g[i] > K.LAKE)) g[i] = K.PATH; } // centre band carves frozen crossings over shallow water
      // Round 17: town pond + cliff face (painted water/cliff west of the
      // old small pond ellipse was walkable land — player crossed the
      // pond horizontally). Pond/cliff block (ROCK tile under painting);
      // crossing ONLY via the painted bridge deck corridor; stall ice
      // islands + banks stay open. This spot only.
      if (inE(x, y, [3080, 5150, 200, 115]) || inE(x, y, [3400, 5200, 310, 155]) ||
          inE(x, y, [3200, 5015, 230, 48])) g[i] = K.LAKE; // LAKE + no-swim zone below (ROCK is walkable on foot)
      if (segDist(x, y, [3120, 4920], [3460, 5170]) < 40) g[i] = K.PATH; // bridge deck (round 23: on painted planks, was west in river)
      // Round 23: frozen ice around market stalls/banks is walkable ground
      // (LAKE ellipses were invisible blocks around stalls); channel east
      // of the south stall stays water, so pond crossing is bridge-only.
      if (inE(x, y, [3060, 5090, 95, 62]) || inE(x, y, [3190, 5160, 95, 62]) ||
          inE(x, y, [3000, 5170, 130, 70])) g[i] = K.SNOW;
      if (x > 3410 && x < 3620 && y > 5120 && y < 5320) g[i] = K.SNOW; // east-bank shore path to bridge SE end
      if (y > 4900 && y < 4960 && x > 2900 && x < 3700) g[i] = K.PATH; // north bank path (town->hotel road)
      // Round 17: lighthouse west-coast snow plateau was ocean tile
      // (swimming on land). Painted land = walk; sea west/south stays swim.
      if (inE(x, y, [1680, 4780, 270, 250]) && g[i] <= K.LAKE) g[i] = K.SNOW;
      // Round 20: NW of the tower the painting is sky/cloud, not ground —
      // player stood above-left of the lamp. That plateau is not walkable
      // (LAKE + no-swim below); south stairs/door approach stays open.
      if (inE(x, y, [1620, 4550, 270, 160])) g[i] = K.LAKE;
      // Round 25: that ellipse overlapped the painted keeper terrace +
      // stairs top (player swam head-only on the terrace below the
      // lighthouse). Terrace/stairs are ground: walk full-body. Sky
      // plateau north-west stays blocked; sea west/south stays swim.
      if (inE(x, y, [1960, 4770, 235, 115]) && g[i] <= K.LAKE) g[i] = K.ROCK;
      if (segDist(x, y, [1850, 4760], [1660, 4950]) < 58 && g[i] <= K.LAKE) g[i] = K.SNOW;
    }
    // Harbour dock channel stays boat water right up to the planks.
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
      const x = X0 + tx * T + 8, y = Y0 + ty * T + 8;
      if (x > 2050 && x < 2430 && y > 5980 && y < 6420 && !(y > 6010 && y < 6130)) g[ty * TW + tx] = K.OCEAN; // ice crossing band stays frozen
    }
    return { grid: g, band };
  }
  let GRID = null;
  function grid() { if (!GRID) GRID = buildGrid(); return GRID; }
  function tileAt(x, y) {
    const tx = Math.floor((x - X0) / T), ty = Math.floor((y - Y0) / T);
    if (tx < 0 || ty < 0 || tx >= TW || ty >= TH) return K.OCEAN;
    return grid().grid[ty * TW + tx];
  }
  function applyTiles(M, classes) {
    // Additive hook in game.js setup(): after the last existing tile pass,
    // before WW/WH/A.setMap. Writes ONLY the Frosthaven rectangle.
    if (!M || !M.tiles) return false;
    if (M.w < TX0 + TW || M.h < TY0 + TH) {
      if (root.console) console.warn('[frosthaven] map is ' + M.w + 'x' + M.h + ', too small for the Frosthaven region; island tiles skipped');
      return false;
    }
    const kk = classes || K;
    const remap = [kk.OCEAN, kk.SHALLOW, kk.LAKE, kk.SAND, kk.GRASS, kk.FOREST, kk.PATH, kk.ROCK, kk.SNOW];
    // The SCENES pass already grass-overed our panel rects, so count only
    // land tiles that pass cannot explain (non-water, non-grass): real
    // pre-existing land (sand/path/rock/snow/forest) still warns.
    let nonWater = 0;
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
      const v = M.tiles[(TY0 + ty) * M.w + TX0 + tx];
      if (v > kk.LAKE && v !== kk.GRASS) nonWater++;
    }
    if (nonWater > 200 && root.console)
      console.warn('[frosthaven] region was not empty ocean (' + nonWater + ' land tiles); overwriting only x' + X0 + '..' + X1 + ' y' + Y0 + '..' + Y1);
    const { grid: g, band } = grid();
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
      const i = (TY0 + ty) * M.w + TX0 + tx, j = ty * TW + tx;
      M.tiles[i] = remap[g[j]];
      if (M.band) M.band[i] = band[j];
    }
    return true;
  }
  const inFrost = (x, y) => x >= X0 && x < X1 && y >= Y0 && y < Y1;

  /* ---------- painted panels: solids / doors / spots (ref px) ---------- */
  // Every solid is [x, y, w, h, 'visible object label'] in the panel's own
  // 2048x1024 pixels, matched to the painted footprint I inspected.
  const PANEL_DATA = {
    penguin: {
      solids: [
        [1585, 0, 265, 300, 'lighthouse and keeper house'],
        [1480, 300, 175, 190, 'lighthouse rock cliff west'], [1790, 300, 165, 190, 'lighthouse rock cliff east'],
        [1265, 450, 230, 185, 'penguin cottage west'], [1405, 545, 240, 190, 'penguin cottage east'],
        [880, 745, 235, 160, 'dock hut'], [1170, 215, 26, 26, 'flag pole base'],
        [1030, 140, 330, 18, 'cliff fence north'], [820, 560, 190, 90, 'black shore rocks'],
        
      ],
      doors: [[1720, 445, 'frost-lighthouse', 'Penguin Point Lighthouse']],
      spots: [
        [1020, 820, 52, 'Stand on', 'Penguin Point dock', 'me', ['Icebergs, seals, and the whole grey sea. The lighthouse keeps watch over all of it.'], null, null, 'frost_photo'],
        [1500, 430, 48, 'Look up at', 'the lighthouse', 'me', ['Red and white stripes, a warm lamp, and stairs the keeper swears keep him young.'], null, null, 'frost_quest_hint'],
      ],
    },
    town: {
      solids: [
        [385, 80, 330, 330, 'bakery (red roof)'], [300, 405, 285, 295, 'town cottage south-west'],
        [895, 25, 175, 330, 'clock tower'], [1005, 235, 245, 235, 'town hall'],
        [690, 370, 190, 140, 'market stall (red awning)'], [850, 350, 170, 130, 'market stall (blue awning)'],
        [1170, 370, 190, 140, 'market stall (green awning)'], [1270, 460, 200, 140, 'market stall (striped awning)'],
        [1235, 35, 300, 235, 'town cottage north-east'], [1415, 285, 255, 200, 'town cottage east'],
        [645, 0, 245, 190, 'town cottage north'], [1095, 0, 240, 175, 'town cottage north-east top'],
        [880, 505, 160, 100, 'square lamp planter'], [1140, 610, 180, 190, 'covered bridge house'],
        [240, 120, 90, 260, 'town pine west'], [1780, 180, 110, 300, 'town pines east'],
      ],
      doors: [[635, 410, 'frost-bakery', 'Frosthaven Bakery'], [502, 705, 'frost-house-sw', "Milo's Cottage"], [830, 195, 'frost-house-north', "Mayor Ingrid's House"], [1330, 285, 'frost-house-ne', "Ana & Ben's Cottage"], [1530, 495, 'frost-house-east', "Noor's Family Cottage"]], // round 10: door x = painted door (Milo's was on the path in front, auto-entering passers-by)
      spots: [
        [1020, 560, 54, 'Read', 'the notice board', 'me', ['Notices, quest cards, and one very serious lost-sock report.'], null, null, 'frost_notice'],
        [1020, 300, 50, 'Listen to', 'the clock tower', 'me', ['The tower chimes the island theme, four notes at a time.'], null, null, 'frost_bells'],
      ],
    },
    hotel: {
      solids: [
        [350, 85, 910, 575, 'Aurora Grand Lodge'], [1015, 35, 235, 175, 'sauna cabin'], // round 17: rect widened to include painted east-wing/porch roofs (was 680, roof walkable)
        [1470, 95, 285, 175, 'hot spring pergola deck'], [1655, 300, 255, 195, 'glass igloo east'],
        [1515, 500, 270, 200, 'glass igloo south'], [880, 770, 230, 150, 'ice swan sculpture'],
        [1120, 690, 190, 160, 'ice fountain sculpture'], [560, 700, 220, 90, 'luggage sleds'],
        [90, 300, 110, 300, 'hotel pines west'], [1850, 430, 110, 320, 'hotel pines east'],
      ],
      doors: [[1000, 675, 'frost-hotel', 'Aurora Grand Lodge'], [1798, 538, 'frost-glass', 'Glass Igloo'], [1552, 668, 'frost-glass', 'Glass Igloo']], // round 11: glass igloos enterable at painted doors
      spots: [
        [1350, 330, 58, 'Sit in', 'the hot spring', 'me', ['Steam, snow on your hair, and the aurora overhead. Perfect.'], null, null, 'frost_hotspring'],
        [1680, 640, 48, 'Step into', 'the glass igloo', 'me', ['A bed under a glass dome, made for watching the northern lights.'], null, null, 'frost_photo'],
      ],
    },
    peaks: {
      solids: [
        [1315, 300, 190, 165, 'observatory'], [470, 290, 400, 310, 'glacier cliff face'],
        [1010, 390, 34, 90, 'chairlift tower west'], [1552, 300, 34, 70, 'chairlift tower east'],
        [240, 520, 180, 130, 'peaks boulders west'], [1650, 520, 200, 140, 'peaks boulders east'],
        [700, 640, 60, 170, 'peaks pine'], [1560, 640, 60, 180, 'peaks pine east'],
      ],
      doors: [],
      spots: [
        [1400, 500, 54, 'Look through', 'the observatory telescope', 'me', ['Aurora, stars, and one very smug moon.'], null, null, 'frost_photo'],
        [760, 700, 50, 'Admire', 'the glacier', 'me', ['Blue ice, older than the town, creaking very slowly downhill.'], null, null, 'frost_quest_hint'],
      ],
    },
    igloo: {
      solids: [
        [330, 285, 215, 185, 'igloo west'], [575, 320, 225, 190, 'igloo east (enterable)'],
        [345, 135, 205, 175, 'igloo north-west'], [545, 60, 225, 195, 'igloo north'],
        [1185, 215, 360, 255, 'research station'], [350, 465, 390, 150, 'husky kennel fence'],
        [725, 445, 200, 90, 'cargo sled'], [1070, 290, 34, 130, 'weather mast'],
        [1580, 430, 120, 80, 'fuel barrels'],
      ],
      doors: [[688, 515, 'frost-igloo', 'Igloo Home'], [1365, 478, 'frost-station', 'Aurora Research Station']], // round 17: prompt/door anchors at building front centre (were SE by husky/snowmobile)
      spots: [
        [920, 650, 52, 'Ride', 'the husky sled', 'me', ['Six huskies, one sled, zero brakes worth mentioning.'], null, null, 'frost_husky'],
        [1080, 640, 48, 'Ice-fish', 'through the hole', 'me', ['A hole in the ice, a line, and optimism.'], null, null, 'frost_fishing'],
      ],
    },
    harbour: {
      solids: [
        [1165, 300, 330, 265, 'harbour store cottage'], [265, 600, 290, 175, 'moored fishing boat'],
        [391, 682, 188, 124, 'moored rowing boat'], [1560, 285, 120, 80, 'harbour crates'],
        [700, 90, 90, 280, 'harbour pines north'], [1720, 430, 100, 320, 'harbour pines east'],
        [1220, 660, 70, 20, 'harbour fence south west'], [1370, 660, 70, 20, 'harbour fence south east'],
      ],
      doors: [[1300, 592, 'frost-workshop', CHRISTMAS ? 'Toy Workshop' : 'Harbour Store']],
      spots: [
        [980, 700, 56, 'Walk under', 'the welcome arch', 'me', ['FROSTHAVEN ISLE, carved in pine and lit with lanterns. You made it.'], null, null, 'frost_arch'],
      ],
    },
    pinewood: {
      solids: [
        [1355, 105, 355, 240, 'woodcutter cabin'],
        [180, 620, 60, 220, 'pinewood pine SW'], [430, 300, 60, 220, 'pinewood pine west'],
        [640, 430, 60, 220, 'pinewood pine centre'], [900, 120, 60, 240, 'pinewood pine north'],
        [1130, 260, 60, 220, 'pinewood pine cabin west'], [1780, 300, 70, 260, 'pinewood pine east'],
        [1560, 700, 60, 220, 'pinewood pine SE'], [620, 760, 60, 220, 'pinewood pine south'],
        [820, 590, 90, 60, 'tree stumps'], [1620, 420, 150, 70, 'log pile'],
      ],
      doors: [],
      spots: [
        [1150, 560, 52, 'Cross', 'the pinewood bridge', 'me', ['The river froze mid-ripple. The bridge is mostly for show now.'], null, null, 'frost_photo'],
      ],
    },
    lake: {
      solids: [
        [720, 15, 175, 145, 'lake cottage west'], [905, 25, 185, 155, 'lake cottage centre'],
        [1085, 70, 205, 185, 'lake cottage east'], [1410, 170, 145, 300, 'ice cave cliff west'],
        [1710, 170, 320, 340, 'ice cave cliff east'], [1590, 170, 170, 170, 'ice cave cliff top'],
        [880, 215, 200, 70, 'ice sculptures'], [675, 785, 90, 50, 'lake bench'],
        [180, 480, 70, 240, 'lake pine west'], [1682, 678, 36, 36, 'lake pine east trunk'],
      ],
      doors: [[1660, 480, 'frost-cave', CHRISTMAS ? "Santa's Grotto" : 'Crystal Ice Cave']],
      spots: [
        [1020, 560, 60, 'Skate on', 'Mirror Lake', 'me', ['The whole lake is a mirror for the aurora. Glide!'], null, null, 'frost_skate'],
      ],
    },
  };


  /* Extra painted props (user playtest: walk-through small trees/blocks).
     Base footprints only, ref px, from inspecting each district painting. */
  const EXTRA_SOLIDS = {
    town: [
      [150, 600, 44, 44, 'small pine trunk SW'], [270, 680, 44, 44, 'small pine trunk SW2'],
      [400, 780, 44, 44, 'small pine trunk pond'], [620, 860, 44, 44, 'small pine trunk south'],
      [1730, 620, 44, 44, 'small pine trunk SE'], [1860, 560, 44, 44, 'small pine trunk east'],
      [260, 150, 44, 44, 'pine trunk NW'], [1720, 110, 44, 44, 'pine trunk NE'],
      [600, 540, 30, 30, 'street lamp base west'], [1505, 560, 24, 24, 'street lamp base east'],
      [1060, 730, 30, 30, 'street lamp base bridge'], [340, 600, 30, 30, 'lamp base pond path'],
      [610, 505, 60, 40, 'barrels by red canopy'], 
      [540, 355, 80, 45, 'crates by bakery'], [680, 320, 90, 50, 'woodpile by bakery'],
      [620, 630, 110, 60, 'market cart by pond'], [500, 750, 190, 26, 'pond fence west'],
      [740, 720, 170, 26, 'pond fence east'], 
      [680, 295, 30, 30, 'signpost base square'], 
      [420, 560, 80, 50, 'bush planter SW cottage'], [380, 345, 210, 75, 'bakery south roof gap'], [355, 400, 215, 70, 'cottage north roof gap'], [1560, 470, 90, 50, 'woodpile east cottage'],
    ],
    harbour: [
      [600, 270, 44, 44, 'pine trunk north-west'], [740, 190, 44, 44, 'pine trunk north'],
      [880, 150, 44, 44, 'pine trunk north-east'], [1220, 530, 40, 40, 'small pine by store'],
      [1560, 730, 44, 44, 'pine trunk south-east'], [1700, 610, 44, 44, 'pine trunk east'],
      [860, 350, 30, 30, 'lamp post base west'], [1000, 150, 30, 30, 'lamp post base north'],
      [1100, 210, 30, 30, 'lamp post base north-east'], [740, 400, 36, 36, 'signpost base harbour'],
      [474, 825, 121, 86, 'dock crates'], [675, 654, 128, 79, 'dock barrels'], [655, 689, 71, 57, 'dock crate and barrel'], [505, 782, 42, 42, 'dock crate by rowing boat'],
      [1270, 540, 70, 50, 'barrels by store'], [1540, 450, 110, 60, 'woodpile east'],
      [1220, 800, 120, 60, 'shore rocks south'], [1400, 860, 120, 60, 'shore rocks south-east'],
      [1100, 880, 100, 50, 'shore rocks dock'], [740, 310, 150, 26, 'fence north path'],
      [1460, 410, 190, 26, 'fence east yard'], [420, 430, 130, 60, 'shore boulders west'],
      [1620, 300, 90, 50, 'crates north-east'], [980, 640, 60, 40, 'small pine arch east'],
    ],
    pinewood: [
      [160, 480, 44, 44, 'pine trunk west'], [280, 400, 44, 44, 'pine trunk west2'],
      [360, 300, 44, 44, 'pine trunk north-west'], [560, 420, 44, 44, 'pine trunk river west'],
      [760, 300, 44, 44, 'pine trunk river north'], [1240, 700, 44, 44, 'pine trunk south-east'],
      [1420, 820, 44, 44, 'pine trunk south'], [1760, 760, 44, 44, 'pine trunk far south-east'],
      [1860, 560, 44, 44, 'pine trunk far east'], [300, 760, 44, 44, 'small pine trunk SW'],
      [310, 500, 60, 44, 'tree stump west'], [660, 630, 60, 44, 'tree stump centre'],
      [740, 610, 60, 44, 'tree stump centre2'], [1160, 340, 110, 50, 'log pile cabin west'],
      [1220, 420, 120, 54, 'logs cabin south'], [1010, 360, 190, 26, 'fence cabin path'],
      [1220, 520, 34, 34, 'lantern post base'], [800, 740, 34, 34, 'lantern post base south'],
      [1310, 610, 60, 30, 'boulders east path'], [600, 840, 110, 54, 'rocks south bank'],
      [340, 810, 150, 40, 'fallen log SW'], 
      [1500, 300, 70, 50, 'barrel by cabin'], [860, 180, 90, 50, 'rocks north bank'],
    ],
    hotel: [
      [160, 400, 44, 44, 'pine trunk west'], [240, 620, 44, 44, 'pine trunk south-west'],
      [1540, 160, 44, 44, 'pine trunk north-east'], [1740, 500, 44, 44, 'pine trunk east'],
      [1860, 600, 44, 44, 'pine trunk far east'], [1700, 860, 44, 44, 'pine trunk south-east'],
      [1220, 450, 30, 30, 'lamp base hot spring'], [960, 600, 30, 30, 'lamp base lodge steps'],
      [740, 760, 30, 30, 'lamp base south path'], [600, 680, 80, 50, 'crates lodge west'],
      [400, 620, 80, 50, 'crates lodge SW'], [1100, 540, 110, 54, 'planter lodge east'],
      [1460, 800, 130, 60, 'flower planter south'], [220, 280, 100, 54, 'rocks west'],
      [400, 220, 90, 50, 'boulder north-west'], [1280, 700, 90, 50, 'ice blocks fountain'],
      [880, 840, 110, 50, 'sled south'], [300, 820, 120, 54, 'cliff rocks south-west'],
      [1580, 640, 80, 50, 'bench glass igloo'], [700, 470, 60, 44, 'small pine lodge door'],
    ],

    penguin: [
      // Round 25: NW sky/cloud plateau above-left of lamp is not ground.
      // LAKE+no-swim was walkable; this solid actually blocks it.
      // World x1400..1845 y4340..4670; terrace/stairs south stay open.
      [919,-204,647,480,'cliff fence NW sky plateau'],
      [942,152,90,18,'cliff fence west segment'],[1362,138,108,18,'cliff fence east segment'],
      [1062,178,68,38,'boulder flag point'],[908,228,66,36,'boulder west snowfield'],
      [1028,340,24,24,'lamp west path'],[1218,368,24,24,'signpost centre path'],
      [1453,448,24,24,'lamp east path'],[1173,592,24,24,'lamp west of cottages'],
      [1115,655,95,70,'black rocks east cove'],[1348,740,24,24,'lamp south of cottages'],
      [1388,725,48,40,'crate south of cottages'],[1460,750,60,45,'shore crate west'],
      [1525,758,70,45,'shore chest east'],[1622,782,26,28,'lifebuoy post'],
      [1320,815,90,55,'black rocks south shore'],[1152,855,88,42,'rowing boat at dock'],
      [1052,932,70,36,'small boat south of dock'],
    ],
    peaks: [
      [1587,502,36,36,'pine east of observatory trunk'],[1147,602,36,36,'pine below observatory trunk'],
      [782,702,36,36,'pine viewpoint trunk'],[972,682,36,36,'pine centre path trunk'],
      [1052,692,36,36,'small pine centre path trunk'],[645,668,110,18,'viewpoint fence SW'],
      [563,692,24,24,'lamp frozen pond path'],[913,682,24,24,'lamp centre path'],
      [1033,772,24,24,'lamp south path'],[1155,768,75,48,'boulder east of south path'],
      [1290,575,120,65,'rock cluster below observatory'],[358,792,36,36,'pine SW trunk'],
      [1432,812,36,36,'pine east-mid trunk'],[1717,792,36,36,'pine east trunk'],
      [1233,842,24,24,'lamp SE path'],[1298,877,24,24,'signpost SE path'],
      [883,877,24,24,'lamp south-west path'],[728,922,36,36,'pine south trunk'],
      [1013,952,24,24,'lamp south centre path'],[1592,972,40,40,'pine SE trunk'],
    ],
    igloo: [
      [812,98,68,28,'bench NE of north igloo'],[568,198,62,26,'bench west of north igloo'],
      [282,302,90,28,'fish drying rack'],[658,288,62,26,'bench north path'],
      [798,338,52,40,'barrels east of east igloo'],[338,428,62,40,'barrels south of west igloo'],
      [432,445,24,24,'lamp west igloo door'],[858,402,56,32,'fire pit stones'],
      [1098,278,72,48,'tarp cargo west of station'],[1132,350,44,42,'generator west of station'],
      [1118,452,22,22,'flag pole station path'],[410,492,90,55,'dog house NW kennel'],
      [545,485,85,52,'dog house NE kennel'],[858,598,40,36,'barrel fishing hole'],
      [888,638,40,30,'crate fishing hole'],[765,700,75,55,'fishing gear sled'],
      [858,735,36,34,'barrel SW fishing hole'],[1228,545,56,38,'crate east fishing hole'],
      [1580,600,130,48,'rocks SE shore'],
    ],
    lake: [
      [268,62,80,42,'sled NW hilltop'],[368,90,44,32,'small sled hilltop'],
      [147,222,36,36,'pine NW trunk'],[482,108,36,36,'pine sled hill trunk'],
      [647,128,36,36,'pine north trunk'],[1365,88,110,48,'lookout platform cave top'],
      [1832,262,36,36,'pine NE trunk'],[558,192,92,18,'fence sled hill bottom'],
      [1098,252,62,38,'ice swan east'],[1148,305,52,42,'crystal cluster east shore'],
      [1312,352,36,36,'pine cave slope trunk'],[440,282,80,18,'fence west path'],
      [378,375,24,24,'lamp west path'],[265,392,90,52,'boulders west path'],
      [458,630,44,34,'crate dock path'],[503,665,24,24,'lamp dock path'],
      [643,630,82,42,'rowing boat at dock'],[568,688,82,50,'crates dock south'],
      [258,695,72,44,'barrels SW by pine'],[798,845,72,38,'log pile south shore'],
      [878,863,24,24,'lamp south shore'],[628,910,66,34,'log pile SW path'],
      [1105,912,170,20,'fence SE shore west'],[1290,855,130,20,'fence SE shore east'],
      [1408,833,26,24,'lamp SE shore'],[1750,742,85,52,'boulder SE path'],
      [1622,952,40,40,'pine SE trunk'],
    ],
  };
  for (const id in EXTRA_SOLIDS) PANEL_DATA[id].solids.push(...EXTRA_SOLIDS[id]);

  /* Base-footprint rule (E2 style): a solid blocks only where the object
     meets the ground. Painted buildings are tall isometric art — blocking
     the whole painting sealed yards and roads around houses (user report).
     So building rects shrink to their wall base, trees to their trunk,
     stalls/props to their base; cliffs/fences keep their footprint. */
  function baseRect(s) {
    let [x, y, w, h, label] = s;
    const L = (label || '').toLowerCase();
    if (/pine|tree/.test(L) && w >= 50) { // painted tree/cluster -> trunk base
      return [Math.round(x + w / 2 - 20), y + h - 46, 40, 46, label];
    }
    if (/arch post/.test(L)) return [x, y + h - 48, w, 48, label]; // post base only
    if (/lamp|signpost/.test(L)) return [Math.round(x + w / 2 - 7), y + h - 14, 14, 14, label]; // post base only (round 10)
    if (/mast|pole/.test(L)) return [x, y + h - 36, w, 36, label]; // pole base only
    if (/fence|bench/.test(L)) return s.slice();
    if (/cliff|glacier/.test(L)) return [Math.round(x + w * 0.08), Math.round(y + h * 0.45), Math.round(w * 0.84), Math.round(h * 0.55), label];
    if (/covered bridge/.test(L)) { // bridge deck corridor stays open; only south rail/base blocks
      return [x, Math.round(y + h * 0.82), w, Math.round(h * 0.18), label];
    }
    if (/stall/.test(L)) { // canopy overhead: counter base blocks, paths around stay open
      return [Math.round(x + w * 0.14), Math.round(y + h * 0.58), Math.round(w * 0.72), Math.round(h * 0.42), label];
    }
    if (/pergola/.test(L)) return s.slice(); // handled as posts in baseRects
    if (/cottage|house|lodge|hotel|station|cabin|igloo|hut|hall|bakery|tower|observatory|workshop|shed|lighthouse/.test(L)) {
      return s.slice(); // handled as diamond strips in baseRects
    }
    if (/boat|snowmobile|cargo sled/.test(L)) { // round 27: hull blocks (was walkable into rowing boat); round 29: 0.88w fishing-boat hull reached 125px onto the harbour dock planks and body-blocked the ferry path west — hull centre only
      return [Math.round(x + w * 0.04), Math.round(y + h * 0.32), Math.round(w * 0.60), Math.round(h * 0.62), label];
    }
    if (h > 130) return [Math.round(x + w * 0.12), Math.round(y + h * 0.45), Math.round(w * 0.76), Math.round(h * 0.55), label];
    // Round 10: authored prop rects are painting estimates and sealed
    // streets/yards/docks island-wide. Block only the visible base:
    // centred 70% width, bottom 62% height. Small posts/lamps unchanged.
    if (w > 36 || h > 30) // round 27: 60%x55% base — squeeze past props
      return [Math.round(x + w * 0.20), Math.round(y + h * 0.45),
        Math.round(w * 0.60), Math.round(h * 0.55), label];
    return s.slice();
  }

  /* Round 6: buildings are isometric diamonds — a single axis rect seals
     the triangular yard at all 4 corners and neighbouring rects seal
     inter-building gaps (98/360 approaches start-blocked, 81/120 hugs
     stuck). Authored rects now match the painted bbox; collision is 3
     horizontal strips following the diamond outline: roofs/walls stay
     unwalkable, yard corners + gaps open, walk right up to the walls. */
  function baseRects(s) {
    const [x, y, w, h, label] = s;
    const L = (label || '').toLowerCase();
    const strip = (fx, fy, fw, fh) => [Math.round(x + w * fx), Math.round(y + h * fy),
      Math.round(w * fw), Math.round(h * fh), label];
    if (label === 'husky kennel fence') // gate gap in front of Igloo Home door
      return [strip(0, 0, 0.76, 1), strip(0.97, 0, 0.03, 1)];
    if (/pergola/.test(L)) // posts/beams only, deck walkable
      return [[x, y, w, 40, label], [x + w - 40, y, 40, h, label]];
    if (label === 'lighthouse and keeper house') // round 18: full painted footprint (tower column from lamp top + keeper house), door corridor south stays open; generic strip left tower sides/roof walkable and player could get above it
      return [[1577, -76, 137, 439, label], [1699, 29, 192, 279, label],
        [1740, 305, 151, 113, label], [1699, 305, 35, 61, label]]; // ref px = world tower [1852,4428,94,302] etc.
    if (/tower|lighthouse/.test(L)) return [strip(0.14, 0.02, 0.72, 0.96)];
    if (/igloo|observatory/.test(L)) // round outline
      return [strip(0.24, 0, 0.52, 0.28), strip(0.08, 0.28, 0.84, 0.44), strip(0.22, 0.72, 0.56, 0.28)];
    if (label === 'Aurora Grand Lodge') // round 17: porch roof painted past the generic diamond's east edge — player could walk onto it from the east yard. This building only: strips reach the painted east wall/roof edge; south edge unchanged so red-carpet doorstep + path stay open.
      return [strip(0.15, 0, 0.55, 0.24), strip(0.02, 0.24, 0.98, 0.44), strip(0.08, 0.68, 0.86, 0.32)];
    if (/cottage|house|lodge|hotel|station|cabin|hut|hall|bakery|workshop|shed/.test(L))
      return [strip(0.30, 0, 0.40, 0.26), strip(0.08, 0.26, 0.84, 0.42), strip(0.20, 0.68, 0.60, 0.32)];
    return [baseRect(s)];
  }

  /* ---------- custom sprites (drawn y-sorted; solids via a hidden scene) ---------- */
  // [assetKey, x, y(bottom), w, h, solidW, solidH, label, christmasOnly]
  const SPRITES = [
    ['welcome-arch', 2900, 6030, 170, 150, 0, 0, 'welcome arch', 0],
    ['signpost', 2916, 5480, 44, 64, 10, 10, 'signpost town junction', 0],
    ['signpost', 3636, 4980, 44, 64, 10, 10, 'signpost hotel road', 0],
    ['signpost', 5236, 6080, 44, 64, 10, 10, 'signpost lake road', 0],
    ['signpost', 2236, 5480, 44, 64, 10, 10, 'signpost igloo road', 0],
    ['signpost', 2840, 2430, 44, 64, 0, 0, 'signpost E2 marina (no solid, existing dock)', 0],
    ['snowman', 2720, 5100, 52, 66, 26, 18, 'town snowman', 0],
    ['snowman', 4700, 6120, 52, 66, 26, 18, 'pinewood snowman', 0],
    ['ice-sculpture-swan', 5350, 5880, 62, 72, 34, 20, 'lake ice swan', 0],
    ['street-lamp', 2918, 5250, 30, 76, 10, 12, 'street lamp town road', 0],
    ['street-lamp', 2918, 5700, 30, 76, 10, 12, 'street lamp harbour road', 0],
    ['street-lamp', 3988, 5000, 30, 76, 10, 12, 'street lamp hotel road', 0],
    ['street-lamp', 4588, 5600, 30, 76, 10, 12, 'street lamp pinewood road', 0],
    ['street-lamp', 5638, 6280, 30, 76, 10, 12, 'street lamp lake south', 0],
    ['street-lamp', 1938, 5650, 30, 76, 10, 12, 'street lamp igloo road', 0],
    ['pine-tree', 1300, 4700, 84, 140, 16, 18, 'pine penguin north', 0],
    ['pine-tree', 3350, 4700, 84, 140, 16, 18, 'pine town east', 0],
    ['pine-tree', 4900, 4800, 84, 140, 16, 18, 'pine hotel east', 0],
    ['pine-tree', 4050, 6200, 84, 140, 16, 18, 'pine pinewood south', 0],
    ['pine-tree', 6150, 5450, 84, 140, 16, 18, 'pine peaks road', 0],
    ['pine-tree', 1200, 5750, 84, 140, 16, 18, 'pine igloo west', 0],
    // Christmas-only dressing
    ['christmas-tree', 2760, 5060, 130, 190, 44, 30, 'giant town Christmas tree', 1],
    ['christmas-tree', 4450, 5180, 96, 140, 34, 24, 'hotel Christmas tree', 1],
    ['christmas-tree', 1600, 6080, 84, 124, 30, 22, 'igloo Christmas tree', 1],
    ['gingerbread-house', 3550, 4900, 150, 140, 110, 60, 'gingerbread house', 1],
    ['market-stall', 3050, 5080, 110, 96, 62, 28, 'Christmas market stall', 1],
    ['market-stall', 3180, 5150, 110, 96, 62, 28, 'Christmas market stall 2', 1],
    ['nutcracker', 4200, 5080, 44, 92, 24, 20, 'nutcracker hotel door west', 1],
    ['nutcracker', 4360, 5080, 44, 92, 24, 20, 'nutcracker hotel door east', 1],
    ['candy-cane-lamp', 2922, 5050, 40, 84, 12, 14, 'candy cane lamp square', 1],
    ['candy-cane-lamp', 2942, 6050, 40, 84, 12, 14, 'candy cane lamp harbour', 1],
    ['present-pile', 2830, 5120, 76, 56, 52, 30, 'presents under the tree', 1],
    ['santa-grotto-arch', 6100, 5980, 150, 128, 0, 0, 'grotto arch', 1],
    ['toy-workshop', 3320, 6050, 150, 138, 112, 62, 'toy workshop shed', 1],
    ['snowman', 3000, 4950, 52, 66, 26, 18, 'Christmas snowman square', 1],
    ['snowman', 5450, 6250, 52, 66, 26, 18, 'Christmas snowman lake', 1],
  ];
  const activeSprites = () => SPRITES.filter(s => !s[8] || CHRISTMAS);
  // Arch posts are real solids (player used to walk INTO the pillar and
  // vanish). Two post bases per arch; the opening between stays walkable.
  const ARCH_POSTS = [
    { x: 2838, y: 6030, w: 30, h: 34, label: 'welcome arch post west (sprite)', christmas: false },
    { x: 2962, y: 6030, w: 30, h: 34, label: 'welcome arch post east (sprite)', christmas: false },
    { x: 6046, y: 5980, w: 28, h: 32, label: 'grotto arch post west (sprite)', christmas: true },
    { x: 6154, y: 5980, w: 28, h: 32, label: 'grotto arch post east (sprite)', christmas: true },
  ];


  /* Path-corridor clip (round 4): no small/medium solid may block a road.
     Solids intersecting a 40px corridor around any PATHS centreline are
     split around corridor sample boxes; the object still blocks beside
     the road, the road itself is always walkable. Buildings (large) are
     rerouted/shrunk instead, never clipped. */
  const CORRIDOR_BOXES = [];
  for (const [a, b] of PATHS) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d <= L; d += 16) {
      const x = a[0] + (b[0] - a[0]) * d / L, y = a[1] + (b[1] - a[1]) * d / L;
      CORRIDOR_BOXES.push([x - 20, y - 20, 40, 40]);
    }
  }
  function clipRect(r, box) {
    const [bx, by, bw, bh] = box;
    if (r.x >= bx + bw || r.x + r.w <= bx || r.y >= by + bh || r.y + r.h <= by) return [r];
    const out = [];
    if (r.x < bx) out.push({ ...r, w: bx - r.x });
    if (r.x + r.w > bx + bw) out.push({ ...r, x: bx + bw, w: r.x + r.w - bx - bw });
    const mx = Math.max(r.x, bx), mw = Math.min(r.x + r.w, bx + bw) - mx;
    if (mw > 0 && r.y < by) out.push({ ...r, x: mx, w: mw, h: by - r.y });
    if (mw > 0 && r.y + r.h > by + bh) out.push({ ...r, x: mx, w: mw, y: by + bh, h: r.y + r.h - by - bh });
    return out.filter(q => q.w >= 4 && q.h >= 4);
  }
  function corridorClip(rect) {
    if (rect.w > 180 || rect.h > 110) return [rect]; // buildings/cliffs: not clipped
    let rects = [rect];
    for (const box of CORRIDOR_BOXES) {
      if (box[0] > rect.x + rect.w || box[0] + 40 < rect.x || box[1] > rect.y + rect.h || box[1] + 40 < rect.y) continue;
      rects = rects.flatMap(r => clipRect(r, box));
      if (!rects.length) break;
    }
    return rects;
  }
  // Labelled audit of EVERY solid rect we add (world px), for verification.
  // This list is the single source install() pushes into the game.
  const AUDIT = [];
  for (const id in PANEL_DATA) for (const [x, y, w, h, label] of PANEL_DATA[id].solids.flatMap(baseRects)) {
    const [wx, wy] = at(id, x, y);
    for (const r of corridorClip({ label: id + ': ' + label, x: wx, y: wy, w: Math.round(w * PK), h: Math.round(h * PK), panel: id }))
      AUDIT.push(r);
  }
  for (const s of SPRITES) if (s[5])
    for (const r of corridorClip({ label: 'sprite: ' + s[7], x: Math.round(s[1] - s[5] * 0.38), y: s[2] - Math.round(s[6] * 0.8), w: Math.round(s[5] * 0.76), h: Math.round(s[6] * 0.8), christmas: !!s[8] }))
      AUDIT.push(r);
  for (const a of ARCH_POSTS) AUDIT.push({ label: a.label, x: a.x - a.w / 2, y: a.y - a.h, w: a.w, h: a.h, christmas: a.christmas });
  const activeAudit = () => AUDIT.filter(a => !a.christmas || CHRISTMAS);
  function solidAt(x, y) {
    for (const a of activeAudit()) if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return a;
    return null;
  }
  const walkableAt = (x, y) => inFrost(x, y) && tileAt(x, y) > K.LAKE && !solidAt(x, y);

  /* ---------- Christmas lights + bells on ALL island pines (round 9) ----------
     User: every tree gets some lights and bells during the Christmas
     event; plain normal trees when the event is closed. Anchors come
     from three sources so scattered wilderness pines are covered too:
     (a) authored pine rects/trunks in PANEL_DATA, (b) pine-tree sprites,
     (c) dark-canopy detection over the painted ground (baked below,
     world px [x,y,w,h]; building/roof false positives filtered against
     the authored building rects). Decorations are precomputed once
     (deterministic per tree) and drawn y-sorted in drawList, near
     trees only — a few hundred tiny arcs worst case. */
  const DETECTED_PINES = [
    [4492,4303,36,63],[2512,4332,35,58],[3087,4359,34,51],[4241,4362,35,57],[4107,4383,29,63],[2592,4391,39,65],[2637,4391,35,53],[4686,4405,42,72],[2460,4410,45,71],[4605,4444,32,51],[2268,4495,41,85],[2145,4526,35,59],[4139,4555,43,55],[2349,4564,88,104],[3996,4569,37,84],[4817,4611,73,86],[2812,4614,59,112],[6172,4656,86,146],[2347,4682,49,68],[3163,4716,52,76],[6043,4786,51,51],[3669,4793,65,98],[6227,4821,58,97],[4950,4893,40,65],[5206,4964,48,82],[4940,4982,69,100],[5473,5044,92,91],[2928,5082,50,50],[3880,5139,35,57],[5233,5147,40,61],[1415,5175,39,67],[4056,5207,33,52],[5605,5217,38,64],[4097,5305,40,66],[3626,5327,34,60],[2429,5332,92,87],[2030,5342,40,69],[5556,5349,36,63],[3593,5367,37,68],[3487,5369,32,51],[2705,5372,42,73],[4548,5374,72,107],[3542,5375,40,69],[5627,5397,37,58],[5290,5410,43,73],[4198,5435,37,61],[3440,5453,40,68],[2718,5460,40,67],[2279,5470,36,60],[3821,5472,45,73],[3552,5476,45,74],[4703,5477,31,52],[1344,5478,40,69],[1761,5482,44,75],[3054,5483,35,55],[3320,5483,35,53],[3157,5491,42,70],[4861,5504,35,54],[1297,5510,34,56],[2993,5524,40,67],[3843,5550,38,65],[2659,5556,41,74],[4913,5574,37,57],[5539,5574,45,74],[2156,5581,39,67],[1487,5587,34,57],[5760,5589,38,68],[2565,5602,34,54],[4869,5608,33,55],[5816,5701,73,75],[3588,5710,38,60],[2616,5721,96,112],[4491,5752,48,52],[3331,5808,80,99],[4966,5832,35,55],[6267,5891,44,56],[3312,5958,100,161],[3603,6056,30,50],[3808,6059,50,67],[3530,6075,34,57],[6131,6119,68,75],[3022,6167,50,52],[2544,6196,64,58],[2551,6243,40,70],[5440,6259,45,75],[3746,6278,33,54],[4543,6288,42,70],[2795,6296,33,54],[4645,6300,37,65],[5603,6303,40,69],[5272,6306,39,66],[4453,6319,43,67],[4308,6336,34,55],[4938,6343,46,71],[5478,6344,35,54],[4564,6366,34,54],[3242,6379,34,54],[5615,6389,32,52],[3628,6393,32,51],[4322,6411,38,60],[3532,6413,40,70],[4780,6457,37,65],[3173,6492,56,73],[5071,6493,36,61],[3342,6541,32,52],[5199,6541,31,52],[4328,6546,35,57],[4687,6565,34,56],
  ];
  const TREE_LIGHTS = (() => {
    const anchors = []; // [cx, baseY, w, h] world px
    const buildingRects = [];
    for (const id in PANEL_DATA) for (const [x, y, w, h, label] of PANEL_DATA[id].solids) {
      const L = (label || '').toLowerCase(), [wx, wy] = at(id, x, y);
      const ww = w * PK, wh = h * PK;
      if (/pine/.test(L) && !/stump/.test(L)) {
        if (h >= 100) { // painted tree/cluster: split wide clusters
          const cols = ww > 62 ? 2 : 1;
          for (let c = 0; c < cols; c++)
            anchors.push([wx + ww * (c + 0.5) / cols, wy + wh, Math.min(ww / cols * 1.15, 92), wh]);
        } else anchors.push([wx + ww / 2, wy + wh, 76, 122]); // trunk -> canopy above
      } else if (/cottage|house|lodge|hall|bakery|tower|station|cabin|igloo|hut|observatory|pergola|stall|bridge|cliff|glacier/.test(L))
        buildingRects.push([wx, wy, ww, wh]);
    }
    for (const s of SPRITES) if (s[0] === 'pine-tree') anchors.push([s[1], s[2], s[3] * 0.92, s[4] * 0.94]);
    const xmasTrees = SPRITES.filter(s => s[0] === 'christmas-tree');
    for (const [x, y, w, h] of DETECTED_PINES) {
      const cx = x + w / 2, cy = y + h / 2;
      if (buildingRects.some(([bx, by, bw, bh]) => cx > bx && cx < bx + bw && cy > by && cy < by + bh)) continue;
      if (xmasTrees.some(s => Math.abs(cx - s[1]) < s[3] * 0.7 && cy > s[2] - s[4] && cy < s[2])) continue;
      if (anchors.some(a => Math.abs(a[0] - cx) < 34 && Math.abs(a[1] - (y + h)) < 46)) continue; // already authored
      // Inside a district painting, small dark blobs are shrubs/rocks —
      // only tall detections are real unauthored trees there. The
      // wilderness bands between/around panels keep every detection.
      const inPanel = Object.values(PANELS).some(([px, py]) => cx > px && cx < px + PW && cy > py && cy < py + PH);
      if (Math.hypot((cx - 5620) / 470, (cy - 6000) / 300) < 1.02) continue; // no trees on Mirror Lake ice
      if (WATER.some(e => Math.hypot((cx - e[0]) / e[2], (cy - e[1]) / e[3]) < 0.92)) continue; // nor on painted water
      if (inPanel && h < 70) continue;
      anchors.push([cx, y + h + 6, Math.max(w * 1.18, 40), h * 1.35]);
    }
    // Precompute light strands + bells per tree (seeded, stable).
    const COLOURS = ['#ff4757', '#ffd23f', '#3ddc84', '#54b9ff', '#ff8fd6', '#ffb347'];
    return anchors.filter(([cx, base]) =>
      !(cx > 2380 && cx < 2880 && base > 6020 && base < 6350) && // harbour dock planks
      Math.hypot((cx - 5620) / 470, (base - 6000) / 300) > 1.05 && // Mirror Lake ice
      !WATER.some(e => Math.hypot((cx - e[0]) / e[2], (base - e[1]) / e[3]) < 0.9)
    ).map(([cx, base, w, h], ti) => {
      let seed = (Math.round(cx) * 73856093 ^ Math.round(base) * 19349663) >>> 0;
      const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
      const dots = [], bells = [], strands = h > 105 ? 3 : 2;
      for (let sIdx = 0; sIdx < strands; sIdx++) {
        const u = 0.30 + 0.62 * (strands === 1 ? 0.5 : sIdx / (strands - 1)); // height fraction from top
        const halfW = w * 0.5 * (0.20 + 0.80 * u) * 0.76; // canopy triangle widens downward
        const yTop = base - h + h * u, n = Math.max(3, Math.round(halfW / 9));
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0.5 : i / (n - 1);
          dots.push({ x: cx - halfW + 2 * halfW * f + (rnd() - 0.5) * 3,
            y: yTop + Math.sin(f * Math.PI) * 5 + (rnd() - 0.5) * 3, // gentle sag
            c: COLOURS[Math.floor(rnd() * COLOURS.length)], ph: rnd() * 6.28 });
        }
        if (sIdx === strands - 1) // 1-2 gold bells on the lowest strand
          for (let bi = 0, bn = h > 100 ? 2 : 1; bi < bn; bi++)
            bells.push({ x: cx + (rnd() - 0.5) * halfW * 1.3, y: yTop + 6 + rnd() * 3, ph: rnd() * 6.28 });
      }
      return { cx, base, w, h, dots, bells };
    });
  })();
  function drawTreeLights(g, cam, tree, clock) {
    for (const d of tree.dots) {
      const tw = 0.62 + 0.38 * Math.sin(clock * 2.6 + d.ph); // gentle twinkle
      const x = d.x - cam.x, y = d.y - cam.y;
      g.globalAlpha = 0.20 * tw; g.fillStyle = d.c;
      g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.fill(); // halo
      g.globalAlpha = 0.55 + 0.45 * tw;
      g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); // bulb
      g.globalAlpha = 0.9 * tw; g.fillStyle = '#fff8e6';
      g.beginPath(); g.arc(x - 0.6, y - 0.6, 0.8, 0, 7); g.fill(); // sparkle
    }
    g.globalAlpha = 1;
    for (const b of tree.bells) { // tiny gold bell: dome + clapper
      const x = b.x - cam.x, y = b.y - cam.y + Math.sin(clock * 1.8 + b.ph) * 0.7;
      g.fillStyle = '#f5b921';
      g.beginPath(); g.arc(x, y, 2.3, Math.PI, 0); g.fill();
      g.fillRect(x - 2.6, y - 0.3, 5.2, 1.4);
      g.fillStyle = '#b97e10';
      g.beginPath(); g.arc(x, y + 1.8, 1.0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,248,220,.95)';
      g.beginPath(); g.arc(x - 0.8, y - 1.2, 0.7, 0, 7); g.fill();
    }
  }

  /* ---------- places (discovery + minimap pins) ---------- */
  // [id, name, x, y, radius, snapTeleport]
  const PLACES = [
    ['frosthaven', 'Frosthaven Isle', 2900, 5980, 220, 0],
    ['frost-harbour', 'Frosthaven Harbour', 2620, 6100, 200, 1],
    ['frost-town', 'Frosthaven Town', 2880, 4920, 300, 1],
    ['frost-hotel-place', 'Aurora Grand Lodge', 4280, 5000, 300, 1],
    ['frost-penguin', 'Penguin Point', 1780, 5045, 300, 1],
    ['frost-igloo-place', 'Igloo Village', 1550, 5920, 300, 1],
    ['frost-pinewood', 'Pinewood', 4550, 5920, 320, 1],
    ['frost-lake', 'Mirror Lake', 5600, 6020, 340, 1],
    ['frost-peaks', 'Aurora Peaks', 5720, 4920, 340, 1],
  ];

  /* ---------- villagers ---------- */
  const look = (skin, hair, shirt, pants) => ({ skin, hair, shirt, pants });
  // home/street are world px on PATH/SNOW; roomed staff carry `room`.
  const FOLK = [
    { id: 'frost-mayor', name: 'Mayor Ingrid', home: [2880, 5020], street: [2720, 3040], look: look('#f0c8a0', '#d8d8dc', '#8a2e4a', '#2e3448'), job: 'I am the mayor of Frosthaven. I open festivals, judge snowmen, and know every chimney by its smoke.', fact: 'I live above the town hall, under the clock tower.', lines: ['Welcome to Frosthaven Isle! Mind the ice, enjoy the aurora.', 'Our quest board by the square will show you the whole island.', 'Twelve aurora shards are scattered about. Find them all and the island owes you an outfit.'] },
    { id: 'frost-baker', name: 'Berta the Baker', home: [207, 145], room: 'frost-bakery', look: look('#e8b48c', '#6b4423', '#d94f30', '#5a4632'), job: 'I bake cardamom buns and gingerbread for the whole island.', fact: 'The bakery oven has not gone cold in eleven winters.', lines: ['Fresh buns! The secret is cardamom and patience.', 'Try the gingerbread. The house outside is not edible, whatever it looks like.'] },
    { id: 'frost-postman', name: 'Piotr the Postman', home: [3050, 5450], street: [2900, 3200], look: look('#c68863', '#2a1c12', '#2e5a8a', '#26324a'), job: 'I deliver post by sled, ski and stubbornness.', fact: 'Every letter to Santa passes through my bag. Every single one.', lines: ['Post for the hotel, post for the igloos, post for a penguin. Again.', 'If it snows, I ski. If it storms, I ski faster.'] },
    { id: 'frost-keeper', name: 'Old Tomas', home: [1650, 4980], street: [1540, 1720], look: look('#e8b48c', '#e8e8e8', '#c22f4e', '#33526e'), job: 'I keep the Penguin Point lighthouse. Forty winters, one lamp.', fact: 'The penguins inspect my work every morning.', lines: ['Lamp lit, lens polished, penguins fed. A good day.', 'Sailors say our light looks like a friendly eye. I like that.'] },
    { id: 'frost-researcher1', name: 'Dr. Aila', home: [300, 230], room: 'frost-station', look: look('#8a5a34', '#17130f', '#e07b39', '#22242c'), job: 'I study the aurora and the ice shelf at the research station.', fact: 'The glacier moves about a sled-length a year.', lines: ['Aurora forecast tonight: spectacular. It usually is.', 'Our weather balloon has seen things. Mostly snow.'] },
    { id: 'frost-researcher2', name: 'Kenji', home: [1650, 6120], street: [1540, 1760], look: look('#f0c4a0', '#17130f', '#3f8f8a', '#26324a'), job: 'I measure ice thickness and count seals for the station.', fact: 'Mirror Lake ice is thick enough for a whole village dance.', lines: ['Ice is a metre thick at the lake. Skate away.', 'Seal count today: fourteen. One waved. Probably.'] },
    { id: 'frost-fisherman', name: 'Finn', home: [2650, 6050], street: [2540, 2760], look: look('#d9a066', '#4a2f1d', '#38618c', '#4a3626'), job: 'I fish the harbour and mend nets by the dock.', fact: 'The ferry captain owes me three fish and a story.', lines: ['Ferry just in? Mind the ice on the planks.', 'Best fishing is through a hole, with hot cocoa.'] },
    { id: 'frost-musher', name: 'Siku the Musher', home: [1360, 6120], street: [1290, 1450], look: look('#a0663a', '#17130f', '#7a3fa0', '#2e3448'), job: 'I run the husky sled team from Igloo Village.', fact: 'My lead dog, Nanook, knows every trail by smell.', lines: ['Want a ride? The team is harnessed and howling.', 'Huskies run best when it is cold enough to squeak.'] },
    { id: 'frost-woodcutter', name: 'Bjorn', home: [4620, 6080], street: [4520, 4720], look: look('#e8b48c', '#8a3324', '#2e7d4f', '#5a4632'), job: 'I cut pinewood timber and keep the trails clear.', fact: 'Every cabin on the island has some of my wood in it.', lines: ['Pinewood smells like Christmas all year.', 'Mind the reindeer. They own the valley, I just work here.'] },
    { id: 'frost-skier', name: 'Freya', home: [5450, 5180], street: [5350, 5550], look: look('#ffd9b3', '#e3c565', '#e56aa0', '#26324a'), job: 'I teach skiing on Aurora Peaks and race the gates.', fact: 'The chairlift view is the best seat on the island.', lines: ['Gates are set on the slope. Beat my time if you can.', 'Powder day! Every day is powder day here.'] },
    { id: 'frost-sculptor', name: 'Yuki', home: [5450, 5900], street: [5350, 5550], look: look('#f0c8a0', '#2a1c12', '#5b8c3e', '#33526e'), job: 'I carve the ice sculptures by Mirror Lake.', fact: 'The swan took three days and one very cold chisel.', lines: ['Ice is just water that agreed to pose.', 'The lake reflects the aurora better than any mirror I own.'] },
    { id: 'frost-busker', name: 'Milo the Busker', home: [2850, 4980], street: [2740, 2930], look: look('#b07a4e', '#17130f', '#e8b93b', '#7a2e3a'), job: 'I play fiddle in the square for buns and applause.', fact: 'I know forty winter songs and one summer song, for emergencies.', lines: ['A tune for the traveller? The square has great echo.', 'The clock tower chimes in my key. Mostly.'] },
    { id: 'frost-kid1', name: 'Noor', home: [2700, 5180], street: [2600, 2800], look: look('#8a5a34', '#17130f', '#d94f30', '#26324a'), job: 'I am the snowball champion of Frosthaven. Undefeated.', fact: 'My snow fort has a flag and a snack drawer.', lines: ['Snowball arena! You throw, we dodge, score wins.', 'I hid a present somewhere. Maybe.'] },
    { id: 'frost-kid2', name: 'Elias', home: [2820, 5180], street: [2720, 2920], look: look('#f0c4a0', '#6b4423', '#2b5ea7', '#4a3626'), job: 'I sled, I skate, I build snowmen with names.', fact: 'Our snowman is called Sir Chills. He is a knight.', lines: ['Sled hill race? The lake is the finish line!', 'Sir Chills says hello. He is very polite.'] },
    { id: 'frost-receptionist', name: 'Clara', home: [300, 300], room: 'frost-hotel', look: look('#ffd9b3', '#b5522a', '#8a2e4a', '#2e3448'), job: 'I run the front desk at the Aurora Grand Lodge.', fact: 'The glass igloo rooms book out whenever the aurora dances.', lines: ['Welcome to the Aurora Grand Lodge! Hot cocoa by the fire?', 'The hot spring is steaming and the sauna is warm.'] },
    { id: 'frost-porter', name: 'Hugo the Porter', home: [470, 350], room: 'frost-hotel', look: look('#6e4525', '#0e0e12', '#38618c', '#22242c'), job: 'I carry luggage, light lanterns, and know every creak in the lodge.', fact: 'The luggage sled has its own parking spot. Earned it.', lines: ['Bags? Sled? Both? I have carried stranger.', 'Mind the ice sculpture. Yuki checks it daily.'] },
  ];
  const FOLK_XMAS = [
    { id: 'frost-mrsclaus', name: 'Mrs Claus', home: [2920, 5100], street: [2840, 3000], look: look('#f0c8a0', '#e8e8e8', '#c22f4e', '#7a2e3a'), job: 'I keep the festival running: lists, cocoa, and one very busy husband.', fact: 'The naughty-and-nice board is mostly nice this year.', lines: ['Cocoa, dear? You look like you have been good this year.', 'Santa lands on Mirror Lake when the bells ring. Watch the sky!'] },
    { id: 'frost-elf1', name: 'Pip the Elf', home: [280, 240], room: 'frost-workshop', look: look('#f0c4a0', '#2e7d4f', '#2e7d4f', '#c22f4e'), job: 'I paint toy trains in the workshop. Stripes are my specialty.', fact: 'I have wrapped ten thousand presents. I dream in ribbon.', lines: ['Mind the paint! That train is nearly a masterpiece.', 'Twelve presents are hidden around the island for the hunt!'] },
    { id: 'frost-elf2', name: 'Juniper the Elf', home: [360, 320], room: 'frost-workshop', look: look('#c68863', '#17130f', '#c22f4e', '#2e7d4f'), job: 'I test every toy sled personally. For quality.', fact: 'The workshop cocoa machine is classified technology.', lines: ['This sled passed inspection. The other sled also passed. I checked twice.', 'Elves hide, seekers find. That is the festival way.'] },
    { id: 'frost-santa', name: 'Santa', home: [240, 320], room: 'frost-cave', look: look('#f0c8a0', '#ffffff', '#c22f4e', '#7a2e3a'), job: 'I deliver presents, check lists, and land sleighs on frozen lakes.', fact: 'Mirror Lake is my favourite runway in the whole north.', lines: ['Ho ho ho! Welcome to the grotto.', 'Be good, be kind, and leave a carrot for the reindeer.'] },
    { id: 'frost-caroler1', name: 'Caroler Ana', home: [2680, 5000], street: [2620, 2740], look: look('#e8b48c', '#4a2f1d', '#8a2e4a', '#26324a'), job: 'I sing carols by the giant tree.', fact: 'Our choir rehearses in the bakery. For the acoustics. And buns.', lines: ['Fa la la! Join in on the chorus?', 'The bells keep time for us.'] },
    { id: 'frost-caroler2', name: 'Caroler Ben', home: [2680, 5060], street: [2620, 2740], look: look('#a0663a', '#17130f', '#2e5a8a', '#2e3448'), job: 'I sing the low harmony and hold the lantern.', fact: 'I know every verse. Even the long one.', lines: ['Hark! That is my favourite part.', 'Tree-lighting at the square, do not miss it.'] },
  ];

  /* ---------- interiors (painted bg rooms) ---------- */
  function room(name, assetKey, pw, ph, ref, rects, spots, opts) {
    opts = opts || {};
    return { name, bg: asset(assetKey) || ('frost-' + assetKey + '.webp'), pw, ph, ref,
      inset: opts.inset || [70, 380, 70], dx: opts.dx || Math.round(pw / 2), exitW: opts.exitW || 40,
      charScale: opts.charScale || 1.8, props: [], npcs: [], rects, spots };
  }
  // Top-down house halls (round 3): furniture at player scale, floor centre
  // open, sofa + fireplace fire + kitchen. Rects = furniture footprints.
  const HALL_A = { inset: [90, 320, 90], dx: 267, exitW: 56, charScale: 2,
    rects: [[575,0,320,365],[465,280,95,95],[895,0,340,285],[185,315,115,95],[55,255,85,155],[655,335,260,110],[610,415,500,235],[20,375,320,360],[1120,185,165,190],[1245,325,291,390]],
    spots: [[735,430,46,'Warm up by','the fireplace','me',['A real fire, a deep sofa, and snow against the window. This is how Frosthaven winters.']],[860,700,46,'Sit on','the sofa','me',['Soft cushions, a plaid blanket, zero hurry.']]] };
  const HALL_B = { inset: [90, 300, 90], dx: 295, exitW: 56, charScale: 2,
    rects: [[300,35,240,360],[255,225,105,175],[0,360,250,330],[495,240,210,250],[455,405,345,175],[720,340,185,145],[790,130,255,245],[1035,280,75,110],[1240,330,285,215]],
    spots: [[915,445,46,'Warm up by','the fireplace','me',['Fire crackling, cocoa on the stove, aurora later.']],[630,635,46,'Sit on','the sofa','me',['The best seat in the house, and everyone knows it.']]] };
  function makeRooms() {
    return {
      'frost-hotel': room('Aurora Grand Lodge', 'interior-hotel', 640, 427, [1536, 1024],
        [[0, 430, 360, 300], [760, 540, 430, 220], [1180, 620, 356, 404], [420, 700, 260, 180]],
        [[230, 620, 46, 'Warm up by', 'the fireplace', 'me', ['A stone fireplace, plaid chairs, and cocoa weather outside.']],
         [950, 600, 46, 'Ring', 'the desk bell', 'me', ['Ding! Clara appears like she was summoned by magic. Or practice.'], null, null, 'frost_bells']]),
      'frost-bakery': room('Frosthaven Bakery', 'interior-bakery-v2', 512, 341, [1536, 1024],
        [[480,55,560,275],[1120,60,360,330],[1210,385,230,110],[105,365,855,215],[960,330,160,45],[105,535,215,115],[95,685,320,235],[1205,545,265,235]],
        [[560,640,46, 'Smell', 'the cardamom buns', 'me', ['Warm spice, butter, and snow melting off your boots.']]],
        { inset: [90, 315, 90], dx: 260, exitW: 56, charScale: 2 }),
      'frost-glass': room('Glass Igloo', 'interior-glass', 600, 400, [1536, 1024],
        [[0, 430, 440, 340], [930, 500, 606, 380], [880, 420, 240, 190]], // sofa+stove / bed / tree footprints
        [[768, 520, 52, 'Watch', 'the aurora through the glass', 'me', ['Pines, snow and green ribbons of light, all from a warm bed.'], null, null, 'frost_photo'],
         [300, 620, 46, 'Sit by', 'the little stove', 'me', ['Warm toes, cold nose, perfect igloo maths.']]],
        { inset: [80, 330, 80], dx: 300, exitW: 56, charScale: 1.9 }),
      'frost-igloo': room('Igloo Home', 'interior-igloo', 560, 373, [1536, 1024],
        [[0, 460, 380, 280], [1060, 460, 476, 280], [560, 680, 300, 170]],
        [[760, 620, 46, 'Sit by', 'the seal-oil lamp', 'me', ['An igloo is warmer than it has any right to be. Snow is a great blanket.']]]),
      'frost-cave': room(CHRISTMAS ? "Santa's Grotto" : 'Crystal Ice Cave', 'interior-cave', 640, 427, [1536, 1024],
        [[0, 440, 420, 320], [700, 520, 420, 260], [1240, 300, 296, 500]],
        [[760, 640, 48, 'Admire', 'the ice crystals', 'me', ['Blue crystals glow like the aurora got trapped in the walls.'], null, null, 'frost_photo']]),
      'frost-station': room('Aurora Research Station', 'interior-station', 600, 400, [1536, 1024],
        [[0, 400, 360, 280], [1020, 400, 516, 280], [520, 640, 320, 170]],
        [[760, 560, 46, 'Read', 'the aurora forecast', 'me', ['Tonight: green ribbons, purple edges, maximum wonder.']]]),
      'frost-lighthouse': room('Penguin Point Lighthouse', 'interior-lighthouse', 600, 400, [1536, 1024],
        [[0, 360, 330, 300], [1080, 360, 456, 300], [520, 120, 500, 240]],
        [[760, 560, 48, 'Polish', 'the great lens', 'me', ['The lamp turns all night, sweeping the sea so ships find home.'], null, null, 'frost_photo'],
         [330, 620, 46, 'Read', "the keeper's log", 'me', ['Forty winters of wind, ice, and one very punctual penguin inspection.']]]),
      'frost-house-sw': room("Milo's Cottage", 'interior-house-a', 512, 341, [1536, 1024], HALL_A.rects, HALL_A.spots, HALL_A),
      'frost-house-north': room("Mayor Ingrid's House", 'interior-house-b', 512, 341, [1536, 1024], HALL_B.rects, HALL_B.spots, HALL_B),
      'frost-house-ne': room("Ana & Ben's Cottage", 'interior-house-c', 512, 341, [1536, 1024], HALL_A.rects, HALL_A.spots, HALL_A),
      'frost-house-east': room("Noor's Family Cottage", 'interior-house-d', 512, 341, [1536, 1024], HALL_B.rects, HALL_B.spots, HALL_B),
      'frost-workshop': room(CHRISTMAS ? 'Toy Workshop' : 'Harbour Store', 'interior-workshop', 600, 400, [1351, 901],
        [[0, 380, 330, 260], [900, 400, 451, 260], [450, 620, 300, 160]],
        [[640, 560, 46, 'Look at', CHRISTMAS ? 'the toy shelves' : 'the store shelves', 'me',
          [CHRISTMAS ? 'Trains, sleds and teddies in every stage of almost-ready.' : 'Rope, lanterns, cocoa and everything a harbour needs.']]]),
    };
  }

  /* ---------- activities data ---------- */
  const SHARDS = [[1937, 4790], [2880, 4780], [4280, 4480], [5720, 4760], [1550, 5780], [2620, 6020],
    [4400, 6000], [5600, 5920], [6100, 5780], [1642, 4737], [3600, 4950], [5200, 5600]];
  const PRESENTS = [[2700, 5030], [3380, 4900], [4450, 5100], [1500, 6060], [2900, 5960], [5450, 6160],
    [2020, 4920], [4692, 6018], [3050, 5000], [5720, 5000], [2520, 6280], [6130, 5960]];
  const QUEST = [
    { at: CENTRE.harbour, title: 'Quest: Welcome to Frosthaven', hint: 'Walk under the welcome arch at the harbour' },
    { at: CENTRE.hotel, title: 'Quest: The Aurora Grand Lodge', hint: 'Visit the hotel east of town' },
    { at: [4750, 5920], title: 'Quest: The Lost Reindeer', hint: 'Find the reindeer herd in Pinewood Valley' },
    { at: CENTRE.lighthouse, title: 'Quest: The Lighthouse', hint: 'Climb to Old Tomas at Penguin Point' },
    { at: CENTRE.peaks, title: 'Quest: Aurora Summit', hint: 'Reach the observatory on Aurora Peaks' },
  ];
  const SKI_GATES = [[5650, 4980], [5550, 5080], [5450, 5180], [5350, 5300], [5280, 5450]];
  // Ambient animals: [sprite, homeX, homeY, range, speed, height, name]
  const ANIMALS = [
    ['penguin', 1650, 5150, 70, 14, 38, 'penguin'], ['penguin', 1720, 5200, 70, 13, 38, 'penguin'],
    ['penguin', 1580, 5220, 60, 15, 36, 'penguin'], ['penguin', 1760, 5110, 70, 14, 37, 'penguin'], ['seal', 1450, 5350, 50, 8, 42, 'seal'], ['seal', 2050, 5250, 60, 8, 42, 'seal'],
    ['reindeer', 4750, 5920, 110, 18, 64, 'reindeer'], ['reindeer', 4880, 5980, 110, 17, 64, 'reindeer'],
    ['reindeer', 4620, 6020, 100, 16, 62, 'reindeer'],
    ['arctic-fox', 4200, 6050, 130, 30, 44, 'fox'],  // round 16: realistic anatomical white fox
    ['snow-hare', 3300, 5250, 90, 34, 34, 'hare'],
    ['snow-hare', 5000, 5650, 90, 34, 34, 'hare'], ['snowy-owl', 3350, 4650, 8, 4, 38, 'owl'],
    ['polar-bear', 5200, 4520, 90, 10, 70, 'polar bear'],
    ['husky-dog', 1380, 5980, 45, 20, 48, 'husky'], ['husky-dog', 1480, 6020, 45, 20, 48, 'husky'],  // round 16: realistic anatomical white husky, red harness
    ['robin', 2960, 4880, 80, 40, 26, 'robin'], ['robin', 4350, 4950, 80, 40, 26, 'robin'],
    ['whale-tail', 1050, 4750, 0, 0, 62, 'whale'],
  ];
  const LIGHT_STRINGS = [
    [[2620, 4920], [2880, 4860], [3140, 4920]], [[4050, 4960], [4280, 4900], [4510, 4960]],
    [[2760, 5980], [2900, 5920], [3040, 5980]], [[1400, 5880], [1550, 5820], [1700, 5880]],
    [[5400, 5960], [5600, 5900], [5800, 5960]],
  ];

  /* ---------- save state ---------- */
  const SAVE_KEY = 'frosthaven-v1';
  let state = { shards: [], presents: [], quest: 0, outfit: false, visited: false, snowman: false, best: {} };
  try {
    const raw = root.localStorage && root.localStorage.getItem(SAVE_KEY);
    if (raw) state = Object.assign(state, JSON.parse(raw));
  } catch (e) { /* private mode etc: play without saving */ }
  function save() { try { root.localStorage && root.localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------- ferry ---------- */
  const FERRY_E2 = { stand: [2892, 2440], moor: [3000, 2440], dir: 1 };
  const FERRY_FROST = { stand: [2470, 6230], moor: [2320, 6250], dir: 2 }; // stand on the lower dock planks (was on the rowing-boat painting)
  const FERRY_PATH = [[3000, 2440], [1800, 3400], [700, 4800], [650, 6100], [1500, 6600], [2320, 6250]];
  const FERRY_DUR = 28;
  let ferryCar = null, ferryRide = null, ride = null; // ride: husky/chairlift/sled scripted path
  const game = () => root.E2Game;
  /* Round 9 (user): event text at TOP CENTRE, not screen centre — the
     centre banner + Santa arrow hid the player. Frosthaven banners get
     .frostTop (compact, just below the top HUD row so minimap/buttons
     never clash, desktop + mobile); game.js banner() removes the class
     so E2/Euroville banners keep their original position. The Santa
     arrow sits below this top banner (drawSantaArrow reads its box). */
  let bannerStyleDone = false;
  function banner(big, small, ms) {
    const g = game(); if (!g || !g.banner) return;
    g.banner(big, small, ms || 2600);
    try {
      const doc = root.document; if (!doc) return;
      if (!bannerStyleDone) {
        bannerStyleDone = true;
        const st = doc.createElement('style');
        st.textContent = '#banner.frostTop{top:max(64px,calc(env(safe-area-inset-top,0px) + 60px));' +
          'padding:7px 20px 8px;max-width:min(88vw,560px)}' +
          '#banner.frostTop b{font-size:clamp(20px,3.6vw,32px)}' +
          '#banner.frostTop small{font-size:11px}';
        (doc.head || doc.body).appendChild(st);
      }
      const b = doc.querySelector('#banner');
      if (b) b.classList.add('frostTop');
    } catch (e) { /* banner still shows in the default spot */ }
  }
  let audioCtx = null;
  function tone(f, d, type, v) {
    try {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      audioCtx = audioCtx || new AC();
      const o = audioCtx.createOscillator(), gn = audioCtx.createGain(), t = audioCtx.currentTime;
      o.type = type || 'square'; o.frequency.value = f;
      gn.gain.setValueAtTime(v || 0.04, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + (d || 0.15));
      o.connect(gn); gn.connect(audioCtx.destination); o.start(t); o.stop(t + (d || 0.15));
    } catch (e) {}
  }
  const jingle = notes => notes.forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.05), i * 110));

  /* ---------- Santa flyby sound: sleigh bells + ONE ho-ho ----------
     Layered OVER the music (music element untouched, no duck/cut).
     Master gain follows Santa's distance to the player: fades in as
     he approaches, out as he leaves sight. Ho-ho fires once per
     flyby/landing when he first comes within hohoDist. Christmas
     only; respects the game sound setting (E2Game.S.sound). */
  const santaSnd = { gain: 0, hohoCount: 0, bellCount: 0, hohoDone: false,
                     bellTimer: 0, active: false, dist: Infinity };
  let santaGainNode = null, santaWetNode = null;
  function santaAudio() {
    try {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      if (!santaGainNode) {
        santaGainNode = audioCtx.createGain(); santaGainNode.gain.value = 0;
        santaGainNode.connect(audioCtx.destination);
        // generated-impulse reverb send (natural space, not chiptune)
        const len = Math.floor(audioCtx.sampleRate * 1.4);
        const ir = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          for (let i = 0; i < len; i++)
            d[i] = (Math.random() * 2 - 1) * Math.exp(-i / audioCtx.sampleRate * 4.2) *
                   Math.min(1, i / (audioCtx.sampleRate * 0.02));
        }
        const conv = audioCtx.createConvolver(); conv.buffer = ir;
        santaWetNode = audioCtx.createGain(); santaWetNode.gain.value = 0.35;
        santaWetNode.connect(conv); conv.connect(santaGainNode);
      }
      return audioCtx;
    } catch (e) { return null; }
  }
  /* One small sleigh bell: inharmonic metallic partials, bright "ting",
     fast natural decay + strike transient. Realistic, not NES. */
  function sleighBell(ctx, at, gain, pan) {
    const f0 = 4800 + Math.random() * 2400;
    const out = ctx.createGain(); out.gain.value = gain;
    let dest = out;
    if (ctx.createStereoPanner) {
      const pn = ctx.createStereoPanner(); pn.pan.value = pan;
      out.connect(pn); dest = pn;
    }
    dest.connect(santaGainNode); dest.connect(santaWetNode);
    [[1.0, 1.0, 14], [2.76, 0.55, 20], [5.40, 0.32, 30],
     [8.93, 0.16, 45], [13.3, 0.07, 70]].forEach(([ratio, amp, dec]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f0 * ratio;
      g.gain.setValueAtTime(amp * 0.16, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 4.6 / dec);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + 5 / dec);
    });
    // metallic strike noise
    const nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.012), ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++)
      nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 600);
    const ns = ctx.createBufferSource(); ns.buffer = nb;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
    const ng = ctx.createGain(); ng.gain.value = 0.10;
    ns.connect(hp); hp.connect(ng); ng.connect(out); ns.start(at);
  }
  /* A shake of the harness: bells tingling ting-ting-ting in quick
     succession, like real sleigh bells passing by. */
  function bellCluster() {
    const ctx = santaAudio(); santaSnd.bellCount++;
    if (!ctx) return;
    const t = ctx.currentTime;
    const pan = Math.max(-0.7, Math.min(0.7, (santa.x - (game() && game().P ? game().P.x : santa.x)) / 700));
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++)
      sleighBell(ctx, t + k * (0.018 + Math.random() * 0.027),
                 0.55 + Math.random() * 0.45, pan + (Math.random() - 0.5) * 0.5);
  }
  /* Realistic human Santa laugh — NO oscillator/chiptune character.
     Procedural glottal-pulse voice rendered into an AudioBuffer:
     deep male F0 (~132->86Hz over three "ho" syllables) with pitch
     jitter + amplitude shimmer, glottal spectral tilt, /o/ vowel
     formant resonators (F1 380 / F2 760 / F3 2350 / F4 3300) plus
     chest resonance, breathy "h" aspiration noise at each onset,
     belly-shake amplitude wobble, warm lowpass. Mirrored sample-for-
     sample by music/render-santa-demo.py for the demo MP3. */
  let hohoBuffer = null;
  function renderHoHoBuffer(ctx) {
    const SR = ctx.sampleRate, total = 1.55;
    const buf = ctx.createBuffer(1, Math.floor(SR * total), SR);
    const out = buf.getChannelData(0);
    const syl = [[0.00, 0.34, 132, 104, 0.88],
                 [0.38, 0.36, 126,  98, 0.96],
                 [0.76, 0.60, 118,  86, 1.00]];
    // 2-pole formant resonators: [freq, bandwidth, gain]
    const forms = [[380, 90, 1.0], [760, 110, 0.50], [2350, 260, 0.16],
                   [3300, 340, 0.05], [115, 70, 0.55]]; // last = chest
    for (const [at, dur, f0a, f0b, gain] of syl) {
      const n = Math.floor(SR * dur), off = Math.floor(SR * at);
      const res = forms.map(([fc, bw, g]) => {
        const R = Math.exp(-Math.PI * bw / SR);
        return { a1: 2 * R * Math.cos(2 * Math.PI * fc / SR), a2: -R * R,
                 g: g * (1 - R), y1: 0, y2: 0 };
      });
      let phase = 0, period = SR / f0a, tilt = 0, aspLP = 0;
      const tiltA = 1 - Math.exp(-2 * Math.PI * 420 / SR); // glottal tilt
      const aspA = 1 - Math.exp(-2 * Math.PI * 2600 / SR);
      for (let i = 0; i < n; i++) {
        const u = i / n, t = i / SR;
        // pitch contour: slight rise then natural fall; jitter per cycle
        const f0 = (f0a + (f0b - f0a) * Math.pow(u, 0.8)) *
                   (1 + 0.03 * Math.sin(Math.PI * Math.min(u * 3, 1)));
        phase += 1;
        let exc = 0;
        if (phase >= period) {           // glottal closure pulse
          phase -= period;
          period = SR / f0 * (1 + (Math.random() - 0.5) * 0.012); // jitter
          exc = 1 + (Math.random() - 0.5) * 0.16;                  // shimmer
        }
        tilt += tiltA * (exc - tilt);    // voice-source spectral tilt
        let v = 0;
        for (const r of res) {
          const y = r.g * tilt + r.a1 * r.y1 + r.a2 * r.y2;
          r.y2 = r.y1; r.y1 = y; v += y;
        }
        // breathy "h": aspiration noise, strongest at the onset
        const noise = Math.random() * 2 - 1;
        aspLP += aspA * (noise - aspLP);
        const asp = (noise - aspLP * 0.7) *
                    (0.20 * Math.exp(-t * 16) + 0.035);
        // envelope: soft attack, belly-shake wobble, natural release
        const env = Math.min(1, t / 0.06) *
                    (1 - 0.12 * Math.sin(2 * Math.PI * 9 * t) * u) *
                    Math.exp(-Math.max(0, u - 0.55) * 4.2);
        if (off + i < out.length) out[off + i] += (v * 2.6 + asp) * env * gain;
      }
    }
    // warm lowpass + normalize
    let lp = 0; const lpA = 1 - Math.exp(-2 * Math.PI * 3800 / SR);
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      lp += lpA * (out[i] - lp); out[i] = lp;
      peak = Math.max(peak, Math.abs(out[i]));
    }
    const norm = peak > 0 ? 0.82 / peak : 1;
    for (let i = 0; i < out.length; i++) out[i] *= norm;
    return buf;
  }
  function hoHoHo() {
    const ctx = santaAudio(); santaSnd.hohoCount++;
    if (!ctx) return;
    if (!hohoBuffer) hohoBuffer = renderHoHoBuffer(ctx);
    const src = ctx.createBufferSource(); src.buffer = hohoBuffer;
    const g = ctx.createGain(); g.gain.value = 0.95;
    src.connect(g); g.connect(santaGainNode); g.connect(santaWetNode);
    src.start(ctx.currentTime + 0.02);
  }
  function tickSantaSparks(dt) {
    // Round 26: gold spark + snow-dust trail behind the sleigh.
    const moving = santa.mode === 'fly' || santa.mode === 'depart' ||
      (santa.mode === 'land' && !santa.landed) ||
      (santa.mode === 'rescue' && !bearEvent.santaStopped);
    if (moving) {
      santa.sparkAcc += dt * 65;
      while (santa.sparkAcc >= 1) { santa.sparkAcc--;
        santa.sparks.push({ x: santa.x - santa.dir * 124 + (Math.random() - .5) * 16,
          y: santa.y - 18 + (Math.random() - .5) * 44,
          vx: -santa.dir * (26 + Math.random() * 46), vy: 12 + Math.random() * 30,
          t: 0, life: .7 + Math.random() * .9, r: 0.8 + Math.random() * 1.5,
          gold: Math.random() < .72 });
      }
      if (santa.sparks.length > 260) santa.sparks.splice(0, santa.sparks.length - 260);
    }
    for (const sp of santa.sparks) { sp.t += dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 16 * dt; }
    santa.sparks = santa.sparks.filter(sp => sp.t < sp.life);
    santa.frame = moving ? Math.floor(clockT * 7) % 4 : 0; // reindeer gallop legs
  }
  function tickSantaSound(dt, P) {
    tickSantaSparks(dt);
    const cfg = FROST_MUSIC.santaSound;
    const g = game();
    const soundOn = !(g && g.S && !g.S.sound);
    const flying = CHRISTMAS && cfg.enabled && santa.mode !== 'wait';
    santaSnd.dist = flying && P ? Math.hypot(P.x - santa.x, P.y - santa.y) : Infinity;
    let target = 0;
    if (flying && soundOn && santaSnd.dist < cfg.audibleDist) {
      const u = Math.max(0, Math.min(1, (cfg.audibleDist - santaSnd.dist) /
                                        (cfg.audibleDist - cfg.fullDist)));
      target = cfg.volume * u * u * (3 - 2 * u);   // smoothstep fade
    }
    santaSnd.gain = target; santaSnd.active = target > 0.001;
    const ctx = target > 0 ? santaAudio() : null;
    if (santaGainNode && audioCtx)
      santaGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.12);
    if (!flying) { santaSnd.hohoDone = false; santaSnd.bellTimer = 0; return; }
    if (santaSnd.active) {
      santaSnd.bellTimer -= dt;
      if (santaSnd.bellTimer <= 0) { santaSnd.bellTimer = cfg.bellEverySec; bellCluster(); }
      if (!santaSnd.hohoDone && santaSnd.dist < cfg.hohoDist) {
        santaSnd.hohoDone = true; hoHoHo();          // once per flyby, with the bells
      }
    }
  }

  function pathPoint(pts, u) {
    let total = 0; const lens = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
    let d = Math.max(0, Math.min(1, u)) * total;
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) {
        const t = lens[i] ? d / lens[i] : 1;
        return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
          ix: (pts[i + 1][0] - pts[i][0]) / (lens[i] || 1), iy: (pts[i + 1][1] - pts[i][1]) / (lens[i] || 1) };
      }
      d -= lens[i];
    }
    const last = pts[pts.length - 1]; return { x: last[0], y: last[1], ix: 1, iy: 0 };
  }
  const heading = (ix, iy) => Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0);
  function ferryCarRef() {
    if (ferryCar) return ferryCar;
    const g = game(); if (!g || !g.cars) return null;
    ferryCar = g.cars.find(c => c.name === 'Frosthaven Ferry') || null;
    return ferryCar;
  }
  function startFerry(toFrost) {
    const g = game(), P = g && g.P; if (!P || (g.room && g.room()) || ferryRide) return;
    const c = ferryCarRef(); if (!c) return;
    if (c.remote) { banner('The ferry is already crossing', 'Please wait a moment', 1800); return; }
    const path = toFrost ? FERRY_PATH.slice() : FERRY_PATH.slice().reverse();
    if (P.car && P.car !== c) { P.car.v = 0; P.car = null; }
    P.ride = null; P.mount = null; P.train = false;
    c.scripted = true; c.x = path[0][0]; c.y = path[0][1]; c.v = 0; c.t = Date.now();
    const first = pathPoint(path, 0.02); c.ix = first.ix; c.iy = first.iy; c.dir = heading(first.ix, first.iy);
    P.car = c; P.x = c.x; P.y = c.y; P.dir = c.dir; P.mv = false;
    ferryRide = { t: 0, dur: FERRY_DUR, path, toFrost };
    banner(toFrost ? 'Sailing through the mist…' : 'Sailing back to E2', 'Press E to skip the crossing', 2800);
    tone(220, 0.4, 'sine', 0.05);
  }
  function ferryFinish() {
    if (!ferryRide) return;
    const dest = ferryRide.toFrost ? FERRY_FROST : FERRY_E2, toFrost = ferryRide.toFrost;
    const g = game(), P = g && g.P, c = ferryCarRef();
    ferryRide = null;
    if (c) { c.x = dest.moor[0]; c.y = dest.moor[1]; c.dir = dest.dir; c.v = 0; c.ix = 0; c.iy = 0; c.t = Date.now(); }
    if (P) {
      if (P.car === c) P.car = null;
      P.ride = null; P.x = dest.stand[0]; P.y = dest.stand[1]; P.dir = toFrost ? 2 : 1; P.mv = false;
    }
    if (toFrost && !state.visited) {
      state.visited = true; save();
      banner('❄ FROSTHAVEN ISLE ❄', CHRISTMAS ? 'The Christmas Festival is on!' : 'The snow island above the mist', 4200);
      jingle([523, 659, 784, 1047]);
    } else banner(toFrost ? 'Frosthaven Harbour' : 'E2 Marina', 'You have arrived. The ferry is free anytime.', 2400);
  }
  const ferryActive = () => !!ferryRide;
  const ferryProgress = () => ferryRide ? Math.min(1, ferryRide.t / ferryRide.dur) : null;
  function ferryHit(d, x, y) {
    return Math.hypot(x - d.stand[0], y - d.stand[1]) < 64 || Math.abs(x - d.moor[0]) < 96 && Math.abs(y - d.moor[1]) < 52;
  }
  function boardAt(x, y) {
    if (santa.landed && Math.hypot(x - santa.x, y - santa.y) < 60)
      return { snd: 'frost_santa', label: 'Talk to', what: 'Santa', lines: ['Ho ho ho!'], li: 0, room: null, name: 'me' };
    if (ferryHit(FERRY_E2, x, y))
      return { snd: 'frost_ferry_to', label: 'Take the ferry', what: 'to Frosthaven Isle', lines: ['Through the mist, to the snow island.'], li: 0, room: null, name: 'me' };
    if (ferryHit(FERRY_FROST, x, y))
      return { snd: 'frost_ferry_back', label: 'Take the ferry', what: 'back to E2', lines: ['Back through the mist to the marina.'], li: 0, room: null, name: 'me' };
    return null;
  }
  function ferryNoSwim(x, y) {
    const zone = d => Math.abs(x - d.stand[0]) < 110 && Math.abs(y - d.stand[1]) < 80 ||
      Math.abs(x - d.moor[0]) < 110 && Math.abs(y - d.moor[1]) < 70;
    const pond = ((x - 3080) / 210) ** 2 + ((y - 5150) / 125) ** 2 <= 1 ||
      ((x - 3400) / 320) ** 2 + ((y - 5200) / 165) ** 2 <= 1 ||
      ((x - 3200) / 240) ** 2 + ((y - 5015) / 58) ** 2 <= 1;
    const nwPlateau = ((x - 1620) / 280) ** 2 + ((y - 4550) / 170) ** 2 <= 1;
    return zone(FERRY_E2) || zone(FERRY_FROST) || pond || nwPlateau; // pond bridge-only; NW lighthouse plateau is sky, not ground
  }

  /* ---------- bridge/dock side-entry guard (round 20) ----------
     User: on the harbour bridge/dock (and similar bridges) you could
     climb on from the side — from the water/ice/bank beside the
     wooden part. Decks are WALKABLE rects over water, so a swimmer
     could step on anywhere along the edge. Fix is a transition
     guard, not new solids: crossing a deck boundary is allowed only
     at the path-end gates below; walking ON the deck and everywhere
     else is untouched (no body blocks added). Gates are circles at
     the painted path ends of each deck. */
  const DECKS = [
    // gates: [x, y, radius] at the painted path ends.
    // Round 27 (user: "many body blocks now"): the round-20/23 zones
    // were huge rects/polys covering shore/yard LAND, so crossing their
    // invisible boundary anywhere but one gate felt like body blocks
    // all over the harbour/penguin/lake/hot-spring surroundings, and
    // the strict outward-plane gate rule snagged diagonal approaches.
    // Zones now hug the actual deck/fence, landward dock edges are
    // open (landOk: shore land <-> dock is normal walking; only
    // climbing from WATER is blocked), and gates accept any approach
    // within their radius. Bridges + hot-spring fence stay strict:
    // side entry blocked, path ends / SW gate only.
    { name: 'harbour dock', rect: [2420, 6090, 280, 170], landEdge: 'n', gates: [[2692, 6115, 70]] },
    { name: 'penguin dock', rect: [1340, 5080, 240, 140], landEdge: 'n', gates: [[1572, 5115, 70]] },
    // Round 28: west gate was centred (5252,6055,r50) north of the
    // painted stone path (y~6080-6110), so walking the path east hit
    // an invisible wall at the planks. Gate now sits on the painted
    // SW entrance and covers the full path width; mid-side (north/
    // south) crossings stay >85px from it and remain blocked.
    { name: 'lake dock', rect: [5240, 6000, 220, 120], gates: [[5248, 6070, 85], [5448, 6042, 62]] },
    // Round 29: gate circles (r46) were SMALLER than the deck capsule
    // (halfwidth 48), so straight east/west/north path approaches crossed
    // the capsule arc outside the gate and body-blocked at the bridge
    // mouth (user screenshot: can't enter pinewood bridge). Segment
    // decks now use an end-zone rule in deckBlock (crossing in the
    // first/last 14% of the centreline = path end, allowed; mid-side
    // blocked), and capsules hug the painted deck width — pond 40->30
    // also frees Noor's cottage yard, which the 40px capsule overlapped
    // (invisible wall 132px south of her door).
    { name: 'pinewood bridge', seg: [[4345, 6065], [4475, 5980], 36], gates: [[4345, 6065, 54], [4475, 5980, 54]] },
    // Round 23: centreline moved onto painted planks (old line ran through
    // river west of rail, so side entry never crossed boundary); mid
    // 'stall landing' gate removed — path ends only, both sides blocked.
    { name: 'town pond bridge', seg: [[3120, 4920], [3460, 5170], 30], gates: [[3120, 4920, 48], [3460, 5170, 48]] },
    // Hot spring: fenced deck — enter ONLY via the SW gate stairs,
    // never over the north/east/south fence (round 20). Inside free.
    // Round 27: east/south edges pulled in to the fence line (the old
    // poly cut through the glass-igloo deck and south yard).
    { name: 'hot spring', poly: [[4300, 4540], [4790, 4540], [4790, 4670], [4680, 4840], [4300, 4840]], gates: [[4390, 4845, 95]] },
  ];
  const segDistPt = (x, y, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
  };
  const inPoly = (poly, x, y) => { let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
    return inside; };
  const inDeck = (d, x, y) => d.poly ? inPoly(d.poly, x, y) : d.rect
    ? (x >= d.rect[0] && x < d.rect[0] + d.rect[2] && y >= d.rect[1] && y < d.rect[1] + d.rect[3])
    : segDistPt(x, y, d.seg[0], d.seg[1]) < d.seg[2];
  // true = this move crosses a deck side (not a gate) and must stop.
  function deckBlock(x0, y0, x1, y1) {
    let fromDeck = false, toDeck = false;
    for (const d of DECKS) { if (inDeck(d, x0, y0)) fromDeck = true; if (inDeck(d, x1, y1)) toDeck = true; }
    if (fromDeck === toDeck) return false; // on-deck, off-deck, or deck->deck
    for (const d of DECKS) {
      if (inDeck(d, x0, y0) === inDeck(d, x1, y1)) continue;
      // crossing this deck's boundary: allowed only through a gate
      const ox = inDeck(d, x0, y0) ? x1 : x0, oy = inDeck(d, x0, y0) ? y1 : y0; // outside point
      // Landward dock edge: shore land <-> dock is normal walking,
      // not a side climb. Round 28: ONLY the named landward edge
      // (north shore for harbour/penguin) — the old any-land-tile
      // rule also opened the south/west water sides where tiles are
      // carved land, so side entry/exit there was unguarded.
      if (d.landEdge === 'n' && oy < d.rect[1] && tileAt(ox, oy) > K.LAKE) continue;
      // Segment bridges (round 29): crossing near either centreline end
      // is the painted path entrance, whatever the approach angle;
      // crossing the mid-side rail is blocked. Gate circles alone
      // snagged straight approaches (see DECKS note).
      if (d.seg) {
        const [a, b] = d.seg, dx = b[0] - a[0], dy = b[1] - a[1];
        const t = ((ox - a[0]) * dx + (oy - a[1]) * dy) / (dx * dx + dy * dy || 1);
        if (t < 0.14 || t > 0.86) continue;
        return true;
      }
      if (d.gates.some(([gx, gy, gr]) => Math.hypot(ox - gx, oy - gy) < gr)) continue;
      return true;
    }
    return false;
  }

  /* ---------- install into E2World ---------- */
  const ACT_SPOTS = [
    { x: 2892, y: 2440, r: 56, label: 'Take the ferry', what: 'to Frosthaven Isle', snd: 'frost_ferry_to' },
    { x: 2470, y: 6230, r: 56, label: 'Take the ferry', what: 'back to E2', snd: 'frost_ferry_back' },
    { x: 2880, y: 5020, r: 52, label: 'Check', what: 'the quest board', snd: 'frost_notice' },
    { x: 2760, y: 5180, r: 64, label: 'Play', what: 'snowball arena', snd: 'frost_snowball' },
    { x: 5720, y: 4920, r: 60, label: 'Race', what: 'the ski gates', snd: 'frost_ski' },
    { x: 5450, y: 5150, r: 58, label: 'Ride', what: 'the chairlift up', snd: 'frost_lift_up' },
    { x: 5720, y: 4840, r: 58, label: 'Ride', what: 'the chairlift down', snd: 'frost_lift_down' },
    { x: 1500, y: 6100, r: 60, label: 'Ride', what: 'the husky sled', snd: 'frost_husky' },
    { x: 1750, y: 6100, r: 52, label: 'Ice-fish', what: 'through the hole', snd: 'frost_fishing' },
    { x: 5600, y: 6020, r: 70, label: 'Skate on', what: 'Mirror Lake', snd: 'frost_skate' },
    { x: 4560, y: 4820, r: 60, label: 'Sit in', what: 'the hot spring', snd: 'frost_hotspring' },
    { x: 2650, y: 5150, r: 52, label: 'Build', what: 'a snowman', snd: 'frost_snowman' },
    { x: 2900, y: 6000, r: 56, label: 'Walk under', what: 'the welcome arch', snd: 'frost_arch' },
    { x: 1650, y: 5180, r: 58, label: 'Talk to', what: 'the penguins', snd: 'frost_penguins' },
    { x: 4750, y: 5960, r: 64, label: 'Talk to', what: 'the reindeer', snd: 'frost_reindeer' },
    { x: 1450, y: 6000, r: 58, label: 'Pet', what: 'the huskies', snd: 'frost_huskies' },
    { x: 1960, y: 4780, r: 54, label: 'Take a photo at', what: 'the lighthouse', snd: 'frost_photo' },
    { x: 5720, y: 4800, r: 54, label: 'Take a photo at', what: 'Aurora Summit', snd: 'frost_photo' },
  ];
  const ACT_SPOTS_XMAS = [
    { x: 2760, y: 5000, r: 62, label: 'Light', what: 'the giant Christmas tree', snd: 'frost_treelight' },
    { x: 2920, y: 5120, r: 54, label: 'Read', what: 'the Naughty & Nice board', snd: 'frost_naughty' },
    { x: 3050, y: 5030, r: 56, label: 'Browse', what: 'the Christmas market', snd: 'frost_market' },
    { x: 6100, y: 5950, r: 60, label: 'Visit', what: "Santa's Grotto", snd: 'frost_grotto' },
  ];
  /* ---------- lake sleds (round 9) ---------- */
  const SLED_HILL = [5180, 5780], SLED_LAKE = [5750, 6060], SLED_FINISH = [5380, 5980];
  const LAKE_ICE = [5620, 6000, 470, 300]; // Mirror Lake frozen ellipse
  const onLakeIce = (x, y, s) => Math.hypot((x - LAKE_ICE[0]) / (LAKE_ICE[2] * (s || 1)),
    (y - LAKE_ICE[1]) / (LAKE_ICE[3] * (s || 1))) < 1;
  let sledCars = [], sledWait = 0; // sledWait: hilltop pause so a passenger can hop on
  function bindSleds(list) {
    sledCars = (list || []).filter(c => c.kind === 'frostsled' || c.kind === 'frostmobile');
    for (const c of sledCars) {
      c.frostSled = c.kind === 'frostmobile' ? 'mobile' : c.name === 'Lake Sled' ? 'lake' : 'hill';
      c.onLake = c.frostSled !== 'hill';
      c.vx = 0; c.vy = 0; c.dir = 2;
      // placeholder until the painted sprite loads (never a car sprite)
      const ph = root.document && root.document.createElement('canvas');
      if (ph) { ph.width = 70; ph.height = 52; c.spr = { left: ph, right: ph, up: ph, down: ph }; }
      c._sprBuilt = false;
    }
  }
  function buildSledSprites() {
    const im = spriteImg('sled'); if (!im || !root.document) return;
    for (const c of sledCars) {
      if (c._sprBuilt) continue;
      if (c.kind === 'frostmobile') { // code-drawn snowmobile, front points LEFT like sled
        const mkM = flip => {
          const cv = root.document.createElement('canvas'); cv.width = 84; cv.height = 54;
          const x = cv.getContext('2d'); x.imageSmoothingEnabled = true;
          if (flip) { x.translate(84, 0); x.scale(-1, 1); }
          x.lineJoin = 'round';
          x.fillStyle = '#22303e'; x.beginPath(); x.ellipse(58, 46, 24, 7, 0, 0, 7); x.fill(); // track
          x.fillStyle = '#3a4a5a'; for (let i = 0; i < 7; i++) x.fillRect(40 + i * 6, 42, 3, 8);
          x.strokeStyle = '#1c2836'; x.lineWidth = 4; x.beginPath(); x.moveTo(6, 48); x.quadraticCurveTo(2, 42, 10, 40); x.lineTo(34, 44); x.stroke(); // ski
          const body = x.createLinearGradient(0, 12, 0, 44);
          body.addColorStop(0, '#4d93b8'); body.addColorStop(0.55, '#2f6f8f'); body.addColorStop(1, '#1d4a63');
          x.fillStyle = body; x.beginPath();
          x.moveTo(8, 40); x.quadraticCurveTo(10, 26, 26, 22); x.lineTo(44, 20);
          x.quadraticCurveTo(66, 18, 76, 28); x.lineTo(78, 40); x.quadraticCurveTo(44, 46, 8, 40); x.closePath(); x.fill();
          x.fillStyle = '#e8f2f8'; x.beginPath(); x.moveTo(12, 34); x.quadraticCurveTo(28, 27, 44, 26); x.lineTo(42, 32); x.quadraticCurveTo(26, 34, 14, 38); x.closePath(); x.fill(); // nose stripe
          x.fillStyle = 'rgba(190,225,245,.85)'; x.beginPath(); // windshield
          x.moveTo(30, 22); x.quadraticCurveTo(34, 6, 44, 5); x.quadraticCurveTo(48, 12, 47, 21); x.closePath(); x.fill();
          x.strokeStyle = '#17384d'; x.lineWidth = 2; x.stroke();
          x.fillStyle = '#20262e'; x.beginPath(); // seat
          x.moveTo(46, 20); x.quadraticCurveTo(64, 15, 76, 22); x.lineTo(74, 29); x.quadraticCurveTo(58, 26, 47, 27); x.closePath(); x.fill();
          x.strokeStyle = '#10161e'; x.lineWidth = 3; x.beginPath(); x.moveTo(42, 21); x.quadraticCurveTo(38, 15, 33, 14); x.stroke(); // handlebar
          x.fillStyle = '#ffd98a'; x.beginPath(); x.ellipse(13, 33, 4, 3, -0.4, 0, 7); x.fill(); // headlight
          return cv;
        };
        const rotM = deg => {
          const cv = root.document.createElement('canvas'); cv.width = 54; cv.height = 84;
          const x = cv.getContext('2d'); x.translate(27, 42); x.rotate(deg); x.drawImage(mkM(false), -42, -27);
          return cv;
        };
        c.spr = { left: mkM(false), right: mkM(true), up: rotM(Math.PI / 2), down: rotM(-Math.PI / 2) };
        c._sprBuilt = true; continue;
      }
      const mk = flip => {
        const cv = root.document.createElement('canvas'); cv.width = 70; cv.height = 52;
        const x = cv.getContext('2d'); x.imageSmoothingEnabled = true;
        if (flip) { x.translate(70, 0); x.scale(-1, 1); }
        x.drawImage(im, 0, 0, 70, 52);
        if (c.frostSled === 'lake') { // blue lake sled vs red hill sled:
          // repaint red parts blue at full opacity. The old source-atop
          // blue wash read as a transparent/faded sled (user report).
          const id = x.getImageData(0, 0, 70, 52), d = id.data;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 40 && d[i] > 80 && d[i] > d[i + 1] + 28 && d[i] > d[i + 2] + 20) {
              const r = d[i]; d[i] = Math.round(d[i + 2] * 0.55); d[i + 2] = r;
            }
          }
          x.putImageData(id, 0, 0);
        }
        return cv;
      };
      const rot = deg => {
        const cv = root.document.createElement('canvas'); cv.width = 52; cv.height = 70;
        const x = cv.getContext('2d'); x.imageSmoothingEnabled = true;
        x.translate(26, 35); x.rotate(deg); x.drawImage(mk(false), -35, -26);
        return cv;
      };
      // sprite front curls point LEFT
      c.spr = { left: mk(false), right: mk(true), up: rot(Math.PI / 2), down: rot(-Math.PI / 2) };
      c._sprBuilt = true;
    }
  }
  function install() {
    const W = root.E2World;
    if (!W || W._frost) return false;
    W._frost = true;
    // ONE continuous painted island ground (tools/composite-ground.py):
    // terrain base painted from the tile grid + the 8 district paintings
    // alpha-masked by their white vignettes and composited in, then sliced
    // into 8 seamless 1408x1408 chunks. Slicing one painting has no seams;
    // abutting the raw panels did (hard white/ocean block edges).
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const i = r * 4 + c;
      if (asset('ground-' + i)) W.SCENES.push({
        id: 'frost-ground-' + i, img: asset('ground-' + i),
        x: X0 + c * 1408 - 12, y: Y0 + r * 1408 - 12, w: 1432, h: 1432, ref: [1432, 1432], nodecal: true,
        solids: [], doors: [], spots: [],
      });
    }
    // District solids/doors/spots ride transparent scenes (the painting
    // itself is in the ground chunks above; coords unchanged).
    for (const id in PANEL_DATA) {
      const d = PANEL_DATA[id];
      W.SCENES.push({
        id: 'frost-' + id, img: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
        x: PANELS[id][0], y: PANELS[id][1], w: PW, h: PH, ref: REF.slice(), nodecal: true,
        // solids from AUDIT (corridor-clipped), converted world -> ref px
        solids: AUDIT.filter(a => a.panel === id).map(a => [
          Math.round((a.x - PANELS[id][0]) / PK), Math.round((a.y - PANELS[id][1]) / PK),
          Math.round(a.w / PK), Math.round(a.h / PK)]),
        doors: d.doors, spots: d.spots,
      });
    }
    // Custom-sprite solids ride a transparent scene (grounds draw skips it:
    // no image). applyTiles runs after the SCENES tile pass, so this rect
    // cannot grass-over the coast/lake tile truth.
    const propSolids = activeAudit().filter(a => !a.panel)
      .map(a => [Math.round(a.x) - X0, Math.round(a.y) - Y0, Math.round(a.w), Math.round(a.h)]);
    W.SCENES.push({ id: 'frost-props', img: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', /* 1px transparent: solids only, draws nothing */ x: X0, y: Y0, w: TW * T, h: TH * T,
      ref: [TW * T, TH * T], nodecal: true, solids: propSolids, doors: [], spots: [] });
    for (const p of PLACES) W.PLACES.push(p.slice());
    const folk = CHRISTMAS ? FOLK.concat(FOLK_XMAS) : FOLK;
    for (const f of folk) W.TOWNSFOLK.push(Object.assign({ sub: 'Frosthaven Isle' }, f));
    for (const s of ACT_SPOTS.concat(CHRISTMAS ? ACT_SPOTS_XMAS : []))
      W.SPOTS.push(Object.assign({ name: 'me', lines: [''], li: 0, room: null }, s));
    // Scripted ferry appended LAST so existing vehicle indices never move.
    W.VEHICLES.push(['Frosthaven Ferry', 'ferry', '#7a4a8a', '', FERRY_E2.moor[0], FERRY_E2.moor[1]]);
    // Round 9 sleds: REAL vehicles (cars[]) so enter/exit, driver +
    // passenger seats and net sync (cv/pr/parked) reuse the car/plane
    // system. ONE hill sled (hilltop -> lake, never duplicated) + one
    // lake sled parked on Mirror Lake. Appended last: indices stable.
    W.VEHICLES.push(['Hill Sled', 'frostsled', '#c22f4e', '', SLED_HILL[0], SLED_HILL[1]]);
    W.VEHICLES.push(['Lake Sled', 'frostsled', '#2b6cb0', '', SLED_LAKE[0], SLED_LAKE[1]]);
    W.VEHICLES.push(['Snowmobile', 'frostmobile', '#2f6f8f', '', 1758, 6017]); // round 17: research-centre snowmobile drivable on land
    const rooms = makeRooms();
    for (const id in rooms) W.ROOMS[id] = rooms[id];
    // Dock planks over water: harbour, penguin dock, lake dock.
    W.WALKABLE.push({ x: 2400, y: 6050, w: 300, h: 210 });   // harbour dock + arch path
    W.WALKABLE.push({ x: 1320, y: 5050, w: 260, h: 170 });   // penguin dock
    W.WALKABLE.push({ x: 5240, y: 6000, w: 220, h: 120 });   // lake dock
    // Round 11 swim fix: decks are walkable land (swim = water tile AND
    // not inWalk). Rects hug the painted decks, never the pool itself.
    W.WALKABLE.push({ x: 4615, y: 4575, w: 275, h: 310 });   // hot spring east deck
    W.WALKABLE.push({ x: 4330, y: 4775, w: 430, h: 150 });   // hot spring south deck
    W.WALKABLE.push({ x: 4330, y: 4575, w: 300, h: 80 });    // hot spring north deck
    W.WALKABLE.push({ x: 4700, y: 4800, w: 330, h: 390 });   // glass igloo decks
    // Minimap image (data URL) into the northern display band.
    try {
      const img = root.document && root.document.getElementById('mapFrostImg');
      if (img && asset('frost-map')) img.src = asset('frost-map');
    } catch (e) {}
    return true;
  }

  /* ---------- minimap display transform ---------- */
  // Display space DW x DH: Frosthaven band on top, existing display shifted
  // down intact by DY0. game.js routes pins/dot/teleport through these.
  const DW = 14720, DH = 9280, DY0 = 2368;
  function mapXY(x, y) {
    if (inFrost(x, y)) return [1024 + (x - X0) * 2, 128 + (y - Y0) * 0.75];
    const my = x >= 6624 ? y + 176 : y; // Euroville EV_DY=-176 shift (EV_X0 6624 since main PR #10)
    return [x, my + DY0];
  }
  function mapInv(dx, dy) {
    if (dy < 2240 && dx >= 1024 && dx < 12288) return [X0 + (dx - 1024) / 2, Y0 + (dy - 128) / 0.75];
    let y = dy - DY0;
    if (dx >= 6624) y -= 176;
    return [dx, y];
  }
  function musicKey(P, room) {
    const onIsland = (room && /^frost-/.test(room.id || '')) ||
                     (P && (inFrost(P.x, P.y) || ferryRide));
    if (!onIsland) return null;
    if (!CHRISTMAS) return FROST_MUSIC.defaultTrack;
    return currentSong();   // alternating Carol <-> Last Christmas, whole island
  }

  /* ---------- activities / spot routing ---------- */
  let snowball = null, skiRun = null, flash = 0, bellCool = 0;
  const skating = { on: false, vx: 0, vy: 0, marks: [], markT: 0 }; // round 18 Mirror Lake skates
  const santa = { mode: 'wait', t: 45, x: 0, y: 0, vx: 115, dir: 1, landed: false, giftGiven: false, drops: [], sparks: [], sparkAcc: 0, frame: 0 }; // sprite faces LEFT: flip when flying east
  // Direction arrow under the "Santa is coming" banner: shown only while
  // that banner is up AND Santa is still off-screen; angle tracks him live
  // and the arrow vanishes the moment any of the sleigh enters the view.
  const santaArrow = { visible: false, angle: 0, onScreen: false, banner: false };
  let fireworks = [];

  /* ---------- snowball fight (round 25: real throwing) ----------
     Noor & Elias play at the arena ALL the time (ambient throws at each
     other, dodges, splats) so the place reads instantly. Press E at the
     arena prompt to join: player throws arcing snowballs at people
     around (auto-aim nearest, they can dodge), NPCs wind up and throw
     back at the player (inaccuracy: moving dodges). Leaving the arena
     ends the player's match; the duo keeps playing. Permanent winter
     activity: works Christmas on or off. */
  const SB_ARENA = [2760, 5180], SB_KIDS = ['frost-kid1', 'frost-kid2'];
  const sb = { balls: [], parts: [], marks: [], cool: {}, wind: {}, invuln: {},
    hintCool: 0, btn: null, thrown: 0, npcThrown: 0, ambientThrown: 0 };
  const sbNpc = id => { const g = game(); return g && g.npcs ? g.npcs().find(n => n.id === id && !n.room) : null; };
  function sbPeople(P) { // joined-match participants: kids + folk around
    const g = game(); if (!g || !g.npcs) return [];
    return g.npcs().filter(n => !n.room && /^frost-/.test(n.id || '') &&
      Math.hypot(n.x - SB_ARENA[0], n.y - SB_ARENA[1]) < 440 &&
      Math.hypot(n.x - P.x, n.y - P.y) < 350)
      .sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, 6);
  }
  function sbFace(n, tx, ty) { const dx = tx - n.x, dy = ty - n.y;
    n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); }
  function sbSplat(x, y, big) {
    for (let i = 0; i < (big ? 26 : 15); i++) { const a = Math.random() * 6.283, v = 24 + Math.random() * 78;
      sb.parts.push({ x, y, z: 14 + Math.random() * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55,
        vz: 40 + Math.random() * 90, t: 0.55 + Math.random() * 0.4 }); }
  }
  function sbLaunch(from, sx, sy, target, tx, ty) {
    const dist = Math.hypot(tx - sx, ty - sy);
    const ball = { from, target, sx, sy, tx, ty, x: sx, y: sy, z: 18, t: 0,
      dur: Math.max(0.34, Math.min(0.95, dist / 360)), dodge: false };
    // NPC targets sometimes dodge: sidestep, ball keeps the old point.
    const tn = target !== 'player' && target !== 'ground' ? sbNpc(target) : null;
    if (tn && Math.random() < 0.34) {
      ball.dodge = true;
      const dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy) || 1, side = Math.random() < 0.5 ? 1 : -1;
      tn.tx = tn.x + (-dy / l) * 42 * side; tn.ty = tn.y + (dx / l) * 42 * side; tn.t = 0.1;
    }
    sb.balls.push(ball);
    if (from === 'player') sb.thrown++; else if (snowball) sb.npcThrown++; else sb.ambientThrown++;
    tone(620 + Math.random() * 240, 0.07, 'sine', 0.025);
    return ball;
  }
  function sbNpcThrow(n, P) {
    // Joined: mostly at the player, sometimes at the other kid.
    // Ambient: at the other kid. Player aim leads + inaccuracy.
    let target = null, tx = 0, ty = 0;
    const other = sbNpc(SB_KIDS.find(id => id !== n.id));
    if (snowball && (SB_KIDS.includes(n.id) ? Math.random() < 0.78 : true)) {
      target = 'player';
      const lead = P.mv ? 0.22 : 0, dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]], d = dirs[P.dir] || [0, 0];
      const inacc = 8 + Math.random() * 30, ang = Math.random() * 6.283;
      tx = P.x + d[0] * 128 * lead + Math.cos(ang) * inacc;
      ty = P.y + d[1] * 128 * lead + Math.sin(ang) * inacc * 0.7;
    } else if (other) { target = other.id; tx = other.x; ty = other.y; }
    else return;
    sbFace(n, tx, ty);
    sbLaunch(n.id, n.x, n.y - 16, target, tx, ty);
  }
  function sbThrowPlayer() {
    const g = game(), P = g && g.P;
    if (!snowball || !P || snowball.cool > 0 || snowball.reload > 0) return false;
    const people = sbPeople(P).filter(n => !(sb.invuln[n.id] > 0));
    snowball.cool = 0.42; snowball.ammo--;
    if (snowball.ammo <= 0) snowball.reload = 1.15;
    if (people.length) { const n = people[0]; sbLaunch('player', P.x, P.y - 16, n.id, n.x, n.y); }
    else { const dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]], d = dirs[P.dir] || [0, 1];
      sbLaunch('player', P.x, P.y - 16, 'ground', P.x + d[0] * 190, P.y + d[1] * 190); }
    sbSyncBtn(); return true;
  }
  function sbStart() {
    snowball = { t: 30, score: 0, them: 0, ammo: 6, cool: 0, reload: 0 };
    sb.cool = { 'frost-kid1': 1.1, 'frost-kid2': 1.9 }; sb.wind = {};
    banner('❄ Snowball fight!', 'E / F throws — Noor, Elias & friends throw back. Move to dodge!', 3200);
    jingle([784, 988]); sbSyncBtn();
    const sp = root.E2World && root.E2World.SPOTS.find(q => q.snd === 'frost_snowball');
    if (sp) { sp.label = 'Throw snowballs in'; sp.what = 'the arena'; }
  }
  function sbEnd(why) {
    if (!snowball) return;
    const s = snowball; snowball = null;
    sb.balls = sb.balls.filter(b => b.from !== 'player' && b.target !== 'player');
    if (!state.best.snowball || s.score > state.best.snowball) { state.best.snowball = s.score; save(); }
    banner('Snowball fight: You ' + s.score + ' — ' + s.them + ' them',
      s.score > s.them ? 'Champion! Noor is impressed.' :
      s.score === s.them ? 'A draw. Sir Chills declares a rematch.' : 'Noor remains undefeated. Rematch?', 3400);
    if (s.score > s.them) jingle([659, 784, 1047]);
    const sp = root.E2World && root.E2World.SPOTS.find(q => q.snd === 'frost_snowball');
    if (sp) { sp.label = 'Play'; sp.what = 'snowball arena'; }
    sbSyncBtn();
  }
  function sbSyncBtn() {
    try {
      const doc = root.document; if (!doc || !doc.body) return;
      if (!sb.btn) {
        sb.btn = doc.createElement('button'); sb.btn.type = 'button';
        sb.btn.style.cssText = 'position:fixed;right:18px;bottom:96px;z-index:60;display:none;' +
          'padding:12px 18px;border-radius:999px;border:2px solid rgba(255,255,255,.75);cursor:pointer;' +
          'background:rgba(20,52,86,.88);color:#fff;font:700 15px system-ui,sans-serif;' +
          'box-shadow:0 4px 16px rgba(0,0,0,.35);touch-action:manipulation';
        sb.btn.addEventListener('pointerdown', e => { e.preventDefault(); sbThrowPlayer(); });
        doc.body.appendChild(sb.btn);
      }
      sb.btn.style.display = snowball ? 'block' : 'none';
      if (snowball) sb.btn.textContent = snowball.reload > 0 ? '❄ Making snowballs…' :
        '❄ Throw (' + snowball.ammo + ')';
    } catch (e) { /* button is a bonus; E/F still throw */ }
  }
  try { // E/F throw anywhere in the arena while joined (prompt E also
        // routes here via spot(); the 0.42s cooldown prevents doubles)
    if (root.document) root.document.addEventListener('keydown', e => {
      if (!snowball || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = (e.key || '').toLowerCase();
      if (k === 'e' || k === 'f') sbThrowPlayer();
    });
  } catch (e) {}
  function tickSnowball(dt, P, g) {
    const room = g.room && g.room();
    const arenaDist = Math.hypot(P.x - SB_ARENA[0], P.y - SB_ARENA[1]);
    if (sb.hintCool > 0) sb.hintCool -= dt;
    if (!snowball && !room && arenaDist < 200 && arenaDist > 70 && sb.hintCool <= 0) {
      sb.hintCool = 45;
      banner('❄ Snowball arena', 'Noor & Elias are playing — press E at the arena to join in', 2800);
    }
    if (snowball) {
      snowball.t -= dt;
      if (snowball.cool > 0) snowball.cool -= dt;
      if (snowball.reload > 0) { snowball.reload -= dt;
        if (snowball.reload <= 0) { snowball.ammo = 6; sbSyncBtn(); } }
      if (snowball.t <= 0 || room || P.car || arenaDist > 470) sbEnd();
    }
    // Who throws: joined = kids + people around; ambient = the duo only,
    // all the time, so the arena is recognisable from afar.
    const throwers = snowball ? sbPeople(P)
      : SB_KIDS.map(sbNpc).filter(Boolean);
    for (const n of throwers) {
      if (sb.invuln[n.id] > 0) continue;
      if (sb.wind[n.id] > 0) { sb.wind[n.id] -= dt;
        if (sb.wind[n.id] <= 0) sbNpcThrow(n, P); continue; }
      sb.cool[n.id] = (sb.cool[n.id] === undefined ? 0.6 + Math.random() * 1.6 : sb.cool[n.id]) - dt;
      if (sb.cool[n.id] > 0) continue;
      const foe = snowball ? P : sbNpc(SB_KIDS.find(id => id !== n.id));
      const fd = foe ? Math.hypot(foe.x - n.x, foe.y - n.y) : 999;
      if (fd < 55 || fd > 370) { sb.cool[n.id] = 0.5; continue; }
      sb.wind[n.id] = 0.45; // visible wind-up, snowball in hand
      sb.cool[n.id] = snowball ? 1.7 + Math.random() * 1.3 : 1.5 + Math.random() * 1.4;
      if (foe) sbFace(n, foe.x, foe.y);
    }
    for (const id in sb.invuln) if (sb.invuln[id] > 0) sb.invuln[id] -= dt;
    // Projectiles: parametric arc, tracks a non-dodging NPC target.
    sb.balls = sb.balls.filter(ball => {
      ball.t += dt / ball.dur;
      const tn = ball.target !== 'player' && ball.target !== 'ground' ? sbNpc(ball.target) : null;
      if (tn && !ball.dodge) { ball.tx = tn.x; ball.ty = tn.y; }
      const u = Math.min(1, ball.t);
      ball.x = ball.sx + (ball.tx - ball.sx) * u;
      ball.y = ball.sy + (ball.ty - ball.sy) * u;
      ball.z = 18 + Math.sin(u * Math.PI) * 46 - u * 10;
      if (Math.random() < 0.75) sb.parts.push({ x: ball.x, y: ball.y, z: ball.z,
        vx: 0, vy: 0, vz: -12, t: 0.3 });
      if (ball.t < 1) return true;
      // Arrival: hit if the target is actually there.
      if (ball.target === 'player') {
        if (snowball && Math.hypot(P.x - ball.tx, P.y - ball.ty) < 30) {
          snowball.them++; sbSplat(P.x, P.y - 12, true);
          sb.marks.push({ id: 'player', t: 1.3 });
          tone(300, 0.12, 'square', 0.05);
        } else sbSplat(ball.tx, ball.ty, false);
      } else if (tn && Math.hypot(tn.x - ball.tx, tn.y - ball.ty) < 30) {
        sbSplat(tn.x, tn.y - 12, true);
        sb.marks.push({ id: tn.id, t: 1.3 });
        sb.invuln[tn.id] = 0.9;
        tn.tx = tn.x + (Math.random() - 0.5) * 70; tn.ty = tn.y + (Math.random() - 0.5) * 50; tn.t = 0.1;
        tone(520 + Math.random() * 200, 0.1, 'square', 0.045);
        if (ball.from === 'player' && snowball) snowball.score++;
      } else sbSplat(ball.tx, ball.ty, false);
      return false;
    });
    for (const pt of sb.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.z += pt.vz * dt; pt.vz -= 260 * dt; if (pt.z < 0) { pt.z = 0; pt.vz = 0; } }
    sb.parts = sb.parts.filter(pt => pt.t > 0);
    for (const m of sb.marks) m.t -= dt;
    sb.marks = sb.marks.filter(m => m.t > 0);
  }
  function drawSnowballs(g, cam, clock) {
    const P = game() && game().P;
    // Wind-up: snowball raised in hand + aim line of dots.
    for (const id in sb.wind) {
      if (!(sb.wind[id] > 0)) continue;
      const n = sbNpc(id); if (!n) continue;
      const x = n.x - cam.x, y = n.y - cam.y, lift = (0.45 - sb.wind[id]) / 0.45;
      g.strokeStyle = 'rgba(38,52,74,.9)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + 6, y - 14); g.lineTo(x + 13, y - 22 - lift * 9); g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 14, y - 25 - lift * 9, 5.5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,130,170,.8)'; g.lineWidth = 1.4; g.stroke();
    }
    // Splat marks stuck on people / player.
    for (const m of sb.marks) {
      const who = m.id === 'player' ? P : sbNpc(m.id); if (!who) continue;
      const x = who.x - cam.x, y = who.y - cam.y;
      g.fillStyle = 'rgba(255,255,255,.95)';
      for (const [ox, oy, r] of [[0, -18, 5.5], [-6, -13, 3.6], [6, -12, 4], [0, -9, 4.2], [-3, -24, 3]]) {
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }
      g.fillStyle = '#2b6cb0'; g.font = '900 11px sans-serif'; g.textAlign = 'center';
      g.fillText('Splat!', x, y - 38 - Math.sin(clock * 9) * 1.5);
    }
    // Balls in flight: ground shadow + arcing white ball + trail parts.
    for (const ball of sb.balls) {
      const x = ball.x - cam.x, y = ball.y - cam.y;
      g.fillStyle = 'rgba(30,48,72,.22)';
      g.beginPath(); g.ellipse(x, y + 3, 6, 2.4, 0, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y - ball.z, 6, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,130,170,.85)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(190,220,245,.9)';
      g.beginPath(); g.arc(x - 2, y - ball.z - 2, 2, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.95)';
    for (const pt of sb.parts) {
      g.beginPath(); g.arc(pt.x - cam.x, pt.y - pt.z - cam.y, 2.1, 0, 7); g.fill(); }
  }
  function startRide(kind, path, dur, done) {
    const g = game(), P = g && g.P; if (!P || ride || ferryRide) return;
    if (P.car) { P.car.v = 0; P.car = null; }
    P.ride = null; P.mount = null; P.train = false;
    ride = { kind, path, t: 0, dur, done };
    P.x = path[0][0]; P.y = path[0][1];
  }
  function spot(snd) {
    const g = game(), P = g && g.P;
    if (snd === 'frost_ferry_to') { startFerry(true); return true; }
    if (snd === 'frost_ferry_back') { startFerry(false); return true; }
    if (snd === 'frost_notice' || snd === 'frost_quest_hint') {
      const q = QUEST[state.quest];
      if (q) banner(q.title, q.hint + '  ·  Shards ' + state.shards.length + '/12' +
        (CHRISTMAS ? '  ·  Presents ' + state.presents.length + '/12' : ''), 3800);
      else banner('Quest complete!', 'You toured all of Frosthaven. Shards ' + state.shards.length + '/12', 3400);
      tone(784, 0.15, 'triangle', 0.05); return true;
    }
    if (snd === 'frost_snowball') {
      if (!snowball) sbStart(); else sbThrowPlayer();
      return true;
    }
    if (snd === 'frost_sled') {
      const hill = sledCars.find(c => c.frostSled === 'hill');
      if (hill && hill.onLake) banner('The Hill Sled is on Mirror Lake', 'It stays on the ice now — ride it there', 2800);
      else banner('Hill Sled', 'Hop on — first rider drives, a friend can sit behind', 2800);
      return true;
    }
    if (snd === 'frost_ski') {
      skiRun = { t: 0, gate: 0 };
      banner('Ski gates!', 'Ski through all 5 gates down to the lake road', 3000);
      return true;
    }
    if (snd === 'frost_lift_up' || snd === 'frost_lift_down') {
      const up = snd === 'frost_lift_up';
      banner('Chairlift', up ? 'Up to Aurora Summit' : 'Down to the lake road', 2200);
      startRide('chairlift', up ? [[5450, 5150], [5720, 4880]] : [[5720, 4880], [5450, 5150]], 14,
        () => banner(up ? 'Aurora Summit' : 'Chairlift base', 'Mind the step off', 2200));
      return true;
    }
    if (snd === 'frost_husky') {
      banner('Husky sled!', 'Igloo Village → harbour → town, hold on', 2600);
      startRide('husky', [[1500, 6100], [2200, 6050], [2900, 5980], [2880, 5450], [2880, 5020]], 22,
        () => { banner('Frosthaven Town', 'The huskies accept applause and snacks', 2600); jingle([523, 659, 784]); });
      return true;
    }
    if (snd === 'frost_fishing') {
      const catch_ = ['a silver trout!', 'a very surprised cod!', 'an old boot. Classic.', 'a tiny crab in a Santa hat!', 'nothing… the fish are winning.'][Math.floor(Math.random() * 5)];
      banner('Ice fishing', 'You caught ' + catch_, 2800); tone(660, 0.15, 'triangle', 0.05); return true;
    }
    if (snd === 'frost_skate') {
      skating.on = !skating.on; skating.vx = 0; skating.vy = 0;
      const sp = root.E2World && root.E2World.SPOTS.find(q => q.snd === 'frost_skate');
      if (sp) { sp.label = skating.on ? 'Take off skates on' : 'Skate on'; sp.what = 'Mirror Lake'; }
      banner(skating.on ? '⛸ Skates on!' : 'Skates off', skating.on ? 'Glide with WASD — E here to take them off' : 'Back to walking', 2400);
      tone(skating.on ? 880 : 520, 0.2, 'sine', 0.04); return true;
    }
    if (snd === 'frost_hotspring') { banner('Hot spring', 'Steam, snow, aurora. Stay as long as you like.', 3000); tone(440, 0.3, 'sine', 0.04); return true; }
    if (snd === 'frost_snowman') {
      if (!state.snowman) { state.snowman = true; save(); banner('You built Sir Chills II', 'A fine snowman. Elias approves.', 3000); jingle([523, 659, 784]); }
      else banner('Sir Chills II', 'Still standing. Still a knight.', 2200);
      return true;
    }
    if (snd === 'frost_arch') { banner('❄ Frosthaven Isle ❄', CHRISTMAS ? 'Welcome to the Christmas Festival' : 'Welcome to the snow island', 3000); jingle([523, 659, 784, 1047]); return true; }
    if (snd === 'frost_penguins') { banner('Penguins', 'They inspect you, approve, and waddle on.', 2600); tone(900, 0.08, 'square', 0.04); return true; }
    if (snd === 'frost_reindeer') { banner('Reindeer', CHRISTMAS ? 'One has a suspiciously red nose.' : 'The herd grazes, bells tinkling softly.', 2600); tone(700, 0.12, 'triangle', 0.04); return true; }
    if (snd === 'frost_huskies') { banner('Huskies', 'Much tail-wagging. Nanook leads the choir.', 2600); tone(600, 0.1, 'square', 0.04); return true; }
    if (snd === 'frost_photo') { flash = 0.35; banner('📸 Photo spot', 'Postcard saved to your heart', 2200); tone(1200, 0.07, 'square', 0.05); return true; }
    if (snd === 'frost_bells') { jingle([784, 988, 1174, 988]); banner('Bells', 'The tower chimes over the snow', 2200); return true; }
    if (snd === 'frost_treelight') {
      fireworks = Array.from({ length: 90 }, () => ({ x: 2760 + (Math.random() - 0.5) * 500, y: 4700 + Math.random() * 200,
        vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 70, t: 1.6 + Math.random(), c: ['#ffd23f', '#ff6b9d', '#7fd8ff', '#9dff8a'][Math.floor(Math.random() * 4)] }));
      banner('🎄 Tree-lighting ceremony!', 'The giant tree blazes with colour', 3400); jingle([523, 659, 784, 1047, 1319]); return true;
    }
    if (snd === 'frost_naughty') { banner('Naughty & Nice', 'You are on the Nice list. Mrs Claus checked twice.', 3000); return true; }
    if (snd === 'frost_market') { banner('Christmas market', 'Gingerbread, cocoa, and ornaments shaped like penguins.', 3000); tone(784, 0.15, 'triangle', 0.05); return true; }
    if (snd === 'frost_grotto') { if (g && g.enter) g.enter('frost-cave'); return true; }
    if (snd === 'frost_santa') {
      if (!santa.giftGiven) { santa.giftGiven = true; banner('🎁 Santa gives you a present!', 'Merry Christmas from Frosthaven', 3400); jingle([659, 784, 1047, 1319]); }
      else banner('Santa', 'Ho ho ho! Mind the runway ice.', 2400);
      return true;
    }
    return false;
  }

  /* ---------- per-frame tick (additive hook in update) ---------- */
  // Waypoint loops on roads / paths / open clearings per animal (never
  // through trees, houses, logs or water). [x,y] loops, walked in order
  // with pauses; leg phase advances with distance travelled.
  const ANIMAL_PATHS = {
    penguin: [[1580, 5180], [1700, 5140], [1800, 5200], [1700, 5270], [1590, 5260]],
    seal: [[1420, 5320], [1520, 5360], [1460, 5420]],
    reindeer: [[4580, 6060], [4720, 6100], [4860, 6060], [4900, 5980], [4760, 6010], [4620, 5990]],
    'arctic-fox': [[4050, 6120], [4250, 6080], [4400, 6140], [4250, 6200]],
    'snow-hare': [[3180, 5320], [3320, 5280], [3400, 5380], [3260, 5420]],
    'polar-bear': [[5050, 4560], [5250, 4520], [5400, 4580], [5220, 4630]],
    'husky-dog': [[1320, 6040], [1440, 6000], [1520, 6060], [1420, 6120]],
    robin: [[2880, 4840], [2980, 4900], [2900, 4970], [2800, 4910]],
    'snowy-owl': [[3350, 4650]],
    'whale-tail': [[1050, 4750]],
  };
  const animals = ANIMALS.map((a, i) => {
    const path = ANIMAL_PATHS[a[0]] || [[a[1], a[2]]];
    const start = path[i % path.length];
    return { key: a[0], hx: a[1], hy: a[2], x: start[0], y: start[1], tx: start[0], ty: start[1],
      range: a[3], speed: a[4], h: a[5], name: a[6], t: Math.random() * 3, flip: false,
      path, wp: (i + 1) % path.length, phase: Math.random() * 6, moving: false, pause: Math.random() * 2 };
  });
  let iceVel = { x: 0, y: 0 }, clockT = 0;
  /* Round 12 polar-bear encounter — user's exact choreography
     (Christmas only):
     1. Bear FULLY on screen -> it turns and looks at you, red !
        above its face, brief beat.
     2. It runs at you, a bit faster than your run, realistic
        4-leg gallop. No giving up, ever — chase always resolves
        through Santa.
     3. Very close -> Santa swoops in BETWEEN bear and player and
        STOPS there, facing the bear. Bear skids to a halt, then
        gallops away out of sight and disappears.
     4. Santa drops presents, then leaves. NO text banners anywhere in
     the encounter (user: "No text like that") — pure visual + sound.
     Bear respawns in its
        Aurora Peaks region after a while (cooldown). */
  const PLAYER_RUN = 128;              // game.js run speed px/s
  const BEAR_CHASE = 150;              // a bit faster than you (1.17x) — user: no change
  const BEAR_FLEE = 178;
  const bearEvent = { phase: 'idle', t: 0, cool: 3, spray: [],
    santaTx: 0, santaTy: 0, santaStopped: false, presentsDropped: false };
  const bearRef = () => animals.find(a => a.key === 'polar-bear');
  let lastView = null; // {x,y,w,h} world rect, set every draw
  function bearFullyOnScreen(bear) {
    if (!lastView) return false;
    const halfW = 52, top = bear.y - bear.h - 8, bottom = bear.y + 5;
    return bear.x - halfW >= lastView.x && bear.x + halfW <= lastView.x + lastView.w &&
           top >= lastView.y && bottom <= lastView.y + lastView.h;
  }
  function bearSpray(bear, ux, uy, n, power) {
    for (let i = 0; i < n; i++)
      bearEvent.spray.push({ x: bear.x - ux * 30 + (Math.random() - .5) * 22, y: bear.y + 2,
        vx: -ux * power + (Math.random() - .5) * 36, vy: -36 - Math.random() * 30, t: .55 });
  }
  function tickBear(dt, P) {
    const bear = bearRef(); if (!bear) return;
    // Christmas OFF rarity (user): bear mostly ABSENT, only
    // occasionally. Exact: hidden at start; first spawn roll after
    // 4-8 min on Frosthaven, then a 25% roll every 2 min until it
    // appears in Aurora Peaks; after a kill, next appearance is
    // 8-12 min later. Christmas ON: present as before.
    if (!CHRISTMAS && !bearEvent.offInit) {
      bearEvent.offInit = true; bear.hidden = true; bear.gallop = false;
      bearEvent.spawnT = 240 + Math.random() * 240;
    }
    if (!CHRISTMAS && bear.hidden && bearEvent.phase === 'idle' && inFrost(P.x, P.y)) {
      bearEvent.spawnT = (bearEvent.spawnT || 300) - dt;
      if (bearEvent.spawnT <= 0) {
        if (Math.random() < 0.25) { bear.x = 5200; bear.y = 4520; bear.wp = 1;
          bear.hidden = false; bear.pause = 2; bearEvent.cool = 0; }
        else bearEvent.spawnT = 120;
      }
    }
    if (bearEvent.cool > 0) bearEvent.cool -= dt;
    for (const sp of bearEvent.spray) { sp.t -= dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 90 * dt; }
    bearEvent.spray = bearEvent.spray.filter(sp => sp.t > 0);
    const dist = Math.hypot(P.x - bear.x, P.y - bear.y);
    const roomNow = game() && game().room && game().room();
    if (bearEvent.phase === 'idle') {
      bear.gallop = false;
      // Trigger: the WHOLE bear is on screen — not a proximity radius.
      if (!bear.hidden && bearEvent.cool <= 0 && !roomNow && !P.car &&
          inFrost(P.x, P.y) && bearFullyOnScreen(bear)) {
        bearEvent.phase = 'look'; bearEvent.t = 1.15;
        bear.moving = false; bear.pause = 1.4;
        bear.flip = P.x > bear.x; // turns and looks straight at you
        tone(196, 0.35, 'sawtooth', 0.05);
      }
      return;
    }
    if (bearEvent.phase === 'look') {
      bear.moving = false; bear.flip = P.x > bear.x; // keeps looking at you
      bearEvent.t -= dt;
      if (bearEvent.t <= 0) {
        bearEvent.phase = 'chase'; bear.gallop = true;
        bearEvent.santaStopped = false; bearEvent.presentsDropped = false;
        tone(147, 0.4, 'sawtooth', 0.06);
      }
      return;
    }
    if (bearEvent.phase === 'chase' || bearEvent.phase === 'santa-in') {
      const dx = P.x - bear.x, dy = P.y - bear.y, l = Math.hypot(dx, dy) || 1;
      const ux = dx / l, uy = dy / l;
      // Once Santa is swooping in, the bear brakes to a skid-stop
      // short of the player; before that it gains on you at 150px/s.
      const braking = bearEvent.phase === 'santa-in';
      const sp = braking ? Math.max(0, Math.min(BEAR_CHASE, (dist - 78) * 2.2)) : BEAR_CHASE;
      if (dist > 62 && sp > 0) { bear.x += ux * sp * dt; bear.y += uy * sp * dt; }
      bear.moving = sp > 6; bear.flip = dx > 0; bear.gallop = sp > 6;
      bear.phase += sp * dt * 0.11; // gallop stride tied to ground covered
      if (sp > 40 && Math.random() < dt * 30) bearSpray(bear, ux, uy, 1, braking ? 78 : 52);
      if (bearEvent.phase === 'chase' && !CHRISTMAS && dist < 64) {
        // Christmas OFF: no Santa — the bear reaches you. Knockdown,
        // screen fades to black, you wake at the ferry bridge.
        bearEvent.phase = 'kill'; bearEvent.t = 2.0; bearEvent.respawned = false;
        bearEvent.killX = P.x; bearEvent.killY = P.y;
        bear.moving = false; bear.gallop = false;
        tone(98, 0.7, 'sawtooth', 0.07);
        return;
      }
      if (bearEvent.phase === 'chase' && CHRISTMAS && dist < 105) { // very close
        // Very close: Santa comes BETWEEN you and the bear.
        bearEvent.phase = 'santa-in'; bearEvent.santaStopped = false;
        santa.mode = 'rescue'; santa.t = 20; santa.landed = false; santa.giftGiven = false;
        const side = P.x >= bear.x ? 1 : -1;
        santa.x = P.x + 430 * side; santa.y = P.y - 320; // swoops in from the side
        santa.dir = bear.x >= santa.x ? 1 : -1;
        santaSnd.hohoDone = false; santaSnd.bellTimer = 0;
      }
      if (bearEvent.phase === 'santa-in') {
        // Santa's stop point: on the line between bear and player.
        bearEvent.santaTx = (bear.x + P.x) / 2;
        bearEvent.santaTy = (bear.y + P.y) / 2 + 16;
        if (bearEvent.santaStopped) {
          bearEvent.phase = 'between'; bearEvent.t = 1.5;
          bear.moving = false; bear.gallop = false;
          bear.flip = santa.x > bear.x; // bear stares up at Santa
          jingle([659, 784, 1047]);
        }
      }
      return;
    }
    if (bearEvent.phase === 'between') {
      // Santa holds position between you (tracks the midpoint if you
      // keep running); bear decides to run.
      bearEvent.santaTx = (bear.x + P.x) / 2;
      bearEvent.santaTy = (bear.y + P.y) / 2 + 16;
      bear.moving = false; bear.flip = santa.x > bear.x;
      bearEvent.t -= dt;
      if (bearEvent.t <= 0) {
        bearEvent.phase = 'flee'; bear.gallop = true;
        if (!bearEvent.presentsDropped) {
          bearEvent.presentsDropped = true;
          santa.drops.push({ x: P.x + 36, y: P.y + 28, rescue: true });
          santa.drops.push({ x: P.x - 40, y: P.y + 34, rescue: true });
          santa.drops.push({ x: P.x + 2, y: P.y + 52, rescue: true });
        }
        setTimeout(() => { if (santa.mode === 'rescue') {
          santa.mode = 'depart'; santa.t = 8; santa.vx = 155 * santa.dir;
        } }, 2400);
      }
      return;
    }
    if (bearEvent.phase === 'kill') {
      // Pinned knockdown while the screen fades; teleport at full
      // black to the left-side ferry bridge (harbour dock stand),
      // then fade back in with controls restored.
      bearEvent.t -= dt;
      bear.moving = false; bear.gallop = false; bear.flip = P.x > bear.x;
      if (!bearEvent.respawned) { P.x = bearEvent.killX; P.y = bearEvent.killY; P.car = null; }
      if (bearEvent.t < 1.0 && !bearEvent.respawned) {
        bearEvent.respawned = true;
        P.x = FERRY_FROST.stand[0]; P.y = FERRY_FROST.stand[1]; P.car = null;
        // bear wanders off / resets home with cooldown
        bear.hidden = true; bear.x = 5200; bear.y = 4520; bear.wp = 1;
        bearEvent.cool = 150;
      }
      if (bearEvent.t <= 0) { bearEvent.phase = 'gone'; bearEvent.t = 90; }
      return;
    }
    if (bearEvent.phase === 'flee') {
      const dx = bear.x - P.x, dy = bear.y - P.y, l = Math.hypot(dx, dy) || 1;
      bear.x += dx / l * BEAR_FLEE * dt; bear.y += dy / l * BEAR_FLEE * dt;
      bear.moving = true; bear.gallop = true; bear.flip = dx > 0;
      bear.phase += BEAR_FLEE * dt * 0.11;
      if (Math.random() < dt * 34) bearSpray(bear, dx / l, dy / l, 1, 66);
      // Gone once fully out of sight (off-screen), with a long
      // safety cap so it can never run forever.
      bearEvent.t = (bearEvent.t || 0) + dt;
      if ((!bearFullyOnScreen(bear) && dist > 420) || bearEvent.t > 14) {
        bear.hidden = true; bear.moving = false; bear.gallop = false;
        bearEvent.phase = 'gone'; bearEvent.t = 90; bearEvent.cool = 150;
      }
      return;
    }
    if (bearEvent.phase === 'gone') {
      bearEvent.t -= dt;
      if (bearEvent.t <= 0) { // respawn in its Aurora Peaks region
        bear.x = 5200; bear.y = 4520; bear.wp = 1; bear.pause = 2;
        bearEvent.phase = 'idle';
        if (CHRISTMAS) bear.hidden = false;
        else { bear.hidden = true; bearEvent.spawnT = 480 + Math.random() * 240; } // 8-12 min
      }
    }
  }
  function tickRescueSanta(dt, P) {
    if (santa.mode !== 'rescue') return;
    const bear = bearRef();
    // Fly to the between-point and STOP there, facing the bear.
    const tx = bearEvent.santaTx, ty = bearEvent.santaTy;
    const dx = tx - santa.x, dy = ty - santa.y, l = Math.hypot(dx, dy) || 1;
    if (l > 7) {
      const sp = Math.min(560, 240 + l * 1.1); // fast swoop, soft arrival
      const step = Math.min(l, sp * dt);
      santa.x += dx / l * step; santa.y += dy / l * step;
      santa.dir = dx >= 0 ? 1 : -1; santa.vx = sp * santa.dir;
      bearEvent.santaStopped = false;
    } else {
      santa.x = tx; santa.y = ty + Math.sin(clockT * 2.6) * 2.5; // stopped, gentle hover
      if (bear) santa.dir = bear.x >= santa.x ? 1 : -1; // faces the bear
      santa.vx = 0;
      bearEvent.santaStopped = true;
    }
    tickSantaSound(dt, P);
  }
  function tick(dt) {
    const g = game(), P = g && g.P; if (!P) return false;
    clockT += dt;
    tickBear(dt, P); tickRescueSanta(dt, P);
    if (!CHRISTMAS || !inFrost(P.x, P.y)) tickSantaSound(dt, P);
    // Scripted rides own the player while active (ferry handled separately
    // in the update chain via tickRide so driving logic never fights it).
    tickSnowball(dt, P, g);
    if (skiRun) { skiRun.t += dt; const gate = SKI_GATES[skiRun.gate];
      if (gate && Math.hypot(P.x - gate[0], P.y - gate[1]) < 46) { skiRun.gate++; tone(988, 0.12, 'square', 0.05);
        if (skiRun.gate >= SKI_GATES.length) { banner('Ski gates: ' + skiRun.t.toFixed(1) + 's', 'Freya applauds from the lift', 3200); skiRun = null; }
        else banner('Gate ' + skiRun.gate + '/5', skiRun.t.toFixed(1) + 's', 900); } }
    if (flash > 0) flash -= dt;
    if (bellCool > 0) bellCool -= dt;
    if (CHRISTMAS && bellCool <= 0 && Math.hypot(P.x - 2880, P.y - 4800) < 220) { bellCool = 14; jingle([784, 988]); }
    // Quest progression by arrival.
    const q = QUEST[state.quest];
    if (q && inFrost(P.x, P.y) && Math.hypot(P.x - q.at[0], P.y - q.at[1]) < 110) {
      state.quest++; save();
      const next = QUEST[state.quest];
      banner('✓ ' + q.title.replace('Quest: ', ''), next ? 'Next: ' + next.hint : 'Quest complete — you toured Frosthaven!', 3600);
      jingle([659, 784, 1047]);
    }
    // Aurora shards + Christmas presents.
    SHARDS.forEach((s, i) => {
      if (!state.shards.includes(i) && Math.hypot(P.x - s[0], P.y - s[1]) < 30) {
        state.shards.push(i); tone(523 * Math.pow(2, i / 12), 0.3, 'sine', 0.06);
        if (state.shards.length >= 12 && !state.outfit) { state.outfit = true;
          banner('✨ Winter outfit unlocked!', 'All 12 aurora shards — Frosthaven thanks you', 4200); jingle([523, 659, 784, 1047, 1319]); }
        else banner('Aurora shard ' + state.shards.length + '/12', 'It hums a note of the island theme', 2400);
        save();
      }
    });
    if (CHRISTMAS) PRESENTS.forEach((s, i) => {
      if (!state.presents.includes(i) && Math.hypot(P.x - s[0], P.y - s[1]) < 30) {
        state.presents.push(i); save(); jingle([784, 1047]);
        banner('🎁 Present ' + state.presents.length + '/12', state.presents.length >= 12 ? 'Present hunt complete!' : 'Hidden by the elves, found by you', 2600);
      }
    });
    // Santa flybys / lake landing / dropped presents.
    if (CHRISTMAS && inFrost(P.x, P.y)) {
      santa.t -= dt;
      if (santa.mode === 'wait' && santa.t <= 0) {
        santa.mode = Math.random() < 0.5 ? 'fly' : 'land'; santa.t = santa.mode === 'fly' ? 16 : 30;
        santa.dir = Math.random() < 0.5 ? 1 : -1; // alternate flyby direction
        santa.vx = 115 * santa.dir;
        const anchorX = santa.mode === 'land' ? 5600 : P.x;
        santa.x = anchorX - 900 * santa.dir; santa.y = (santa.mode === 'land' ? 6020 : P.y) - 260;
        santa.landed = false; santa.giftGiven = false; santa.bannerShown = false;
        // Round 11: NO banner/arrow while Santa is far — user followed the
        // arrow across the island and missed him. It appears only when he
        // is nearby (~1.5 screens), in the proximity check below.
      } else if (santa.mode === 'fly' || santa.mode === 'depart') {
        santa.x += santa.vx * dt; santa.y += Math.sin(clockT * 2) * 12 * dt - (santa.mode === 'depart' ? 26 * dt : 0);
        if (santa.mode === 'fly' && Math.random() < dt * 0.35) santa.drops.push({ x: santa.x, y: santa.y + 30 });
        if (santa.t <= 0) { santa.mode = 'wait'; santa.t = 75 + Math.random() * 55; santa.landed = false; }
      } else if (santa.mode === 'land') {
        const tx = 5600, ty = 6020;
        const dx = tx - santa.x, dy = ty - santa.y;
        if (Math.abs(dx) > 4) santa.dir = dx > 0 ? 1 : -1; // nose toward travel
        santa.vx = 115 * santa.dir;
        santa.x += dx * Math.min(1, dt * 0.55); santa.y += dy * Math.min(1, dt * 0.55);
        if (Math.hypot(dx, dy) < 24) santa.landed = true;
        if (santa.t <= 0) { // take off forward, same heading, climb away
          santa.mode = 'depart'; santa.t = 9; santa.landed = false;
          banner('🔔 Away he goes!', 'Santa takes off from Mirror Lake', 2400);
        }
      }
      tickSantaSound(dt, P);
      // Nearby-only Santa banner + arrow (round 11).
      if (santa.mode === 'fly' || santa.mode === 'land') {
        const sd = Math.hypot(P.x - santa.x, P.y - santa.y);
        let bannerIsSanta = false;
        try { const bb = root.document.querySelector('#banner');
          bannerIsSanta = !!(bb && bb.classList.contains('on') && /Santa is (flying|landing)/.test(bb.textContent || '')); } catch (e) {}
        if (sd < 1150 && sd > 430 && !bannerIsSanta && clockT - (santa.bannerAt || -9) > 1.2) {
          santa.bannerShown = true; santa.bannerAt = clockT;
          banner('🔔 Sleigh bells…', santa.mode === 'land' ? 'Santa is landing on Mirror Lake!' : 'Santa is flying over Frosthaven!', 20000);
        } else if (sd > 1450 && santa.bannerShown) {
          santa.bannerShown = false;
          try { const b = root.document.querySelector('#banner'); if (b && /Santa is (flying|landing)/.test(b.textContent || '')) b.classList.remove('on'); } catch (e) {}
        }
      }
      santa.drops = santa.drops.filter(d => {
        if (Math.hypot(P.x - d.x, P.y - d.y) < 30) { jingle([1047, 1319]); if (!d.rescue) banner('🎁 A present from the sleigh!', 'Caught mid-festival', 2400); return false; } // rescue presents: silent, no encounter text
        return true;
      });
    }
    // Ambient animals walk their road/clearing waypoint loops: legs cycle
    // with distance, body bobs, facing flips with travel direction, pauses
    // to graze. A waypoint leg is only taken if the ground ahead is
    // walkable (tile truth + solids), so they never cross trees/houses/logs.
    for (const a of animals) {
      if (a.hidden) { a.moving = false; continue; }
      if (a.key === 'polar-bear' && bearEvent.phase !== 'idle') continue; // encounter owns the bear
      if (a.key === 'whale-tail' || a.key === 'snowy-owl') { a.moving = false; continue; }
      if ((a.key === 'penguin' || a.key === 'seal' || a.key === 'arctic-fox') && P && !(g.room && g.room())) {
        const pd = Math.hypot(P.x - a.x, P.y - a.y);
        if (pd < 135) { // flee player, stay in home area
          let fx = a.x - P.x, fy = a.y - P.y; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
          if (a.key === 'seal') { // seals flee TO water, never inland
            let best = null;
            for (let k = 0; k < 16; k++) { const ang = k / 16 * 6.283, wx = a.x + Math.cos(ang) * 90, wy = a.y + Math.sin(ang) * 90;
              if (tileAt(wx, wy) <= K.LAKE && Math.hypot(wx - a.hx, wy - a.hy) < a.range + 130) {
                const score = Math.cos(ang) * fx + Math.sin(ang) * fy;
                if (!best || score > best[0]) best = [score, Math.cos(ang), Math.sin(ang)]; } }
            if (best) { fx = best[1]; fy = best[2]; }
          }
          const sp = a.key === 'penguin' ? 58 : a.key === 'arctic-fox' ? 108 : 46, step = sp * dt;
          if (a.key === 'arctic-fox') {
            // Fox runs around inside its Pinewood home: pick the best
            // flee direction that stays home, on land, out of solids —
            // at the boundary it turns and runs along it, never leaves.
            let best = null;
            for (let k = 0; k < 24; k++) {
              const ang = k / 24 * 6.283, cx = Math.cos(ang), cy = Math.sin(ang);
              const nx = a.x + cx * step, ny = a.y + cy * step;
              const hd = Math.hypot(nx - a.hx, ny - a.hy);
              if (hd >= a.range + 110 || tileAt(nx, ny) <= K.LAKE || solidAt(nx, ny)) continue;
              const score = (cx * fx + cy * fy) * 2 - 0.35 * hd / (a.range + 110);
              if (!best || score > best[0]) best = [score, cx, cy];
            }
            if (best) { fx = best[1]; fy = best[2]; } else { a.moving = false; a.pause = 0; continue; }
          }
          const nx = a.x + fx * step, ny = a.y + fy * step;
          const homeOk = Math.hypot(nx - a.hx, ny - a.hy) < a.range + 110;
          const tileOk = a.key === 'seal' ? true : tileAt(nx, ny) > K.LAKE;
          if (homeOk && tileOk && !solidAt(nx, ny)) {
            a.x = nx; a.y = ny; a.moving = true;
            a.phase += step * (a.key === 'arctic-fox' ? 0.11 : 0.16); // fox gallop cycle
            if (Math.abs(fx) > 0.2) a.flip = fx > 0;
          } else a.moving = false;
          a.pause = 0; continue;
        }
      }
      if (a.pause > 0) { a.pause -= dt; a.moving = false; continue; }
      const tgt = a.path[a.wp % a.path.length];
      // small per-animal offset so herd members don't stack on one point
      const tx = tgt[0] + ((a.hx % 47) - 23), ty = tgt[1] + ((a.hy % 31) - 15);
      const dx = tx - a.x, dy = ty - a.y, l = Math.hypot(dx, dy);
      if (l < 6) { a.wp++; a.pause = 1.2 + Math.random() * 3; a.moving = false; continue; }
      const step = Math.min(l, a.speed * dt);
      const nx = a.x + dx / l * step, ny = a.y + dy / l * step;
      // probe ahead at feet + body width so bodies don't clip props
      const px = a.x + dx / l * (step + 10), py = a.y + dy / l * (step + 10);
      if (walkableAt(nx, ny) && walkableAt(px, py)) {
        a.x = nx; a.y = ny; a.moving = true;
        a.phase += step * ((a.key === 'husky-dog' || a.key === 'arctic-fox' || a.key === 'polar-bear') ? 0.075 : 0.14); // leg cycle tied to ground covered: no sliding (round-6 stride is longer)
        if (Math.abs(dx) > 4) a.flip = dx > 0; // animal sprites face left
      } else { a.wp++; a.pause = 0.6; a.moving = false; }
    }
    // Round 18 skating: equipped skates, glide physics, lake only.
    // Stepping off the ice auto-unequips (clean edge behaviour).
    const roomNow = g.room && g.room();
    const onIce = !roomNow && onLakeIce(P.x, P.y, 0.98) && !P.car && !ride && !ferryRide;
    if (skating.on && !onIce) {
      skating.on = false; skating.vx = 0; skating.vy = 0;
      const sp = root.E2World && root.E2World.SPOTS.find(q => q.snd === 'frost_skate');
      if (sp) sp.label = 'Skate on';
      if (inFrost(P.x, P.y)) banner('Skates off', 'You stepped off the ice', 1600);
    }
    if (skating.on && onIce) {
      const dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]], d = P.mv ? (dirs[P.dir] || [0, 0]) : [0, 0];
      skating.vx += d[0] * 230 * dt; skating.vy += d[1] * 230 * dt;
      const fr = Math.pow(P.mv ? 0.55 : 0.30, dt); skating.vx *= fr; skating.vy *= fr;
      const sp2 = Math.hypot(skating.vx, skating.vy);
      if (sp2 > 155) { skating.vx *= 155 / sp2; skating.vy *= 155 / sp2; }
      const nx = P.x + skating.vx * dt, ny = P.y + skating.vy * dt;
      if (onLakeIce(nx, P.y, 0.98) && walkableAt(nx, P.y) && !deckBlock(P.x, P.y, nx, P.y)) P.x = nx; else skating.vx *= -0.22;
      if (onLakeIce(P.x, ny, 0.98) && walkableAt(P.x, ny) && !deckBlock(P.x, P.y, P.x, ny)) P.y = ny; else skating.vy *= -0.22;
      skating.markT -= dt;
      if (sp2 > 55 && skating.markT <= 0) { skating.markT = 0.05;
        skating.marks.push({ x: P.x, y: P.y + 4, vx: skating.vx, vy: skating.vy, t: 2.6 });
        if (skating.marks.length > 220) skating.marks.shift(); }
    }
    for (const mk of skating.marks) mk.t -= dt;
    skating.marks = skating.marks.filter(mk => mk.t > 0);
    // Ferry heal: idle ferry returns to the E2 mooring (Euroville pattern).
    if (!ferryRide) {
      const c = ferryCarRef();
      if (c && !c.remote && P.car !== c &&
          Math.hypot(c.x - FERRY_E2.moor[0], c.y - FERRY_E2.moor[1]) > 60 &&
          Math.hypot(c.x - FERRY_FROST.moor[0], c.y - FERRY_FROST.moor[1]) > 60) {
        c.x = FERRY_E2.moor[0]; c.y = FERRY_E2.moor[1]; c.dir = FERRY_E2.dir; c.v = 0; c.t = Date.now();
      }
    }
    return false;
  }
  // Returns true while a scripted ride/ferry/sled owns movement.
  function tickRide(dt, ix, iy) {
    ix = ix || 0; iy = iy || 0;
    const g = game(), P = g && g.P; if (!P) return false;
    if (ferryRide) {
      const c = ferryCarRef(); if (!c) { ferryFinish(); return true; }
      ferryRide.t += dt;
      const u = Math.min(1, ferryRide.t / ferryRide.dur), p = pathPoint(ferryRide.path, u);
      c.x = p.x; c.y = p.y; c.ix = p.ix; c.iy = p.iy; c.dir = heading(p.ix, p.iy);
      c.v = 580; c.t = Date.now();
      P.x = c.x; P.y = c.y; P.dir = c.dir; P.mv = false; P.car = c;
      if (u >= 1) ferryFinish();
      return true;
    }
    if (ride) {
      ride.t += dt;
      const u = Math.min(1, ride.t / ride.dur), p = pathPoint(ride.path, u);
      P.x = p.x; P.y = p.y; P.dir = heading(p.ix, p.iy); P.mv = true;
      if (ride.kind === 'sled') { // the SAME sled vehicle travels with you
        const c = sledCars.find(q => q.frostSled === 'hill');
        if (c) { c.x = p.x; c.y = p.y; c.dir = P.dir; c.ix = p.ix; c.iy = p.iy; c.v = 300; c.t = Date.now(); P.car = c; }
      }
      if (u >= 1) { const done = ride.done; ride = null; P.mv = false; if (done) done(); }
      return true;
    }
    // --- sled driving (round 9): same controls as cars/plane ---
    const sc = P.car && (P.car.kind === 'frostsled' || P.car.kind === 'frostmobile') ? P.car : null;
    if (sc) {
      buildSledSprites();
      if (!sc.onLake) { // hill sled at the hilltop: brief pause, then descent
        sledWait += dt;
        if (sledWait === dt) banner('Sled hill!', 'A friend can hop on behind you…', 2000);
        P.x = sc.x; P.y = sc.y; P.dir = sc.dir; P.mv = false;
        if (sledWait > 2.2) {
          sledWait = 0;
          banner('Down to Mirror Lake…', 'Hold on!', 1800);
          startRide('sled', [[sc.x, sc.y], [5280, 5900], SLED_FINISH], 4.5, () => {
            sc.onLake = true; sc.vx = 60; sc.vy = 30; sc.v = 67; sc.t = Date.now();
            banner('Mirror Lake', 'Drive the sled on the ice — it cannot leave the lake', 3200);
            jingle([659, 784, 1047]);
          });
        }
        return true;
      }
      sledWait = 0;
      // Ice driving: accelerate toward input, low friction drift,
      // top speed like a car on a road. Lake boundary: the sled can
      // ONLY move inside the frozen lake ellipse (axis-separated, so
      // it slides along the ice edge instead of leaving or sticking).
      const moving = Math.hypot(ix, iy) > 0.1, TOP = 195;
      if (moving) {
        const l = Math.hypot(ix, iy) || 1;
        sc.vx += (ix / l * TOP - sc.vx) * Math.min(1, dt * 1.9);
        sc.vy += (iy / l * TOP - sc.vy) * Math.min(1, dt * 1.9);
        sc.ix = ix; sc.iy = iy;
        sc.dir = Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0);
      } else { const f = Math.pow(0.45, dt); sc.vx *= f; sc.vy *= f; }
      const tryMove = sc.kind === 'frostmobile'
        ? (nx, ny) => tileAt(nx, ny) > K.LAKE && !solidAt(nx, ny - 4) // land/snow/ice only, never open water
        : (nx, ny) => onLakeIce(nx, ny, 0.90) && !solidAt(nx, ny - 4);
      if (tryMove(sc.x + sc.vx * dt, sc.y)) sc.x += sc.vx * dt; else sc.vx *= 0.25;
      if (tryMove(sc.x, sc.y + sc.vy * dt)) sc.y += sc.vy * dt; else sc.vy *= 0.25;
      sc.v = Math.hypot(sc.vx, sc.vy); sc.t = Date.now();
      P.x = sc.x; P.y = sc.y; P.dir = sc.dir; P.mv = sc.v > 12;
      return true;
    }
    sledWait = 0;
    return false;
  }
  const rideActive = () => !!(ferryRide || ride);
  function rideSkip() { if (ferryRide) ferryFinish(); else if (ride) ride.t = ride.dur; }

  /* ---------- drawing ---------- */
  const imgCache = {};
  function spriteImg(key) {
    if (!imgCache[key]) {
      const src = asset('sprite-' + key);
      if (!src || typeof Image === 'undefined') return null;
      const im = new Image(); im.src = src; imgCache[key] = im;
    }
    const im = imgCache[key];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }
  function drawSprite(g, cam, key, x, yBottom, w, h, flip) { // NO alpha param: nothing on Frosthaven ever fades (round-4 user rule)
    const im = spriteImg(key); if (!im) return;
    g.imageSmoothingEnabled = true;
    if (flip) { g.save(); g.translate(x - cam.x, 0); g.scale(-1, 1);
      g.drawImage(im, -w / 2, yBottom - h - cam.y, w, h); g.restore(); }
    else g.drawImage(im, x - w / 2 - cam.x, yBottom - h - cam.y, w, h);
    g.imageSmoothingEnabled = false;
  }
  // Tall dressing (arch, giant tree, pines, lamps) NEVER fades:
  // depth-sort only, opaque art occludes naturally (E2 behaviour).
  function drawAnimal(g, cam, a, clock) {
    // Walk-cycle frame from leg phase (assets sprite-<key>-f0..f3 if packed,
    // else the single sprite with procedural leg-swing shear + bob).
    // Round 14 game sprites: bear gallop frames while charging/fleeing;
    // owl/robin/whale animate in place (flap/blink, hop, tail sway).
    const idleAnim = a.key === 'snowy-owl' || a.key === 'robin' || a.key === 'whale-tail';
    const fr = a.moving ? Math.floor(a.phase) % 4
      : idleAnim ? Math.floor(clock * 2.2 + a.hx) % 4 : 0;
    let key = a.key, im = (a.gallop && a.moving) ? spriteImg(a.key + '-g' + fr) : null;
    if (im) key = a.key + '-g' + fr; else im = spriteImg(a.key + '-f' + fr);
    if (im) key = a.key + '-f' + fr; else im = spriteImg(a.key);
    if (!im) return;
    const aspect = im.naturalWidth / im.naturalHeight;
    const h = a.h, w = h * aspect;
    const bob = a.key === 'whale-tail' ? Math.sin(clock * 1.4) * 5
      : a.gallop && a.moving ? Math.abs(Math.sin(a.phase * Math.PI / 2)) * 4.6
      : a.moving ? Math.abs(Math.sin(a.phase * Math.PI / 2)) * 2.2 : Math.sin(clock * 2 + a.hx) * 0.5;
    // contact shadow grounds the animal (no sticker float; whale is in water)
    if (a.key !== 'whale-tail') { g.fillStyle = 'rgba(30,45,75,.28)';
    g.beginPath(); g.ellipse(a.x - cam.x, a.y - cam.y + 1, w * 0.36, Math.max(2.5, h * 0.07), 0, 0, 7); g.fill(); }
    if (im === spriteImg(a.key) && a.moving && a.key !== 'robin') {
      // procedural leg swing: shear the lower third alternately
      const swing = Math.sin(a.phase * Math.PI / 2) * 3;
      g.imageSmoothingEnabled = true;
      g.save();
      g.translate(a.x - cam.x, a.y - bob - cam.y);
      if (a.flip) g.scale(-1, 1);
      const legH = h * 0.34;
      g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * 0.66, -w / 2, -h, w, h - legH);
      g.save(); g.transform(1, 0, swing / legH, 1, 0, 0);
      g.drawImage(im, 0, im.naturalHeight * 0.66, im.naturalWidth, im.naturalHeight * 0.34, -w / 2, -legH, w, legH);
      g.restore(); g.restore();
      g.imageSmoothingEnabled = false;
    } else if (a.gallop && a.moving) {
      // Gallop body pitch: nose dips/rises with the stride.
      const pitch = Math.sin(a.phase * Math.PI / 2) * 0.05 * (a.flip ? -1 : 1);
      g.save(); g.translate(a.x - cam.x, a.y - cam.y); g.rotate(pitch);
      g.translate(-(a.x - cam.x), -(a.y - cam.y));
      drawSprite(g, cam, key, a.x, a.y - bob, w, h, a.flip);
      g.restore();
    } else {
      drawSprite(g, cam, key, a.x, a.y - bob, w, h, a.flip);
    }
  }
  /* Round 22: surroundings sea on ALL sides. The painted ground ends at
     the region rect (x768..6400, y4096..6912) and the normal blue ocean
     tiles began abruptly with a hard line (user screenshot, east edge).
     Fix: a superellipse distance-field sea texture (same island shape as
     buildGrid) drawn over the tiles + ground edge, under all entities:
     transparent over the island/shore painting, opaque cold teal just
     off shore (covers every region-edge seam), then colour AND alpha
     blend smoothly out to the normal blue sea — no lines anywhere.
     Ice floes + wave sparkles thin out with distance. Swimming already
     works across the edge (ocean tiles both sides); this is visual. */
  const SEA = { cx: 3584, cy: 5504, rx: 2620, ry: 1180, smax: 1.72 };
  const seaS = (x, y) => Math.pow(Math.pow(Math.abs((x - SEA.cx) / SEA.rx), 3.2) +
    Math.pow(Math.abs((y - SEA.cy) / SEA.ry), 3.2), 1 / 3.2);
  let seaTex = null;
  function buildSeaTex() {
    const W2 = 1024, H2 = 512, c = root.document.createElement('canvas');
    c.width = W2; c.height = H2;
    const x2 = c.getContext('2d'), im = x2.createImageData(W2, H2), d = im.data;
    // colour stops by superellipse distance s: [s, r, g, b, a]
    const stops = [
      [0.98, 10, 62, 84, 0],        // over island/shore painting: invisible
      [1.03, 9, 66, 88, 255],      // cold sea just off shore (covers seam)
      [1.16, 13, 84, 112, 255],     // cold teal
      [1.32, 22, 104, 148, 205],    // warming
      [1.48, 35, 124, 180, 130],    // approaching normal sea blue
      [1.62, 43, 108, 196, 52],     // normal sea (#2b6cc4) showing through
      [1.72, 43, 108, 196, 0],      // fully normal sea tiles
    ];
    for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
      const wx = SEA.cx + (i / W2 * 2 - 1) * SEA.rx * SEA.smax;
      const wy = SEA.cy + (j / H2 * 2 - 1) * SEA.ry * SEA.smax;
      const s = seaS(wx, wy), o = (j * W2 + i) * 4;
      if (s <= stops[0][0] || s >= stops[stops.length - 1][0]) { d[o + 3] = 0; continue; }
      let k = 0; while (s > stops[k + 1][0]) k++;
      const A = stops[k], B = stops[k + 1], t = (s - A[0]) / (B[0] - A[0]);
      const tt = t * t * (3 - 2 * t); // smoothstep: no banding lines
      for (let ch = 0; ch < 4; ch++) d[o + ch] = A[ch + 1] + (B[ch + 1] - A[ch + 1]) * tt;
    }
    x2.putImageData(im, 0, 0);
    return c;
  }
  // Deterministic floes/sparkles in the cold ring, thinning outward.
  const FLOES = (() => {
    let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const out = [];
    for (let n = 0; n < 900; n++) {
      const a = rnd() * Math.PI * 2, s = 1.07 + Math.pow(rnd(), 1.6) * 0.52; // denser near shore
      const ca = Math.cos(a), sa = Math.sin(a);
      // point on superellipse of norm s in direction a
      const den = Math.pow(Math.pow(Math.abs(ca), 3.2) + Math.pow(Math.abs(sa), 3.2), 1 / 3.2);
      const x = SEA.cx + ca / den * SEA.rx * s, y = SEA.cy + sa / den * SEA.ry * s;
      const fade = Math.max(0, 1 - (s - 1.07) / 0.52);
      out.push({ x, y, s, w: (10 + rnd() * 26) * (0.35 + 0.65 * fade), a: 0.06 + 0.5 * fade * fade, rot: (rnd() - 0.5) * 0.7, spark: rnd() < 0.45 });
    }
    return out;
  })();
  function drawSea(g, cam, VW, VH, clock) {
    const bx = SEA.cx - SEA.rx * SEA.smax, by = SEA.cy - SEA.ry * SEA.smax;
    const bw = SEA.rx * SEA.smax * 2, bh = SEA.ry * SEA.smax * 2;
    if (cam.x > bx + bw || cam.x + VW < bx || cam.y > by + bh || cam.y + VH < by) return;
    if (!seaTex) { try { seaTex = buildSeaTex(); } catch (e) { return; } }
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(seaTex, bx - cam.x, by - cam.y, bw, bh);
    // floes: soft white ellipses, smaller + fainter the further out
    for (const f of FLOES) {
      const x = f.x - cam.x, y = f.y - cam.y;
      if (x < -70 || y < -40 || x > VW + 70 || y > VH + 40) continue;
      const bob = Math.sin(clock * 0.7 + f.x * 0.01 + f.y * 0.013) * 1.6;
      g.save(); g.translate(x, y + bob); g.rotate(f.rot);
      g.fillStyle = 'rgba(235,246,252,' + f.a.toFixed(3) + ')';
      g.beginPath(); g.ellipse(0, 0, f.w / 2, f.w / 5.2, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(190,220,238,' + (f.a * 0.55).toFixed(3) + ')';
      g.beginPath(); g.ellipse(f.w * 0.08, f.w * 0.05, f.w / 3.1, f.w / 8, 0, 0, 7); g.fill();
      g.restore();
      if (f.spark) { // wave sparkle beside the floe, same thinning fade
        g.fillStyle = 'rgba(210,240,255,' + (f.a * 0.5).toFixed(3) + ')';
        g.fillRect(x + f.w * 0.7, y + 5 + bob, 7, 1.6);
        g.fillRect(x - f.w * 0.85, y - 4 - bob, 5, 1.4);
      }
    }
    g.restore();
  }
  // Y-sorted custom layer: called from game.js draw() before list.sort.
  function drawList(list, g, cam, VW, VH, clock, room) {
    lastView = { x: cam.x, y: cam.y, w: VW, h: VH };
    if (room) return;
    const near = (x, y) => x > cam.x - 220 && x < cam.x + VW + 220 && y > cam.y - 260 && y < cam.y + VH + 220;
    for (const s of activeSprites()) {
      if (!near(s[1], s[2])) continue;
      list.push({ y: s[2], draw: () => drawSprite(g, cam, s[0], s[1], s[2], s[3], s[4], false) });
    }
    // Christmas lights + bells on every island pine (round 9); the
    // event switch removes them all — plain trees when closed.
    if (CHRISTMAS) for (const tree of TREE_LIGHTS) {
      if (!near(tree.cx, tree.base)) continue;
      list.push({ y: tree.base + 0.5, draw: () => drawTreeLights(g, cam, tree, clock) });
    }
    if (state.snowman && near(2650, 5180))
      list.push({ y: 5180, draw: () => drawSprite(g, cam, 'snowman', 2650, 5180, 52, 66, false) });
    for (const a of animals) {
      if (a.hidden || !near(a.x, a.y)) continue;
      list.push({ y: a.y, draw: () => drawAnimal(g, cam, a, clock) });
    }
    SHARDS.forEach((s, i) => {
      if (state.shards.includes(i) || !near(s[0], s[1])) return;
      list.push({ y: s[1], draw: () => {
        const bob = Math.sin(clock * 3 + i) * 4, x = s[0] - cam.x, y = s[1] - 18 + bob - cam.y;
        g.fillStyle = 'rgba(127,216,255,.35)'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
        g.fillStyle = '#bff0ff'; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 7, y); g.lineTo(x, y + 11); g.lineTo(x - 7, y); g.fill();
      } });
    });
    if (CHRISTMAS) PRESENTS.forEach((s, i) => {
      if (state.presents.includes(i) || !near(s[0], s[1])) return;
      list.push({ y: s[1], draw: () => drawSprite(g, cam, 'present-pile', s[0], s[1], 44, 34, false) });
    });
    for (const d of santa.drops) if (near(d.x, d.y))
      list.push({ y: d.y, draw: () => { drawSprite(g, cam, 'present-pile', d.x, d.y, 40, 30, false);
        if (d.rescue) { // sparkle so the rescue present reads as special
          g.fillStyle = '#ffd23f';
          for (let i = 0; i < 6; i++) { const a2 = clock * 2.4 + i * 1.047;
            g.beginPath(); g.arc(d.x + Math.cos(a2) * 24 - cam.x, d.y - 16 + Math.sin(a2) * 10 - cam.y, 2.2, 0, 7); g.fill(); } } } });
    if (sb.balls.length || sb.parts.length || sb.marks.length || Object.keys(sb.wind).length)
      list.push({ y: 99998, draw: () => drawSnowballs(g, cam, clock) });
    // Bear encounter: snow spray + red ! above the face (never on body)
    if (bearEvent.spray.length) list.push({ y: 99999, draw: () => {
      g.fillStyle = 'rgba(255,255,255,.92)';
      for (const sp of bearEvent.spray) { g.beginPath(); g.arc(sp.x - cam.x, sp.y - cam.y, 2.6, 0, 7); g.fill(); } } });
    if (bearEvent.phase === 'look' || bearEvent.phase === 'chase' || bearEvent.phase === 'santa-in') {
      const bear = bearRef();
      if (bear && near(bear.x, bear.y)) list.push({ y: bear.y + 2, draw: () => {
        const pop = bearEvent.phase === 'look' ? 1 + Math.sin(Math.min(1, (1.15 - bearEvent.t) * 3.2) * Math.PI) * 0.4 : 1;
        const fx = bear.x + (bear.flip ? 42 : -42) - cam.x, fy = bear.y - bear.h - 14 - cam.y;
        g.save(); g.translate(fx, fy); g.scale(pop, pop);
        g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fillStyle = 'rgba(255,255,255,.94)'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#d7263d'; g.stroke();
        g.fillStyle = '#d7263d'; g.font = '900 16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('!', 0, 1); g.restore(); } });
    }
    if (CHRISTMAS && santa.mode !== 'wait' && near(santa.x, santa.y)) {
      const sw = santa.mode === 'rescue' ? 228 : 264, sh = sw * 460 / 1420;
      list.push({ y: santa.y + 39, draw: () => { // spark trail behind sleigh
        for (const sp of santa.sparks) {
          const u = 1 - sp.t / sp.life, sx = sp.x - cam.x, sy = sp.y - cam.y, r = sp.r * (0.5 + u);
          g.globalAlpha = Math.min(1, u * 1.6);
          if (sp.gold) { g.strokeStyle = '#ffd66e'; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(sx - r * 1.7, sy); g.lineTo(sx + r * 1.7, sy);
            g.moveTo(sx, sy - r * 1.7); g.lineTo(sx, sy + r * 1.7); g.stroke();
            g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(sx, sy, r * .55, 0, 7); g.fill();
          } else { g.fillStyle = 'rgba(255,255,255,.92)';
            g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); }
        }
        g.globalAlpha = 1; } });
      const skey = spriteImg('santa-sleigh-f' + santa.frame) ? 'santa-sleigh-f' + santa.frame : 'santa-sleigh';
      list.push({ y: santa.y + 40, draw: () => drawSprite(g, cam, skey, santa.x, santa.y, sw, sh, santa.dir > 0) }); }
    // Snow spray behind a moving sled (descent or lake driving). The
    // sled itself is a vehicle drawn by game.js drawCar — one sled,
    // exactly one place, never duplicated.
    buildSledSprites(); // parked sleds must render too, not only driven ones
    for (const c of sledCars) {
      if (!near(c.x, c.y) || !(c.v > 55)) continue;
      list.push({ y: c.y - 1, draw: () => {
        const back = c.dir === 2 ? -1 : c.dir === 1 ? 1 : 0;
        const backY = c.dir === 0 ? -1 : c.dir === 3 ? 1 : 0;
        g.fillStyle = 'rgba(255,255,255,.9)';
        for (let i = 0; i < 12; i++) {
          const u = (clock * 2.6 + i / 12) % 1;
          const sx = c.x + back * (24 + u * 40) + Math.sin(i * 7.3) * 7 - cam.x;
          const sy = c.y + 6 + backY * (10 + u * 26) - Math.sin(u * Math.PI) * 13 + (i % 3) * 3 - cam.y;
          g.beginPath(); g.arc(sx, sy, 2.5 - u * 1.3, 0, 7); g.fill();
        }
      } });
    }
    if (ride && ride.kind === 'husky') {
      // Sprite: dogs face LEFT, sled seat right-of-centre. Flip when
      // heading east/north (was inverted: team ran backwards) and
      // offset so the sled seat is under the player, dogs ahead.
      const P = game().P, east = P.dir === 2 || P.dir === 3;
      list.push({ y: P.y - 1, draw: () =>
        drawSprite(g, cam, 'husky-sled', P.x + (east ? 23 : -23), P.y + 8, 110, 50, east) });
    }
    if (ride && ride.kind === 'chairlift') {
      const P = game().P;
      // Round 21: rider SEATED on the chair (game.js suppresses the
      // standing sprite while chairliftRiding()); settle = boarding /
      // unloading ease so he sits down and stands up cleanly.
      const settle = Math.min(1, ride.t / 0.9, Math.max(0, (ride.dur - ride.t) / 0.9));
      list.push({ y: P.y + 30, draw: () => drawLiftChair(P.x, P.y - 70, P.y + 22, settle) });
    }
    if (skating.marks.length) list.push({ y: 1, draw: () => {
      g.save(); g.lineCap = 'round';
      for (const mk of skating.marks) { const l = Math.hypot(mk.vx, mk.vy) || 1, ux = mk.vx / l, uy = mk.vy / l;
        g.strokeStyle = 'rgba(240,250,255,' + Math.min(0.30, mk.t * 0.14).toFixed(3) + ')'; g.lineWidth = 1.6;
        for (const off of [-5, 5]) { const px = -uy * off, py = ux * off;
          g.beginPath(); g.moveTo(mk.x + px - ux * 7 - cam.x, mk.y + py - uy * 7 - cam.y);
          g.lineTo(mk.x + px + ux * 7 - cam.x, mk.y + py + uy * 7 - cam.y); g.stroke(); } }
      g.restore(); } });
    if (skating.on) { const P = game().P;
      list.push({ y: P.y + 1, draw: () => {
        const dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]];
        let vx = skating.vx, vy = skating.vy;
        if (Math.hypot(vx, vy) < 18) { const d = dirs[P.dir] || [0, 1]; vx = d[0]; vy = d[1]; }
        const l = Math.hypot(vx, vy) || 1, ux = vx / l, uy = vy / l, px = -uy, py = ux;
        g.save(); g.lineCap = 'round';
        for (const off of [-5.5, 5.5]) {
          const bx = P.x + px * off - cam.x, by = P.y + 3 + py * off - cam.y;
          g.strokeStyle = 'rgba(30,48,72,.35)'; g.lineWidth = 2.6; // blade shadow
          g.beginPath(); g.moveTo(bx - ux * 11, by - uy * 11 + 1.6); g.lineTo(bx + ux * 13, by + uy * 13 + 1.6); g.stroke();
          g.strokeStyle = '#dfeaf4'; g.lineWidth = 2; // steel blade
          g.beginPath(); g.moveTo(bx - ux * 11, by - uy * 11); g.lineTo(bx + ux * 12, by + uy * 12);
          g.lineTo(bx + ux * 15, by + uy * 15 - 2.6); g.stroke();
          g.fillStyle = '#c22f4e'; // red boot
          g.beginPath(); g.ellipse(bx - ux * 1, by - uy * 1 - 2.2, 5.2, 2.9, Math.atan2(uy, ux), 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(bx - 4, by - 6.4, 8, 1.8); // fur cuff
        }
        if (Math.hypot(skating.vx, skating.vy) > 90) { // ice spray
          g.fillStyle = 'rgba(255,255,255,.9)';
          for (let i = 0; i < 8; i++) { const u = (clock * 3 + i / 8) % 1;
            g.beginPath(); g.arc(P.x - ux * (10 + u * 22) + px * Math.sin(i * 7) * 7 - cam.x,
              P.y + 3 - uy * (10 + u * 22) - Math.sin(u * Math.PI) * 8 - cam.y, 2 - u, 0, 7); g.fill(); } }
        g.restore(); } });
    }
    if (skiRun) {
      // Skis + poles under the player for the whole gate run (was
      // gates only: the player ran the course on foot).
      const P = game().P, V = [[0, 1], [-1, 0], [1, 0], [0, -1]][P.dir] || [1, 0];
      list.push({ y: P.y - 1, draw: () => {
        const px = -V[1], py = V[0];
        g.lineCap = 'round';
        for (const s of [-5, 5]) {
          const bx = P.x + px * s - cam.x, by = P.y + 2 + py * s - cam.y;
          g.strokeStyle = '#c22f4e'; g.lineWidth = 3.4;
          g.beginPath();
          g.moveTo(bx - V[0] * 15, by - V[1] * 15);
          g.lineTo(bx + V[0] * 17, by + V[1] * 17);
          g.lineTo(bx + V[0] * 21, by + V[1] * 21 - 4); // upturned tip
          g.stroke();
          g.strokeStyle = 'rgba(40,50,70,.85)'; g.lineWidth = 1.8; // pole
          g.beginPath();
          g.moveTo(bx + px * 6, by - 16);
          g.lineTo(bx + px * 9 - V[0] * 8, by + 1 - V[1] * 8);
          g.stroke();
        }
      } });
    }
    /* Round 18 chairlift: visible double cables with sag, pylons with
       crossarms/wheels, hangers/seats/footrests, painted stations.
       (Was: floating chair sprites, no ropes — user couldn't see them.) */
    const LIFT_A = [5450, 5150], LIFT_B = [5720, 4880];
    const liftPt = u => ({ x: LIFT_A[0] + (LIFT_B[0] - LIFT_A[0]) * u, y: LIFT_A[1] + (LIFT_B[1] - LIFT_A[1]) * u });
    const SUPPORTS = [0, 0.3, 0.58, 0.84, 1];
    const cableY = u => { // cable height point (world y) with sag between supports
      const p = liftPt(u); let sag = 0;
      for (let i = 0; i < SUPPORTS.length - 1; i++) if (u >= SUPPORTS[i] && u <= SUPPORTS[i + 1]) {
        const t = (u - SUPPORTS[i]) / (SUPPORTS[i + 1] - SUPPORTS[i]); sag = Math.sin(t * Math.PI) * 13; }
      return p.y - 96 + sag;
    };
    function drawLiftChair(wx, cableTopY, seatY, settle) {
      const x = wx - cam.x, cy = cableTopY - cam.y, sy = seatY - cam.y;
      const seated = settle !== undefined;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      if (seated) { // chair + rider sway together around the cable grip
        const sway = Math.sin(clock * 1.15) * 0.028, bob = Math.sin(clock * 2.3) * 0.8;
        g.translate(x, cy); g.rotate(sway); g.translate(-x, -cy + bob);
      }
      g.fillStyle = 'rgba(30,48,72,.20)'; g.beginPath(); g.ellipse(x, sy + 34, 20, 4.5, 0, 0, 7); g.fill(); // ground shadow
      // hanger arm + grip on cable
      g.strokeStyle = '#26374c'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(x, cy); g.quadraticCurveTo(x + 3, (cy + sy) / 2, x, sy - 20); g.stroke();
      g.strokeStyle = 'rgba(210,228,244,.55)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x - 1.2, cy + 2); g.quadraticCurveTo(x + 1.6, (cy + sy) / 2, x - 1.2, sy - 20); g.stroke();
      g.fillStyle = '#1d2c40'; g.fillRect(x - 6, cy - 3.5, 12, 6);
      g.fillStyle = '#8fa6bc'; g.beginPath(); g.arc(x - 3.4, cy - 0.5, 2, 0, 7); g.arc(x + 3.4, cy - 0.5, 2, 0, 7); g.fill();
      // backrest slats (painted wood, snow on top)
      for (let i = 0; i < 3; i++) { const y = sy - 20 + i * 6;
        const gr2 = g.createLinearGradient(x - 17, y, x + 17, y);
        gr2.addColorStop(0, '#7a4a28'); gr2.addColorStop(0.5, '#a9713f'); gr2.addColorStop(1, '#5f3a20');
        g.fillStyle = gr2; g.beginPath(); g.roundRect(x - 17, y, 34, 4.6, 2); g.fill(); }
      g.fillStyle = 'rgba(248,252,255,.92)'; g.beginPath(); g.ellipse(x - 4, sy - 20.6, 13, 2.2, 0, 0, 7); g.fill();
      // seat bench + side frames
      const sg = g.createLinearGradient(x - 18, sy, x + 18, sy);
      sg.addColorStop(0, '#8a5a30'); sg.addColorStop(0.5, '#c08a4e'); sg.addColorStop(1, '#6e4525');
      g.fillStyle = sg; g.beginPath(); g.roundRect(x - 18, sy, 36, 5.5, 2); g.fill();
      g.fillStyle = 'rgba(248,252,255,.55)'; g.fillRect(x - 16, sy, 13, 1.8);
      g.strokeStyle = '#26374c'; g.lineWidth = 2.4;
      for (const sx of [-16, 16]) { g.beginPath(); g.moveTo(x + sx, sy - 20); g.lineTo(x + sx, sy + 3); g.lineTo(x + sx * 0.82, sy + 17); g.stroke(); }
      if (seated) drawSeatedRider(x, sy, settle);
      // safety bar in FRONT of the rider + footrest under his boots
      g.strokeStyle = 'rgba(38,55,76,.95)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x - 16, sy - 10); g.quadraticCurveTo(x, sy - 4, x + 16, sy - 10); g.stroke();
      g.strokeStyle = 'rgba(215,232,248,.55)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - 15, sy - 11.4); g.quadraticCurveTo(x, sy - 5.4, x + 15, sy - 11.4); g.stroke();
      g.strokeStyle = 'rgba(38,55,76,.9)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 13, sy + 18); g.lineTo(x + 13, sy + 18); g.stroke();
      g.fillStyle = 'rgba(248,252,255,.8)'; g.fillRect(x - 12, sy + 16.6, 10, 1.6);
      g.restore();
    }
    // Round 21: seated rider — butt on the seat bench, torso upright
    // against the backrest, thighs forward, shins hanging to boots on
    // the footrest, arms resting toward the safety bar. Head is the
    // player's own avatar head (drawHead); body in winter sweater.
    function drawSeatedRider(x, sy, settle) {
      const lift = (1 - settle) * -7; // boarding: lowers onto the seat
      const hipY = sy - 3 + lift, shoY = sy - 27 + lift;
      const swing = Math.sin(clock * 1.7) * 1.6 * settle; // legs dangle
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      // legs: thigh hip->knee (forward/down), shin knee->boot on footrest
      for (const sd of [-1, 1]) {
        const hx = x + sd * 6.5, kx = x + sd * 9, ky = sy + 7 + lift * 0.4;
        const bx = x + sd * 8.5 + swing * sd * 0.4, by = sy + 17;
        g.strokeStyle = '#2e4258'; g.lineWidth = 7.5; // trousers
        g.beginPath(); g.moveTo(hx, hipY); g.lineTo(kx, ky); g.stroke();
        g.strokeStyle = '#26374c'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(kx, ky); g.lineTo(bx, by - 3); g.stroke();
        g.strokeStyle = 'rgba(190,212,234,.35)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(hx - 1.5, hipY - 1); g.lineTo(kx - 1.5, ky - 1); g.stroke();
        // boot resting on the footrest bar
        g.fillStyle = '#4a2f1c';
        g.beginPath(); g.roundRect(bx - 5, by - 4.5, 11, 5.5, 2.4); g.fill();
        g.fillStyle = 'rgba(248,252,255,.9)'; g.fillRect(bx - 5, by - 5.6, 11, 2); // snow cuff
      }
      // torso: winter sweater, upright against backrest
      const tg = g.createLinearGradient(x - 11, shoY, x + 11, shoY);
      tg.addColorStop(0, '#a63d40'); tg.addColorStop(0.5, '#c94f52'); tg.addColorStop(1, '#8c3236');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(x - 10.5, hipY + 2); g.quadraticCurveTo(x - 12, shoY + 8, x - 8.5, shoY);
      g.lineTo(x + 8.5, shoY); g.quadraticCurveTo(x + 12, shoY + 8, x + 10.5, hipY + 2);
      g.quadraticCurveTo(x, hipY + 5, x - 10.5, hipY + 2); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,233,174,.85)'; g.lineWidth = 2; // sweater stripe
      g.beginPath(); g.moveTo(x - 10.8, hipY - 6); g.quadraticCurveTo(x, hipY - 3.5, x + 10.8, hipY - 6); g.stroke();
      g.strokeStyle = 'rgba(90,26,30,.65)'; g.lineWidth = 1.8; // zipper
      g.beginPath(); g.moveTo(x, shoY + 5); g.lineTo(x, hipY + 1); g.stroke();
      g.fillStyle = 'rgba(248,252,255,.95)'; // scarf
      g.beginPath(); g.ellipse(x, shoY + 2.5, 8, 3.4, 0, 0, 7); g.fill();
      g.fillRect(x + 4.5, shoY + 3, 4.5, 10);
      // arms resting down toward the safety bar, mitten hands
      for (const sd of [-1, 1]) {
        g.strokeStyle = '#b44549'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(x + sd * 9.5, shoY + 4);
        g.quadraticCurveTo(x + sd * 13.5, shoY + 15, x + sd * 11, sy - 8 + lift * 0.5); g.stroke();
        g.fillStyle = '#f2c14e';
        g.beginPath(); g.arc(x + sd * 11, sy - 7.5 + lift * 0.5, 3.6, 0, 7); g.fill();
      }
      // fallback winter head (avatar head drawn over it when atlas ready)
      const hy = shoY - 10;
      g.fillStyle = '#f0c297'; g.beginPath(); g.arc(x, hy, 9.5, 0, 7); g.fill();
      g.fillStyle = '#a63d40'; g.beginPath(); g.arc(x, hy - 2.5, 10, Math.PI, 0); g.fill(); // beanie
      g.fillStyle = 'rgba(248,252,255,.95)'; g.fillRect(x - 10, hy - 4.5, 20, 3.4);
      g.beginPath(); g.arc(x, hy - 12.5, 3.4, 0, 7); g.fill(); // pompom
      g.fillStyle = '#2a1c12';
      g.beginPath(); g.arc(x - 3.4, hy + 1.5, 1.3, 0, 7); g.arc(x + 3.4, hy + 1.5, 1.3, 0, 7); g.fill();
      g.strokeStyle = '#8c5a3c'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(x, hy + 3.4, 3.6, 0.25, Math.PI - 0.25); g.stroke();
      g.fillStyle = 'rgba(240,140,140,.55)';
      g.beginPath(); g.arc(x - 6.4, hy + 4.4, 2.2, 0, 7); g.arc(x + 6.4, hy + 4.4, 2.2, 0, 7); g.fill();
      g.restore();
      // player's own avatar head above the scarf (covers fallback)
      try { const G = game(); if (G && G.drawHead && G.S)
        G.drawHead(G.S.id, 0, x, shoY - 10, 30); } catch (e) {}
    }
    function drawLiftStation(wx, wy, top) {
      // Round 20 COMPLETE station: boarding platform at chair height,
      // operator hut, queue rails, roof, sign, lamps, and the bullwheel
      // at cable height (wy-96) with cables looping around it — no
      // disconnected rope ends at either station.
      const x = wx - cam.x, y = wy - cam.y;
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
      const dir = top ? -1 : 1; // line arrives from SW at base, NE at top
      // ground shadow + snow apron
      g.fillStyle = 'rgba(30,48,72,.20)'; g.beginPath(); g.ellipse(x, y + 38, 86, 10, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(240,248,255,.45)'; g.beginPath(); g.ellipse(x, y + 35, 72, 6, 0, 0, 7); g.fill();
      // operator hut (side opposite the line)
      const hx = x - dir * 74;
      const hut = g.createLinearGradient(hx - 24, y, hx + 24, y);
      hut.addColorStop(0, '#6e4a2c'); hut.addColorStop(0.5, '#96683c'); hut.addColorStop(1, '#54381e');
      g.fillStyle = hut; g.fillRect(hx - 24, y - 34, 48, 62);
      g.strokeStyle = 'rgba(40,24,12,.5)'; g.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(hx + i * 10, y - 34); g.lineTo(hx + i * 10, y + 28); g.stroke(); }
      const hroof = g.createLinearGradient(hx - 30, y - 52, hx + 30, y - 32);
      hroof.addColorStop(0, '#5d748e'); hroof.addColorStop(1, '#24374e');
      g.fillStyle = hroof; g.beginPath();
      g.moveTo(hx - 30, y - 32); g.lineTo(hx, y - 54); g.lineTo(hx + 30, y - 32); g.lineTo(hx + 24, y - 27); g.lineTo(hx, y - 46); g.lineTo(hx - 24, y - 27); g.closePath(); g.fill();
      g.fillStyle = 'rgba(250,253,255,.95)';
      g.beginPath(); g.moveTo(hx - 18, y - 42); g.lineTo(hx, y - 54); g.lineTo(hx + 16, y - 43); g.quadraticCurveTo(hx, y - 48, hx - 18, y - 42); g.fill();
      // hut window (warm, operator inside) + door
      const win = g.createLinearGradient(hx - 14, y - 24, hx + 2, y - 4);
      win.addColorStop(0, '#ffe9ae'); win.addColorStop(1, '#d99a4e');
      g.fillStyle = win; g.fillRect(hx - 15, y - 24, 17, 19);
      g.strokeStyle = '#3a2812'; g.lineWidth = 2; g.strokeRect(hx - 15, y - 24, 17, 19);
      g.beginPath(); g.moveTo(hx - 6.5, y - 24); g.lineTo(hx - 6.5, y - 5); g.moveTo(hx - 15, y - 14.5); g.lineTo(hx + 2, y - 14.5); g.stroke();
      g.fillStyle = '#4a3018'; g.fillRect(hx + 7, y - 20, 14, 48);
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(hx + 18, y + 4, 1.8, 0, 7); g.fill();
      // boarding platform deck (chair seat passes just above it) + ramp/steps
      const deck = g.createLinearGradient(x - 66, y, x + 66, y);
      deck.addColorStop(0, '#6e4a2c'); deck.addColorStop(0.5, '#a1713f'); deck.addColorStop(1, '#5c3d24');
      g.fillStyle = deck; g.beginPath();
      g.moveTo(x - 66, y + 14); g.lineTo(x + 66, y + 14); g.lineTo(x + 54, y + 36); g.lineTo(x - 54, y + 36); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(40,24,12,.45)'; g.lineWidth = 1;
      for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(x + i * 11, y + 15); g.lineTo(x + i * 9, y + 35); g.stroke(); }
      g.fillStyle = 'rgba(248,252,255,.8)';
      g.beginPath(); g.ellipse(x - 46, y + 16, 17, 2.8, 0, 0, 7); g.ellipse(x + 47, y + 17, 14, 2.4, 0, 0, 7); g.fill();
      // boarding ramp on the entry side + yellow safety line
      g.fillStyle = '#7d5630'; g.beginPath();
      g.moveTo(x - dir * 66, y + 14); g.lineTo(x - dir * 92, y + 34); g.lineTo(x - dir * 54, y + 36); g.closePath(); g.fill();
      g.strokeStyle = '#ffd23f'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x - 30, y + 22); g.lineTo(x + 30, y + 22); g.stroke();
      // queue rails with rope
      g.strokeStyle = '#4a3520'; g.lineWidth = 2.6;
      for (const sx of [-60, -42, 42, 60]) { g.beginPath(); g.moveTo(x + sx, y + 34); g.lineTo(x + sx, y + 14); g.stroke(); }
      g.strokeStyle = '#a63d40'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 60, y + 17); g.quadraticCurveTo(x - 51, y + 21, x - 42, y + 17);
      g.moveTo(x + 42, y + 17); g.quadraticCurveTo(x + 51, y + 21, x + 60, y + 17); g.stroke();
      // bullwheel support column + machinery housing
      const bg = g.createLinearGradient(x - 8, y, x + 8, y);
      bg.addColorStop(0, '#77879a'); bg.addColorStop(0.5, '#46586e'); bg.addColorStop(1, '#26374c');
      g.fillStyle = bg; g.beginPath();
      g.moveTo(x - 8, y + 16); g.lineTo(x - 4, y - 88); g.lineTo(x + 4, y - 88); g.lineTo(x + 8, y + 16); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(20,32,48,.5)'; g.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) { const y1 = y + 8 - i * 22;
        g.beginPath(); g.moveTo(x - 7 + i * 0.6, y1); g.lineTo(x + 7 - i * 0.6, y1 - 22);
        g.moveTo(x + 7 - i * 0.6, y1); g.lineTo(x - 7 + i * 0.6, y1 - 22); g.stroke(); }
      g.fillStyle = '#33465e'; g.beginPath(); g.roundRect(x - 15, y - 74, 30, 20, 4); g.fill(); // drive housing
      g.fillStyle = '#c9a24e'; g.beginPath(); g.arc(x - 8, y - 64, 2.2, 0, 7); g.arc(x + 8, y - 64, 2.2, 0, 7); g.fill();
      // BULLWHEEL at cable height: horizontal wheel the cable loops around
      const by = y - 96;
      g.save(); g.translate(x, by); g.rotate(Math.PI / 4);
      g.strokeStyle = '#1d2c40'; g.lineWidth = 4.5;
      g.beginPath(); g.ellipse(0, 0, 11, 24, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(190,212,234,.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(0, 0, 11, 24, 0, Math.PI * 0.9, Math.PI * 1.7); g.stroke();
      g.lineWidth = 2; g.strokeStyle = '#33465e';
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + clock * 0.55 * dir;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 10, Math.sin(a) * 22); g.stroke(); }
      g.fillStyle = '#c9a24e'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
      g.fillStyle = '#7a5c1e'; g.beginPath(); g.arc(0, 0, 1.8, 0, 7); g.fill();
      g.restore();
      // roof over bullwheel + platform, on posts
      for (const sx of [-52, 52]) {
        const pg = g.createLinearGradient(x + sx - 4, y, x + sx + 4, y);
        pg.addColorStop(0, '#5c3d24'); pg.addColorStop(0.5, '#8a5f36'); pg.addColorStop(1, '#4a3018');
        g.fillStyle = pg; g.fillRect(x + sx - 4, y - 104, 8, 120);
        g.fillStyle = 'rgba(248,252,255,.85)'; g.fillRect(x + sx - 4, y - 104, 8, 3);
      }
      const roof = g.createLinearGradient(x - 68, y - 138, x + 68, y - 100);
      roof.addColorStop(0, '#637b97'); roof.addColorStop(0.45, '#33465e'); roof.addColorStop(1, '#1f3049');
      g.fillStyle = roof; g.beginPath();
      g.moveTo(x - 68, y - 100); g.lineTo(x, y - 140); g.lineTo(x + 68, y - 100);
      g.lineTo(x + 59, y - 93); g.lineTo(x, y - 128); g.lineTo(x - 59, y - 93); g.closePath(); g.fill();
      g.fillStyle = 'rgba(250,253,255,.95)';
      g.beginPath(); g.moveTo(x - 38, y - 119); g.lineTo(x, y - 140); g.lineTo(x + 34, y - 121);
      g.quadraticCurveTo(x, y - 130, x - 38, y - 119); g.fill();
      g.beginPath(); g.ellipse(x - 48, y - 105, 13, 3, -0.35, 0, 7); g.ellipse(x + 49, y - 106, 11, 2.6, 0.35, 0, 7); g.fill();
      g.strokeStyle = 'rgba(16,28,44,.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 68, y - 100); g.lineTo(x + 68, y - 100); g.stroke();
      // sign board on platform front (bullwheel stays visible above)
      g.fillStyle = '#4a3018'; g.fillRect(x - 34, y + 24, 68, 15);
      g.strokeStyle = '#c9a24e'; g.lineWidth = 1.3; g.strokeRect(x - 34, y + 24, 68, 15);
      g.fillStyle = '#ffe9ae'; g.font = '700 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(top ? 'AURORA SUMMIT' : 'CHAIRLIFT', x, y + 31.5);
      g.fillStyle = 'rgba(248,252,255,.9)'; g.fillRect(x - 34, y + 22, 68, 2.2);
      // warm lamps on posts
      for (const sx of [-52, 52]) {
        const lg = g.createRadialGradient(x + sx, y - 46, 1, x + sx, y - 46, 16);
        lg.addColorStop(0, 'rgba(255,224,150,.8)'); lg.addColorStop(1, 'rgba(255,224,150,0)');
        g.fillStyle = lg; g.beginPath(); g.arc(x + sx, y - 46, 16, 0, 7); g.fill();
        g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(x + sx, y - 46, 3.2, 0, 7); g.fill();
        g.strokeStyle = '#22344c'; g.lineWidth = 1.4; g.strokeRect(x + sx - 3.8, y - 50, 7.6, 8.6);
      }
      g.restore();
    }
    if (near(5585, 5015)) {
      // cables (two lines, dark + highlight, sagging) — drawn high, y-sorted late
      list.push({ y: 99990, draw: () => {
        // ONE continuous rope: up-line -> loop arc around TOP bullwheel
        // -> down-line -> loop arc around BASE bullwheel (round 20).
        g.save(); g.lineCap = 'round';
        const cpt = (u, off) => { const p = liftPt(u);
          return [p.x + off * 0.707 - cam.x, cableY(u) + off * 0.707 - cam.y]; };
        const rope = dy => {
          g.beginPath();
          for (let i = 0; i <= 60; i++) { const [px, py] = cpt(i / 60, -7);
            i ? g.lineTo(px, py + dy) : g.moveTo(px, py + dy); }
          const [tx, ty] = cpt(1, 0);
          for (let i = 1; i <= 16; i++) { const a = -Math.PI * 0.75 + (i / 16) * Math.PI;
            g.lineTo(tx + Math.cos(a) * 9.9, ty + dy + Math.sin(a) * 9.9); }
          for (let i = 60; i >= 0; i--) { const [px, py] = cpt(i / 60, 7); g.lineTo(px, py + dy); }
          const [bx, by] = cpt(0, 0);
          for (let i = 1; i <= 16; i++) { const a = Math.PI * 0.25 + (i / 16) * Math.PI;
            g.lineTo(bx + Math.cos(a) * 9.9, by + dy + Math.sin(a) * 9.9); }
          g.closePath();
        };
        g.strokeStyle = 'rgba(18,28,42,.95)'; g.lineWidth = 2.8; rope(0); g.stroke();
        g.strokeStyle = 'rgba(215,232,248,.65)'; g.lineWidth = 1; rope(-1.1); g.stroke();
        g.restore();
      } });
      // support pylons
      for (const u of [0.3, 0.58, 0.84]) { const p = liftPt(u);
        list.push({ y: p.y + 4, draw: () => {
          const x = p.x - cam.x, gy = p.y - cam.y, ty = cableY(u) - cam.y;
          g.save(); g.lineCap = 'round';
          g.fillStyle = 'rgba(30,48,72,.22)'; g.beginPath(); g.ellipse(x, gy + 4, 24, 5, 0, 0, 7); g.fill();
          const pg = g.createLinearGradient(x - 7, gy, x + 7, gy);
          pg.addColorStop(0, '#77879a'); pg.addColorStop(0.45, '#46586e'); pg.addColorStop(1, '#26374c');
          g.fillStyle = pg; g.beginPath();
          g.moveTo(x - 7, gy + 3); g.lineTo(x - 3.4, ty + 8); g.lineTo(x + 3.4, ty + 8); g.lineTo(x + 7, gy + 3); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(20,32,48,.55)'; g.lineWidth = 1.6; // lattice braces
          for (let i = 0; i < 4; i++) { const y1 = gy - 6 - i * 19, y2 = y1 - 19;
            g.beginPath(); g.moveTo(x - 6 + i * 0.7, y1); g.lineTo(x + 6 - i * 0.7, y2);
            g.moveTo(x + 6 - i * 0.7, y1); g.lineTo(x - 6 + i * 0.7, y2); g.stroke(); }
          g.fillStyle = 'rgba(248,252,255,.9)'; g.beginPath(); g.ellipse(x, gy + 2, 13, 3.4, 0, 0, 7); g.fill(); // snow base
          // crossarm + wheels under both cables
          g.strokeStyle = '#26374c'; g.lineWidth = 4.4;
          g.beginPath(); g.moveTo(x - 17, ty + 9); g.lineTo(x + 17, ty - 9); g.stroke();
          g.strokeStyle = 'rgba(215,232,248,.5)'; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(x - 17, ty + 7.4); g.lineTo(x + 17, ty - 10.6); g.stroke();
          // sheave trains: 3 small wheels under each cable, rope rests on them
          for (const off of [-7, 7]) for (let wi = -1; wi <= 1; wi++) {
            const wx = x + off * 0.707 + wi * 9 * 0.707, wy = ty + off * 0.707 - wi * 9 * 0.707;
            g.fillStyle = '#1d2c40'; g.beginPath(); g.arc(wx, wy + 3.4, 4.4, 0, 7); g.fill();
            g.strokeStyle = 'rgba(190,212,234,.55)'; g.lineWidth = 1;
            g.beginPath(); g.arc(wx, wy + 3.4, 4.4, Math.PI, Math.PI * 1.65); g.stroke();
            g.fillStyle = '#c9a24e'; g.beginPath(); g.arc(wx, wy + 3.4, 1.5, 0, 7); g.fill(); }
          g.restore();
        } });
      }
      // stations
      list.push({ y: LIFT_A[1] + 36, draw: () => drawLiftStation(LIFT_A[0], LIFT_A[1], false) });
      list.push({ y: LIFT_B[1] + 36, draw: () => drawLiftStation(LIFT_B[0], LIFT_B[1], true) });
    }
    // Ambient chairs circulate the FULL loop around both bullwheels —
    // arriving/departing through the stations, never teleporting.
    for (let i = 0; i < 4; i++) {
      const t = (clock * 0.011 + i / 4) % 1;
      let wx, cy, sortY;
      if (t < 0.46) { const u = t / 0.46, p = liftPt(u);
        wx = p.x - 7 * 0.707; cy = cableY(u) - 7 * 0.707; sortY = p.y; }
      else if (t < 0.5) { const a = -Math.PI * 0.75 + ((t - 0.46) / 0.04) * Math.PI;
        wx = LIFT_B[0] + Math.cos(a) * 9.9; cy = LIFT_B[1] - 96 + Math.sin(a) * 9.9; sortY = LIFT_B[1]; }
      else if (t < 0.96) { const u = 1 - (t - 0.5) / 0.46, p = liftPt(u);
        wx = p.x + 7 * 0.707; cy = cableY(u) + 7 * 0.707; sortY = p.y; }
      else { const a = Math.PI * 0.25 + ((t - 0.96) / 0.04) * Math.PI;
        wx = LIFT_A[0] + Math.cos(a) * 9.9; cy = LIFT_A[1] - 96 + Math.sin(a) * 9.9; sortY = LIFT_A[1]; }
      if (near(wx, cy + 60)) { const fx = wx, fy = cy;
        list.push({ y: sortY + 2, draw: () => drawLiftChair(fx, fy, fy + 62) }); }
    }
    // Ski gates.
    if (skiRun) SKI_GATES.forEach((gate, i) => {
      if (!near(gate[0], gate[1])) return;
      list.push({ y: gate[1], draw: () => {
        g.fillStyle = i < skiRun.gate ? '#9dff8a' : '#ff6b6b';
        g.fillRect(gate[0] - 18 - cam.x, gate[1] - 26 - cam.y, 4, 26);
        g.fillRect(gate[0] + 14 - cam.x, gate[1] - 26 - cam.y, 4, 26);
      } });
    });
  }
  // Overlay after lighting: snowfall, ferry fog, fireworks, flash.
  let snow = [];
  /* Exit button (DOM) shown inside every Frosthaven interior. */
  let exitBtn = null;
  function syncExitButton(room) {
    try {
      const doc = root.document; if (!doc || !doc.body) return;
      if (!exitBtn) {
        exitBtn = doc.createElement('button');
        exitBtn.id = 'frostExitBtn';
        exitBtn.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:60;' +
          'padding:10px 20px;border-radius:999px;border:2px solid rgba(255,255,255,.65);cursor:pointer;' +
          'background:rgba(18,38,66,.88);color:#fff;font:600 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35)';
        exitBtn.addEventListener('click', () => { const g = game(); if (g && g.leaveRoom) g.leaveRoom(); });
        doc.body.appendChild(exitBtn);
      }
      const inFrostRoom = !!(room && /^frost-/.test(room.id || ''));
      exitBtn.style.display = inFrostRoom ? 'block' : 'none';
      if (inFrostRoom) exitBtn.textContent = '🚪 Exit ' + (room.name || 'Building');
    } catch (e) {}
  }
  // Exit marker (round 20, user: no door needed inside buildings —
  // just exit text + direction arrow). Trigger unchanged: walk to
  // the arrow at the bottom entry point, or use the named Exit button.
  function drawExitDoor(g, cam, room) {
    const dx = (room.dx || room.w * 8) - cam.x, baseY = room.h * T - cam.y;
    const bob = Math.sin(performance.now() / 280) * 3;
    g.save(); g.textAlign = 'center';
    g.font = 'bold 15px system-ui,sans-serif';
    g.lineWidth = 4; g.strokeStyle = 'rgba(10,20,36,.85)';
    g.strokeText('EXIT', dx, baseY - 34 + bob);
    g.fillStyle = '#ffd23f'; g.fillText('EXIT', dx, baseY - 34 + bob);
    // direction arrow pointing down to the exit point
    g.beginPath();
    g.moveTo(dx - 11, baseY - 26 + bob); g.lineTo(dx + 11, baseY - 26 + bob);
    g.lineTo(dx, baseY - 10 + bob); g.closePath();
    g.lineWidth = 3; g.stroke(); g.fill();
    g.restore();
  }
  // Rotating lighthouse beam + light pool reflecting on ground/sea.
  const LAMP = { x: 1897, y: 4495 }; // painted lamp-room centre (was 4560: glow halfway down the tower)
  function drawLighthouseBeam(g, cam, clock) {
    const lx = LAMP.x - cam.x, ly = LAMP.y - cam.y;
    if (lx < -900 || ly < -700 || lx > 2600 || ly > 2000) return;
    const ang = clock * 0.45; // one sweep ~14s
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const off of [0, Math.PI]) {
      const a = ang + off, len = 720, spread = 0.10;
      const grad = g.createRadialGradient(lx, ly, 8, lx, ly, len);
      grad.addColorStop(0, 'rgba(255,238,180,.20)');
      grad.addColorStop(0.5, 'rgba(255,224,150,.07)');
      grad.addColorStop(1, 'rgba(255,224,150,0)');
      g.fillStyle = grad; g.beginPath(); g.moveTo(lx, ly);
      g.arc(lx, ly, len, a - spread, a + spread); g.closePath(); g.fill();
      const px = lx + Math.cos(a) * len * 0.72, py = ly + Math.sin(a) * len * 0.72 + 24;
      const pool = g.createRadialGradient(px, py, 4, px, py, 140);
      pool.addColorStop(0, 'rgba(255,234,175,.13)'); pool.addColorStop(1, 'rgba(255,234,175,0)');
      g.fillStyle = pool; g.beginPath(); g.ellipse(px, py, 140, 48, a, 0, 7); g.fill();
    }
    const core = g.createRadialGradient(lx, ly, 1, lx, ly, 19);
    core.addColorStop(0, 'rgba(255,250,220,.65)'); core.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = core; g.beginPath(); g.arc(lx, ly, 19, 0, 7); g.fill();
    /* Round 24: NO drawn cap. The lamp top is the ORIGINAL painted
       lighthouse sprite's top (assets sprite-lighthouse), cropped to
       dome+glass+gallery and laid over the panel tower, tilted with
       it. Drawn dome/yellow-band iterations all looked cartoon. */
    g.globalCompositeOperation = 'source-over';
    const topIm = spriteImg('lighthouse');
    if (topIm) {
      g.imageSmoothingEnabled = true;
      g.translate(lx, ly + 38); g.rotate(0.035);
      // crop x82..212 y2..140 of 288x393 sprite -> 90x76 world px,
      // glass centre lands on LAMP, gallery base on the tower top
      g.drawImage(topIm, 82, 2, 130, 138, -45, -76, 90, 76);
      g.imageSmoothingEnabled = false;
    }
    g.restore();
  }
  function drawOverlay(g, cam, VW, VH, clock, room) {
    const P = game() && game().P; if (!P) return;
    syncExitButton(room);
    if (room && /^frost-/.test(room.id || '')) drawExitDoor(g, cam, room);
    if (!room && inFrost(P.x, P.y)) drawLighthouseBeam(g, cam, clock);
    const here = !room && inFrost(P.x, P.y);
    if (here) {
      // Round 19: screen-space aurora ribbons removed (user: faint
      // fixed wavy overlay at top of screen). No top waves.
      // Coloured light strings (Christmas) / warm lamp glow dots.
      if (CHRISTMAS) {
        const cols = ['#ff6b6b', '#ffd23f', '#7fd8ff', '#9dff8a', '#ff9df5'];
        for (const line of LIGHT_STRINGS) for (let i = 0; i <= 24; i++) {
          const p = pathPoint(line, i / 24), x = p.x - cam.x, y = p.y - cam.y + Math.sin(i * 1.7) * 3;
          if (x < -10 || y < -10 || x > VW + 10 || y > VH + 10) continue;
          g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill();
        }
      }
      // Falling snow (screen space, recycled).
      if (!snow.length) snow = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() }));
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of snow) {
        f.y += 0.0016 * f.s + 0.0009; f.x += Math.sin(clock * 2 + f.s * 9) * 0.0004;
        if (f.y > 1) { f.y = 0; f.x = Math.random(); }
        g.fillRect(f.x * VW, f.y * VH, f.s * 2, f.s * 2);
      }
    }
    // Bear kill fade (Christmas off): black in, respawn, black out.
    if (bearEvent.phase === 'kill') {
      const t = bearEvent.t; // 2.0 -> 0
      const a = t > 1.0 ? Math.min(1, (2.0 - t) / 0.85) : Math.max(0, t / 0.85);
      g.fillStyle = 'rgba(4,8,16,' + a.toFixed(3) + ')';
      g.fillRect(0, 0, VW, VH);
    }
    // Ferry fog beat: thickest mid-crossing, so the sail reads as mist.
    if (ferryRide) {
      const u = ferryRide.t / ferryRide.dur, fog = Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
      g.fillStyle = 'rgba(226,238,248,' + (fog * 0.82).toFixed(3) + ')';
      g.fillRect(0, 0, VW, VH);
    }
    if (fireworks.length) {
      fireworks = fireworks.filter(f => (f.t -= 0.016) > 0);
      for (const f of fireworks) {
        f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.vy += 55 * 0.016;
        g.fillStyle = f.c; g.fillRect(f.x - cam.x, f.y - cam.y, 3, 3);
      }
    }
    if (flash > 0) { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.75, flash * 2).toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); }
    if (snowball && !room) { // top-centre score, never over the player
      const txt = '❄ You ' + snowball.score + '—' + snowball.them + ' · ' +
        Math.ceil(snowball.t) + 's · ' + (snowball.reload > 0 ? 'making…' :
        '●'.repeat(snowball.ammo) + '○'.repeat(6 - snowball.ammo));
      g.save(); g.font = '800 11px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(txt).width + 34;
      g.fillStyle = 'rgba(13,34,58,.78)';
      g.beginPath(); g.roundRect(VW / 2 - w / 2, 74, w, 26, 13); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#fff'; g.fillText(txt, VW / 2, 88); g.restore();
    }
    drawSantaArrow(g, cam, VW, VH, clock, room, P);
  }
  /* Red Christmas arrow below the "Santa is coming" banner text, pointing
     from the player toward Santa while he is off-screen. The banner is a
     DOM element (#banner in game.js/index.html), so gate on its live text
     (another banner replacing it hides the arrow too) and sit the arrow
     just under its real on-screen box. Canvas-drawn: no DOM of our own. */
  function drawSantaArrow(g, cam, VW, VH, clock, room, P) {
    santaArrow.angle = Math.atan2(santa.y - P.y, santa.x - P.x);
    // Sleigh sprite is 168x58, centred on santa.x with its base at santa.y.
    santaArrow.onScreen = santa.x + 84 > cam.x && santa.x - 84 < cam.x + VW &&
      santa.y > cam.y && santa.y - 58 < cam.y + VH;
    let bannerBottom = 150; // fallback: top-centre banner (~64px + compact box) if DOM unreadable
    santaArrow.banner = false;
    try {
      const b = root.document && root.document.querySelector('#banner');
      if (b && b.classList.contains('on') && /Santa is (flying|landing)/.test(b.textContent || '')) {
        santaArrow.banner = true;
        const r = b.getBoundingClientRect(), ih = root.innerHeight || 0;
        if (r && r.height > 0 && ih > 0) bannerBottom = r.bottom / ih * VH;
      }
    } catch (e) { /* arrow simply stays hidden without the banner */ }
    // Banner + arrow stay up while Santa approaches; the moment he is
    // in view both come down (user: remove arrow when Santa is on view).
    if (santaArrow.onScreen && santaArrow.banner) {
      try { const b = root.document.querySelector('#banner'); if (b) b.classList.remove('on'); } catch (e) {}
      santaArrow.banner = false;
    }
    santaArrow.dist = Math.hypot(P.x - santa.x, P.y - santa.y);
    santaArrow.visible = !!(CHRISTMAS && !room && inFrost(P.x, P.y) &&
      (santa.mode === 'fly' || santa.mode === 'land') && santaArrow.dist < 1150 &&
      santaArrow.banner && !santaArrow.onScreen);
    if (!santaArrow.visible) return;
    const a = santaArrow.angle;
    const nudge = Math.sin(clock * 4) * 2.5; // gentle bob toward Santa
    const cx = VW / 2 + Math.cos(a) * nudge;
    const cy = bannerBottom + 18 + Math.sin(a) * nudge;
    const s = 1 + Math.sin(clock * 5) * 0.07; // soft pulse
    g.save(); g.translate(cx, cy); g.scale(s, s);
    // Festive badge so the red reads clearly against snow and sky alike.
    g.beginPath(); g.arc(0, 0, 14.5, 0, 7);
    g.fillStyle = 'rgba(9,13,28,.62)'; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#ffd23f'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; // snow dots on the badge rim
    for (const d of [[-10, -9], [11, -8], [-12, 7], [9, 10]]) {
      g.beginPath(); g.arc(d[0], d[1], 1.4, 0, 7); g.fill();
    }
    g.rotate(a); g.scale(0.85, 0.85);
    g.beginPath(); // chunky arrow, tip toward Santa
    g.moveTo(15, 0); g.lineTo(3, -10); g.lineTo(3, -4.5); g.lineTo(-13, -4.5);
    g.lineTo(-13, 4.5); g.lineTo(3, 4.5); g.lineTo(3, 10); g.closePath();
    g.fillStyle = '#d7263d'; g.fill();
    g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.stroke();
    g.beginPath(); g.moveTo(-10, 0); g.lineTo(1, 0); // white Santa-suit trim
    g.lineWidth = 2.4; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke();
    g.restore();
  }

  install();
  return {
    CHRISTMAS, install, applyTiles, inFrost, musicKey, nextSong, isFrostSong, boardAt, spot, tick, tickRide,
    drawList, drawOverlay, drawSea, seaS, ferryActive, ferryProgress, ferrySkip: rideSkip, rideActive, ferryNoSwim, deckBlock, DECKS,
    chairliftRiding: () => !!(ride && ride.kind === 'chairlift'),
    bindFerry: c => { if (c) ferryCar = c; }, bindSleds, sleds: () => sledCars, onLakeIce,
    mapXY, mapInv, DW, DH, DY0, AUDIT: activeAudit(), ALL_AUDIT: AUDIT,
    FERRY_E2, FERRY_FROST, CENTRE, PLACES, SHARDS, PRESENTS, QUEST,
    data: () => ({ panels: PANELS, panelData: PANEL_DATA, folk: CHRISTMAS ? FOLK.concat(FOLK_XMAS) : FOLK,
      spots: ACT_SPOTS.concat(CHRISTMAS ? ACT_SPOTS_XMAS : []), places: PLACES, shards: SHARDS,
      presents: PRESENTS, audit: activeAudit(), dock: FERRY_FROST.stand, christmas: CHRISTMAS }),
    buildGrid, tileAt, walkableAt, solidAt, baseRect, LAMP, PATHS, skating: () => skating, state: () => state,
    debug: () => ({ santaSound: { gain: +santaSnd.gain.toFixed(3), hohoCount: santaSnd.hohoCount, bellCount: santaSnd.bellCount, active: santaSnd.active, dist: Math.round(santaSnd.dist) }, rotation: { current: rotation.current, bag: rotation.bag.slice(), history: rotation.history.slice() }, animals: animals.map(a => ({ key: a.key, x: Math.round(a.x), y: Math.round(a.y), moving: a.moving, phase: +a.phase.toFixed(2), flip: a.flip })), santa: { mode: santa.mode, x: Math.round(santa.x), y: Math.round(santa.y), dir: santa.dir, landed: santa.landed, sparks: santa.sparks.length, frame: santa.frame }, bear: (() => { const b = bearRef(); return b ? { x: Math.round(b.x), y: Math.round(b.y), phase: bearEvent.phase, hidden: !!b.hidden, cool: Math.round(bearEvent.cool), moving: b.moving, gallop: !!b.gallop, flip: b.flip, fullOnScreen: bearFullyOnScreen(b), santaStopped: bearEvent.santaStopped, santaTx: Math.round(bearEvent.santaTx), santaTy: Math.round(bearEvent.santaTy), drops: santa.drops.length, chaseSpeed: BEAR_CHASE, playerRun: PLAYER_RUN, christmas: CHRISTMAS, spawnT: Math.round(bearEvent.spawnT || 0) } : null; })(), view: lastView ? { x: Math.round(lastView.x), y: Math.round(lastView.y), w: Math.round(lastView.w), h: Math.round(lastView.h) } : null, santaArrow: { visible: santaArrow.visible, dist: Math.round(santaArrow.dist || 0), angleDeg: +(santaArrow.angle * 180 / Math.PI).toFixed(1), onScreen: santaArrow.onScreen, banner: santaArrow.banner }, sleds: sledCars.map(c => ({ name: c.name, id: c.frostSled, x: Math.round(c.x), y: Math.round(c.y), onLake: !!c.onLake, v: Math.round(c.v || 0), remote: !!c.remote })), snowball: { joined: !!snowball, score: snowball ? snowball.score : 0, them: snowball ? snowball.them : 0, ammo: snowball ? snowball.ammo : 0, t: snowball ? Math.round(snowball.t) : 0, balls: sb.balls.map(b => ({ from: b.from, target: b.target, x: Math.round(b.x), y: Math.round(b.y) })), marks: sb.marks.map(m => m.id), thrown: sb.thrown, npcThrown: sb.npcThrown, ambientThrown: sb.ambientThrown }, treeLights: { trees: TREE_LIGHTS.length, dots: TREE_LIGHTS.reduce((n, t) => n + t.dots.length, 0), bells: TREE_LIGHTS.reduce((n, t) => n + t.bells.length, 0), christmas: CHRISTMAS } }),
    forceSanta: (mode, dir) => { santaSnd.hohoDone = false; santaSnd.bellTimer = 0; santa.mode = mode || 'fly'; santa.dir = dir || 1; santa.vx = 115 * santa.dir; santa.t = 16; const P = game() && game().P; santa.x = (mode === 'land' ? 5600 : (P ? P.x : 3600)) - 380 * santa.dir; santa.y = mode === 'land' ? 5760 : (P ? P.y - 105 : 4780); santa.landed = false; santa.bannerShown = true; banner('🔔 Sleigh bells…', mode === 'land' ? 'Santa is landing on Mirror Lake!' : 'Santa is flying over Frosthaven!', 20000); },
    forceBear: () => { const P = game() && game().P, b = bearRef(); if (!P || !b) return false;
      b.hidden = false; b.x = P.x + 170; b.y = P.y; bearEvent.phase = 'idle'; bearEvent.cool = 0; return true; },
    placeBear: (x, y) => { const b = bearRef(); if (!b) return false;
      b.hidden = false; b.x = x; b.y = y; b.moving = false; b.pause = 30;
      bearEvent.phase = 'idle'; bearEvent.cool = 0; return true; },
    TX0, TY0, TW, TH, X0, Y0, X1, Y1, FROST_MUSIC,
  };
})();
