/* E2 World 2D: Euroville, a new island southeast of E2, reached by flying or the east-cape ferry.
   Positions are absolute world pixels in the expanded map (no OX shift).
   Landmark sprites are painted webp buildings in the Main Street / Chateau style. */
window.E2Euro = (() => {
  const T = 16;
  const TX0 = 414, TY0 = 22, TW = 448, TH = 224;
  const X0 = TX0 * T, Y0 = TY0 * T;
  /* image pixels per world pixel (same ratio as the Chateau / Lighthouse). */
  const S = 2.25;

  const Z = {
    station: [7844, 1264], dutch: [8058, 1140], london: [8344, 1664], harbor: [7514, 1784],
    castle_w: [9236, 1440] /* moved Dec 2 2026 onto the painted castlew plateau */, paris: [7228, 2708], provence: [8774, 2574],
    barcelona: [7566, 3280], alps: [10065, 782], alpine_village: [9204, 997],
    pine_forest: [9491, 854], tunnel: [10495, 925], tunnel2: [12344, 884],
    black_forest: [10676, 438] /* moved Dec 2 2026 onto the painted Black Forest manor */, geneva: [11186, 1898], castle_e: [10416, 1448] /* moved Dec 2 2026 onto the painted castlee plateau */,
    rome: [10208, 2861], beaches: [10208, 3578], tuscany: [11642, 2431],
    pisa: [12236, 1918] /* moved Dec 2 2026: the painting paints no tower, the sprite stands on its green field */, venice: [13616, 2208], berlin: [11928, 1499],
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

  function install() {
    const W = window.E2World;
    if (!W || W._euro) return;
    W._euro = true;
    W._euro2 = true;

    const D = W.DECALS, P = W.PROPS, Pl = W.PLACES, V = W.VEHICLES;
    W.SPOTS = W.SPOTS || [];
    const Sp = W.SPOTS;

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
    dec('farmland', 10664, 2024, 260, 160);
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
    bld('euro-bigben', 'euro-bigben.webp', lx - 30, ly, 242, 520, baseSol(242, 520, 0.7, 22));
    bld('euro-bridge', 'euro-towerbridge.webp', lx + 170, ly + 70, 520, 262, [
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
      ['Sailboat Aegean 1', 12664, 3360], ['Sailboat Aegean 2', 12707, 3509]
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
    shop('euro-prop-phonebox', 'euro-prop-phonebox.webp', 8740, 1860, 107, 220, 'the red phone box', ['It still works. Maybe. The paint definitely works.']);
    shop('euro-prop-phonebox-2', 'euro-prop-phonebox.webp', 8840, 1860, 107, 220, null, null);
    shop('euro-shop-pub', 'euro-shop-pub.webp', 8990, 1860, 508, 499, 'The Crown', ['A proper pub. The sign swings, the windows glow.']);
    shop('euro-shop-teashop', 'euro-shop-teashop.webp', 9280, 1850, 600, 460, 'the tea shop', ['Steep & Co. Teapots in the window, scones in the air.']);
    prop('lamp', 8680, 1868, 6, 4); prop('lamp', 9130, 1868, 6, 4); prop('bench', 9110, 1884, 26, 6);

    /* ---- Harbour Town (Dave, Nov 30 2026): the ferry landing rebuilt from his
       Mediterranean harbour picture: dock, fountain plaza, clock tower, church
       on the rise, market stalls, red-roof houses, a river east to the lake,
       and a lighthouse on the south point. London moved east across the river. ---- */
    /* harbour street decals removed Dec 1 2026: under the painted Harbour Town. */
    bld('euro-harbour-house', 'euro-house-med.webp', 7660, 1780, 168, 179, baseSol(168, 179, 0.7, 20));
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
    shop('euro-shop-bakery-de', 'euro-shop-bakery-de.webp', 11744, 1750, 524, 500, 'the bakery', ['Bäckerei. Pretzels in the window, rye in the oven.']);
    shop('euro-shop-currywurst', 'euro-shop-currywurst.webp', 12010, 1750, 480, 370, 'the currywurst stand', ['A yellow kiosk, a paper tray, no need for a speech.']);
    shop('euro-shop-beergarden', 'euro-shop-beergarden.webp', 12550, 1740, 600, 398, 'the beer garden', ['Biergarten benches, a shade of trees, a very large mug.']);
    prop('lamp', 11884, 1764, 6, 4); prop('lamp', 12144, 1764, 6, 4); prop('bench', 11880, 1776, 26, 6);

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
    shop('euro-shop-lakeside', 'euro-shop-lakeside.webp', 9384, 2144, 526, 500, 'Café Lac', ['A pavilion by the water. The swans are regulars.']);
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
    place('euro-airfield', 'Airfield', 7530, 1510, 130);
    place('euro-paris', 'Paris · Eiffel Tower', px, py, 340);
    place('euro-london', 'London · Big Ben', lx, ly, 460);
    place('euro-rome', 'Rome · Colosseum', rx, ry, 300);
    place('euro-venice', 'Venice · Canals', vx, vy, 320);
    place('euro-alps', 'Swiss Alps', Z.alps[0], Z.alps[1], 220);
    place('euro-dutch', 'Dutch Tulip Fields', dx, dy, 480);
    place('euro-barcelona', 'Barcelona · Sagrada Familia', bx, by, 460);
    place('euro-tuscany', 'Tuscany & Pisa', ps, psy, 140);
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
    spot(lx - 50, ly + 12, 28, 'Look at', 'Big Ben', ['The clock is right twice a day. Maybe more.']);
    spot(lx + 170, ly + 70, 40, 'Walk', 'Tower Bridge', ['The high walkway looks out over the water.']);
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
    spot(GATE[0], GATE[1], 36, 'Read', 'the Euroville sign', ['Euroville this way, fly southeast, or take the ferry from the dock on the east cape.', 'The Plane at the east airfield can get you there.']);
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
    V.push(['Euroville Plane', 'plane', '#2f6fe0', '#ffd23f', 7380, 1510]);
    V.push(['Euroville Plane 2', 'plane', '#3fae5a', '#ffffff', 7440, 1510]);
    V.push(['Euroville Plane 3', 'plane', '#f2b93b', '#121c3c', 7500, 1510]);
    V.push(['Euroville Plane 4', 'plane', '#8a5ad8', '#ffffff', 7560, 1510]);
    V.push(['Euroville Plane 5', 'plane', '#e0604f', '#ffffff', 7620, 1510]);
    V.push(['Euroville Plane 6', 'plane', '#d8232a', '#ffffff', 7680, 1510]);
    V.push(['Paris Hatch', 'hatch', '#e0604f', '#f8e4b1', px + 90, py + 40]);
    V.push(['Rome Scooter', 'buggy', '#2f9a7a', '#121c3c', rx - 100, ry + 40]);
    V.push(['Venice Boat', 'boat', '#d8232a', '#ffffff', vx + 30, vy + 80]);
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
    V.push(['London Scooter', 'scooter', '#7fd1b9', '#2b2b33', 8340, 1730]); /* clear of Tower Bridge & shops */
    V.push(['Paris Scooter', 'scooter', '#f2e3c1', '#c23b2e', 7450, 2735]); /* Dec 2 2026: moved off the painted rooftop onto the street by the Eiffel */
    V.push(['Dutch Scooter', 'scooter', '#d94f3d', '#f6f6f2', 7756, 1058]); /* Dec 2 2026: moved off the painted canal house onto the canal street */
    V.push(['Rome Scooter', 'scooter', '#7fb6d9', '#2b2b33', 10180, 2900]); /* nudged west: the first plaza point hid behind the Pantheon sprite */ /* Dec 2 2026: moved off the gelato shop roof onto the plaza */
    V.push(['Barcelona Scooter', 'scooter', '#f28c6b', '#f6f6f2', 7856, 3360]); /* Dec 2 2026: moved off the beach sand onto the promenade */
    V.push(['Venice Scooter', 'scooter', '#f2c230', '#2b2b33', 13830, 2320]); /* Dec 2 2026: moved off the palace facade onto the plaza */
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

    /* ---- Euroville townsfolk & critters (placed on live town plazas and pastures) ---- */
    W.TOWNSFOLK = W.TOWNSFOLK || [];
    W.CRITTERS = W.CRITTERS || [];
    W.TOWNSFOLK.push(
      { id: 'euro-ella', name: 'Ella', home: [7800, 2670], street: [7540, 8220], look: { skin: '#c68863', hair: '#2a1c12', shirt: '#d94f30', pants: '#33526e' }, job: 'I sell crepes by the Eiffel Tower.', fact: 'The tower is even taller up close.', lines: ['Crepe?', 'Best view in Paris, right here.'] },
      { id: 'euro-luc', name: 'Luc', home: [7340, 2720], street: [7220, 7720], look: { skin: '#b07a4e', hair: '#17130f', shirt: '#2e7d4f', pants: '#5a4632' }, job: 'I walk this street every morning.', fact: 'Paris mornings smell like bread.', lines: ['Bonjour!', 'The boulangerie opens early. Follow your nose.'] },
      { id: 'euro-nigel', name: 'Nigel', home: [8400, 1700], street: [8240, 8680], look: { skin: '#8a5a34', hair: '#120d0b', shirt: '#2b5ea7', pants: '#d8d2c4' }, job: 'I point people at Big Ben.', fact: 'Do not be late. The bell will tell on you.', lines: ['Mind the gap.', 'Big Ben keeps excellent time, you know.'] },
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
      { id: 'euro-cow-1', kind: 'cow', name: 'Daisy', home: [8760, 1800], range: 50, lines: ['Moo.'] },
      { id: 'euro-cow-2', kind: 'cow', name: 'Bella', home: [8820, 1830], range: 50, lines: ['Moo.'] },
      { id: 'euro-sheep-1', kind: 'sheep', name: 'Woolly', home: [9000, 2080], range: 50, lines: ['Baa.'] },
      { id: 'euro-sheep-2', kind: 'sheep', name: 'Cloud', home: [9050, 2110], range: 50, lines: ['Baa.'] },
      { id: 'euro-chicken-1', kind: 'chicken', name: 'Pip', home: [9480, 2040], range: 28, lines: ['Cluck cluck.'] },
      { id: 'euro-pig-1', kind: 'pig', name: 'Otto', home: [9520, 2060], range: 28, lines: ['Oink.'] },
      { id: 'euro-cow-3', kind: 'cow', name: 'Tusca', home: [10960, 3080], range: 50, lines: ['Moo.'] },
      { id: 'euro-sheep-3', kind: 'sheep', name: 'Vine', home: [11020, 3100], range: 50, lines: ['Baa.'] },
      { id: 'euro-llama-1', kind: 'llama', name: 'Lulu', home: [10740, 1860], range: 50, lines: ['… (a very European llama)'] }
    );

  }


  function inEuro(x, y) {
    // West edge is the harbour mouth (Dec 1 2026 move): the tile block now
    // starts at x 4832, west of the E2 ferry pier, so the region test uses
    // 7192 to keep the E2 cape and its dock on the E2 side.
    return x >= 7192 && y >= Y0 && x < X0 + TW * T && y < Y0 + TH * T;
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

  return { TX0, TY0, TW, TH, X0, Y0, Z, GATE, LOOP, inEuro, goto, draw, drawRail, drawClouds, drawAurora, drawJet, install, FLIGHT,
    FERRY_E2, FERRY_EURO, FERRY_PATH, bindFerry, startFerry, ferryTick, ferrySkip, ferryActive, ferryBoardAt, ferryNoSwim,
    bindTrain, trainTick, trainRideTick, trainRiding, trainBoardAt, boardTrain, alightTrain };
})();
