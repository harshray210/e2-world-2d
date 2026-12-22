/* E2 World 2D: Euroville, a new island southeast of E2, reached by flying or the east-cape ferry.
   Positions are absolute world pixels in the expanded map (no OX shift).
   Landmark sprites are painted webp buildings in the Main Street / Chateau style. */
window.E2Euro = (() => {
  const T = 16;
  const TX0 = 414, TY0 = 22, TW = 448, TH = 224;
  const X0 = TX0 * T, Y0 = TY0 * T;
  // Coordinates are measured on the 1536 x 865 reference, at the foot of each facade.
  const point = (u, v) => [X0 + Math.round(u * TW * T / 1536), Y0 + Math.round(v * TH * T / 865)];
  const atlas = {
    station:[218,135], dutch:[197,290], london:[365,446], harbor:[193,381],
    castle_w:[503,312], paris:[165,651], provence:[553,594], barcelona:[492,789],
    alps:[620,91], alpine_village:[560,156], pine_forest:[682,222], tunnel:[755,80],
    tunnel2:[755,157], black_forest:[932,208], geneva:[842,436], castle_e:[778,311],
    rome:[708,689], pantheon:[767,689], beaches:[638,816], tuscany:[941,621],
    pisa:[1148,622], venice:[1355,490], berlin:[1008,315], observatory:[1104,122],
    greek:[1406,121], lighthouse:[1381,797], airfield:[303,148], ferry:[105,350]
  };
  const Z = Object.fromEntries(Object.entries(atlas).map(([key,p]) => [key,point(...p)]));
  const LOOP = ['station', 'dutch', 'alpine_village', 'tunnel', 'observatory', 'berlin',
    'venice', 'pisa', 'tuscany', 'rome', 'barcelona', 'provence', 'paris', 'london'];
  const platform = key => [Z[key][0], Z[key][1] + 38];

  const GATE = [4624, 1910];
  const FLIGHT = [GATE, Z.station];

  /* E2 SE cape pier (east of Lookout, north of the lighthouse / GATE / delivery path)
     and the matching London-harbour terminal on Euroville's west shore. */
  const FERRY_E2 = { pier: [4832, 1688, 200, 34], walk: [4826, 1683, 212, 44], sign: [4854, 1666], stand: [4888, 1706], moor: [5060, 1705], dir: 2 };
  const FERRY_EURO = { pier: [7096, 1742, 128, 34], walk: [7218, 1735, 260, 46], sign: [7226, 1716], stand: [7206, 1758], moor: [7052, 1762], dir: 1 }; /* Dave, Dec 1 2026: the ferry moors IN the harbour water, not across the cafe; stand and sign moved to the quay edge beside the boat */
  /* Water-only crossing (hull clearance checked against map tiles). */
  const FERRY_PATH = [[5060, 1705], [7052, 1762]];
  const FERRY_DUR = 30;
  let ferryCar = null, ferryRide = null;

  // Rebuild the eastern terrain in the same tile grid used for E2 movement and drawing.
  function terrain(M, trees, K) {
    const { OCEAN, SHALLOW, LAKE, SAND, GRASS, FOREST, PATH, SNOW } = K;
    const set = (x,y,t) => { M.tiles[(TY0+y)*M.w+TX0+x] = t; };
    const tile = (x,y) => M.tiles[(TY0+y)*M.w+TX0+x];
    const px = u => Math.round(u*TW/1536), py = v => Math.round(v*TH/865);
    const inside = (u,v,poly) => {
      let yes = false;
      for (let i=0,j=poly.length-2; i<poly.length; j=i,i+=2) {
        const x=poly[i], y=poly[i+1], a=poly[j], b=poly[j+1];
        if ((y>v)!==(b>v) && u < x+(v-y)*(a-x)/(b-y)) yes=!yes;
      }
      return yes;
    };
    const coast = [17,176,64,104,166,36,340,28,408,6,560,21,605,5,665,25,825,10,949,28,1020,6,1190,21,1244,58,1364,20,1452,66,1510,178,1487,240,1530,397,1496,446,1528,515,1490,589,1510,679,1446,717,1270,708,1210,758,1174,735,1152,694,1110,771,1000,805,858,842,750,818,650,845,556,822,475,849,381,821,290,811,235,775,158,799,135,750,50,709,30,603,73,517,57,473,112,459,123,353,148,303,110,293,76,320,68,371,22,327,69,226];
    const bay = [473,395,590,384,653,332,703,375,691,447,763,469,917,463,976,499,924,515,740,541,698,572,627,511,475,508];
    const ridge = [320,64,397,0,1178,0,1196,53,1030,82,958,176,733,155,608,193,451,158];
    const oval = (u,v,x,y,w,h) => ((u-x)/w)**2+((v-y)/h)**2 < 1;
    for (let y=TY0; y<M.h; y++) M.tiles.fill(OCEAN,y*M.w+TX0,(y+1)*M.w);
    for (let y=0;y<TH;y++) for (let x=0;x<TW;x++) {
      const u=(x+.5)*1536/TW,v=(y+.5)*865/TH;
      const island=oval(u,v,1380,794,67,42);
      if (!island && !inside(u,v,coast)) continue;
      let t=GRASS;
      if (v>790 || (v>688 && u>1210 && !island)) t=SAND;
      if (inside(u,v,ridge)) t=SNOW;
      else if (u>390 && u<1050 && v<283) t=FOREST;
      if (inside(u,v,bay) || oval(u,v,853,261,37,22) || oval(u,v,918,122,36,26)) t=LAKE;
      set(x,y,t);
    }
    // Rasterize connected paths with round joins, also used for rivers and canals.
    function line(t,r,coords) {
      for (let i=2;i<coords.length;i+=2) {
        const a=px(coords[i-2]),b=py(coords[i-1]),c=px(coords[i]),d=py(coords[i+1]);
        const steps=Math.max(1,Math.abs(c-a),Math.abs(d-b));
        for(let n=0;n<=steps;n++) {
          const x=Math.round(a+(c-a)*n/steps),y=Math.round(b+(d-b)*n/steps);
          for(let j=-r;j<=r;j++) for(let k=-r;k<=r;k++) if(j*j+k*k<=r*r+1) set(x+k,y+j,t);
        }
      }
    }
    for(const route of [
      [103,390,105,296,199,294,263,315,237,367,246,441,201,538],
      [114,679,334,679,385,706,776,697,1156,666,1174,735],
      [313,500,468,500,594,490],[444,396,653,389],
      [635,184,587,250,643,282,661,354],[1226,57,1206,196,1250,258,1350,315,1328,406],
      [1205,402,1343,415,1455,405],[1200,498,1473,501],[1201,552,1459,552],
      [1256,408,1256,550],[1320,412,1320,552],[1402,407,1402,550]
    ]) line(LAKE,1,route);
    for(let y=1;y<TH-1;y++) for(let x=1;x<TW-1;x++) {
      if(tile(x,y)===OCEAN && [tile(x-1,y),tile(x+1,y),tile(x,y-1),tile(x,y+1)].some(t=>t>=SAND)) set(x,y,SHALLOW);
    }
    for(const route of [
      [105,350,193,350,193,399,221,477,165,539,165,663,300,663,382,721,492,801,635,801,735,765,735,702,870,644,946,640,1060,625,1148,636,1250,619,1444,619],
      [193,350,193,304,219,276,219,150,337,149,440,183,568,171,645,192,755,167,936,197,1036,135,1104,137,1170,153,1240,202,1336,204,1406,135],
      [193,399,312,400,365,460,463,460,536,460,463,460,463,562,553,608,610,687,735,702],
      [300,663,300,574,395,574,463,562],[313,400,354,326,438,324,503,338,592,318,657,328,707,314,778,332,863,332,941,319,1008,331,1090,310,1191,310,1336,287,1453,270],
      [503,338,486,399,463,460],[592,318,541,231,568,171],[755,167,755,94,620,105,568,171],
      [778,332,800,396,842,448,916,445,1000,445,1134,445,1191,475,1280,480,1355,507,1441,507],
      [936,197,936,222,941,319,974,384,1090,382,1090,310,1104,137],
      [1191,310,1191,475,1150,520,1148,636],[946,640,946,546,1039,498,1090,445],
      [1336,204,1336,287,1390,353,1441,416,1441,507,1428,619],[492,801,463,712,553,608]
    ]) line(PATH,1,route);
    // Tile foundations keep water collision, walk animation and paving consistent.
    const W=window.E2World;
    for(const d of W.WALKABLE) if(d.x>=X0) {
      for(let y=d.y>>4;y<Math.ceil((d.y+d.h)/16);y++) for(let x=d.x>>4;x<Math.ceil((d.x+d.w)/16);x++) M.tiles[y*M.w+x]=PATH;
    }
    // Paving over a canal bend can leave a lone water tile in a square.
    for(let y=1;y<TH-1;y++) for(let x=1;x<TW-1;x++) {
      if(tile(x,y)===LAKE && [tile(x-1,y),tile(x+1,y),tile(x,y-1),tile(x,y+1)].every(t=>t>=SAND)) set(x,y,PATH);
    }
    const result=trees.filter(([x])=>x<X0);
    for(let y=2;y<TH-2;y++) for(let x=2;x<TW-2;x++) {
      const t=tile(x,y), seed=(Math.imul(x+73,73856093)^Math.imul(y+19,19349663))>>>0;
      if(t!==FOREST && t!==GRASS && t!==SNOW) continue;
      if(seed%100 >= (t===FOREST?22:t===SNOW?5:3)) continue;
      if([tile(x-1,y),tile(x+1,y),tile(x,y-1),tile(x,y+1)].includes(PATH)) continue;
      result.push([(TX0+x)*16+8,(TY0+y)*16+8,t===GRASS?0:1]);
    }
    return result;
  }
  function install() {
    const W = window.E2World;
    if (!W || W._euro) return;
    W._euro = W._euro2 = true;
    const Sp = W.SPOTS ||= [];
    const resolve = p => typeof p === 'string' ? Z[p] : point(...p);
    const prop = (name,x,y,w=0,h=0) => W.PROPS.push([name,x,y,w,h]);
    const spot = (x,y,r,label,what,lines,snd) => Sp.push({x,y,r,label,what,lines,snd,name:'me',li:0,room:null});
    function pave(x,y,w,h,t='plaza') {
      W.DECALS.push({t,x,y,w,h});
      W.WALKABLE.push({x,y,w,h});
    }
    const R = W.ROOMS;
    const baseRoom = (name, bg, extra) => Object.assign({
      name, bg, pw: 768, ph: 432, ref: [1280, 720],
      inset: [70, 300, 70], dx: 384, exitW: 56,
      props: [], npcs: [], rects: [], spots: []
    }, extra || {});

    R.eiffel = baseRoom('Eiffel Tower Hall', 'room-eiffel.webp?v=1', {
      hideDoors: true, doorY: 200, doors: [[384, 'eiffel-top']],
      rects: [[20, 300, 280, 260], [300, 450, 150, 90], [980, 430, 200, 110], [1180, 400, 90, 160]],
      spots: [
        [640, 420, 50, 'Climb', 'the stairs', 'me', ['The stairs corkscrew up through the iron. The view is at the top.']],
        [200, 560, 40, 'Check', 'the ticket booth', 'me', ['A little booth of tickets and ivy. The tower is already yours.']]
      ]
    });
    R['eiffel-top'] = baseRoom('Eiffel Tower Deck', 'room-eiffel-top.webp?v=1', {
      inset: [60, 280, 60],
      rects: [[40, 500, 230, 150], [1010, 500, 230, 150], [80, 360, 220, 150], [980, 340, 230, 170]],
      spots: [
        [640, 400, 70, 'Look out over', 'Euroville', 'me', ['Paris, the lake, the Alps, the sea. The whole island at once.', 'A painted continent, all the way to the snow.']],
        [220, 480, 36, 'Peek through', 'the telescope', 'me', ['A shop sign in Paris, a sail on the lake, a flag on a castle.']]
      ]
    });
    R.colosseum = baseRoom('Colosseum Arena', 'room-colosseum.webp?v=1', {
      inset: [50, 320, 50],
      rects: [[0, 240, 180, 220], [1100, 240, 180, 220]],
      spots: [
        [640, 480, 60, 'Stand in', 'the arena', 'me', ['Sand underfoot, arches all the way around. The stands are empty, and also full.', 'A lion would have a lot of room in here. Luckily, just you.']]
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
      inset: [60, 310, 60],
      rects: [[0, 340, 300, 250], [360, 200, 150, 280], [1080, 400, 200, 200], [560, 220, 150, 200]],
      spots: [
        [900, 420, 50, 'Watch', 'the clock face', 'me', ['The glass glows like a second moon. The hands are very sure of themselves.']],
        [200, 520, 36, 'Look at', 'the workbench', 'me', ['Wrenches, oil, and a clock that has never been late. Officially.']]
      ]
    });
    R.sagradain = baseRoom('Sagrada Familia', 'room-sagrada.webp?v=1', {
      inset: [80, 300, 80],
      rects: [[0, 400, 300, 280], [980, 400, 300, 280], [560, 300, 170, 120]],
      spots: [
        [640, 500, 50, 'Stand in', 'the nave', 'me', ['Light like a forest of glass. The columns branch into the vault.', 'Every window is a different hour of the day.']]
      ]
    });
    R.pantheon = baseRoom('The Pantheon', 'room-pantheon.webp?v=1', {
      inset: [80, 340, 80],
      rects: [[0, 500, 180, 80], [1100, 500, 180, 80]],
      spots: [
        [640, 480, 70, 'Stand under', 'the oculus', 'me', ['A circle of sky, a shaft of gold, a floor that knows how to catch it.', 'The dome is a map of the heavens, quietly doing maths.']]
      ]
    });
    R.pisain = baseRoom('Leaning Tower', 'room-pisa.webp?v=1', {
      inset: [90, 300, 90],
      rects: [[400, 470, 200, 90]],
      spots: [
        [640, 500, 50, 'Look out over', 'Tuscany', 'me', ['Cypress, terracotta, a slight tilt you can feel in your knees.', 'The bells have the best view in Tuscany, and they know it.']]
      ]
    });
    R.euroobs = baseRoom('Northern Lights Observatory', 'room-observatory.webp?v=1', {
      inset: [70, 300, 70],
      rects: [[500, 280, 280, 300], [20, 400, 340, 210], [1060, 380, 200, 250]],
      spots: [
        [640, 560, 40, 'Look through', 'the telescope', 'me', ['Green and violet ribbons over a field of stars.', 'On clear nights the sky here goes green and violet.']],
        [280, 540, 36, 'Study', 'the star chart', 'me', ['Someone has circled tonight. The aurora was already on the schedule.']]
      ]
    });
    R.eurocastle = baseRoom('Castle Hall', 'room-castle.webp?v=1', {
      inset: [50, 300, 50],
      rects: [[0, 400, 430, 260], [880, 400, 400, 260], [520, 260, 250, 180]],
      spots: [
        [640, 520, 50, 'Walk', 'the hall', 'me', ['Banners, a fire, a throne that has heard a few speeches.', 'The armour is only decorative. Probably.']],
        [200, 520, 36, 'Warm up at', 'the fireplace', 'me', ['The fire does most of the talking in this hall.']]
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



    function storefront(id, title, subject, message, cafe = false) {
      const key = 'inside-' + id;
      R[key] = {
        name: title, style: 'library', w: 20, h: 13, dx: 160,
        props: [['plant', 22, 146, 1], ['plant', 276, 146, 1], ['rug', 138, 150, 0],
          ['shelf', 28, 26, 1], ['shelf', 260, 26, 1], ['chand', 150, 8, 0],
          [cafe ? 'table' : 'studyDesk', 64, 106, 1], [cafe ? 'table' : 'studyDesk', 222, 106, 1],
          [cafe ? 'chalkboard' : 'shelf', 140, 26, 1], ['lectern', 150, 68, 1]],
        npcs: [], spots: [[160, 98, 34, 'Read', subject, 'me', [message]]]
      };
      const items = R[key].props;
      if (cafe) {
        items.push(['table', 64, 54, 1], ['table', 222, 54, 1], ['plant', 106, 40, 1], ['plant', 188, 40, 1]);
      } else if (id === 'euro-station' || id === 'euro-harbour-inn') {
        items.push(['bench', 42, 70, 1], ['bench', 240, 70, 1], ['globe', 110, 44, 1]);
      } else {
        items.push(['shelf', 62, 26, 1], ['shelf', 226, 26, 1], ['shelf', 28, 76, 1], ['shelf', 260, 76, 1]);
      }
      return key;
    }

    // id, atlas position, sprite, dimensions, optional room and sign, shop dialogue
    const buildings = [
      ["station","station","station",231,133,null,"Euroville Station","the departures board","Board the Express outside by the station sign. For the ferry, head south past the mills and turn west at the harbour.",false],
      ["mill-1",[144,277],"windmill",144,231],
      ["mill-2","dutch","windmill",144,231],
      ["mill-3",[266,272],"windmill",144,231],
      ["mill-4",[313,279],"windmill",144,231],
      ["bigben","london","bigben",108,231,"bigben","Big Ben"],
      ["bridge",[460,507],"towerbridge",231,116],
      ["castle-w","castle_w","castle-west",231,166,"eurocastle","the castle hall"],
      ["eiffel","paris","eiffel",110,231,"eiffel","the Eiffel Tower"],
      ["provence-villa","provence","villa",231,170],
      ["sagrada","barcelona","sagrada",186,231,"sagradain","the Sagrada Familia"],
      ["chalet-1","alpine_village","chalet",231,168,"chaletin","the fondue chalet"],
      ["tunnel-1","tunnel","tunnel",231,145],
      ["castle-e","castle_e","castle-west",231,166],
      ["colosseum","rome","colosseum",231,175,"colosseum","the Colosseum"],
      ["pantheon","pantheon","pantheon",231,207,"pantheon","the Pantheon"],
      ["villa-1","tuscany","villa",231,170],
      ["pisa","pisa","pisa",87,231,"pisain","the Leaning Tower"],
      ["brandenburg","berlin","brandenburg",231,183],
      ["observatory","observatory","observatory",160,231,"euroobs","the Observatory"],
      ["lighthouse","lighthouse","lighthouse",94,231],
      ["pier-beach",[638,835],"pier",231,101],
      ["viaduct-1",[755,138],"viaduct",231,81],
      ["viaduct-2",[846,427],"viaduct",231,81],
      ["viaduct-3",[879,687],"viaduct",231,81],
      ["shop-librairie",[103,597],"shop-librairie",267,197,null,"Bookshop","the counter card","Librairie shelves, floor to ceiling. The stairs creak on purpose.",false],
      ["shop-boulangerie",[229,599],"shop-boulangerie",220,222,null,"Boulangerie","the counter card","Warm bread, a striped awning, and a very serious baker.",false],
      ["shop-boutique",[303,599],"shop-boutique",203,222,null,"Boutique","the counter card","Atelier in the window. The mannequins have better coats than you.",false],
      ["shop-crepe",[357,645],"shop-crepe",213,172,null,"Crêpe stand","the counter card","Butter, sugar, maybe Nutella. The line is the point.",true],
      ["shop-pub",[422,413],"shop-pub",226,222,null,"Crown","the counter card","A proper pub. The sign swings, the windows glow.",true],
      ["shop-teashop",[536,447],"shop-teashop",267,204,"teashopin","Steep & Co."],
      ["prop-phonebox",[397,461],"prop-phonebox",48,98],
      ["prop-phonebox-2",[499,460],"prop-phonebox",48,98],
      ["harbour-house",[213,466],"villa",186,162,"harborhouse","the harbour house"],
      ["shop-cheese",[139,210],"shop-cheese",161,222,null,"Cheese shop","the counter card","Kaas. Wheels in the window, a smell you can follow.",false],
      ["shop-bikes",[322,219],"shop-bikes",265,222,"bikeshop","the bike workshop"],
      ["shop-pizzeria",[661,748],"shop-pizzeria",232,222,null,"Pizzeria Roma","the counter card","The oven is older than the waiter, and twice as proud.",false],
      ["shop-gelateria",[744,750],"shop-gelateria",255,222,null,"Gelateria","the counter card","A row of colours. The pistachio is not messing around.",true],
      ["shop-trattoria",[827,747],"shop-trattoria",245,222,null,"Trattoria Nonna","the counter card","Vines on the wall, sauce in the air, a table if you ask nicely.",true],
      ["shop-winery",[945,523],"shop-winery",245,222,null,"Enoteca","the counter card","Barrels, a chalk menu, and a very patient cat.",false],
      ["shop-masks",[1287,452],"shop-masks",188,222,null,"Mask shop","the counter card","Maschere. A gold one stares back at you.",false],
      ["shop-glass",[1441,454],"shop-glass",254,222,null,"Glass shop","the counter card","Vetro. Vases like trapped water and light.",false],
      ["shop-bakery-de",[949,273],"shop-bakery-de",233,222,null,"Bakery","the counter card","Bäckerei. Pretzels in the window, rye in the oven.",false],
      ["shop-currywurst",[1024,378],"shop-currywurst",213,164,null,"Currywurst stand","the counter card","A yellow kiosk, a paper tray, no need for a speech.",false],
      ["shop-beergarden",[1090,278],"shop-beergarden",267,177,null,"Beer garden","the counter card","Biergarten benches, a shade of trees, a very large mug.",false],
      ["shop-tapas",[385,765],"shop-tapas",241,222,null,"Tapas bar","the counter card","Ham in the window, tiles on the wall, a stool if you are lucky.",true],
      ["shop-chocolate",[481,104],"shop-chocolate",267,210,null,"Chocolate shop","the counter card","Chocolat. Snow on the roof, cocoa in the doorway.",false],
      ["shop-ski",[556,94],"shop-ski",267,201,null,"Ski shop","the counter card","Ski Hire. The window is mostly skis, honestly.",false],
      ["shop-fondue",[661,150],"shop-fondue",267,177,null,"Fondue chalet","the counter card","String lights, melted cheese, and a very happy cowbell.",true],
      ["shop-taverna",[1270,197],"shop-taverna",267,209,null,"Taverna","the counter card","White walls, a blue door, and the smell of the sea in the grill.",true],
      ["shop-souvenir",[1336,193],"shop-souvenir",220,222,null,"Souvenir shop","the counter card","Plates, postcards, and a little blue-eye charm for luck.",false],
      ["shop-lavender",[448,606],"shop-lavender",267,206,null,"Lavender shop","the counter card","Lavande soap, bundles, and a field that goes on forever.",false],
      ["shop-lakeside",[750,427],"shop-lakeside",234,222,null,"Café Lac","the counter card","A pavilion by the water. The swans are regulars.",false],
      ["castle-bf","black_forest","castle-swan",231,180],
      ["temple","greek","greek",231,158],
      ["venice","venice","venice",231,160,null,"Canal House","the glassmaker’s notes","The glass workshop is east along the canal.",false],
      ["campanile",[1390,487],"campanile",80,231],
      ["harbour-clock",[222,357],"campanile",80,231],
      ["harbour-cafe",[148,373],"cafe",184,138,null,"Quayside Café","the menu","Today’s special is lemon cake with a pot of breakfast tea.",true],
      ["harbour-market",[272,374],"house-terrace",222,154,null,"Harbour Market","the market board","Tulips from the mills and fresh bread from Paris arrived this morning.",false],
      ["harbour-inn",[148,460],"shop-lakeside",187,162,null,"Harbour Inn","the guestbook","“We walked south to Paris and came back in time for sunset.”",false],
      ["paris-cafe",[291,655],"shop-cafe-paris",196,142,null,"Café Lumière","the menu","Hot chocolate and a warm croissant, served all day.",true],
      ["mercado",[565,781],"shop-mercado",204,156,null,"Mercado","the stall directory","Fresh fruit at the west counter, olives to the east.",false],
      ["chalet-west",[501,158],"house-chalet",178,147],
      ["chalet-east",[608,160],"house-chalet",178,147]
    ];
    const feet = {};
    for (const [name,pos,sprite,w,h,room,label,subject,message,cafe] of buildings) {
      const id = 'euro-'+name;
      const [x,y] = feet[name] = resolve(pos);
      const enter = room || (label ? storefront(id,label,subject,message,cafe) : undefined);
      const bridge = name.includes('viaduct') || name==='bridge' || name==='pier-beach';
      const solids = bridge ? [] : [[Math.round(w*.16),h-30,Math.round(w*.68),28]];
      W.BUILDINGS.push({id,x:x-(w>>1),y:y-h,w,h,img:'euro-'+sprite+'.webp?v=1',solids,enter,label,door:enter?w>>1:null});
      pave(x-(w>>1)-8,y-38,w+16,bridge?68:92,bridge?'cobble':'plaza');
    }
    const places = [
      ["euro-harbor","Harbour Town","harbor",400],
      ["euroville","Euroville","station",220],
      ["euro-station","Euroville Express Station","station",90],
      ["euro-airfield","Airfield","airfield",130],
      ["euro-paris","Paris · Eiffel Tower","paris",340],
      ["euro-london","London · Big Ben","london",460],
      ["euro-rome","Rome · Colosseum","rome",300],
      ["euro-venice","Venice · Canals","venice",320],
      ["euro-alps","Swiss Alps","alps",220],
      ["euro-dutch","Dutch Tulip Fields","dutch",480],
      ["euro-barcelona","Barcelona · Sagrada Familia","barcelona",460],
      ["euro-tuscany","Tuscany & Pisa","pisa",140],
      ["euro-tuscany-town","Tuscany","tuscany",280],
      ["euro-berlin","Berlin · Brandenburg Gate","berlin",280],
      ["euro-observatory","Northern Lights Observatory","observatory",90],
      ["euro-geneva","Lake Geneva","geneva",340],
      ["euro-beaches","Golden Beaches","beaches",180],
      ["euro-lighthouse","Island Lighthouse","lighthouse",80],
      ["euro-greek","Temple of the Cape","greek",520],
      ["euro-provence","Provence Vineyards","provence",280],
      ["euro-village","Alpine Village","alpine_village",360],
      ["euro-pine","Pine Forest","pine_forest",80],
      ["euro-tunnel","Alpine Tunnel","tunnel",80],
      ["euro-blackforest","Black Forest Castle","black_forest",90],
      ["euro-castle-w","Countryside Castle","castle_w",80],
      ["euro-castle-e","Eastern Castle","castle_e",80],
      ["euro-pantheon","The Pantheon","pantheon",80]
    ];
    for (const [id,title,key,r] of places) W.PLACES.push([id,title,...Z[key],r]);
    // Preserve vehicle indices for multiplayer and saved rides.
    const vehicles = [
      ["Sailboat Geneva 1","sailboat","#c9a26a","#f4ead2",[655,420]],
      ["Sailboat Geneva 2","sailboat","#c9a26a","#f4ead2",[709,491]],
      ["Sailboat Geneva 3","sailboat","#c9a26a","#f4ead2",[839,493]],
      ["Sailboat Med 1","sailboat","#c9a26a","#f4ead2",[659,868]],
      ["Sailboat Med 2","sailboat","#c9a26a","#f4ead2",[738,873]],
      ["Sailboat Med 3","sailboat","#c9a26a","#f4ead2",[825,873]],
      ["Sailboat Med 4","sailboat","#c9a26a","#f4ead2",[418,869]],
      ["Sailboat Thames 1","sailboat","#c9a26a","#f4ead2",[60,424]],
      ["Sailboat Thames 2","sailboat","#c9a26a","#f4ead2",[85,401]],
      ["Sailboat Harbour","sailboat","#c9a26a","#f4ead2",[65,387]],
      ["Sailboat Barcelona","sailboat","#c9a26a","#f4ead2",[309,849]],
      ["Sailboat Aegean 1","sailboat","#c9a26a","#f4ead2",[1302,759]],
      ["Sailboat Aegean 2","sailboat","#c9a26a","#f4ead2",[1420,733]],
      ["Sailboat Harbour 2","sailboat","#c9a26a","#f4ead2",[45,473]],
      ["Euroville Ferry","ferry","#3f7fbf","",5060,1705],
      ["Euroville Plane","plane","#2f6fe0","#ffd23f",[267,147]],
      ["Euroville Plane 2","plane","#3fae5a","#ffffff",[280,147]],
      ["Euroville Plane 3","plane","#f2b93b","#121c3c",[293,147]],
      ["Euroville Plane 4","plane","#8a5ad8","#ffffff",[306,147]],
      ["Euroville Plane 5","plane","#e0604f","#ffffff",[319,147]],
      ["Euroville Plane 6","plane","#d8232a","#ffffff",[332,147]],
      ["Paris Hatch","hatch","#e0604f","#f8e4b1",[190,666]],
      ["Rome Scooter","buggy","#2f9a7a","#121c3c",[680,701]],
      ["Venice Boat","boat","#d8232a","#ffffff",[1320,524]],
      ["Pirate Ship","pirate","#2b2b33","#d8cfc0",[1066,836]],
      ["Monster Truck","monster","#c23b2e","#f2c230",1790,1470],
      ["Monster Truck","monster","#2e5fc2","#d8dee9",2150,1260],
      ["Monster Truck","monster","#3f9e4d","#f2c230",2050,1620],
      ["Monster Truck","monster","#7a4fc2","#d8dee9",2900,2050],
      ["Monster Truck","monster","#e07b28","#2b2b33",4150,1330],
      ["London Scooter","scooter","#7fd1b9","#2b2b33",[386,463]],
      ["Paris Scooter","scooter","#f2e3c1","#c23b2e",[264,662]],
      ["Dutch Scooter","scooter","#d94f3d","#f6f6f2",[205,300]],
      ["Rome Scooter","scooter","#7fb6d9","#2b2b33",[794,703]],
      ["Barcelona Scooter","scooter","#f28c6b","#f6f6f2",[526,802]],
      ["Venice Scooter","scooter","#f2c230","#2b2b33",[1409,509]],
      ["Euro Express","train","#c8384a","#2f6fe0","station"],
      ["Jet Ski","jetski","#d94f3d","#f6f6f2",3750,980],
      ["Jet Ski","jetski","#2e5fc2","#f6f6f2",3900,1040],
      ["Jet Ski","jetski","#f2c230","#2b2b33",4050,960],
      ["Jet Ski","jetski","#3f9e4d","#f6f6f2",2100,2440],
      ["Jet Ski","jetski","#7a4fc2","#f6f6f2",2400,2480],
      ["Jet Ski","jetski","#e07b28","#2b2b33",2700,2440],
      ["Jet Ski","jetski","#2aa7a0","#f6f6f2",350,2470],
      ["Jet Ski","jetski","#e56aa0","#f6f6f2",560,2530]
    ];
    for(const row of vehicles) W.VEHICLES.push(row.length===5 ? [...row.slice(0,4),...resolve(row[4])] : row);
    const interactions = [
      ["shop-teashop","Look at","the tea shop",["Steep & Co. Teapots in the window, scones in the air."]],
      ["prop-phonebox","Look at","the red phone box",["It still works. Maybe. The paint definitely works."]],
      ["shop-bikes","Look at","the bike shop",["Fiets. A workshop that smells like oil and spring."]],
      ["station","Read","the Euroville welcome board",["Start a little tour of Euroville: ride the Euro Express, visit Paris and London, then come home by ferry.","The train loops through the continent. Catch it at any station when it stops."]],
      ["station","Read","the station board",["Euroville Express. Welcome to the continent.","Twenty-five wonders, all on one island."]],
      ["eiffel","Look up at","the Eiffel Tower",["Iron lace all the way up. Paris, obviously."]],
      ["bigben","Look at","Big Ben",["The clock is right twice a day. Maybe more."]],
      ["bridge","Walk","Tower Bridge",["The high walkway looks out over the water."]],
      ["colosseum","Walk the","Colosseum",["Arches on arches. Bring water."]],
      ["pantheon","Visit","the Pantheon",["A dome, a door, and a circle of light."]],
      ["venice","Watch","the gondolas",["The canals smell like adventure and a little like lagoon."]],
      ["observatory","Visit","the Observatory",["On clear nights the sky here goes green and violet."]],
      ["sagrada","Look at","the Sagrada Familia",["Towers like sandcastles that learned architecture."]],
      ["pisa","Look at","the Leaning Tower",["It is really leaning. Nobody is pretending."]],
      ["brandenburg","Stand under","the Brandenburg Gate",["Walk through the columns. The quadriga is up top."]],
      ["lighthouse","Visit","the island lighthouse",["A little light at the edge of the Mediterranean."]],
      ["temple","Visit","the temple ruins",["White marble and a hill breeze."]],
      ["castle-bf","Look at","the Black Forest castle",["Blue roofs over pale stone, just like the stories."]],
      ["castle-w","Look at","the countryside castle",["Towers, banners, and a very serious gate."]],
      ["castle-e","Look at","the eastern castle",["A twin keep watching the vineyards."]],
      ["mill-2","Wander","the tulip fields",["Four mills, a sea of colour."]],
      ["chalet-1","Stroll","Alpine Village",["Chalets, flower boxes, and a smell of pine."]],
      ["tunnel-1","Look into","the Alpine Tunnel",["The Express disappears into the mountain."]],
      ["geneva","Watch","Lake Geneva",["Sailboats and a jet of water in the middle."]],
      ["beaches","Walk","the Golden Beaches",["Palms, umbrellas, and the Mediterranean."]],
      ["provence-villa","Wander","the vineyards",["Lavender and vines, all the way to the sea."]],
      ["fountain","Toss a coin in","the harbour fountain",["A silver coin slips between the tiles. Make a wish!"]],
      ["harbour-clock","Read","the harbour clock",["North for the station, east for Big Ben, south for Paris."]]
    ];
    const [fx,fy]=point(217,397);
    prop('fountain',fx-24,fy-38,40,16);
    feet.fountain=[fx,fy];
    for(const [target,label,what,lines] of interactions) {
      const [x,y]=feet[target] || Z[target];
      const dx=what==='the Euroville welcome board' ? -100 : target==='station'?100 : feet[target] && target!=='fountain' ? -38 : 0;
      if(what==='the Euroville welcome board') prop('euroWaySign',x+dx-32,y+4);
      spot(x+dx,y+24,34,label,what,lines);
    }
    spot(Z.alps[0]+8,Z.alps[1]+36,48,'Go','Skiing',['The lift is running. Watch out for the yeti!'],'ski_open');
    prop('euroWaySign',GATE[0]-20,GATE[1]-32,20,8);
    spot(...GATE,36,'Read','the Euroville sign',['Take the ferry east to Euroville or fly from the airfield.']);
    for(const d of [FERRY_E2,FERRY_EURO]) {
      const east=d===FERRY_EURO;
      W.PLACES.push([east?'ferry-euro':'ferry-e2',east?'Euroville Ferry':'E2 Ferry Dock',...d.stand,90]);
      const [x,y,w,h]=d.pier;
      W.DECALS.push({t:'dock',x,y,w,h});
      W.WALKABLE.push({x:d.walk[0],y:d.walk[1],w:d.walk[2],h:d.walk[3]});
      prop('ferrySign',...d.sign);
      for(const p of [d.stand,d.moor,d.sign,[x+w/2,y+h/2]]) spot(...p,74,'Take the ferry',east?'to E2':'to Euroville',['The ferry is free. All aboard!'],east?'ferry_to_e2':'ferry_to_euro');
    }
    for (const key of LOOP) {
      const [x,y]=platform(key);
      pave(x-74,y-10,148,51);
    }
    for (const [t,u,v,w,h] of [
      ['tulips',152,167,56,42],['tulips',250,168,42,42],['lavender',416,633,128,47],
      ['lavender',558,529,75,40],['vineyard',758,558,135,44],['vineyard',1004,545,107,40],
      ['vineyard',1255,268,120,46],['vineyard',1380,330,105,50],['wheat',1260,568,116,36],
      ['wheat',1354,646,106,44],['farmland',323,193,56,54]
    ]) {
      const [x,y]=point(u,v),[a,b]=point(u+w,v+h);
      W.DECALS.push({t,x,y,w:a-x,h:b-y});
    }
    for(const key of ['station','harbor','paris','london','rome','berlin','venice','barcelona','greek','tuscany','alpine_village','provence','pisa']) {
      const [x,y]=Z[key];
      for(const dir of [-1,1]) {
        prop('lamp',x+dir*93-5,y+(key==='station'?43:16),6,4);
        prop('flowers',x+dir*110,y+46);
      }
      prop('bench',x+42,y+62,26,6);
    }
    for(const u of [352,388,444,537,580,700,781,855]) prop('palm',...point(u,812));
    for(const [u,v] of [[339,802],[522,808],[721,794],[802,801]]) prop('umbrella',...point(u,v));
    const homes=['shop-crepe','paris-cafe','bigben','bridge','mill-1','station','sagrada','mercado',
      'colosseum','pantheon','venice','campanile','brandenburg','castle-bf','chalet-1','shop-lavender',
      'villa-1','temple','lighthouse','beaches','shop-lakeside','castle-e','observatory','pisa','castle-w','shop-cheese'];
    (window.E2EuroFill?.folk || []).forEach((n,i)=>{
      const p=feet[homes[i]] || Z[homes[i]];
      if(!p) return;
      const x=p[0]-58,y=p[1]+32;
      W.TOWNSFOLK.push({...n,home:[x,y],street:[x-24,x+24]});
    });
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
    const key = Object.hasOwn(Z,w) ? w : ({ euroville: 'station', paris: 'paris', rome: 'rome', london: 'london',
      venice: 'venice', alps: 'alps', berlin: 'berlin', barcelona: 'barcelona',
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
    // Separate track bends from passenger stops so the train skirts the bay and towns.
    const via = {
      station:[[91,144],[70,208],[92,275],[118,298]],
      dutch:[[215,299],[237,293],[278,293],[360,269],[429,209],[482,174]],
      alpine_village:[[632,177],[690,166],[721,130],[721,89]],
      tunnel:[[804,89],[847,144],[926,153],[1020,143]],
      observatory:[[1152,158],[1191,233],[1133,318]],
      berlin:[[1039,324],[1119,340],[1196,341],[1212,441],[1250,482],[1324,489]],
      venice:[[1315,528],[1213,527],[1179,560],[1172,630]],
      pisa:[[1087,632],[1012,643]],
      tuscany:[[878,643],[854,694],[822,694],[708,694]],
      rome:[[666,690],[619,693],[532,699],[523,798]],
      barcelona:[[444,798],[441,709],[563,684]],
      provence:[[468,620],[402,676],[290,684],[231,660]],
      paris:[[124,660],[110,624],[65,624],[65,526],[287,521],[285,456]],
      london:[[338,455],[337,301],[368,270],[380,247],[389,179],[355,142]]
    };
    xt.stations = LOOP.map(platform);
    xt.path = [];
    const stops = [];
    LOOP.forEach((name,i) => {
      stops.push(xt.path.length);
      xt.path.push(xt.stations[i], ...via[name].map(p=>point(...p)));
    });
    stops.push(xt.path.length);
    xt.path.push(xt.path[0]);
    xt.cum = [0];
    for (let i = 1; i < xt.path.length; i++) xt.cum.push(xt.cum[i - 1] + Math.hypot(xt.path[i][0] - xt.path[i - 1][0], xt.path[i][1] - xt.path[i - 1][1]));
    xt.arrivals = stops.map(i => xt.cum[i]);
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
    const nextStopDist = xt.arrivals[xt.stop + 1];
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
    const s = xt.stations[xt.stop];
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
    const s = xt.stations[xt.stop];
    const landing = game.freeSpot?.(s[0], s[1] + 32) || [s[0], s[1] + 32];
    P.x = landing[0]; P.y = landing[1]; P.dir = 0; P.mv = false;
    if (game.banner) game.banner(STOP_NAMES[LOOP[xt.stop]], 'You have arrived', 1600);
    try { if (window.sfx && sfx.out) sfx.out(); } catch (e) {}
  }

  function drawRail(g, cam, vw, vh) {
    if (!xt.path) return;
    g.save();
    g.beginPath();
    for (let i=1;i<xt.path.length;i++) {
      const [x,y]=xt.path[i-1], [a,b]=xt.path[i];
      if (Math.max(x,a)<cam.x-8 || Math.max(y,b)<cam.y-8 || Math.min(x,a)>cam.x+vw+8 || Math.min(y,b)>cam.y+vh+8) continue;
      g.moveTo(x-cam.x,y-cam.y);
      g.lineTo(a-cam.x,b-cam.y);
    }
    g.lineJoin='round';
    for (const [width,color,dash] of [[9,'#aa9173',[]],[10,'#70503a',[2,5]],[6,'#49434a',[]],[4,'#d3be99',[]]]) {
      g.setLineDash(dash);
      g.lineWidth=width;
      g.strokeStyle=color;
      g.stroke();
    }
    g.setLineDash([]);
    g.font = 'bold 8px sans-serif';
    g.textAlign = 'center';
    for (let i = 0; i < LOOP.length; i++) {
      const x = Math.round(xt.stations[i][0] - cam.x), y = Math.round(xt.stations[i][1] - cam.y);
      if (x < -80 || x > vw + 80 || y < -50 || y > vh + 20) continue;
      g.fillStyle = '#b68b47';
      for (let dx = -70; dx < 70; dx += 10) g.fillRect(x + dx, y + 8, 6, 2);
      g.fillStyle = '#193952';
      g.fillRect(x - 68, y + 15, 60, 14);
      g.fillStyle = xt.stop === i && xt.dwell > 0 ? '#ffdb72' : '#ffffff';
      g.fillText('EXPRESS', x - 38, y + 25);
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

  return { terrain, TX0, TY0, TW, TH, X0, Y0, Z, GATE, LOOP, inEuro, goto, draw, drawRail, drawClouds, drawAurora, drawJet, install, FLIGHT,
    FERRY_E2, FERRY_EURO, FERRY_PATH, bindFerry, startFerry, ferryTick, ferrySkip, ferryActive, ferryBoardAt, ferryNoSwim,
    bindTrain, trainTick, trainRideTick, trainRiding, trainBoardAt, boardTrain, alightTrain };
})();
