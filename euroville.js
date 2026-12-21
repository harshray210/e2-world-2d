/* E2 World 2D: Euroville, a new island southeast of E2, reached by flying or the east-cape ferry.
   Positions are absolute world pixels in the expanded map (no OX shift).
   Landmark sprites are painted webp buildings in the Main Street / Chateau style. */
window.E2Euro = (() => {
  const T = 16;
  /* Euroville's world bounds match the full illustrated island and mask. */
  const TX0 = 430, TY0 = 14, TW = 471, TH = 212;
  const X0 = TX0 * T, Y0 = TY0 * T;
  /* image pixels per world pixel (same ratio as the Chateau / Lighthouse). */
  const S = 2.25;

  const Z = {
    station: [7844, 1264], dutch: [8058, 1140], london: [8850, 2020], harbor: [7514, 1784],
    castle_w: [9236, 1440] /* moved Dec 2 2026 onto the painted castlew plateau */, paris: [7228, 2708], provence: [8774, 2574],
    barcelona: [7566, 3280], alps: [10065, 782], alpine_village: [9204, 997],
    pine_forest: [9491, 854], tunnel: [10495, 925], tunnel2: [12344, 884],
    black_forest: [10676, 438] /* moved Dec 2 2026 onto the painted Black Forest manor */, geneva: [11186, 1898], castle_e: [10416, 1448] /* moved Dec 2 2026 onto the painted castlee plateau */,
    rome: [10208, 2861], beaches: [10208, 3578], tuscany: [11642, 2431],
    pisa: [12160, 1950] /* on the painted green field in Pisa */, venice: [13616, 2208], berlin: [11928, 1499],
    observatory: [12116, 953] /* moved Dec 2 2026 onto the painted observatory plateau */, greek: [13075, 1069], lighthouse: [14096, 3578] /* moved Dec 2 2026 onto the painted rocky point by the plaza */
  };
  const LOOP = ['station', 'dutch', 'alpine_village', 'tunnel', 'observatory', 'berlin',
    'venice', 'pisa', 'tuscany', 'rome', 'barcelona', 'provence', 'paris', 'london', 'station'];

  const GATE = [4624, 1910];
  const FLIGHT = [GATE, Z.station];

  /* E2 SE cape pier (east of Lookout, north of the lighthouse / GATE / delivery path)
     and the matching London-harbour terminal on Euroville's west shore. */
  const FERRY_E2 = { pier: [4832, 1688, 200, 34], walk: [4826, 1683, 212, 44], sign: [4854, 1666], stand: [4888, 1706], moor: [5060, 1705], dir: 2 };
  const FERRY_EURO = { pier: [7008, 1742, 144, 34], walk: [7000, 1735, 160, 48], sign: [7156, 1716], stand: [7156, 1758], moor: [6936, 1762], dir: 1 }; /* pier juts west from shore (7136) into shallow water; ferry moors in deep water at west tip */
  /* Water-only crossing (hull clearance checked against map tiles). */
  const FERRY_PATH = [[5060, 1705], [6936, 1762]];
  const FERRY_DUR = 30;
  let ferryCar = null, ferryRide = null;

  /* One continuous painted continent is the ground reference. The individual
     high-resolution panels sit over it where they add detail; uncovered land
     therefore continues as the same island instead of falling back to E2's
     green tiles or open ocean. */
  const MASTER = { file: 'euro-master.webp?v=2', x: 6880, y: 224, w: 7536, h: 3392 };
  const AIRFIELD = { x: 13000, y: 2630, w: 760, h: 96 };
  let masterIm = null;
  const PAINT = [
    ['euro-station-band.webp', 7136, 288, 1440, 480], ['euro-pineforest-band.webp', 8576, 288, 1440, 480],
    ['euro-blackforest-band.webp', 10016, 288, 1440, 480], ['euro-gap-north-fields-band.webp', 11456, 288, 1440, 480],
    ['euro-gap-east-mountains-band.webp', 12896, 288, 1440, 480],
    ['euro-dutch-band.webp', 7136, 768, 1440, 480], ['euro-alpinevillage-band.webp', 8576, 768, 1440, 480],
    ['euro-alps-band.webp', 10016, 768, 1440, 480], ['euro-observatory-band.webp', 11456, 768, 1440, 480],
    ['euro-greek-band.webp', 12896, 768, 1440, 480],
    ['euro-harbortown.webp', 6950, 1360, 1440, 1087], ['euro-castlew-band.webp', 8576, 1248, 1440, 480],
    ['euro-castlee-band.webp', 10016, 1248, 1440, 480], ['euro-berlin-band.webp', 11456, 1248, 1440, 480],
    ['euro-gap-east-vineyards-band.webp', 12896, 1248, 1440, 480],
    ['euro-london-band.webp', 8440, 1780, 1440, 480], ['euro-geneva-band.webp', 10016, 1728, 1440, 480],
    ['euro-pisa-band.webp', 11456, 1728, 1440, 480], ['euro-venice-band.webp', 12896, 1968, 1440, 480],
    ['euro-provence-band.webp', 8560, 2260, 1440, 480], ['euro-paris-band.webp', 7120, 2540, 1440, 480],
    ['euro-italy-band.webp', 10480, 2480, 1440, 480],     ['euro-gap-southern-plains-band.webp', 12896, 2448, 1440, 480],
    ['euro-barcelona-band.webp', 7136, 3040, 1440, 480], ['euro-gap-west-coast-band.webp', 8576, 3168, 1440, 480],
    ['euro-beaches-band.webp', 10016, 3168, 1440, 480], ['euro-gap-south-coast-band.webp', 11456, 3168, 1440, 480],
    ['euro-lighthouse-band.webp', 12896, 3168, 1440, 480]
  ];
  /* Plain countryside patches that fill the small gaps between the town panels.
     Each is a clean field-only crop (no roads, bridges or houses), mirror-tiled
     so a gap reads as open countryside, not as a second town. */
  const GAPSRC = [
    { f: 'euro-gap-east-vineyards-band.webp', sx: 6, sy: 92, sw: 300, sh: 150 },    /* green hillside: north and west */
    { f: 'euro-gap-southern-plains-band.webp', sx: 1010, sy: 316, sw: 300, sh: 150 } /* golden fields: east and south */
  ];
  const paintIm = {}, gapTileCv = {}, paintCv = {};
  let GM = null; // { w, tiles } set by game.js so the gap fill follows the map's land shape
  let masterMask = null, terrainSynced = false;
  function setMap(m) {
    GM = m; terrainSynced = false; gCache.clear();
    const scene = window.E2World && E2World.SCENES.find(s => s.id === 'euromaster');
    if (scene && scene.mask2) { const raw = atob(scene.mask2); masterMask = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) masterMask[i] = raw.charCodeAt(i); }
  }
  function paintedGround(x, y) {
    const tx = Math.floor((x - MASTER.x) / T), ty = Math.floor((y - MASTER.y) / T);
    if (!masterMask || tx < 0 || ty < 0 || tx >= 471 || ty >= 212) return false;
    /* The complete scene already paints its own vegetation, including the
       coast fringe. Never stack the map's tiny pixel trees over that artwork. */
    return true;
  }
  function paintCovered(x, y) {
    for (const p of PAINT) if (x >= p[1] && x < p[1] + p[3] && y >= p[2] && y < p[2] + p[4]) return true;
    return false;
  }
  function allPaintReady() {
    /* Start all image requests without waiting for distant panels before
       drawing the visible area. */
    if (!masterIm) {
      masterIm = new Image();
      masterIm.onload = () => { gCache.clear(); terrainSynced = false; };
      masterIm.src = MASTER.file;
    }
    for (const p of PAINT) if (!paintIm[p[0]]) {
      const im = paintIm[p[0]] = new Image(); im.onload = () => { gCache.clear(); terrainSynced = false; }; im.src = p[0];
    }
    for (const f of GAPSRC) if (!paintIm[f.f]) {
      const im = paintIm[f.f] = new Image(); im.onload = () => gCache.clear(); im.src = f.f;
    }
    if (!masterIm.complete || !masterIm.naturalWidth) return false;
    /* Feather detail panels as they arrive. */
    for (const p of PAINT) {
      if (paintCv[p[0]]) continue;
      const im = paintIm[p[0]]; if (!im.complete || !im.naturalWidth) continue;
      const c = document.createElement('canvas'); c.width = p[3]; c.height = p[4]; const cg = c.getContext('2d');
      if (p[5]) cg.drawImage(im, 0, p[5], p[3], p[4], 0, 0, p[3], p[4]); else cg.drawImage(im, 0, 0, p[3], p[4]);
      const F = 56; cg.globalCompositeOperation = 'destination-out';
      const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => {
        const gr = cg.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        cg.fillStyle = gr; cg.fillRect(rx, ry, rw, rh);
      };
      fade(0, 0, 0, F, 0, 0, p[3], F);
      fade(0, p[4], 0, p[4] - F, 0, p[4] - F, p[3], F);
      fade(0, 0, F, 0, 0, 0, F, p[4]);
      fade(p[3], 0, p[3] - F, 0, p[3] - F, 0, F, p[4]);
      /* Keep detail art inside the master island silhouette. Several town
         panels extend beyond the coast; without this mask, their houses and
         ground render over minimap sea while the player swims underneath. */
      const mask = document.createElement('canvas'); mask.width = p[3]; mask.height = p[4];
      const mg = mask.getContext('2d', { willReadFrequently: true });
      const sx = (p[1] - MASTER.x) / MASTER.w * masterIm.naturalWidth;
      const sy = (p[2] - MASTER.y) / MASTER.h * masterIm.naturalHeight;
      const sw = p[3] / MASTER.w * masterIm.naturalWidth;
      const sh = p[4] / MASTER.h * masterIm.naturalHeight;
      mg.drawImage(masterIm, sx, sy, sw, sh, 0, 0, p[3], p[4]);
      const maskData = mg.getImageData(0, 0, p[3], p[4]);
      for (let i = 0; i < maskData.data.length; i += 4) {
        if (!maskData.data[i + 3]) continue;
        const mr = maskData.data[i], mgc = maskData.data[i + 1], mb = maskData.data[i + 2];
        const sea = mb > 105 && mb > mr * 1.16 && mb > mgc * 1.04;
        maskData.data[i + 3] = sea ? 0 : 255;
      }
      mg.putImageData(maskData, 0, 0);
      cg.globalCompositeOperation = 'destination-in'; cg.drawImage(mask, 0, 0); cg.globalCompositeOperation = 'source-over';
      paintCv[p[0]] = c;
    }
    /* Sync from the master and each panel that has loaded so far. A later
       panel load invalidates this result and causes a fresh composite. */
    if (!terrainSynced && GM) syncPanelTerrain();
    return true;
  }
  function syncPanelTerrain() {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(masterIm, 0, 0, TW, TH);
    for (const p of PAINT) if (paintCv[p[0]])
      g.drawImage(paintCv[p[0]], (p[1] - MASTER.x) / T, (p[2] - MASTER.y) / T, p[3] / T, p[4] / T);
    const px = g.getImageData(0, 0, TW, TH).data, K = window.E2Art.classes;
    const tx0 = MASTER.x / T, ty0 = MASTER.y / T, mw = Math.ceil(MASTER.w / T), mh = Math.ceil(MASTER.h / T);
    for (let ty = 0; ty < mh; ty++) for (let tx = 0; tx < mw; tx++) {
      const n = ty * TW + tx, cls = masterMask && ((masterMask[n >> 2] >> (6 - ((n & 3) * 2))) & 3);
      const r = px[n * 4], gg = px[n * 4 + 1], b = px[n * 4 + 2];
      const visiblyWater = b > 120 && b > r * 1.3 && b > gg * 1.05;
      const mi = (ty0 + ty) * GM.w + tx0 + tx;
      if (mi < 0 || mi >= GM.tiles.length) continue;
      /* The rendered master + detail panels are the source of truth. Correct
         both directions: remove stale water beneath land, and preserve real
         blue lakes/canals even when the coarse mask marked them as land. */
      if (visiblyWater) GM.tiles[mi] = K.LAKE;
      else if (cls === 1 || cls === 2 || GM.tiles[mi] <= K.LAKE) GM.tiles[mi] = cls === 3 ? K.SAND : K.GRASS;
      else if (cls === 3) GM.tiles[mi] = K.SAND;
    }
    terrainSynced = true;
  }
  const GCH = 512, GCH_CAP = 36, gCache = new Map();
  function groundChunk(cx, cy) {
    const key = cx + ',' + cy;
    const hit = gCache.get(key); if (hit) { gCache.delete(key); gCache.set(key, hit); return hit; }
    if (!GM || !allPaintReady()) return null;
    const c = document.createElement('canvas'); c.width = GCH; c.height = GCH;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const x0 = cx * GCH, y0 = cy * GCH;
    g.translate(-x0, -y0);
    /* Complete continent artwork under every overlay and every uncovered tile. */
    const mx = MASTER.x, my = MASTER.y, mw = MASTER.w, mh = MASTER.h;
    if (mx < x0 + GCH && mx + mw > x0 && my < y0 + GCH && my + mh > y0) {
      g.imageSmoothingEnabled = true;
      g.drawImage(masterIm, mx, my, mw, mh);
      g.imageSmoothingEnabled = false;
    }
    /* Crisp location panels layer over the full-island base. */
    for (const p of PAINT) {
      if (p[1] + p[3] <= x0 || p[1] >= x0 + GCH || p[2] + p[4] <= y0 || p[2] >= y0 + GCH) continue;
      if (paintCv[p[0]]) g.drawImage(paintCv[p[0]], p[1], p[2]);
    }
    /* Keep the master illustration intact. Clearing individual water-mask
       tiles punched visible square holes through painted shores and lakes. */
    gCache.set(key, c);
    while (gCache.size > GCH_CAP) gCache.delete(gCache.keys().next().value);
    return c;
  }
  function drawGround(g, cam, vw, vh) {
    const cx0 = Math.floor(cam.x / GCH), cx1 = Math.floor((cam.x + vw) / GCH);
    const cy0 = Math.floor(cam.y / GCH), cy1 = Math.floor((cam.y + vh) / GCH);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = groundChunk(cx, cy);
      if (c) g.drawImage(c, cx * GCH - cam.x, cy * GCH - cam.y);
    }
  }
  function drawAirfield(g, cam, vw, vh) {
    const r = AIRFIELD;
    if (r.x > cam.x + vw || r.x + r.w < cam.x || r.y > cam.y + vh || r.y + r.h < cam.y) return;
    const x = r.x - cam.x, y = r.y - cam.y;
    g.save();
    g.fillStyle = 'rgba(35,45,42,.32)'; g.beginPath(); g.roundRect(x - 4, y + 4, r.w + 8, r.h, 8); g.fill();
    g.fillStyle = '#b3a78d'; g.beginPath(); g.roundRect(x, y, r.w, r.h - 4, 7); g.fill();
    g.fillStyle = '#55595a'; g.beginPath(); g.roundRect(x + 8, y + 8, r.w - 16, r.h - 20, 5); g.fill();
    g.fillStyle = '#ece8d8';
    for (let i = 0; i < 8; i++) g.fillRect(x + 22 + i * 4, y + 17, 2, 12);
    for (let dx = 60; dx < r.w - 70; dx += 68) g.fillRect(x + dx, y + (r.h >> 1) - 2, 34, 4);
    for (let i = 0; i < 8; i++) g.fillRect(x + r.w - 54 + i * 4, y + 17, 2, 12);
    g.restore();
  }

  function install() {
    const W = window.E2World;
    if (!W || W._euro) return;
    W._euro = true;
    W._euro2 = true;

    const D = W.DECALS, P = W.PROPS, Pl = W.PLACES, V = W.VEHICLES;
    W.SPOTS = W.SPOTS || [];
    W.WALLS = W.WALLS || [];
    const Sp = W.SPOTS;

    /* The Paris and Barcelona bands are painted into the ground, so they
       need their own footprints. Keep each block on a building and leave the
       promenades, plazas, roads and courtyards clear. */
    const blockPanel = (x, y, boxes) => boxes.forEach(([bx, by, bw, bh]) => W.WALLS.push([x + bx, y + by, bw, bh]));
    blockPanel(7120, 2540, [
      [276, 0, 236, 146], [525, 0, 158, 142], [728, 0, 176, 145],
      [1050, 0, 230, 145], [1290, 0, 150, 92],
      [0, 246, 245, 132], [280, 246, 220, 132], [602, 246, 274, 132],
      [1070, 246, 220, 132], [1310, 246, 130, 132]
    ]);
    blockPanel(7136, 3040, [
      [0, 0, 48, 84], [78, 0, 222, 84], [320, 0, 226, 84],
      [742, 0, 184, 84], [950, 0, 188, 84], [1380, 0, 60, 84],
      [0, 100, 44, 176], [78, 98, 222, 178], [320, 98, 226, 178],
      [552, 96, 172, 60], [742, 98, 184, 178], [950, 98, 188, 178],
      [1210, 30, 165, 246], [1380, 100, 60, 176]
    ]);

    const dec = (t, x, y, w, h, extra) => { D.push(Object.assign({ t, x, y, w, h }, extra || {})); };
    const prop = (name, x, y, sw, sh, fr) => { const a = [name, x, y, sw || 0, sh || 0]; if (fr != null) a.push(fr); P.push(a); };
    const place = (id, name, x, y, r) => Pl.push([id, name, x, y, r || 90]);
    const spot = (x, y, r, label, what, lines) => Sp.push({ x, y, r, label, what, name: 'me', lines, li: 0, room: null });

    /* footX/footY = ground point at the middle of the facade. */
    const bld = (id, file, footX, footY, iw, ih, sol) => {
      const w = Math.round(iw / S), h = Math.round(ih / S);
      const x = Math.round(footX - w / 2), y = Math.round(footY - h);
      const top = Math.round(h * 0.25);
      const solids = sol || [[Math.round(w * 0.10), top, Math.round(w * 0.80), h - top - 2]];
      W.BUILDINGS.push({ id, x, y, w, h, img: file.indexOf('?') >= 0 ? file : file + '?v=1', door: null, solids });
      return { x, y, w, h, footX, footY };
    };
    const baseSol = (iw, ih, frac) => {
      const w = Math.round(iw / S), h = Math.round(ih / S);
      const bw = Math.round(w * (frac || 0.72));
      const top = Math.round(h * 0.26);
      return [[Math.round((w - bw) / 2), top, bw, h - top - 2]];
    };

    /* ---- fields, plazas, docks (under the new larger footprints) ---- */
    dec('tulips', 7864, 984, 360, 240, { k: 1 });
    dec('tulips', 8104, 1064, 240, 180, { k: 3 });
    dec('lavender', 8544, 2404, 360, 200);
    dec('lavender', 8764, 2624, 280, 200);
    dec('vineyard', 11384, 2224, 380, 260);
    dec('vineyard', 11584, 2484, 280, 200);
    dec('vineyard', 11744, 1324, 260, 180);
    dec('plaza', 7724, 1184, 260, 120);             /* station plaza */
    dec('cobble', 7724, 1284, 260, 40);
    dec('plaza', 7644, 2344, 280, 180);             /* Paris square (shifted +60 Dec 1 2026, clear of the painted town) */
    /* London square decal removed Dec 1 2026: inside the painted Harbour Town. */
    dec('plaza', 9964, 2684, 360, 200);             /* Rome square */
    dec('plaza', 12604, 2164, 320, 140);            /* Venice campo */
    dec('plaza', 11704, 1344, 280, 140);            /* Berlin */
    dec('plaza', 9024, 904, 280, 140);             /* Alpine village */
    dec('plaza', 12344, 864, 220, 120);            /* Observatory terrace */
    dec('plaza', 12904, 944, 260, 140);            /* Greek plaza */
    dec('plaza', 8064, 3064, 240, 160);             /* Barcelona */
    dec('plaza', 11604, 2084, 200, 140);            /* Pisa */
    dec('dock', 12644, 2344, 120, 20);
    dec('dock', 10044, 3644, 110, 20);
    dec('dock', FERRY_EURO.pier[0], FERRY_EURO.pier[1], FERRY_EURO.pier[2], FERRY_EURO.pier[3]); /* Euroville ferry terminal, London harbour */
    dec('dock', FERRY_E2.pier[0], FERRY_E2.pier[1], FERRY_E2.pier[2], FERRY_E2.pier[3]); /* E2 ferry dock, east cape */

    dec('tulips', 7944, 904, 200, 140, { k: 2 });
    dec('lavender', 8964, 2504, 240, 160);
    dec('lavender', 8564, 2744, 200, 140);
    dec('vineyard', 11304, 2344, 220, 160);
    dec('vineyard', 11904, 2504, 200, 150);
    dec('wheat', 8864, 2024, 300, 180);
    dec('wheat', 9464, 2624, 260, 160);
    dec('wheat', 10904, 3024, 280, 180);
    dec('farmland', 8664, 1724, 240, 160);
    dec('farmland', 10664, 1740, 260, 160);
    dec('farmland', 9664, 3224, 220, 140);
    dec('cobble', 7644, 2524, 200, 36);
    /* London cobble removed Dec 1 2026: inside the painted Harbour Town. */
    dec('cobble', 9964, 2884, 220, 36);
    dec('cobble', 12604, 2304, 200, 28);
    dec('cobble', 11704, 1484, 180, 28);
    dec('plaza', 8744, 1504, 160, 120);
    dec('plaza', 10984, 1284, 160, 120);
    dec('dock', 10144, 3704, 120, 18);

    /* ---- landmark buildings (image sizes from the keyed sprites) ---- */
    const [sx, sy] = Z.station;
    bld('euro-station', 'euro-station.webp', sx, sy, 520, 271, baseSol(520, 271, 0.75, 22));

    const [dx, dy] = Z.dutch;
    bld('euro-mill-1', 'euro-windmill.webp', dx - 110, dy - 160, 323, 520, baseSol(323, 520, 0.4, 18));
    bld('euro-mill-2', 'euro-windmill.webp', dx + 120, dy - 170, 323, 520, baseSol(323, 520, 0.4, 18));
    bld('euro-mill-3', 'euro-windmill.webp', dx + 320, dy - 110, 323, 520, baseSol(323, 520, 0.4, 18));
    bld('euro-mill-4', 'euro-windmill.webp', dx + 500, dy - 140, 323, 520, baseSol(323, 520, 0.4, 18));

    const [lx, ly] = Z.london;
    /* Big Ben and Tower Bridge stand on the painted London panel: the sprites cover the painted landmarks */
    bld('euro-bigben', 'euro-bigben.webp', 8602, 2192, 242, 520, baseSol(242, 520, 0.7, 22));
    bld('euro-bridge', 'euro-towerbridge.webp', 9190, 2252, 520, 262, [
      [16, 80, 50, 28], [160, 80, 50, 28]
    ]);

    const [cw, cwy] = Z.castle_w;
    bld('euro-castle-w', 'euro-castle-west.webp', cw, cwy, 520, 373, baseSol(520, 373, 0.80));

    const [px, py] = Z.paris;
    bld('euro-eiffel', 'euro-eiffel.webp', px, py, 248, 520, baseSol(248, 520, 0.7, 18));

    const [prv, prvy] = Z.provence;
    bld('euro-provence-villa', 'euro-villa.webp', prv, prvy, 520, 383, baseSol(520, 383, 0.78));

    const [bx, by] = Z.barcelona;
    bld('euro-sagrada', 'euro-sagrada.webp', bx, by, 341, 520, baseSol(341, 520, 0.65, 24));

    const [av, avy] = Z.alpine_village;
    bld('euro-chalet-1', 'euro-chalet.webp', av - 90, avy - 10, 520, 378, baseSol(520, 378, 0.72));
    /* euro-chalet-2 retired Dec 2 2026: the painted Alpine Village band has its own chalets; chalet-1 (the fondue chalet) stays. */
    /* euro-chalet-3 retired Dec 2 2026: the painted Alpine Village band has its own chalets; chalet-1 (the fondue chalet) stays. */
    /* euro-chalet-4 retired Dec 2 2026: the painted Alpine Village band has its own chalets; chalet-1 (the fondue chalet) stays. */
    /* euro-chalet-5 retired Dec 2 2026: the painted Alpine Village band has its own chalets; chalet-1 (the fondue chalet) stays. */

    const [tn, tny] = Z.tunnel;
    bld('euro-tunnel-1', 'euro-tunnel.webp', tn, tny, 520, 327, baseSol(520, 327, 0.78));
    /* euro-tunnel-2 removed (Dave, Nov 29 2026): the second tunnel facade sat
       right on top of the Observatory. The Alpine Tunnel (euro-tunnel-1) stays. */

    const [bf, bfy] = Z.black_forest;
    /* euro-castle-bf sprite retired Dec 2 2026: the painted Black Forest band has its own manor; the place and spot follow Z.black_forest onto it. */

    const [ce, cey] = Z.castle_e;
    bld('euro-castle-e', 'euro-castle-west.webp', ce, cey, 520, 373, baseSol(520, 373, 0.80));

    const [rx, ry] = Z.rome;
    bld('euro-colosseum', 'euro-colosseum.webp', rx - 40, ry, 520, 394, baseSol(520, 394, 0.80));
    bld('euro-pantheon', 'euro-pantheon.webp', rx + 180, ry + 10, 520, 465, baseSol(520, 465, 0.78));

    const [tx, ty] = Z.tuscany;
    /* euro-villa-1 moved north-west off the Italy painting's edge (Dave,
       Dec 1 2026, with a screenshot: the sprite sat on flat tiles crowding
       the painted section). It now stands in open Tuscany countryside. */
    bld('euro-villa-1', 'euro-villa.webp', 11480, 2290, 520, 383, baseSol(520, 383, 0.78));
    const [ps, psy] = Z.pisa;
    bld('euro-pisa', 'euro-pisa.webp', ps, psy, 195, 520, baseSol(195, 520, 0.55, 20));

    const [vx, vy] = Z.venice;
    bld('euro-venice', 'euro-venice.webp', vx, vy, 520, 225, baseSol(520, 225, 0.75, 22));
    bld('euro-campanile', 'euro-campanile.webp', vx - 200, vy + 10, 247, 520, baseSol(247, 520, 0.65, 20));

    const [bl, bly] = Z.berlin;
    bld('euro-brandenburg', 'euro-brandenburg.webp', bl, bly, 520, 411, [
      [8, 140, 50, 28], [170, 140, 50, 28]
    ]);

    const [ob, oby] = Z.observatory;
    bld('euro-observatory', 'euro-observatory.webp', ob, oby, 359, 520, baseSol(359, 520, 0.6, 24));

    const [gk, gky] = Z.greek;
    bld('euro-greek', 'euro-greek.webp', gk, gky, 520, 375, baseSol(520, 375, 0.7, 24));






    const [lh, lhy] = Z.lighthouse;
    bld('euro-lighthouse', 'euro-lighthouse.webp', lh, lhy, 211, 520, baseSol(211, 520, 0.55, 22));

    const [bh, bhy] = Z.beaches;
    bld('euro-pier-beach', 'euro-pier.webp', bh - 40, bhy + 40, 520, 227, [[10, 60, 200, 18]]);

    /* viaducts are drawn under the rail track in drawRail() on near-horizontal LOOP segments */

    /* shore sailboats are boardable vehicles (kind sailboat); no decorative double-sprite */
    const euroSails = [
      ['Sailboat Geneva 1', 10500, 2150], ['Sailboat Geneva 2', 10900, 2165], ['Sailboat Geneva 3', 11300, 2150],
      ['Sailboat Med 1', 10208, 3878], ['Sailboat Med 2', 10008, 3878], ['Sailboat Med 3', 10408, 3878], ['Sailboat Med 4', 9808, 3778],
      ['Sailboat West 1', 6940, 2500], ['Sailboat West 2', 6880, 2720],
      ['Sailboat Harbour', 7010, 1660],
      ['Sailboat Barcelona', 7100, 3520],
      ['Sailboat Aegean 1', 13850, 3780], ['Sailboat Aegean 2', 14200, 3760]
    ];
    euroSails.forEach(([name, x, y]) => V.push([name, 'sailboat', '#c9a26a', '#f4ead2', x, y]));

    /* modest filler props, lamps, benches, beach kit, gondolas, the way-sign */
    prop('fountain', sx + 170, sy + 18, 40, 16);
    prop('lamp', sx - 90, sy + 20, 6, 4); prop('lamp', sx + 90, sy + 20, 6, 4);
    prop('bench', sx - 90, sy + 26, 26, 6);
    /* Paris filler props (bench/fountain/flowers at px,py) retired Dec 1 2026: the painted Paris band has its own fountains and street furniture. */
    prop('lamp', lx - 80, ly + 8, 6, 4); prop('bench', lx + 90, ly + 8, 26, 6);
    prop('fountain', av + 10, avy + 8, 40, 16);
    prop('lamp', rx - 120, ry + 16, 6, 4); prop('bench', rx - 40, ry + 50, 26, 6);
    prop('gondola', vx - 10, vy + 70, 0, 0, 0);
    prop('gondola', vx + 50, vy + 90, 0, 0, 1);
    prop('gondola', vx + 110, vy + 60, 0, 0, 2);
    prop('gondola', vx - 50, vy + 100, 0, 0, 0);
    prop('umbrella', bh - 80, bhy - 10, 4, 3);
    prop('towel', bh - 50, bhy + 8, 0, 0, 0);
    prop('umbrella', bh + 20, bhy - 6, 4, 3, 1);
    prop('towel', bh + 50, bhy + 10, 0, 0, 1);
    prop('umbrella', bh + 100, bhy - 14, 4, 3);
    prop('umbrella', bh - 140, bhy + 4, 4, 3, 1);
    prop('bench', bh - 200, bhy + 10, 26, 6);
    prop('flowers', dx - 20, dy + 70);
    prop('flowers', bx - 40, by + 16); prop('flowers', prv - 60, prvy + 20);
    prop('euroWaySign', GATE[0] - 20, GATE[1] - 32, 20, 8);
    prop('pineTree', Z.pine_forest[0] - 40, Z.pine_forest[1], 16, 10);
    prop('pineTree', Z.pine_forest[0] + 30, Z.pine_forest[1] + 20, 16, 10);
    prop('pineTree', Z.pine_forest[0] + 80, Z.pine_forest[1] - 10, 16, 10);
    prop('pineTree', Z.alps[0] - 80, Z.alps[1] + 80, 16, 10);
    prop('pineTree', Z.alps[0] + 40, Z.alps[1] + 100, 16, 10);
    prop('alpineChalet', Z.alps[0] - 18, Z.alps[1] - 8, 28, 10);
    prop('euroWaySign', Z.alps[0] + 28, Z.alps[1] + 6, 20, 8);
    prop('sign', Z.alps[0] + 22, Z.alps[1] + 28, 8, 4);

    const extras = [
      ['tree', 7964, 1524], ['tree', 8664, 2224], ['tree', 9464, 2324],
      ['tree', 11064, 2224], ['tree', 12264, 1724],
      ['bush', 7784, 2384], ['bush', 10164, 2804], ['bush', 12664, 2244]
    ];
    for (const [n, x, y] of extras) prop(n, x, y);

    /* ---- town streets: unique Main-Street shops (no repeated filler houses) ---- */
    const shop = (id, file, x, y, iw, ih, look, lines) => {
      const w = Math.round(iw / S), h = Math.round(ih / S);
      const top = Math.round(h * 0.26);
      const sol = [[Math.round(w * 0.12), top, Math.round(w * 0.76), h - top - 2]];
      bld(id, file, x, y, iw, ih, sol);
      if (look) spot(x, y + 8, 40, 'Look at', look, lines || ['A busy little shop.']);
    };

    /* paved streets / plazas under the shopfronts (organic, not grids) */
    dec('plaza', 7424, 2544, 1100, 220);
    dec('cobble', 7424, 2612, 1100, 48);
    dec('plaza', 8504, 1746, 740, 180);
    dec('cobble', 8504, 1834, 740, 40);
    dec('plaza', 8264, 1164, 560, 240);
    dec('cobble', 8264, 1252, 540, 40);
    dec('plaza', 9864, 3024, 940, 200);
    dec('cobble', 9864, 3112, 940, 44);
    dec('plaza', 12484, 1924, 720, 180);
    dec('cobble', 12484, 2012, 700, 40);
    dec('plaza', 11624, 1604, 840, 200);
    dec('cobble', 11624, 1692, 840, 44);
    dec('plaza', 8364, 3084, 720, 180);
    dec('cobble', 8364, 3192, 700, 40);
    dec('plaza', 8864, 1204, 860, 180);
    dec('cobble', 8864, 1280, 860, 40);
    dec('plaza', 12684, 1364, 500, 260);
    dec('cobble', 12684, 1452, 400, 36);
    dec('plaza', 8524, 2684, 420, 160);
    dec('cobble', 8524, 2772, 400, 36);
    dec('plaza', 9264, 2064, 400, 140);
    dec('cobble', 9264, 2132, 360, 32);
    dec('plaza', 11404, 2564, 500, 160);
    dec('cobble', 11404, 2652, 500, 36);

    /* Paris, curving street south of the Tower */
    shop('euro-shop-librairie', 'euro-shop-librairie.webp', 7544, 2654, 600, 443, 'the bookshop', ['Librairie shelves, floor to ceiling. The stairs creak on purpose.']);
    shop('euro-shop-cafe-paris', 'euro-shop-cafe-paris.webp', 7824, 2644, 456, 500, 'Café Lumière', ['Sidewalk tables, espresso, and a view of the Eiffel Tower.']);
    shop('euro-shop-boulangerie', 'euro-shop-boulangerie.webp', 8104, 2659, 496, 500, 'the boulangerie', ['Warm bread, a striped awning, and a very serious baker.']);
    shop('euro-shop-boutique', 'euro-shop-boutique.webp', 8344, 2639, 456, 500, 'the boutique', ['Atelier in the window. The mannequins have better coats than you.']);
    shop('euro-shop-crepe', 'euro-shop-crepe.webp', 7784, 2814, 479, 387, 'the crêpe stand', ['Butter, sugar, maybe Nutella. The line is the point.']);
    prop('lamp', 7664, 2684, 6, 4); prop('lamp', 7964, 2694, 6, 4); prop('lamp', 8224, 2674, 6, 4);
    prop('bench', 7704, 2702, 26, 6); prop('bench', 8004, 2714, 26, 6); prop('flowers', 7904, 2694);

    /* London, street east of Big Ben & Tower Bridge, phone box on the corner */
    shop('euro-prop-phonebox', 'euro-prop-phonebox.webp', 8740, 2030, 107, 220, 'the red phone box', ['It still works. Maybe. The paint definitely works.']);
    shop('euro-prop-phonebox-2', 'euro-prop-phonebox.webp', 8840, 2030, 107, 220, null, null);
    shop('euro-shop-pub', 'euro-shop-pub.webp', 8990, 2032, 508, 499, 'The Crown', ['A proper pub. The sign swings, the windows glow.']);
    shop('euro-shop-teashop', 'euro-shop-teashop.webp', 9280, 2030, 600, 460, 'the tea shop', ['Steep & Co. Teapots in the window, scones in the air.']);
    prop('lamp', 8680, 2038, 6, 4); prop('lamp', 9130, 2038, 6, 4); prop('bench', 9110, 2054, 26, 6);

    /* ---- Harbour Town (Dave, Nov 30 2026): the ferry landing rebuilt from his
       Mediterranean harbour picture: dock, fountain plaza, clock tower, church
       on the rise, market stalls, red-roof houses, a river east to the lake,
       and a lighthouse on the south point. London moved east across the river. ---- */
    /* harbour street decals removed Dec 1 2026: under the painted Harbour Town. */
    /* invisible door carrier over the painted round house in Harbour Town */
    bld('euro-harbour-house', 'clear1.webp', 7790, 2200, 419, 365, []);
    place('euro-harbor', 'Harbour Town', 7514, 1784, 400);
    V.push(['Sailboat Harbour 2', 'sailboat', '#c9a26a', '#f4ead2', 7010, 1840]);

    /* Dutch, cheese, flowers and bikes along the Dutch street south of the mills */
    dec('plaza', 8120, 1280, 820, 110);
    dec('cobble', 8120, 1340, 820, 34);
    shop('euro-shop-flowers', 'euro-shop-flowers.webp', 8240, 1340, 481, 500, 'the flower shop', ['Tulips by the bucketload, fresh from the fields.']);
    shop('euro-shop-cheese', 'euro-shop-cheese.webp', 8510, 1340, 363, 500, 'the cheese shop', ['Kaas. Wheels in the window, a smell you can follow.']);
    shop('euro-shop-bikes', 'euro-shop-bikes.webp', 8790, 1340, 596, 500, 'the bike shop', ['Fiets. A workshop that smells like oil and spring.']);
    prop('lamp', 8380, 1352, 6, 4); prop('bench', 8650, 1356, 26, 6); prop('flowers', 8360, 1344);

    /* Rome, a slightly curved street south of the Colosseum */
    shop('euro-shop-pizzeria', 'euro-shop-pizzeria.webp', 10004, 3104, 522, 499, 'Pizzeria Roma', ['The oven is older than the waiter, and twice as proud.']);
    shop('euro-shop-gelateria', 'euro-shop-gelateria.webp', 10284, 3134, 573, 500, 'the gelateria', ['A row of colours. The pistachio is not messing around.']);
    shop('euro-shop-trattoria', 'euro-shop-trattoria.webp', 10564, 3094, 552, 500, 'Trattoria Nonna', ['Vines on the wall, sauce in the air, a table if you ask nicely.']);
    prop('lamp', 10124, 3124, 6, 4); prop('lamp', 10424, 3142, 6, 4); prop('bench', 10130, 3154, 26, 6); prop('fountain', 10384, 3152, 40, 16);

    /* Tuscany, enoteca below the villa */
    shop('euro-shop-winery', 'euro-shop-winery.webp', 11604, 2664, 551, 499, 'the enoteca', ['Barrels, a chalk menu, and a very patient cat.']);
    prop('lamp', 11744, 2674, 6, 4); prop('bench', 11724, 2688, 26, 6);

    /* Venice, a little street north of the campo, facing the canals */
    shop('euro-shop-masks', 'euro-shop-masks.webp', 12604, 2004, 422, 500, 'the mask shop', ['Maschere. A gold one stares back at you.']);
    shop('euro-shop-glass', 'euro-shop-glass.webp', 12904, 2024, 572, 500, 'the glass shop', ['Vetro. Vases like trapped water and light.']);
    prop('lamp', 12744, 2032, 6, 4); prop('bench', 12764, 2044, 26, 6);

    /* Berlin, bakery, a currywurst stand, and a beer garden */
    shop('euro-shop-bakery-de', 'euro-shop-bakery-de.webp', 11744, 1726, 524, 500, 'the bakery', ['Bäckerei. Pretzels in the window, rye in the oven.']);
    shop('euro-shop-currywurst', 'euro-shop-currywurst.webp', 12010, 1726, 480, 370, 'the currywurst stand', ['A yellow kiosk, a paper tray, no need for a speech.']);
    shop('euro-shop-beergarden', 'euro-shop-beergarden.webp', 12550, 1724, 600, 398, 'the beer garden', ['Biergarten benches, a shade of trees, a very large mug.']);
    prop('lamp', 11884, 1740, 6, 4); prop('lamp', 12144, 1740, 6, 4); prop('bench', 11880, 1752, 26, 6);

    /* Barcelona, tapas and the fruit market east of the Sagrada */
    shop('euro-shop-tapas', 'euro-shop-tapas.webp', 8484, 3209, 543, 500, 'the tapas bar', ['Ham in the window, tiles on the wall, a stool if you are lucky.']);
    shop('euro-shop-mercado', 'euro-shop-mercado.webp', 8160, 3220, 600, 440, 'La Boqueria', ['Fruit, olives, and a canopy of bright awnings.']);
    prop('lamp', 8624, 3214, 6, 4); prop('bench', 8644, 3228, 26, 6);

    /* Alpine Village, chocolate, ski hire, fondue chalet */
    shop('euro-shop-chocolate', 'euro-shop-chocolate.webp', 9120, 1210, 600, 472, 'the chocolate shop', ['Chocolat. Snow on the roof, cocoa in the doorway.']);
    shop('euro-shop-ski', 'euro-shop-ski.webp', 9400, 1210, 600, 452, 'the ski shop', ['Ski Hire. The window is mostly skis, honestly.']);
    shop('euro-shop-fondue', 'euro-shop-fondue.webp', 9680, 1210, 600, 399, 'the fondue chalet', ['String lights, melted cheese, and a very happy cowbell.']);
    prop('lamp', 9260, 1224, 6, 4); prop('lamp', 9540, 1224, 6, 4); prop('bench', 9280, 1236, 26, 6);

    /* Greek cape, taverna and souvenirs on the shore below the temple */
    shop('euro-shop-souvenir', 'euro-shop-souvenir.webp', 12960, 1320, 494, 500, 'the souvenir shop', ['Plates, postcards, and a little blue-eye charm for luck.']);
    shop('euro-shop-taverna', 'euro-shop-taverna.webp', 13300, 1320, 600, 470, 'the taverna', ['White walls, a blue door, and the smell of the sea in the grill.']);
    prop('lamp', 12904, 1464, 6, 4); prop('bench', 12924, 1480, 26, 6);

    /* Provence, a lavender shop by the villa */
    shop('euro-shop-lavender', 'euro-shop-lavender.webp', 8644, 2784, 600, 463, 'the lavender shop', ['Lavande soap, bundles, and a field that goes on forever.']);
    prop('flowers', 8784, 2794); prop('bench', 8804, 2804, 26, 6);

    /* Lake Geneva, a lakeside café on the south shore */
    shop('euro-shop-lakeside', 'euro-shop-lakeside.webp', 10800, 2430, 526, 500, 'Café Lac', ['A pavilion by the water. The swans are regulars.']);
    prop('lamp', 9524, 2152, 6, 4); prop('bench', 9544, 2164, 26, 6);

    /* lamps, fences, palms, more beach kit and street furniture */
    const lamps = [
      [px - 90, py + 20], [px + 90, py + 20], [px + 160, py + 24],
      [lx - 50, ly + 16], [lx + 70, ly + 16],
      [rx - 80, ry + 24], [rx + 140, ry + 24],
      [vx - 120, vy + 20], [vx + 160, vy + 40],
      [bl - 80, bly + 16], [bl + 80, bly + 16],
      [bx - 80, by + 16], [sx - 40, sy + 8], [sx + 40, sy + 8],
      [av - 60, avy + 16], [prv + 40, prvy + 16]
    ];
    lamps.forEach(p => prop('lamp', p[0], p[1], 6, 4));
    [[px + 40, py + 40], [lx - 20, ly + 40], [rx + 40, ry + 50], [bl + 20, bly + 40]].forEach(p => prop('bench', p[0], p[1], 26, 6));
    [[px + 200, py + 40], [lx - 160, ly + 40], [cw + 80, cwy + 20], [ce + 80, cey + 20], [prv - 40, prvy + 40]].forEach(p => { prop('fence', p[0], p[1]); prop('fence', p[0] + 30, p[1]); });
    /* palms and umbrellas along the golden beaches */
    [[bh - 120, bhy + 20], [bh - 40, bhy + 40], [bh + 40, bhy + 16], [bh + 120, bhy + 36],
     [bh + 200, bhy + 10], [bh - 200, bhy + 8], [lh - 80, lhy + 40], [lh + 70, lhy + 30]].forEach(p => prop('palm', p[0], p[1]));
    [[bh - 160, bhy + 8], [bh + 70, bhy + 8], [bh + 160, bhy - 6], [bh - 30, bhy + 24]].forEach((p, i) => {
      prop('umbrella', p[0], p[1], 4, 3, i & 1); prop('towel', p[0] + 16, p[1] + 10, 0, 0, i & 1);
    });
    /* extra pines on the alpine slopes */
    for (const p of [[Z.alps[0] - 140, Z.alps[1] + 140], [Z.alps[0] + 80, Z.alps[1] + 160],
                     [Z.alps[0] - 40, Z.alps[1] + 200], [Z.pine_forest[0] - 80, Z.pine_forest[1] + 40],
                     [Z.pine_forest[0] + 120, Z.pine_forest[1] + 30], [bf - 80, bfy + 80], [bf + 100, bfy + 60]]) {
      prop('pineTree', p[0], p[1], 16, 10);
    }
    prop('fountain', rx + 40, ry + 30, 40, 16);
    prop('fountain', bl + 20, bly + 16, 40, 16);
    prop('flowers', lx - 40, ly + 24); prop('flowers', vx + 20, vy + 20);
    prop('flowers', gk - 40, gky + 20); prop('flowers', av + 40, avy + 20);

    /* ---- map labels ---- */
    place('euroville', 'Euroville', sx, sy, 220);
    place('euro-station', 'Euroville Express Station', sx, sy, 90);
    place('euro-airfield', 'Airfield', AIRFIELD.x + AIRFIELD.w / 2, AIRFIELD.y + AIRFIELD.h / 2, 150);
    place('euro-paris', 'Paris · Eiffel Tower', px, py, 340);
    place('euro-london', 'London · Big Ben', lx, ly, 460);
    place('euro-rome', 'Rome · Colosseum', rx, ry, 300);
    place('euro-venice', 'Venice · Canals', vx, vy, 320);
    place('euro-alps', 'Swiss Alps', Z.alps[0], Z.alps[1], 220);
    place('euro-dutch', 'Dutch Tulip Fields', dx, dy, 480);
    place('euro-barcelona', 'Barcelona · Sagrada Familia', bx, by, 460);
    place('euro-tuscany', 'Tuscany', tx, ty, 140);
    place('euro-pisa', 'Pisa', ps, psy, 140);
    place('euro-tuscany-town', 'Tuscany', tx, ty, 280);
    place('euro-berlin', 'Berlin · Brandenburg Gate', bl, bly, 280);
    place('euro-observatory', 'Northern Lights Observatory', ob, oby, 90);
    place('euro-geneva', 'Lake Geneva', Z.geneva[0], Z.geneva[1], 340);
    place('euro-beaches', 'Golden Beaches', bh, bhy, 180);
    place('euro-lighthouse', 'Island Lighthouse', lh, lhy, 80);
    place('euro-greek', 'Temple of the Cape', gk, gky, 520);
    place('euro-provence', 'Provence Vineyards', prv, prvy, 280);
    place('euro-village', 'Alpine Village', av, avy, 360);
    place('euro-pine', 'Pine Forest', Z.pine_forest[0], Z.pine_forest[1], 80);
    place('euro-tunnel', 'Alpine Tunnel', tn, tny, 80);
    place('euro-blackforest', 'Black Forest Castle', bf, bfy, 90);
    place('euro-castle-w', 'Countryside Castle', cw, cwy, 80);
    place('euro-castle-e', 'Eastern Castle', ce, cey, 80);
    place('euro-pantheon', 'The Pantheon', rx + 180, ry, 80);
    place('ferry-e2', 'E2 Ferry Dock', FERRY_E2.stand[0], FERRY_E2.stand[1], 90);
    place('ferry-euro', 'Euroville Ferry', FERRY_EURO.stand[0], FERRY_EURO.stand[1], 90);

    /* Euroville welcome board: placed cleanly beside the station plaza entrance */
    prop('euroWaySign', sx - 135, sy + 4);
    spot(sx - 125, sy + 18, 38, 'Read', 'the Euroville welcome board', [
      'Start a little tour of Euroville: ride the Euro Express, visit Paris and London, then come home by ferry.',
      'The train loops through the continent. Catch it at any station when it stops.'
    ]);

    prop('ferrySign', FERRY_E2.sign[0], FERRY_E2.sign[1]);
    prop('ferrySign', FERRY_EURO.sign[0], FERRY_EURO.sign[1]);

    if (W.WALKABLE) {
      W.WALKABLE.push({ x: FERRY_E2.walk[0], y: FERRY_E2.walk[1], w: FERRY_E2.walk[2], h: FERRY_E2.walk[3] });
      W.WALKABLE.push({ x: FERRY_EURO.walk[0], y: FERRY_EURO.walk[1], w: FERRY_EURO.walk[2], h: FERRY_EURO.walk[3] });
    }

    /* ---- flavor spots ---- */
    spot(sx, sy + 8, 56, 'Read', 'the station board', ['Euroville Express. Welcome to the continent.', 'Twenty-five wonders, all on one island.']);
    spot(px - 56, py + 10, 28, 'Look up at', 'the Eiffel Tower', ['Iron lace all the way up. Paris, obviously.']);
    spot(8520, 2180, 28, 'Look at', 'Big Ben', ['The clock is right twice a day. Maybe more.']);
    spot(9190, 2236, 40, 'Walk', 'Tower Bridge', ['The high walkway looks out over the water.']);
    spot(rx - 70, ry + 14, 28, 'Walk the', 'Colosseum', ['Arches on arches. Bring water.']);
    spot(rx + 230, ry + 14, 28, 'Visit', 'the Pantheon', ['A dome, a door, and a circle of light.']);
    spot(vx + 40, vy + 40, 48, 'Watch', 'the gondolas', ['The canals smell like adventure and a little like lagoon.']);
    spot(ob - 56, oby + 12, 28, 'Visit', 'the Observatory', ['On clear nights the sky here goes green and violet.']);
    {
      const pushFerry = (d, snd, what, lines) => {
        const mk = (x, y, r) => Sp.push({ x, y, r, label: 'Take the ferry', what, name: 'me', lines, li: 0, room: null, snd });
        const [px, py, pw, ph] = d.pier;
        mk(px + pw / 2, py + ph / 2, Math.max(pw, ph) / 2 + 36);
        mk(px + 20, py + ph / 2, 64);
        mk(px + pw - 20, py + ph / 2, 64);
        mk(d.stand[0], d.stand[1], 64);
        mk(d.sign[0] + 16, d.sign[1] + 13, 52);
        mk(d.moor[0], d.moor[1], 96);
      };
      pushFerry(FERRY_E2, 'ferry_to_euro', 'to Euroville', ['The Euroville ferry is free. All aboard for the sail east.']);
      pushFerry(FERRY_EURO, 'ferry_to_e2', 'to E2', ['The E2 ferry is free. Settle in for the sail back to the island.']);
    }
    spot(GATE[0], GATE[1], 36, 'Read', 'the Euroville sign', ['Euroville this way, fly southeast, or take the ferry from the dock on the east cape.', 'The planes at the airfield can get you there.']);
    spot(7966, 3432, 28, 'Look at', 'the Sagrada Familia', ['Towers like sandcastles that learned architecture.']);
    spot(ps - 48, psy + 12, 26, 'Look at', 'the Leaning Tower', ['It is really leaning. Nobody is pretending.']);
    spot(bl, bly + 8, 48, 'Stand under', 'the Brandenburg Gate', ['Walk through the columns. The quadriga is up top.']);
    spot(lh, lhy + 8, 36, 'Visit', 'the island lighthouse', ['A little light at the edge of the Mediterranean.']);
    spot(14216, 996, 44, 'Visit', 'the temple ruins', ['White marble and a hill breeze.']);
    spot(bf, bfy + 8, 48, 'Look at', 'the Black Forest castle', ['Blue roofs over pale stone, just like the stories.']);
    spot(cw, cwy + 88, 28, 'Look at', 'the countryside castle', ['Towers, banners, and a very serious gate.']); /* Dec 2 2026: moved from cw-60,cwy+12 to the castle's open front apron; the old point sits inside the painted castle's solid mass since the anchor moved onto the castlew painting, so its prompt could never fire (connectivity oracle) */
    spot(ce, cey + 8, 44, 'Look at', 'the eastern castle', ['A twin keep watching the vineyards.']);
    spot(dx, dy + 8, 48, 'Wander', 'the tulip fields', ['Four mills, a sea of colour.']);
    spot(av, avy + 8, 44, 'Stroll', 'Alpine Village', ['Chalets, flower boxes, and a smell of pine.']);
    Sp.push({ x: Z.alps[0] + 8, y: Z.alps[1] + 36, r: 48, label: 'Go', what: 'Skiing', name: 'me', lines: ['The lift is running. Downhill, trees, flags, try not to meet the yeti.'], li: 0, room: null, snd: 'ski_open' });

    spot(tn, tny + 8, 36, 'Look into', 'the Alpine Tunnel', ['The Express disappears into the mountain.']);
    spot(Z.geneva[0], Z.geneva[1], 48, 'Watch', 'Lake Geneva', ['Sailboats and a jet of water in the middle.']);
    spot(bh, bhy, 48, 'Walk', 'the Golden Beaches', ['Palms, umbrellas, and the Mediterranean.']);
    spot(prv, prvy + 8, 40, 'Wander', 'the vineyards', ['Lavender and vines, all the way to the sea.']);

    dec('cobble', 7340, 1488, 390, 44);
    V.push(['Euroville Ferry', 'ferry', '#3f7fbf', '', FERRY_E2.moor[0], FERRY_E2.moor[1]]);
    V.push(['Euroville Plane', 'plane', '#2f6fe0', '#ffd23f', 13070, 2678]);
    V.push(['Euroville Plane 2', 'plane', '#3fae5a', '#ffffff', 13190, 2678]);
    V.push(['Euroville Plane 3', 'plane', '#f2b93b', '#121c3c', 13310, 2678]);
    V.push(['Euroville Plane 4', 'plane', '#8a5ad8', '#ffffff', 13430, 2678]);
    V.push(['Euroville Plane 5', 'plane', '#e0604f', '#ffffff', 13550, 2678]);
    V.push(['Euroville Plane 6', 'plane', '#d8232a', '#ffffff', 13670, 2678]);
    V.push(['Paris Hatch', 'hatch', '#e0604f', '#f8e4b1', px + 90, py + 40]);
    V.push(['Rome Scooter', 'buggy', '#2f9a7a', '#121c3c', rx - 100, ry + 40]);
    V.push(['Venice Boat', 'boat', '#d8232a', '#ffffff', vx + 34, vy + 148]);
    V.push(['Pirate Ship', 'pirate', '#2b2b33', '#d8cfc0', 10764, 3804]);
    // Dave's Nov 29 batch 2, appended LAST on purpose: every car index above
    // stays exactly where it was (Sam's plane table and parked-car shares
    // depend on them). Monster trucks for E2, scooters for dainty Euroville,
    // jetskis for Crystal Lake and the south beach.
    V.push(['Monster Truck', 'monster', '#c23b2e', '#f2c230', 1790, 1470]);
    V.push(['Monster Truck', 'monster', '#2e5fc2', '#d8dee9', 2150, 1260]);
    V.push(['Monster Truck', 'monster', '#3f9e4d', '#f2c230', 2050, 1620]);
    V.push(['Monster Truck', 'monster', '#7a4fc2', '#d8dee9', 2900, 2050]);
    V.push(['Monster Truck', 'monster', '#e07b28', '#2b2b33', 4150, 1330]);
    V.push(['London Scooter', 'scooter', '#7fd1b9', '#2b2b33', 8840, 2088]); /* on the London street, clear of the bridge and shops */
    V.push(['Paris Scooter', 'scooter', '#f2e3c1', '#c23b2e', 7450, 2735]); /* Dec 2 2026: moved off the painted rooftop onto the street by the Eiffel */
    V.push(['Dutch Scooter', 'scooter', '#d94f3d', '#f6f6f2', 7756, 1058]); /* Dec 2 2026: moved off the painted canal house onto the canal street */
    V.push(['Rome Scooter', 'scooter', '#7fb6d9', '#2b2b33', 10180, 2900]); /* nudged west: the first plaza point hid behind the Pantheon sprite */ /* Dec 2 2026: moved off the gelato shop roof onto the plaza */
    V.push(['Barcelona Scooter', 'scooter', '#f28c6b', '#f6f6f2', 7856, 3360]); /* Dec 2 2026: moved off the beach sand onto the promenade */
    V.push(['Venice Scooter', 'scooter', '#f2c230', '#2b2b33', 13880, 2240]); /* clear of Venice canal */
    V.push(['Euro Express', 'train', '#c8384a', '#2f6fe0', Z.station[0], Z.station[1] + 24]); /* Dec 2 2026: the loop train, scripted by bindTrain below; it runs the LOOP on its own */
    V.push(['Jet Ski', 'jetski', '#d94f3d', '#f6f6f2', 3750, 980]);
    V.push(['Jet Ski', 'jetski', '#2e5fc2', '#f6f6f2', 3900, 1040]);
    V.push(['Jet Ski', 'jetski', '#f2c230', '#2b2b33', 4050, 960]);
    V.push(['Jet Ski', 'jetski', '#3f9e4d', '#f6f6f2', 2100, 2440]);
    V.push(['Jet Ski', 'jetski', '#7a4fc2', '#f6f6f2', 2400, 2480]);
    V.push(['Jet Ski', 'jetski', '#e07b28', '#2b2b33', 2700, 2440]);
    V.push(['Jet Ski', 'jetski', '#2aa7a0', '#f6f6f2', 350, 2470]);
    V.push(['Jet Ski', 'jetski', '#e56aa0', '#f6f6f2', 560, 2530]);


    /* ---- landmark interiors (enterable monuments) ---- */
    const openDoor = (id, enter, label) => {
      const b = W.BUILDINGS.find(q => q.id === id);
      if (!b) return;
      b.enter = enter;
      b.label = label;
      b.door = Math.round(b.w / 2);
      /* A "Look at" flavor spot parked on the doorstep beats the door in
         the nearest-action scan forever, so slide it along the facade:
         the flavor stays, the door opens. (Nov 30 2026: the bike shop and
         tea shop look spots sat 1px from where players stand.) */
      const dpx = b.x + b.door, dpy = b.y + b.h;
      for (const sp of W.SPOTS) if (sp.label === 'Look at' && Math.hypot(sp.x - dpx, sp.y - dpy) < 46) sp.x -= 78;
    };
    openDoor('euro-eiffel', 'eiffel', 'the Eiffel Tower');
    openDoor('euro-colosseum', 'colosseum', 'the Colosseum');
    openDoor('euro-bigben', 'bigben', 'Big Ben');
    openDoor('euro-sagrada', 'sagradain', 'the Sagrada Familia');
    openDoor('euro-pantheon', 'pantheon', 'the Pantheon');
    openDoor('euro-pisa', 'pisain', 'the Leaning Tower');
    openDoor('euro-observatory', 'euroobs', 'the Observatory');
    openDoor('euro-castle-w', 'eurocastle', 'the castle hall');
    openDoor('euro-chalet-1', 'chaletin', 'the fondue chalet');
    openDoor('euro-harbour-house', 'harborhouse', 'the harbour house');
    openDoor('euro-shop-bikes', 'bikeshop', 'the bike workshop');
    openDoor('euro-shop-teashop', 'teashopin', 'Steep & Co.');
    openDoor('euro-station', 'eurostation', 'Euroville Station');
    openDoor('euro-tunnel-1', 'eurostation', 'the Alpine Tunnel Gatehouse');
    openDoor('euro-mill-1', 'euromill', 'the West Windmill');
    openDoor('euro-mill-2', 'euromill', 'the North Windmill');
    openDoor('euro-mill-3', 'euromill', 'the Tulip Windmill');
    openDoor('euro-mill-4', 'euromill', 'the East Windmill');
    openDoor('euro-castle-e', 'eurocastle', 'the Eastern Castle');
    openDoor('euro-provence-villa', 'eurovilla', 'the Provence Villa');
    openDoor('euro-villa-1', 'eurovilla', 'the Tuscany Villa');
    openDoor('euro-greek', 'eurovilla', 'the Greek Villa');
    openDoor('euro-venice', 'eurovilla', 'the Venice Palazzo');
    openDoor('euro-campanile', 'e2lookout', 'the Campanile');
    openDoor('euro-lighthouse', 'e2lookout', 'the Island Lighthouse');
    openDoor('euro-shop-librairie', 'eurolibrairie', 'the bookshop');
    openDoor('euro-shop-cafe-paris', 'eurocafe', 'Café Lumière');
    openDoor('euro-shop-crepe', 'eurocafe', 'the crêpe stand');
    openDoor('euro-shop-lakeside', 'eurocafe', 'Café Lac');
    openDoor('euro-shop-gelateria', 'eurocafe', 'the gelateria');
    openDoor('euro-shop-chocolate', 'eurocafe', 'the chocolate shop');
    openDoor('euro-shop-boulangerie', 'eurobakery', 'the boulangerie');
    openDoor('euro-shop-bakery-de', 'eurobakery', 'the Berlin bakery');
    openDoor('euro-shop-pizzeria', 'eurobakery', 'Pizzeria Roma');
    openDoor('euro-shop-currywurst', 'eurobakery', 'the currywurst stand');
    openDoor('euro-shop-cheese', 'eurobakery', 'the cheese shop');
    openDoor('euro-shop-fondue', 'eurobakery', 'the fondue chalet');
    openDoor('euro-shop-pub', 'europub', 'The Crown Pub');
    openDoor('euro-shop-beergarden', 'europub', 'the beer garden');
    openDoor('euro-shop-tapas', 'europub', 'the tapas bar');
    openDoor('euro-shop-trattoria', 'europub', 'Trattoria Nonna');
    openDoor('euro-shop-taverna', 'europub', 'the Greek taverna');
    openDoor('euro-shop-winery', 'eurowinery', 'the Tuscany enoteca');
    openDoor('euro-shop-boutique', 'clothes', 'the Paris boutique');
    openDoor('euro-shop-mercado', 'grocery', 'La Boqueria market');
    openDoor('euro-shop-flowers', 'garden', 'the flower shop');
    openDoor('euro-shop-lavender', 'garden', 'the lavender shop');
    openDoor('euro-shop-masks', 'gallery', 'the mask shop');
    openDoor('euro-shop-glass', 'gallery', 'the glass shop');
    openDoor('euro-shop-souvenir', 'gallery', 'the souvenir shop');
    openDoor('euro-shop-ski', 'chaletin', 'the ski shop');

    const R = W.ROOMS;
    const baseRoom = (name, bg, extra) => Object.assign({
      name, bg, pw: 768, ph: 432, ref: [1280, 720],
      inset: [70, 300, 70], dx: 384, exitW: 56,
      props: [], npcs: [], rects: [], spots: []
    }, extra || {});

    R.eiffel = baseRoom('Eiffel Tower Hall', 'room-eiffel.webp?v=1', {
      hideDoors: true, doorY: 327, doors: [[384, 'eiffel-top']],
      inset: [120, 545, 120],
      rects: [[0, 420, 300, 240], [290, 520, 150, 75], [930, 520, 180, 75], [1100, 460, 180, 200]],
      spots: [
        [640, 560, 50, 'Climb', 'the stairs', 'me', ['The stairs corkscrew up through the iron. The view is at the top.']],
        [240, 620, 40, 'Check', 'the ticket booth', 'me', ['A little booth of tickets and ivy. The tower is already yours.']]
      ]
    });
    R['eiffel-top'] = baseRoom('Eiffel Tower Deck', 'room-eiffel-top.webp?v=1', {
      inset: [120, 460, 120],
      rects: [[0, 480, 270, 200], [1010, 480, 270, 200], [0, 320, 300, 190], [980, 320, 300, 190]],
      spots: [
        [640, 520, 70, 'Look out over', 'Euroville', 'me', ['Paris, the lake, the Alps, the sea. The whole island at once.', 'A painted continent, all the way to the snow.']],
        [280, 540, 36, 'Peek through', 'the telescope', 'me', ['A shop sign in Paris, a sail on the lake, a flag on a castle.']]
      ]
    });
    R.colosseum = baseRoom('Colosseum Arena', 'room-colosseum.webp?v=1', {
      hideDoors: true, doorY: 294, doors: [[384, 'colosseum-upper']],
      inset: [110, 490, 110],
      rects: [[0, 480, 220, 140], [1060, 480, 220, 140]],
      spots: [
        [640, 560, 60, 'Stand in', 'the arena', 'me', ['Sand underfoot, arches all the way around. Head through the center arch gate for the upper stands!', 'A lion would have a lot of room in here. Luckily, just you.']]
      ]
    });
    /* The Pirate Ship's cabin (Dave, Nov 30 2026: "put me in the captains quarters
       on the Pirate ship"). Entered with Q while sailing or riding the pirate ship
       (game.js enterQuarters); walking out the bottom puts you back at the helm. */
    R.quarters = baseRoom("Captain's Quarters", 'room-quarters.webp?v=1', {
      pw: 1024, ph: 768, ref: [1280, 960], inset: [60, 545, 60], dx: 512, exitW: 120,
      rects: [[397, 350, 448, 215], [70, 470, 200, 250], [905, 470, 330, 300]],
      spots: [
        [640, 650, 58, 'Study', 'the chart table', 'me', ['A chart of both islands, every reef inked in red.', 'Someone has drawn a small crown over E2. The captain approves.']],
        [255, 715, 50, 'Open', 'the treasure chest', 'me', ['Pesos, old maps, and one very shiny compass.', "The captain's share. Best not to count it out loud."]],
        [1000, 715, 50, 'Rest in', "the captain's bunk", 'me', ['The bunk sways with the ship. Best sleep on the island.']],
        [420, 590, 62, 'Look out', 'the porthole', 'me', ['Blue water all the way to the horizon.', 'The ship creaks happily. She likes this course.']]
      ]
    });
    R.bigben = baseRoom('Big Ben Clock Room', 'room-bigben.webp?v=1', {
      hideDoors: true, doorY: 327, doors: [[336, 'bigben-top']],
      inset: [120, 545, 120],
      rects: [[0, 460, 310, 240], [1130, 460, 150, 240]],
      spots: [
        [900, 560, 50, 'Watch', 'the clock face', 'me', ['The glass glows like a second moon. The hands are very sure of themselves.']],
        [320, 580, 36, 'Look at', 'the workbench', 'me', ['Wrenches, oil, and a clock that has never been late. Officially.']]
      ]
    });
    R.sagradain = baseRoom('Sagrada Familia', 'room-sagrada.webp?v=1', {
      hideDoors: true, doorY: 324, doors: [[384, 'sagrada-spire']],
      inset: [160, 540, 160],
      rects: [[0, 520, 340, 180], [940, 520, 340, 180]],
      spots: [
        [640, 580, 50, 'Stand in', 'the nave', 'me', ['Light like a forest of glass. The columns branch into the vault.', 'Every window is a different hour of the day.']]
      ]
    });
    R.pantheon = baseRoom('The Pantheon', 'room-pantheon.webp?v=1', {
      hideDoors: true, doorY: 329, doors: [[384, 'pantheon-oculus']],
      inset: [140, 548, 140],
      rects: [[0, 540, 200, 120], [1080, 540, 200, 120]],
      spots: [
        [640, 600, 70, 'Stand under', 'the oculus', 'me', ['A circle of sky, a shaft of gold, a floor that knows how to catch it.', 'The dome is a map of the heavens, quietly doing maths.']]
      ]
    });
    R.pisain = baseRoom('Leaning Tower', 'room-pisa.webp?v=1', {
      inset: [140, 545, 140],
      rects: [[340, 490, 180, 90]],
      spots: [
        [640, 580, 50, 'Look out over', 'Tuscany', 'me', ['Cypress, terracotta, a slight tilt you can feel in your knees.', 'The bells have the best view in Tuscany, and they know it.']]
      ]
    });
    R.euroobs = baseRoom('Northern Lights Observatory', 'room-observatory.webp?v=1', {
      hideDoors: true, doorY: 327, doors: [[480, 'euroobs-dome']],
      inset: [110, 545, 110],
      rects: [[540, 520, 200, 120], [80, 520, 320, 160], [1080, 480, 200, 200]],
      spots: [
        [640, 640, 40, 'Look through', 'the telescope', 'me', ['Green and violet ribbons over a field of stars.', 'On clear nights the sky here goes green and violet.']],
        [320, 580, 36, 'Study', 'the star chart', 'me', ['Someone has circled tonight. The aurora was already on the schedule.']]
      ]
    });
    R.eurocastle = baseRoom('Castle Hall', 'room-castle.webp?v=1', {
      hideDoors: true, doorY: 303, doors: [[552, 'eurocastle-throne']],
      inset: [100, 505, 100],
      rects: [[0, 480, 380, 240], [960, 500, 320, 220]],
      spots: [
        [640, 560, 50, 'Walk', 'the hall', 'me', ['Banners, a fire, a throne that has heard a few speeches.', 'The armour is only decorative. Probably.']],
        [380, 550, 36, 'Warm up at', 'the fireplace', 'me', ['The fire does most of the talking in this hall.']]
      ]
    });

    /* Dave's four painted interiors (Nov 30 2026): every Euroville building
       should have an inside. Art split from his 2x2 sheet, rooms in the
       panels' own pixel coords. */
    R.chaletin = baseRoom('Fondue Chalet', 'room-chalet.webp?v=1', {
      pw: 830, ph: 582, ref: [692, 485], inset: [30, 210, 30], dx: 415, exitW: 100,
      rects: [[40, 80, 85, 125], [250, 60, 135, 160], [540, 90, 105, 130], [25, 235, 70, 130], [100, 270, 65, 95], [440, 250, 135, 100], [460, 400, 100, 55]],
      spots: [
        [315, 255, 42, 'Warm your hands', 'by the fire', 'me', ['The fire has been lit since morning. It always has.', 'Fondue weather is any weather, up in the Alps.']],
        [110, 240, 36, 'Browse', 'the bookshelf', 'me', ['Walking guides, cheese histories, and one book entirely about cowbells.']],
        [505, 385, 40, 'Look at', 'the fondue table', 'me', ['A checked cloth, fresh flowers, and a pot that never quite empties.', 'Someone has saved you the good chair.']]
      ]
    });
    R.harborhouse = baseRoom('Harbour House', 'room-harborhouse.webp?v=1', {
      pw: 835, ph: 566, ref: [696, 472], inset: [28, 200, 28], dx: 417, exitW: 100,
      rects: [[30, 160, 95, 165], [120, 170, 45, 70], [475, 165, 170, 80], [620, 285, 50, 135], [40, 385, 85, 60]],
      spots: [
        [150, 300, 38, 'Rest in', 'the harbour bed', 'me', ['Striped blankets and sea air through the window. Best naps in Harbour Town.']],
        [560, 270, 40, 'Cook in', 'the little kitchen', 'me', ['A tiny kitchen that smells of lemons and salt.', 'The kettle here sings at exactly the right moment.']],
        [255, 228, 40, 'Look out', 'the sea window', 'me', ['Fishing boats, the lighthouse, and weather coming in off the blue.']]
      ]
    });
    R.bikeshop = baseRoom('The Bike Workshop', 'room-bikeshop.webp?v=1', {
      pw: 834, ph: 575, ref: [695, 479], inset: [30, 205, 30], dx: 417, exitW: 100,
      rects: [[40, 100, 75, 240], [155, 180, 270, 80], [560, 110, 95, 210], [560, 315, 95, 135], [35, 360, 75, 95]],
      spots: [
        [250, 292, 40, 'Tinker at', 'the workbench', 'me', ['A frame half fixed, tools laid out like a sentence.', 'Everything here smells of oil and spring.']],
        [330, 292, 44, 'Admire', 'the tool wall', 'me', ['Every tool has its hook, and every hook has its tool.']],
        [520, 352, 38, 'Study', 'the anvil', 'me', ['Small, serious, and older than the shop.', 'For the jobs a wrench cannot argue with.']]
      ]
    });
    R.teashopin = baseRoom('Steep & Co. Tea Shop', 'room-teashop.webp?v=1', {
      pw: 836, ph: 575, ref: [697, 479], inset: [30, 195, 30], dx: 418, exitW: 100,
      rects: [[40, 110, 100, 230], [370, 175, 225, 100], [595, 110, 75, 230], [30, 340, 90, 115], [570, 390, 100, 60]],
      spots: [
        [480, 305, 42, 'Look at', 'the old register', 'me', ['Brass keys, a little bell, and a drawer that sticks in winter.', 'It has counted out a lot of happy afternoons.']],
        [155, 265, 38, 'Browse', 'the tea shelves', 'me', ['Tins upon tins. The house blend is the one in the red tin.', 'The whole shop smells like a garden that learned manners.']],
        [245, 228, 36, 'Smell', 'the window flowers', 'me', ['Geraniums in the window, changed with the seasons.', 'The bees approve of this shop.']]
      ]
    });

    /* ---- Additional Euroville interiors (custom high-res & procedural E2-style rooms) ---- */
    R.eurovilla = baseRoom('Grand European Villa', 'room-villa.webp?v=1', {
      pw: 880, ph: 272, ref: [1470, 455], inset: [140, 160, 140], dx: 440, exitW: 80,
      rects: [[0, 80, 260, 220], [1210, 80, 260, 220], [560, 70, 350, 120]],
      spots: [
        [735, 260, 48, 'Admire', 'the villa foyer', 'me', ['Sunlit stone, tall windows, and cool floors out of the midday heat.']],
        [380, 290, 40, 'Rest in', 'the lounge', 'me', ['A quiet corner with fresh flowers and an open breeze.']]
      ]
    });

    /* ---- 2nd-layer monument rooms (entered via interior doors) ---- */
    R['colosseum-upper'] = {
      name: 'Colosseum Upper Stands', style: 'marble', w: 20, h: 12, dx: 160,
      carpet: [112, 120, 208, 50],
      props: [
        ['bench', 36, 44, 1], ['bench', 80, 44, 1], ['bench', 210, 44, 1], ['bench', 254, 44, 1],
        ['bench', 36, 118, 1], ['bench', 254, 118, 1], ['plant', 22, 152, 1], ['plant', 284, 152, 1]
      ],
      npcs: [],
      spots: [[160, 82, 42, 'Look over', 'the Colosseum arena', 'me', ['From the upper tier you can see the whole oval of sand below.']]]
    };
    R['bigben-top'] = {
      name: 'Big Ben Belfry', style: 'wood', w: 16, h: 12, dx: 128,
      props: [
        ['table', 112, 68, 1], ['crate', 26, 44, 1], ['crate', 46, 44, 1], ['barrel', 208, 44, 1],
        ['bench', 36, 134, 1], ['rug', 104, 118, 0]
      ],
      npcs: [],
      spots: [[128, 102, 40, 'Listen to', 'the great bell', 'me', ['BONG. You can feel the chime in your boots from up here.']]]
    };
    R['euroobs-dome'] = {
      name: 'Observatory Sky Dome', style: 'studio', w: 18, h: 12, dx: 144,
      props: [
        ['desk', 128, 44, 1], ['lookoutScope', 126, 86, 1], ['bench', 36, 126, 1], ['bench', 224, 126, 1],
        ['plant', 22, 42, 1], ['rug', 120, 134, 0]
      ],
      npcs: [],
      spots: [[144, 110, 42, 'Watch', 'the northern lights', 'me', ['Ribbons of emerald and violet shimmer right above the open dome.']]]
    };
    R['eurocastle-throne'] = {
      name: 'Royal Throne Room', style: 'club', w: 20, h: 13, dx: 160,
      carpet: [120, 48, 200, 152],
      props: [
        ['seat', 153, 38, 1], ['table', 40, 88, 1], ['table', 250, 88, 1],
        ['barrel', 26, 44, 1], ['barrel', 278, 44, 1], ['plant', 24, 160, 1], ['plant', 284, 160, 1]
      ],
      npcs: [],
      spots: [[160, 74, 42, 'Admire', 'the royal throne', 'me', ['Velvet, oak, and centuries of island legends.']]]
    };
    R['sagrada-spire'] = {
      name: 'Sagrada Spire Terrace', style: 'marble', w: 16, h: 12, dx: 128,
      props: [
        ['bench', 34, 46, 1], ['bench', 196, 46, 1], ['plant', 24, 144, 1], ['plant', 216, 144, 1], ['rug', 104, 118, 0]
      ],
      npcs: [],
      spots: [[128, 86, 42, 'Look out over', 'Barcelona', 'me', ['Stained glass below, sea breeze above, and rooftops all the way to the harbour.']]]
    };
    R['pantheon-oculus'] = {
      name: 'Pantheon Upper Gallery', style: 'marble', w: 18, h: 12, dx: 144,
      props: [
        ['bench', 36, 48, 1], ['bench', 224, 48, 1], ['plant', 24, 148, 1], ['plant', 246, 148, 1], ['rug', 120, 118, 0]
      ],
      npcs: [],
      spots: [[144, 86, 42, 'Gaze up at', 'the coffered dome', 'me', ['Sunlight pours straight through the oculus onto the marble gallery.']]]
    };
    R.eurostation = {
      name: 'Euroville Station Hall', style: 'marble', w: 22, h: 12, dx: 176,
      carpet: [112, 136, 240, 52],
      props: [
        ['counter', 120, 44, 1], ['desk', 220, 44, 1], ['bench', 36, 128, 1], ['bench', 284, 128, 1],
        ['crate', 24, 52, 1], ['crate', 44, 52, 1], ['plant', 320, 42, 1], ['plant', 20, 156, 1]
      ],
      npcs: [],
      spots: [
        [144, 70, 38, 'Check', 'the ticket counter', 'me', ['Welcome to Euroville Station! The Express loops all across the continent.', 'Step outside to the platform whenever the train rolls in.']],
        [240, 72, 36, 'Check', 'the timetable', 'me', ['Station -> Dutch Coast -> Alpine Village -> Observatory -> Berlin -> Venice -> Rome -> Paris -> London.']]
      ]
    };
    R.euromill = {
      name: 'Dutch Windmill', style: 'wood', w: 16, h: 12, dx: 128,
      props: [
        ['table', 112, 72, 1], ['barrel', 32, 46, 1], ['barrel', 52, 46, 1], ['crate', 196, 48, 1],
        ['crate', 216, 48, 1], ['rug', 104, 118, 0], ['plant', 24, 148, 1]
      ],
      npcs: [],
      spots: [
        [128, 108, 36, 'Inspect', 'the millstone table', 'me', ['Hear the sails turning overhead? Fresh grain and tulip bulbs all season long.']],
        [42, 68, 34, 'Inspect', 'the flour barrels', 'me', ['Warm stone-ground flour, ready for the bakeries in Paris and Berlin.']]
      ]
    };
    R.eurocafe = {
      name: 'European Café', style: 'wood', w: 18, h: 12, dx: 144,
      props: [
        ['counter', 110, 42, 1], ['table', 42, 100, 1], ['seat', 34, 124, 1], ['table', 212, 100, 1],
        ['seat', 224, 124, 1], ['piano', 228, 42, 1], ['plant', 22, 42, 1], ['rug', 120, 118, 0]
      ],
      npcs: [],
      spots: [
        [134, 68, 38, 'Order at', 'the café counter', 'me', ['Espresso, crepes, gelato, or hot chocolate—take a seat anywhere!']],
        [240, 68, 36, 'Listen to', 'the café piano', 'me', ['A gentle waltz drifting over clinking cups.']]
      ]
    };
    R.europub = {
      name: 'Tavern & Bistro', style: 'club', w: 18, h: 12, dx: 144,
      carpet: [84, 130, 204, 56],
      props: [
        ['counter', 116, 42, 1], ['barrel', 26, 46, 1], ['barrel', 46, 46, 1], ['table', 44, 108, 1],
        ['seat', 38, 132, 1], ['table', 212, 108, 1], ['seat', 222, 132, 1], ['amp', 248, 44, 1]
      ],
      npcs: [],
      spots: [
        [140, 70, 38, 'Order at', 'the bar', 'me', ['Good food, warm company, and stories from every corner of Euroville.']],
        [36, 72, 34, 'Check', 'the oak casks', 'me', ['Aged barrels and brass taps, polished to a shine.']]
      ]
    };
    R.eurobakery = {
      name: 'Artisan Bakery & Kitchen', style: 'marble', w: 16, h: 12, dx: 128,
      props: [
        ['counter', 104, 44, 1], ['shelf', 24, 38, 1], ['shelf', 202, 38, 1], ['table', 114, 108, 1],
        ['plant', 24, 148, 1], ['rug', 104, 132, 0]
      ],
      npcs: [],
      spots: [
        [128, 72, 38, 'Browse', 'the bakery counter', 'me', ['Fresh out of the oven! Grab a warm loaf, cheese wheel, or pizza slice.']],
        [128, 130, 34, 'Smell', 'the fresh baking', 'me', ['Crusty bread, melted cheese, and herbs—impossible to leave empty-handed.']]
      ]
    };
    R.eurowinery = {
      name: 'Tuscany Enoteca', style: 'wood', w: 18, h: 12, dx: 144,
      props: [
        ['barrel', 28, 42, 1], ['barrel', 48, 42, 1], ['barrel', 224, 42, 1], ['barrel', 244, 42, 1],
        ['shelf', 128, 36, 1], ['table', 128, 104, 1], ['seat', 108, 108, 1], ['seat', 164, 108, 1], ['rug', 120, 134, 0]
      ],
      npcs: [],
      spots: [
        [142, 84, 38, 'Taste at', 'the cellar bar', 'me', ['Welcome to the cellar! These barrels come straight from the Tuscany hills.']],
        [142, 126, 36, 'Browse', 'the vintage shelves', 'me', ['Dusty bottles labeled by harvest year and hillside.']]
      ]
    };
    R.eurolibrairie = {
      name: 'Librairie Bookshop', style: 'library', w: 18, h: 12, dx: 144,
      props: [
        ['shelf', 24, 36, 1], ['shelf', 60, 36, 1], ['shelf', 194, 36, 1], ['shelf', 230, 36, 1],
        ['table', 128, 102, 1], ['plant', 22, 146, 1], ['plant', 248, 146, 1], ['rug', 120, 128, 0]
      ],
      npcs: [],
      spots: [
        [142, 82, 38, 'Browse', 'the bookshelves', 'me', ['Floor-to-ceiling shelves, travelogues, and sketchbooks of Euroville.']],
        [142, 124, 36, 'Read', 'an old atlas', 'me', ['Hand-inked maps of E2 Island, Euroville, and the Sky Islands.']]
      ]
    };


    /* Painted-building collision (restored from main): every painted house,
       tower and quay wall in the high-resolution panels is solid, so the player
       cannot walk through the painted towns. */
    for (const r of [[6982,1360,704,16],[7734,1360,64,16],[7878,1360,96,16],[8006,1360,48,16],[8070,1360,80,16],[8262,1360,32,16],[8342,1360,48,16],[6950,1360,16,32],[6998,1376,112,16],[7126,1376,16,16],[7158,1376,80,16],[7270,1376,240,16],[7526,1376,64,16],[7606,1376,48,16],[7670,1376,144,16],[7862,1376,208,16],[8086,1376,32,16],[8134,1376,96,16],[8246,1376,144,16],[6950,1392,32,16],[7014,1392,64,16],[7174,1392,368,16],[7558,1392,48,16],[7622,1392,48,16],[7686,1392,128,16],[7846,1392,224,16],[8134,1392,16,16],[8166,1392,96,16],[8278,1392,112,16],[6998,1408,64,16],[7174,1408,16,16],[7206,1408,112,16],[7334,1408,48,16],[7398,1408,112,16],[7526,1408,16,16],[7590,1408,288,16],[7894,1408,16,16],[7926,1408,48,16],[7990,1408,32,16],[8038,1408,112,16],[8166,1408,32,16],[8294,1408,48,16],[6950,1408,16,32],[8214,1408,48,32],[8374,1408,16,32],[6982,1424,112,16],[7142,1424,736,16],[7894,1424,32,16],[8006,1424,112,16],[8150,1424,16,16],[8342,1424,16,16],[6950,1440,64,16],[7046,1440,592,16],[7654,1440,272,16],[8022,1440,64,16],[8118,1440,144,16],[8326,1440,64,16],[6966,1456,64,16],[7094,1456,544,16],[7654,1456,64,16],[7734,1456,192,16],[8230,1456,48,16],[8310,1456,80,32],[6950,1472,192,16],[7158,1472,112,16],[7286,1472,400,16],[7734,1472,208,16],[8022,1472,16,16],[8070,1472,48,16],[8246,1472,32,16],[6950,1488,320,16],[7398,1488,272,16],[7910,1488,64,16],[7990,1488,80,16],[8102,1488,16,16],[8294,1488,96,16],[8134,1456,80,64],[7366,1488,16,32],[6950,1504,144,16],[7334,1504,16,16],[7398,1504,256,16],[7910,1504,112,16],[8038,1504,16,16],[8070,1504,48,16],[8262,1504,80,16],[8358,1504,32,16],[7126,1504,144,32],[7286,1504,16,32],[7398,1520,112,16],[7526,1520,32,16],[7638,1520,16,16],[8022,1520,16,16],[8054,1520,64,16],[8150,1520,16,16],[8246,1520,144,16],[7734,1488,144,64],[6950,1520,128,32],[7910,1520,32,32],[7110,1536,32,16],[7158,1536,112,16],[7398,1536,176,16],[8006,1536,16,16],[8150,1536,48,16],[8070,1536,48,32],[8230,1536,144,32],[7046,1552,32,16],[7126,1552,144,16],[7302,1552,32,16],[7366,1552,16,16],[7622,1552,16,16],[7654,1552,32,16],[7718,1552,80,16],[7878,1552,64,16],[7990,1552,32,16],[8134,1552,64,16],[6950,1552,64,32],[7398,1552,16,32],[7062,1568,32,16],[7158,1568,16,16],[7254,1568,16,16],[7302,1568,16,16],[7654,1568,16,16],[7734,1568,32,16],[7910,1568,32,16],[7974,1568,48,16],[8054,1568,144,16],[8246,1568,144,16],[7430,1552,144,48],[6950,1584,48,16],[7062,1584,48,16],[7366,1584,48,16],[7590,1584,16,16],[7638,1584,16,16],[7702,1584,16,16],[7942,1584,16,16],[7990,1584,32,16],[8054,1584,128,16],[8262,1584,128,16],[7302,1584,32,32],[7078,1600,64,16],[7254,1600,32,16],[7350,1600,48,16],[7414,1600,160,16],[7654,1600,16,16],[7750,1600,16,16],[7990,1600,176,16],[8230,1600,160,16],[6950,1600,32,32],[7254,1616,48,16],[7318,1616,64,16],[7398,1616,112,16],[7526,1616,112,16],[7670,1616,16,16],[7734,1616,48,16],[7878,1616,48,16],[7974,1616,192,16],[8262,1616,16,16],[6950,1632,16,16],[7222,1632,192,16],[7430,1632,80,16],[7558,1632,96,16],[7718,1632,80,16],[7878,1632,64,16],[7958,1632,208,16],[8246,1632,32,16],[7094,1616,48,48],[8294,1616,96,48],[6966,1648,16,16],[7558,1648,64,16],[7638,1648,48,16],[7862,1648,64,16],[7942,1648,144,16],[8102,1648,16,16],[8150,1648,64,16],[8230,1648,48,16],[7766,1648,32,32],[7062,1664,64,16],[7862,1664,32,16],[7910,1664,16,16],[7942,1664,128,16],[8150,1664,32,16],[8214,1664,176,16],[7222,1648,288,48],[7638,1664,112,32],[6982,1680,32,16],[7062,1680,48,16],[7542,1680,16,16],[7782,1680,16,16],[7894,1680,32,16],[7942,1680,144,16],[8198,1680,176,16],[8102,1664,32,48],[6998,1696,16,16],[7414,1696,48,16],[7478,1696,32,16],[7574,1696,16,16],[7606,1696,128,16],[7766,1696,48,16],[7958,1696,96,16],[8198,1696,192,16],[7222,1696,176,32],[7430,1712,16,16],[7478,1712,16,16],[7622,1712,112,16],[7750,1712,48,16],[7990,1712,16,16],[8118,1712,32,16],[8182,1712,64,16],[8310,1712,80,16],[6950,1680,16,64],[8054,1712,16,32],[7222,1728,192,16],[7526,1728,32,16],[7574,1728,96,16],[8198,1728,16,16],[8294,1728,96,16],[7222,1744,208,16],[7462,1744,16,16],[7526,1744,16,16],[7558,1744,112,16],[7702,1744,16,16],[7766,1744,16,16],[8006,1744,16,16],[8118,1744,16,16],[8278,1744,112,16],[7222,1760,176,16],[7446,1760,48,16],[7542,1760,128,16],[8070,1760,32,16],[8230,1760,64,16],[8310,1760,32,16],[8358,1760,32,16],[7286,1776,32,16],[7462,1776,48,16],[7558,1776,128,16],[8054,1776,32,16],[8198,1776,80,16],[8294,1776,96,16],[6950,1744,144,64],[7558,1792,16,16],[7654,1792,32,16],[7926,1792,48,16],[8054,1792,16,16],[8150,1792,240,32],[6950,1808,128,16],[7238,1808,16,16],[7430,1808,16,16],[7462,1808,32,16],[7542,1808,16,16],[7702,1808,16,16],[7942,1808,48,16],[8006,1808,16,16],[8086,1808,32,16],[7686,1824,32,16],[7798,1824,32,16],[7926,1824,16,16],[7958,1824,32,16],[8070,1824,48,16],[8294,1824,16,16],[6950,1824,48,32],[8166,1824,80,32],[8342,1824,48,32],[7014,1840,16,16],[7046,1840,32,16],[7494,1840,16,16],[7542,1840,16,16],[7798,1840,48,16],[7958,1840,48,16],[8118,1840,16,16],[7286,1856,16,16],[7334,1856,48,16],[7430,1856,16,16],[7606,1856,16,16],[7782,1856,16,16],[7830,1856,16,16],[8086,1856,32,16],[8182,1856,64,16],[8262,1856,16,16],[6950,1856,128,32],[8310,1856,80,32],[7798,1872,64,16],[8134,1872,144,16],[8102,1872,16,32],[7014,1888,16,16],[7046,1888,32,16],[7798,1888,16,16],[7830,1888,16,16],[8134,1888,128,16],[6950,1888,48,32],[7862,1904,16,16],[8102,1904,160,16],[8294,1888,96,48],[6950,1920,80,16],[7046,1920,32,16],[8118,1920,144,16],[7350,1936,32,16],[7542,1936,32,16],[7974,1936,32,16],[8102,1936,144,16],[8310,1936,48,16],[8374,1936,16,32],[7334,1952,64,16],[7478,1952,32,16],[7542,1952,96,16],[7974,1952,96,16],[8102,1952,128,16],[8278,1952,16,16],[8326,1952,32,16],[6950,1936,128,48],[7334,1968,304,16],[7974,1968,80,16],[8102,1968,32,16],[8262,1968,32,16],[8326,1968,48,16],[7142,1984,16,16],[7334,1984,16,16],[8006,1984,32,16],[8102,1984,48,16],[8246,1984,64,16],[6950,1984,48,32],[7382,1984,112,32],[8342,1984,48,32],[7014,2000,16,16],[7046,2000,32,16],[7110,2000,16,16],[7734,2000,32,16],[7846,2000,64,16],[7958,2000,128,16],[8118,2000,64,16],[8198,2000,112,16],[7222,1936,96,96],[7526,1984,96,48],[7702,2016,64,16],[7782,2016,16,16],[7814,2016,80,16],[7942,2016,144,16],[8134,2016,16,16],[8166,2016,112,16],[7398,2016,112,32],[8326,2016,64,32],[7222,2032,16,16],[7686,2032,176,16],[7926,2032,32,16],[7974,2032,96,16],[8166,2032,64,16],[8262,2032,32,16],[6950,2016,128,48],[7526,2032,112,32],[7350,2048,16,16],[7398,2048,96,16],[7686,2048,192,16],[7926,2048,144,16],[8150,2048,64,16],[8230,2048,48,16],[8310,2048,48,16],[7078,2064,16,16],[7686,2064,272,16],[7974,2064,96,16],[8150,2064,128,16],[8310,2064,80,16],[6950,2064,48,32],[7302,2064,16,32],[7014,2080,16,16],[7046,2080,64,16],[7222,2080,16,16],[7446,2080,48,16],[7590,2080,16,16],[7670,2080,32,16],[7750,2080,32,16],[7878,2080,80,16],[8102,2080,16,16],[8166,2080,96,16],[7526,2080,32,32],[6950,2096,96,16],[7062,2096,64,16],[7414,2096,32,16],[7462,2096,16,16],[7926,2096,32,16],[8054,2096,16,16],[8086,2096,32,16],[8150,2096,96,16],[8294,2080,96,48],[7606,2096,16,32],[7670,2096,16,32],[7094,2112,16,16],[7446,2112,80,16],[7542,2112,32,16],[8070,2112,16,16],[8134,2112,96,16],[6950,2112,64,32],[7030,2128,32,16],[7110,2128,16,16],[7446,2128,160,16],[7654,2128,48,16],[8102,2128,112,16],[8262,2128,32,16],[8310,2128,80,16],[7206,2128,80,32],[7990,2128,48,32],[6950,2144,112,16],[7094,2144,32,16],[7446,2144,128,16],[7590,2144,32,16],[8262,2144,64,16],[8342,2144,48,16],[8070,2144,144,32],[6950,2160,176,16],[7206,2160,16,16],[7238,2160,16,16],[7334,2160,16,16],[7446,2160,112,16],[7990,2160,32,16],[7606,2160,16,32],[8246,2160,144,32],[6950,2176,160,16],[7190,2176,32,16],[7238,2176,32,16],[7286,2176,32,16],[8054,2176,160,16],[7958,2112,16,96],[7462,2176,16,32],[7990,2176,16,32],[6950,2192,128,16],[7174,2192,48,16],[7270,2192,64,16],[7350,2192,64,16],[7526,2192,16,16],[8246,2192,32,16],[8310,2192,80,16],[7238,2192,16,32],[8038,2192,192,32],[6950,2208,16,16],[6982,2208,80,16],[7174,2208,32,16],[7286,2208,16,16],[7382,2208,32,16],[7462,2208,32,16],[7606,2208,48,16],[7718,2208,32,16],[7974,2208,32,16],[8262,2208,128,16],[6966,2224,112,16],[7174,2224,16,16],[7478,2224,32,16],[7558,2224,16,16],[7590,2224,80,16],[7958,2224,48,16],[8038,2224,352,16],[6950,2240,160,16],[7190,2240,48,16],[7334,2240,16,16],[7622,2240,80,16],[8022,2240,32,16],[7958,2240,32,32],[8198,2240,144,32],[8358,2240,32,32],[6966,2256,192,16],[7238,2256,32,16],[7318,2256,32,16],[7542,2256,16,16],[7606,2256,144,16],[8006,2256,48,16],[8070,2256,16,16],[6966,2272,16,16],[6998,2272,208,16],[7254,2272,16,16],[7318,2272,16,16],[7366,2272,64,16],[7526,2272,16,16],[7574,2272,176,16],[7958,2272,80,16],[8054,2272,16,16],[8150,2272,64,16],[8230,2272,80,16],[8342,2272,48,32],[6950,2288,192,16],[7174,2288,80,16],[7542,2288,32,16],[7590,2288,64,16],[7670,2288,80,16],[7974,2288,48,16],[8134,2288,32,16],[8214,2288,16,16],[8278,2288,16,16],[7126,2304,144,16],[7382,2304,160,16],[7814,2304,16,16],[7878,2304,208,16],[8102,2304,48,16],[8198,2304,32,16],[8246,2304,16,16],[8326,2304,64,16],[6950,2304,160,32],[7206,2320,80,16],[7318,2320,32,16],[7366,2320,48,16],[7430,2320,144,16],[7814,2320,320,16],[8166,2320,48,16],[8262,2320,128,16],[6950,2336,64,16],[7126,2336,16,16],[7206,2336,400,16],[7814,2336,304,16],[8166,2336,224,16],[7094,2336,16,32],[6950,2352,80,16],[7174,2352,144,16],[7334,2352,272,16],[8070,2352,32,16],[8150,2352,240,16],[7878,2352,176,32],[6950,2368,112,16],[7126,2368,480,16],[8070,2368,16,16],[8134,2368,256,16],[7078,2368,16,32],[6966,2384,96,16],[7158,2384,48,16],[7222,2384,80,16],[7318,2384,272,16],[7798,2384,112,16],[7926,2384,32,16],[7974,2384,48,16],[8038,2384,16,16],[8118,2384,272,16],[6998,2400,144,16],[7222,2400,496,16],[7734,2400,176,16],[7926,2400,96,16],[8086,2400,144,16],[8246,2400,112,16],[6950,2400,32,32],[7014,2416,160,16],[7238,2416,272,16],[7526,2416,32,16],[7574,2416,128,16],[7718,2416,288,16],[8070,2416,256,16],[8358,2416,16,16],[6950,2432,64,16],[7062,2432,144,16],[7254,2432,736,16],[8054,2432,16,16],[8086,2432,192,16],[8326,2432,16,16],[8374,2432,16,16]]) W.WALLS.push(r); /* Harbour Town collision rebuilt from the painting itself (Dave, Dec 1 2026): houses, hedges and gardens block exactly where they are painted, and every painted lane stays open (the old hand boxes sealed the lanes between the houses) */
    spot(7807, 1561, 40, 'Step up to', 'the church door', ['Stone cool, candles lit. The harbour town church keeps the harbour hours.']);
    spot(7339, 1795, 44, 'Sit at', 'the cafe', ['Umbrellas up, coffee out. The whole quay watches the ferry come in.']);
    spot(7468, 1730, 36, 'Look up at', 'the clock tower', ['It chimes for the ferries. Mostly on time.']);
    spot(7771, 1904, 48, 'Toss a coin in', 'the fountain', ['The harbour town fountain. Wishes cost extra.']);
    spot(7512, 2099, 44, 'Browse', 'the market stalls', ['Fruit, flowers, and whatever the boats brought in this morning.']);
    spot(7230, 1790, 46, 'Watch', 'the harbour', ['The ferry comes and goes. The gulls own the rest.']);

    /* PROVENCEBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8960, 2260, 48, 16], [9024, 2260, 16, 16], [8864, 2260, 48, 32], [9264, 2260, 80, 32], [8960, 2276, 16, 16], [8992, 2276, 32, 32], [9264, 2292, 32, 16], [9312, 2292, 112, 16], [9520, 2292, 112, 16], [9888, 2292, 16, 16], [9920, 2292, 64, 16], [8880, 2292, 48, 32], [9312, 2308, 128, 16], [9520, 2308, 128, 16], [8928, 2324, 48, 16], [9360, 2324, 80, 16], [9936, 2308, 64, 48], [9520, 2324, 144, 32], [8928, 2340, 64, 16], [9344, 2340, 96, 16], [9216, 2340, 32, 32], [8928, 2356, 80, 16], [9360, 2356, 80, 16], [9520, 2356, 176, 16], [9712, 2356, 16, 16], [9952, 2356, 48, 32], [8912, 2372, 64, 16], [9376, 2372, 32, 16], [9424, 2372, 16, 16], [9632, 2372, 128, 16], [8592, 2388, 32, 16], [8864, 2388, 80, 16], [8960, 2388, 16, 16], [9648, 2388, 112, 16], [9968, 2388, 32, 16], [9424, 2388, 32, 32], [8672, 2404, 32, 16], [8736, 2404, 16, 16], [8832, 2404, 96, 16], [8944, 2404, 160, 16], [9184, 2404, 32, 16], [9632, 2404, 64, 16], [8592, 2404, 16, 32], [8656, 2420, 112, 16], [8816, 2420, 256, 16], [9648, 2420, 64, 16], [8576, 2436, 32, 16], [8656, 2436, 416, 16], [9632, 2436, 64, 16], [9936, 2404, 64, 64], [9232, 2436, 96, 32], [8576, 2452, 240, 16], [8864, 2452, 208, 16], [9648, 2452, 64, 16], [8592, 2468, 80, 16], [8784, 2468, 16, 16], [8992, 2468, 16, 16], [9024, 2468, 48, 16], [9248, 2468, 16, 16], [9936, 2468, 48, 16], [9648, 2468, 112, 32], [9808, 2516, 112, 32], [9936, 2532, 64, 16], [9760, 2548, 48, 16], [9472, 2564, 16, 16], [9712, 2564, 96, 16], [9888, 2548, 48, 48], [9952, 2548, 48, 48], [9648, 2580, 32, 16], [9696, 2580, 144, 16], [9072, 2596, 32, 16], [9648, 2596, 192, 16], [9888, 2596, 112, 16], [9696, 2612, 32, 16], [9744, 2612, 32, 16], [8624, 2580, 48, 64], [9040, 2612, 144, 32], [9248, 2612, 160, 32], [9552, 2612, 128, 32], [9872, 2612, 48, 32], [9696, 2628, 16, 16], [9936, 2612, 64, 48], [8608, 2644, 64, 16], [9040, 2644, 32, 16], [9088, 2644, 16, 16], [9664, 2644, 32, 16], [9872, 2644, 16, 16], [8560, 2660, 64, 16], [8656, 2660, 16, 16], [9776, 2660, 16, 16], [9840, 2660, 48, 16], [9920, 2660, 64, 16], [9216, 2644, 32, 48], [9760, 2676, 128, 16], [9520, 2660, 32, 48], [8560, 2676, 48, 32], [9936, 2676, 64, 32], [8736, 2692, 32, 16], [8784, 2692, 16, 16], [9776, 2692, 144, 16], [9408, 2660, 32, 64], [9200, 2692, 48, 32], [8560, 2708, 16, 16], [8592, 2708, 16, 16], [9792, 2708, 128, 16], [8752, 2708, 80, 32], [9952, 2708, 48, 32], [8576, 2724, 32, 16], [9792, 2724, 80, 16], [9888, 2724, 32, 16]]) W.WALLS.push(r);
    spot(9482, 2510, 46, 'Browse', 'the market stalls', ['Lavender honey, cheese, and bread still warm from the oven.']);
    spot(9215, 2524, 40, 'Sit at', 'the cafe terrace', ['Coffee under the wisteria. The square does its slow morning turn.']);
    spot(9251, 2404, 36, 'Step up to', 'the village church', ['Cool stone and candle wax. The bell marks the hours over the lavender.']);
    spot(8848, 2644, 48, 'Smell', 'the lavender', ['Whole fields of it, humming with bees. Provence in one breath.']);

    /* ITALYBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10848, 2480, 32, 16], [10896, 2480, 64, 16], [11376, 2480, 160, 16], [11600, 2480, 48, 16], [11696, 2480, 48, 16], [11760, 2480, 80, 16], [11856, 2480, 48, 16], [10832, 2496, 128, 16], [11008, 2496, 32, 16], [11360, 2496, 176, 16], [11552, 2496, 48, 16], [11616, 2496, 32, 16], [11680, 2496, 16, 16], [11712, 2496, 96, 16], [11824, 2496, 64, 16], [11904, 2496, 16, 16], [10832, 2512, 80, 16], [10928, 2512, 32, 16], [10992, 2512, 48, 16], [11104, 2512, 16, 16], [11344, 2512, 32, 16], [11456, 2512, 32, 16], [11504, 2512, 48, 16], [11568, 2512, 32, 16], [11632, 2512, 48, 16], [11712, 2512, 64, 16], [11792, 2512, 32, 16], [11840, 2512, 16, 16], [11872, 2512, 48, 32], [10944, 2528, 48, 16], [11024, 2528, 48, 16], [11104, 2528, 32, 16], [11520, 2528, 32, 16], [11632, 2528, 144, 16], [11792, 2528, 48, 16], [11360, 2528, 16, 32], [10928, 2544, 192, 16], [11296, 2544, 32, 16], [11744, 2544, 64, 16], [11856, 2544, 64, 16], [10688, 2560, 32, 16], [10896, 2560, 32, 16], [11088, 2560, 32, 16], [11280, 2560, 32, 16], [11360, 2560, 32, 16], [11712, 2560, 96, 16], [11840, 2560, 48, 16], [10880, 2576, 48, 16], [11248, 2576, 48, 16], [11456, 2576, 32, 16], [11600, 2576, 16, 16], [11712, 2576, 48, 16], [11792, 2576, 48, 16], [11856, 2576, 16, 16], [10688, 2576, 96, 32], [10928, 2592, 16, 16], [11456, 2592, 176, 16], [11808, 2592, 16, 16], [10848, 2592, 32, 32], [10912, 2608, 48, 16], [11472, 2608, 16, 16], [11504, 2608, 16, 16], [11536, 2608, 96, 16], [11248, 2592, 32, 48], [11072, 2608, 16, 32], [10640, 2624, 32, 16], [10928, 2624, 16, 16], [11456, 2720, 32, 32], [11584, 2752, 16, 32], [11376, 2752, 32, 48], [11696, 2768, 32, 32], [10944, 2832, 32, 32], [11888, 2832, 32, 32], [10496, 2848, 32, 16], [10688, 2848, 16, 16], [11472, 2848, 16, 16], [11504, 2848, 32, 16], [11776, 2848, 32, 16], [10512, 2864, 16, 16], [10672, 2864, 16, 16], [10704, 2864, 16, 16], [10944, 2864, 48, 16], [11456, 2864, 80, 16], [11776, 2864, 16, 16], [11856, 2864, 48, 16], [10864, 2864, 32, 32], [10512, 2880, 144, 16], [10672, 2880, 80, 16], [10784, 2880, 16, 16], [10944, 2880, 64, 16], [11024, 2880, 112, 16], [11264, 2880, 64, 16], [11360, 2880, 16, 16], [11392, 2880, 32, 16], [11456, 2880, 16, 16], [11616, 2880, 144, 16], [11808, 2880, 96, 16], [10512, 2896, 48, 16], [10576, 2896, 16, 16], [10624, 2896, 256, 16], [10928, 2896, 208, 16], [11264, 2896, 48, 16], [11328, 2896, 144, 16], [11488, 2896, 192, 16], [10496, 2912, 64, 16], [10784, 2912, 96, 16], [10928, 2912, 96, 16], [11376, 2912, 96, 16], [11568, 2912, 32, 16], [11488, 2912, 64, 32], [10528, 2928, 32, 16], [10800, 2928, 64, 16], [10960, 2928, 16, 16], [11440, 2928, 32, 16], [11440, 2944, 16, 16]]) W.WALLS.push(r);
    spot(11222, 2708, 48, 'Toss a coin in', 'the fountain', ['The piazza fountain. Every coin goes to the wheat harvest feast.']);
    spot(11394, 2660, 36, 'Step up to', 'the church door', ['The campanile shadows the piazza by evening.']);
    spot(10998, 2624, 40, 'Look at', 'the villa', ['Arches, cypresses, and a table set for twelve.']);
    spot(11200, 2892, 40, 'Cross', 'the stone bridge', ['The river runs cold off the hills.']);
    spot(10595, 2552, 44, 'Walk', 'the vineyard rows', ['Sangiovese on the vine, dust on your shoes.']);

    /* PARISBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[7200, 2572, 32, 16], [7296, 2572, 32, 16], [7200, 2588, 128, 80], [7200, 2668, 32, 16], [7280, 2668, 48, 16], [8144, 2940, 16, 16], [7568, 2956, 48, 16], [7680, 2956, 48, 16], [7872, 2956, 80, 16], [8144, 2956, 32, 16], [8192, 2956, 16, 16], [8272, 2956, 32, 16], [8480, 2956, 80, 16], [7120, 2956, 32, 32], [7264, 2956, 32, 32], [7440, 2956, 64, 32], [7760, 2956, 48, 32], [8352, 2956, 48, 32], [7168, 2972, 16, 16], [7568, 2972, 64, 16], [7664, 2972, 64, 16], [7888, 2972, 64, 16], [8144, 2972, 48, 16], [8256, 2972, 48, 16], [8496, 2972, 64, 16], [7984, 2956, 16, 48], [7120, 2988, 80, 16], [7552, 2988, 96, 16], [7664, 2988, 144, 16], [7872, 2988, 96, 16], [8144, 2988, 64, 16], [8240, 2988, 80, 16], [8336, 2988, 96, 16], [8480, 2988, 80, 16], [7248, 2988, 64, 32], [7440, 2988, 80, 32], [7120, 3004, 96, 16], [7552, 3004, 272, 16], [7872, 3004, 128, 16], [8144, 3004, 80, 16], [8240, 3004, 208, 16], [8464, 3004, 96, 16]]) W.WALLS.push(r);
    spot(8034, 2766, 48, 'Toss a coin in', 'the roundabout fountain', ['The fountain at the heart of Paris. Every coin goes to the street musicians.']);
    spot(7905, 2838, 40, 'Sit at', 'Café Lumière', ['A table on the terrace. Someone is already arguing about the weather.']);
    spot(7602, 2856, 36, 'Rest at', 'the garden fountain', ['A quiet garden between the boulevards. The fountain keeps its own time.']);
    spot(8034, 2960, 36, 'Cross', 'the Seine bridge', ['The Seine runs green and gold under the bridges.']);

    /* LONDONBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8856, 1780, 80, 32], [9352, 1780, 288, 32], [8648, 1812, 32, 16], [8856, 1812, 32, 16], [8904, 1812, 16, 16], [9352, 1812, 192, 16], [9560, 1812, 80, 16], [8648, 1828, 112, 16], [8776, 1828, 64, 16], [8856, 1828, 48, 16], [9352, 1828, 16, 16], [9416, 1828, 224, 16], [8696, 1844, 144, 16], [9416, 1844, 96, 16], [9528, 1844, 112, 16], [9704, 1780, 48, 96], [9336, 1844, 32, 32], [9592, 1860, 48, 32], [9720, 1876, 32, 16], [9336, 1876, 48, 32], [8504, 1892, 32, 16], [9608, 1892, 144, 16], [8456, 1908, 80, 16], [9352, 1908, 32, 16], [8648, 1908, 32, 32], [8456, 1924, 32, 16], [8520, 1924, 16, 16], [9592, 1908, 160, 48], [9336, 1924, 48, 48], [9592, 1956, 144, 16], [9480, 2084, 48, 16], [9496, 2100, 16, 16], [8760, 2196, 96, 16], [8920, 2196, 32, 16], [8968, 2196, 16, 16], [9048, 2196, 16, 16], [9080, 2196, 16, 16], [9272, 2196, 16, 16], [9352, 2196, 16, 16], [9400, 2196, 32, 16], [9512, 2196, 16, 16], [9576, 2196, 48, 16], [9640, 2196, 16, 16], [9672, 2196, 48, 16], [8440, 2212, 688, 16], [9272, 2212, 608, 48], [8440, 2228, 672, 32]]) W.WALLS.push(r);
    spot(9500, 1896, 36, 'Rest at', 'the park pond', ['Ducks, willows, and nowhere to be. The park keeps London calm.']);
    spot(9670, 1863, 30, 'Look at', 'the rotunda', ['A little temple for band concerts that never quite happen.']);
    spot(9228, 2180, 36, 'Cross', 'the Thames bridge', ['The Thames runs grey and green under the bridge.']);
    spot(8700, 2170, 40, 'Stroll along', 'the Thames embankment', ['Lamps, stone, and the river going about its business.']);

    /* DUTCHBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[7216, 768, 32, 16], [7296, 768, 144, 48], [8032, 768, 160, 48], [7232, 784, 48, 32], [7648, 800, 16, 16], [7968, 768, 16, 64], [7216, 816, 224, 16], [7648, 816, 112, 16], [7776, 816, 80, 16], [7872, 816, 80, 16], [8048, 816, 160, 16], [8352, 768, 32, 80], [8448, 816, 128, 32], [7232, 832, 32, 16], [7632, 832, 352, 16], [8032, 832, 176, 16], [7584, 768, 32, 96], [7296, 832, 144, 32], [7648, 848, 336, 16], [8032, 848, 208, 16], [8272, 848, 112, 16], [8432, 848, 144, 16], [7216, 848, 48, 32], [7312, 864, 16, 16], [7344, 864, 64, 16], [7424, 864, 16, 16], [7664, 864, 16, 16], [7696, 864, 16, 16], [7728, 864, 80, 16], [7824, 864, 80, 16], [7920, 864, 16, 16], [8048, 864, 32, 16], [8096, 864, 144, 16], [8272, 864, 96, 16], [8448, 864, 16, 16], [7200, 880, 64, 16], [7232, 896, 16, 16], [7344, 912, 64, 16], [7440, 912, 16, 16], [7488, 912, 16, 16], [7536, 912, 48, 16], [7664, 912, 32, 16], [7712, 912, 16, 16], [7776, 912, 16, 16], [7840, 912, 16, 16], [7872, 912, 48, 16], [7952, 912, 16, 16], [8128, 912, 32, 16], [8176, 912, 32, 16], [8352, 912, 16, 16], [8448, 912, 48, 16], [8560, 912, 16, 16], [7280, 912, 32, 32], [8048, 912, 32, 32], [7328, 928, 48, 16], [7392, 928, 80, 16], [7504, 928, 16, 16], [7584, 928, 32, 16], [7648, 928, 32, 16], [7696, 928, 16, 16], [7920, 928, 16, 16], [7952, 928, 32, 16], [8144, 928, 80, 16], [8288, 928, 16, 16], [8336, 928, 16, 16], [8368, 928, 16, 16], [8496, 928, 80, 16], [7200, 896, 16, 64], [7344, 944, 32, 16], [7392, 944, 32, 16], [7440, 944, 16, 16], [7472, 944, 48, 16], [7600, 944, 16, 16], [7920, 944, 64, 16], [8160, 944, 16, 16], [8192, 944, 16, 16], [8224, 944, 160, 16], [8512, 944, 32, 16], [8560, 944, 16, 16], [7648, 944, 64, 32], [7488, 960, 48, 16], [7904, 960, 64, 16], [8160, 960, 48, 16], [8224, 960, 48, 16], [8512, 960, 64, 16], [8432, 928, 32, 64], [7424, 960, 32, 32], [7584, 960, 32, 32], [7504, 976, 16, 16], [7648, 976, 32, 16], [8176, 976, 32, 16], [8544, 976, 32, 16], [7904, 976, 32, 32], [7296, 1088, 64, 16], [7376, 1088, 32, 16], [7424, 1088, 32, 16], [7664, 1088, 96, 16], [7776, 1088, 112, 16], [8112, 1088, 48, 16], [8448, 1088, 48, 32], [7200, 1104, 16, 16], [7264, 1104, 64, 16], [7360, 1104, 48, 16], [7424, 1104, 64, 16], [7664, 1104, 32, 16], [7712, 1104, 16, 16], [7744, 1104, 16, 16], [7792, 1104, 16, 16], [7840, 1104, 64, 16], [7936, 1104, 32, 16], [8128, 1104, 32, 16], [8176, 1104, 16, 16], [7232, 1120, 112, 16], [7360, 1120, 128, 16], [7632, 1120, 256, 16], [7920, 1120, 64, 16], [7584, 1120, 32, 32], [7200, 1136, 112, 16], [7328, 1136, 144, 16], [7888, 1136, 64, 16], [7968, 1136, 16, 16], [8448, 1120, 128, 48], [7648, 1136, 208, 32], [7200, 1152, 32, 16], [7248, 1152, 144, 16], [7408, 1152, 64, 16], [7904, 1152, 96, 16], [7568, 1152, 48, 32], [8384, 1152, 16, 32], [7248, 1168, 80, 16], [7344, 1168, 128, 16], [7664, 1168, 112, 16], [7792, 1168, 64, 16], [7952, 1168, 48, 16], [7248, 1184, 144, 16], [7408, 1184, 64, 16], [7584, 1184, 32, 16], [7648, 1184, 80, 16], [7744, 1184, 112, 16], [7968, 1184, 32, 16], [8064, 1168, 304, 48], [7216, 1200, 16, 16], [7248, 1200, 368, 16], [7216, 1216, 400, 16], [8048, 1216, 352, 16], [7664, 1200, 336, 48], [7232, 1232, 384, 16], [8064, 1232, 96, 16], [8176, 1232, 32, 16], [8224, 1232, 96, 16], [8352, 1232, 16, 16]]) W.WALLS.push(r);
    spot(7756, 978, 36, 'Cross', 'the canal bridge', ['Stone bridges every few streets. The canals run the town.']);
    spot(7536, 828, 44, 'Wander', 'the tulip fields', ['Red, pink and gold, row on row. The whole north of town is flowers.']);
    spot(7536, 1118, 40, 'Watch', 'the cows', ['Cows in the pasture, entirely unbothered by geography.']);

    /* BERLINBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[11680, 1248, 304, 16], [12512, 1248, 80, 16], [11456, 1248, 128, 32], [11680, 1264, 320, 16], [12016, 1264, 64, 16], [12464, 1264, 96, 16], [11712, 1280, 112, 16], [11920, 1280, 16, 16], [11968, 1280, 336, 16], [12400, 1280, 160, 16], [12688, 1280, 16, 16], [11456, 1280, 112, 32], [11856, 1280, 32, 32], [11968, 1296, 16, 16], [12048, 1296, 128, 16], [12208, 1296, 16, 16], [12240, 1296, 64, 16], [12384, 1296, 128, 16], [12720, 1296, 16, 32], [12848, 1296, 48, 32], [11472, 1312, 80, 16], [12096, 1312, 64, 16], [12176, 1312, 48, 16], [12256, 1312, 48, 16], [12384, 1312, 32, 16], [12688, 1312, 16, 16], [12176, 1328, 128, 16], [12192, 1344, 112, 32], [12672, 1520, 48, 16], [12224, 1520, 32, 32], [12400, 1536, 384, 16], [12384, 1552, 96, 16], [12496, 1552, 304, 16], [12032, 1552, 32, 32], [12384, 1568, 112, 16], [12528, 1568, 16, 16], [12560, 1568, 144, 16], [12768, 1568, 32, 16], [12048, 1584, 32, 16], [12272, 1584, 16, 16], [12384, 1584, 96, 16], [12512, 1584, 176, 16], [12864, 1552, 32, 64], [12032, 1600, 48, 16], [12384, 1600, 64, 16], [12592, 1600, 112, 16], [12768, 1600, 32, 16], [12256, 1600, 48, 32], [12048, 1616, 48, 16], [12384, 1616, 48, 16], [12752, 1616, 48, 16], [12624, 1616, 80, 32], [12448, 1632, 64, 16], [12736, 1632, 64, 16], [12432, 1648, 96, 16], [12624, 1648, 32, 16], [12688, 1648, 112, 16], [12432, 1664, 128, 16], [12656, 1664, 80, 16], [12752, 1664, 48, 16], [11824, 1680, 48, 16], [11904, 1680, 32, 16], [12624, 1680, 176, 16], [12384, 1632, 32, 80], [12432, 1680, 144, 32], [12864, 1680, 32, 32], [11824, 1696, 112, 16], [12608, 1696, 192, 16], [11840, 1712, 80, 16], [12384, 1712, 48, 16], [12448, 1712, 352, 16]]) W.WALLS.push(r);
    spot(11736, 1368, 40, 'Look at', 'the cathedral', ['Twin towers and a green dome. Berlin keeps its grandeur.']);
    spot(12176, 1588, 44, 'Rest in', 'the park', ['Lawns, paths, and a little rotunda for string quartets.']);
    spot(11556, 1488, 40, 'Walk', 'the grand boulevard', ['Wide enough for a parade, and it has seen a few.']);

    /* VENICEBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[13952, 1968, 192, 16], [13216, 1968, 192, 32], [13744, 1968, 80, 32], [14272, 1968, 64, 32], [13952, 1984, 208, 16], [12976, 1968, 96, 48], [13344, 2000, 64, 16], [13968, 2000, 16, 16], [14080, 2000, 80, 16], [14288, 2000, 48, 32], [12992, 2016, 80, 32], [13360, 2016, 48, 32], [14080, 2016, 64, 48], [12992, 2048, 32, 16], [13040, 2048, 32, 16], [13360, 2048, 32, 16], [13872, 2080, 16, 32], [13680, 2096, 160, 16], [13600, 2112, 240, 16], [13872, 2112, 48, 32], [13360, 2128, 80, 16], [13600, 2128, 64, 16], [12896, 2112, 96, 48], [14208, 2128, 128, 32], [13200, 2144, 240, 16], [13600, 2144, 48, 16], [13136, 2160, 288, 16], [14224, 2160, 112, 16], [13152, 2176, 64, 16], [13344, 2176, 96, 16], [14240, 2176, 96, 16], [13152, 2192, 48, 16], [13344, 2192, 112, 48], [14304, 2192, 32, 48], [13360, 2240, 96, 32], [13408, 2272, 16, 16], [12896, 2304, 64, 16], [14272, 2304, 64, 16], [14192, 2320, 144, 16], [13296, 2320, 160, 48], [14176, 2336, 160, 32], [13712, 2352, 128, 16], [12896, 2320, 144, 64], [13600, 2368, 320, 16], [14208, 2368, 16, 16], [14272, 2368, 64, 32], [12912, 2384, 32, 16], [12976, 2384, 32, 16], [13024, 2384, 16, 16], [13584, 2384, 176, 16], [12976, 2400, 48, 16], [13600, 2400, 112, 16], [14304, 2400, 32, 16], [13840, 2384, 80, 48], [13840, 2432, 64, 16]]) W.WALLS.push(r);
    spot(13976, 2148, 44, 'Look up at', 'the campanile', ['Brick tower over the campo. The bells mark the hours over the canals.']);
    spot(13496, 2158, 36, 'Cross', 'the canal bridge', ['One of a dozen little bridges. The gondolas pass underneath.']);

    /* BARCELONABAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[7136, 3040, 32, 32], [8112, 3040, 64, 32], [7504, 3056, 32, 16], [8144, 3072, 16, 16], [7312, 3136, 16, 16], [7264, 3152, 80, 16], [8160, 3152, 32, 16], [7232, 3168, 32, 16], [7280, 3168, 16, 16], [7328, 3168, 16, 16], [7488, 3168, 32, 16], [7936, 3168, 48, 16], [7232, 3184, 128, 16], [7488, 3184, 48, 16], [7920, 3184, 80, 16], [8544, 3184, 32, 32], [7264, 3200, 16, 16], [7312, 3200, 16, 16], [7344, 3200, 16, 16], [7504, 3200, 16, 16], [7920, 3200, 48, 16], [8464, 3200, 32, 32], [8304, 3200, 32, 48], [8304, 3248, 16, 16], [8320, 3264, 16, 16], [8320, 3280, 48, 16], [8432, 3280, 16, 32], [8336, 3296, 32, 16], [7136, 3488, 80, 16], [7408, 3488, 96, 16], [7520, 3488, 32, 16], [8544, 3488, 32, 16], [7136, 3504, 1056, 16], [8288, 3504, 288, 16]]) W.WALLS.push(r);
    spot(7856, 3470, 40, 'Stroll', 'the palm boulevard', ['Palms in a row, the sea at the end of the street.']);
    spot(8236, 3500, 44, 'Walk', 'the beach', ['City beach. Warm sand, warmer water.']);

    /* GREEKBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[13280, 768, 32, 16], [13376, 768, 32, 16], [13424, 768, 16, 16], [13856, 768, 32, 16], [13264, 784, 16, 16], [13376, 784, 64, 16], [13856, 784, 48, 16], [13296, 784, 48, 32], [13232, 800, 48, 16], [13744, 800, 48, 16], [13232, 816, 32, 16], [13072, 816, 48, 32], [13712, 832, 32, 16], [13024, 848, 48, 16], [13408, 848, 48, 16], [13296, 848, 16, 32], [13008, 864, 48, 16], [13392, 864, 80, 16], [13776, 864, 16, 16], [13008, 880, 16, 16], [13168, 880, 80, 32], [12928, 912, 32, 16], [13040, 912, 80, 16], [13360, 912, 16, 16], [13488, 912, 16, 16], [12928, 928, 16, 16], [13056, 928, 64, 16], [13424, 960, 32, 16], [13792, 960, 48, 16], [13040, 976, 48, 32], [13344, 1008, 48, 16], [13744, 1008, 80, 32], [13344, 1024, 80, 16], [14016, 1024, 16, 16], [13136, 1024, 48, 32], [14048, 1040, 32, 16], [13024, 1072, 16, 16], [14080, 1072, 16, 16], [13136, 1072, 16, 32], [13408, 1088, 16, 32], [13856, 1152, 16, 16], [13536, 1168, 112, 16], [13856, 1168, 80, 16], [12896, 1184, 448, 16], [13392, 1184, 16, 16], [13424, 1184, 224, 16], [13856, 1184, 176, 16], [14112, 1184, 48, 16], [14304, 1184, 32, 16], [12896, 1200, 768, 16], [13840, 1200, 192, 16], [14112, 1200, 224, 48], [12896, 1216, 1136, 32]]) W.WALLS.push(r);
    spot(13876, 1028, 36, 'Step up to', 'the blue dome church', ['White walls, blue dome, and the whole Aegean below.']);
    spot(14076, 1218, 40, 'Watch', 'the harbour', ['Fishing boats in a stone harbour, nets drying in the sun.']);
    spot(13096, 1068, 40, 'Wander', 'the olive grove', ['Old olives and dry grass. The shade is earned.']);

    /* ALPSBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10464, 768, 32, 16], [11136, 768, 32, 16], [10448, 784, 80, 16], [10672, 784, 32, 16], [10992, 784, 32, 16], [11056, 784, 32, 16], [11104, 784, 64, 16], [11200, 784, 16, 16], [10624, 784, 32, 32], [10240, 800, 32, 16], [10288, 800, 32, 16], [10480, 800, 48, 16], [10672, 800, 48, 16], [10992, 800, 48, 16], [11056, 800, 112, 16], [11184, 800, 80, 16], [10448, 800, 16, 32], [10480, 816, 16, 16], [10992, 816, 16, 16], [11024, 816, 144, 16], [11200, 816, 48, 16], [10240, 816, 80, 32], [10448, 832, 48, 16], [10896, 832, 32, 16], [11024, 832, 80, 16], [11120, 832, 32, 16], [10384, 800, 32, 64], [10960, 832, 32, 32], [10432, 848, 48, 16], [10896, 848, 16, 16], [11024, 848, 48, 16], [10432, 864, 32, 16], [11104, 864, 32, 32], [10032, 880, 32, 16], [10608, 880, 48, 16], [10032, 896, 16, 16], [10080, 896, 32, 16], [10208, 896, 32, 16], [10576, 896, 112, 16], [10032, 912, 32, 16], [10080, 912, 48, 16], [10208, 912, 64, 16], [10560, 912, 144, 16], [10144, 896, 32, 48], [10800, 912, 32, 32], [10032, 928, 96, 16], [10192, 928, 80, 16], [10576, 928, 112, 16], [10352, 928, 64, 32], [10096, 944, 128, 16], [10592, 944, 80, 16], [11024, 944, 80, 16], [10048, 944, 16, 32], [10080, 960, 96, 16], [10192, 960, 16, 16], [10496, 960, 32, 16], [11008, 960, 112, 16], [10032, 976, 128, 16], [10464, 976, 96, 16], [11008, 976, 96, 16], [10032, 992, 48, 16], [10096, 992, 48, 16], [10448, 992, 128, 16], [11056, 992, 16, 16], [10080, 1008, 32, 16], [10448, 1008, 112, 16], [10032, 1008, 32, 32], [10080, 1024, 16, 16], [10336, 1024, 48, 16], [10464, 1024, 80, 16], [10912, 1024, 80, 16], [10032, 1040, 48, 16], [10896, 1040, 96, 16], [10304, 1040, 112, 32], [10032, 1056, 16, 16], [10064, 1056, 32, 16], [10912, 1056, 64, 16], [10352, 1072, 48, 16], [11040, 1072, 32, 16], [10048, 1072, 48, 32], [11168, 1072, 48, 32], [11024, 1088, 64, 32], [10544, 1104, 96, 16], [10832, 1104, 80, 16], [10400, 1120, 64, 32], [10512, 1120, 144, 32], [10784, 1120, 160, 32], [10192, 1136, 32, 32], [10528, 1152, 128, 16], [10800, 1152, 128, 16], [10192, 1168, 16, 16], [10224, 1168, 16, 16], [10256, 1168, 16, 16], [10560, 1168, 16, 16], [10592, 1168, 32, 16], [10864, 1168, 32, 16], [10208, 1184, 16, 16], [10240, 1184, 48, 16], [11024, 1184, 16, 16], [10032, 1200, 16, 16], [10224, 1200, 16, 16], [10256, 1200, 32, 16], [10960, 1200, 32, 16], [11008, 1200, 48, 16], [10016, 1216, 48, 16], [10240, 1216, 32, 16], [10944, 1216, 48, 16], [11008, 1216, 80, 16], [10032, 1232, 32, 16], [10944, 1232, 32, 16], [10992, 1232, 96, 16]]) W.WALLS.push(r);
    spot(11166, 888, 36, 'Step up to', 'the mountain church', ['A stone church over a snowy village. The bell carries for miles.']);
    spot(10736, 1008, 44, 'Stroll', 'the snowy village', ['Chalets, woodsmoke, and paths packed down by boots.']);
    spot(11396, 1068, 40, 'Walk on', 'the frozen lake', ['Frozen hard enough to walk on. Mostly.']);

    /* STATIONBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[7760, 288, 64, 16], [8448, 288, 32, 16], [8512, 288, 64, 16], [8448, 304, 128, 16], [7888, 288, 272, 48], [7744, 304, 80, 32], [8448, 320, 16, 16], [8496, 320, 80, 16], [7136, 288, 320, 64], [7664, 336, 576, 16], [8288, 336, 80, 16], [8432, 336, 144, 16], [7136, 352, 64, 16], [7248, 352, 112, 16], [7392, 352, 32, 16], [7664, 352, 432, 16], [8112, 352, 128, 16], [8288, 352, 48, 16], [8352, 352, 16, 16], [8448, 352, 32, 16], [8528, 352, 48, 16], [7696, 368, 96, 16], [7840, 368, 32, 16], [7968, 368, 48, 16], [7808, 464, 96, 16], [7776, 480, 160, 16], [7712, 496, 304, 16], [7696, 512, 80, 32], [7936, 512, 80, 32], [7424, 528, 144, 16], [8144, 528, 128, 16], [8368, 528, 16, 16], [7424, 544, 128, 16], [8144, 544, 352, 16], [8544, 544, 32, 16], [7136, 544, 224, 32], [8128, 560, 16, 16], [8208, 560, 160, 16], [8384, 560, 192, 16], [7568, 544, 32, 48], [8272, 576, 48, 16], [7152, 576, 208, 32], [7488, 576, 32, 32], [8352, 576, 208, 32], [8288, 592, 16, 16], [8032, 688, 80, 16], [7136, 704, 80, 16], [7248, 704, 32, 16], [7408, 704, 96, 16], [7712, 704, 448, 16], [8272, 704, 112, 16], [8448, 704, 16, 16], [7136, 720, 144, 16], [7408, 720, 16, 16], [7440, 720, 64, 16], [7664, 720, 192, 16], [7872, 720, 304, 16], [8192, 720, 96, 16], [8304, 720, 272, 16], [7136, 736, 128, 16], [7712, 736, 128, 16], [7888, 736, 16, 16], [7920, 736, 96, 16], [8144, 736, 128, 16], [8320, 736, 16, 16], [7328, 736, 48, 32], [7664, 736, 32, 32], [8352, 736, 224, 32], [7136, 752, 112, 16], [7952, 752, 64, 16], [8144, 752, 112, 16]]) W.WALLS.push(r);
    spot(7566, 470, 44, 'Wait on', 'the platform', ['Trains for everywhere, eventually. The board says so.']);

    /* PINEFORESTBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8720, 288, 64, 16], [8816, 288, 32, 16], [8896, 288, 128, 16], [9120, 288, 32, 16], [9184, 288, 160, 16], [9360, 288, 656, 16], [8576, 288, 80, 32], [8736, 304, 112, 16], [8880, 304, 16, 16], [8912, 304, 128, 16], [9104, 304, 176, 16], [9360, 304, 64, 16], [9440, 304, 144, 16], [9616, 304, 320, 16], [9296, 304, 48, 32], [8576, 320, 16, 16], [8624, 320, 32, 16], [8736, 320, 96, 16], [8880, 320, 80, 16], [8976, 320, 16, 16], [9008, 320, 64, 16], [9104, 320, 160, 16], [9360, 320, 144, 16], [9536, 320, 16, 16], [9568, 320, 352, 16], [9952, 304, 64, 48], [8592, 336, 80, 16], [8736, 336, 64, 16], [8880, 336, 16, 16], [8912, 336, 48, 16], [8976, 336, 96, 16], [9120, 336, 32, 16], [9168, 336, 240, 16], [9424, 336, 32, 16], [9568, 336, 240, 16], [9856, 336, 80, 32], [8592, 352, 96, 16], [8736, 352, 80, 16], [8896, 352, 32, 16], [8944, 352, 64, 16], [9024, 352, 64, 16], [9120, 352, 160, 16], [9568, 352, 64, 16], [9760, 352, 48, 16], [9952, 352, 32, 16], [10000, 352, 16, 16], [9296, 352, 128, 32], [9648, 352, 64, 32], [8592, 368, 112, 16], [8768, 368, 48, 16], [8896, 368, 48, 16], [8976, 368, 16, 16], [9008, 368, 80, 16], [9136, 368, 16, 16], [9168, 368, 48, 16], [9232, 368, 48, 16], [9584, 368, 16, 16], [9744, 368, 80, 16], [9856, 368, 160, 16], [8576, 384, 112, 16], [8784, 384, 16, 16], [8928, 384, 48, 16], [8992, 384, 96, 16], [9120, 384, 80, 16], [9328, 384, 80, 16], [9664, 384, 352, 16], [9232, 384, 64, 32], [8944, 400, 48, 16], [9008, 400, 16, 16], [9040, 400, 48, 16], [9120, 400, 32, 16], [9168, 400, 48, 16], [9312, 400, 96, 16], [9680, 400, 96, 16], [9792, 400, 48, 16], [9856, 400, 80, 16], [9968, 400, 48, 16], [8576, 400, 128, 32], [8752, 416, 32, 16], [8944, 416, 64, 16], [9024, 416, 80, 16], [9216, 416, 112, 16], [9344, 416, 80, 16], [9664, 416, 80, 16], [9872, 416, 96, 16], [9760, 416, 80, 32], [8672, 432, 32, 16], [8720, 432, 80, 16], [8928, 432, 64, 16], [9008, 432, 96, 16], [9264, 432, 160, 16], [9632, 432, 112, 16], [9856, 432, 32, 16], [9904, 432, 64, 16], [8576, 432, 64, 32], [8672, 448, 64, 16], [8752, 448, 64, 16], [8944, 448, 64, 16], [9040, 448, 96, 16], [9280, 448, 144, 16], [9600, 448, 176, 16], [9792, 448, 64, 16], [9936, 448, 16, 16], [8576, 464, 80, 16], [8688, 464, 112, 16], [8928, 464, 80, 16], [9040, 464, 112, 16], [9280, 464, 48, 16], [9360, 464, 48, 16], [9584, 464, 48, 16], [9648, 464, 128, 16], [9792, 464, 96, 16], [8576, 480, 192, 16], [9584, 480, 96, 16], [9728, 480, 176, 16], [8880, 480, 144, 32], [9072, 480, 128, 32], [9296, 480, 128, 32], [8720, 496, 32, 16], [9600, 496, 64, 16], [9744, 496, 96, 16], [9856, 496, 32, 16], [8672, 576, 32, 16], [8656, 592, 80, 16], [8816, 592, 64, 16], [8912, 592, 336, 16], [9408, 592, 128, 16], [9552, 592, 224, 16], [9856, 592, 80, 32], [8672, 608, 64, 16], [8816, 608, 192, 16], [9024, 608, 16, 16], [9072, 608, 176, 16], [9408, 608, 192, 16], [9616, 608, 160, 16], [9984, 592, 32, 48], [8576, 624, 48, 16], [8656, 624, 16, 16], [8832, 624, 112, 16], [8976, 624, 32, 16], [9072, 624, 128, 16], [9216, 624, 32, 16], [9424, 624, 512, 16], [8688, 624, 48, 32], [8576, 640, 16, 16], [8608, 640, 64, 16], [8864, 640, 80, 16], [8976, 640, 48, 16], [9072, 640, 96, 16], [9184, 640, 64, 16], [9472, 640, 544, 16], [8592, 656, 64, 16], [8672, 656, 64, 16], [8768, 656, 32, 16], [8864, 656, 64, 16], [8960, 656, 16, 16], [8992, 656, 48, 16], [9056, 656, 272, 16], [9472, 656, 304, 16], [9808, 656, 32, 16], [9856, 656, 160, 16], [8768, 672, 48, 16], [8880, 672, 16, 16], [8912, 672, 256, 16], [9184, 672, 112, 16], [9312, 672, 32, 16], [9376, 672, 16, 16], [9472, 672, 208, 16], [9696, 672, 64, 16], [9824, 672, 192, 16], [8608, 672, 48, 32], [8672, 672, 80, 32], [8768, 688, 64, 16], [8928, 688, 48, 16], [8992, 688, 176, 16], [9200, 688, 208, 16], [9520, 688, 48, 16], [9584, 688, 176, 16], [9840, 688, 48, 16], [9904, 688, 112, 16], [8624, 704, 48, 16], [8688, 704, 80, 16], [8784, 704, 64, 16], [8928, 704, 144, 16], [9120, 704, 64, 16], [9200, 704, 64, 16], [9296, 704, 128, 16], [9536, 704, 128, 16], [9696, 704, 80, 16], [9920, 704, 16, 16], [9952, 704, 64, 16], [8608, 720, 176, 16], [8800, 720, 80, 16], [8928, 720, 32, 16], [9136, 720, 48, 16], [9296, 720, 64, 16], [9376, 720, 80, 16], [9568, 720, 96, 16], [9680, 720, 112, 16], [9920, 720, 96, 16], [8992, 720, 80, 32], [8704, 736, 80, 16], [8800, 736, 176, 16], [9280, 736, 80, 16], [9696, 736, 96, 16], [9936, 736, 16, 16], [9968, 736, 48, 16], [8624, 736, 32, 32], [9136, 736, 80, 32], [9392, 736, 96, 32], [9568, 736, 48, 32], [8704, 752, 224, 16], [8944, 752, 32, 16], [9024, 752, 48, 16], [9296, 752, 64, 16], [9712, 752, 16, 16], [9744, 752, 48, 16], [9984, 752, 32, 16]]) W.WALLS.push(r);
    spot(9486, 508, 36, 'Visit', 'the forest cabin', ['One cabin, one path, and pines in every direction.']);
    spot(9296, 618, 44, 'Walk', 'the forest road', ['A dirt road through deep pine shade.']);

    /* BLACKFORESTBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10048,288,80,16],[10448,288,112,16],[10576,288,64,16],[10944,288,80,16],[10176,288,32,32],[10240,288,64,32],[10320,288,32,32],[10368,288,32,32],[10704,288,48,32],[10768,288,64,32],[10880,288,32,32],[11200,288,32,32],[11248,288,32,32],[11312,288,80,32],[10064,304,32,16],[10112,304,32,16],[10448,304,48,16],[10512,304,128,16],[11136,304,16,16],[10944,304,96,32],[10096,320,48,16],[10240,320,48,16],[10336,320,16,16],[10368,320,48,16],[10464,320,16,16],[10512,320,80,16],[10608,320,32,16],[10720,320,112,16],[10896,320,16,16],[11056,320,112,16],[11200,320,80,16],[11360,320,32,16],[11424,320,32,16],[10688,320,16,32],[10080,336,80,16],[10240,336,32,16],[10320,336,32,16],[10560,336,80,16],[10720,336,80,16],[10816,336,32,16],[10880,336,48,16],[10944,336,224,16],[11216,336,64,16],[10384,336,32,32],[10448,336,32,32],[10512,336,32,32],[11360,336,48,32],[10048,352,16,16],[10080,352,64,16],[10224,352,48,16],[10320,352,48,16],[10560,352,64,16],[10672,352,32,16],[10720,352,64,16],[10864,352,64,16],[10944,352,48,16],[11024,352,192,16],[11232,352,16,32],[11264,352,32,32],[10032,368,48,16],[10096,368,96,16],[10320,368,32,16],[10400,368,32,16],[10560,368,48,16],[10688,368,16,16],[10752,368,16,16],[10880,368,48,16],[10960,368,32,16],[11024,368,80,16],[11120,368,80,16],[11376,368,32,16],[10240,368,16,32],[10048,384,32,16],[10112,384,96,16],[10384,384,48,16],[10576,384,16,16],[10688,384,32,16],[10752,384,32,16],[10864,384,16,16],[10896,384,96,16],[11040,384,48,16],[11168,384,16,16],[11216,384,96,16],[11392,384,16,16],[10624,368,32,48],[10032,400,64,16],[10128,400,144,16],[10400,400,32,16],[10496,400,32,16],[10560,400,32,16],[10704,400,48,16],[10768,400,32,16],[10848,400,16,16],[10880,400,112,16],[11232,400,80,16],[11392,400,32,16],[10048,416,48,16],[10112,416,64,16],[10224,416,48,16],[10400,416,48,16],[10480,416,48,16],[10560,416,16,16],[10624,416,80,16],[10720,416,48,16],[10784,416,32,16],[10848,416,32,16],[10912,416,48,16],[11232,416,64,16],[11376,416,48,16],[10112,432,80,16],[10240,432,16,16],[10272,432,32,16],[10400,432,80,16],[10496,432,32,16],[10560,432,32,16],[10800,432,32,16],[10848,432,112,16],[11248,432,32,16],[10032,432,64,32],[10640,432,64,32],[10736,432,48,32],[11328,432,32,32],[11392,432,64,32],[10112,448,16,16],[10144,448,48,16],[10208,448,48,16],[10272,448,48,16],[10496,448,48,16],[10800,448,48,16],[10864,448,64,16],[10064,464,192,16],[10288,464,48,16],[10656,464,64,16],[10800,464,112,16],[11312,464,48,16],[11408,464,16,16],[11440,464,16,16],[10448,448,32,48],[10512,464,32,32],[10752,464,32,32],[10064,480,48,16],[10208,480,128,16],[10640,480,64,16],[10800,480,16,16],[10832,480,128,16],[11296,480,64,16],[11408,480,32,16],[10256,496,96,16],[10512,496,64,16],[10608,496,48,16],[10784,496,32,16],[10864,496,96,16],[11296,496,48,16],[10752,496,16,32],[10304,512,48,16],[10528,512,128,16],[10720,512,16,16],[10784,512,48,16],[10880,512,16,16],[10912,512,48,16],[10320,528,32,16],[10512,528,48,16],[10576,528,48,16],[10816,528,144,16],[10480,496,16,64],[10448,496,32,48],[10336,544,80,16],[10512,544,80,16],[10864,544,80,16],[10064,560,144,16],[10368,560,80,16],[10480,560,64,16],[10016,576,160,16],[10192,576,64,16],[10416,576,32,16],[11392,576,64,16],[10016,592,32,16],[10064,592,48,16],[10144,592,16,16],[10192,592,80,16],[11312,592,96,16],[11424,592,32,16],[10016,608,16,16],[10064,608,32,16],[10128,608,48,16],[10192,608,96,16],[11296,608,32,16],[11344,608,112,16],[10032,624,64,16],[10144,624,32,16],[10224,624,96,16],[10592,624,48,16],[10784,624,16,16],[10816,624,48,16],[10944,624,96,16],[11056,624,16,16],[11264,624,32,16],[11312,624,64,16],[11440,624,16,32],[10048,640,48,16],[10128,640,48,16],[10288,640,64,16],[10496,640,144,16],[10768,640,112,16],[10896,640,240,16],[11264,640,96,16],[10048,656,144,16],[10288,656,192,16],[10496,656,64,16],[10768,656,64,16],[10848,656,128,16],[11008,656,16,16],[11056,656,144,16],[11248,656,32,16],[11424,656,32,16],[10080,672,16,16],[10112,672,112,16],[10304,672,80,16],[10416,672,64,16],[10496,672,48,16],[10800,672,128,16],[10960,672,16,16],[11072,672,48,16],[11152,672,32,16],[11200,672,80,16],[11440,672,16,16],[10576,656,80,48],[11296,656,48,48],[10064,688,32,16],[10112,688,192,16],[10320,688,144,16],[10496,688,32,16],[10752,688,16,16],[10816,688,64,16],[10944,688,48,16],[11056,688,64,16],[11168,688,80,32],[10128,704,48,16],[10320,704,128,16],[10576,704,112,16],[10832,704,48,16],[10944,704,64,16],[11072,704,64,16],[11296,704,64,16],[11392,704,48,16],[10192,704,96,32],[10496,704,48,32],[10752,704,48,32],[10112,720,64,16],[10336,720,64,16],[10416,720,32,16],[10640,720,32,16],[10688,720,32,16],[10848,720,32,16],[10928,720,96,16],[11072,720,128,16],[11216,720,16,16],[11312,720,48,16],[10576,720,48,32],[10320,736,80,16],[10768,736,64,16],[10864,736,16,16],[11088,736,32,16],[11136,736,64,16],[11296,736,64,16],[11392,720,32,48],[10128,736,48,32],[10192,736,48,32],[10512,736,32,32],[10688,736,48,32],[10944,736,80,32],[10320,752,64,16],[10592,752,32,16],[10784,752,64,16],[11088,752,16,16],[11136,752,48,16],[11312,752,48,16]]) W.WALLS.push(r);
    spot(10396, 500, 36, 'Cross', 'the stone bridge', ['A stone bridge over a cold green stream.']);
    spot(10700, 650, 44, 'Walk', 'the black forest', ['Pines so close the road goes quiet.']);

    /* ALPINEVILLAGEBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8656, 768, 16, 16], [9680, 768, 80, 16], [9776, 768, 16, 16], [8848, 768, 48, 32], [8640, 784, 48, 16], [8976, 784, 16, 16], [9584, 784, 128, 16], [9728, 784, 16, 16], [9760, 784, 48, 16], [8576, 784, 48, 32], [8656, 800, 32, 16], [8816, 800, 80, 16], [8944, 800, 64, 16], [9376, 800, 64, 16], [9568, 800, 256, 16], [9968, 800, 32, 16], [8576, 816, 16, 16], [8816, 816, 96, 16], [8928, 816, 80, 16], [9360, 816, 32, 16], [9424, 816, 32, 16], [9536, 816, 96, 16], [9744, 816, 64, 16], [9968, 816, 48, 16], [8656, 816, 48, 32], [8576, 832, 32, 16], [8624, 832, 16, 16], [8800, 832, 32, 16], [8848, 832, 64, 16], [8928, 832, 32, 16], [9328, 832, 144, 16], [9488, 832, 64, 16], [9584, 832, 16, 16], [9840, 832, 32, 32], [9920, 832, 96, 32], [8576, 848, 80, 16], [8672, 848, 48, 16], [8800, 848, 64, 16], [8928, 848, 48, 16], [9296, 848, 208, 16], [8576, 864, 64, 16], [8688, 864, 16, 16], [8784, 864, 80, 16], [8944, 864, 32, 16], [9296, 864, 64, 16], [9408, 864, 64, 16], [9616, 864, 128, 16], [9184, 864, 48, 32], [9888, 864, 80, 32], [9984, 864, 32, 32], [8608, 880, 32, 16], [8800, 880, 48, 16], [9312, 880, 16, 16], [9376, 880, 64, 16], [9520, 880, 64, 16], [8576, 880, 16, 32], [9616, 880, 144, 32], [8624, 896, 16, 16], [8992, 896, 48, 16], [9376, 896, 48, 16], [9504, 896, 96, 16], [9904, 896, 80, 16], [9088, 896, 48, 32], [8960, 912, 96, 16], [9456, 912, 144, 16], [9920, 912, 64, 16], [8576, 912, 80, 32], [8944, 928, 144, 16], [9312, 928, 48, 16], [9456, 928, 96, 16], [9824, 928, 64, 16], [8624, 944, 32, 16], [9168, 944, 64, 16], [9248, 944, 144, 16], [9472, 944, 32, 16], [9808, 944, 80, 16], [8864, 944, 224, 32], [9120, 960, 288, 16], [9824, 960, 64, 16], [9120, 976, 128, 16], [9344, 976, 48, 16], [8576, 1072, 32, 16], [8576, 1088, 48, 16], [9392, 1088, 16, 16], [9840, 1088, 64, 16], [8592, 1104, 32, 16], [8672, 1104, 32, 16], [8896, 1104, 80, 16], [9104, 1104, 80, 16], [9360, 1104, 80, 16], [9824, 1104, 80, 16], [9984, 1104, 16, 16], [8576, 1120, 48, 16], [9792, 1120, 96, 16], [9968, 1120, 32, 16], [8656, 1120, 48, 32], [8848, 1120, 160, 32], [9056, 1120, 160, 32], [9328, 1120, 144, 32], [8576, 1136, 32, 16], [8624, 1136, 16, 16], [8752, 1136, 16, 16], [9792, 1136, 80, 16], [9952, 1136, 32, 16], [8656, 1152, 32, 16], [8928, 1152, 48, 16], [8992, 1152, 16, 16], [9072, 1152, 128, 16], [9344, 1152, 128, 16], [9520, 1152, 80, 16], [9712, 1152, 48, 16], [9824, 1152, 16, 16], [8576, 1152, 64, 32], [8752, 1152, 32, 32], [9936, 1152, 48, 32], [8656, 1168, 48, 16], [9024, 1168, 16, 16], [8976, 1168, 16, 32], [9472, 1168, 144, 32], [9680, 1168, 112, 32], [8576, 1184, 48, 16], [8656, 1184, 32, 16], [8752, 1184, 96, 16], [9008, 1184, 48, 16], [9920, 1184, 80, 16], [8576, 1200, 64, 16], [8656, 1200, 64, 16], [8768, 1200, 80, 16], [9280, 1200, 32, 16], [9504, 1200, 96, 16], [9904, 1200, 32, 16], [9952, 1200, 48, 16], [8960, 1200, 112, 32], [8576, 1216, 128, 16], [8720, 1216, 16, 16], [8752, 1216, 48, 16], [9264, 1216, 80, 16], [8832, 1216, 48, 32], [9872, 1216, 64, 32], [8672, 1232, 16, 16], [8704, 1232, 80, 16], [8992, 1232, 16, 16], [9264, 1232, 64, 16]]) W.WALLS.push(r);
    spot(9296, 1020, 48, 'Stroll', 'the village plaza', ['Chalets round a snowy plaza. Cocoa weather, permanently.']);
    spot(8900, 900, 36, 'Look at', 'the snowy chalets', ['Flower boxes even in the snow. The village insists.']);

    /* CASTLEWBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8768, 1248, 128, 16], [8960, 1248, 48, 16], [9536, 1248, 80, 16], [9680, 1248, 48, 16], [9760, 1248, 32, 16], [9872, 1248, 16, 16], [9952, 1248, 32, 16], [9056, 1248, 32, 32], [8768, 1264, 64, 16], [8848, 1264, 48, 16], [8928, 1264, 96, 16], [9248, 1264, 32, 16], [9520, 1264, 96, 16], [9664, 1264, 48, 16], [9760, 1264, 144, 16], [9952, 1264, 64, 16], [8624, 1280, 16, 16], [8784, 1280, 48, 16], [8848, 1280, 32, 16], [8912, 1280, 112, 16], [9216, 1280, 144, 16], [9744, 1280, 160, 16], [9968, 1280, 48, 16], [9504, 1280, 112, 32], [9648, 1280, 48, 32], [8576, 1296, 80, 16], [8768, 1296, 80, 16], [8880, 1296, 64, 16], [9200, 1296, 208, 16], [9744, 1296, 144, 16], [9952, 1296, 64, 16], [8576, 1312, 112, 16], [8752, 1312, 96, 16], [8864, 1312, 80, 16], [9040, 1312, 64, 16], [9184, 1312, 240, 16], [9664, 1312, 32, 16], [9760, 1312, 96, 16], [9952, 1312, 32, 16], [10000, 1312, 16, 16], [9520, 1312, 96, 32], [8576, 1328, 128, 16], [8736, 1328, 96, 16], [8848, 1328, 96, 16], [9040, 1328, 96, 16], [9168, 1328, 288, 16], [9664, 1328, 48, 16], [9760, 1328, 32, 16], [9936, 1328, 80, 16], [8640, 1344, 176, 16], [9168, 1344, 192, 16], [9392, 1344, 80, 16], [9600, 1344, 32, 16], [9680, 1344, 64, 16], [9920, 1344, 96, 16], [8832, 1344, 80, 32], [8640, 1360, 144, 16], [9312, 1360, 32, 16], [9424, 1360, 48, 16], [9584, 1360, 48, 16], [9696, 1360, 96, 16], [9936, 1360, 80, 16], [9008, 1344, 128, 48], [8640, 1376, 128, 16], [8800, 1376, 64, 16], [8880, 1376, 64, 16], [9600, 1376, 32, 16], [9680, 1376, 16, 16], [9744, 1376, 64, 16], [9824, 1376, 32, 16], [9952, 1376, 32, 16], [10000, 1376, 16, 16], [9184, 1360, 112, 48], [8624, 1392, 128, 16], [8768, 1392, 96, 16], [8912, 1392, 32, 16], [9008, 1392, 32, 16], [9056, 1392, 48, 16], [9120, 1392, 16, 16], [9568, 1392, 80, 16], [9808, 1392, 48, 16], [8576, 1408, 160, 16], [8752, 1408, 112, 16], [9104, 1408, 32, 16], [9184, 1408, 128, 16], [9840, 1408, 16, 16], [9984, 1392, 32, 48], [9568, 1408, 96, 32], [8576, 1424, 144, 16], [8736, 1424, 112, 16], [9120, 1424, 192, 16], [8576, 1440, 128, 16], [8720, 1440, 112, 16], [9104, 1440, 288, 16], [9584, 1440, 48, 16], [9904, 1440, 48, 16], [8800, 1456, 16, 16], [9088, 1456, 304, 16], [9792, 1456, 16, 16], [9920, 1456, 48, 32], [9808, 1472, 48, 16], [9104, 1472, 272, 32], [9808, 1488, 32, 16], [9856, 1488, 16, 16], [9936, 1488, 32, 16], [9168, 1504, 128, 16], [9808, 1504, 48, 16], [8864, 1504, 32, 32], [9936, 1504, 48, 32], [8608, 1536, 32, 16], [8704, 1536, 32, 16], [9296, 1536, 32, 32], [8576, 1552, 80, 16], [8672, 1552, 64, 16], [8576, 1568, 144, 16], [8576, 1584, 80, 16], [8720, 1584, 80, 16], [9808, 1584, 16, 16], [8576, 1600, 64, 16], [8720, 1600, 128, 16], [9424, 1600, 32, 16], [9952, 1536, 48, 96], [9792, 1600, 32, 32], [8576, 1616, 48, 16], [8752, 1616, 16, 16], [8784, 1616, 64, 16], [9568, 1616, 48, 16], [9424, 1616, 64, 32], [8576, 1632, 32, 16], [8816, 1632, 48, 16], [8928, 1632, 32, 16], [9024, 1632, 32, 16], [9568, 1632, 64, 16], [9952, 1632, 64, 16], [8848, 1648, 16, 16], [9584, 1648, 32, 16], [9936, 1648, 48, 16], [10000, 1648, 16, 16], [9120, 1632, 96, 48], [8912, 1648, 144, 32], [9280, 1648, 80, 32], [8848, 1664, 32, 16], [9920, 1664, 96, 16], [8800, 1680, 80, 16], [8944, 1680, 64, 16], [9248, 1680, 32, 16], [9296, 1680, 48, 16], [9408, 1680, 32, 16], [9664, 1680, 32, 16], [9888, 1680, 128, 16], [9408, 1696, 48, 16], [9472, 1696, 16, 16], [9504, 1696, 48, 16], [9568, 1696, 16, 16], [9872, 1696, 80, 16], [9968, 1696, 48, 16], [8768, 1696, 80, 32], [9008, 1696, 48, 32], [9248, 1696, 48, 32], [9664, 1696, 48, 32], [9408, 1712, 176, 16], [9824, 1712, 176, 16]]) W.WALLS.push(r);
    spot(9236, 1560, 40, 'Stroll', 'the castle village', ['Red roofs under the castle hill. Everyone here works up there.']);
    spot(9900, 1400, 36, 'Look at', 'the river', ['The river bends around the hill and hurries on.']);

    /* CASTLEEBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10176, 1248, 80, 16], [10272, 1248, 80, 16], [10560, 1248, 16, 16], [10624, 1248, 32, 16], [10672, 1248, 16, 16], [11216, 1248, 48, 32], [11392, 1248, 64, 32], [10080, 1264, 32, 16], [10352, 1264, 32, 16], [10480, 1264, 16, 16], [10544, 1264, 160, 16], [10752, 1264, 64, 16], [10016, 1280, 96, 16], [10192, 1280, 16, 16], [10368, 1280, 48, 16], [10480, 1280, 320, 16], [10976, 1280, 48, 16], [11248, 1280, 128, 16], [10192, 1296, 64, 16], [10352, 1296, 64, 16], [10448, 1296, 400, 16], [10960, 1296, 64, 16], [11040, 1296, 16, 16], [11200, 1296, 208, 16], [10016, 1296, 112, 32], [10144, 1312, 16, 16], [10176, 1312, 160, 16], [10368, 1312, 16, 16], [10432, 1312, 160, 16], [10624, 1312, 288, 16], [10976, 1312, 64, 16], [11168, 1312, 256, 16], [10016, 1328, 16, 16], [10048, 1328, 80, 16], [10160, 1328, 32, 16], [10208, 1328, 32, 16], [10288, 1328, 48, 16], [10416, 1328, 128, 16], [10656, 1328, 240, 16], [10976, 1328, 48, 16], [11120, 1328, 304, 16], [10080, 1344, 96, 16], [10192, 1344, 48, 16], [10288, 1344, 16, 16], [10320, 1344, 32, 16], [10416, 1344, 64, 16], [10496, 1344, 32, 16], [10688, 1344, 16, 16], [10720, 1344, 16, 16], [10768, 1344, 16, 16], [10816, 1344, 48, 16], [10992, 1344, 32, 16], [11104, 1344, 304, 16], [10096, 1360, 144, 16], [10304, 1360, 32, 16], [10432, 1360, 32, 16], [11104, 1360, 288, 16], [11424, 1360, 32, 16], [10352, 1360, 48, 32], [10096, 1376, 64, 16], [10192, 1376, 48, 16], [10416, 1376, 48, 16], [11120, 1376, 256, 16], [11408, 1376, 48, 16], [10096, 1392, 48, 16], [10208, 1392, 16, 16], [10336, 1392, 80, 16], [11136, 1392, 176, 16], [11328, 1392, 32, 16], [11424, 1392, 32, 16], [10080, 1408, 96, 16], [10208, 1408, 32, 16], [10352, 1408, 32, 16], [11216, 1408, 112, 16], [11408, 1408, 48, 16], [10016, 1424, 160, 16], [10192, 1424, 32, 16], [10768, 1424, 32, 16], [11248, 1424, 32, 16], [11312, 1424, 16, 16], [10016, 1440, 256, 16], [10576, 1440, 64, 16], [10656, 1440, 16, 16], [11296, 1440, 48, 16], [10704, 1440, 80, 32], [10064, 1456, 96, 16], [10224, 1456, 64, 16], [10480, 1456, 208, 16], [10912, 1456, 32, 16], [11312, 1456, 32, 32], [10256, 1472, 32, 16], [10480, 1472, 288, 16], [10896, 1472, 48, 16], [10512, 1488, 48, 16], [10576, 1488, 176, 16], [10880, 1488, 48, 16], [10528, 1504, 64, 16], [10624, 1504, 16, 16], [10896, 1504, 16, 16], [10352, 1504, 32, 32], [11312, 1504, 32, 32], [11312, 1536, 48, 16], [11408, 1536, 16, 16], [10032, 1552, 32, 16], [10112, 1552, 48, 16], [11312, 1552, 128, 16], [10016, 1568, 144, 16], [11312, 1568, 144, 16], [10016, 1584, 96, 16], [10128, 1584, 32, 16], [11344, 1584, 48, 16], [11408, 1584, 48, 32], [10016, 1600, 16, 16], [10048, 1600, 48, 16], [11296, 1600, 96, 16], [10720, 1616, 48, 16], [11296, 1616, 32, 16], [11392, 1616, 64, 16], [10016, 1616, 96, 32], [10512, 1616, 48, 32], [10304, 1632, 32, 16], [10704, 1632, 32, 16], [11296, 1632, 16, 16], [11408, 1632, 48, 16], [10752, 1632, 32, 32], [10256, 1648, 16, 16], [10304, 1648, 48, 16], [11424, 1648, 16, 16], [10048, 1648, 64, 32], [10256, 1664, 48, 16], [10336, 1664, 32, 16], [10752, 1664, 48, 16], [10976, 1664, 32, 16], [11424, 1664, 32, 16], [10016, 1680, 48, 16], [10336, 1680, 48, 16], [10752, 1680, 64, 16], [10960, 1680, 96, 16], [11168, 1680, 48, 16], [10272, 1680, 32, 32], [10576, 1680, 32, 32], [10320, 1696, 80, 16], [10016, 1696, 32, 32], [10768, 1696, 64, 32], [10976, 1696, 80, 32], [11152, 1696, 64, 32], [10272, 1712, 112, 16]]) W.WALLS.push(r);
    spot(10976, 1420, 40, 'Rest at', 'the castle lake', ['A still blue lake under the castle hill.']);
    spot(10816, 1560, 44, 'Stand in', 'the round plaza', ['A perfect circle of cobbles at the end of the road.']);

    /* OBSERVATORYBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[11584, 768, 112, 16], [11712, 768, 144, 16], [11888, 768, 208, 16], [12112, 768, 112, 16], [12544, 768, 80, 16], [12656, 768, 224, 16], [12400, 768, 64, 32], [11456, 784, 16, 16], [11520, 784, 32, 16], [11664, 784, 32, 16], [11728, 784, 96, 16], [11984, 784, 16, 16], [12016, 784, 48, 16], [12112, 784, 16, 16], [12176, 784, 32, 16], [12544, 784, 128, 16], [12720, 784, 96, 16], [12848, 784, 32, 16], [11456, 800, 96, 16], [11632, 800, 16, 16], [11792, 800, 16, 16], [11840, 800, 16, 16], [11872, 800, 16, 16], [11904, 800, 16, 16], [11968, 800, 80, 16], [12112, 800, 32, 16], [12576, 800, 32, 16], [12624, 800, 32, 16], [12864, 800, 16, 16], [11632, 816, 32, 16], [11680, 816, 48, 16], [11744, 816, 80, 16], [11856, 816, 128, 16], [12000, 816, 64, 16], [12080, 816, 80, 16], [12592, 816, 64, 16], [12768, 816, 16, 16], [12800, 816, 96, 16], [11456, 816, 112, 32], [11584, 832, 16, 16], [11616, 832, 16, 16], [11648, 832, 16, 16], [11680, 832, 208, 16], [11920, 832, 96, 16], [12032, 832, 32, 16], [12080, 832, 96, 16], [12640, 832, 64, 16], [12752, 832, 144, 32], [11488, 848, 96, 16], [11600, 848, 336, 16], [11968, 848, 32, 16], [12016, 848, 16, 16], [12064, 848, 96, 16], [12656, 848, 48, 16], [11456, 848, 16, 32], [11504, 864, 16, 16], [11536, 864, 272, 16], [11824, 864, 208, 16], [12048, 864, 112, 16], [12656, 864, 80, 16], [12752, 864, 16, 16], [12800, 864, 16, 16], [12848, 864, 48, 16], [11552, 880, 64, 16], [11632, 880, 112, 16], [11776, 880, 16, 16], [11824, 880, 48, 16], [11920, 880, 112, 16], [12048, 880, 64, 16], [12128, 880, 16, 16], [12720, 880, 48, 16], [12784, 880, 32, 16], [12832, 880, 32, 16], [12880, 880, 16, 16], [11456, 880, 64, 32], [11568, 896, 16, 16], [11600, 896, 32, 16], [11648, 896, 192, 16], [11952, 896, 80, 16], [12064, 896, 96, 16], [12768, 896, 16, 16], [12800, 896, 16, 16], [12848, 896, 48, 32], [11456, 912, 160, 16], [11632, 912, 16, 16], [11664, 912, 48, 16], [11760, 912, 64, 16], [11968, 912, 64, 16], [12096, 912, 64, 16], [11456, 928, 48, 16], [11520, 928, 80, 16], [11776, 928, 16, 16], [11952, 928, 32, 16], [12000, 928, 48, 16], [11632, 928, 64, 32], [11456, 944, 16, 16], [11488, 944, 96, 16], [11936, 944, 32, 16], [12016, 944, 48, 16], [11456, 960, 112, 16], [11616, 960, 64, 16], [11920, 960, 48, 16], [12016, 960, 32, 16], [11600, 976, 64, 16], [11728, 976, 16, 16], [11872, 976, 80, 16], [12816, 976, 32, 16], [11456, 976, 80, 32], [11568, 992, 32, 16], [11616, 992, 32, 16], [11712, 992, 48, 16], [11872, 992, 32, 16], [12800, 992, 48, 16], [11456, 1008, 32, 16], [11504, 1008, 96, 16], [11632, 1008, 16, 16], [11696, 1008, 32, 32], [11744, 1008, 16, 32], [12800, 1008, 32, 32], [11456, 1024, 96, 16], [11568, 1024, 48, 16], [11840, 1024, 32, 16], [11712, 1040, 32, 16], [11760, 1040, 16, 16], [11824, 1040, 48, 16], [12064, 1040, 48, 16], [12800, 1040, 16, 32], [11728, 1056, 32, 16], [11824, 1056, 32, 16], [12000, 1056, 80, 16], [12096, 1056, 80, 16], [11984, 1072, 64, 16], [12064, 1072, 112, 16], [12768, 1072, 64, 16], [11984, 1088, 48, 16], [12096, 1088, 64, 16], [12768, 1088, 48, 32], [11968, 1104, 16, 16], [12000, 1104, 32, 16], [12080, 1104, 32, 16], [12128, 1104, 32, 16], [12288, 1104, 48, 16], [12464, 1104, 48, 16], [12736, 1104, 16, 16], [11488, 1120, 16, 16], [11520, 1120, 32, 16], [11952, 1120, 16, 16], [11984, 1120, 96, 16], [12096, 1120, 32, 16], [12272, 1120, 48, 16], [12448, 1120, 64, 16], [12720, 1120, 64, 16], [11568, 1120, 32, 32], [11456, 1136, 96, 16], [12016, 1136, 80, 16], [12208, 1136, 32, 16], [12288, 1136, 48, 16], [12448, 1136, 32, 16], [12720, 1136, 32, 16], [11936, 1136, 64, 32], [11456, 1152, 80, 16], [11552, 1152, 80, 16], [12016, 1152, 32, 16], [12208, 1152, 48, 16], [12304, 1152, 48, 16], [12624, 1152, 32, 16], [12064, 1152, 32, 32], [11488, 1168, 32, 16], [11584, 1168, 64, 16], [11856, 1168, 32, 16], [11904, 1168, 96, 16], [12208, 1168, 32, 16], [12288, 1168, 64, 16], [12576, 1168, 80, 16], [11744, 1168, 32, 32], [11504, 1184, 32, 16], [11568, 1184, 48, 16], [11632, 1184, 16, 16], [11840, 1184, 96, 16], [11952, 1184, 48, 16], [12224, 1184, 16, 16], [12304, 1184, 48, 16], [12560, 1184, 48, 16], [12624, 1184, 48, 16], [11488, 1200, 48, 16], [11568, 1200, 32, 16], [11632, 1200, 48, 16], [11808, 1200, 96, 16], [11936, 1200, 48, 16], [12160, 1200, 16, 16], [12224, 1200, 32, 16], [12288, 1200, 96, 16], [12560, 1200, 64, 16], [12640, 1200, 32, 16], [11504, 1216, 32, 16], [11568, 1216, 128, 16], [11808, 1216, 48, 16], [11872, 1216, 32, 16], [12288, 1216, 80, 16], [12528, 1216, 80, 16], [11952, 1216, 32, 32], [12208, 1216, 48, 32], [12656, 1216, 48, 32], [11504, 1232, 112, 16], [11632, 1232, 64, 16], [11808, 1232, 96, 16], [12288, 1232, 64, 16], [12528, 1232, 16, 16], [12576, 1232, 16, 16]]) W.WALLS.push(r);
    spot(11800, 1000, 40, 'Climb', 'the mountain road', ['Switchbacks up through the pines. The air gets better ideas up here.']);
    spot(12400, 1100, 44, 'Stand on', 'the summit plaza', ['A round plaza at the top of the world, or near enough.']);

    /* GENEVABAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10112, 1728, 48, 16], [10112, 1744, 80, 16], [10256, 1744, 64, 16], [11280, 1744, 32, 32], [11424, 1728, 32, 64], [10112, 1760, 208, 32], [10640, 1760, 64, 48], [10112, 1792, 192, 16], [11408, 1792, 48, 16], [10384, 1792, 32, 32], [10112, 1808, 64, 16], [10208, 1808, 80, 16], [11408, 1808, 32, 16], [11200, 1808, 64, 32], [10112, 1824, 16, 16], [10224, 1824, 64, 16], [10112, 1840, 32, 16], [10240, 1840, 48, 16], [10960, 1856, 32, 16], [10016, 1728, 48, 160], [10112, 1856, 176, 32], [10960, 1872, 64, 16], [10016, 2000, 48, 16], [11424, 2000, 32, 48], [10016, 2016, 80, 64], [11408, 2048, 48, 48], [10016, 2080, 112, 32], [10720, 2096, 16, 16], [10016, 2112, 48, 16], [10368, 2112, 416, 16], [10832, 2112, 144, 16], [11040, 2112, 144, 16], [10320, 2128, 464, 16], [10816, 2128, 160, 16], [11216, 2128, 80, 16], [10192, 2144, 80, 16], [10304, 2144, 688, 16], [11216, 2144, 208, 16], [11040, 2128, 112, 48], [10128, 2160, 848, 16], [11216, 2160, 240, 32], [10064, 2176, 1088, 16], [10032, 2192, 1424, 16]]) W.WALLS.push(r);
    spot(11186, 1898, 40, 'Toss a coin in', 'the fountain', ['The fountain plaza. Every coin goes to the lake festival.']);
    spot(11186, 2158, 36, 'Walk', 'the lake pier', ['A short pier and a long view. The Alps sit at the end of the lake.']);
    spot(10416, 1928, 40, 'Look at', 'the grand hotels', ['Balconies, awnings, and a century of lake summers.']);

    /* PISABAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[11792, 1728, 32, 16], [12080, 1728, 320, 16], [12464, 1728, 96, 16], [12608, 1728, 128, 16], [11616, 1728, 32, 32], [11856, 1728, 128, 32], [11744, 1744, 80, 16], [12080, 1744, 256, 16], [12352, 1744, 16, 16], [12384, 1744, 16, 16], [12464, 1744, 112, 16], [12608, 1744, 144, 32], [11728, 1760, 48, 16], [11792, 1760, 32, 16], [11840, 1760, 64, 16], [12144, 1760, 192, 16], [12368, 1760, 208, 16], [11456, 1728, 32, 64], [11696, 1776, 112, 16], [11856, 1776, 32, 16], [12080, 1776, 144, 16], [12240, 1776, 96, 16], [12352, 1776, 48, 16], [12416, 1776, 160, 16], [12608, 1776, 160, 16], [11520, 1792, 16, 16], [11552, 1792, 16, 16], [11664, 1792, 112, 16], [11824, 1792, 16, 16], [11936, 1792, 32, 16], [12080, 1792, 112, 16], [12224, 1792, 96, 16], [12352, 1792, 224, 16], [12608, 1792, 64, 16], [12720, 1792, 48, 16], [11456, 1792, 16, 32], [11536, 1808, 32, 16], [11664, 1808, 96, 16], [11776, 1808, 80, 16], [11904, 1808, 16, 16], [11952, 1808, 16, 16], [12112, 1808, 208, 16], [12336, 1808, 112, 16], [12608, 1808, 128, 16], [12800, 1808, 48, 16], [11456, 1824, 32, 16], [11872, 1824, 96, 16], [12128, 1824, 176, 16], [12320, 1824, 128, 16], [12624, 1824, 128, 16], [11552, 1824, 16, 32], [11632, 1824, 160, 32], [12816, 1824, 48, 32], [11456, 1840, 64, 16], [11872, 1840, 80, 16], [12112, 1840, 64, 16], [12192, 1840, 112, 16], [12320, 1840, 80, 16], [12656, 1840, 16, 16], [12688, 1840, 64, 16], [12784, 1840, 16, 16], [11616, 1856, 176, 16], [11872, 1856, 32, 16], [11936, 1856, 32, 16], [12080, 1856, 304, 16], [12704, 1856, 80, 16], [12800, 1856, 16, 16], [12832, 1856, 48, 16], [11808, 1824, 32, 64], [11456, 1856, 128, 32], [11600, 1872, 64, 16], [11712, 1872, 80, 16], [11872, 1872, 48, 16], [11952, 1872, 16, 16], [12080, 1872, 256, 16], [12720, 1872, 112, 16], [12848, 1872, 32, 16], [11456, 1888, 160, 16], [11632, 1888, 32, 16], [11808, 1888, 112, 16], [11968, 1888, 48, 16], [12064, 1888, 16, 16], [12096, 1888, 256, 16], [12720, 1888, 48, 16], [12800, 1888, 32, 16], [11456, 1904, 112, 16], [11616, 1904, 32, 16], [11824, 1904, 32, 16], [11872, 1904, 48, 16], [11936, 1904, 368, 16], [12320, 1904, 32, 16], [12736, 1904, 48, 16], [12800, 1904, 16, 16], [11824, 1920, 400, 16], [12240, 1920, 32, 16], [12736, 1920, 64, 16], [11808, 1936, 448, 16], [11824, 1952, 48, 16], [11888, 1952, 48, 16], [12064, 1952, 64, 16], [12176, 1952, 16, 16], [12208, 1952, 48, 16], [12736, 1936, 48, 64], [11568, 1984, 64, 16], [12832, 1984, 32, 32], [11568, 2000, 112, 16], [12736, 2000, 32, 16], [12720, 2016, 64, 16], [11536, 2016, 144, 32], [11712, 2032, 32, 16], [11872, 2032, 112, 16], [12048, 2032, 112, 16], [12272, 2032, 80, 16], [12704, 2032, 80, 16], [12832, 2016, 48, 48], [12048, 2048, 176, 16], [12272, 2048, 112, 16], [12688, 2048, 80, 16], [11856, 2048, 128, 32], [12048, 2064, 192, 16], [12256, 2064, 144, 16], [12416, 2064, 16, 16], [12688, 2064, 64, 16], [12816, 2064, 32, 16], [11456, 2016, 64, 80], [11536, 2048, 32, 48], [11696, 2048, 64, 48], [11856, 2080, 64, 16], [11936, 2080, 48, 16], [12048, 2080, 32, 16], [12128, 2080, 112, 16], [12272, 2080, 208, 16], [12640, 2080, 96, 16], [12816, 2080, 16, 16], [11456, 2096, 128, 16], [11600, 2096, 64, 16], [12384, 2096, 112, 16], [12592, 2096, 144, 16], [12384, 2112, 96, 16], [12560, 2112, 144, 16], [11456, 2112, 208, 32], [11680, 2128, 16, 16], [11840, 2128, 32, 16], [12256, 2128, 16, 16], [12416, 2128, 64, 16], [12560, 2128, 96, 16], [11456, 2144, 160, 16], [11648, 2144, 64, 16], [11760, 2144, 48, 16], [11840, 2144, 64, 16], [12128, 2144, 32, 16], [12208, 2144, 80, 16], [12704, 2144, 48, 16], [11456, 2160, 96, 16], [11680, 2160, 16, 16], [11744, 2160, 64, 16], [11840, 2160, 80, 16], [12128, 2160, 192, 16], [12352, 2160, 32, 16], [12656, 2160, 96, 16], [11456, 2176, 80, 16], [11696, 2176, 112, 16], [11872, 2176, 48, 16], [12160, 2176, 160, 16], [12336, 2176, 16, 16], [12368, 2176, 48, 16], [12544, 2176, 48, 16], [12624, 2176, 128, 16], [11456, 2192, 64, 16], [11712, 2192, 96, 16], [12160, 2192, 256, 16], [12544, 2192, 176, 16]]) W.WALLS.push(r);
    spot(12400, 1980, 44, 'Walk', 'the old amphitheater', ['A ring of old houses where the games used to be.']);
    spot(11800, 2050, 40, 'Stroll', 'the village street', ['Stone houses, red roofs, and washing over the lane.']);

    /* BEACHESBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[10016, 3168, 64, 16], [10352, 3168, 192, 16], [10784, 3168, 192, 16], [11072, 3168, 112, 16], [10144, 3168, 96, 32], [11296, 3168, 160, 32], [10016, 3184, 48, 16], [10080, 3184, 16, 16], [10352, 3184, 144, 16], [10512, 3184, 32, 16], [10784, 3184, 144, 16], [11072, 3184, 128, 16], [10944, 3184, 32, 32], [10160, 3200, 96, 16], [10480, 3200, 64, 16], [10800, 3200, 80, 16], [11136, 3200, 64, 32], [11264, 3200, 192, 32], [10192, 3216, 32, 16], [10480, 3216, 32, 16], [11008, 3200, 112, 48], [10240, 3216, 32, 32], [11152, 3232, 16, 16], [11280, 3232, 144, 16], [11440, 3232, 16, 16], [10528, 3248, 16, 16], [10576, 3248, 16, 16], [11376, 3248, 64, 16], [11008, 3248, 32, 32], [11152, 3264, 16, 16], [11200, 3264, 16, 16], [11232, 3264, 16, 16], [11376, 3264, 80, 16], [10016, 3200, 80, 96], [10128, 3280, 16, 16], [10208, 3280, 16, 16], [10528, 3280, 16, 16], [10624, 3280, 16, 16], [11408, 3280, 48, 16], [10016, 3296, 48, 16], [11392, 3296, 16, 16], [11424, 3296, 32, 16], [10128, 3312, 32, 16], [10208, 3312, 16, 16], [10960, 3312, 16, 16], [11392, 3312, 64, 16], [11312, 3312, 16, 32], [10352, 3328, 16, 16], [11024, 3328, 16, 16], [11408, 3328, 32, 16], [11408, 3456, 48, 32], [10896, 3488, 16, 16], [11184, 3488, 16, 16], [10784, 3568, 32, 16], [10928, 3568, 32, 16], [10032, 3584, 16, 16], [10080, 3584, 288, 16], [10464, 3584, 912, 16], [10016, 3600, 352, 16], [10464, 3600, 944, 16], [10016, 3616, 1440, 32]]) W.WALLS.push(r);
    spot(10736, 3468, 44, 'Stroll', 'the promenade', ['Villas, palms, and the whole Mediterranean showing off.']);
    spot(10416, 3568, 40, 'Swim at', 'the golden beach', ['Umbrellas up. The water is exactly as blue as promised.']);

    /* LIGHTHOUSEBAND section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[12896, 3168, 48, 16], [13328, 3168, 160, 16], [13024, 3168, 96, 32], [13824, 3168, 32, 32], [13904, 3168, 80, 32], [14064, 3168, 272, 32], [13328, 3184, 96, 16], [13440, 3184, 48, 16], [12896, 3184, 64, 32], [13072, 3200, 80, 16], [13472, 3200, 16, 16], [13616, 3200, 80, 16], [14112, 3200, 224, 16], [13728, 3200, 32, 32], [13104, 3216, 96, 16], [13424, 3216, 16, 16], [13456, 3216, 32, 16], [13600, 3216, 96, 16], [13120, 3232, 32, 16], [13168, 3232, 32, 16], [13392, 3232, 96, 16], [13552, 3232, 80, 16], [14128, 3216, 208, 48], [13168, 3248, 48, 16], [13392, 3248, 208, 16], [13616, 3248, 32, 16], [13184, 3264, 16, 16], [13296, 3264, 48, 16], [13424, 3264, 32, 16], [13472, 3264, 80, 16], [14160, 3264, 176, 16], [12896, 3216, 80, 80], [13296, 3280, 64, 16], [13456, 3280, 96, 16], [14176, 3280, 160, 16], [13312, 3296, 128, 16], [13456, 3296, 48, 16], [14192, 3296, 144, 16], [13296, 3312, 16, 16], [13344, 3312, 128, 16], [14208, 3312, 128, 16], [13296, 3328, 32, 16], [13360, 3328, 80, 16], [14224, 3328, 112, 16], [13360, 3344, 64, 16], [14240, 3344, 96, 16], [13376, 3360, 48, 16], [14128, 3360, 48, 16], [14224, 3360, 112, 16], [14144, 3376, 32, 16], [14256, 3376, 80, 16], [14288, 3392, 48, 32], [13440, 3440, 16, 16], [14304, 3424, 32, 48], [13280, 3456, 32, 32], [13088, 3488, 80, 16], [13024, 3504, 160, 16], [13072, 3520, 128, 16], [14320, 3472, 16, 96], [13088, 3536, 128, 32], [12976, 3568, 16, 16], [13728, 3568, 96, 16], [14304, 3568, 32, 16], [12960, 3584, 48, 16], [13680, 3584, 224, 16], [14288, 3584, 48, 16], [13088, 3568, 96, 48], [12896, 3600, 16, 16], [12944, 3600, 64, 16], [13312, 3600, 80, 16], [13648, 3600, 304, 16], [14192, 3600, 16, 16], [14256, 3600, 80, 16], [12896, 3616, 112, 16], [13088, 3616, 336, 16], [13488, 3616, 16, 16], [13584, 3616, 400, 16], [14144, 3616, 192, 16], [12896, 3632, 1440, 16]]) W.WALLS.push(r);
    spot(13900, 3470, 44, 'Stand on', 'the point plaza', ['A round plaza on the rocks, sea on three sides.']);
    spot(13050, 3600, 36, 'Watch', 'the fishing boats', ['A little harbour tucked into the rocks.']);

    /* GAPNORTHFIELDS section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[11824, 288, 208, 16], [12096, 288, 48, 16], [12160, 288, 32, 16], [12720, 288, 48, 16], [12784, 288, 112, 16], [11536, 288, 112, 32], [12336, 288, 32, 32], [11824, 304, 48, 16], [11888, 304, 144, 16], [12096, 304, 96, 16], [12832, 304, 64, 16], [11520, 320, 128, 16], [11920, 320, 128, 16], [12128, 320, 64, 16], [12672, 320, 32, 16], [12768, 320, 32, 16], [11824, 320, 32, 32], [12336, 320, 48, 32], [11520, 336, 112, 16], [11904, 336, 96, 16], [12128, 336, 80, 16], [12672, 336, 64, 16], [12784, 336, 48, 16], [12880, 336, 16, 32], [11824, 352, 16, 16], [11888, 352, 64, 16], [11968, 352, 16, 16], [12160, 352, 96, 16], [12352, 352, 64, 16], [12624, 352, 16, 16], [12704, 352, 160, 16], [11504, 352, 128, 32], [12176, 368, 112, 16], [12752, 368, 144, 16], [11856, 368, 48, 32], [11472, 384, 144, 16], [12176, 384, 16, 16], [12224, 384, 16, 16], [12832, 384, 64, 16], [12368, 368, 48, 48], [11456, 400, 160, 16], [12656, 400, 16, 16], [11808, 368, 32, 64], [11456, 416, 144, 16], [12384, 416, 32, 16], [11856, 400, 32, 48], [11456, 432, 160, 16], [11664, 432, 32, 16], [11712, 432, 32, 16], [11792, 432, 48, 16], [12416, 432, 16, 16], [12480, 432, 16, 16], [12672, 432, 16, 32], [11584, 448, 32, 16], [11664, 448, 80, 16], [12400, 448, 48, 16], [12464, 448, 48, 16], [11456, 448, 112, 32], [11856, 448, 48, 32], [12080, 448, 32, 32], [12544, 448, 32, 32], [12608, 448, 32, 32], [12736, 448, 32, 32], [12800, 448, 32, 32], [12864, 448, 32, 32], [11696, 464, 16, 16], [11728, 464, 16, 16], [12400, 464, 64, 16], [12480, 464, 48, 16], [12656, 464, 32, 16], [11456, 480, 80, 16], [12400, 480, 32, 16], [12464, 480, 32, 16], [12528, 480, 32, 16], [12848, 576, 16, 16], [11456, 576, 64, 32], [11760, 592, 48, 16], [12832, 592, 32, 16], [11456, 608, 16, 16], [11744, 608, 64, 16], [12832, 608, 64, 16], [11456, 624, 48, 16], [11536, 624, 64, 16], [11616, 624, 80, 16], [11984, 624, 80, 16], [12160, 624, 16, 16], [12192, 624, 16, 16], [12256, 624, 32, 16], [12320, 624, 64, 16], [12432, 624, 16, 16], [12464, 624, 32, 16], [12528, 624, 16, 16], [12560, 624, 32, 16], [12640, 624, 32, 16], [12704, 624, 64, 16], [12816, 624, 80, 16], [11712, 624, 32, 32], [11904, 624, 48, 32], [12000, 640, 48, 16], [12176, 640, 16, 16], [12544, 640, 160, 16], [12720, 640, 80, 16], [12816, 640, 64, 16], [12096, 640, 32, 32], [12208, 640, 144, 32], [11920, 656, 16, 16], [12000, 656, 64, 16], [12144, 656, 48, 16], [12544, 656, 272, 16], [12832, 656, 48, 16], [11696, 656, 48, 32], [12016, 672, 32, 16], [12224, 672, 144, 16], [12560, 672, 176, 16], [12752, 672, 80, 16], [12848, 672, 32, 16], [11680, 688, 48, 16], [11744, 688, 16, 16], [12576, 688, 176, 16], [12768, 688, 80, 16], [12864, 688, 16, 16], [12224, 688, 160, 32], [11680, 704, 80, 16], [12576, 704, 192, 16], [12784, 704, 80, 16], [12080, 672, 48, 64], [12144, 672, 64, 64], [11728, 720, 16, 16], [12016, 720, 16, 16], [12240, 720, 144, 16], [12592, 720, 288, 16], [12080, 736, 64, 16], [12160, 736, 32, 16], [12608, 736, 288, 16], [11664, 720, 48, 48], [12000, 736, 48, 32], [12240, 736, 160, 32], [12096, 752, 48, 16], [12160, 752, 48, 16], [12608, 752, 208, 16], [12832, 752, 64, 16]]) W.WALLS.push(r);
    spot(11966, 398, 36, 'Step up to', 'the village church', ['A small church among the wheat and tulips.']);
    spot(11836, 518, 36, 'Cross', 'the canal bridge', ['Canals cut the fields into ribbons of colour.']);

    /* GAPEASTMOUNTAINS section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[13008, 288, 16, 16], [13440, 288, 16, 16], [13568, 288, 32, 16], [13888, 288, 16, 16], [13936, 288, 64, 16], [14192, 288, 16, 16], [14240, 288, 32, 16], [12896, 288, 48, 32], [13168, 288, 16, 32], [13264, 288, 32, 32], [13328, 288, 16, 32], [13376, 288, 16, 32], [13808, 288, 48, 32], [12992, 304, 16, 16], [13088, 304, 16, 16], [13232, 304, 16, 16], [13456, 304, 16, 16], [13536, 304, 64, 16], [13920, 304, 16, 16], [14000, 304, 32, 16], [14176, 304, 32, 16], [14224, 304, 32, 16], [13968, 304, 16, 32], [14288, 304, 32, 32], [12928, 320, 80, 16], [13056, 320, 80, 16], [13392, 320, 16, 16], [13424, 320, 64, 16], [13504, 320, 80, 16], [13824, 320, 64, 16], [14176, 320, 64, 16], [12928, 336, 32, 16], [12976, 336, 32, 16], [13040, 336, 16, 16], [13072, 336, 48, 16], [13408, 336, 32, 16], [13456, 336, 32, 16], [13504, 336, 48, 16], [13840, 336, 32, 16], [13888, 336, 112, 16], [14016, 336, 16, 16], [14256, 336, 80, 16], [12960, 352, 32, 16], [13024, 352, 16, 16], [13056, 352, 48, 16], [13488, 352, 16, 16], [13680, 352, 16, 16], [13856, 352, 128, 16], [14000, 352, 48, 16], [14272, 352, 32, 16], [14320, 352, 16, 16], [12976, 368, 16, 16], [13184, 368, 64, 16], [13328, 368, 80, 16], [13872, 368, 16, 16], [13904, 368, 64, 16], [14016, 368, 16, 16], [14256, 368, 48, 16], [13648, 368, 32, 32], [13200, 384, 48, 16], [13280, 384, 144, 16], [13440, 384, 16, 16], [14256, 384, 80, 16], [13216, 400, 32, 16], [13280, 400, 208, 16], [13632, 400, 32, 16], [14272, 400, 64, 16], [12912, 416, 16, 16], [13312, 416, 176, 16], [13632, 416, 16, 16], [14288, 416, 48, 16], [12896, 432, 64, 16], [13312, 432, 144, 16], [13616, 432, 32, 32], [14304, 432, 32, 32], [12928, 448, 32, 16], [13312, 448, 64, 16], [13408, 448, 16, 16], [13712, 448, 48, 16], [13344, 464, 32, 16], [13600, 464, 32, 16], [13712, 464, 32, 16], [13424, 480, 16, 16], [13440, 496, 16, 16], [13024, 576, 16, 32], [13152, 576, 16, 32], [13568, 576, 32, 32], [12944, 592, 16, 16], [13264, 592, 16, 16], [14272, 592, 16, 16], [13088, 576, 32, 48], [12944, 608, 32, 16], [13568, 608, 48, 16], [14240, 608, 64, 16], [13808, 624, 48, 16], [14256, 624, 32, 16], [13792, 640, 16, 16], [13824, 640, 32, 16], [13376, 656, 16, 16], [13584, 656, 16, 16], [13616, 656, 16, 16], [13808, 656, 16, 16], [13024, 672, 32, 16], [13360, 672, 48, 16], [13584, 672, 48, 16], [13024, 688, 48, 16], [13376, 688, 32, 16], [13584, 688, 16, 16], [13616, 688, 16, 16], [14048, 688, 16, 16], [13872, 688, 32, 32], [13008, 704, 64, 16], [13616, 704, 32, 16], [14048, 704, 32, 32], [13008, 720, 32, 16], [12896, 720, 32, 32], [13616, 736, 16, 16], [13664, 736, 48, 16], [14256, 736, 16, 16], [14000, 736, 32, 32], [13632, 752, 96, 16], [14256, 752, 32, 16]]) W.WALLS.push(r);
    spot(13876, 548, 40, 'Look at', 'the waterfall', ['The falls drop through the gorge under the road.']);
    spot(13806, 388, 36, 'Rest at', 'the mountain lake', ['A blue bowl of water under the peaks.']);
    spot(14226, 368, 32, 'Climb to', 'the old tower', ['One tower left, watching the pass.']);

    /* GAPEASTVINEYARDS section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[13120, 1248, 16, 16], [13408, 1248, 16, 16], [13440, 1248, 32, 16], [14192, 1248, 16, 16], [13088, 1264, 64, 16], [13408, 1264, 112, 16], [13712, 1264, 16, 16], [13984, 1264, 32, 16], [14048, 1264, 16, 16], [14144, 1264, 80, 16], [14288, 1264, 48, 16], [13216, 1264, 32, 32], [13088, 1280, 48, 16], [13488, 1280, 32, 32], [13680, 1280, 112, 32], [13088, 1296, 32, 16], [12912, 1312, 16, 16], [13648, 1312, 16, 16], [13712, 1312, 16, 16], [12896, 1328, 48, 16], [13648, 1328, 48, 16], [14288, 1328, 16, 32], [12912, 1344, 16, 16], [13648, 1344, 32, 16], [14192, 1344, 32, 32], [13632, 1360, 16, 16], [13760, 1360, 32, 16], [13808, 1360, 32, 16], [13600, 1376, 32, 16], [13760, 1376, 80, 16], [12944, 1392, 48, 16], [13600, 1392, 16, 16], [14256, 1408, 48, 16], [12960, 1408, 32, 32], [14256, 1424, 32, 16], [13584, 1504, 16, 16], [13568, 1520, 48, 32], [13648, 1536, 32, 16], [13568, 1552, 32, 32], [13648, 1552, 48, 32], [14272, 1568, 48, 16], [13552, 1584, 32, 16], [13664, 1584, 32, 16], [14080, 1584, 48, 32], [14240, 1584, 32, 32], [13312, 1600, 16, 16], [12896, 1600, 32, 32], [13792, 1616, 16, 16], [13520, 1600, 48, 48], [13536, 1648, 64, 16], [13792, 1632, 32, 48], [13584, 1664, 32, 16], [13040, 1664, 32, 32], [13600, 1680, 48, 32], [13600, 1712, 64, 16]]) W.WALLS.push(r);
    spot(13226, 1508, 36, 'Cross', 'the river bridge', ['A stone bridge where the river cuts the vineyards.']);
    spot(13196, 1548, 44, 'Walk', 'the vineyard rows', ['Terraced vines above the river, farmhouses below.']);
    spot(13556, 1408, 36, 'Step up to', 'the hill church', ['A blue dome over the vines.']);

    /* GAPSOUTHERNPLAINS section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[13616, 2448, 16, 16], [14192, 2448, 16, 16], [13552, 2464, 32, 16], [13856, 2464, 16, 16], [13904, 2464, 32, 16], [14128, 2464, 16, 16], [14256, 2464, 80, 16], [14208, 2560, 32, 16], [14208, 2576, 48, 16], [14224, 2592, 32, 16], [14112, 2608, 16, 16], [12928, 2864, 48, 32], [12896, 2896, 48, 16], [12896, 2912, 32, 16]]) W.WALLS.push(r);
    spot(13676, 2798, 44, 'Wander', 'the sunflower field', ['Sunflowers to the horizon, all facing the same way.']);
    spot(13996, 2798, 40, 'Walk', 'the wheat fields', ['Gold wheat, cypress lines, and a long quiet road.']);

    /* GAPWESTCOAST section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[8576, 3168, 64, 16], [8752, 3168, 320, 16], [9792, 3168, 32, 16], [9856, 3168, 32, 32], [8752, 3184, 336, 16], [9776, 3184, 48, 16], [9312, 3168, 32, 48], [8576, 3184, 48, 32], [8864, 3200, 224, 16], [9200, 3200, 16, 16], [9408, 3200, 48, 16], [9600, 3200, 16, 16], [9776, 3200, 128, 16], [8576, 3216, 64, 16], [8896, 3216, 16, 16], [8928, 3216, 128, 16], [9168, 3216, 64, 16], [9408, 3216, 240, 16], [9760, 3216, 96, 16], [9872, 3216, 48, 16], [8576, 3232, 80, 16], [9152, 3232, 48, 16], [9472, 3232, 176, 16], [9760, 3232, 160, 16], [8880, 3232, 176, 32], [9152, 3248, 32, 16], [9488, 3248, 80, 16], [9776, 3248, 80, 16], [9872, 3248, 48, 16], [8576, 3248, 112, 32], [8912, 3264, 160, 16], [9856, 3264, 32, 16], [9952, 3264, 48, 16], [8576, 3280, 80, 16], [8944, 3280, 128, 16], [9376, 3280, 32, 16], [9952, 3280, 64, 16], [8832, 3280, 48, 32], [9776, 3296, 16, 16], [9968, 3296, 32, 16], [9616, 3280, 32, 48], [8576, 3296, 48, 32], [9072, 3312, 48, 32], [9968, 3312, 48, 32], [8576, 3328, 64, 32], [9072, 3344, 32, 16], [8576, 3360, 16, 16], [9392, 3440, 32, 32], [9984, 3440, 32, 32], [9472, 3456, 112, 16], [9744, 3456, 32, 16], [8576, 3472, 32, 16], [9440, 3472, 144, 16], [9728, 3472, 48, 16], [8576, 3488, 64, 16], [9072, 3488, 32, 16], [9440, 3488, 112, 16], [9744, 3488, 32, 16], [8576, 3504, 48, 16], [8752, 3504, 48, 16], [9056, 3504, 96, 16], [9456, 3504, 64, 16], [8720, 3520, 64, 16], [9072, 3520, 112, 16], [9472, 3520, 32, 16], [9984, 3520, 32, 16], [8672, 3536, 16, 16], [9008, 3536, 16, 16], [9072, 3536, 48, 16], [9136, 3536, 48, 16], [9968, 3536, 48, 16], [8736, 3536, 48, 32], [9072, 3552, 16, 16], [9104, 3552, 80, 16], [9968, 3552, 16, 16], [10000, 3552, 16, 16], [8736, 3568, 64, 16], [9056, 3568, 16, 16], [9152, 3568, 48, 16], [8576, 3520, 32, 80], [9680, 3568, 32, 32], [8736, 3584, 128, 16], [8992, 3584, 80, 16], [9168, 3584, 32, 16], [9984, 3568, 32, 48], [8576, 3600, 48, 16], [8736, 3600, 160, 16], [8976, 3600, 80, 16], [9600, 3600, 112, 16], [8576, 3616, 80, 16], [8736, 3616, 144, 16], [8960, 3616, 80, 16], [9200, 3616, 32, 32], [9328, 3616, 16, 32], [9600, 3616, 64, 32], [9776, 3616, 48, 32], [8576, 3632, 304, 16], [8960, 3632, 32, 16], [9008, 3632, 16, 16]]) W.WALLS.push(r);
    spot(9236, 3388, 36, 'Look at', 'the windmill', ['One mill over the wheat, turning slow.']);
    spot(8696, 3588, 40, 'Watch', 'the fishing harbour', ['A stone inlet, two boats, and the whole Atlantic.']);

    /* GAPSOUTHCOAST section painting (ChatGPT, Dave approved Dec 1 2026) */
    for (const r of [[11888, 3168, 80, 16], [12496, 3168, 16, 16], [12528, 3168, 48, 16], [12672, 3168, 32, 16], [11456, 3168, 64, 32], [11600, 3168, 48, 32], [11776, 3184, 16, 16], [11872, 3184, 96, 16], [12448, 3184, 16, 16], [12480, 3184, 96, 16], [12656, 3184, 48, 16], [12720, 3184, 32, 16], [11680, 3200, 112, 16], [11872, 3200, 16, 16], [11904, 3200, 16, 16], [12432, 3200, 64, 16], [12656, 3200, 112, 16], [11648, 3216, 64, 16], [11728, 3216, 16, 16], [11856, 3216, 80, 16], [12032, 3216, 16, 16], [12128, 3216, 16, 16], [12704, 3216, 96, 16], [12640, 3216, 32, 32], [11648, 3232, 48, 16], [11856, 3232, 64, 16], [12000, 3232, 48, 16], [12112, 3232, 64, 16], [12736, 3232, 64, 16], [12432, 3216, 32, 48], [11680, 3248, 32, 16], [11840, 3248, 16, 16], [11872, 3248, 16, 16], [11968, 3248, 96, 16], [12128, 3248, 80, 16], [12272, 3248, 48, 16], [12368, 3248, 32, 16], [12768, 3248, 80, 16], [11968, 3264, 48, 16], [12032, 3264, 16, 16], [12144, 3264, 16, 16], [12176, 3264, 32, 16], [12272, 3264, 32, 16], [12752, 3264, 16, 16], [12800, 3264, 80, 16], [11968, 3280, 32, 16], [12304, 3280, 48, 16], [12832, 3280, 48, 16], [11456, 3200, 32, 112], [12144, 3280, 32, 32], [11936, 3296, 64, 16], [12304, 3296, 32, 16], [12208, 3296, 32, 32], [11920, 3312, 64, 16], [11920, 3328, 16, 16], [11792, 3408, 16, 16], [11776, 3424, 48, 16], [11776, 3440, 16, 16], [11808, 3440, 16, 16], [12240, 3440, 16, 16], [11760, 3456, 48, 16], [11952, 3456, 32, 16], [12208, 3456, 48, 16], [12416, 3456, 48, 32], [11792, 3472, 48, 16], [12128, 3472, 16, 16], [12208, 3472, 32, 16], [12304, 3472, 32, 16], [11920, 3472, 64, 32], [11824, 3488, 16, 16], [12304, 3488, 64, 16], [12864, 3488, 16, 16], [11568, 3504, 32, 16], [11952, 3504, 16, 16], [12336, 3504, 32, 16], [12864, 3504, 32, 32], [11552, 3520, 96, 32], [12704, 3536, 64, 16], [12848, 3536, 48, 32], [11456, 3552, 16, 16], [11488, 3552, 192, 16], [12112, 3552, 48, 16], [12656, 3552, 144, 16], [12096, 3568, 80, 16], [11456, 3568, 208, 32], [11696, 3584, 32, 16], [11984, 3584, 16, 16], [12064, 3584, 80, 16], [12640, 3568, 256, 48], [11840, 3600, 16, 16], [11872, 3600, 16, 16], [11984, 3600, 144, 16], [12320, 3600, 64, 16], [11456, 3600, 256, 32], [11824, 3616, 112, 16], [11968, 3616, 176, 16], [12208, 3616, 208, 16], [12480, 3616, 416, 16], [11456, 3632, 1440, 16]]) W.WALLS.push(r);
    spot(11756, 3548, 40, 'Watch', 'the fishing harbour', ['Boats in a rocky cove, gulls on every post.']);
    spot(12606, 3568, 40, 'Walk', 'the cliff beach', ['A pocket of sand between the cliffs.']);
    /* ---- Euroville townsfolk & critters (placed on live town plazas and pastures) ---- */
    W.TOWNSFOLK = W.TOWNSFOLK || [];
    W.CRITTERS = W.CRITTERS || [];
    W.TOWNSFOLK.push(
      { id: 'euro-ella', name: 'Ella', home: [7800, 2670], street: [7540, 8220], look: { skin: '#c68863', hair: '#2a1c12', shirt: '#d94f30', pants: '#33526e' }, job: 'I sell crepes by the Eiffel Tower.', fact: 'The tower is even taller up close.', lines: ['Crepe?', 'Best view in Paris, right here.'] },
      { id: 'euro-luc', name: 'Luc', home: [7340, 2720], street: [7220, 7720], look: { skin: '#b07a4e', hair: '#17130f', shirt: '#2e7d4f', pants: '#5a4632' }, job: 'I walk this street every morning.', fact: 'Paris mornings smell like bread.', lines: ['Bonjour!', 'The boulangerie opens early. Follow your nose.'] },
      { id: 'euro-nigel', name: 'Nigel', home: [8780, 2060], street: [8540, 9080], look: { skin: '#8a5a34', hair: '#120d0b', shirt: '#2b5ea7', pants: '#d8d2c4' }, job: 'I point people at Big Ben.', fact: 'Do not be late. The bell will tell on you.', lines: ['Mind the gap.', 'Big Ben keeps excellent time, you know.'] },
      { id: 'euro-mae', name: 'Mae', home: [7560, 1780], street: [7360, 7760], look: { skin: '#e8b48c', hair: '#6b4423', shirt: '#e56aa0', pants: '#3c5a78' }, job: 'I knit on the quay by the harbour.', fact: 'Watch the ferry come in from E2 Island.', lines: ['Lovely day for a stroll.', 'The ferry is free anytime.'] },
      { id: 'euro-daan', name: 'Daan', home: [8060, 1200], street: [7920, 8320], look: { skin: '#f0c8a0', hair: '#b5522a', shirt: '#c22f4e', pants: '#efe6d0' }, job: 'I mind the windmills and the tulips.', fact: 'Four mills, one very happy village.', lines: ['The tulips are in season!', 'Stay on the path. The bulbs thank you.'] },
      { id: 'euro-lotte', name: 'Lotte', home: [7860, 1290], street: [7700, 8040], look: { skin: '#6e4525', hair: '#0e0e12', shirt: '#3f8f8a', pants: '#4a3626' }, job: 'I wait for the Euroville Express.', fact: 'The station clock is never wrong.', lines: ['Train is on time today.', 'Need a ticket? Just hop on when it stops.'] },
      { id: 'euro-ines', name: 'Inés', home: [7660, 3300], street: [7480, 7960], look: { skin: '#ffd9b3', hair: '#e3c565', shirt: '#e8b93b', pants: '#8a3324' }, job: 'I sketch the Sagrada Familia from the plaza.', fact: 'Every spire is a different daydream.', lines: ['Look up. Then look up again.', 'Tapas and market stalls are just east of here.'] },
      { id: 'euro-giulia', name: 'Giulia', home: [10240, 2900], street: [10040, 10520], look: { skin: '#a0663a', hair: '#571f14', shirt: '#7a3fa0', pants: '#26324a' }, job: 'I walk from the Colosseum to the Pantheon.', fact: 'Rome is a museum you can live in.', lines: ['Ciao!', 'Gelato first, ruins second.'] },
      { id: 'euro-enzo', name: 'Enzo', home: [13480, 2240], street: [13300, 13720], look: { skin: '#b07a4e', hair: '#2a1c12', shirt: '#d94f30', pants: '#5a4632' }, job: 'I punt a gondola when the mood is right.', fact: 'Venice sounds like water and footsteps.', lines: ['The campo is for talking.', 'Visit the mask and glass shops nearby.'] },
      { id: 'euro-greta', name: 'Greta', home: [11960, 1540], street: [11740, 12260], look: { skin: '#8a5a34', hair: '#17130f', shirt: '#2e7d4f', pants: '#d8d2c4' }, job: 'I walk through the Brandenburg Gate twice a day.', fact: 'Straight through the columns, then coffee.', lines: ['Guten Tag.', 'The bakery and beer garden are just south of the gate.'] },
      { id: 'euro-annika', name: 'Annika', home: [9220, 1040], street: [9040, 9460], look: { skin: '#f0c8a0', hair: '#6b4423', shirt: '#e56aa0', pants: '#efe6d0' }, job: 'I live in a chalet with too many flowers.', fact: 'The Alps start right behind the village.', lines: ['Cocoa is always the right idea.', 'Skiing and fondue are right up the road.'] },
      { id: 'euro-pierre', name: 'Pierre', home: [8780, 2630], street: [8600, 8980], look: { skin: '#6e4525', hair: '#b5522a', shirt: '#c22f4e', pants: '#4a3626' }, job: 'I walk the lavender rows at dusk.', fact: 'Purple as far as you can see.', lines: ['Smell that? Provence.', 'The villa garden is open. Wander.'] },
      { id: 'euro-chiara', name: 'Chiara', home: [11660, 2480], street: [11480, 11880], look: { skin: '#ffd9b3', hair: '#0e0e12', shirt: '#3f8f8a', pants: '#8a3324' }, job: 'I pick grapes and argue about lunch.', fact: 'The vines run all the way to Pisa.', lines: ['Sit. The hill will wait.', 'The enoteca down the lane is worth a visit.'] },
      { id: 'euro-nikos', name: 'Nikos', home: [13080, 1120], street: [12920, 13360], look: { skin: '#d9a066', hair: '#e3c565', shirt: '#e8b93b', pants: '#22242c' }, job: 'I sweep the temple steps.', fact: 'White houses, blue doors, loud sea.', lines: ['Kalimera.', 'The hill breeze does half my job.'] },
      { id: 'euro-iris', name: 'Iris', home: [14020, 3580], street: [13900, 14160], look: { skin: '#a0663a', hair: '#3a3a40', shirt: '#4a4e57', pants: '#26324a' }, job: 'I keep the little lighthouse lit.', fact: 'Ships like a friendly wink at dusk.', lines: ['The channel is pretty from up here.', 'Watch your step on the rocks.'] },
      { id: 'euro-helen', name: 'Helen', home: [10220, 3580], street: [10020, 10460], look: { skin: '#f0c4a0', hair: '#571f14', shirt: '#7a3fa0', pants: '#1c2a20' }, job: 'I rent umbrellas and opinions.', fact: 'The sand here is gold, not beige.', lines: ['Towel? Umbrella? Both?', 'The water is friendlier than it looks.'] },
      { id: 'euro-otto', name: 'Otto', home: [12140, 1000], street: [11980, 12300], look: { skin: '#8a5a34', hair: '#2a1c12', shirt: '#d94f30', pants: '#d8d2c4' }, job: 'I open the observatory dome on clear nights.', fact: 'The aurora sometimes visits.', lines: ['Look up after dark.', 'Step inside the Observatory for the star chart.'] }
    );
    W.CRITTERS.push(
      { id: 'euro-cow-1', kind: 'cow', name: 'Daisy', home: [8740, 3220], range: 50, lines: ['Moo.'] },
      { id: 'euro-cow-2', kind: 'cow', name: 'Bella', home: [8820, 3260], range: 50, lines: ['Moo.'] },
      { id: 'euro-sheep-1', kind: 'sheep', name: 'Woolly', home: [8950, 3290], range: 50, lines: ['Baa.'] },
      { id: 'euro-sheep-2', kind: 'sheep', name: 'Cloud', home: [9040, 3340], range: 50, lines: ['Baa.'] },
      { id: 'euro-chicken-1', kind: 'chicken', name: 'Pip', home: [9140, 3220], range: 28, lines: ['Cluck cluck.'] },
      { id: 'euro-pig-1', kind: 'pig', name: 'Otto', home: [9240, 3270], range: 28, lines: ['Oink.'] },
      { id: 'euro-cow-3', kind: 'cow', name: 'Tusca', home: [9340, 3340], range: 50, lines: ['Moo.'] },
      { id: 'euro-sheep-3', kind: 'sheep', name: 'Vine', home: [9420, 3260], range: 50, lines: ['Baa.'] },
      { id: 'euro-llama-1', kind: 'llama', name: 'Lulu', home: [8880, 3380], range: 50, lines: ['… (a very European llama)'] }
    );

    /* Only real entrances cut through the painted-building collision layer.
       Look markers and NPC homes must not create walk-through holes in roofs. */
    const openings = [
      [10640, 430, 48, 60],   /* Black Forest manor courtyard out to the lane */
      /* Harbour Town's photo mask closed the paved passage between the west
         cottage and statue garden, then sealed the south exit behind the hedge.
         Keep the visible alley and the east-side street opening walkable. */
      [7248, 1488, 48, 160],
      [7504, 1632, 48, 160],
      /* The east-field cobble lane was pinched shut by a broad garden-mask
         rectangle at the west Harbour/London seam. */
      [8224, 2016, 128, 208],
    ];
    for (const b of W.BUILDINGS) if (b.enter) openings.push([b.x + (b.door === undefined ? b.w / 2 : b.door) - 26, b.y + b.h - 8, 52, 46]);
    const clipOut = (a, b) => {
      const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
      const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
      if (x2 <= x1 || y2 <= y1) return [a];
      const out = [];
      if (y1 > a[1]) out.push([a[0], a[1], a[2], y1 - a[1]]);
      if (y2 < a[1] + a[3]) out.push([a[0], y2, a[2], a[1] + a[3] - y2]);
      const my = Math.max(a[1], y1), mh = Math.min(a[1] + a[3], y2) - my;
      if (x1 > a[0]) out.push([a[0], my, x1 - a[0], mh]);
      if (x2 < a[0] + a[2]) out.push([x2, my, a[0] + a[2] - x2, mh]);
      return out;
    };
    for (const o of openings) {
      const next = [];
      for (const r of W.WALLS) for (const part of clipOut(r, o)) next.push(part);
      W.WALLS.length = 0;
      for (const r of next) W.WALLS.push(r);
    }

  }


  function inEuro(x, y) {
    return x >= X0 && y >= Y0 && x < X0 + TW * T && y < Y0 + TH * T;
  }

  function goto(which) {
    const w = String(which || '').toLowerCase();
    const game = window.E2Game;
    if (w === 'ski') {
      const x = Z.alps[0] + 8, y = Z.alps[1] + 36;
      if (game && game.go) game.go(x, y);
      const P = game && game.P;
      if (P) { P.dir = 0; P.car = null; P.ride = null; P.mount = null; P.train = false; }
      return [x, y];
    }
    if (w === 'ferry-e2' || w === 'ferry-euro') {
      const d = w === 'ferry-e2' ? FERRY_E2 : FERRY_EURO;
      const x = d.stand[0], y = d.stand[1];
      if (game && game.go) game.go(x, y);
      const P = game && game.P;
      if (P) { P.dir = w === 'ferry-e2' ? 2 : 1; P.car = null; P.ride = null; P.mount = null; P.train = false; }
      return [x, y];
    }
    const key = ({ euroville: 'station', paris: 'paris', rome: 'rome', london: 'london',
      venice: 'venice', alps: 'alpine_village', berlin: 'berlin', barcelona: 'barcelona',
      pisa: 'pisa', dutch: 'dutch', windmills: 'dutch', station: 'station',
      geneva: 'geneva', observatory: 'observatory', greek: 'greek',
      lighthouse: 'lighthouse', eurolight: 'lighthouse', beaches: 'beaches', castle: 'castle_w',
      sagrada: 'barcelona', blackforest: 'black_forest', village: 'alpine_village',
      tuscany: 'tuscany', provence: 'provence', bridge: 'london', harbor: 'harbor', harbour: 'harbor' })[w] || 'station';
    const p = Z[key] || Z.station;
    const south = { paris: 28, london: 36, rome: 48, barcelona: 32, pisa: 24,
      alps: 40, observatory: 28, station: 40, euroville: 40, greek: 36,
      lighthouse: 28, castle_w: 40, black_forest: 40, tuscany: 32, beaches: 24 }[key] || 32;
    let x = p[0], y = p[1] + south;
    if (key === 'london') x = p[0] - 10;
    if (game && game.freeSpot) {
      const s = game.freeSpot(x, y);
      if (s) { x = s[0]; y = s[1]; }
    }
    if (game && game.go) game.go(x, y);
    const P = game && game.P;
    if (P) { P.dir = 0; P.car = null; P.ride = null; P.mount = null; P.train = false; }
    return [x, y];
  }

  function bindFerry(c) { if (c) ferryCar = c; }

  function ferryCarRef() {
    if (ferryCar) return ferryCar;
    const cars = window.E2Game && window.E2Game.cars;
    if (!cars) return null;
    ferryCar = cars.find(c => c.name === 'Euroville Ferry') || null;
    return ferryCar;
  }

  function pathLen(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return d;
  }

  function alongPath(pts, u) {
    const total = pathLen(pts), tgt = Math.max(0, Math.min(1, u)) * total;
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d + seg >= tgt || i === pts.length - 1) {
        const t = seg ? (tgt - d) / seg : 1;
        const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
        const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
        const ix = pts[i][0] - pts[i - 1][0], iy = pts[i][1] - pts[i - 1][1], L = Math.hypot(ix, iy) || 1;
        return { x, y, ix: ix / L, iy: iy / L };
      }
      d += seg;
    }
    const last = pts[pts.length - 1], prev = pts[pts.length - 2] || last;
    const ix = last[0] - prev[0], iy = last[1] - prev[1], L = Math.hypot(ix, iy) || 1;
    return { x: last[0], y: last[1], ix: ix / L, iy: iy / L };
  }

  function headingDir(ix, iy) {
    return Math.abs(ix) >= Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0);
  }

  function ferryActive() { return !!(ferryRide && ferryRide.on); }

  /* Boarding is allowed from the pier (any side / either end), the ticket sign, or the boat hull. */
  function ferryHit(d, x, y) {
    const [px, py, pw, ph] = d.pier;
    if (x >= px - 24 && x <= px + pw + 24 && y >= py - 28 && y <= py + ph + 28) return true;
    if (Math.hypot(x - (d.sign[0] + 16), y - (d.sign[1] + 13)) < 52) return true;
    if (Math.abs(x - d.moor[0]) < 96 && Math.abs(y - d.moor[1]) < 44) return true;
    return false;
  }
  function ferryBoardAt(x, y) {
    if (ferryHit(FERRY_E2, x, y)) return { snd: 'ferry_to_euro', label: 'Take the ferry', what: 'to Euroville', lines: ['The Euroville ferry is free. All aboard for the sail east.'], li: 0, room: null, name: 'me' };
    if (ferryHit(FERRY_EURO, x, y)) return { snd: 'ferry_to_e2', label: 'Take the ferry', what: 'to E2', lines: ['The E2 ferry is free. Settle in for the sail back to the island.'], li: 0, room: null, name: 'me' };
    return null;
  }
  function ferryNoSwim(x, y) {
    const zone = d => {
      const [px, py, pw, ph] = d.pier;
      const minX = Math.min(px - 28, d.moor[0] - 100);
      const maxX = Math.max(px + pw + 28, d.moor[0] + 100);
      const minY = Math.min(py - 36, d.moor[1] - 50);
      const maxY = Math.max(py + ph + 36, d.moor[1] + 50);
      return x >= minX && x <= maxX && y >= minY && y <= maxY;
    };
    return zone(FERRY_E2) || zone(FERRY_EURO);
  }
  function startFerry(dest) {
    const game = window.E2Game, P = game && game.P;
    if (!P || (game.room && game.room())) return;
    if (ferryActive()) return;
    const c = ferryCarRef();
    if (!c) return;
    if (c.remote) { if (game.banner) game.banner('The ferry is already crossing', 'Please wait a moment', 1800); return; }
    const toEuro = dest !== 'e2';
    const path = toEuro ? FERRY_PATH.slice() : FERRY_PATH.slice().reverse();
    const start = path[0];
    if (P.car && P.car !== c) { P.car.v = 0; P.car = null; }
    P.ride = null; P.mount = null; P.train = false;
    c.scripted = true;
    c.x = start[0]; c.y = start[1]; c.v = 0; c.t = Date.now();
    const first = alongPath(path, 0.02);
    c.ix = first.ix; c.iy = first.iy; c.dir = headingDir(first.ix, first.iy);
    P.car = c; P.x = c.x; P.y = c.y; P.dir = c.dir; P.mv = false;
    ferryRide = { on: true, t: 0, dur: FERRY_DUR, path, dest: toEuro ? 'euro' : 'e2' };
    if (game.banner) game.banner(toEuro ? 'Sailing to Euroville' : 'Sailing to E2', 'Press E to skip the crossing', 2600);
    try { if (window.sfx && sfx.car) sfx.car(); } catch (e) {}
  }

  function ferryFinish() {
    if (!ferryRide || !ferryRide.on) return;
    const dest = ferryRide.dest === 'e2' ? FERRY_E2 : FERRY_EURO;
    const game = window.E2Game, P = game && game.P, c = ferryCarRef();
    ferryRide.on = false;
    if (c) { c.x = dest.moor[0]; c.y = dest.moor[1]; c.dir = dest.dir; c.v = 0; c.ix = 0; c.iy = 0; c.t = Date.now(); }
    if (P) {
      if (P.car === c) P.car = null;
      P.ride = null;
      P.x = dest.stand[0]; P.y = dest.stand[1];
      P.dir = dest === FERRY_E2 ? 1 : 2; /* face inland: E2 west toward land, Euro east toward London */
      P.mv = false;
    }
    if (dest === FERRY_E2 && window.E2Game && window.E2Game.boardDone) window.E2Game.boardDone('euro_return');
    ferryRide = null;
    if (game && game.banner) game.banner(dest === FERRY_EURO ? 'Euroville Harbour' : 'E2 Ferry Dock', 'You have arrived. The ferry is free anytime.', 2400);
    try { if (window.sfx && sfx.out) sfx.out(); } catch (e) {}
  }

  function ferrySkip() { if (ferryActive()) ferryFinish(); }

  function ferryTick(dt) {
    if (!ferryActive()) return;
    const c = ferryCarRef(), game = window.E2Game, P = game && game.P;
    if (!c || !P) { ferryFinish(); return; }
    ferryRide.t += dt;
    const u = Math.min(1, ferryRide.t / ferryRide.dur);
    const p = alongPath(ferryRide.path, u);
    c.x = p.x; c.y = p.y; c.ix = p.ix; c.iy = p.iy;
    c.dir = headingDir(p.ix, p.iy);
    c.v = 580; c.t = Date.now();
    P.x = c.x; P.y = c.y; P.dir = c.dir; P.mv = false; P.car = c;
    if (u >= 1) ferryFinish();
  }

  /* ---------- The Euro Express: a high-speed train running the LOOP ----------
     Dave, Dec 1 2026: "Run a high-speed train on the Euro loop stopping at each
     section." One scripted fleet car (kind 'train') follows the LOOP polyline
     (the same line drawRail paints), eases into every stop, dwells, and carries
     the player like the ferry does. Motion is per-client, same as the island
     E2 Express. */
  const STOP_NAMES = { station: 'Euroville Station', dutch: 'Dutch Canals', alpine_village: 'Alpine Village', tunnel: 'Alpine Tunnel', observatory: 'The Observatory', berlin: 'Berlin', venice: 'Venice', pisa: 'Pisa', tuscany: 'Tuscany', rome: 'Rome', barcelona: 'Barcelona', provence: 'Provence', paris: 'Paris', london: 'London' };
  let xtrain = null;
  const xt = { dist: 0, speed: 0, dwell: 0, stop: 0, riding: false, path: null, cum: null, total: 0 };
  function bindTrain(c) {
    xtrain = c;
    xt.path = LOOP.map(k => Z[k]);
    xt.path.push(xt.path[0]);
    xt.cum = [0];
    for (let i = 1; i < xt.path.length; i++) xt.cum.push(xt.cum[i - 1] + Math.hypot(xt.path[i][0] - xt.path[i - 1][0], xt.path[i][1] - xt.path[i - 1][1]));
    xt.total = xt.cum[xt.cum.length - 1];
    xt.dist = 0; xt.stop = 0; xt.dwell = 3;
    const p = trainPoint(0);
    c.x = p.x; c.y = p.y; c.dir = headingDir(p.ix, p.iy); c.v = 0;
  }
  function trainPoint(d) {
    const P = xt.path, C = xt.cum;
    d = ((d % xt.total) + xt.total) % xt.total;
    let i = 1; while (i < C.length - 1 && C[i] < d) i++;
    const segLen = C[i] - C[i - 1] || 1, u = (d - C[i - 1]) / segLen;
    const a = P[i - 1], b = P[i];
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, ix: (b[0] - a[0]) / segLen, iy: (b[1] - a[1]) / segLen };
  }
  function trainTick(dt) {
    if (!xtrain || !xt.path) return;
    const game = window.E2Game, P = game && game.P;
    const nextStopDist = xt.cum[(xt.stop + 1) % LOOP.length === 0 ? LOOP.length : xt.stop + 1];
    let target = 0;
    if (xt.dwell > 0) {
      xt.dwell -= dt;
      if (xt.dwell <= 0 && xt.riding && P && game.banner) game.banner(STOP_NAMES[LOOP[(xt.stop + 1) % LOOP.length]], 'Next stop', 1800);
    } else {
      const remain = nextStopDist - xt.dist;
      target = remain < 320 ? Math.max(46, 380 * remain / 320) : 380;
      xt.speed += (target - xt.speed) * Math.min(1, dt * 2.4);
      xt.dist += xt.speed * dt;
      if (xt.dist >= nextStopDist) {
        xt.dist = nextStopDist;
        xt.stop = (xt.stop + 1) % LOOP.length;
        xt.speed = 0; xt.dwell = 8;
        if (xt.dist >= xt.total - 0.5) xt.dist = 0;
        if (xt.riding && P && game.banner) game.banner(STOP_NAMES[LOOP[xt.stop]], 'Now arriving', 2000);
      }
    }
    const p = trainPoint(xt.dist);
    xtrain.x = p.x; xtrain.y = p.y; xtrain.ix = p.ix; xtrain.iy = p.iy;
    xtrain.dir = headingDir(p.ix, p.iy);
    xtrain.v = xt.speed; xtrain.t = Date.now();
    if (xt.riding) {
      if (!P || (game.room && game.room()) || Math.hypot(P.x - xtrain.x, P.y - xtrain.y) > 260) { xt.riding = false; }
      else { P.x = xtrain.x; P.y = xtrain.y; P.dir = xtrain.dir; P.mv = false; }
    }
  }
  function trainRideTick() { return xt.riding; }
  function trainRiding() { return xt.riding; }
  function trainBoardAt(x, y) {
    if (!xtrain || xt.dwell <= 0 || xt.riding) return null;
    const s = xt.path[xt.stop];
    if (Math.hypot(x - s[0], y - s[1]) < 78) return { snd: 'eurotrain', label: 'Board the', what: 'Euro Express', lines: ['The Euro Express loops all of Euroville. All aboard.'], li: 0, room: null, name: 'me' };
    return null;
  }
  function boardTrain() {
    const game = window.E2Game, P = game && game.P;
    if (!P || !xtrain || xt.dwell <= 0 || xt.riding) return;
    if (P.car) { P.car.v = 0; P.car = null; }
    P.ride = null; P.mount = null; P.train = false;
    xt.riding = true;
    if (window.E2Game && window.E2Game.boardDone) window.E2Game.boardDone('euro_train');
    if (xt.dwell < 3) xt.dwell = 3;
    P.x = xtrain.x; P.y = xtrain.y; P.dir = xtrain.dir; P.mv = false;
    if (game.banner) game.banner('Euro Express', 'All aboard', 1600);
    try { if (window.sfx && sfx.door) sfx.door(); } catch (e) {}
  }
  function alightTrain() {
    const game = window.E2Game, P = game && game.P;
    if (!xt.riding || !P) return;
    if (xt.dwell <= 0) { if (game.banner) game.banner('The Euro Express is moving', 'Wait for the next stop', 1500); return; }
    xt.riding = false;
    const s = xt.path[xt.stop];
    P.x = s[0]; P.y = s[1] + 14; P.dir = 0; P.mv = false;
    if (game.banner) game.banner(STOP_NAMES[LOOP[xt.stop]], 'You have arrived', 1600);
    try { if (window.sfx && sfx.out) sfx.out(); } catch (e) {}
  }

  const VIADUCTS = [[9850, 961], [11306, 939], [8887, 3071]];
  let viaductIm = null;
  function drawRail(g, cam, vw, vh) {
    const pts = LOOP.map(k => Z[k]);
    if (!pts.length) return;
    const x0 = cam.x, y0 = cam.y, x1 = cam.x + vw, y1 = cam.y + vh;
    if (!viaductIm && typeof Image !== 'undefined') { viaductIm = new Image(); viaductIm.src = 'euro-viaduct.webp?v=1'; }
    g.save();
    if (viaductIm && viaductIm.complete && viaductIm.naturalWidth) {
      g.imageSmoothingEnabled = true;
      for (const [vx, vy] of VIADUCTS) {
        const bx = Math.round(vx - 115), by = Math.round(vy - 22);
        if (bx + 231 < x0 || bx > x1 || by + 81 < y0 || by > y1) continue;
        g.drawImage(viaductIm, bx - x0, by - y0, 231, 81);
      }
      g.imageSmoothingEnabled = false;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (Math.max(a[0], b[0]) < x0 - 16 || Math.min(a[0], b[0]) > x1 + 16 || Math.max(a[1], b[1]) < y0 - 16 || Math.min(a[1], b[1]) > y1 + 16) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      const st = Math.max(1, Math.round(L / 6));
      g.fillStyle = '#8f7a5e';
      for (let k = 0; k <= st; k++) {
        const t = k / st, x = a[0] + dx * t - x0, y = a[1] + dy * t - y0;
        if (x < -12 || x > vw + 12 || y < -12 || y > vh + 12) continue;
        g.fillRect(Math.round(x - 4), Math.round(y - 4), 9, 9);
      }
      g.fillStyle = '#6a4a2e';
      for (let k = 0; k <= st; k++) {
        const t = k / st, x = a[0] + dx * t - x0, y = a[1] + dy * t - y0;
        if (x < -12 || x > vw + 12 || y < -12 || y > vh + 12) continue;
        for (let q = -4; q <= 4; q++) g.fillRect(Math.round(x + nx * q), Math.round(y + ny * q), 1, 1);
      }
      g.strokeStyle = '#50505c'; g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(a[0] + nx * 3 - x0, a[1] + ny * 3 - y0);
      g.lineTo(b[0] + nx * 3 - x0, b[1] + ny * 3 - y0);
      g.moveTo(a[0] - nx * 3 - x0, a[1] - ny * 3 - y0);
      g.lineTo(b[0] - nx * 3 - x0, b[1] - ny * 3 - y0);
      g.stroke();
    }
    g.restore();
  }

  function drawClouds(g, cam, vw, vh, clock) {
    const [ax, ay] = GATE, [bx, by] = Z.station;
    for (let i = 1; i <= 8; i++) {
      const t = i / 9;
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (x < cam.x - 20 || y < cam.y - 20 || x > cam.x + vw + 20 || y > cam.y + vh + 20) continue;
      const bob = Math.sin(clock * 1.4 + i * 0.7) * 3;
      const spr = window.E2Art && E2Art.prop('euroCloud', 0);
      if (spr) g.drawImage(spr, x - 14 - cam.x, y - 8 - cam.y + bob);
    }
  }

  function drawAurora(g, cam, vw, vh, clock, night) {
    if (!night) return;
    const [ox, oy] = Z.observatory;
    if (cam.x > ox + 400 || cam.x + vw < ox - 400 || cam.y > oy + 300 || cam.y + vh < oy - 200) return;
    g.save();
    g.globalAlpha = 0.22 + Math.sin(clock * 0.7) * 0.06;
    const grd = g.createLinearGradient(ox - 200 - cam.x, oy - 180 - cam.y, ox + 200 - cam.x, oy - 20 - cam.y);
    grd.addColorStop(0, 'rgba(80,255,170,0)');
    grd.addColorStop(0.4, 'rgba(80,255,170,1)');
    grd.addColorStop(0.7, 'rgba(180,120,255,1)');
    grd.addColorStop(1, 'rgba(180,120,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(ox - 220 - cam.x, oy - 10 - cam.y);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = ox - 220 + 440 * t - cam.x;
      const y = oy - 160 - Math.sin(t * 3.1 + clock * 0.8) * 28 - cam.y;
      g.lineTo(x, y);
    }
    g.lineTo(ox + 220 - cam.x, oy - 10 - cam.y);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawJet(g, cam, vw, vh, clock) {
    const [gx, gy] = Z.geneva;
    if (gx < cam.x - 30 || gy < cam.y - 80 || gx > cam.x + vw + 30 || gy > cam.y + vh + 30) return;
    const h = 54 + Math.sin(clock * 3) * 4;
    g.save();
    g.globalAlpha = 0.75;
    g.fillStyle = '#d8f0ff';
    g.beginPath();
    g.moveTo(gx - 3 - cam.x, gy - cam.y);
    g.lineTo(gx - cam.x, gy - h - cam.y);
    g.lineTo(gx + 3 - cam.x, gy - cam.y);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(200,230,255,0.5)';
    g.beginPath(); g.arc(gx - cam.x, gy - h - cam.y, 8 + Math.sin(clock * 5), 0, 6.3); g.fill();
    g.restore();
  }

  function draw(g, cam, vw, vh, clock, night) {
    drawClouds(g, cam, vw, vh, clock);
    drawRail(g, cam, vw, vh);
    drawJet(g, cam, vw, vh, clock);
    drawAurora(g, cam, vw, vh, clock, night);
  }

  if (window.E2World) install();

  return { TX0, TY0, TW, TH, X0, Y0, Z, GATE, LOOP, inEuro, goto, draw, drawGround, drawAirfield, setMap, paintedGround, drawRail, drawClouds, drawAurora, drawJet, install, FLIGHT,
    FERRY_E2, FERRY_EURO, FERRY_PATH, bindFerry, startFerry, ferryTick, ferrySkip, ferryActive, ferryBoardAt, ferryNoSwim,
    bindTrain, trainTick, trainRideTick, trainRiding, trainBoardAt, boardTrain, alightTrain };
})();
