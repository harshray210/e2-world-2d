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
    dock: [2520, 6180], harbour: [2900, 5980], town: [2880, 4920], hotel: [4280, 5020],
    pinewood: [4550, 5920], lake: [5600, 6020], cave: [6100, 5920], peaks: [5720, 4880],
    igloo: [1550, 5920], penguin: [1780, 5020], lighthouse: [1960, 4720],
  };
  const PATHS = [
    [CENTRE.dock, CENTRE.harbour], [CENTRE.harbour, [2880, 5450]], [[2880, 5450], CENTRE.town],
    [CENTRE.town, [3600, 4950]], [[3600, 4950], CENTRE.hotel],
    [CENTRE.hotel, [4550, 5450]], [[4550, 5450], CENTRE.pinewood],
    [CENTRE.pinewood, [5200, 6050]], [[5200, 6050], CENTRE.lake], [CENTRE.lake, CENTRE.cave],
    [CENTRE.cave, [6050, 5400]], [[6050, 5400], CENTRE.peaks],
    [CENTRE.peaks, [5450, 5120]], [[5450, 5120], [5200, 5450]], [[5200, 5450], [5300, 5800]], // chairlift base -> lake sled hill
    [CENTRE.town, [2200, 5450]], [[2200, 5450], CENTRE.igloo],
    [CENTRE.igloo, CENTRE.harbour], [CENTRE.igloo, CENTRE.penguin],
    [CENTRE.penguin, CENTRE.lighthouse], [CENTRE.penguin, CENTRE.town],
    [[5150, 5780], [5350, 5980]], // sled hill run-out
  ];
  // Painted water that must block walking (panel sea / river / hot spring).
  // [cx, cy, rx, ry, tile]
  const WATER = [
    [950, 4850, 680, 560, K.OCEAN],     // Penguin Point sea (west)
    [1500, 5300, 430, 250, K.SHALLOW],  // penguin south cove
    [1500, 6520, 980, 340, K.OCEAN],    // Igloo Village sea (south)
    [2220, 6280, 540, 460, K.OCEAN],    // harbour sea (west/south-west)
    [3480, 5140, 270, 185, K.LAKE],     // town river (south-east)
    [4560, 4720, 155, 82, K.LAKE],      // hotel hot spring (swimmable)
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
      // Frozen Mirror Lake + pinewood river are SNOW: walkable/skateable ice.
      if (inE(x, y, [5620, 6000, 470, 300])) g[i] = K.SNOW;
      if (inE(x, y, [4300, 5920, 430, 300])) g[i] = K.SNOW;
      // Harbour shore carve: the painted sea ellipse must not seal the dock
      // off from the town path; the shore east of the planks is snow land.
      if (x > 2430 && x < 3180 && y > 5780 && y < 6380 && g[i] <= K.LAKE) g[i] = K.SNOW;
      if (x > 1280 && x < 1900 && y > 4920 && y < 5350 && g[i] <= K.LAKE) g[i] = K.SNOW; // penguin dock shore
      for (const [a, b] of PATHS) if (segDist(x, y, a, b) < 30 && g[i] > K.LAKE) g[i] = K.PATH;
    }
    // Harbour dock channel stays boat water right up to the planks.
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
      const x = X0 + tx * T + 8, y = Y0 + ty * T + 8;
      if (x > 2050 && x < 2430 && y > 5980 && y < 6420) g[ty * TW + tx] = K.OCEAN;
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
        [1620, 150, 300, 190, 'lighthouse and keeper house'], [1480, 300, 470, 190, 'lighthouse rock cliff'],
        [1270, 460, 310, 180, 'penguin cottage west'], [1410, 555, 310, 180, 'penguin cottage east'],
        [880, 750, 280, 160, 'dock hut'], [1170, 215, 26, 26, 'flag pole base'],
        [1030, 140, 330, 18, 'cliff fence north'], [820, 560, 190, 90, 'black shore rocks'],
        [1620, 760, 150, 80, 'crates by the shore path'],
      ],
      doors: [],
      spots: [
        [1020, 820, 52, 'Stand on', 'Penguin Point dock', 'me', ['Icebergs, seals, and the whole grey sea. The lighthouse keeps watch over all of it.'], null, null, 'frost_photo'],
        [1500, 430, 48, 'Look up at', 'the lighthouse', 'me', ['Red and white stripes, a warm lamp, and stairs the keeper swears keep him young.'], null, null, 'frost_quest_hint'],
      ],
    },
    town: {
      solids: [
        [420, 100, 390, 310, 'bakery (red roof)'], [320, 420, 330, 270, 'town cottage south-west'],
        [900, 30, 200, 330, 'clock tower'], [1060, 250, 300, 230, 'town hall'],
        [690, 370, 190, 140, 'market stall (red awning)'], [850, 350, 170, 130, 'market stall (blue awning)'],
        [1170, 370, 190, 140, 'market stall (green awning)'], [1270, 460, 200, 140, 'market stall (striped awning)'],
        [1240, 50, 350, 250, 'town cottage north-east'], [1550, 290, 370, 290, 'town cottage east'],
        [690, 0, 310, 190, 'town cottage north'], [1070, 0, 270, 180, 'town cottage north-east top'],
        [930, 530, 190, 100, 'square lamp planter'], [1140, 610, 230, 190, 'covered bridge house'],
        [240, 120, 90, 260, 'town pine west'], [1780, 180, 110, 300, 'town pines east'],
      ],
      doors: [[620, 430, 'frost-bakery', 'Frosthaven Bakery']],
      spots: [
        [1020, 560, 54, 'Read', 'the notice board', 'me', ['Notices, quest cards, and one very serious lost-sock report.'], null, null, 'frost_notice'],
        [1020, 300, 50, 'Listen to', 'the clock tower', 'me', ['The tower chimes the island theme, four notes at a time.'], null, null, 'frost_bells'],
      ],
    },
    hotel: {
      solids: [
        [320, 80, 780, 570, 'Aurora Grand Lodge'], [1020, 50, 250, 190, 'sauna cabin'],
        [1550, 100, 320, 230, 'hot spring pergola deck'], [1670, 320, 310, 200, 'glass igloo east'],
        [1530, 510, 310, 200, 'glass igloo south'], [880, 770, 230, 150, 'ice swan sculpture'],
        [1120, 690, 190, 160, 'ice fountain sculpture'], [560, 700, 220, 90, 'luggage sleds'],
        [90, 300, 110, 300, 'hotel pines west'], [1850, 430, 110, 320, 'hotel pines east'],
      ],
      doors: [[880, 680, 'frost-hotel', 'Aurora Grand Lodge']],
      spots: [
        [1350, 330, 58, 'Sit in', 'the hot spring', 'me', ['Steam, snow on your hair, and the aurora overhead. Perfect.'], null, null, 'frost_hotspring'],
        [1680, 640, 48, 'Peek into', 'a glass igloo room', 'me', ['A bed under a glass dome, made for watching the northern lights.'], null, null, 'frost_photo'],
      ],
    },
    peaks: {
      solids: [
        [1270, 290, 270, 180, 'observatory'], [470, 290, 540, 310, 'glacier cliff face'],
        [1010, 390, 34, 90, 'chairlift tower west'], [1440, 270, 34, 80, 'chairlift tower east'],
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
        [320, 290, 290, 210, 'igloo west'], [610, 330, 310, 220, 'igloo east (enterable)'],
        [350, 140, 250, 180, 'igloo north-west'], [550, 70, 290, 200, 'igloo north'],
        [1170, 220, 530, 310, 'research station'], [350, 550, 390, 200, 'husky kennel fence'],
        [710, 490, 230, 130, 'cargo sled'], [1070, 290, 34, 130, 'weather mast'],
        [1310, 510, 170, 90, 'snowmobile'], [1620, 430, 180, 130, 'fuel barrels'],
      ],
      doors: [[760, 560, 'frost-igloo', 'Igloo Home'], [1320, 545, 'frost-station', 'Aurora Research Station']],
      spots: [
        [920, 650, 52, 'Ride', 'the husky sled', 'me', ['Six huskies, one sled, zero brakes worth mentioning.'], null, null, 'frost_husky'],
        [1080, 640, 48, 'Ice-fish', 'through the hole', 'me', ['A hole in the ice, a line, and optimism.'], null, null, 'frost_fishing'],
      ],
    },
    harbour: {
      solids: [
        [1170, 310, 470, 330, 'harbour store cottage'], [850, 460, 44, 190, 'welcome arch post west'],
        [1070, 490, 44, 190, 'welcome arch post east'], [280, 610, 310, 180, 'moored fishing boat'],
        [540, 690, 230, 130, 'moored rowing boat'], [1640, 300, 190, 130, 'harbour crates'],
        [700, 90, 90, 280, 'harbour pines north'], [1720, 430, 100, 320, 'harbour pines east'],
        [1180, 700, 330, 20, 'harbour fence south'],
      ],
      doors: [[1380, 655, 'frost-workshop', CHRISTMAS ? 'Toy Workshop' : 'Harbour Store']],
      spots: [
        [980, 700, 56, 'Walk under', 'the welcome arch', 'me', ['FROSTHAVEN ISLE, carved in pine and lit with lanterns. You made it.'], null, null, 'frost_arch'],
      ],
    },
    pinewood: {
      solids: [
        [1310, 110, 430, 310, 'woodcutter cabin'],
        [180, 620, 60, 220, 'pinewood pine SW'], [430, 300, 60, 220, 'pinewood pine west'],
        [640, 430, 60, 220, 'pinewood pine centre'], [900, 120, 60, 240, 'pinewood pine north'],
        [1130, 260, 60, 220, 'pinewood pine cabin west'], [1780, 300, 70, 260, 'pinewood pine east'],
        [1560, 700, 60, 220, 'pinewood pine SE'], [620, 760, 60, 220, 'pinewood pine south'],
        [820, 590, 90, 60, 'tree stumps'], [1620, 470, 150, 80, 'log pile'],
      ],
      doors: [],
      spots: [
        [1150, 560, 52, 'Cross', 'the pinewood bridge', 'me', ['The river froze mid-ripple. The bridge is mostly for show now.'], null, null, 'frost_photo'],
      ],
    },
    lake: {
      solids: [
        [690, 20, 230, 150, 'lake cottage west'], [890, 30, 250, 160, 'lake cottage centre'],
        [1070, 80, 270, 180, 'lake cottage east'], [1410, 170, 190, 430, 'ice cave cliff west'],
        [1710, 170, 320, 430, 'ice cave cliff east'], [1590, 170, 170, 170, 'ice cave cliff top'],
        [870, 210, 210, 140, 'ice sculptures'], [660, 800, 130, 60, 'lake bench'],
        [180, 480, 70, 240, 'lake pine west'], [1820, 620, 70, 240, 'lake pine east'],
      ],
      doors: [[1660, 480, 'frost-cave', CHRISTMAS ? "Santa's Grotto" : 'Crystal Ice Cave']],
      spots: [
        [1020, 560, 60, 'Skate on', 'Mirror Lake', 'me', ['The whole lake is a mirror for the aurora. Glide!'], null, null, 'frost_skate'],
        [300, 220, 52, 'Ride', 'the sled hill', 'me', ['Top of the hill. The lake is the finish line.'], null, null, 'frost_sled'],
      ],
    },
  };

  /* ---------- custom sprites (drawn y-sorted; solids via a hidden scene) ---------- */
  // [assetKey, x, y(bottom), w, h, solidW, solidH, label, christmasOnly]
  const SPRITES = [
    ['welcome-arch', 2900, 6030, 170, 150, 0, 0, 'welcome arch (painted posts already solid)', 0],
    ['signpost', 2880, 5480, 44, 64, 10, 10, 'signpost town junction', 0],
    ['signpost', 3600, 4980, 44, 64, 10, 10, 'signpost hotel road', 0],
    ['signpost', 5200, 6080, 44, 64, 10, 10, 'signpost lake road', 0],
    ['signpost', 2200, 5480, 44, 64, 10, 10, 'signpost igloo road', 0],
    ['signpost', 2840, 2430, 44, 64, 0, 0, 'signpost E2 marina (no solid, existing dock)', 0],
    ['snowman', 2720, 5100, 52, 66, 26, 18, 'town snowman', 0],
    ['snowman', 4700, 6120, 52, 66, 26, 18, 'pinewood snowman', 0],
    ['sled', 5180, 5800, 64, 44, 0, 0, 'sled hill sled', 0],
    ['ice-sculpture-swan', 5350, 5880, 62, 72, 34, 20, 'lake ice swan', 0],
    ['street-lamp', 2880, 5250, 30, 76, 10, 12, 'street lamp town road', 0],
    ['street-lamp', 2880, 5700, 30, 76, 10, 12, 'street lamp harbour road', 0],
    ['street-lamp', 3950, 5000, 30, 76, 10, 12, 'street lamp hotel road', 0],
    ['street-lamp', 4550, 5600, 30, 76, 10, 12, 'street lamp pinewood road', 0],
    ['street-lamp', 5600, 6280, 30, 76, 10, 12, 'street lamp lake south', 0],
    ['street-lamp', 1900, 5650, 30, 76, 10, 12, 'street lamp igloo road', 0],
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
    ['gingerbread-house', 3380, 4780, 150, 140, 110, 60, 'gingerbread house', 1],
    ['market-stall', 3050, 5080, 110, 96, 84, 44, 'Christmas market stall', 1],
    ['market-stall', 3180, 5150, 110, 96, 84, 44, 'Christmas market stall 2', 1],
    ['nutcracker', 4200, 5080, 44, 92, 24, 20, 'nutcracker hotel door west', 1],
    ['nutcracker', 4360, 5080, 44, 92, 24, 20, 'nutcracker hotel door east', 1],
    ['candy-cane-lamp', 2880, 5050, 40, 84, 12, 14, 'candy cane lamp square', 1],
    ['candy-cane-lamp', 2900, 6050, 40, 84, 12, 14, 'candy cane lamp harbour', 1],
    ['present-pile', 2830, 5120, 76, 56, 52, 30, 'presents under the tree', 1],
    ['santa-grotto-arch', 6100, 5980, 150, 128, 0, 0, 'grotto arch (cliff already solid)', 1],
    ['toy-workshop', 3320, 6050, 150, 138, 112, 62, 'toy workshop shed', 1],
    ['snowman', 3000, 4950, 52, 66, 26, 18, 'Christmas snowman square', 1],
    ['snowman', 5450, 6250, 52, 66, 26, 18, 'Christmas snowman lake', 1],
  ];
  const activeSprites = () => SPRITES.filter(s => !s[8] || CHRISTMAS);

  // Labelled audit of EVERY solid rect we add (world px), for verification.
  const AUDIT = [];
  for (const id in PANEL_DATA) for (const [x, y, w, h, label] of PANEL_DATA[id].solids) {
    const [wx, wy] = at(id, x, y);
    AUDIT.push({ label: id + ': ' + label, x: wx, y: wy, w: Math.round(w * PK), h: Math.round(h * PK), panel: id });
  }
  for (const s of SPRITES) if (s[5]) AUDIT.push({
    label: 'sprite: ' + s[7], x: Math.round(s[1] - s[5] / 2), y: s[2] - s[6], w: s[5], h: s[6], christmas: !!s[8],
  });
  const activeAudit = () => AUDIT.filter(a => !a.christmas || CHRISTMAS);
  function solidAt(x, y) {
    for (const a of activeAudit()) if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return a;
    return null;
  }
  const walkableAt = (x, y) => inFrost(x, y) && tileAt(x, y) > K.LAKE && !solidAt(x, y);

  /* ---------- places (discovery + minimap pins) ---------- */
  // [id, name, x, y, radius, snapTeleport]
  const PLACES = [
    ['frosthaven', 'Frosthaven Isle', 2900, 5980, 220, 0],
    ['frost-harbour', 'Frosthaven Harbour', 2620, 6100, 200, 1],
    ['frost-town', 'Frosthaven Town', 2880, 4920, 300, 1],
    ['frost-hotel-place', 'Aurora Grand Lodge', 4280, 5000, 300, 1],
    ['frost-penguin', 'Penguin Point', 1780, 5020, 300, 1],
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
    { id: 'frost-baker', name: 'Berta the Baker', home: [300, 250], room: 'frost-bakery', look: look('#e8b48c', '#6b4423', '#d94f30', '#5a4632'), job: 'I bake cardamom buns and gingerbread for the whole island.', fact: 'The bakery oven has not gone cold in eleven winters.', lines: ['Fresh buns! The secret is cardamom and patience.', 'Try the gingerbread. The house outside is not edible, whatever it looks like.'] },
    { id: 'frost-postman', name: 'Piotr the Postman', home: [3050, 5450], street: [2900, 3200], look: look('#c68863', '#2a1c12', '#2e5a8a', '#26324a'), job: 'I deliver post by sled, ski and stubbornness.', fact: 'Every letter to Santa passes through my bag. Every single one.', lines: ['Post for the hotel, post for the igloos, post for a penguin. Again.', 'If it snows, I ski. If it storms, I ski faster.'] },
    { id: 'frost-keeper', name: 'Old Tomas', home: [1650, 4980], street: [1540, 1720], look: look('#e8b48c', '#e8e8e8', '#c22f4e', '#33526e'), job: 'I keep the Penguin Point lighthouse. Forty winters, one lamp.', fact: 'The penguins inspect my work every morning.', lines: ['Lamp lit, lens polished, penguins fed. A good day.', 'Sailors say our light looks like a friendly eye. I like that.'] },
    { id: 'frost-researcher1', name: 'Dr. Aila', home: [300, 230], room: 'frost-station', look: look('#8a5a34', '#17130f', '#e07b39', '#22242c'), job: 'I study the aurora and the ice shelf at the research station.', fact: 'The glacier moves about a sled-length a year.', lines: ['Aurora forecast tonight: spectacular. It usually is.', 'Our weather balloon has seen things. Mostly snow.'] },
    { id: 'frost-researcher2', name: 'Kenji', home: [1650, 6120], street: [1540, 1760], look: look('#f0c4a0', '#17130f', '#3f8f8a', '#26324a'), job: 'I measure ice thickness and count seals for the station.', fact: 'Mirror Lake ice is thick enough for a whole village dance.', lines: ['Ice is a metre thick at the lake. Skate away.', 'Seal count today: fourteen. One waved. Probably.'] },
    { id: 'frost-fisherman', name: 'Finn', home: [2650, 6050], street: [2540, 2760], look: look('#d9a066', '#4a2f1d', '#38618c', '#4a3626'), job: 'I fish the harbour and mend nets by the dock.', fact: 'The ferry captain owes me three fish and a story.', lines: ['Ferry just in? Mind the ice on the planks.', 'Best fishing is through a hole, with hot cocoa.'] },
    { id: 'frost-musher', name: 'Siku the Musher', home: [1360, 6120], street: [1290, 1450], look: look('#a0663a', '#17130f', '#7a3fa0', '#2e3448'), job: 'I run the husky sled team from Igloo Village.', fact: 'My lead dog, Nanook, knows every trail by smell.', lines: ['Want a ride? The team is harnessed and howling.', 'Huskies run best when it is cold enough to squeak.'] },
    { id: 'frost-woodcutter', name: 'Bjorn', home: [4650, 6000], street: [4540, 4760], look: look('#e8b48c', '#8a3324', '#2e7d4f', '#5a4632'), job: 'I cut pinewood timber and keep the trails clear.', fact: 'Every cabin on the island has some of my wood in it.', lines: ['Pinewood smells like Christmas all year.', 'Mind the reindeer. They own the valley, I just work here.'] },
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
  function room(name, assetKey, pw, ph, ref, rects, spots) {
    return { name, bg: asset(assetKey) || ('frost-' + assetKey + '.webp'), pw, ph, ref,
      inset: [70, 380, 70], dx: Math.round(pw / 2), exitW: 40, props: [], npcs: [], rects, spots };
  }
  function makeRooms() {
    return {
      'frost-hotel': room('Aurora Grand Lodge', 'interior-hotel', 640, 427, [1536, 1024],
        [[0, 430, 360, 300], [760, 540, 430, 220], [1180, 620, 356, 404], [420, 700, 260, 180]],
        [[230, 620, 46, 'Warm up by', 'the fireplace', 'me', ['A stone fireplace, plaid chairs, and cocoa weather outside.']],
         [950, 600, 46, 'Ring', 'the desk bell', 'me', ['Ding! Clara appears like she was summoned by magic. Or practice.'], null, null, 'frost_bells']]),
      'frost-bakery': room('Frosthaven Bakery', 'interior-bakery', 600, 400, [1351, 901],
        [[0, 380, 330, 260], [880, 420, 471, 260], [430, 620, 300, 160]],
        [[300, 560, 46, 'Smell', 'the cardamom buns', 'me', ['Warm spice, butter, and snow melting off your boots.']]]),
      'frost-igloo': room('Igloo Home', 'interior-igloo', 560, 373, [1536, 1024],
        [[0, 460, 380, 280], [1060, 460, 476, 280], [560, 680, 300, 170]],
        [[760, 620, 46, 'Sit by', 'the seal-oil lamp', 'me', ['An igloo is warmer than it has any right to be. Snow is a great blanket.']]]),
      'frost-cave': room(CHRISTMAS ? "Santa's Grotto" : 'Crystal Ice Cave', 'interior-cave', 640, 427, [1536, 1024],
        [[0, 440, 420, 320], [700, 520, 420, 260], [1240, 300, 296, 500]],
        [[760, 640, 48, 'Admire', 'the ice crystals', 'me', ['Blue crystals glow like the aurora got trapped in the walls.'], null, null, 'frost_photo']]),
      'frost-station': room('Aurora Research Station', 'interior-station', 600, 400, [1536, 1024],
        [[0, 400, 360, 280], [1020, 400, 516, 280], [520, 640, 320, 170]],
        [[760, 560, 46, 'Read', 'the aurora forecast', 'me', ['Tonight: green ribbons, purple edges, maximum wonder.']]]),
      'frost-workshop': room(CHRISTMAS ? 'Toy Workshop' : 'Harbour Store', 'interior-workshop', 600, 400, [1351, 901],
        [[0, 380, 330, 260], [900, 400, 451, 260], [450, 620, 300, 160]],
        [[640, 560, 46, 'Look at', CHRISTMAS ? 'the toy shelves' : 'the store shelves', 'me',
          [CHRISTMAS ? 'Trains, sleds and teddies in every stage of almost-ready.' : 'Rope, lanterns, cocoa and everything a harbour needs.']]]),
    };
  }

  /* ---------- activities data ---------- */
  const SHARDS = [[1960, 4620], [2880, 4780], [4280, 4880], [5720, 4760], [1550, 5780], [2620, 6020],
    [4550, 5920], [5600, 5920], [6100, 5780], [1780, 4880], [3600, 4950], [5200, 5600]];
  const PRESENTS = [[2760, 4980], [3380, 4700], [4450, 5100], [1600, 6000], [2900, 5960], [5450, 6160],
    [1960, 4900], [4650, 5900], [3050, 5000], [5720, 5000], [2620, 6180], [6100, 5900]];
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
    ['penguin', 1650, 5150, 70, 14, 36, 'penguin'], ['penguin', 1720, 5200, 70, 13, 36, 'penguin'],
    ['penguin', 1580, 5220, 60, 15, 34, 'penguin'], ['penguin-chick', 1680, 5180, 40, 12, 24, 'chick'],
    ['seal', 1450, 5350, 50, 8, 30, 'seal'], ['seal', 2050, 5250, 60, 8, 30, 'seal'],
    ['reindeer', 4750, 5920, 110, 18, 46, 'reindeer'], ['reindeer', 4880, 5980, 110, 17, 46, 'reindeer'],
    ['reindeer', 4620, 6020, 100, 16, 44, 'reindeer'],
    ['arctic-fox', 4200, 6050, 130, 30, 30, 'fox'], ['snow-hare', 3300, 5250, 90, 34, 26, 'hare'],
    ['snow-hare', 5000, 5650, 90, 34, 26, 'hare'], ['snowy-owl', 3350, 4650, 8, 4, 28, 'owl'],
    ['polar-bear', 5200, 4520, 90, 10, 56, 'polar bear'],
    ['husky-dog', 1380, 5980, 45, 20, 34, 'husky'], ['husky-dog', 1480, 6020, 45, 20, 34, 'husky'],
    ['robin', 2960, 4880, 80, 40, 20, 'robin'], ['robin', 4350, 4950, 80, 40, 20, 'robin'],
    ['whale-tail', 1050, 4750, 0, 0, 54, 'whale'],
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
  const FERRY_FROST = { stand: [2520, 6180], moor: [2320, 6250], dir: 2 };
  const FERRY_PATH = [[3000, 2440], [1800, 3400], [700, 4800], [650, 6100], [1500, 6600], [2320, 6250]];
  const FERRY_DUR = 28;
  let ferryCar = null, ferryRide = null, ride = null; // ride: husky/chairlift/sled scripted path
  const game = () => root.E2Game;
  function banner(big, small, ms) { const g = game(); if (g && g.banner) g.banner(big, small, ms || 2600); }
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
    return zone(FERRY_E2) || zone(FERRY_FROST);
  }

  /* ---------- install into E2World ---------- */
  const ACT_SPOTS = [
    { x: 2892, y: 2440, r: 56, label: 'Take the ferry', what: 'to Frosthaven Isle', snd: 'frost_ferry_to' },
    { x: 2520, y: 6180, r: 56, label: 'Take the ferry', what: 'back to E2', snd: 'frost_ferry_back' },
    { x: 2880, y: 5020, r: 52, label: 'Check', what: 'the quest board', snd: 'frost_notice' },
    { x: 2760, y: 5180, r: 64, label: 'Play', what: 'snowball arena', snd: 'frost_snowball' },
    { x: 5180, y: 5780, r: 56, label: 'Ride', what: 'the sled hill', snd: 'frost_sled' },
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
        solids: d.solids.map(s => s.slice(0, 4)), doors: d.doors, spots: d.spots,
      });
    }
    // Custom-sprite solids ride a transparent scene (grounds draw skips it:
    // no image). applyTiles runs after the SCENES tile pass, so this rect
    // cannot grass-over the coast/lake tile truth.
    const propSolids = activeSprites().filter(s => s[5] && s[1] >= X0 && s[1] < X1)
      .map(s => [Math.round(s[1] - s[5] / 2) - X0, s[2] - s[6] - Y0, s[5], s[6]]);
    W.SCENES.push({ id: 'frost-props', img: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', /* 1px transparent: solids only, draws nothing */ x: X0, y: Y0, w: TW * T, h: TH * T,
      ref: [TW * T, TH * T], nodecal: true, solids: propSolids, doors: [], spots: [] });
    for (const p of PLACES) W.PLACES.push(p.slice());
    const folk = CHRISTMAS ? FOLK.concat(FOLK_XMAS) : FOLK;
    for (const f of folk) W.TOWNSFOLK.push(Object.assign({ sub: 'Frosthaven Isle' }, f));
    for (const s of ACT_SPOTS.concat(CHRISTMAS ? ACT_SPOTS_XMAS : []))
      W.SPOTS.push(Object.assign({ name: 'me', lines: [''], li: 0, room: null }, s));
    // Scripted ferry appended LAST so existing vehicle indices never move.
    W.VEHICLES.push(['Frosthaven Ferry', 'ferry', '#7a4a8a', '', FERRY_E2.moor[0], FERRY_E2.moor[1]]);
    const rooms = makeRooms();
    for (const id in rooms) W.ROOMS[id] = rooms[id];
    // Dock planks over water: harbour, penguin dock, lake dock.
    W.WALKABLE.push({ x: 2400, y: 6050, w: 300, h: 210 });   // harbour dock + arch path
    W.WALKABLE.push({ x: 1320, y: 5050, w: 260, h: 170 });   // penguin dock
    W.WALKABLE.push({ x: 5240, y: 6000, w: 220, h: 120 });   // lake dock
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
    const my = x >= 6992 ? y + 176 : y; // existing Euroville EV_DY=-176 shift
    return [x, my + DY0];
  }
  function mapInv(dx, dy) {
    if (dy < 2240 && dx >= 1024 && dx < 12288) return [X0 + (dx - 1024) / 2, Y0 + (dy - 128) / 0.75];
    let y = dy - DY0;
    if (dx >= 6992) y -= 176;
    return [dx, y];
  }
  function musicKey(P, room) {
    if (room && /^frost-/.test(room.id || '')) return CHRISTMAS ? 'frostx' : 'frost';
    if (P && (inFrost(P.x, P.y) || ferryRide)) return CHRISTMAS ? 'frostx' : 'frost';
    return null;
  }

  /* ---------- activities / spot routing ---------- */
  let snowball = null, skiRun = null, flash = 0, bellCool = 0;
  const santa = { mode: 'wait', t: 45, x: 0, y: 0, landed: false, giftGiven: false, drops: [] };
  let fireworks = [];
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
      if (!snowball) { snowball = { t: 30, score: 0 }; banner('Snowball arena!', 'Throw with E — hit Noor & Elias before time runs out', 3000); }
      else {
        snowball.score += Math.random() < 0.72 ? 1 : 0;
        tone(500 + Math.random() * 400, 0.09, 'square', 0.04);
        banner('Snowball score: ' + snowball.score, Math.ceil(snowball.t) + 's left', 1100);
      }
      return true;
    }
    if (snd === 'frost_sled') {
      banner('Sled hill!', 'Down to Mirror Lake…', 1800);
      startRide('sled', [[5180, 5780], [5280, 5900], [5380, 5980]], 4.5,
        () => { banner('Sled run: 4.5s', 'The lake ice is the finish line', 2400); jingle([659, 784, 1047]); });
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
    if (snd === 'frost_skate') { banner('Mirror Lake', 'Glide across the ice — it slides!', 2400); tone(880, 0.2, 'sine', 0.04); return true; }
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
  const animals = ANIMALS.map(a => ({ key: a[0], hx: a[1], hy: a[2], x: a[1], y: a[2], tx: a[1], ty: a[2],
    range: a[3], speed: a[4], h: a[5], name: a[6], t: Math.random() * 3, flip: false }));
  let iceVel = { x: 0, y: 0 }, clockT = 0;
  function tick(dt) {
    const g = game(), P = g && g.P; if (!P) return false;
    clockT += dt;
    // Scripted rides own the player while active (ferry handled separately
    // in the update chain via tickRide so driving logic never fights it).
    if (snowball) { snowball.t -= dt; if (snowball.t <= 0) {
      banner('Snowball arena: ' + snowball.score + ' hits', snowball.score >= 8 ? 'Champion! Noor is impressed.' : 'Noor remains undefeated. Rematch?', 3200);
      if (!state.best.snowball || snowball.score > state.best.snowball) { state.best.snowball = snowball.score; save(); }
      snowball = null; } }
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
        santa.x = P.x - 900; santa.y = P.y - 260; santa.landed = false; santa.giftGiven = false;
        banner('🔔 Sleigh bells…', santa.mode === 'land' ? 'Santa is landing on Mirror Lake!' : 'Santa is flying over Frosthaven!', 3000);
        jingle([1319, 1174, 1047, 1174]);
      } else if (santa.mode === 'fly') {
        santa.x += 115 * dt; santa.y += Math.sin(clockT * 2) * 12 * dt;
        if (Math.random() < dt * 0.35) santa.drops.push({ x: santa.x, y: santa.y + 30 });
        if (santa.t <= 0) { santa.mode = 'wait'; santa.t = 75 + Math.random() * 55; }
      } else if (santa.mode === 'land') {
        const tx = 5600, ty = 6020;
        santa.x += (tx - santa.x) * Math.min(1, dt * 0.55); santa.y += (ty - santa.y) * Math.min(1, dt * 0.55);
        if (Math.hypot(santa.x - tx, santa.y - ty) < 24) santa.landed = true;
        if (santa.t <= 0) { santa.mode = 'wait'; santa.t = 90 + Math.random() * 60; santa.landed = false; }
      }
      santa.drops = santa.drops.filter(d => {
        if (Math.hypot(P.x - d.x, P.y - d.y) < 30) { jingle([1047, 1319]); banner('🎁 A present from the sleigh!', 'Caught mid-festival', 2400); return false; }
        return true;
      });
    }
    // Ambient animals wander on walkable tile truth only.
    for (const a of animals) {
      if (a.key === 'whale-tail') continue;
      a.t -= dt;
      const dx = a.tx - a.x, dy = a.ty - a.y, l = Math.hypot(dx, dy);
      if (l < 3 || a.t < -5) {
        a.t = 2 + Math.random() * 4;
        for (let tries = 0; tries < 8; tries++) {
          const nx = a.hx + (Math.random() * 2 - 1) * a.range, ny = a.hy + (Math.random() * 2 - 1) * a.range * 0.7;
          if (walkableAt(nx, ny)) { a.tx = nx; a.ty = ny; break; }
        }
      } else {
        const nx = a.x + dx / l * a.speed * dt, ny = a.y + dy / l * a.speed * dt;
        if (walkableAt(nx, ny)) { a.flip = dx < 0; a.x = nx; a.y = ny; } else a.t = 0;
      }
    }
    // Skating slide on Mirror Lake ice.
    const onIce = Math.hypot((P.x - 5620) / 470, (P.y - 6000) / 300) < 1 && !P.car && !ride && !ferryRide;
    if (onIce && P.mv) {
      const dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]], d = dirs[P.dir] || [0, 0];
      iceVel.x = d[0] * 46; iceVel.y = d[1] * 46;
    } else { iceVel.x *= Math.pow(0.12, dt); iceVel.y *= Math.pow(0.12, dt); }
    if (onIce && (Math.abs(iceVel.x) > 2 || Math.abs(iceVel.y) > 2)) {
      const nx = P.x + iceVel.x * dt, ny = P.y + iceVel.y * dt;
      if (walkableAt(nx, ny)) { P.x = nx; P.y = ny; }
    }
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
  // Returns true while a scripted ride/ferry owns movement.
  function tickRide(dt) {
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
      if (u >= 1) { const done = ride.done; ride = null; P.mv = false; if (done) done(); }
      return true;
    }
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
  function drawSprite(g, cam, key, x, yBottom, w, h, flip) {
    const im = spriteImg(key); if (!im) return;
    g.imageSmoothingEnabled = true;
    if (flip) { g.save(); g.translate(x - cam.x, 0); g.scale(-1, 1);
      g.drawImage(im, -w / 2, yBottom - h - cam.y, w, h); g.restore(); }
    else g.drawImage(im, x - w / 2 - cam.x, yBottom - h - cam.y, w, h);
    g.imageSmoothingEnabled = false;
  }
  // Y-sorted custom layer: called from game.js draw() before list.sort.
  function drawList(list, g, cam, VW, VH, clock, room) {
    if (room) return;
    const near = (x, y) => x > cam.x - 220 && x < cam.x + VW + 220 && y > cam.y - 260 && y < cam.y + VH + 220;
    for (const s of activeSprites()) {
      if (!near(s[1], s[2])) continue;
      list.push({ y: s[2], draw: () => drawSprite(g, cam, s[0], s[1], s[2], s[3], s[4], false) });
    }
    if (state.snowman && near(2650, 5180))
      list.push({ y: 5180, draw: () => drawSprite(g, cam, 'snowman', 2650, 5180, 52, 66, false) });
    for (const a of animals) {
      if (!near(a.x, a.y)) continue;
      const bob = a.key === 'whale-tail' ? Math.sin(clock * 1.4) * 5 : Math.abs(Math.sin(clock * 6 + a.hx)) * 2;
      const w = a.h * 0.9;
      list.push({ y: a.y, draw: () => drawSprite(g, cam, a.key, a.x, a.y - bob, w, a.h, a.flip) });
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
      list.push({ y: d.y, draw: () => drawSprite(g, cam, 'present-pile', d.x, d.y, 40, 30, false) });
    if (CHRISTMAS && santa.mode !== 'wait' && near(santa.x, santa.y))
      list.push({ y: santa.y + 40, draw: () => drawSprite(g, cam, 'santa-sleigh', santa.x, santa.y, 150, 52, false) });
    if (ride && ride.kind === 'husky') {
      const P = game().P;
      list.push({ y: P.y - 1, draw: () => drawSprite(g, cam, 'husky-sled', P.x, P.y + 8, 92, 52, P.dir === 1) });
    }
    if (ride && ride.kind === 'chairlift') {
      const P = game().P;
      list.push({ y: P.y - 1, draw: () => drawSprite(g, cam, 'chairlift-chair', P.x, P.y + 16, 44, 72, false) });
    }
    // Ambient chairlift chairs gliding the cable.
    for (let i = 0; i < 3; i++) {
      const u = (clock * 0.03 + i / 3) % 1, p = pathPoint([[5450, 5150], [5720, 4880]], u);
      if (near(p.x, p.y)) list.push({ y: p.y, draw: () => drawSprite(g, cam, 'chairlift-chair', p.x, p.y + 10, 38, 62, false) });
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
  // Overlay after lighting: aurora, snowfall, ferry fog, fireworks, flash.
  let snow = [];
  function drawOverlay(g, cam, VW, VH, clock, room) {
    const P = game() && game().P; if (!P) return;
    const here = !room && inFrost(P.x, P.y);
    if (here) {
      // Aurora ribbons across the top of the view.
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 3; band++) {
        const grad = g.createLinearGradient(0, 0, 0, VH * 0.42);
        grad.addColorStop(0, band === 0 ? 'rgba(80,255,170,.20)' : band === 1 ? 'rgba(140,90,255,.13)' : 'rgba(80,200,255,.10)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad; g.beginPath(); g.moveTo(0, 0);
        for (let x = 0; x <= VW; x += 24)
          g.lineTo(x, VH * 0.16 + band * 16 + Math.sin(x * 0.012 + clock * 0.7 + band * 2) * 16);
        g.lineTo(VW, 0); g.closePath(); g.fill();
      }
      g.restore();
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
  }

  install();
  return {
    CHRISTMAS, install, applyTiles, inFrost, musicKey, boardAt, spot, tick, tickRide,
    drawList, drawOverlay, ferryActive, ferryProgress, ferrySkip: rideSkip, rideActive, ferryNoSwim,
    bindFerry: c => { if (c) ferryCar = c; },
    mapXY, mapInv, DW, DH, DY0, AUDIT: activeAudit(), ALL_AUDIT: AUDIT,
    FERRY_E2, FERRY_FROST, CENTRE, PLACES, SHARDS, PRESENTS, QUEST,
    data: () => ({ panels: PANELS, panelData: PANEL_DATA, folk: CHRISTMAS ? FOLK.concat(FOLK_XMAS) : FOLK,
      spots: ACT_SPOTS.concat(CHRISTMAS ? ACT_SPOTS_XMAS : []), places: PLACES, shards: SHARDS,
      presents: PRESENTS, audit: activeAudit(), dock: FERRY_FROST.stand, christmas: CHRISTMAS }),
    buildGrid, tileAt, walkableAt, solidAt, state: () => state,
    TX0, TY0, TW, TH, X0, Y0, X1, Y1,
  };
})();
