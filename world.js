/* E2 World 2D: where everything is. Positions are world pixels (16 px tiles); they come from the 3D game's own layout
   (image units x 2), so the 2D island lines up with the main world's map. */
window.E2World = (() => {
  const SHOP = ['#e0604f', '#2f9a9a', '#f2b93b', '#8a5ad8', '#2f6fe0'];
  const BUILDINGS = [
    { id: 'oficina', x: 1413, y: 1050, w: 263, h: 166, img: 'ms-oficina.webp?v=3', enter: 'oficina', label: 'La Oficina', door: 145 },
    { id: 'clubhouse', x: 1064, y: 1040, w: 330, h: 176, img: 'ms-clubhouse.webp?v=2', enter: 'clubhouse', label: 'the Clubhouse', door: 165 },
    { id: 'chateau', x: 725, y: 1039, w: 320, h: 177, img: 'chateau-exterior.webp?v=2', door: 161, rs: 'slate', roof: '#5a6e94', wall: '#f4ead2', wallH: 42, sign: 'CHATEAU', signBg: '#2a2440', enter: 'chateau', label: 'the Chateau', flags: [[20, '#2f6fe0'], [164, '#e0302f']], shutters: '#5a6e94', bigDoor: true },

    { id: 'broadway', x: 572, y: 1312, w: 216, h: 150, img: 'ms-broadway.webp?v=2', solids: [[77, 6, 62, 9], [47, 15, 122, 15], [3, 30, 210, 15], [0, 45, 216, 105]], enter: 'broadway', label: 'Broadway', door: 108 },
    { id: 'welcome', x: 307, y: 1084, w: 210, h: 132, img: 'ms-welcome.webp', door: 103, enter: 'welcome', label: 'E2 Welcoming Center' },
    { id: 'arcade', x: 1856, y: 1076, w: 192, h: 140, img: 'ms-arcade.webp?v=3', enter: 'arcade', label: 'the Arcade', door: 99 },
    { id: 'clothes', x: 519, y: 1080, w: 204, h: 136, img: 'ms-clothes.webp', enter: 'clothes', label: 'the Clothes Store', door: 102 },
    { id: 'bank', x: 1690, y: 1056, w: 150, h: 160, img: 'ms-bank.webp?v=4', enter: 'bank', label: 'E2 Bank', door: 77 },
    { id: 'kaintayo', x: 2716, y: 1060, w: 220, h: 156, img: 'ms-filipino.webp?v=3', enter: 'kaintayo', label: 'Kain Tayo', door: 108 },
    { id: 'biggym', x: 2449, y: 1066, w: 209, h: 150, img: 'ms-gym.webp?v=3', enter: 'biggym', label: 'The Big Gym', door: 111 },
    { id: 'coffee', x: 2062, y: 1031, w: 186, h: 185, img: 'ms-coffee.webp?v=4', enter: 'coffee', label: 'the Coffee Shop', door: 145 },
    { id: 'indian', x: 2262, y: 1016, w: 171, h: 200, img: 'ms-indian.webp?v=3', enter: 'dhaba', label: 'Punjabi Dhaba', door: 94 },

    { id: 'theater', x: 2952, y: 1096, w: 196, h: 120, img: 'ms-cinema.webp?v=2', enter: 'theater', label: 'the Cinema', door: 79 },
    { id: 'grocery', x: 1514, y: 1312, w: 153, h: 150, img: 'ms-grocery.webp?v=2', enter: 'grocery', label: 'Corner Grocery', door: 124 },
    { id: 'garden', x: 1683, y: 1312, w: 164, h: 150, img: 'ms-garden.webp?v=4', enter: 'garden', label: 'E2 Garden', door: 83 },
    { id: 'radio', x: 1863, y: 1269, w: 190, h: 193, img: 'ms-radio.webp?v=2', solids: [[0, 84, 190, 109], [126, 20, 54, 64]], enter: 'radio', label: 'E2 Radio', door: 27 },
    { id: 'orangestore', x: 2070, y: 1338, w: 230, h: 124, img: 'ms-orange.png?v=2', enter: 'orangestore', label: 'the Orange Store', door: 114 },   // moved down 30 (Dave, Nov 23 2026): its base now sits right on Second Street (bottom 1462) like the Grocery next door
    { id: 'customs', x: 802, y: 1361, w: 260, h: 101, img: 'ms-customs2.webp', enter: 'customs', label: 'E2 Customs', door: 130 },
    { id: 'photo', x: 1076, y: 1312, w: 147, h: 150, img: 'ms-photo.webp?v=2', enter: 'photo', label: "Quezza's Photo Studio", door: 119 },
    { id: 'gallery', x: 1336, y: 1345, w: 176, h: 117, img: 'ms-gallery.webp', enter: 'gallery', label: 'the Gallery', door: 88 },
    { id: 'garage', x: 249, y: 1321, w: 289, h: 145, img: 'ms-garage.webp?v=3', enter: 'garage', label: 'the Garage', door: 144 }, // Dave, Nov 23 2026: moved to the west end of Second Street on the E2 Canvas board, pushed to the game from there
            { id: 'comedy', x: 1205, y: 1347, w: 153, h: 115, img: 'ms-comedy.webp', enter: 'comedy', label: 'the Comedy Club', door: 77 },

    { id: 'hall', x: 1580, y: 554, w: 144, h: 126, img: 'starvard-hall-v2.png', door: 72, enter: 'library', label: 'the Starvard Library', solids: [[6, 74, 132, 50]] },
    { id: 'sv1', x: 1484, y: 602, w: 80, h: 64, img: 'starvard-labs.webp', door: 40, enter: 'labs', label: 'the Starvard Labs', solids: [[4, 30, 72, 32]] },
    { id: 'sv2', x: 1740, y: 602, w: 80, h: 64, img: 'starvard-vrlab.webp', door: 40, enter: 'vrlab', label: 'the VR Lab', solids: [[4, 30, 72, 32]] },
    { id: 'sv3', x: 1506, y: 726, w: 76, h: 84, img: 'starvard-humanities.webp', solids: [[4, 32, 68, 50]] },
    { id: 'sv4', x: 1722, y: 726, w: 76, h: 84, img: 'starvard-science.webp', solids: [[4, 32, 68, 50]] },
    { id: 'sv5', x: 1514, y: 856, w: 68, h: 54, img: 'starvard-dorm.webp', solids: [[4, 24, 60, 28]] },
    { id: 'sv6', x: 1722, y: 856, w: 68, h: 54, img: 'starvard-dorm.webp', solids: [[4, 24, 60, 28]] },
    { id: 'davehouse', name: "Dave's House", sub: 'Your mountain home', x: 2310, y: 668, w: 125, h: 55, door: 63, img: 'dave-house-cutout.webp', enter: 'davehouse' },
    { id: 'studio', x: 1785, y: 1738, w: 214, h: 128, door: 107, rs: 'glass', wall: '#f4f4f0', wallH: 36, sign: 'THE STUDIO', signBg: '#1c1a26', signFg: '#ff9ec4', enter: 'studio', label: 'The Studio', bigDoor: true, winGap: 24 },
    { id: 'mtgarage', x: 1408, y: 1833, w: 340, h: 162, img: 'monster-garage.webp', label: 'Monster Truck Garage', solids: [[8, 128, 324, 34]] },
    { id: 'gym', x: 1172, y: 1802, w: 136, h: 92, rs: 'wood', roof: '#8a5a34', wall: '#c08a50', plank: true, wallH: 34, sign: "CHAD'S GYM", signBg: '#26325a', enter: 'gym', label: "Chadwick's Gym", bigDoor: true },
    { id: 'pets', x: 1752, y: 1592, w: 96, h: 52, roof: '#2f9a7a', wall: '#f6ecd6', wallH: 28, sign: 'PETS', awning: ['#f2b93b'] },
    { id: 'station', x: 1956, y: 472, w: 88, h: 48, roof: '#5a4a3a', wall: '#e8d8b8', wallH: 26, sign: 'E2 EXPRESS', signBg: '#7a1c2a' },
    { id: 'amph', x: 2496, y: 1992, w: 128, h: 84, stage: true },
    { id: 'lighthouse', x: 3230, y: 1900, w: 120, h: 240, img: 'lighthouse.webp', label: 'the Lighthouse', solids: [[30, 178, 60, 62]] }, // Dave, Nov 23 2026: ChatGPT lighthouse on the southeast point by Peaceful Lookout
    { id: 'e2lookout', x: 3296, y: 1496, w: 80, h: 120, img: 'ms-lookout.webp?v=1', enter: 'e2lookout', label: 'the Lookout Tower', door: 40, solids: [[18, 86, 44, 32]] },
  ];
  // the KayKit Town District houses were here (a 3x3 block at 1464,1532); Dave removed all 9 on Nov 23 2026

  const DECALS = [
    { t: 'cobble', x: 374, y: 1216, w: 2952, h: 60 }, // Main Street starts east of the West Dock grass (Dave, Nov 23 2026: pier, then grass, then Main Street)
    { t: 'cobble', x: 1683, y: 1031, w: 5, h: 185 }, // paved slot between the Big Gym and the Coffee Shop
    { t: 'cobble', x: 2255, y: 1016, w: 6, h: 200 }, // paved slot between the Coffee Shop and Punjabi Dhaba (ends at the Dhaba's west edge x 1690; do not widen, it paints over the restaurant's left side)
    { t: 'cobble', x: 2944, y: 1060, w: 6, h: 156 }, // paved slot between Kain Tayo and the Cinema, // Main Street
    { t: 'plaza', x: 1130, y: 1316, w: 112, h: 92 }, // Tawny Square
    { t: 'cobble', x: 224, y: 1473, w: 480, h: 135 }, // the Garage forecourt
    { t: 'tunnel', x: 354, y: 1058, w: 58, h: 28 }, // north tunnel mouth, just south of Studio Halt (Dave, Nov 25 2026)
    { t: 'tunnel', x: 958, y: 1910, w: 58, h: 28 }, // south tunnel mouth, below the farm (Dave, Nov 25 2026: the tunnel runs the whole west side)
    { t: 'plaza', x: 1510, y: 1442, w: 548, h: 20 }, // grocery and garden front walk
    { t: 'plaza', x: 2060, y: 1420, w: 250, h: 24 }, // Orange store front walk
    { t: 'plaza', x: 562, y: 1442, w: 950, h: 20 }, // second street front walk
    { t: 'cobble', x: 322, y: 1462, w: 2432, h: 56 }, // Second Street

    { t: 'court', x: 1008, y: 1792, w: 112, h: 64 }, // tennis court by the gym
    { t: 'bcourt', x: 1008, y: 1888, w: 112, h: 64 }, // basketball court by the gym
    { t: 'plaza', x: 1192, y: 1472, w: 16, h: 96 }, // park cross path
    { t: 'plaza', x: 1136, y: 1512, w: 128, h: 16 }, // park cross path
    { t: 'cobble', x: 1140, y: 1276, w: 94, h: 40 },
    { t: 'plaza', x: 1636, y: 680, w: 32, h: 336 }, // Starvard promenade
    { t: 'plaza', x: 1592, y: 744, w: 120, h: 120 }, // Starvard central quad
    { t: 'plaza', x: 1516, y: 676, w: 272, h: 22 }, // Starvard north labs walk
    { t: 'plaza', x: 1582, y: 786, w: 140, h: 24 }, // Starvard quad cross walk
    { t: 'plaza', x: 1668, y: 952, w: 196, h: 28 }, // Starvard east gate walk
    { t: 'dock', x: 1726, y: 2350, w: 28, h: 118 }, // E2 Marina
    { t: 'dock', x: 86, y: 1226, w: 226, h: 34 }, // West Dock pier: the wood runs to the end of the water (Dave, Nov 23 2026)
    { t: 'dock', x: 300, y: 427, w: 160, h: 26 }, // the secret dock, NW shore: no sign, no map pin, just a pier in the pines (Dave, Nov 22 2026)
    { t: 'farmland', x: 3006, y: 1138, w: 330, h: 44 }, // the tiny RC airstrip, east grass by Crystal Lake (Dave, Nov 22 2026)
    { t: 'plaza', x: 1940, y: 520, w: 120, h: 18 }, // station platform
    { t: 'court', x: 1330, y: 1814, w: 70, h: 44 }, // gym court
    { t: 'farmland', x: 600, y: 1604, w: 130, h: 80 }, // E2 Farm crop corner, 1.7x the old 100x60 field (Dave, Nov 22 2026)
  ];
  const WALKABLE = [{ x: 1711, y: 2335, w: 58, h: 148 }, { x: 67, y: 1211, w: 264, h: 64 }, { x: 281, y: 412, w: 198, h: 56 }]; // the three dock decals plus a 5px standing margin on every side: the pier posts stick out 3px past the planks and a player standing at the very edge of the pier was still drawn sinking into it (Dave, Nov 22 2026)
  /* low walls: [x, y, w, h] (the Starvard campus wall, with a south gate and an east gate) */
  const WALLS = [[1432, 562, 436, 10], [1432, 562, 8, 466], [1860, 562, 8, 380], [1860, 1004, 8, 24], [1432, 1018, 184, 10], [1688, 1018, 180, 10]];

  /* outdoor props: [name, x, y, solid w, solid h, frame]  (x, y = top left of the sprite; solid box sits at its base) */
  const PROPS = [
    ['fountain', 1162, 1338, 40, 16], ['bench', 1142, 1390, 26, 6], ['bench', 1206, 1390, 26, 6],
    ['lamp', 266, 1264, 6, 4],
    ['dirttrack', 946, 756, 0, 0], // the motocross trail loop in the woods above Main Street, scaled 40% smaller with its entrance anchored in place (Dave, Dec 1 2026)
    ['mtrack', 1078, 1995, 0, 0], // the monster truck dirt oval south of the Studio, below its garage (Dave, Nov 30 2026)
    ['dirtbikew', 1058, 892, 30, 8], ['dirtbikeo', 1212, 892, 30, 8],
    ['skiresort', 1840, 200, 120, 12], // the little ski resort in The Mountains: lodge + chairlift, shrunk 40% and tucked up into the snow (Dave, Nov 30 2026)
    ['gazebo', 3436, 1560, 0, 0], ['scope', 3520, 1586, 10, 4], ['bench', 3400, 1620, 26, 6], ['sign', 3380, 1586, 8, 4],
    ['gazebo', 1176, 1488, 0, 0], ['bench', 1150, 1552, 26, 6], ['bench', 1218, 1552, 26, 6], ['flowers', 1152, 1492, 0, 0], ['flowers', 1236, 1492, 0, 0], ['flowers', 1152, 1536, 0, 0], ['flowers', 1236, 1536, 0, 0], ['tree', 1146, 1476, 8, 6], ['tree', 1238, 1476, 8, 6],
    ['bench', 1050, 1866, 26, 6], ['hoop', 1014, 1903, 10, 4], ['hoop', 1096, 1903, 10, 4],
    ['umbrella', 2250, 2240, 4, 3], ['towel', 2282, 2254, 0, 0, 0], ['umbrella', 2440, 2276, 4, 3], ['towel', 2420, 2288, 0, 0, 1], ['umbrella', 2130, 2208, 4, 3], ['towel', 2160, 2220, 0, 0, 1], ['umbrella', 2540, 2260, 4, 3], ['towel', 2570, 2274, 0, 0, 0], ['umbrella', 2300, 2190, 4, 3],
    ['bush', 2124, 1316, 12, 6, 1], ['bush', 2300, 1316, 12, 6, 0], ['bush', 2144, 1316, 12, 6, 0], ['bush', 2280, 1316, 12, 6, 1], ['flowers', 790, 1222, 0, 0], ['flowers', 954, 1222, 0, 0], ['bush', 1600, 688, 12, 6, 1], ['bush', 1690, 688, 12, 6, 1],
    ['statue', 1640, 776, 16, 10], ['lamp', 1624, 732, 6, 4], ['lamp', 1670, 732, 6, 4], ['lamp', 1624, 868, 6, 4], ['lamp', 1670, 868, 6, 4],
    ['bench', 1594, 760, 26, 6], ['bench', 1680, 760, 26, 6], ['bench', 1594, 836, 26, 6], ['bench', 1680, 836, 26, 6],
    ['tree', 1464, 688, 8, 6], ['tree', 1814, 688, 8, 6], ['tree', 1464, 926, 8, 6], ['tree', 1814, 926, 8, 6],
    ['flowers', 1606, 796, 0, 0], ['flowers', 1684, 796, 0, 0], ['flowers', 1600, 996, 0, 0], ['flowers', 1690, 996, 0, 0], ['sign', 1602, 998, 8, 4],
    ['sign', 1706, 2318, 8, 4], ['crate', 1700, 2340, 14, 8], ['hoop', 1388, 1790, 6, 4], ['sign', 1448, 1380, 8, 4], ['bench', 2440, 2110, 26, 6], ['bench', 2520, 2126, 26, 6], ['bench', 2600, 2110, 26, 6],
    ['bush', 1470, 1508, 12, 6, 0], ['bush', 1540, 1508, 12, 6, 1], ['bush', 1610, 1508, 12, 6, 0], ['lamp', 1524, 1586, 6, 4], ['lamp', 1592, 1650, 6, 4],
    /* E2 Farm pasture fences: the farm grew east (Dave, Nov 22 2026); the east gate is now the wide lane gap at y 1684-1748 where the dirt road comes in */
    ['fence', 380, 1572, 32, 6], ['fence', 412, 1572, 32, 6], ['fence', 444, 1572, 32, 6], ['fence', 476, 1572, 32, 6], ['fence', 508, 1572, 32, 6], ['fence', 540, 1572, 32, 6], ['fence', 572, 1572, 32, 6], ['fence', 604, 1572, 32, 6], ['fence', 636, 1572, 32, 6], ['fence', 668, 1572, 32, 6], ['fence', 700, 1572, 32, 6], ['fence', 732, 1572, 32, 6], ['fence', 764, 1572, 32, 6], ['fence', 796, 1572, 32, 6], ['fence', 828, 1572, 32, 6], ['fence', 860, 1572, 32, 6], ['fence', 892, 1572, 32, 6],
    ['fence', 380, 1812, 32, 6], ['fence', 412, 1812, 32, 6], ['fence', 444, 1812, 32, 6], ['fence', 476, 1812, 32, 6], ['fence', 508, 1812, 32, 6], ['fence', 540, 1812, 32, 6], ['fence', 572, 1812, 32, 6], ['fence', 604, 1812, 32, 6], ['fence', 636, 1812, 32, 6], ['fence', 668, 1812, 32, 6], ['fence', 700, 1812, 32, 6], ['fence', 732, 1812, 32, 6], ['fence', 764, 1812, 32, 6], ['fence', 796, 1812, 32, 6], ['fence', 828, 1812, 32, 6], ['fence', 860, 1812, 32, 6], ['fence', 892, 1812, 32, 6],
    ['fenceV', 372, 1588, 6, 32], ['fenceV', 372, 1620, 6, 32], ['fenceV', 372, 1652, 6, 32], ['fenceV', 372, 1684, 6, 32], ['fenceV', 372, 1716, 6, 32], ['fenceV', 372, 1748, 6, 32], ['fenceV', 372, 1780, 6, 32],
    ['fenceV', 908, 1588, 6, 32], ['fenceV', 908, 1620, 6, 32], ['fenceV', 908, 1652, 6, 32], ['fenceV', 908, 1748, 6, 32], ['fenceV', 908, 1780, 6, 32],
    ['sign', 918, 1648, 8, 4], ['crate', 404, 1610, 14, 8], ['crate', 422, 1610, 14, 8], ['flowers', 930, 1760, 0, 0], ['flowers', 930, 1640, 0, 0],
  ];

  const VEHICLES = [
    ['City Cruiser', 'sedan', '#e0604f', '#f8e4b1', 1359, 1515], ['Tugboat Mini', 'hatch', '#2f9a9a', '#f8e4b1', 1921, 1505], ['Mountain Truck', 'truck', '#2f6fe0', '#f8e4b1', 1967, 659],
    ['Old Beach Van', 'van', '#d8c79a', '#5a6b5a', 1800, 2190], ['Beach Buggy', 'buggy', '#f2b93b', '#121c3c', 2960, 2070], ['Lake 4x4', 'truck', '#2f9a7a', '#f8e4b1', 3212, 1330],
    ['Starvard Shuttle', 'van', '#a8243a', '#e3bb63', 2498, 1132], ['Studio Roadster', 'sedan', '#f6a6b8', '#121c3c', 1316, 1035], ['Tesla Model Y', 'tesla', '#f3f4f6', '#14151a', 1371, 1695],
    ['Ferrari', 'wedge', '#e0302f', '#14151a', 2080, 1340], ['Garage Truck', 'truck', '#e8a020', '#2d3036', 798, 1312], ['Farm Tractor', 'tractor', '#3f9e4d', '#ffd23f', 640, 1700], ['Rally Buggy 1', 'buggy', '#e0604f', '#121c3c', 575, 2030], ['Rally Buggy 2', 'buggy', '#2f6fe0', '#121c3c', 610, 2012], ['Rally Buggy 3', 'buggy', '#8a5ad8', '#121c3c', 540, 2008],
    ["Dave's Dirt Bike", 'bike', '#f3f4f6', '#f2c230', 904, 1304], ['Speedboat Sunny', 'boat', '#f2b93b', '', 1706, 2440], ['Speedboat Coral', 'boat', '#e0604f', '', 1776, 2420], ['West Ferry', 'ferry', '#3f7fbf', '', 120, 1298],
    ["Sam's Monster Truck", 'monster', '#2f6fe0', '#f8e4b1', 250, 1533], ['Garage Pickup', 'truck', '#e0604f', '#f8e4b1', 559, 1539], ['Garage Hatch', 'hatch', '#2f9a7a', '#121c3c', 649, 1517], ['Hot Air Balloon', 'balloon', '#e8a020', '#2a9db8', 3260, 1085],
    ["Raj's Food Truck", 'foodtruck', '#f3e2b8', '#3f7a3a', 2493, 1543],
    ['Cigarette Boat', 'cigarette', '#d8232a', '#ffffff', 268, 441], ['Plane', 'plane', '#d8232a', '#ffffff', 3560, 1130],
    // The Garage showroom fleet: parked INSIDE the room (room-local coords, home 'garage'), every one drivable
    ['Fire Truck', 'truck', '#d23a2e', '#f4f4f4', 360, 161, 'garage'],
    ['Ambulance', 'van', '#f4f4f4', '#d23a2e', 533, 161, 'garage'],
    ['Loader Tractor', 'tractor', '#3f9e4d', '#ffd23f', 273, 322, 'garage'],
    ['Yellow Tractor', 'tractor', '#f2b93b', '#2d3036', 446, 322, 'garage'],
    ['Box Truck', 'truck', '#3fae5a', '#f4f4f4', 706, 161, 'garage'],
    ['Police Car', 'sedan', '#f4f4f4', '#14151a', 880, 161, 'garage'],
    ['Red Race Car', 'wedge', '#e0302f', '#14151a', 273, 484, 'garage'],
    ['Blue Race Car', 'wedge', '#2f6fe0', '#14151a', 446, 484, 'garage'],
    ['Purple Race Car', 'wedge', '#8a5ad8', '#14151a', 620, 484, 'garage'],
    ['Green Pickup', 'truck', '#2f9a7a', '#f8e4b1', 706, 322, 'garage'],
    ['Dump Truck', 'truck', '#3f9e4d', '#5a6b5a', 186, 161, 'garage'],
    ['Island Taxi', 'sedan', '#f2b93b', '#14151a', 880, 645, 'garage'],
    ['Go-Kart Green', 'buggy', '#3fae5a', '#121c3c', 793, 484, 'garage'],
    ['Go-Kart Pink', 'buggy', '#ee88aa', '#121c3c', 880, 484, 'garage'],
    ['Go-Kart Purple', 'buggy', '#8a5ad8', '#121c3c', 966, 484, 'garage'],
    // V0.58 fill-out (Dave, Nov 23 2026: fill the Garage with interesting vehicles): every bay taken
    ['Red Monster Truck', 'monster', '#d23a2e', '#f8e4b1', 273, 161, 'garage'],
    ['Orange Monster Truck', 'monster', '#e8a020', '#14151a', 966, 161, 'garage'],
    ['Green Monster Truck', 'monster', '#3fae5a', '#f8e4b1', 186, 322, 'garage'],
    ['Purple Monster Truck', 'monster', '#8a5ad8', '#f8e4b1', 620, 322, 'garage'],
    ['F1 Racer', 'wedge', '#e0302f', '#f4f4f4', 620, 161, 'garage'],
    ['Yellow Van', 'van', '#f2b93b', '#14151a', 793, 161, 'garage'],
    ['Cop Car', 'sedan', '#14151a', '#f4f4f4', 360, 322, 'garage'],
    ['City Taxi', 'sedan', '#f2b93b', '#14151a', 793, 322, 'garage'],
    ['Gold Race Car', 'wedge', '#e3bb63', '#14151a', 966, 322, 'garage'],
    ['Tiny Go-Kart', 'buggy', '#2f9a9a', '#121c3c', 186, 484, 'garage'],
    ['Pink Tesla', 'tesla', '#f6a6b8', '#14151a', 360, 484, 'garage'],
    ['Ice Cream Van', 'van', '#f4f4f4', '#ee88aa', 533, 484, 'garage'],
    ['Spare Dirt Bike', 'bike', '#2f6fe0', '#f2c230', 446, 161, 'garage'],
    ['Spare Rickshaw', 'rickshaw', '#e0604f', '#2f9a9a', 706, 484, 'garage'],
    ['Red Jeep', 'jeep', '#c0272d', '#14151a', 186, 645, 'garage'],
    ['Sailboat Palm', 'sailboat', '#c9a26a', '#f4ead2', 1588, 2348],
    ['Sailboat Cove', 'sailboat', '#c9a26a', '#f4ead2', 1864, 2388],
    ["Dave's Mountain Bike", 'bike', '#2e8f86', '#f2c230', 290, 204, 'dave'],
    ['Plane 2', 'plane', '#2f6fe0', '#ffffff', 2560, 1270],
    ['Plane 3', 'plane', '#3fae5a', '#ffffff', 2740, 1270],
    ['Plane 4', 'plane', '#f2b93b', '#121c3c', 2920, 1270],
    ['Plane 5', 'plane', '#8a5ad8', '#ffffff', 3740, 1130],
    ['Plane 6', 'plane', '#e0604f', '#ffffff', 3920, 1130]
  ];

  const PLACES = [
    ['rail-station', 'E2 Express', 2000, 560, 110], ['mountains', 'The Mountains', 1920, 452, 0], ['forest', 'Pine Forest', 940, 640, 300], ['lake', 'Crystal Lake', 2830, 860, 420], ['studio', 'The Studio', 1955, 1888, 210],
    ['starvard', 'Starvard University', 1650, 800, 250], ['tawny', 'Tawny Square', 1186, 1362, 70], ['rue', 'Main Street', 1162, 1246, 150], ['french', 'Chateau', 885, 1200, 100], ['clubhouse', 'The Clubhouse', 1229, 1150, 90], ['bank', 'E2 Bank', 1765, 1150, 80], ['dhaba', 'Punjabi Dhaba', 2347, 1150, 80], ['kaintayo', 'Kain Tayo', 2826, 1150, 80], ['biggym', 'The Big Gym', 2553, 1150, 80], ['tugboat', 'La Oficina', 1544, 1150, 190], ['arcade', 'The Arcade', 1952, 1150, 80], ['coffee', 'Coffee Shop', 2155, 1150, 80], ['theater', 'Cinema', 3050, 1150, 80], ['grocery', 'Corner Grocery', 1595, 1384, 80], ['garden', 'E2 Garden', 1765, 1384, 80], ['radio', 'E2 Radio', 1960, 1384, 90], ['orange', 'Orange Store', 2185, 1384, 90], ['broadway', 'Broadway', 680, 1404, 80], ['photo', "Quezza's Photo Studio", 1149, 1404, 80],
    ['comedy', 'Comedy Club', 1253, 1376, 70], ['customs', 'E2 Customs', 932, 1419, 110], ['gym', "Chadwick's Gym", 1240, 1860, 130], ['tennis', 'Tennis Court', 1064, 1824, 80], ['bball', 'Basketball Court', 1064, 1920, 80], ['park', 'Peaceful Park', 1200, 1520, 95], ['amph', 'Amphitheater', 2560, 2090, 170], ['mtrack', 'Monster Truck Track', 1578, 2240, 130], ['lookout', 'Peaceful Lookout', 3440, 1610, 220], ['lighthouse', 'The Lighthouse', 3290, 2070, 210], ['beach', 'The Beach', 1600, 2240, 0], ['marina', 'E2 Marina', 1740, 2360, 90], ['westdock', 'West Dock', 210, 1245, 120], ['welcome', 'E2 Welcoming Center', 425, 1150, 80],
    ['clothes', 'Clothes Store', 620, 1150, 80],
    ['gallery', 'The Gallery', 1424, 1419, 80], ['garage', 'The Garage', 393, 1416, 110], ['town', 'Town District', 1560, 1620, 130], ['raj', "Raj's Burritos", 2514, 1480, 150], ['farm', 'E2 Farm', 550, 1700, 210],
    ['airfield', 'Airfield', 2975, 1195, 130]
  ];

  /* outdoors: most of the crew spend the day inside La Oficina */
  const CREW = {
    dave: { home: [1120, 1580], lines: ['Welcome to E2! I write the songs around here.', 'The view from Peaceful Lookout is unreal.', 'Grab a car and hit the beach. Any of them. They are all ours.'] },
    ray: { home: [3470, 1650], lines: ['Sit a while. The lookout is the quiet end of the island.', 'I have watched that sea for forty years. Still good.'], wander: 14 },
    sam: { home: [608, 1300], lines: ['Welcome to E2! I am Sam. You will find me here on Main Street, right by the Welcoming Center. Ask me anything: what to do, where things are, how to earn pesos.', 'Main Street is my favorite post. Everyone passes by here sooner or later.', 'New here? Start with the Welcome Coin inside the Welcome Center, then come ask me what sounds fun. I know every corner of this island.'], wander: 30 },
    dinesh: { home: [1740, 2380], lines: ['I keep the ferry running. It mostly runs on hope and one script.', 'The dock sensors report to me every morning. So far: water. Every day, water.', 'One day this ferry takes us somewhere new. I am building the somewhere.'], wander: 36 },
  };
  /* animals and mascots that wander outdoors (art from extras.webp) */
  const CRITTERS = [{ id: 'rex', kind: 'dino', name: 'Rex', home: [1080, 1400], range: 60, lines: ['Rawr! (That means welcome to E2.)', 'Rex is the E2 mascot. The backpack is full of snacks.', 'Rex sniffs your pockets, finds nothing, and forgives you.'] },
    { id: 'bessie', kind: 'cow', name: 'Bessie', home: [480, 1660], range: 55, lines: ['Moo. (Bessie runs this farm. The humans just help.)', 'Moo moo. (Yes, the grass really is greener here.)'] },
    { id: 'woolly', kind: 'sheep', name: 'Woolly', home: [515, 1690], range: 45, lines: ['Baa. (Woolly is 90 percent fluff by volume.)', 'Baa baa. (A haircut is scheduled. Woolly has opinions.)'] },
    { id: 'cloud', kind: 'sheep', name: 'Cloud', home: [640, 1760], range: 45, lines: ['Baa. (Cloud dreams of being a pillow.)', 'Baa. (Counting sheep? Start here.)'] },
    { id: 'pickles', kind: 'pig', name: 'Pickles', home: [470, 1760], range: 50, lines: ['Oink. (Pickles found the mud. Pickles is the mud now.)', 'Oink oink. (Truffles are just fancy mud snacks.)'] },
    { id: 'truffle', kind: 'pig', name: 'Truffle', home: [545, 1745], range: 40, lines: ['Oink. (Truffle handles farm security. Naps are security too.)', 'Snort. (That means the perimeter is secure.)'] },
    { id: 'henrietta', kind: 'chicken', name: 'Henrietta', home: [660, 1680], range: 60, lines: ['Bawk bawk! (Henrietta lays the eggs for the E2 breakfast.)', 'Buk buk. (She has seen the other side of the road.)'] },
    { id: 'nugget', kind: 'chicken', name: 'Nugget', home: [430, 1700], range: 55, lines: ['Bawk. (Nugget is small but the boss of the coop.)', 'Peep. (Nugget said a bad word.)'] },
    { id: 'pecky', kind: 'chicken', name: 'Pecky', home: [585, 1720], range: 50, lines: ['Buk. (Pecky pecks first, asks questions later.)', 'Bawk! (The fence is decorative. Pecky respects it anyway.)'] },
    { id: 'ofillama', kind: 'llama', name: 'Llama', home: [250, 350], range: 60, room: 'oficina', slow: true, lines: ['...'] }];   // the office llama (Dave, Nov 23 2026): ambles slowly around La Oficina; pressing E beside it opens LlamaChat instead of a talk panel

  /* painted scenes laid on the map. solids, door and spots use the picture's own pixels (size in ref) and are scaled to w x h.
     spots: [x, y, reach, label, what, speaker ('me' = the player), lines, face (cast id or [x, y, w, h] in the picture), meets, sound] */
  const SCENES = [
    /* Raj's Burritos: the painted plaza scene is gone (Dave's call, Nov 19 2026); the truck is a prop now (see PROPS).
       This invisible scene only carries Raj's order spot, at the same world position as before. */
    /* Euroville master painting (Dave, Dec 2 2026): ChatGPT painted the whole continent as ONE island from the current
       map + the Euroville poster; it lies under the band paintings as Euroville's ground. nodecal: it must not turn the
       whole continent into car-road or clear its trees. mask2: 2 bits per tile over the rect, 0 land, 1 ocean, 2 shallow,
       3 sand; game.js shapes the open-country tiles from it (inside the band boxes the original tiles are kept). */
    { id: 'euromaster', img: 'euro-master-sharp.webp?v=1', x: 5728, y: 224, w: 7536, h: 3392, ref: [1672, 941], solids: [], spots: [], nodecal: 1, mask2: 'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWlVVVVVVVVVVVVVVVVWqVVVVVVVVVVVaqqlVVVVVVVVVVVVVVaqaqqqqqqlqqqlVVVVVqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVaqaVVVZqVqqlalqpVVVVVVVVVVZVVWWqqqlVVVVqqWVaqqqqqqVVVWlVVVVVVVqqqqqqqqCqqqqqqpVqqqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqpVaqqqlZWpgVqqqqqqqpVVVVVVVVqCmqqqqqqlVVVaqqqqqqaaqqqqWqqqVVVVVVWqqqqqqqoKqiqqqqqqqqqqqqmlVVVVVVVVVVVVZaVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqpaqqqqqqqqqqgaWJqkaqqqqCqqqqVVVVWmgAKqqqqqqlVVaqqqqqkZJVaoKqqqqqlVVVVWqqqgKqgqqqoAmqqqqqqqqqqqqqVVVVVVVVVVVVqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqqqqqqqqqqqqASVqglWqgqoQKqqqpVVVqqigAqqWqqqqqqqqqqqqQFAVaoCoKAqqqqqqqqqqqgpYAKaqoAqqqqqqqCqqqgAqVVVVVVVVVVWqqqqmoVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqlVWqqqqqqqMKqqqjAKgAaVgCVWYBUJUFaqqqlVVqJqgAqpVqoAqqqqqqCqgAFVmmqKgoAqiiqqAKqpQWoqAAAgAiqqKgAqoAAAqpgAKqqVVVVVVVVqqqoQAABpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqlaqqqqqoAMAKqoAwAAAJVYKVVYAACUIFqiqqqqqlqCYqqVaAAqqqqqoAKAABVmqKqAKgqCqpWgqqkAYIqoCgAAKqqpQASgAAAKCQIBqqqVVVVVWqqqqgAAAAYaqmqqpVVVVVVVVVVVVVVVVVVVVVVVVVqqqqoqqqqqgKDzwAMAP8DwAAAAYFFVQAUAIAEIAqqqFWmgqgKqmoAIAIKqqoAAgIBVVpZWgCgAAFlaoFqQAoAIqqACAAJKqoAAAAAAAqaJVaqpWlVVZqqopAAAAAAAUGqqqqVVVVVVVVVVVVVVVVVVVVVWWpqqqqqPxPAqoPA//AD8ADwAAAAAAgBFJACYAKIVWgKqoFRUAKACqagAACqpVQoAAAKpAVZVWAAgAAVVWgCoAqigACqoAAABCAkAAAAAAAJaAFaqqqpVaqqqAAAAMAAAAAAqqqqqlVVVVVVVVVVVVVVVVVVWqqqqqqqr//AA/8DA8AAAAAAAAAAAAAAABQBIAAqqlgAUEAVBgAAACqWgGgAiBVAQAAFoApVVRFAAAAABVWgWAKqgAAgqoAAAFVBQAQAEMAABUACVqqqqqqqqIAAAAAAAAAAAIACqqlVVVVVVVVVVVVVVVVVVaqqqqqqqgP/AAM8AAAAAAAAAAAAAJQAAAFYAgAAKgqgAkFAVCAACWAFqBBACqRVSQAAIAAKBVVAAAABamaoAFiAaAAAKqpQABoVAAAkAVAAAAAAAVqqqqqqqoAAAAAAAAAAAAAAAiqqqVVVVVVVVVVVVVVVVVaqqqqqqqM/8AAAAAAAAAAAAAAAAAAQAAAWgAqoAAAAWqpEAKgAApAAApAAAKFVVZUACgAAAqRBFAAEAAAACoFUAaAAAKoAQABUFAAApZZgAAAAAAAACqqqCAAAAAAAAAAAAAAAAAAKqqlVVVVVVVVVVVVVVVVqmqqqqqDwPwAAAAAAAAAAAAAAAAQAQAUBgAAKoAAAAKqpVQAgKBVUAAKAAAAAFVVWQEAAAAKVGKAAKAAAAAABUAIAAAAAAAAFQEAABVpaoAAAYAAAAACqoAAAAAAAAAAAAAPwAAAAAKqpVVVVVVVVVVVVVVVVpVqqqKPPAAAAAAAAAAAAAAAAAAAAQKiqaCAAAoAgAAIqlVgApVZWgACgUAIAGGqkWQAAAAABkWIAAAAAAAAAQUAAABgAAAUACAKSVVVVagAAAAAAACAAqoAAAAAAAAAAAAA/wAAAAACqqlVVVVVVVVVVVVVVVlqqqKAAAAAAAAAAAAAAAAAAAAAAAAaAAEFAACoAAAAIBqVpFUWFQAACoAKlFGIKlWAAAAAAAABAAAEAAAAIFVAAAABAKQAWAAhZFBAAVVAACAAAAUBAAGlAAAAAAAAAAAAAAAADAAAAqqqlVVVVVVVVVVVVVpWqqoADwAAAAAAAAAAAAAAAAAAAAAKgAFEGAAAAAAAAAAqqlVBWFAKqqaAqUUGoIppBAAAAABEAAAAlKAAAAlVagKkEACUACAAAZVUAAAABAAAAQAkEAACpQAAAAAAAAAAAAwAPzAAAACKqpVVVVVVVVVVVVaWqCoAAAAAAAAAAAAAAAAAAAAAAAAAAgAFVQUIAAACAAAgoAJValaAFpWRUAkUGECooEAAAAAAGYDACVqgAAABVoAFWQAAGUAAAGVUAAAAAAAAEVAAUFAAAaQAAAAAAAAAAAAAAwDAAMAACqqVVVVVVVVVVVVqqqCjAAAAAAAAADw/D/AAAAAAAAAAACgCVlBQQAAAChVQYAAAloFVCUZABUAgpKEBqKkBABVAJagMABZQAAAAAQoIGqQAACUAAAFVUAAAAAAAAAFAAEEAAAagAAAAAAAAAAAAAAA/w/PAACCqqVVVVVVVVVVWqqqADAAAAAAAD//z/////AAAAAAAAABACVABAAAAFAilAIAAAKqVUFQIACoAAoBUAgAAFAAAAAAAMAAAAAAAABiKoagGUAFUCAABVAAAAAAAAAAAAAAAAABqQAAAAAAAAPAAA8APD/8PAAACqqVVVVVVVVVVWqqoAAAAAAAAADAAAAAAD/AAAAAAAAACBBVhFAAAAVAqmAYAAACCVQYAoAAAAIAJAAYACAAAAAAAIDAAAAIAAoqAAICgBVAFQCAAAQAAAAAAAAAAAAAAAAABpAAAPAAAAA8AAD/D//////AACqqlVVVVVVVVVWqqgAAAAAAAAAzAAAAAAA/AAAAAAAAAAAAIAFUABAVBaWCgAAAAAqQAAAACIAACAEAYAAAAAAAAAAjCAAAmgCAAAAACgBQAFQAAAAAAAAAAAAPAAAAAAAAAWgAAA/AAAA8AADA/D8P/w//AACqllVVVVVVVVVaqoMAAD/P///D/AAAAAAA/8P/w//AAAAAAABVUEBUUIApGgAAAAAAAQAAAAAAAqgVWoAAIAAAAAAAgAAAABgAAAAgAAqkBVlQAAAEAAAD/EABD8AAAAAAAFqAAAwMAAAAAAAMA8AMAD/DPwAAClVVVVVVVVVVqqjAAAPwAAAAAAAAAAAAAAAAAAAP8AAAAAAGmkWpUAAAJVAAAAAoACQAAAAAAAqUUaoAAKAAAAAAAgAAAACAACZAooAAABlQAAAAUAAAMAEAFT/AAAAAAAGoAD/wAAAAAAADwPwAMAAPwMAAAClVVVVVVVVVVqqgAAAPAAAAAAAAAAAAAAAAAAAAA8AAAAAAFVVVlaYAAlRAAAAAoAAQA8/8AAAABVYAAAAAAAAgAAAAAACCAAAlCWkAAAmpAAAAAAAAAADAABTDMAAAAAAagA/wAAAAAAAPDA/DD8AAAAPDAABqVVVVVVVVVWqqAAAAMAAAAAAAAAAAMAAAAAAAAA8AAAAAAAFVVlRVAApAAAAAAIAAAD///wADCAUoAAAAAAAAAAAAAAAIAAAAqiWkYAAmpAAAAAAAAADAAAAAP/AAAAAAqgA/AAAAAAMAMD/8D/8AAAAPDAABqpVVVVVVVVqqo8AAAPwAAAAAAA/wADwMAAAA8AD8AAAAAAAFSgVBUAAAAAAAAAAAAD/8DDwAAAAoAAAAAAAAAEAAMAA8AAAAAKVaVYgAgKGUaQQQAAAPAAAAADDwAAAAAakA/AAAAAAAAADMD////AAAAAAAAqqVVVVVVVVqqjwAAAP8P/8A/D/8AAA//AMAA/z/8AAAAAAAFQAFBQAAAAAAAAAAAAD8AAAAAAACgAAoAAAAAIAAAwDAAAAAAAJaqqqQAAKKhqkEAAAA8AAAAADzwwAAAAClAAAAAAAAAAAADAP////wAAADAAKqVVVVVVVaqqPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQqAAD8ADAAAAD//zzDPMAIAAmqoAAAAAAAADPAAAAAAACqqqqpagAKqCWlEAAAM8AAAAAD/8AAAAAAKUAAAAAAwAAAAD//wA///AAAADACqpVVVVVVaqrwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAZQAwAAAAKAAAP/zzP/MAAAAlpYAAIAAAAAAMAAAAAAAFaqqqqqoACgBEEEAPAA8AAAAAD/8AAAAAAGpAAAAAAAAAAAAD///////8AAAAAKpVVVVVVaqjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFYAAAACglAAAD/zzP///8AqVlYAAJAAAAAA8AAAAAAAGqqqqqqYAApVUEEAwAA/AAAAAD/AAAAAADCoAAMAAAAAAA8AAA//MP//8AAAAAKqVVVVVVqqsAAADwP/8MAAP/AAzD8AA/wAMAz/MAAAAAAMAACQAABaACgAAKgAAAoP/////8AKlQVQAAJgAAAAA8AAACAAAKqqqqqqoAAAEEAAPwAAD8AAAA//wAAAAAAGoAAAAAAAADAAAAAAP/APzADw8AAqqlVVVVaqqAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAMAMAAAABVAAAJAFgAAAAAAAAD////8AAAAhWgAAKgAAAAIMCAACAAAKqqqqqpoAAAEFAAPAAAAP8AA///AAAAAAAGoAAAAAAAAPADAAAAA/8MAA//AAAaqpVVVWqqDwAAMAAAAAADDAAAAAAAAAAAwAAAAAAAAAAAAAACUAAAJQFAAAAAAAAgAMAMAAqAACBWgAAAAAAAAqMAAAAAAAAaqqqqqACAAQAD///8AAD//////AD/AAAAGkAAAAAAAAAAAAAAAA//8ADD/wAAAqqVVVqqqDwMAwAAAAADAAwAPwA8A/wAMwAAAAAAAAAAAAAAAAAAIFQAAAAAAAAAAAAAAoCqAACgChAAIAAAAAmDAAAAAAAAWmqpaYAFAAAAD////wAAAPD//8A//8AAACoAAAAAAPAAAMMAAAADA/DAAMAAAAqpVVVqqjDAAAAAAAAAD/8AA//////8A8ADAAAAAAAAAAAAAAAABqVQAgAAAAAAAAAAACgAIAAABQBqAlAAAAAkgAAAAAAABVVpYVaAVoAAAP/AP/8AAA/AwAAD///AAAKoAAAAAAA/wAAAAAAAAAPwAAMAAAAKqVVVqqP8AADAAAAAADD/8AP/////wA///AAAAAAAAAAAAAAAABoFYCgAAAIAAAAAAAAAAAAAABgBVqVAAAAoUmVAAAAAAFVBoYUGlVgAAA/8AAD/AAA/AAAAP///AAAakAAAAAAAAAGlAAAAAAAAMAAPAAAAKqlVWqqDwAADAAAAAAAD8AADz///PAAAPAAAAAAAAAAAMAAAAAQAVkpgAAAAAAAAAAAAAAAAAAAABoAqAAAAAAVVAAAAAABVBAFAEAUAAAD/AAAA/8AAP8AAAP///w/AqoMAPwAwAAAKqQ/MwAAAAMAAPAAAACqlVWqqAAAwDAAAAAAAD8AAPA//8DwAAPAAAAAAAAAAAAAAAAAUAFVEQAAAAAAACAAAAAAAAAAAAVgAAAAAAAAFVBAAAAAAqAAEAIAgBAAD/AAMAP/AAA/wAP////AMFqgADwADwAAAAAA//AAAAAMAAPAAAAAqlVWqoAA/wAAA//////////D//8D/////////////AAAwAAAAQEFVVQAAAAAPAAAAAAAAASJagCgAAAP/wAAABVBBAAAAAAAAFAEAABAA/8AAAAD/8AAPwD/////AMWqAADwADAADwgwA/wA/AAA8D8PAAwwAKlVWqqAAAAAAAA///////8/D/////////////////AAAMAAAAAAAEAADzAAP8AAAAAAAAKCURoAAAAAAAAAAAABVAEAAAAAAAAAAAAAAD/wAAMAA///8////8///wBqkAAAwIPAAA8D8A/AD/AAAPw//ADwAAKlVWaqjAAAAAAAAAAAAAAAAAwj/AAAAAAAAAAAAAAAAAAMAAAAAAAAAA8AAAAAAAAAAAUGCVFAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAP/AAAMAAD//////8AP/A//KQAAAKoqAAAPAoD8AAAAAAP88/AAAAAqVVVaoAAAAAAAAAACVAAAAAAAQAAAABQAzwUAAAAAAAAADAAAAAAAAD///MAA//AAAACQAABAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAP/wAAAPAAAD////8AAAAAAP/AA/8CmqBAAwwAD8AAADAAwP/AAAAAAqlVVqjwAAAAAAAAAApAAAP/AAQAAAABgAP8YAAAAAAAAAADAAAAAAAAAAAAAAAAAAAABAAABQAAAAAAAAAAAAgAAAAAAAAAwAPwAAAP//AAAADAAAAA8AAAAAAAAACPzwP/AAQBAAAAADwAABAADwDPAD/wAAqlVVqgwAAAAAAAAAAKAAAP/AAAAPP8BAAAAYAAAAAAAAAAAA/AAAAAAADDADDDAAAAAAAAAAAAAAAAABUAEAAAAAAAAwAAAAAAA////wAAAAAAAAAAMAADMAAAAADFT/ADAAAWCPACqoA/8AyAA/wADwP/wACqlVVqg/AAAAAAAAAAIAAAP/AAA////yDwAAYAAAAAAAAAAAAADDAAAAA/PD//8AAAAAAAAAAAAAAAAKqpQAAAAIAAAMAAAAAMAP///wAAAAAAAAAAAMAAAMAAAAAAZT/AAAAAWAPAKqjA/AAAAPAAAD/A/AAKqVVVqjAAAAAAMAAAAKAAAP/AAAAAAACgAAAKAAAAAAAAAAAAAAAAAAMAAPAA/ADAAAAAAAAAAAAAAAKCgAAAAAIAAAAAAAAAPAP///AAAAAAAAAAAAAAAwAAAAAABqA/AAAKlYAPAAAAA8AADw8AAAD/8AAAqqVVVaoD/AAAAMAAAAaAAAP/AAgAAAACgAAAKgD/P/8AAAAAAAAAAAAAAAAAAPAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAAFWoA/wPADMUAPAAUMA8AAAPAAAAMAAAAAqqVVVaqo/AAAAAAAAAaAAAP/AAAAAAABgAAAAUP///8AAAAAAAAAAAAAAAAAAPAAAA8AAAAAACgCAAAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAAAAFVWpQAPwPAAAAP/AMUMA8AAAMAAAPAAAAAAqpVVVaqqADwAAAAMMAKAAAP/AAAAAAAAgAAAAGP///wAAAAAAAAAAAAAAAAAADAAAAAAAMAAoCAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAFWqkDDwP/AAP/////AUMA//AAAAAAAAA8AAAClVVVWqqoDwAwAAAAAKAAAP/AAgAAAABgAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAABUAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAAVoMA/8AA//Dz////8AAMDwP//wAAAAD/8AAAApVVVVaqqo8AMAAAAAKAAAP/AAQDAAAAgAAMACAAAAAAAAAAAAAAAAAAAAAAADAAAAMFUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAxaAA8AwAAP////////////AD//wAAD/8/AADAApVVVVWqqqMADwAAAAKAAAAAAAQP//AMgAAMACAAAAAAAAAAAAAAAAAAAAAAAPAAAAAFQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAxkwAAAAAADP//////////wAD/w/////MAAADwMqpVVVWqqqvAD8AAAAKAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAABVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAxkwAAAAAAAAPwA/w/////wAD/////8MAAAAAwAqpVVVWqqqgMAMAAAACABAQUFX8VVVRUAwAAVTxQFQVQAAAAAAAAAAAAAAAAA/AAAABkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8AAAAAAAAAAAAADwAAABkAAAAAAAAAMAAAP/AP/////8Az///wAAAA/w/yqVVVVqqqqPAAAMPAaACCABQAAEAACBQAAAAAAAqAAVQAAAAAAAAAAAAAAAP/AAAAGoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAACkAAAAAAPAAAAADwAAAAMAP8AAAAA/wAAAA/D/8pVVVVVqqqjwAwAABoAAAAAAAQAAAAwDAD/8CgAAAACkAAAAAAAAAAAA////DAAABYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8A/AAAAAAAAAAAAAAAAAgAAAAAAAAwAAA8AAAAAAAAAAAAAAD/AAP8AP8ApVVVVVaqqrwAwAAGgAAAAAAAgAAAAMMAAA8CgAAAAAFAAAAAAAAAAAPz///AAAAVgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPDww/wMAAMADwAAAAAAAAw/AAAAAAwAAPAAAMAAAAAAAAAAAAP/AA/A/8qlVVVVVVaqoDAMAAoAAAAAAAwgAAAAAAAAAABgwAAAABQAAAAAAMAAD8D//8AAAFVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADMAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAwAAA/A//A//8CqVVVVVVVaqADwAAFgAAADAADAQAAAAAAAAAABgwAAAAAkAAAAAAMAAzwP//8AAAVQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAADAA8AADMADAAAAAAAAMAAAAAAAAAAAMMDAAAADAAAAAAAADPAP/A//KqpVVVVVVaqoAAAAAAAAAAAwAMAgAAAAAAAAAACgAAAAAAkAADwA8D8APwD//wAABVAAAAAAAAAAAAAAAAAAAAAAADxVVAAAAAAA8AD8AAMPwDDw/wAAAAAAAAUAAAAAAAAAAMAAADAAAAAAAAAAAAAAD8P8qqqlVVVVVWqqDAAAAAAAAAAAA/8AgAAAAwAPAAACgAAAMAAEAD8APAAAAAAAD8AAABkAAAAAAAAAAAAAAAAAAAAAAAAFVVVRAAAAAAMAAAAAAAAAAMAAAAAAAAAQAAAAAAAAAwAAAAAAAAAAAAAAAAAAAz8PyqqlVVVVVVWqow/AAAwAAAAAAAPDwg////AAAP//CgAAAAAAIAPwAAAAAAAAADwAAACkAAAAAAAAAAAAAAAAAAAAAAAFVVVVVQAAAAAAAAAAAAAAAAAAAA/AAAAAAAAPAAAAADwAAAAAAAAPAAAAAAAAAAA8/KqqVVVVVVVaqjAwAwAAAAAAAAAAAAgAPAAAAAAwACgAAAAAAA/AAAAAAAAAAAPwAAAClAAAAAAAAAAAAAAAAAAAAAAAVVVVVVUAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAP/wAAAAAAAAAAAAAAAAAAAA8PqqpVVVVVVVaqoQAAAAAAAAAAAAAwAgAMAAAAADwACAAAAAAA8ADwAAAAAAAAAPAAAAApUAA/AAAAAAAAAAAAAAAPAAAVVVVVVVAAAAAAAAAAAAAAAAAAAAPAAAAAPAAAAAAAAAwAAAAAAAAAAAAwwMAAAAA8CqplVVVVVVVaqqgD/AAAAAA/AAMADA/////AAD/8//wAAAAPAAAPAAAAAAAAAMPwAAAAKlVQAAAAAAAAAAAAD/MFAAAAVVVVVVWAAAAwAAAAAAAAAAAAAAAPAAAAAPAAADAAAAAAAAAAAADAAAAAPA/8DwAD/yqqlVVVVVVWqqqgDwwAAAAAAAAwAA///wP/AAA/MM//wAAA/AAAAAAAAM/AAAAD8AAAAAqVVUAAAAAAAAAAD88AAAMAABVVVVVQAAAAwAAAAAAAAAAAAAAAPAAAAAMAAA/DAAAAAAAAAAAD/AAAADAPDPwAD8MqqVVVVVVVqqoIAMAAAAAAAAAAAAADwVVVVAABVQAPA/8A/AAwAAAAAAMPAAMwAPAAAAAAAGpUAAAAAAAAADAAAAAAAPAVVVVVAAAAAwAAwAAAAAAwAAAAAPAAAAAAAAAMDwAAAAAADzA/wAADAAAAAAAAAPwAqqVVVVVVWqqgAPAAAAAAAAAAAAAADxaqqVAAFVAAUAD//wAAAAAAAAAAPA8ABAAzAAAAAAAGVAAAAAAAAAAAAAAAAADwVUVlUAAAAAwAADAAAMPwAA8AAA/AP8AAAAAAMDwADAMAAMwAADAAAwAAAAAAAP8AwKqVVVVVVWqoADwAMAAAAAAAAAAAAD1gAAAAAAAAAAAAP/APAAAAAAAAAAAAAAD/wDAAAAAAApQAAAAAAAAAAAAMAAAAAwgQpQAAAADAAAAMAAAAwAMADAD/wAAAAADwAMPwAAAAAAAPDAAAAAAAAAAMAM/wAAPKpVVVVVWqjw/AAMAAAAAAAAAAAAA2gAAAAAAAAAAAADwAAAAAAAAAA8AAAAAD/8DwAAAADAJUAAAAAAAAAAAAMAAAAA8AAVgAAAAAAAAAP/8AA//wAAAD/wAMADAAwAMDwAAAAAAw//AAAAAAAAAPAM//AAAAAKlVVVVaqP88AMAAAAFaqqVVgAADygAAAAAAPAAAAD/AAAAAAAAADAwAAAAAD/Pw8AAAAAACVAAAAAAAAAAAAAAAAPAAAABQAAADAPPwAP/AAAAPwAAAP/wAMAPAAwAMPwAAAA/AADwAAAAAAAA/D///A88ADDypVVVVaoP8wAAAAABqqqqoqQDDBWgADwAAAPAAAAD8AAAAAAAAAAPwAAAAAA8PAPAAAAAAClDAAAAAAAAAAAAAAAPwAAAAwAAA8A///8P/AAAAP/P/////////////8PwAAAAA///ADAAADwAA8D//AAAwAAMCqVVVVqoP8AMAAAAaqqoqjGlWVVVQAMAAAADAAAAPAAAAAAAAAAA/wAAAwAA/AADwAAAAAAVQAAAAAAAADAD/8AwDwAAAAwAAA8P////MPAAwAMPz/////////////8PAAAAAAAP8AAAAAPFAAAA/DwAMAAMMCqlVVaqoAMAAAAAGqqgDCjAAACoqgAAAAAAPAAAD8AAAAAAAAAAD8DAADwDAPAADz/AAAAAZQAAAAAAAADADA88wD8AwAAAAMDAA///8ADAzwAMAAP////////////8DAAAAAAAMDAAAwDxoAAA/8AAwAAAAAPCpVVqqgAAAwAAAaqqAAAAAAAwAMAAAAADAP8AAP8AAAAAAAAAADwDD/Az/wAAAP///AAAAKUAAA8AAAADDAAM8wP8DwAAAAAAAA///8ADw/8A8AAD/8o//wD//wPwMDAAAAAAAMAAAAAPKgADD/wAAPAAAAAD+pVVqoPwAAAAABqgAAAAAAAMAAAAAACADAAwAAAwMAAAAAAAAADwAAAAAAAwAA////wAAAGUAA///AAAAAAAAAAPwPAAPwAAAAA///8AAA/8A8MAP/8o//AAAAADwAD/AAAAAAMAAAAA8AAAAD8AAAA/AAAAACqVVqjPwADwAAGpAAAAAAAAAADAAAAMQDAAAAAAAAAAAAAAAAAA8AAAMAAAAAAD///wAAACkAP///8AAAAAAAAAPwPAP/8AAAAA///8D/AD8AP8A//8A//AAAAADwDD/wDD8A/8AD/w///8P/z//////P/8AAKqVVqgAAAzwD8KqAAAAAAAAAAMMAAA8kMwAAAAAAAAAAAD/AAAAM//////wAAAD//////8CkA/AD//AAAD/////8A8D///ADAAA///8P//////////////AAAAADwD/zDP////P//8w/////////////////AKqVVqqAAADAAMapAAAAAADwAA/PAAMGg8AwAAAAD/AAAP///wAAD//////AAAAD////8D/woDwAAA/wAAA8D/wAAAAP///wAD//////8/////8//////8AAAAAAPwADwDD///AP//8A/8A//w/ww//wDz8//8CqlVqqoAAAAAAaqAAAAAADAAAPwAAAaAAAAAAAAAA///////8AAAMP///8AAAP////wAAA//8AAAA/8AAAwD8AAAAAP///wAD8A///8AMAA//wDD8A//wAAAADAwMAAAAAADDAD//wA8xVMwA/ww/wADz88/8MqpVqqj8AAABBaqAAADwADwMAMMAwCgAwDAAAAAMAAD8AAAA/wAAAD//8AAAP/////AAAAA/wAAAAP/wAAADwAAAAAP///8D8AA88MAAMAAP/wADMAA/8AAA/ADwMDDAAAAD8AAAAwA/xVAwAPAAPzAAAwA/8AqlVqqPwwA/ABqqjwAAAPADAA88AAaAAAPAAwAAMAAAAAAAAP8AAAADAwAAD/8A//8AAMAAAAAAAAA//AAADwAAAAP////wAAAAAwAAADAA//8PMAAAA8AAA8AD/8DDAAAAA8AAAAAAwApAAAAAAADAAAAADwAqlVqqAAwAPwAaipAAAw/ADAAMMABoAAAAAAAAAAAAAAAAAAD/wAAAAAAAA//AAADAAAAAMVAAAAAAP//D//wwP///////wAAAAAwAAAAP8D8P/wAAAAMAADwAA8APDAAAAAAAA/8AAACpMAAD8A/AAAAAAA8AqpVaqpgAwPz8aiaTAAAwAAwAAAACoAAAwAAAAPAAAAAAAAAA//wAAAAAAP/8AAAAAAAAAwpAAAAAAD///////////AP//AAA8AAwAAAAP8D8PzAAAAAMAAPAAAwA8DAAAAAAAADAAAPCq8AAzAA/wAAAAAA8CqpVaqqqr8DwAqAqr/wA/wAMAAAACoADAMA8A8AAAAAwAAAAAP//8AAAD//8AAAAAAAAAAFpAAAAAAAAP/88P//wAAAD/PwDAAAAwAAAAADP8MAAAAAAMAPwAAAwDwPAAMAAAAw8DAD8Go8A/AAAA/AAAPwAwAqpVWqqqoADxaoAKo8AA/wADAAwACoDAAPAP/ADAAA/AAAAAA/D////////AAAAAwAAAFVWoAAAAAAAAAAAMAMAAAAAAAAP/wAAAwAAAAAAAAAAAAAAAMA8AAAAwDw8AwDwAwAwMDMDBqjwAAAAAAAAMD/wAwA6lVVqqqqgAyqoACo/AD/8AD8D8AagMAADMAAADAADAAAAAAA8AAD////8AAAAAAAAAAVVaoAAAAAAAAAAAAADAAAAAAAAAAAwAAwAAAAAAVVUAAAAAAMAwwAAAAPz8AAAAAAADz8MPKoAAAAAAAAAP8AAAAwA6lVVaqqqAAypAABk8AAwwADAD8AqAAAz8PAAAAAADAAAAAAD8AAAMAAAAAAAAAAAAABaqqgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAMAAAAAAA8D8PwAPAwAAAA8AwAwAMMKnwDAAAAMAAA/wwAAwACpVVVVqqAAypAAG/8AAAAAAAD8DqAAAPADwAAAAAAAAAAAAD8AAAAAAAAAADwAADAAFaqoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAPAAAAAAAwAPDAADDwAAwAAAAA/AAMKnwDDAADAAAAA/w8PwACpVVVVaowP+qQAA8wAAAAAAAD8PwAMwMA8AAAAwAAAAAAAADwAAAAAAAAAwP/wAAVVWqqgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAwAAAPAAAAAMDAAAAAAADwAAAAAAAP/PAPKk8MAAAAAAAAAD///wAKqVVVVaoDMBqv///wDAA/8AAD/8UAAw/zwAAAAwAAFAAAAADwAAAAAAAAAAA8AAFVqqqpQAAAAAAAAAAAAAAwDwAAAAAAAAMAAAwAAAAAAAAAAAAAAAMDAAAAAAzDAMAAAAAA/AAAAKqAAAAADAAAAAD///wAMqlVVVqqoVWqhAADwDPPMAAPD/xpADAwAAAAAAwAAwADz////wAAAAAAAAAAAAAKqqqqqAAAAAAAAAAAAAAAzDwPMAAAAAAAAAAAAAAADAAAADAAAAAMAAAAAAwAAAPAAAAAD8AAAA8qlA8AAAAAAAA/wADwAP6VVVVaqqqqqqpVPwAAADAAP//yoP//wAAAAAA8AAABAAAAACAwAAAAAAAAAAAFaqqqqo8AAAAAAAAAAAAAAADwAAAAAAAAAAAAPz////AAAAP/////8ADAAAMADAA/D/AD8PAAAAA/CqDwAAAAAAADwAAA8AP6pVVVWqqqqqqqqPAAAAAAAP8PwqDAAwDAAAAA8AQAABAVAAAAAAAAAAAAAAAVWqqqqqqAAAAAAAAAAAAAAAADwAAAD8AAAAAAAAA/88/AAAAPDAD8AAAAAMAAMAAAAAAAP/wAAAAAD8qUAAAAAAADwAAAAAAAKpVVVVaqqqqqqqPAADADDD/yP/KTAA8ADAAD88AAAAVBVQBMAQJVaVVVZpWqWqWWqqqqlAAAAAAAAAAAAMAADwAAAAwADwAAAAAAAAAAAAAAAAADwAAAAAADAMAAAAAAADwAAAAAAA8qoDw8AAAAMAAAAAAAAKpVVVVWqqqqqqoP8DwADAD/yj/CTwA8AMAAAAwAAAAAAAAAPAAKqqmqqqqqqqqBCqqqqpUAAAAAADAAAA8AADwAD/AAADDAAAAPAAAAAAAMAAAAD8AAAAAMDAAAwAAAAAPAAAAAAADAqoAwAAAAzwAAAAAAAA+pVVVVVqqqqqAAP8AAAD8P8KoPyTAAPAAAzAAwAAAA/wAAAwAAKqqqqqqgCACqACqqqqqmwADAAAAAAADwAADwADAAAAAMAMAAAAAAAAAPAwAAAD8AwADwAAAAAMAAAAAAAAAAAAAACqpDAAAAA/AAAAAAAAA8qVVVVVqqqqqVUP/wAAP/D8qqP//AAPADAAwAAAAAA/wAAAwAAKqqCqqqMAAAoACqqqqqrwAAAAAAAAADwAAPwAP/wAAAAAADAMAAAAAAAAAAAAD8AAAPwAAAAAMPwAAAAAAD/AAM8aqp/wAAAAAwAAAAAA/AwqVVVVqqqqqqqpP//////DwKoP8jD//ADwwAPAAAAAAwAAPAAAwAAAAAAAAAD8ADAqqqqpQAAAAAAAAADwAADAD//8DAAAAAAAAAAAAAAADwAAAD8AAAAwAAAAAAAAAAAAAADP8D/AWqqAAAP8AAAP8AAA//AApVVVWqq/qqqqqP//////D8AAPxkD//wAwAAAAAAAAAwAAPwAPwAAAAAAAAAD8AAAKqqqqXD/AAAAAMwD8AAAAD//8AAAAAAAAAAAAAAAA/8MAAD8AAADAAAAAAPAAAAAAAAMAPw/GqqqqAA//8PAAMAADw/AApVVVqqo//+qAAP/8P8MD//wD/xoD/DwAAAAzAAAAAAAAAAAAPAwAAAAAAAAD8AAAAqqqqj///AAAAAAD8AAAAD8//AAAAAAAAAAAAAMAM//8AAD8AAAMAAAAAAAAAAAAAA8VVAABaqqqqgMAAAMAwAAAPAAPKpVVWqqP8/xqAAP8AMAAAP////CoA8AAAAAAzA8DwA//AAADAPwwAAAAAAAADwAAAPKqqqoADAAAAM8PD8DADMP8A/AAAPAAAAAAAAAMPP//wAADwAAwMAAAAAAAAAQQAAAJWlVVqqqqqqqVVVQAA8MAAMAAMqlVVWqo8ADAqap/wAAAMA/8//DCoA8AAAAAAMA8DwAA8DwwAAPwwAAAAAAPADwAAAACqqqpVVQAAAA8/DwP/z//8IMD///AMA8AD/wAADP//wAADwAD8AAAAAADAAAAAAANWqKqVaqD/yqqlVqaVUAMAAAAAMpVVVWqrAAAxqqpPwAAAwPP8P8ACgD8AAAA/AAAAAAAAAAwAAAPwAAAAMAADADwAAADGqqqqqVVAADAMPD8AAAAP8I/AAAAw/AAADAAAAAAA8AAADwADwA/AAAEDwAAQQAABqj8AAKowADKoAAAqoAE8D8AAICpVVVVqr8AAyqDAPwD8Awqj8AADGgA8AAAPADAAAAAAAAAAAAAPwAAADwBkAADwAAAAyqqqqqqVQAD///////////////////AMAAwAAAAAAAAAAPwAAwA/8AAAAAAAAAAAGqwAAAyrAAA6jAAD6gABAAAAJaqpVVVVqo/ADyqVUPwADAwqTAAAAqAA/AADwA8AAAAAAAAAAAAAPwAAAAwGpAADwAAAAPKqqqqqpT/////////////////////wAPz8//wAAAAAAAAAMAwA/wAAAAAAAAAP/yjAAAAyjAAA5TAAA6sAMAADFqqqpVVVWqo8AACqqp/8ADDwADAAABoAAPwAPAAMAAD8AP/AAAAAAPwAAAAAAAAADwAAAADGqqqqqoDD/////////////////////APwDw/8AAAAAAAAA/AwP/wAAAAAAAAAPDAPAAAAyjAAD5TAMAKsAAAAMqqqpZVVVWqo/AwKqqq/AADAwAPADABoAADMDwAAAAAD8A//MAAAAAPAPAAAAAAAADwAAAAAqqqqqgAAA/AAAD8AAAwAA//wAAAAAAMDzwAA/wAAAAAAAAAAwP/wAAAAAAAAA8AFPAA/A5TAAAwDAAAKQAAAPCqqqlVVVVqqoADAqqmo/zPD/z8PAAAAoAADA/AAAAAwD8A//AAAAAA/wAAAAAAAAADwAAADFqqqqqAAAA/AAAD8AAAAAA//wAAAAAwAD/w/AD/wAPwAAAA/DwP/wAAAAAAAAAwAFTwAAA5TAAAwDAAAwMAAAAKqqpVVVVWqoDAAKqqAAP///wAP8ADAApA88A8AwAAAAD8AP/wAAAAA/wABAQAAAAADwAAAAWqqqqqAAAAPD//wwPzAD8w//AP/8ADwAAAAADAP//////////wP/wAAAAAAPz/wAGXwAAAwD///8D///8///ADyqqlVVVVWqvDAAaqqVVT8ADwAD8ADDAqAPwDwPAAPAAD8A//////////PEMEAAAAAPwAAAFaqqqqqAAAADDADAwAAAAAA//wAAAA/AAADAAAAA//z///////AP/wAAAAAAAAAAAGj/////////8A///BT/8AP+qqlVVVVaqP8AAqpaoaTwAA8PA8AA8AqgMADwAAP/wAPD///////////8AAFD/////8DPAKpqqqqoAAAADAAAA/AP/////////wD8AAAAAAAAAP/w/AAA///////AADAAAAAAAD//////wD8AAAFVXxVVVVAAOqqpVVVVqqP8AwqoaAADwAA8Dw8A/DAqA8A/wMAP////D/////DzD///8PAAD////////wKoqqqqgAAAwD/////8AAD/////8P8/wAAAAAAAAMP/A8AAAPAAAP/////wAAP////xQBVVUFU8AAAABU5qAAVAA8qqpVVVVqo88D8IAKqATwAAwAAPAAAAqDwADwMADwAAPD8AAD8AAAD//A/A/w/wAP/wAPACgqqqqoAAAAD8ZVQlZWqVhUFPFWUFPAPwAAAAAAAAAA8AAAAAAAP/////AAAP////FUFlQAKk8AAAAAE6rAABADDAqqVVVVqoAAAAwAKqqfwAA8MAA/APxqDwAAwMADAAAADwAAAAAAAA/8DAADAAAAAMAAAAAAqqqqqXzABVlaVgGqqqqZYKTGqYKVT//wAAA/wAAAAMAAAAAAAP////8AMAAADwBWoCQAACqwD/8AAA5jAAAAAAAKqlVVVqgAAAAAAKqqPAAA//8AP/wGoDzAAwMAPAAAADAAAAAAAAA/8DAADwAAAAAAAAAAAAqqqqozFVVqqqQGqqqqlUGjGqUGpUAAwAAAwAAAAAMAAAAAAAAD//8AA8AAAD1Zq8AAAACo8D/8DDA5TAAMQAAAMqlVVWqoKqAA8AAqk/A/A/wMAAAGqg8AAAwMAPAAAAAAAAAADAAA/8DwAMAAAAAA8MAAAAAKqqqqVVqqqqqlaqqqqqlWQKqlaqlVVAAAAAAD//AMP/88A/8AAP/AADwAAAD6qgAAAAACkwAPwP/A5TwAAAwAwPqqVVVqqqqAAAAMKj/wAA/wDAABqoDwAAAw8AMAAAAAAA8AAAAAA/8AwAMAADAAAwAAAAAAKqqqqqqqqqqqqqqqqqqqqVaqqqqqqVX/wAAAP//AMPAP8A8AAAP8AAMAAAwD6qsAAAAACkAAAAPDA5TAAAAwAAAKpVVVaqqq8AAAAA//8AP/wDAACqA/AMADwAAMDAAAAAAAAAAAAA/wAAAAAAAAAD8PAAAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqUDA8AAAAAA8AwAAAAAAAPAA/wA8AAD5qsAw8AABk8P///DA5bwAAAwAAACpVVVWqqo8AAAAAAAP/8P/8Dwqo//AAA8ADAAAAAAAAAAAwAAAA/8AAAAAMAAA/8AAAAwAAA6qqqqqqqqqqqqqqqqqqqqqqqqqqqVVVAAAAAAA/AAAAAAAD8/ADwAAAAwD5psAAAAABU//////zwPAAAAAAPDCqVVVWqqowAAAAPAAA/wA/8DAqgP88ADAAAAAAAAAA/AwD8AAAD/8AAAAADAAAwAAAAAAAAAGqqqqqqqqqqqqqqqqqqqqqqqqqqqqVVUwAAAAA/AAAAAAADA/wAAAAAAADyBMAAAAABk////////////AAP8ACqVVVaqgPAAAwAAAAAPAA///AKg8AD/8AAAAAMAPP/wADwMADwD/8D//88AwPAAwAAAAMAABaqqqqqqqqqqqqqqqqqqqqqqqqqqKAAQUAAAAAAP//wMP8AAA/8AAAwAP////wAAAAAAA///////xA//8AAAAACqpVVqqj/AADwAAAAADwAAA/D/DwAAAAAAAAAAAAAAAAAAAAAAD/8AAAAAAAAAAAAAAA8AAAaqqqqqqqqqqqqqqqqqqqqqqqqqpBAAUUAAAAAA//AAADAAPAP8AAAAAP//wU////wAP//D///8MFVAABAAAAAAqpVWqqj8AADAAD/8AA8DAAPwAPwAAAAAAwAAVVVVVVVVVVVVVT/8VVVVVVVVVRUUUUAMAABqqqqqqqqqqqqqqqqqqqqqqqqqqkAAAAAAAAAD/AMPwADwADP//AAAAAAAAFVD/////8UP//8/xVWqlVVAAAAAAKqVaqgDAwA/AADAMwAw//ADxpPwAAAAMAMAAWqVVVVVlVZVVVT/8VVVVVVlqqVVVVUAMA8WqqqqqqqqqqqqqqqqqqqqqqqqqagAAAAAAAAA/ADD//A//wDAP8AwAAABVVWpT//wAAxVAAwAAFqqqlVAAAAAAP8qVaqP8P/AAAADMAADA/8ADxpQwAAAAAAAAAWqqqlpWpVaqVVT/8VqmqqqqqqqqqmqlDDJWqqqqqqqqqqqqWGqqqqqqqooaqAADAAAAAAAPwAMAMwAAAADADPzwAAAAAAAqnyPAAACqVUFVVWq//wAAAAAAAAwqVaqDw/MAAAAAAAD8A/wAMKqjwPAAAJAAAAAqqqCqqpVaqqoDAAqqqqqqqqqqqqqqlVVVaqqqqqqqqqplpGCqqqqqAqokaAAAAAAAAAAD8AAAAAAAAAAADPA/AAAAAAAA6r/PAAACqAAwACqq//wAAAAAAAAwqVaqDwAMAAAA8DwAAAPAAAaqP/D8ABQAAAAPwKAAqiqqqqqgD//AKAACogAqqqqqqqqWqqqqqqqqqqqgoqFAKoCgAAKgAAAAAAAAAAAADAAwAAAAAAAAAAPADwAAAAAAAyr//AAABqAAAAADk//wAAAAAAADAqVaqjAAAAAAADwPAAADwABqgP8AAAAAAADAAD/AAAAKqgA/AA/wPPDA/AAAAAAAAqqoqqqqqqqqqqqqgQoAAKgAAAADwAAAAAAAAAAAAADwAAAAD8AAAAD//wPAAPAAAABn//wADxoAAAAAA/8PwADwAAAAMCpVWqgTAAAAAAAAD8AAPwACqAPAAADAAAAAAwADAAAAAgAA8AAPwAAAAAAAAAAAAAAKAKqqqqqqqqqqqgAMAADAAAAAAwAAAAAAAAAAAAAPAAP/8/8AAAP/8DwDwAAAAAABn//AAABoAAD/wAw/PwAAAAADwMKlVWqqoADwAAAAAADwAMMACqAAAAAAwAAAAAMAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAKqqqqqqqqo8AAAAAAAAAAAAAAAAAAAAAAAAPAAAA///wMAAAP8AAA/AP8AAAAACn//AAABoAAAD8AE//wAAAAAAACqlVWqqjwAwAAAAAAAw/8/ACqAAAAAwAAAVVUAPwAAAAAAAAAAADwAAAAAAAAAAAAAAAUACqqqqqqqjwAAAAAAAAAAAAAAAAAAAAAAAPAA8AAAA/wAAAA8AAAAD/D/AAAAAxn//AAACoAAAAAAE//8AD8AAAwKqlVVaqjAAAAAAADw/wDwPwP/P////wAD8AAAAAAwAAAAAAAAAADwAAAAAAAAAAAAAAAAAAqqqqqqoAAAAAAAAAAAAAAAAAAADwD8D8AA/AAAAAD8AAAPwAADDAPA//////xn/////xo8AAPAAF/////8ADAKqqVVVaqqQAAAAAAAw/FVABVD/DAwAAAAD8AAAAAADAAADADDAAADwAAAAAAAAAAAAAAAAAAqqqqqqjAAAAAAD//////8AAAAw/AAAAAADAAAMAAAP/8APAAADDADzPD////GlAA/8MFo8A////JQAAwMAAA6qqlVVVqqqoAAAAAAPw/BFABVD8AEABQAAP8AAAABQUAAAA8AAAAAA8AAAAAAAAAAAwAAAAAAKqqqqqoAAAAD/AMwPzAAPAPAwAAAAMADMAADwAAAAAAMD8AAADwAAPwADFVVUxlVZVVWgAAMMMPFpBRVVQAAKqqVVVVaqqoAAAAD8Aw/AAAAAD/AAAAAPADAAA8AFQVAAAAAAAADAA/AAAAAAAAAAAPAAAAAAAKGqqqpUAAA8AAAwAADzAAAAAAPwAAAAAAAwAAAAAAAD/wAAAPzwAPAADBqqjwACqqGaAAAAAAAAgAAIakDAqpVVVVVaqqoAAAAPAAAMAPwAMA8zPP8/AAAVVUAAAAAAAAAADAAAAAP/AAAAAAAAAAAAAAAAAAAGKqqqoAAPADAA8/P//8ADPP/wAAAAAAPAAAAAAAAAP/AAAAD/8ADwAAAAA8APMAAADAAAADwAAAAAAAJQwqlVVVVVWqqMAAAD/AAAMAAAAAAwD/DD/wAABBVTAMwzAwAAAAAAAAAPwAAAAAAAAMAAAAAAAAAAAIKqqrADAM8AAAAAAA88P/AAAAAAAAAAAAAAAAAAD/wAAAAA/AAAMDAAADAAAAAAAAAD/AAAAMAAAAMApMqlVVVVVVqqAAAAPwP/A8AAAAAA8DwDA/AMAAAAD/8wDP8AAwAAAAAAPAAAAAA8AAPAAAAAAAAAAAAKqqAAAA/AAADAAAAAMP8AAAAAAAAAAAAAAAAAAP8AAAAAAMAAAPAAAAAAMAAAADPAD/AAADD/AAAADFMKlVVVVVVqqAAPA/AAAA/AAwPwAwAAAAAADPAAMP/8wAMAAAAAAAAAD/AAAAAAwAAPAAAAAAAAAAAAKqoAAMDAAAAAAAADAAD8AAAAAAAAAAAAAAAAAA/wAAAAAMAMAADAAAAAAAAAAMAAwAD8A8D////AAAGgqpVVVVVWqoMA8A8FVUA/AAwAwA8AAAMFVADAAMP/8AAMAAwwAAAAAPwAAAMAAwAAMAAAAAAAAAMAAAAAAADwAAAAAAAA/AADwAAAAAAAAAAAAAAAAAA/wAAAAMDDwAAA8AAAADwAAAMAAAAAAPD/////8AAKqqpVVVVVWqjAAwA8AAAA/AAwAwD8AAAMAAADAAAP/yCAAAAA8AAAAA8AAAAAAADzwAP/AAAAAAAAAAAAADAMAwAAAAAAPAAADwAAzAAAAAAMADAAAAAD8AAAAD8AADwAA8AAMAAAAAzADAAAA8P///////8DKqqlVVVVVWqMAAAD8Dw8A/AAAAwD8AAAADMAMAAAP/wCgAAAAAAAADPMAAwAAAAD/wAAAAAAAAAAAAwAAAAAwAAAAAAAAAAAADwAAPAAAAAAAAAAAAAAPwAAAA/wPA//AA8AAwAAAAAAAAAAA/8P////////ACqqlVVVVVaqgwAD/wAw8A8AAAAAA8DMAAzMAAAAAD/wADwAAAAAAAAAAAAAAAAADDwMAAAAAAAAAAAAAAAADAAADAAAAAAADADwAAPAAAAAAAAAAAAAAPwAAAP/wA8D/wAPDAAAAAPPAP8AAAwAD////8///AAKqlVVVVVqqgDAADwAAwA8AAAAAD8AAAAAAADAAAAAAADwAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAADAMAAAAAAAAwAAAAD8AA/AAAAAAAAAAAAAAPwAAA/wAAAAP8ADAAADAAMAw/wAA/AAP//D/w///AAKqqlVVVVWqgDAADwAAAA/AAAAAD8AADAAAAAAAAAAwADwAAAAAAAAAAAAAAPAAAP///8ADzAAAAAAAAAD8wAAAAAAAMAAAAAP8AA8AAAAAAAAAMAAAD/wAAD/wMD/AP/AD8AAAAAAAz/AAA8D8P/wAAwD/8AAKqqqVVVVWqoAAAAAAAAP//8AA/P/MAAAAAAAAAADPAAAAAAAAAM8wwAAAAwMAAADP88MAAAAMAAAAAAAADAAAAMAAAAAAAAAP8AwMAAAAAAAAAAAwAD/AAAD/wMAAAD/ADAwAAAAAD8/8Dw//w8/AAAAD/AAACqqqpVVVWqqqDADwP///8DwAAPD//P///8//8AD/PA///DAAAAAAAAAAAAAMAAAAD/8MAAAAMAAAAAAAAPAAAAAMAAAMPz8APwA/AAAAAAAAAAAAMAD8AAAP8ADwDAD/ADAwAAAAADwAP/A/Pw/AAAAAA8AA8AqqqpVVVVqqqjwDwwAD/wAwAAAA//AAAAA8AAPwADPAAAAPwAAAAAAA/DzAwAD8AP/8PwAPAAAAAAAAPAwAAAADAAAAAAAAAPwP/AAAAAAAAAAAPMAD8AAAP8AAP/AP/ADwwAAAPDAAwD8A/DwAAAz8AAAAAAD8qqqVVVVqqqgAADwAD/8AAAAAA/8AAAAAAAAPwAAPAAAADwA/8AAAD////wAAAAP/8APMPAwAAAAAA8DAAAAAAAADAAAAAAP8DDA8AAAAAAAAAAMAD8AAAP8A8AAAD/AAAwAAAADAAw//A8AAAADAAAAAAAAD/KqqlVVVaqqqgAD/PwD8AAAAAD8DAAAQAPAMP/wAPAAAAP/8PAAAAA////8AAAAP48AAAAAAAAAAAPAwAAAAAAAAAAAAAAAP8DAA/AAwDwAAAAAAAD8AAAD/w/zwAD/AAPwAAwPAAAAAPwAAADwA8DDA/AAAAADqqlVVVVqqqgwDAAAD/AAAAAD8AAAFVVAAP///88//D8z/wADwPADwMAz/8AA//K/wAAAAAAAAADADAAAAAAAAAAAAAAAD//AAAMAAADwAAAP////8AAAD/wP//D//AA/8AA/Pz8DwA//8D8/z////////wAAAyqVVVVVWqqoMPAAAD/wAAAAP8DAAAAAAA////8MAAAAADwAD8//8AAAA////////8AAAPAAAADwAMAA8AAA8ADDwAD/A/P8wPAAA8AAwAAD//z//8AAAA////wD/8AA/wAAP/////////////////////8AAACqVVVVVVqqoADwAAD8AAAAAA8MAAAAADP/D8P/8AAAADD8AAAAAAAAAAAA/AAA/8AAAAAAAADwDMAAAD8DAAP///////////////////////DAD//wAAAP///w//wAAwAAAM8//z//////////z/DP88P/wAAKqVVVVVVqqqADwMDAwAAAAAAMPAPAAAPPw//w/8AAAADD8AAAAAAAAAAAAAAAA/8AAAAAAADwADAAA/AP/8AP////////yD/////////8z/A/AAA//AAAP//////AAAwMAMMMP/w/8AA//D8PwA/DD8MD//wAAqlVVVVVaqqgD///D8AAAAAA8P//AAAD/zwA8//////P/8AAAAAAAAAAAAAAAAPAAAAwAAAAAzAD/////AD///8DP///z6r///zw/w8zwAwDAAAAD//////////MAAAwAAAAAPwA/wAADADAAAAAAAAAPD/wAAKpVVVVVaqqgDwADA/AAAAAD8DDwAAAMP/yoP//w8MMDA8AAAAAAAAAAAwwPA8PAAAAAAAAAAADwM///w/A//AAAAAwP////wwAADz8AAAAPAAAAA/////wM//8ADwAAAAAAAP/ADA/8DwAAAAAADAAAMMD/AAKpVVVVVqqqAPwADD8AAAAAA8DAAAAAAP/yoP//AAPAAA8AAAAAAAAAAAAAAAADAADPAAAADAA8AAAP8A8ADAAAAAAAA//8/AAAAAAAAAADwAAAADAPD8MAAD/8AMAAAwAAM//wA/AD/wwAAAAAP//wD8AD/ADwqVVVVVqqowPA8DDwAA/8AA8PAAAAAAPzwA8/8AAAAAA8AAAAAAAAAAAAAAPAPAAADAAMAMAAwAAAD8AAADAAAAAAAAPP8/AAAAAAAAAAPAAAAAAAADwAAAD/8AAAAwwAP/z//wAAA/zwAA8AD/////8AAAADAqVVVVVqqgADAAD/wAA/8AAP8DzwFVAP8//w/wAAAAADwAAAAAAAAAAAPAPD/PwPAAAAADAAPwP/wA8DMADwAPAAAAAP//8ADAAAAAAAAwAAAAAAA//AAAAA/8AAAAAwA/AP8D/wAD/8AAADAP/////8AAAAAAqVVVVWqjwADwAD/////////8APwAAA8PA8/8ADMAw8DwAAAAAAAAAAAAAAAAD//z8AAA/D//8P/8AA//wAwAAAAAwAD///ADAAAAwAD8AAMAAAA/PwAAAAAPAAAAPzAAAP///AAAP/8AAAPAP/////8AAAAAAqVVVVaqMAAAwADDwPw/8PP/wAAD///8P////AD//wMAwAAAAAAAAAAAAAAAAP/P/wAAz/D//P///AAP/8A8AAD/AAAD//zAAAAAADAwAAAAAAAD8AAAAAAA/AAAA//AA/////8A//AADwP////////8AAAAAAqVVVaqqMAAADzMAAAwP8MAAAAAD///8///8MMD/8w8AAAAAAAAAAAAAAAADzz8AAAAAAADw/D//wAADD8A/AAD/AAAAP8A/MAwMDADAAAAAAAAPwAAAAAAA//AAAMMAD//AA/wAA/APwAA////////8AAAAACpVVVqqqAAAAAz8AwDw/8PAAD/MDAAAAAD8MMMADAAAAAAAAAAAAAAAAAAAAAD8AAAAAAADw8DP/AAAAAAA////////8P8w////8P/8wAAAAAAD8AAAAAP/8//MPAAAAP/z///wAA/AAAP/////////8AAAAACpVVVqqoAAAAAAAAAAw/8PMAAAAAAAADwwAPAAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAzAADz8A/zAAAAAAAz8P8AP/8AP8D/D//AP8wAw8AAAAPwAP/DwAMAAAAzAAAAAA8AD/wA8/wAAD/////////wAAAQAqpVVWqqPwAAAAAAP/w/8/8MPAMMMAMADD8D/wAwAAwwAAAA8AAAAAAAAAAAAAAPAAAD8AAD/8AMAAAAAAAAA8DAAA8AA//APADwAPwAAzwAAAA/AD/MAAAAAAADwAAAAAAAAwAAAP/8AAD/////////wAAAACqlVVWqjAAAAAAAAD8AA//APAAADwPwMDwD/AAMAPAwAAAMAAAAAAAAAAAAAAAADwAAAAAADD/APAAAwAAADwwAPAAAPA//wwD/D/ADAAAwAAAA/AwDMAwAAAAAPPAAAAAADDwAAAAD/wAD/////zP/ADwAAKqpVVVWqgMAAAAAAVUBAU/8RVVQEAFYFBBlD/ABVVBVFAAAAAAAAAAAAAAAAAAAAPwAAAAAADz/8AAAD8AAADw8AAAAAAD//wAAAAAAAAAMAAAAA/w8MPM8PAAGQAAAAAAMAAAAAAAAA//AD////8AD/AAAAAqqpVVVWqo8AwAAAAVVVVU/8VVVVVVVVVVVVT/1VVVVVQAAAAAAAAAAAAAAAAAAAAPwAAAAAAD///8AD///z8//8AAVVVUDwPxQVVlVVVUAAQUAAD/zwMAAAAAAFUAAAAAADwAAAAMAAAP/AD///8MAAAAA/wqqqlVVVWqo/DwAAAAGmKZV/8VVaqqqlWqqhVT/FVapWVAAAAAAAAAAAAAAAAP/wDD/8AAwAAAD/////////////wAZQAAUDxUxAVWpRQAAwVQUAAA8wwAAAAAAAVYAAAAAAA/w/z88AADAP8DP//A/AAAAAPwKqpVVVVWqowDAAAAAFaqqV/8VqqqqqpqqqpVX/FqqqqkAAAAAAA/AD/////////MAPwAPwAAADwAPw8P///w8APwACAAAUDFUBJQaBVQAAAJQAAADADwAAAAAACqoAAAAAAAP8D//8AAAAA8A/MwD8A/8AMDAKqpVVVVWqoAAAAAAAAECgW//WgKqCqoahqqlb/1qqqoAAAAAD/D/AADAAAAAAAAAAMAw8AAAAAAADwAD///AAAA8DwAAAADAAP/APA/AAAAP/AAAM8AAAAAAAAKqrwAAAAAAA/////AAAAAD8AAwPADD8AAADCqlVVVVVqqgqgwAAAAAAAG8AQACqCqIKgqqqT/1qqqQAAAAA8ADP///w/DAAAMMPA/8AAAAAAAAP/wAP///w8AAAADAAAAAAAAAAAAPAAAAP/AAD/zAAAAAAAMCqo8AAAAMAA/////8AAAAP///8AAAAAAAADCqVVVVVVaqqqowAAAAAAAA/8AAAAAAAAAAAAD/wAAAAAAAA/MAM/A/8AMMDw/z8/AA/AAAAAAAAAA88PwP/A/AAAAAAAAAAAAAAAPA/wAAAP/88DM8AAAAAAAM8qqAAAAP8AAP//////PAP///8M8CAAwAACqqpVVVVVVWqqqjwAwAAAAAA/8AAAAAAADAAAAA/wADwAAAAA8PDAAADDAPMAAAAAAAADwAAAAAAAAAwwMAAPw/AAAAAAAAAAAAAAAMA////wD/8AAAAAAAAAAAD8KqgwAAD8AAD////////////8AAqgDwCoKqqlVVVVVVVWqqgwD/wAAAAA/8AAAAAAAAAAAAAP8/AAAAAAPADAAAADAADMAAAAAAAAA//AAAAwAAzwAAAAD//AAAAAAMAAAAAAAAAD///////wDw/AAAAAAAAP8KqoAAAD8A//+qqP///////8KqiqqjwqqqqqlVVVVVVVVqqo8MP8AP8AD/8AAAAAAAAAAAAAD/AAAAPAAAzAAAAAPAAP8AAAAAAAAAAADAAAAAD//AAAAA//wAAAAA/AAAAAAAAAPAAP////wDM8AAAAAADAAMKqqgAAAPAP/Kqqo//////CqqqqqqoKqqqqVVVVVVVVVVWqoAA/8DDAAADAAAAAAAAAAAAAAAD8AADwAAAPAAD8ADDAAAAAAAAAAAAAAD8AAAADz/AMAwww/AAAAAA/wAAAAAP8P/AAD////APM8AAAAA/AAAMCqqvAAAA//yqqqqj////wqqqqqqqqqqqqVVVVVVVVVVVVqqqA/AD/ADAAAAAAAAAAAAAAAAAAAAAwAAADAADAAAAAAAAA//AAAAAAAAA/AAAAAD/AMAAwwMAAAAAAPwAAAD////wAAAA///zzPAAAAMDwAAAAAqqvwAAAP/Kqqqqqij/yqqqqqqqqqqlapVVVVVVVVVVVVqqqgMADKqPAAAAAAAAAAAAAAAAAAAAA8wwDDAAAAAAAAAAAAAAAAAAAAAAA/AAAAAD/AP/8Az/AAAAAA/wAAAD/AAAAAAAAP/w8MMAA/8AD/wAAACqqgPAAAD/KqqqqqqqqqqqqqqqqlqlVVVVVVVVVVVVVVVqqqqqAqqqPwAAAAAAADwPwAAAAAAAAAP/AD8DAAAAAAAAAAAAAAADwAAAAP/AAAAA//z8AAA//AAAPAAMAAAwMAAAAAAAAADwPAPAAAA/wDwAA8Cqqqg/AAAA/yqqqqqqqqqqqqqlaVVVVVVVVVVVVVVVVVVaqqqqqqqqqDwAwAAAAAAAAAAAAPPAAAAAPAAAPAAAAAAAwAAAPPAAAMAAAAP8AAAAA//A8AzwwwwAADAAAAAA8AAAAAAAAAAAP8AwAAAADAzwAAACqqqvwAAAA//qqqqqqqqqqqqqqVVVVVVVVVVVVVVVVVVVVaqqqqqqqqA8AAwDwAAAPAAAAAAAAADAADwAAD8MAwAMAwAAAAAADAADwAA/8AAAAAzDAAADAMwwAAAAAMPwAAAAAAAAwAD/DwAMAAAAAAAAAA8AKqqqjA/8AP//KqaapqqqqqVWqaVVVVVVVVVVVVVVVVVVVVVqqqqqqqD/8AAP/wAAAPwAAAAAw8DAAADAAAD8AAwAMDwPAADAAAMAADAA////8P/PDAAA/AP//DwAAD8/8AAD8AAAwAAAPAAA8AAADwAAAAAACqqqoPD/8AP/8qqalVapVqlWqpBqqVVVVVVVVVVVVVVVVVVVVVWqqqo//wAAAPAAAA///8D////AAPADAAMDDAAwAM/wDwAPAAAAMAAD/z/////////DD/AA////////////PAMAAAAAAAAzwAAAAAAAAAADAKqqqj/D/wAP/yqqqVVVVVVWqqkAqqpVVVVVVVVVVVVVVVVVVVVVWqqr//AAAAAPAAD8/w//wwAP/APADAAPDDwDwAPwzADwAAPwAAPAAAAAAPMDwAP8AAMMAAA/////AAAMAAAAAPwzwwP/8AAAAAMwAAA//yqqqqA8MMAAD8qqqpVVVVVaqqqoAqqqqVVVVVVVVVVVVVVVVVVVVVqqr/8A8AAD/wA/AAAA8AAAPPwPADAAMDAAADAwD//D8AA/wAAA/AAMAAAAAAAAAAAAAAAAAAAAAAADzwDMAAP8/AP/A8AA8AAM8MAAP/yqqqoAAADACqqqqqlVVVVWqqqgAAAAqqpVVVVVVVVVVVVVVVVVVVVqqr//w8AAPP//wAAAAAAAAMAAP/AAAAD//8AA//Pz//DAD8AAAMA8/AAAAAAAAAAAAAAAAAAAAAAP//AMAAAAAAAAAAAAPD8AAAMAMA//KqqqoAAAAKqqqqpVVVVVqqoAAAAAAKiqVVVVVVVVVVVVVVVVVVVVqqj//wAAAPw/8D8AAAAAAAAAAA8AAAAD8P8AA/wMAD8AADwDzD8AAAAAPwAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAA/8A/AAAAAPA//6qqqoCqAACqqqqlVVVVaqqgAAAAAAPAqpVVVVVVVVVVVVVVVVVVVqqj///PwwAAMA/wAAAAPAAADAA////w/AAAADwDwPAPAADwMAMMAAAAAAAAwP///wAAAAAP8A/wAAAAAAAAAAAAAAAAP//A/w/AAAAD//6qqqqqqqoAKqqpVVVVaqqAwAADAAAAACqlVVVVVVVVVVVVVVVVVVqqo//////AAPD/AAwAAPD8A8PA/DwPw8AAAADwAwMAMAADwAAAAAAAAAAAAAAPw///8P///wAPAAAAAAAAPzAMAAADA/wPP///P/wAD//6qpWqqqqqDCqqlVVVVqoPwAAADwAAAA8qpVVVVVVVVVVVVVVVVVWqqqP//////AMAAADAwAP/8P8Pw/AADwPPMAAP8AwMAAz8DwA8AAAAAAAAAAAADwP/wwAA/8AAAAAPw8AAAw/AMAAAD//wP/////8Dz///KqpVqqqqqgKpVVVVVVqjPwAAAAwAAAAAKqlVVVVVVVVVVVVVVVVaqqqg//z//8AAAAADAwAP///z///AADw8/8ADPMAwMAM/8DwPDwAAAAAAAAAAADwA/DAAAP8AAAAAP/8AAP//wAAAAP/8P//CqP//////8qqlVqWqqqqqlVVVVVVqgPAAAMAAAAAAACqpVVVVVVVVVVVVVVVVqqqqqgCqP8DAAADAA8z/////AP//DwDw8wAADA8P//w/D8P8Pz/8AAAAAAAAAAP8A/AAAMD8MADAA//wA//w//wAAz//+j/yqqo/////wKqqVVVVqqqqqVVVVVVVqqAAAD/MAAAAAAAKqlVVVVVVVVVVVVVVVWqqqqqqqoAAQAEDDwAA///w/AP////////D8MAADADwMA8P///8D8///AD8AwAPwA8ADwADwAAPDAAAw///AD//8P/8A//8qqqqqP//wqqqqVVVVqqlVVVVVVVVWqqgAwD/zwAAAMAAKqpVVVVVVVVVVVVVVVVaqqqqqqqjCoAqADyqo///A/w/wP/////////AwDADwMA/////wA88AzADwMAA8AA/AD/D/wAAMAA//z/D/ADwP/P/8A//+qqqqqg/8KqqqpVVVVVVVVVVVVVVVaqqgAAD//w/wAAAPyqpVVVVVVVVVVVVVVVVVaqqqqqqqqqqqqMCqqj///8w/AD////wP////8PADw///AD8A8D////DwAAADwAD/wP///8MAAAA///wA/w/wD//w////6qqqqqqqqqqqqpVVVVVVVVVVVVVVWqqo/AAD///8AAAAAKqpVVVVVVVVVVVVVVVVVVWqqqqqqqqqqqCqqqj//////AD8P8PwDwD/wD//////8AD8A/P////DwD8A8AAP/8//8P//Dw///A/wA/w/wD//A///8qqqqqqqqqqqqqlVVVVVVVVVVVVVVWqoD8AAAA//AA8AAAqqpVVVVVVVVVVVVVVVVVVVWlVaqqqqaqqqqqqo//////w/////wDAD8AA//////8AD/A/P/////8P//wAP/D///8+o//wD/8AP/D/wP8P/////yqqqqVWqqqqqqmlVVVVVVVVVVVVVVVVqjA8AAAAAAAAAADKqqpVVVVVVVVVVVVVVVVVVVVVVaqqqpqqqqqqqqg/////AD////8PwD8AAP/////8AD/D//8D///8P//wD//A////9a//wA/8AP/P///8AD////qqqqVVVaqqqqlVVVVVVVVVVVVVVVVVWqgA/AAAAAAAAAAPyqppVVVVVVVVVVVVVVVVVVVVVVWqqWVWqqqqqqqqP8A/////wD/8P8D8AA/////z/w////KqqgP///w///yj//8AP/D//wD/8APDP////wA////qqqpVVVWqqqpVVVVVVVVVVVVVVVVVVqqCgAMAAAAAAAAAAKqlZVVVVVVVVVVVVVVVVVVVVVVVZVVVVpWqqqqqqqqqr///KqqqP/8P/wP////8A////wqqqqqo///wP//xD/8qqqP///8PwPD///Cqo/AAP//8qqqlVVVVZVVVVVVVVVVVVVVVVVVVVWqqqgAAwDAAAAAACqqqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVaqqqqqqP/8qqqqr///wAPAP/w/D///8qqqqqqqj////8P///KqqqqP///PyDD//8qqqgMCj//yqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqoAAwwwPz8AAKqqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqqqqqqqqqP///8/AP/w/////KqqqqqqqqP///////Kqqqqqo/////////KqqqoAyoPwqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqgoADAPAAAAqqqWVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVaqqqqqqqqqqqqqqv////wP//////8qqqqlqqqqqD/////yqqqqqqqD///////8qqqqqoCqqqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVaVVaqqqqPBTwAwqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqlqqqqqqqqqqqoP///wz///wD/CqqqVVVWqqqqqP//+qqqqWqqqo//////8qqqqqqqqqqqqpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqAKgCqqqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqqqqqqqo//////8qqqqqqVVVVVVqqqqqoCqqqpVVVaqqoDCP/wqqqpVVqqqqqqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqqqqqpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqP///CqqqqqqqVVVVVVVWqqqqqqqqlVVVVVqqqqqqqqqqpVVVVaqqqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVaqqqqqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqqqP/8qqqqqqqlVVVVVVVVWqqqqqqqVVVVVVVqqqqqqqqqVVVVVVVWqpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqpZVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqqqqqqqqmVVVVVVVVVVWqqqqpVVVVVVVVWqqqqqqqpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqqlVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVqqqqqqqqqpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVaqqqqqqqqVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' },
    { id: 'raj', img: 'blank.webp', x: 2370, y: 1452, w: 200, h: 200, ref: [200, 200],
      solids: [],
      spots: [[100, 100, 42, 'Order at', "Raj's Burritos", 'Raj', ["Welcome to Raj's Burritos! Best burrito on the island. Also the only one.", 'One Island Special, extra guac. That is the E2 way.', 'The line moves fast. The eating takes a while.'], null]] },
    /* 3D & Games: the building and its whole plot removed (Dave's call, Nov 22 2026). The interior room def stays dormant below, unreachable. */
  ];

  /* the E2 Express stops nearest to these spots on its loop */
  const STOPS = [['E2 Express Station', 2000, 556], ['Lakeside', 3050, 1250], ['Beach Stop', 1900, 2000], ['Studio Halt', 520, 1050]];
  const JOKES = ['Why did the tugboat get promoted? It really pulled its weight.', 'I tried to drive to Crystal Lake. Turns out the car cannot swim. The boat was fine about it.', 'Chadwick told me to believe. So I believed I had already worked out.', 'The train goes all the way around the island. It is the only one here who finishes a loop.', 'I asked Dinesh to fix a bug. He said it is a feature. It bit me.'];

  /* interiors: props are [name, x, y, solid(0/1), frame]; the player walks inside x 16..w*16-16, y 40..h*16-6.
     walls are [x, y, w, h] partitions; zones are [x, y, w, h, name] and rename the place while you stand in them */

  /* Sky Islands: a separate area entered from the stone portal on Main Street.
     Tiles: 0 void, 1 grass, 2 cloud bridge, 3 path, 4 waterfall (blocked). */
  function buildSky() {
    const w = 90, h = 60, walk = new Uint8Array(w * h);
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) walk[y * w + x] = v; };
    const ti = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : walk[y * w + x];
    const blob = (cx, cy, r, v) => {
      const R = Math.ceil(r) + 2;
      for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
        const n = Math.sin(x * 1.7 + y * 2.3) * .35 + Math.cos(x * .9 - y * 1.1) * .2;
        if (Math.hypot(x - cx, (y - cy) * 1.15) < r + n) set(x, y, v);
      }
    };
    const bridge = (x0, y0, x1, y1) => {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (dx * dx + dy * dy <= 1.2) {
            const X = Math.round(x + dx), Y = Math.round(y + dy);
            if (!ti(X, Y)) set(X, Y, 2);
          }
        }
      }
    };
    const ISL = [
      [15, 12, 8], [39, 9, 6.5], [60, 12, 6.5],
      [12, 30, 8], [39, 30, 10.5], [63, 33, 7.5],
      [21, 48, 8], [51, 48, 8],
      [27, 20, 5.2], [51, 21, 6.8], [39, 45, 6],
      [8, 46, 5.2], [71, 49, 7], [80, 20, 12.5]
    ];
    ISL.forEach(s => blob(s[0], s[1], s[2], 1));
    [[0, 1], [1, 2], [0, 3], [0, 8], [1, 4], [1, 8], [1, 9], [2, 9], [2, 13],
     [3, 4], [3, 8], [3, 6], [3, 11], [4, 5], [4, 8], [4, 9], [4, 10],
     [5, 9], [5, 13], [5, 7], [5, 12], [6, 7], [6, 10], [6, 11], [7, 10], [7, 12], [9, 13]
    ].forEach(([a, b]) => bridge(ISL[a][0], ISL[a][1], ISL[b][0], ISL[b][1]));
    // Castle courtyard on Island 2
    for (let x = 58; x <= 62; x++) for (let y = 10; y <= 14; y++) if (ti(x, y)) set(x, y, 3);
    for (let x = 34; x <= 44; x++) if (ti(x, 33)) set(x, 33, 3);
    for (let y = 27; y <= 35; y++) if (ti(39, y) === 1 || ti(39, y) === 3) set(39, y, 3);
    for (let x = 68; x <= 86; x++) if (ti(x, 22)) set(x, 22, 3);
    for (let y = 16; y <= 26; y++) if (ti(80, y) === 1 || ti(80, y) === 3) set(80, y, 3);
    for (let x = 74; x <= 85; x++) if (ti(x, 18)) set(x, 18, 3);
    for (let x = 68; x <= 75; x++) if (ti(x, 49)) set(x, 49, 3);
    for (let y = 47; y <= 51; y++) if (ti(71, y) === 1 || ti(71, y) === 3) set(71, y, 3);
    for (let x = 34; x <= 44; x++) if (ti(x, 33)) set(x, 33, 3);
    for (let y = 27; y <= 35; y++) if (ti(39, y) === 1 || ti(39, y) === 3) set(39, y, 3);
    for (let x = 68; x <= 86; x++) if (ti(x, 22)) set(x, 22, 3);
    for (let y = 16; y <= 26; y++) if (ti(80, y) === 1 || ti(80, y) === 3) set(80, y, 3);
    for (let x = 74; x <= 85; x++) if (ti(x, 18)) set(x, 18, 3);
    for (let x = 68; x <= 75; x++) if (ti(x, 49)) set(x, 49, 3);
    for (let y = 47; y <= 51; y++) if (ti(71, y) === 1 || ti(71, y) === 3) set(71, y, 3);
    const falls = [];
    for (let x = 8; x <= 11; x++) if (ti(x, 36) === 1 || ti(x, 35) === 1) set(x, 36, 4);
    falls.push({ x: 8 * 16, w: 4 * 16, y0: 36 * 16, y1: 46 * 16 });
    for (let x = 18; x <= 21; x++) if (ti(x, 54)) set(x, 54, 4);
    falls.push({ x: 18 * 16, w: 4 * 16, y0: 54 * 16, y1: 60 * 16 });
    for (let x = 38; x <= 41; x++) if (ti(x, 50)) set(x, 50, 4);
    falls.push({ x: 38 * 16, w: 3 * 16, y0: 50 * 16, y1: 58 * 16 });
    return { w, h, walk, falls };
  }
  const SKY = buildSky();

  const ROOMS = {
    skycastle: {
      name: 'Sky Castle',
      fit: 'contain',
      charScale: 1.4,
      bg: 'room-skycastle.jpg',
      pw: 768,
      ph: 512,
      ref: [768, 512],
      inset: [40, 90, 40],
      dx: 384,
      exitW: 80,
      doors: [],
      props: [
        ['zeldaThrone', 366, 92, 1],
        ['zeldaChest', 130, 206, 1, 0],
        ['zeldaChest', 614, 206, 1, 0],
        ['zeldaChest', 566, 116, 1, 0],
        ['zeldaSwitch', 228, 350, 0, 0],
        ['zeldaPot', 110, 298, 1, 0],
        ['zeldaPot', 150, 298, 1, 0],
        ['zeldaPot', 598, 298, 1, 0],
        ['zeldaPot', 638, 298, 1, 0],
        ['zeldaPot', 248, 420, 1, 0],
        ['zeldaPot', 496, 420, 1, 0],
        ['zeldaTorch', 232, 180, 1, 0],
        ['zeldaTorch', 524, 180, 1, 0],
        ['zeldaTorch', 232, 320, 1, 0],
        ['zeldaTorch', 524, 320, 1, 0]
      ],
      npcs: [
        ['king', 315, 132, [
          "It's dangerous to go alone! Take the Master Sword from the chest in the west wing.",
          "Welcome, brave hero, to the Sky Castle! This sanctuary has watched over E2 Island across the ages.",
          "Step upon the ancient stone floor switch to dispel the seal on the Golden Triforce relic.",
          "Smash the ceramic pots along the walls if you seek rupees or recovery hearts!"
        ], 0]
      ],
      rects: [
        [0, 0, 768, 120],
        [0, 0, 70, 512],
        [698, 0, 70, 512],
        [0, 485, 330, 27],
        [438, 485, 330, 27],
        [220, 195, 36, 40], [220, 335, 36, 40],
        [512, 195, 36, 40], [512, 335, 36, 40],
        [280, 80, 44, 55], [444, 80, 44, 55]
      ],
      spots: [
        [384, 120, 32, 'Sit on', 'the Sky Throne', 'me', ['You sit upon the ancient golden Sky Throne. A feeling of supreme majesty washes over you!', 'From this elevated throne, the entire realm of E2 World shines below.'], null, null, 'zelda_throne'],
        [144, 218, 30, 'Open', 'the Ancient Chest', 'me', ['An ornate wooden chest reinforced with ancient brass hinges.'], null, null, 'zelda_chest_sword'],
        [628, 218, 30, 'Open', 'the Royal Chest', 'me', ['A royal gilded chest adorned with heart engravings.'], null, null, 'zelda_chest_heart'],
        [580, 128, 30, 'Open', 'the Sanctum Chest', 'me', ['A radiant golden chest sealed by ancient magic.'], null, null, 'zelda_chest_triforce'],
        [120, 308, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_1'],
        [160, 308, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_2'],
        [608, 308, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_3'],
        [648, 308, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_4'],
        [258, 430, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_5'],
        [506, 430, 26, 'Smash', 'Clay Pot', 'me', ['A brittle ceramic pot.'], null, null, 'zelda_pot_6'],
        [240, 360, 26, 'Step on', 'Stone Floor Switch', 'me', ['A heavy stone pressure plate recessed into the flagstones.'], null, null, 'zelda_switch']
      ]
    },
    orangestore: {
      name: 'the Orange Store',
      fit: 'contain',
      charScale: 1.3,
      bg: 'room-orange.jpg',
      pw: 768,
      ph: 512,
      ref: [768, 512],
      inset: [40, 90, 40],
      dx: 384,
      exitW: 72,
      doors: [],
      props: [],
      npcs: [
        ['timjuice', 630, 160, [
          'Welcome to the Orange Store!',
          'Our new OrangeBook Pro and OrangePhone 18 Pro Max are the most powerful devices we have ever crafted.',
          'Try them out at any demo table, or tap the register to order with your Tippy wallet!'
        ], 0]
      ],
      rects: [
        [0, 0, 768, 140],
        [0, 0, 72, 512],
        [696, 0, 72, 512],
        [0, 485, 348, 27],
        [420, 485, 348, 27],
        [185, 185, 135, 75],
        [420, 185, 135, 75],
        [185, 305, 135, 75],
        [420, 305, 135, 75],
        [570, 140, 128, 80],
        [50, 410, 60, 60],
        [140, 435, 170, 40],
        [458, 435, 170, 40],
        [658, 410, 60, 60]
      ],
      spots: [
        [252, 270, 36, 'Try demo', 'OrangeBooks', 'me', ['Sleek aerospace aluminum chassis with Liquid Citrus XDR display.', 'The M4 Ultra chip is blazing fast. Super E2 loads in 0.01 seconds!'], null, null, 'orange_demo_books'],
        [488, 270, 36, 'Try demo', 'OrangeBook Studio', 'me', ['The flagship pro workstation with dual Pro Displays.', 'Compiled the entire E2 World map engine in 0.4 seconds!'], null, null, 'orange_demo_studio'],
        [252, 390, 36, 'Try demo', 'OrangePhone 18', 'me', ['Grade-5 titanium frame with Dynamic Slice and triple 48MP cameras.', 'Action button mapped to "Teleport to E2 Customs". Crisp!'], null, null, 'orange_demo_phones'],
        [488, 390, 36, 'Try demo', 'OrangePad Pro', 'me', ['Tandem OLED display so vibrant it feels like real paper.', 'Orange Pencil Pro with haptic feedback and squeeze gesture.'], null, null, 'orange_demo_pads'],
        [95, 270, 32, 'Browse', 'OrangePods & Watch', 'me', ['Display shelves filled with OrangePods Max and OrangeWatch Ultra.', 'Active Citrus Cancellation silences the entire room.'], null, null, 'orange_demo_audio'],
        [670, 320, 32, 'Browse', 'Orange Accessories', 'me', ['FineWoven cases, MagJuice battery packs, and braided color-matched cables.'], null, null, 'orange_demo_acc'],
        [610, 240, 36, 'Talk to Specialist', 'Tim Juice', 'Tim Juice', ['Welcome to the Orange Store! I am Tim Juice, your Island Specialist.', 'Looking for a new OrangeBook, OrangePhone, or OrangePad? We accept Tippy wallet coins!'], null, null, 'orange_checkout'],
        [225, 455, 30, 'Sit on', 'Orange Bench', 'me', ['You sit down on the plush leather bench. The free high-speed Orange Wi-Fi is incredible!']]
      ]
    },
    welcome: { name: 'E2 Welcoming Center', bg: 'room-welcome-side.jpg', pw: 768, ph: 432, ref: [1672, 941], inset: [40, 60, 40], dx: 690, exitW: 52, coin: [300, 712],
      side: { floor: 755, plats: [[350, 614, 517]] },
      props: [], npcs: [], rects: [],
      spots: [[124, 690, 58, 'Look at', 'the Mission Board', null, null, null, null, 'missions']] },
    radio: { charScale: 2.15, fit: 'contain', name: 'E2 Radio', bg: 'room-radio.jpg', pw: 768, ph: 512, ref: [1536, 1024], inset: [56, 120, 56], dx: 382, exitW: 52,
      props: [],
      rects: [
        [80, 100, 525, 350], [605, 320, 545, 45],
        [1045, 235, 435, 225],
        [1262, 465, 218, 300], [1228, 640, 252, 330],
        [28, 625, 175, 285] ],
      spots: [
        [340, 480, 46, 'Talk to', 'G Love', null, null, null, null, 'glove'],
        [1330, 615, 36, 'Dig through', 'the record crates', 'G Love', ['Crates on crates of E2 history. Most of it slaps.', 'Half of these are Dlaney demos. The other half are also Dlaney demos.'], 'glove'],
        [1250, 490, 32, 'Chill by', 'the couch', 'E2 Radio', ['The couch has heard every song on the station twice.', 'Best seat in the house when G Love is on a roll.']] ],
      npcs: [] },
    resortcab1: { name: 'Driftwood Cabin', bg: 'room-cabin1.webp?v=1', pw: 588, ph: 563, ref: [490, 469], inset: [26, 148, 26], dx: 245, exitW: 64,
      props: [], npcs: [],
      rects: [ [38, 185, 157, 150], [160, 80, 180, 90], [348, 105, 118, 113], [338, 250, 118, 115], [36, 340, 75, 98] ],
      spots: [
        [120, 352, 34, 'Sleep in', 'the cabin bed', 'me', ['Blue stripes, sea air, and the sound of the water. Best nap on the island.', 'The bed faces the window seat. Morning light does the rest.']],
        [250, 188, 32, 'Sit in', 'the window seat', 'me', ['The whole sea fits in this one window.', 'Sit here long enough and the boats start waving first.']],
        [405, 238, 30, 'Make', 'a coffee', 'me', ['The little coffee bar hums. One cup, coming right up.', 'Coffee tastes better within earshot of the ocean.']],
        [395, 385, 30, 'Relax in', 'the armchair', 'me', ['A chair, a footrest, and nowhere to be. Perfect.', 'The flowers on the side table are fresh. They always are.']] ] },
    resortcab2: { name: 'Lagoon Cabin', bg: 'room-cabin2.webp?v=1', pw: 600, ph: 564, ref: [500, 470], inset: [26, 140, 26], dx: 250, exitW: 64,
      props: [], npcs: [],
      rects: [ [42, 160, 168, 175], [298, 120, 165, 148], [52, 348, 108, 75], [292, 318, 170, 100], [42, 72, 88, 95] ],
      spots: [
        [125, 352, 34, 'Sleep in', 'the cabin bed', 'me', ['Teal blankets and a sea view. Sleep comes easy here.', 'The window over the bed frames the whole lagoon.']],
        [380, 288, 32, 'Soak in', 'the tub', 'me', ['A tub with a view of the water it came from. Full circle.', 'Warm water, flower petals, zero schedule.']],
        [105, 440, 28, 'Open', 'the sea chest', 'me', ['Rope, a spare towel, and a map to nowhere in particular.', 'Every cabin keeps a chest. Every chest keeps a secret.']],
        [375, 438, 28, 'Check', 'the cabinet', 'me', ['Neatly folded towels and a vase of bright flowers.', 'The cabinet smells like cedar and sunscreen.']] ] },
    resortcab3: { name: 'Rattan Cabin', bg: 'room-cabin3.webp?v=1', pw: 594, ph: 563, ref: [495, 469], inset: [26, 130, 26], dx: 222, exitW: 64,
      props: [], npcs: [],
      rects: [ [38, 135, 160, 175], [298, 138, 165, 100], [255, 255, 145, 105], [42, 288, 68, 75], [382, 318, 90, 105] ],
      spots: [
        [118, 328, 32, 'Lounge on', 'the rattan bed', 'me', ['The big rattan bed is half chair, half cloud.', 'A red cushion and a sea breeze. That is the whole review.']],
        [380, 258, 30, 'Use', 'the kitchenette', 'me', ['Tiny kitchen, big possibilities. Fruit, tea, and toast.', 'Everything you need for a slow island breakfast.']],
        [325, 382, 30, 'Sit at', 'the table', 'me', ['Two chairs, one vase of flowers, and the whole afternoon.', 'The table wobbles a little. Nobody minds.']] ] },
    resortvilla: { name: 'Resort Villa', bg: 'room-villa.webp?v=1', pw: 1250, ph: 387, ref: [1470, 455], inset: [22, 92, 22], dx: 648, exitW: 76,
      props: [], npcs: [],
      rects: [ [42, 160, 125, 130], [310, 95, 240, 140], [352, 238, 195, 95], [618, 212, 85, 150], [838, 212, 85, 150], [700, 262, 140, 80], [620, 350, 85, 75], [790, 350, 100, 75], [968, 230, 160, 165], [1150, 215, 60, 110], [1262, 208, 145, 112], [1398, 232, 62, 135], [555, 105, 60, 110], [905, 105, 70, 120], [295, 330, 75, 110], [180, 140, 55, 95], [236, 15, 22, 175], [236, 300, 22, 140], [1228, 15, 22, 175], [1228, 300, 22, 140] ],
      spots: [
        [105, 308, 32, 'Sleep in', 'the villa bed', 'me', ['The villa bed, with the sea doing the lullaby.', 'Teal blanket, soft light, long sleep.']],
        [450, 355, 34, 'Cook in', 'the villa kitchen', 'me', ['A real kitchen: island counter, full fridge, and fruit ripening in a bowl.', 'Cooking for the whole island starts right here.']],
        [770, 300, 38, 'Lounge on', 'the sofas', 'me', ['Two sofas facing each other, and the sea facing everyone.', 'This is the villa living room. Every seat is the good seat.']],
        [1048, 415, 32, 'Dine at', 'the long table', 'me', ['Eight chairs and a table full of flowers. Dinner at sunset is the house specialty.', 'The pendant lamps come on as the light goes down.']],
        [1335, 340, 32, 'Soak in', 'the big tub', 'me', ['A round tub, flower petals, and a window full of ocean.', 'The villa bath. Take your time.']],
        [770, 150, 36, 'Take in', 'the sea view', 'me', ['Wall to wall windows, and the whole sea on the other side.', 'On a clear day you can see all the way to nowhere.']] ] },
    oficina: { name: 'La Oficina', bg: 'room-oficina.jpg?v=5', pw: 1000, ph: 512, ref: [1754, 897], inset: [50, 55, 40], dx: 317, exitW: 70,
      props: [['vendgrape', 150, 402, 1]], 
      rects: [
        [0, 855, 495, 42], [617, 855, 1137, 42],
        [30, 30, 1310, 165], [1360, 30, 394, 95],
        [700, 330, 182, 75], [923, 330, 187, 75],
        [678, 451, 160, 65], [900, 451, 160, 65], [1108, 451, 160, 65],
        [678, 573, 160, 65], [900, 573, 160, 65], [1062, 600, 123, 88], [876, 727, 118, 53],
        [100, 380, 225, 105], [46, 700, 203, 75],
        [1475, 130, 167, 80], [1475, 377, 167, 80], [1475, 568, 167, 80],
        [1373, 295, 350, 14], [1373, 505, 350, 14], [1373, 715, 350, 14] ],
      spots: [
        [270, 250, 50, 'Check', 'Goals', null, null, null, null, 'goals'],
        [695, 250, 50, 'Open', 'Tasks', null, null, null, null, 'hub'],
        [1115, 250, 50, 'Check', 'Analytics', null, null, null, null, 'analytics'],
        [790, 445, 34, 'View', "Sam's computer", null, null, null, null, 'samdesk'],
        [935, 803, 32, 'Open', "Ralph's laptop", null, null, null, null, 'ralphdesk'],
        [1015, 445, 34, 'View', "Mike's computer", null, null, null, null, 'mikedesk'],
        [1558, 250, 34, 'View', "Henri's computer", null, null, null, null, 'design'],
        [1558, 495, 34, 'View', "Dave's computer", null, null, null, null, 'davepage'],   // the middle office is Dave's desk (Dave, Nov 30 2026)
        [1558, 690, 34, 'View', "Harsh's computer", null, null, null, null, 'dhpage'],
        [758, 545, 32, 'View', "Erm's computer", null, null, null, null, 'ermstories'],
        [981, 545, 32, 'View', "Steve's computer", null, null, null, null, 'stevedesk'],   // Steve moved to the middle laptop desk (Dave, Nov 30 2026)
        [1188, 545, 32, 'View', "Chadwick's computer", null, null, null, null, 'chadwickdesk'],
        [758, 675, 32, 'Open', "Haddie's Hiring HQ", null, null, null, null, 'hiring'],
        [981, 675, 32, 'View', "Tippy's computer", null, null, null, null, 'commerce'],
        [1123, 702, 34, 'Open', "Hank's Partnerships", null, null, null, null, 'partner'],
        [150, 662, 30, 'View', "Dinesh's computer", null, null, null, null, 'dineshdesk'],
        [298, 700, 30, 'Buy', 'a drink', 'me', ['The vending machine hums. Purple drink acquired. Refreshing.', 'Still purple. Still good.']] ],
      npcs: [['henri', 855, 134, ['Bonjour! I am Henri, the designer. This board is the whole look of E2.', 'Every color on the island started as a swatch right here.', 'A baguette is also a design tool. Trust me.'], true],
        ['mike', 579, 257, ['I am Mike, the CEO trainee. Ask me anything. Then ask someone who knows.', 'One day all of this will be mine. Or at least a desk.']],
        ['sam', 450, 257, ['Posted! The island is trending again.', 'Stand still, that is good light. Okay, posted.', 'I run the socials. If it happened on E2, I filmed it.']],
        ['erm', 432, 314, ['I am Erm. I write the island stories, and my empanada cart lives in the Garage.', 'Every person here is a story waiting for a first page.', 'Tell me something true about your day. I might put it in a book.']],   // Ermalieh holds Sally's desk for now (Dave, Nov 30 2026)
        ['chadwick', 677, 314, ['Believe. That is the whole talk. It still takes me an hour.', 'My gym is down by the beach road. Go lift something.']],
        ['dinesh', 855, 397, ['Lead dev. I wrote half of this island in my head.', 'If the train ever stops, it was not me.', 'The Library never really closes.'], true],
        ['haddie', 432, 385, ['I am Haddie. I run Hiring HQ, so every new face on E2 says hello to me first.', 'Tell me what you love to make. I will find you the right desk.', 'Best seat in the office? Anywhere the team is.']]] },
    chateau: { name: 'Chateau', bg: 'room-chateau.jpg?v=4', pw: 1037, ph: 350, ref: [2304, 779], inset: [36, 115, 36], dx: 514, exitW: 480, doorY: 158,
      doors: [[113, 'dave'], [217, 'harsh'], [312, 'asif'], [415, 'raj'], [514, 'tony'], [617, 'ermalieh'], [717, 'subhadeep'], [820, 'ralph'], [920, 'irish']],
      props: [], npcs: [],
      rects: [
        [0, 0, 2304, 320],
        [70, 370, 75, 205], [75, 540, 80, 125],
        [2168, 210, 75, 140], [2155, 370, 110, 205], [2165, 540, 80, 125]
      ] },
    davehouse: { name: 'The Morning Room', bg: 'room-dave-office-clean.webp', pw: 512, ph: 288, charScale: 2, ref: [1672, 941], inset: [40, 470, 40], dx: 256, exitW: 36, doorY: 160,
      doors: [[61, 'davebed'], [171, 'davekitchen'], [281, 'daveliving'], [413, 'davegym']],
      rects: [[270, 400, 200, 90], [1030, 80, 210, 400], [590, 555, 140, 80]],
      spots: [[370, 510, 42, 'Sit at', 'your desk', 'me', ['The big desk, the mountain view, and the day ahead. This is where the work gets aimed.']],
        [655, 615, 48, 'Look at', 'the morning board', 'me', ['The morning board. These days it fills itself in the Sitting Room: Dr. Ellis comes by first, then Mike, right in E2 Chat.']]],
      npcs: [['jen', 159, 196, ['Morning Dave. Hope your day is going well. What can I help you with today?', 'One thing at a time. That is still the whole method.'], true], ['mike', 245, 196, ['Morning, Dave. Brief is in the Sitting Room today, I will come to you there.', 'Tell me in E2 Chat what to build first and I will run it.'], true]],
      props: [] },
    davebed: { name: "Dave's Bedroom", bg: 'room-dave-bedroom.webp', pw: 512, ph: 288, charScale: 2, ref: [1672, 941], inset: [40, 500, 40], dx: 443, exitW: 36,
      rects: [[660, 270, 610, 210]],
      spots: [[1150, 620, 50, 'Take in', 'the view', 'me', ['Mist on the peaks, light coming up. The day starts here.']]],
      npcs: [], props: [] },
    davekitchen: { name: "Dave's Kitchen", bg: 'room-dave-kitchen.webp', pw: 512, ph: 288, charScale: 2, ref: [1672, 941], inset: [40, 540, 40], dx: 60, exitW: 36,
      rects: [[190, 690, 350, 180]],
      spots: [[360, 800, 44, 'Pour', 'coffee', 'me', ['Coffee, quiet, mountains. Then the morning begins properly.']],
        [1540, 700, 48, 'Grab a snack', 'the fridge', 'me', ['You grab a snack from the fridge. Fuel for the morning.']]],
      npcs: [], props: [] },
    daveliving: { name: 'The Sitting Room', bg: 'room-dave-living.webp', pw: 512, ph: 288, charScale: 2, ref: [1672, 941], inset: [40, 490, 40], dx: 256, exitW: 36,
      rects: [[690, 80, 150, 520], [800, 450, 240, 150], [1230, 450, 330, 150], [1000, 520, 250, 100]],
      spots: [[760, 640, 44, 'Warm up by', 'the fireplace', 'me', ['Stone, wood, and a slow fire on cold mornings. The thinking chair is the one facing the peaks.']]],
      npcs: [], props: [] },
    davegym: { name: 'The Gym & Pool', bg: 'room-dave-gym.webp', pw: 512, ph: 288, charScale: 2, ref: [1672, 941], inset: [40, 430, 40], dx: 256, exitW: 36,
      water: [[880, 560, 780, 220]],
      rects: [[180, 540, 330, 170]],
      spots: [[1250, 670, 60, 'Swim', 'the pool', 'me', ['Heated, 365 days a year. Steam on the water, snow on the deck, and the peaks right there.', 'Chadwick counts a real swim as a full session.']],
        [350, 760, 44, 'Train', 'at the gym', 'me', ['Treadmill, bells, and a bench, all behind the glass. Chadwick keeps it simple: show up and move.']]],
      npcs: [['chadwick', 171, 239, ['Believe. That is the whole talk. It still takes me an hour.', 'Swim, strength, or mobility. I pick, you just show up.'], true]],
      props: [] },
    dave: { name: "Dave's Room", bg: 'room-dave.webp', pw: 352, ph: 235, ref: [1924, 1282], inset: [70, 300, 75], dx: 169, exitW: 40, props: [['closet', 88, 176, 1]], npcs: [],
      rects: [[0, 1190, 705, 92], [1145, 1190, 779, 92], [140, 255, 250, 420], [585, 290, 525, 180], [785, 400, 120, 130], [1310, 290, 380, 260], [1710, 140, 125, 270], [1500, 500, 260, 100], [1140, 265, 150, 185], [1180, 660, 230, 150], [1405, 590, 80, 170], [1410, 770, 130, 150], [1205, 820, 190, 130], [1500, 655, 120, 150], [1740, 845, 110, 185], [110, 790, 300, 300], [45, 990, 130, 170], [630, 1080, 110, 110], [1110, 1080, 110, 110]],
      spots: [[848, 495, 95, 'View', "Dave's computer", null, null, null, null, 'davepage'], [303, 1060, 60, 'Play', 'the piano', null, null, null, null, 'piano'], [560, 1160, 80, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    harsh: { name: "Harsh's Room", bg: 'room-harsh.jpg', pw: 352, ph: 235, ref: [1024, 683], inset: [35, 160, 40], dx: 172, exitW: 40, props: [['closet', 79, 162, 1]], npcs: [],
      rects: [[0, 630, 384, 53], [616, 630, 408, 53], [390, 565, 30, 70], [580, 565, 30, 70], [325, 570, 65, 50], [610, 570, 65, 50], [60, 160, 200, 240], [65, 385, 185, 30], [250, 220, 80, 80], [30, 110, 50, 70], [330, 170, 335, 130], [450, 240, 90, 100], [640, 175, 60, 85], [690, 200, 35, 100], [730, 305, 240, 55], [930, 240, 50, 80], [925, 345, 60, 90], [900, 450, 75, 120], [628, 490, 85, 75], [720, 515, 100, 55], [820, 490, 85, 75], [120, 415, 95, 155], [25, 430, 90, 150]],
      spots: [[500, 330, 72, 'View', "Harsh's computer", null, null, null, null, 'dhpage'], [850, 366, 64, 'Watch', 'Harsh From India', null, null, null, null, 'harshvid'], [275, 600, 52, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    asif: { name: "Asif's Room", bg: 'room-asif.jpg', pw: 352, ph: 235, ref: [1024, 682], inset: [35, 160, 40], dx: 172, exitW: 40, props: [['closet', 79, 162, 1]], npcs: [],
      rects: [[0, 630, 384, 52], [616, 630, 408, 52], [390, 565, 30, 70], [580, 565, 30, 70], [325, 570, 65, 50], [610, 570, 65, 50], [60, 180, 180, 215], [235, 230, 75, 65], [25, 435, 80, 150], [65, 435, 145, 115], [220, 450, 55, 120], [330, 180, 260, 115], [420, 230, 70, 85], [645, 195, 110, 70], [760, 160, 215, 175], [735, 275, 25, 50], [690, 445, 145, 75], [730, 515, 100, 55], [678, 530, 70, 65], [815, 535, 70, 65], [840, 395, 115, 90], [900, 470, 70, 115]],
      spots: [[275, 600, 52, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    raj: { name: "Raj's Room", bg: 'room-raj.jpg', pw: 384, ph: 214, ref: [1024, 571], inset: [35, 135, 40], dx: 188, exitW: 40, props: [['closet', 86, 142, 1]], npcs: [],
      rects: [[0, 528, 395, 43], [608, 528, 416, 43], [390, 475, 30, 55], [580, 475, 30, 55], [320, 480, 65, 45], [615, 480, 65, 45], [35, 360, 75, 110], [45, 215, 65, 55], [105, 165, 200, 220], [300, 215, 65, 55], [105, 345, 155, 120], [265, 440, 45, 45], [370, 180, 120, 215], [655, 185, 295, 100], [855, 255, 100, 130], [745, 235, 84, 105], [745, 365, 210, 95], [690, 400, 45, 60], [628, 400, 65, 65]],
      spots: [[275, 500, 50, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    tony: { name: "Tony's Room", bg: 'room-tony.jpg', pw: 384, ph: 215, ref: [1024, 572], inset: [35, 135, 40], dx: 188, exitW: 40, props: [['closet', 86, 142, 1]], npcs: [],
      rects: [[0, 528, 395, 44], [608, 528, 416, 44], [390, 475, 30, 55], [580, 475, 30, 55], [320, 480, 65, 45], [615, 480, 65, 45], [60, 185, 295, 100], [350, 215, 58, 60], [155, 220, 100, 100], [120, 325, 90, 120], [25, 330, 90, 120], [580, 185, 70, 60], [705, 150, 205, 175], [900, 185, 50, 55], [600, 325, 105, 135], [745, 360, 90, 75], [870, 325, 105, 135]],
      spots: [[275, 500, 50, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    ermalieh: { name: "Ermalieh's Room", bg: 'room-ermalieh.jpg', pw: 352, ph: 235, ref: [1024, 682], inset: [35, 160, 40], dx: 172, exitW: 40, props: [['closet', 79, 162, 1]], npcs: [],
      rects: [[0, 630, 384, 52], [616, 630, 408, 52], [390, 565, 30, 70], [580, 565, 30, 70], [320, 570, 65, 50], [605, 570, 65, 50], [60, 160, 185, 220], [95, 370, 125, 40], [245, 210, 65, 65], [30, 435, 75, 150], [110, 435, 70, 150], [335, 155, 210, 115], [400, 235, 50, 40], [580, 170, 210, 95], [780, 190, 105, 105], [905, 270, 55, 60], [905, 125, 65, 110], [825, 385, 160, 75], [600, 445, 98, 125], [700, 530, 100, 55], [805, 445, 95, 125], [890, 465, 65, 110]],
      spots: [[275, 600, 52, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet'], [470, 460, 80, 'Read', "Erm's stories", null, null, null, null, 'ermstories'], [930, 420, 55, 'Read', "Erm's stories", null, null, null, null, 'ermstories']] },
    subhadeep: { name: "Subhadeep's Room", bg: 'room-subhadeep.jpg', pw: 352, ph: 235, ref: [1024, 683], inset: [35, 160, 40], dx: 172, exitW: 40, props: [['closet', 79, 162, 1]], npcs: [],
      rects: [[0, 630, 384, 53], [616, 630, 408, 53], [375, 560, 33, 70], [575, 560, 33, 70], [305, 570, 65, 50], [610, 570, 65, 50], [135, 175, 190, 215], [145, 385, 180, 40], [35, 230, 100, 115], [25, 430, 95, 155], [25, 345, 105, 75], [325, 240, 45, 95], [365, 220, 300, 125], [465, 265, 90, 120], [660, 240, 50, 95], [710, 300, 235, 55], [930, 240, 50, 75], [925, 335, 50, 65], [710, 445, 100, 75], [705, 515, 155, 70], [805, 365, 165, 220], [925, 545, 50, 65]],
      spots: [[275, 600, 52, 'Open', 'the Closet', 'me', ['Your clothes are in here. Try a new look!'], null, null, 'clothes_closet']] },
    ralph: { name: "Ralph's Room", bg: 'room-ralph.jpg', pw: 352, ph: 235, ref: [1024, 683], inset: [35, 160, 40], dx: 179, exitW: 40, props: [], npcs: [],   // Ralph's room, art from his own LlamaChat post "New character and room for me!!" (Dec 2026); he is the game maker, so desk + arcade cabinet carry the room
      rects: [[0, 647, 337, 36], [703, 647, 321, 36], [360, 604, 80, 60], [600, 604, 80, 60], [20, 37, 327, 270], [167, 250, 87, 93], [443, 200, 240, 113], [360, 167, 83, 133], [673, 27, 327, 300], [667, 243, 83, 100], [27, 357, 113, 213], [163, 417, 146, 153], [738, 400, 202, 170], [907, 307, 117, 93]],
      spots: [
        [151,335,29,'Open',"Ralph's computer",null,null,null,null,'ralphdesk'],
        [291,341,28,'Open','the project notebook',null,null,null,null,'ralph-notes'],
        [399,334,22,'Water','the plants',null,null,null,null,'ralph-plant'],
        [486,333,20,'Unlock','the keepsake chest',null,null,null,null,'ralph-chest'],
        [590,338,27,'Watch','the city rain',null,null,null,null,'ralph-rain'],
        [735,362,30,'Rest','on the bed',null,null,null,null,'ralph-bed'],
        [867,358,23,'Check','the travel bag','me',['A train ticket from Euroville and a folded map of the Alps.','On the back someone wrote: count the screens, then the speakers, then the wheels on the toy van.']],
        [92,604,32,'Play','Star Catcher',null,null,null,null,'ralph-arcade'],
        [237,611,31,'Play','the record collection',null,null,null,null,'ralph-music'],
        [338,498,22,'Browse','the record sleeves','me',['The sleeves are sorted by where Ralph first heard each song.','Arcade, Town Square and Waterfront. Pick one at the turntable.']],
        [686,493,24,'Water','the plants',null,null,null,null,'ralph-plant'],
        [788,603,28,'Relax','in the reading chair',null,null,null,null,'ralph-chair'],
        [910,603,26,'Switch','the reading lamp',null,null,null,null,'ralph-lamp']
      ] },
    irish: { name: "Irish's Room", bg: 'room-irish.jpg?v=2', pw: 384, ph: 218, ref: [1024, 580], inset: [35, 165, 35], dx: 188, exitW: 40, props: [], npcs: [],
      rects: [[0, 535, 435, 45], [570, 535, 454, 45], [345, 505, 70, 45], [585, 505, 70, 45], [105, 130, 265, 100], [105, 180, 95, 100], [225, 195, 65, 85], [375, 165, 75, 105], [440, 200, 145, 75], [575, 165, 65, 105], [620, 110, 280, 210], [115, 305, 75, 115], [190, 325, 95, 85], [645, 330, 65, 105], [725, 355, 145, 85], [695, 440, 95, 75], [870, 360, 120, 160]],
      spots: [[255, 285, 52, 'Check out', "Irish's desk", 'me', ['Dual monitors, pink mechanical keyboard, and a glowing PC tower.', 'Cozy setup for gaming, coding, and late-night music.']], [220, 465, 55, 'Dance on', 'the dance pad', 'me', ['Arrows light up in neon pink! Left, up, down, right — full combo!']], [175, 415, 48, 'Play a song on', 'the jukebox', 'me', ['Classic jukebox right next to the vinyl collection. Instant good vibes.']], [760, 335, 55, 'Say hi to', 'the plushie collection', 'me', ['Bears, bunnies, and pastel plushies guarding the loft bed.']], [512, 280, 50, 'Look out', 'the window', 'me', ['Purple twilight over the city skyline, with fairy lights overhead.']], [765, 435, 48, 'Chill on', 'the beanbag', 'me', ['Cozy pink beanbag right in front of the console and TV.']]] },
    e2lookout: {
      name: 'E2 Lookout Deck',
      bg: 'room-e2-lookout.webp?v=1',
      pw: 768, ph: 432, ref: [1280, 720],
      inset: [50, 575, 50],
      dx: 384, exitW: 56,
      props: [], npcs: [],
      rects: [[0, 430, 300, 290], [980, 430, 300, 290], [300, 545, 680, 28]],
      spots: [
        [640, 640, 80, 'Look out over', 'E2', 'me', ['The whole island at once: the lighthouse, the mountain, the town, the farm, the beaches.', 'Ray was right. The view is unreal.']],
        [200, 650, 36, 'Peek through', 'the telescope', 'me', ['The ferry at the east cape, a tractor on the farm, a sail at the marina.']],
        [1080, 650, 36, 'Peek through', 'the other telescope', 'me', ['Main Street rooftops, the lake, and the beach all in one glance.']]
      ]
    },
    gym: { name: "Chadwick's Gym", style: 'gym', w: 22, h: 13, props: [['ring', 144, 70, 1], ['rack', 24, 44, 1], ['rack', 64, 44, 1], ['bag', 250, 36, 1], ['bag', 280, 36, 1], ['bag', 310, 36, 1], ['hoop', 300, 110, 1], ['rack', 24, 150, 1], ['bench', 70, 164, 1]], npcs: [['jen', 60, 110, ['I only come here for the smoothies.', 'Chadwick says the ring is open. I say my back is closed.']], ['chadwick', 205, 155, ['Believe. That is the whole talk. It still takes me an hour.', 'Morning, Dave. Your workout is on the Presidential Morning panel. Show up and move.', 'Swim, strength, or mobility. I pick, you just show up.']]] },
    customs: { name: 'E2 Customs', bg: 'room-customs.jpg', pw: 1024, ph: 576, ref: [1672, 941], inset: [36, 110, 36], dx: 512, exitW: 110, props: [], npcs: [],
      rects: [
        [0, 0, 1672, 130], [0, 0, 44, 941], [1628, 0, 44, 941], [0, 897, 600, 44], [1072, 897, 600, 44],
        [175, 215, 330, 265], [70, 300, 85, 190], [640, 205, 305, 225], [955, 265, 85, 225],
        [1120, 215, 450, 130], [1150, 265, 40, 200], [1470, 265, 40, 200], [1560, 360, 70, 150], [1210, 640, 400, 155]
      ],
      spots: [[330, 545, 48, "Step into the", "paint booth", "me", ["Fresh paint, any color you can name. The booth smells like a new car and bold decisions.", "Every famous color on the island rolled out of this booth."], null, null, "customs_paint"], [790, 495, 48, "Browse the", "wheel rack", "me", ["Silver, gold, black, chrome. The gold ones are famous around here.", "New wheels change everything. That is just science."], null, null, "customs_wheels"], [1330, 545, 48, "Check the", "tuning bay", "me", ["The lift is rated for anything on the island. Even the monster truck. Especially the monster truck.", "Tunes, turbos, and a dyno chart that only goes up."], null, null, "customs_tune"]] },
    biggym: { name: 'The Big Gym', bg: 'room-gym.jpg?v=2', pw: 1024, ph: 573, ref: [1661, 930], inset: [30, 100, 30], dx: 478, exitW: 45, water: [[1117, 192, 390, 238], [1432, 274, 170, 170]], props: [], npcs: [],
      rects: [
        [100, 165, 170, 135], [310, 165, 170, 135], [100, 330, 140, 110], [310, 330, 140, 110],
        [70, 440, 180, 55], [280, 440, 180, 55], [80, 520, 155, 140], [295, 520, 155, 140],
        [60, 680, 135, 110], [265, 690, 115, 90], [370, 665, 80, 120],
        [685, 150, 90, 48], [800, 150, 90, 48], [575, 105, 55, 70], [935, 105, 55, 70],
        [490, 615, 190, 175],
        [0, 885, 700, 45], [850, 885, 811, 45]
      ],
      spots: [

        [500, 280, 45, 'Lift on the', 'weights', 'me', ['Heavy iron, Olympic bars, and racks for days. The west wall is where the island gets strong.', 'One more rep. Light weight, baby!']],
        [790, 330, 40, 'Run on the', 'treadmill', 'me', ['Twin treadmills under the windows, screens glowing. The left one squeaks at high speed.', 'Running with a view of the whole gym floor.']],
        [1200, 470, 45, 'Dip your toes in the', 'pool', 'me', ['Crystal clear water, open from wall to wall since the lane ropes came out. It smells like a real pool hall in here.', 'The water is calling. Cannonballs get the deep end.']],
        [1490, 475, 32, 'Relax in the', 'hot tub', 'me', ['Warm, bubbling, and exactly what your legs ordered after leg day.', 'Steam, jets, peace.']],
        [585, 830, 40, 'Order at the', 'smoothie bar', 'me', ['Protein shakes, fruit smoothies, and a fridge full of cold drinks.', 'A cold strawberry banana shake hits the spot!']]
      ]
    },
    bank: { name: 'E2 Bank', bg: 'room-bank.jpg', pw: 508, ph: 408, ref: [1017, 816], inset: [48, 218, 42], dx: 282, props: [], npcs: [
        ['jen', 240, 150, ['Good day! Welcome to E2 Bank teller window 1.', 'Need to make a deposit, cashier check, or check your balance?', 'Our new touchscreen ATMs on your right also dispense cash instantly!'], 1],
        ['dinesh', 320, 150, ['Welcome! Foreign exchange, wire transfers, and crypto conversions.', 'E2 Gold Bullion exchange rates are up 4.8% today on the market.', 'I just wired a million credits to Tawny Square with zero latency!'], 1],
        ['marty', 388, 205, ["Welcome to E2 Commercial Banking! I'm Manager Marty.", 'Looking to take out a construction loan for Main Street, or buy island bonds?', 'I gave Dave a loan for the Express Train. Best investment we ever made!'], 1],
        ['mike', 254, 280, ['Welcome to E2 Bank! Stand by for security screening.', 'Cash withdrawals and ATMs are located in the customer wing on your right.', 'Everything is peaceful today. Exactly how we like it.'], 0],
        ['chadwick', 85, 320, ['Halt! Bank security. The vault stays locked while I am on duty.', 'Over 500 bars of pure E2 bullion and municipal reserve are secured here.', 'Keep your hands off the vault wheel unless you have Level 5 clearance.'], 1]
      ],
      rects: [
        [0, 740, 500, 76], [630, 740, 387, 76],
        [300, 245, 415, 100],
        [72, 288, 60, 74], [82, 372, 60, 150],
        [835, 318, 100, 128], [835, 503, 100, 128]
      ],
      spots: [
        [885, 470, 26, 'Use', 'ATM', 'me', ['The E2 Bank ATM. Your real Tippy account lives here.'], null, null, 'atm'],
        [885, 655, 26, 'Use', 'ATM', 'me', ['The E2 Bank ATM. Your real Tippy account lives here.'], null, null, 'atm'],
        [508, 380, 30, 'Say hi to', 'the teller', 'me', ['The teller beams. "Welcome to E2 Bank. Tippy accounts at the ATMs, best rates on the island."', 'The big coin on the wall is Tippy himself. He loves this branch.'], null, null, null]
      ] },
    clubhouse: { name: 'The Clubhouse', bg: 'room-clubhouse.jpg', pw: 768, ph: 512, ref: [1536, 1024], inset: [105, 400, 55], dx: 384, exitW: 72, hideDoors: true, doorY: 212, doors: [[330, 'secretroom']],
      props: [], npcs: [],
      rects: [
        [45, 655, 175, 185], [1318, 647, 172, 190],
        [250, 585, 309, 150], [972, 585, 311, 150],
        [284, 755, 223, 102], [1031, 755, 219, 101],
        [1225, 370, 240, 155], [205, 400, 145, 100],
        [1060, 420, 90, 70] ],
      spots: [
        [700, 470, 42, 'Watch', 'the big screen', null, null, null, null, 'shippy'],
        [1340, 560, 36, 'Play', 'the arcade cabinets', 'me', ['The cabinets run every classic you can name.', 'The high score board is mostly Dave. Mostly.'], null, null, null],
        [250, 545, 36, 'Try', 'the VR headset', 'me', ['The VR rig is charged and ready. Mind the rug.', 'One day this headset shows E2 World in 3D. Oh wait.'], null, null, null],
        [400, 748, 38, 'Chill on', 'the couch', 'me', ['Prime couch. Broken in perfectly.', 'Best seat in the house for movie night.'], null, null, null],
        [1135, 748, 38, 'Chill on', 'the couch', 'me', ['The other prime couch. Equally broken in.', 'Couch versus couch: the eternal debate.'], null, null, null],
        [1295, 780, 34, 'Watch', 'the TV', null, null, null, null, 'updates'],
        [660, 462, 32, 'Admire', 'the trophy shelf', 'me', ['Gold cups, medals, and one very proud golden hay bale.', 'The shelf feels loose, like it could swing. Try walking into the wall right above it.'], null, null, null] ] },
    secretroom: { name: 'The Secret Room', bg: 'room-secret.jpg', pw: 640, ph: 427, ref: [1920, 1280], inset: [140, 560, 70], dx: 320, exitW: 120,
      props: [], npcs: [],
      rects: [
        [210, 250, 330, 400], [460, 450, 330, 270], [170, 640, 370, 330],
        [1330, 380, 280, 480], [1450, 690, 430, 400], [1690, 950, 180, 220] ],
      spots: [
        [960, 330, 44, 'Study', 'the world map', 'me', ['Every place E2 has ever dreamed of, pinned on one wall.', 'Some of these islands do not exist yet. Yet.'], null, null, null],
        [1420, 430, 38, 'Look through', 'the telescope', 'me', ['Stars. The porthole frames a perfect night sky.', 'Somewhere out there is the next world we build.'], null, null, null],
        [1640, 730, 42, 'Open', 'the treasure chest', 'me', ['It creaks open... and there it is, one silver coin glinting at the bottom.', 'Empty now, just dust and an old telescope manual. Maybe check again tomorrow.'], null, null, 'chestcoin'],
        [340, 430, 36, 'Browse', 'the little bookshelf', 'me', ['Field notes, sketchbooks, and one very dog-eared atlas.', 'Half these books are about places that are not on any map.'], null, null, null],
        [620, 580, 36, 'Sink into', 'the beanbag', 'me', ['Maximum coziness achieved.', 'Every secret headquarters needs a beanbag. This one has two.'], null, null, null] ] },
    arcade: { name: 'The Arcade', bg: 'room-arcade.jpg', pw: 542, ph: 366, ref: [1084, 732], inset: [38, 58, 34], dx: 271, exitW: 52, props: [], npcs: [],   // dx/exitW aligned to the painted doorway (Dave, Nov 23 2026: the door was broken, could not walk out from the left half of the doorway)
      rects: [
        [0, 668, 500, 64], [645, 668, 439, 64],
        [70, 100, 280, 155], [390, 195, 290, 70],
        [352, 182, 40, 75], [678, 182, 42, 75],
        [760, 100, 255, 190],
        [72, 392, 86, 185], [42, 582, 50, 70], [112, 612, 130, 48],
        [733, 458, 264, 142], [812, 612, 135, 48], [982, 582, 50, 70]
      ],
      spots: [
        [70, 284, 30, 'Play', 'Asteroids', null, null, null, null, 'cab:ast'],
        [115, 284, 30, 'Play', 'Breakout', null, null, null, null, 'cab:brk'],
        [160, 284, 30, 'Play', 'Rail Runner', null, null, null, null, 'cab:rail'],
        [205, 284, 30, 'Play', 'Snake', null, null, null, null, 'cab:snk'],
        [250, 284, 30, 'Play', 'Flappy Flight', null, null, null, null, 'cab:flp'],
        [295, 284, 30, 'Play', 'E2 World', null, null, null, null, 'cab:e2'],
        [430, 300, 24, 'Say hi to', 'the counter', 'me', ['"Welcome to the Arcade. Prizes live behind the glass. The good stuff costs a lot of tickets."'], null, null, null],
        [560, 292, 28, 'Open', 'the big screen', 'me', ['The big screen runs the E2 scoreboard.'], null, null, 'scoreboard'],
        [852, 320, 28, 'Play', 'Beach Run!', null, null, null, null, 'beachrun'],
        [918, 320, 28, 'Play', 'Ridge Runner', null, null, null, null, 'ridgerunner'],
        [115, 605, 24, 'Try', 'the claw machine', null, null, null, null, 'claw'],
        [865, 529, 150, 'Play', 'Pong', null, null, null, null, 'pong']
      ] },
    coffee: { name: 'Coffee Shop', bg: 'room-coffee.jpg', pw: 590, ph: 393, ref: [1179, 786], inset: [40, 95, 40], dx: 294, props: [], npcs: [['bea', 150, 122, ['Hi! Welcome in. The usual, or feeling brave today?', 'Our cold brew could wake the whole island. It basically does.', 'Beans are roasted right here every morning. Smell that?'], 1], ['noah', 435, 205, ['Best seat in the house for people watching.', 'I am on my second cup. No regrets.']]],

      rects: [
        [85, 195, 460, 105], [545, 80, 175, 150], [720, 155, 355, 100], [1045, 95, 70, 135],
        [95, 335, 175, 125], [95, 495, 175, 125], [925, 335, 165, 125],
        [35, 585, 100, 110], [975, 525, 115, 165],
        [0, 705, 515, 81], [660, 705, 519, 81]
      ],
      spots: [[300, 345, 30, 'Order at', 'the counter', 'me', ['"One island roast, coming up. Pastries are on the tray by the window."', 'The coffee here could wake the lake.'], null, null, null]] },
    theater: { name: 'Cinema', bg: 'room-theater.jpg', pw: 614, ph: 410, ref: [1536, 1024], inset: [22, 26, 22], dx: 306, exitW: 48, props: [], npcs: [],
      rects: [
        [170, 55, 1200, 340],
        [205, 505, 445, 345], [855, 505, 455, 345],
        [0, 905, 680, 119], [855, 905, 681, 119]
      ],
      spots: [[768, 460, 40, 'Watch', 'Studio videos', 'me', ['Now showing: the island premiere. The popcorn is imaginary but the seats are real.'], null, null, 'studio']] },
    grocery: { name: 'Corner Grocery', bg: 'room-grocery.jpg', pw: 612, ph: 410, ref: [1531, 1024], inset: [50, 110, 50], dx: 303, exitW: 28, props: [], npcs: [],
      rects: [[115, 100, 245, 255], [360, 260, 65, 95], [425, 100, 660, 235], [1085, 260, 70, 95], [1155, 100, 260, 255], [1415, 100, 70, 255], [250, 338, 420, 187], [845, 338, 420, 187], [113, 538, 513, 283], [913, 538, 533, 283], [610, 750, 55, 70], [875, 750, 55, 70], [0, 945, 685, 79], [830, 945, 701, 79]],   // the two produce stands (measured off the room painting) and their end plants are solid (Dave, Nov 23 2026: nobody walks on the groceries)
      spots: [[200, 580, 32, "Pick up", "Crispy Red Apple ($2)", "me", ["You placed a crisp Red Apple into your shopping basket ($2). Bring it to checkout when ready!"], null, null, "grocery_apple"], [200, 745, 32, "Pick up", "Sweet Bananas ($3)", "me", ["You added a ripe bunch of sweet bananas to your shopping basket ($3)."], null, null, "grocery_banana"], [590, 680, 32, "Pick up", "Garden Carrots ($2)", "me", ["You picked up fresh crunchy garden carrots ($2)."], null, null, "grocery_carrots"], [590, 580, 32, "Pick up", "Sweet Grapes ($4)", "me", ["You added a bunch of seedless purple grapes ($4) to your basket."], null, null, "grocery_grapes"], [900, 580, 32, "Pick up", "Fresh Broccoli ($3)", "me", ["You picked crisp green broccoli florets ($3) from the display."], null, null, "grocery_broccoli"], [900, 680, 32, "Pick up", "Bell Peppers ($2.50)", "me", ["You placed colorful crisp bell peppers ($2.50) into your basket."], null, null, "grocery_peppers"], [1380, 680, 32, "Pick up", "Strawberries ($4.50)", "me", ["You picked a pint of sweet organic strawberries ($4.50)."], null, null, "grocery_strawberries"], [200, 375, 32, "Pick up", "Warm Baguette ($3.50)", "me", ["You grabbed a warm French baguette ($3.50) fresh from the bakery rack."], null, null, "grocery_baguette"], [500, 350, 32, "Pick up", "Fresh Milk ($4)", "me", ["You pulled a cold jug of farm fresh whole milk ($4) from the fridge."], null, null, "grocery_milk"], [760, 350, 32, "Pick up", "Aged Cheddar ($5.50)", "me", ["You picked a wedge of sharp aged cheddar cheese ($5.50)."], null, null, "grocery_cheese"], [1000, 350, 32, "Pick up", "Fruit Juice ($3)", "me", ["You took a chilled bottle of citrus fruit juice ($3) from the cooler."], null, null, "grocery_juice"], [760, 450, 32, "Pick up", "Artisan Pasta ($4)", "me", ["You grabbed a box of Italian semolina pasta and sauce ($4)."], null, null, "grocery_pasta"], [260, 775, 34, "Checkout at", "the register", "me", ["Ring ring! Welcome to the Corner Grocery checkout counter."], null, null, "grocery_checkout"]] },
    garden: { name: 'E2 Garden', bg: 'room-garden.jpg', pw: 610, ph: 405, ref: [1528, 1016], inset: [55, 100, 55], dx: 305,
      doors: [[319, 'gardenback']],
      props: [], npcs: [],
      rects: [
        [190, 120, 330, 170], [585, 175, 120, 115], [890, 175, 115, 115], [1030, 165, 375, 135],
        [200, 360, 490, 95], [870, 360, 475, 95],
        [200, 545, 490, 100], [870, 545, 475, 100],
        [200, 675, 490, 85], [870, 675, 475, 85],
        [175, 870, 450, 85], [630, 880, 40, 75], [915, 880, 80, 75], [990, 870, 415, 85],
        [55, 230, 80, 540], [1393, 230, 80, 540],
        [0, 940, 660, 76], [870, 940, 658, 76]
      ],
      spots: [
        [280, 305, 26, 'Browse', 'the seed wall', 'me', ['Packets for everything the island grows, and a few things it probably should not.', 'Next season starts with one little packet.']],
        [1190, 335, 28, 'Say hi at', 'the checkout', 'me', ['"Welcome to E2 Garden. The back garden is through the doors up top, past the hydrangeas."', 'Cut flowers are wrapped in paper, the way they should be.']],
        [764, 460, 30, 'Smell', 'the flowers', 'me', ['Everything here is blooming at once. This shop never has an off season.', 'The sunflowers are showing off again.']]
      ] },
    gardenback: { name: 'E2 Garden Back', bg: 'room-gardenback.jpg', pw: 613, ph: 410, ref: [1533, 1024], inset: [55, 40, 55], dx: 306, exitW: 40, props: [], npcs: [],
      rects: [
        [95, 55, 245, 185], [340, 10, 360, 110], [795, 60, 675, 195], [375, 185, 365, 75],
        [240, 360, 455, 75], [850, 360, 455, 75],
        [240, 490, 455, 70], [850, 490, 455, 70],
        [240, 610, 455, 70], [850, 610, 455, 70],
        [240, 730, 455, 75], [850, 730, 455, 75],
        [55, 240, 85, 560], [1393, 240, 85, 560],
        [585, 885, 105, 120], [880, 885, 105, 120],
        [0, 840, 650, 184], [850, 840, 683, 184]
      ],
      spots: [
        [210, 275, 26, 'Pot', 'a plant', 'me', ['The potting bench: soil, pots, and one very patient watering can.', 'Everything on this bench is mid-grow.']],
        [1150, 275, 30, 'Rest under', 'the big tree', 'me', ['The oldest tree in the garden, shading half the back beds.', 'Someone carved a tiny E2 into the trunk years ago.']],
        [770, 480, 30, 'Smell', 'the flowers', 'me', ['The back garden is where the shop stock grows up.', 'Bees everywhere, all of them union.']]
      ] },
    broadway: { name: 'Broadway', bg: 'room-broadway.jpg', pw: 640, ph: 446, ref: [1425, 992], inset: [70, 90, 70], dx: 320, props: [], npcs: [],
      rects: [
        [120, 130, 1185, 120],
        [255, 425, 385, 280], [790, 425, 385, 280],
        [185, 800, 170, 55], [1075, 800, 170, 55],
        [115, 785, 55, 75], [1255, 785, 55, 75],
        [0, 860, 630, 132], [795, 860, 630, 132]
      ],
      spots: [
        [712, 440, 30, 'Watch', 'the stage', 'me', ['Tonight: a love story on a balcony, with one very committed tree.', 'The set took Harsh three weeks. The tree took four.']],
        [712, 760, 30, 'Take', 'a seat', 'me', ['Red velvet, gold trim, and not a bad seat in the house.', 'The center aisle seat is the worst-kept secret on the island.']]
      ] },
    /* Quezza's Video Studio (Dave's painting, Nov 22 2026): replaces the old
       procedural photo room. Quezza is painted behind the reception desk;
       her talk spot crops her face out of the painting for the dialog. */
    photo: { name: "Quezza's Video Studio", bg: 'room-photo.jpg', pw: 1024, ph: 576, ref: [1671, 941], inset: [36, 110, 36], dx: 512, exitW: 90, props: [], npcs: [],
      rects: [
        [0, 0, 1671, 120], [0, 0, 44, 941], [1627, 0, 44, 941], [0, 897, 690, 44], [980, 897, 691, 44],
        [165, 120, 320, 260], [515, 80, 645, 300], [1175, 120, 415, 280],
        [170, 385, 340, 310], [80, 325, 100, 340], [1105, 540, 370, 165], [1490, 395, 100, 300],
        [585, 740, 110, 135], [970, 740, 110, 135]
      ],
      spots: [
        [340, 735, 34, 'Talk to', 'Quezza', 'Quezza', ["Welcome to Quezza's Video Studio! Photos, videos, green screen magic, we do it all.", 'That green screen can put you anywhere. A beach, the moon, inside a volcano. Stand in the middle and dream big.', 'Need a portrait? The light in here makes everyone look like the best version of themselves.', 'The edit bay is where the real magic happens. Three monitors, zero mercy for bad takes.'], [285, 460, 145, 135]],
        [838, 435, 32, 'Pose on', 'the green screen', 'me', ['Green screen rules: do not wear green. I learned that the hard way.', 'Somewhere out there, I am surfing a volcano right now.']],
        [1380, 445, 34, 'View', "Quezza's store", null, null, null, null, 'quezzastore']
      ] },
    garage: { name: 'The Garage', bg: 'room-garage4.webp', pw: 1152, ph: 768, ref: [1536, 1024], inset: [40, 95, 40], dx: 577, exitW: 150, carScale: 2, props: [['empcartS', 857, 284, 1]], npcs: [],
      rects: [
        [0, 0, 1536, 105], [0, 0, 50, 1024], [1486, 0, 50, 1024],
        [0, 905, 646, 119], [892, 905, 644, 119]
      ],
      spots: [
        [768, 309, 34, 'Read', 'the bay numbers', 'me', ['Every bay has its number painted right on the floor. First come, first parked.', 'Thirty one bays. The Garage crew counts them every morning, just to be sure.']],
        [768, 525, 36, 'Count', 'the bays', 'me', ['Thirty one bays, and every one of them earns its keep.', 'Pick a ride, any ride. They all run, and they are all free to borrow.']],
        [1173, 440, 42, 'Take', 'an empanada \u00B7 Free', null, null, null, null, 'empcart'],
        [769, 872, 34, 'Look at', 'the big door', 'me', ['The big roller door. Drive out slow, the forecourt is right outside.', 'Sam\'s monster truck parks out front. She lets people sit in it. Sometimes.']]
      ] },
    gallery: { name: 'The Gallery', bg: 'room-gallery.webp', pw: 1024, ph: 572, ref: [1678, 937], inset: [36, 100, 36], dx: 512, exitW: 80, props: [], npcs: [],
      rects: [
        [0, 0, 1678, 470], [0, 0, 110, 937], [1568, 0, 110, 937],
        [0, 880, 760, 57], [918, 880, 760, 57],
        [205, 480, 200, 120], [200, 730, 200, 62], [1270, 730, 200, 62],
        [990, 455, 48, 100], [1285, 455, 48, 100], [405, 465, 55, 120], [1520, 650, 60, 150]
      ],
      spots: [
        [856, 548, 42, 'Look at', 'the E2 World mural', 'me', ['Everyone is welcome. That is the whole idea, painted big enough to read from the door.', 'Nine friends, one island, and room for whoever walks in next.']],
        [340, 640, 36, 'Look at', 'the old photos', 'me', ['Sepia streets, brave little airplanes, and a capitol that has seen things.', 'Half the town swears one of those pilots is Sam. She neither confirms nor denies.']],
        [607, 530, 34, 'Look at', 'the coast paintings', 'me', ['The coast north of the island, and the temple hill at golden hour.', 'Painted from the ferry. You can tell by the gentle tilt.']],
        [1192, 530, 34, 'Look at', 'the street paintings', 'me', ['A street in the old town, and the forest path behind the farm.', 'The forest one changes with the light. Come back at sunset.']],
        [1355, 520, 36, 'Look at', 'the sports photos', 'me', ['Soccer on the square, basketball by the gym, and one very committed skier.', 'The skier photo was taken exactly one second before the fall.']]
      ] },
    clothes: { name: 'Clothes Store', bg: 'room-clothes.webp', pw: 768, ph: 512, ref: [1536, 1024], inset: [36, 100, 36], dx: 384, exitW: 64, props: [], npcs: [],
      rects: [
        [0, 0, 1536, 105], [0, 0, 40, 1024], [1496, 0, 40, 1024],
        [0, 950, 660, 74], [876, 950, 660, 74],
        [60, 100, 540, 295], [960, 100, 420, 295], [1310, 80, 190, 320],
        [40, 300, 95, 470], [1401, 300, 95, 470],
        [615, 130, 330, 285],
        [290, 540, 320, 255], [925, 540, 320, 255],
        [40, 800, 115, 150], [1381, 800, 115, 150]
      ],
      spots: [
        [768, 478, 55, 'Pick', 'Clothes (Tailor)', 'Tailor', ['"Welcome to the Island Boutique! Pick any outfit you like \u2014 it\'s completely free!"'], null, null, 'clothes_all'],
        [330, 462, 50, 'Select', 'Mens Clothes', 'me', ['Browse the Mens Collection!'], null, null, 'clothes_boys'],
        [1150, 462, 50, 'Select', 'Womens Clothes', 'me', ['Browse the Womens Collection!'], null, null, 'clothes_girls'],
        [1400, 462, 45, 'Try on', 'Fitting Room Outfits', 'me', ['Step inside the mirror to try on any outfit!'], null, null, 'clothes_fitting'],
        [450, 838, 45, 'Pick', 'Display Clothes', 'me', ['Browse all outfits!'], null, null, 'clothes_all']
      ] },
    comedy: { name: 'Comedy Club', style: 'club', w: 18, h: 13, props: [['stageIn', 88, 34, 0], ['mic', 150, 40, 0], ['seat', 60, 100, 1], ['seat', 90, 100, 1], ['seat', 120, 100, 1], ['seat', 150, 100, 1], ['seat', 180, 100, 1], ['seat', 210, 100, 1], ['seat', 60, 136, 1], ['seat', 90, 136, 1], ['seat', 180, 136, 1], ['seat', 210, 136, 1], ['amp', 24, 40, 1], ['amp', 248, 40, 1]], npcs: [['marty', 40, 96, ['I am Marty. This is my club, and tonight the mic is yours.', 'Get up on that stage and tell them a joke!', 'I told my car a joke. It drove off. Typical.']]] },
    studio: { name: 'The Studio', style: 'studio', w: 24, h: 13, props: [['mixer', 168, 44, 1], ['piano', 40, 50, 1], ['drums', 290, 60, 1], ['amp', 250, 44, 1], ['amp', 340, 44, 1], ['couch', 60, 140, 1], ['plant', 20, 32, 1], ['plant', 350, 150, 1], ['rug', 168, 110, 0], ['mic', 150, 100, 0]], npcs: [['jah', 230, 110, ['One love. This room has the best sound on the island.', 'Sit down at the piano. Nobody is listening. Well, I am.']]] },
    /* painted rooms: bg is the picture, pw x ph its size in the game, ref its own size. inset = left, top, right wall. rects = solid things. spots as in SCENES */
    games: { name: '3D & Games', bg: 'room-games.webp', pw: 264, ph: 266, ref: [880, 887], inset: [52, 108, 52], props: [], npcs: [],
      rects: [[0, 772, 315, 115], [575, 772, 305, 115], [225, 95, 430, 110], [45, 150, 95, 345], [150, 265, 90, 210], [285, 235, 320, 215], [720, 150, 115, 145], [655, 290, 65, 130], [715, 290, 120, 205], [55, 90, 75, 85], [735, 90, 70, 85], [50, 525, 195, 180], [640, 545, 195, 160], [250, 715, 85, 60], [555, 715, 85, 60]],
      spots: [[445, 500, 40, 'Talk to', 'Harsh', 'Harsh', ['Welcome to 3D & Games. I build the worlds, you break them.', 'Beach day, every day. But the shop has air conditioning.', 'Nice hat? It never leaves my head.', 'Take a boat out from the Marina. Trust me.'], 'harsh', 'harsh'],
        [735, 730, 34, 'Play the', 'game console', 'me', ['One more round. Okay, one more. Okay, that was the last one.', 'New high score! Nobody saw it, but it happened.']]] },
    edit: { name: 'The Edit Suite', bg: 'room-edit.webp', pw: 317, ph: 180, ref: [1440, 816], inset: [30, 345, 0], props: [], npcs: [],
      rects: [[235, 345, 585, 315], [560, 560, 200, 170], [835, 520, 270, 170], [160, 300, 140, 100], [815, 300, 150, 90], [970, 300, 340, 125], [1310, 430, 130, 280], [1320, 330, 120, 110], [1140, 700, 300, 116], [0, 620, 165, 196]],
      spots: [[680, 650, 44, 'Talk to', 'the editor', 'Editor', ['Shh, rendering. The new E2 video drops tonight.', 'I cut the island down to ninety seconds. The dogs approved it.', 'Do not touch the timeline. Or the coffee.'], [590, 425, 190, 190]],
        [965, 650, 40, 'Pet the', 'dogs', 'Good dogs', ['Woof! The big one leans on your leg.', 'The little one wants the same. Then more.', 'Two tails, wagging in stereo.'], [835, 480, 150, 150], '', 'woof']] },
    library: { name: 'Starvard Library', style: 'library', w: 28, h: 16, dx: 224,
      props: [
        ['shelf', 22, 24, 1], ['shelf', 56, 24, 1, 1], ['shelf', 90, 24, 1], ['shelf', 124, 24, 1, 1],
        ['shelf', 294, 24, 1], ['shelf', 328, 24, 1, 1], ['shelf', 362, 24, 1], ['shelf', 396, 24, 1, 1],
        ['chalkboard', 196, 24, 1], ['lectern', 215, 68, 1], ['globe', 172, 64, 1],
        ['shelf', 26, 114, 1, 1], ['shelf', 60, 114, 1], ['shelf', 358, 114, 1], ['shelf', 392, 114, 1, 1],
        ['studyDesk', 112, 108, 1], ['studyDesk', 302, 108, 1, 1],
        ['studyDesk', 112, 168, 1, 1], ['studyDesk', 302, 168, 1],
        ['table', 209, 138, 1], ['rug', 200, 88, 0], ['rug', 200, 180, 0],
        ['plant', 20, 214, 1], ['plant', 414, 214, 1], ['chand', 148, 8, 0], ['chand', 272, 8, 0]
      ],
      npcs: [
        ['jesselle', 224, 86, ['Welcome to Starvard Library! Every story on E2 has a shelf here.', 'Check the lectern if you want the history of the island, or grab a desk with a green lamp.', 'Dinesh and Ruth are my best regulars.'], true],
        ['noah', 128, 138, ['Shh... actually, you do not have to whisper. Nobody here minds.', 'I am studying island meteorology. Mostly it says: sunny with a chance of monster trucks.']]
      ],
      spots: [
        [224, 92, 34, 'Read', "the Scholar's Lectern", 'me', ['"Founded on E2 Island to keep every story, map, and invention open to all."', 'Somebody scribbled in the margin: "And free coffee in the quad."']],
        [180, 88, 30, 'Spin', 'the Brass Globe', 'me', ['You spin the globe. It stops right between E2 Island and Euroville.']],
        [129, 132, 34, 'Study at', 'the reading desk', 'me', ["A warm green banker's lamp, an open ledger, and zero deadlines."]],
        [374, 58, 36, 'Browse', 'the rare books', 'me', ['"101 Uses for Tippy Pesos", "How to Land a Plane on Main Street", and "Chateau Architecture".']]
      ]
    },
    labs: { name: 'Starvard Labs', style: 'labs', w: 22, h: 14, dx: 176,
      props: [
        ['chalkboard', 148, 24, 1], ['labBench', 32, 40, 1], ['labBench', 276, 40, 1],
        ['labBench', 32, 118, 1], ['desk', 284, 118, 1, 1], ['table', 161, 112, 1],
        ['shelf', 24, 168, 1], ['shelf', 298, 168, 1, 1], ['rug', 152, 140, 0],
        ['plant', 96, 36, 1], ['plant', 242, 36, 1]
      ],
      npcs: [
        ['sub', 176, 92, ['Welcome to Starvard Labs! We prototype everything from ferry routes to solar lanterns.', "Check the chalkboard for today's island equations."], true]
      ],
      spots: [
        [176, 62, 38, 'Inspect', 'the Chalkboard', 'me', ['Chalk diagrams of E2 Express loops, ferry currents, and "v = fast".']],
        [54, 68, 34, 'Test', 'the Lab Bench', 'me', ["Oscilloscope humming, dual monitors glowing. The island's lighthouse beacon was tuned right here."]],
        [298, 144, 34, 'Check', 'the Dev Terminal', 'me', ['Clean code, zero warnings, and a sticky note that says "Ship it!"']]
      ]
    },
    vrlab: { name: 'Starvard VR Lab', style: 'studio', w: 20, h: 13, dx: 160,
      props: [
        ['tv', 78, 22, 0], ['vrPod', 44, 112, 1, 0], ['vrPod', 248, 112, 1, 1],
        ['couch', 144, 118, 1], ['desk', 24, 48, 1, 1], ['desk', 266, 48, 1],
        ['rug', 136, 148, 0], ['plant', 20, 168, 1], ['plant', 286, 168, 1]
      ],
      npcs: [
        ['timjuice', 160, 96, ['Welcome to the Starvard VR Lab! Step up to a VR pod to preview E2 in 3D.', 'You can also launch full VR mode anytime from the gold Enter VR button!'], true]
      ],
      spots: [
        [58, 142, 34, 'Try on', 'the VR Headset', 'me', ['Whoa! You can see Main Street, the mountains, and Euroville in full 3D scale.']],
        [262, 142, 34, 'Inspect', 'the Holo-Cube', 'me', ['A spinning cyan wireframe of E2 Island. Even the tiny train is chugging along.']]
      ]
    },
    dhaba: { name: 'Panjabi Dhaba', bg: 'room-dhaba.jpg', pw: 352, ph: 235, ref: [1024, 682], inset: [35, 120, 35], dx: 176, props: [], npcs: [['omar', 140, 180, ['I come here three times a week. The naan alone is worth it.', 'Pro tip: extra garlic naan. Always.']]],
      rects: [
        [0, 0, 80, 682], [944, 0, 80, 682],
        [240, 0, 540, 370], [80, 0, 200, 180], [740, 0, 204, 180],
        [130, 270, 180, 140], [165, 430, 180, 130], [165, 580, 180, 100],
        [710, 270, 180, 140], [680, 430, 180, 130], [680, 580, 180, 100],
        [0, 630, 390, 52], [634, 630, 390, 52]
      ],
      spots: [
        [512, 330, 45, 'Talk to', 'Chef Gurpreet', 'Chef Gurpreet', ['Sat Sri Akaal! Welcome to Panjabi Dhaba!', 'Everything here is made fresh with desi ghee and fragrant spices.', 'The Butter Chicken with garlic butter naan is our island specialty.', 'Grab any table you like!'], [475, 150, 75, 75]],
        [310, 310, 35, 'Read the', 'wall menu', 'me', ['-- Panjabi Dhaba Menu --', '* Butter Chicken', '* Paneer Masala', '* Chicken / Veg Biryani', '* Tandoori Roti', '* Sweet Lassi', 'All curries served with basmati rice!']],
        [650, 320, 35, 'Inspect the', 'sweets display', 'me', ['Fresh warm gulab jamun, golden motichoor ladoos, and crispy samosas.', 'Everything looks made to perfection.']],
        [240, 460, 30, 'Sit at the', 'corner table', 'me', ['A clean wooden table with red cushioned chairs and fresh flowers in a ceramic vase.', 'Perfect spot for a big meal.']]
      ]
    },
    kaintayo: { name: 'Kain Tayo', bg: 'room-kaintayo.jpg', pw: 352, ph: 235, ref: [1024, 682], inset: [35, 120, 35], dx: 176, props: [], npcs: [['liza', 140, 180, ['The adobo here tastes like home. I never miss a Friday.', 'Get the pancit canton too. Trust me.']]],
      rects: [
        [0, 0, 75, 682], [948, 0, 76, 682],
        [270, 0, 480, 330], [75, 0, 200, 180], [740, 0, 210, 180],   // counter rect ends at its painted front face (Dave, Nov 23 2026: let me walk up to the counter)
        [110, 235, 170, 95], [105, 370, 175, 95], [110, 510, 170, 95],
        [725, 235, 170, 95], [725, 370, 175, 95], [725, 510, 170, 95],
        [0, 625, 410, 57], [614, 625, 410, 57]
      ],
      spots: [
        [512, 340, 45, 'Talk to', 'Ate Maria', 'Ate Maria', ['Mabuhay! Welcome to Kain Tayo!', 'Everything is cooked fresh home-style! We have crispy Lumpia, savory Chicken Adobo, and hot Pancit Canton.', 'Make sure to get the garlic fried rice with your adobo!', 'Kain tayo! That means "Let us eat!" in Tagalog.'], [475, 90, 80, 80]],
        [380, 340, 36, 'Inspect the', 'hot food display', 'me', ['Golden crispy lumpia rolls, savory chicken adobo simmered with garlic and vinegar, pancit noodles, and fragrant garlic fried rice!', 'The aroma is mouthwatering!']],
        [180, 200, 38, 'Look at the', 'Jeepney poster', 'me', ['A colorful poster of a classic Philippine Jeepney with chrome headlights and yellow-blue paint.', '"King of the Road!"']],
        [830, 200, 38, 'Read the', 'wall menu', 'me', ['-- Kain Tayo Specials --', '* Chicken Adobo with Garlic Rice', '* Crispy Lumpia Shanghai', '* Pancit Canton Noodles', '* Sinangag (Garlic Fried Rice)', 'Served hot with calamansi and sweet chili sauce!']],
        [200, 500, 32, 'Sit at the', 'dining table', 'me', ['A clean table with a red-and-white checkered tablecloth and wooden condiment tray.', 'The perfect place to enjoy adobo and lumpia.']]
      ]
    },
    sky: { name: 'Sky Islands', style: 'sky', w: SKY.w, h: SKY.h, walk: SKY.walk, falls: SKY.falls, noExit: true, dx: 624, dy: 520, px: 624, py: 472, bx: 1136, by: 328, lx: 1152, ly: 772, sx: 248, sy: 220, exitW: 0, in: [0, 0, 0],
      doors: [[960, 'skycastle', 165]],
      spots: [
        [960, 172, 48, 'Enter the', 'Sky Castle', 'me', ['The grand gates of the Sky Castle stand before you. An ancient royal energy hums within.'], null, null, 'enter_skycastle']
      ],
      props: [
        ['picnicTree', 1170, 168, 1, 0],
        ['picnicTree', 1408, 156, 1, 1],
        ['lamp', 1248, 198, 1],
        ['lamp', 1368, 194, 1],
        ['lanterns', 1244, 186, 0],
        ['umbrella', 1360, 248, 1],
        ['picnicTable', 1268, 292, 1],
        ['picnicTable', 1268, 372, 1],
        ['picnicBlanket', 1176, 248, 0, 0],
        ['picnicBlanket', 1348, 244, 0, 1],
        ['picnicBlanket', 1172, 368, 0, 2],
        ['picnicBlanket', 1356, 376, 0, 3],
        ['picnicBasket', 1208, 258, 0],
        ['picnicBasket', 1378, 254, 0],
        ['picnicBasket', 1200, 378, 0],
        ['picnicBasket', 1386, 386, 0],
        ['picnicFood', 1190, 268, 0, 0],
        ['picnicFood', 1220, 276, 0, 2],
        ['picnicFood', 1360, 262, 0, 1],
        ['picnicFood', 1388, 272, 0, 0],
        ['picnicFood', 1186, 388, 0, 1],
        ['picnicFood', 1216, 396, 0, 0],
        ['picnicFood', 1368, 390, 0, 2],
        ['picnicFood', 1396, 400, 0, 1],
        ['flowers', 1148, 280, 0],
        ['flowers', 1140, 400, 0],
        ['flowers', 1420, 268, 0],
        ['flowers', 1418, 400, 0],
        ['flowers', 1288, 200, 0],
        ['flowers', 1300, 430, 0],
        ['bush', 1144, 318, 1, 1],
        ['bush', 1156, 428, 1, 0],
        ['bush', 1420, 300, 1, 0],
        ['bush', 1424, 420, 1, 1],
        ['bush', 1220, 198, 1, 0],
        ['bush', 1380, 198, 1, 1],
        ['cloudHome', 208, 148, 1],
        ['rainbow', 586, 108, 0],
        ['pineTree', 650, 100, 1, 0],
        ['skyCastle', 860, 20, 1],
        ['pineTree', 150, 430, 1, 1],
        ['bench', 230, 500, 1],
        ['picnicTree', 1040, 480, 1, 1],
        ['bench', 970, 530, 1],
        ['pineTree', 290, 720, 1, 0],
        ['bench', 370, 790, 1],
        ['chime', 808, 736, 1],
        ['bench', 830, 770, 1],
        ['skyGarden', 412, 300, 0],
        ['skyPond', 788, 300, 1],
        ['picket', 788, 332, 0],
        ['picket', 820, 334, 0],
        ['bench', 800, 348, 1],
        ['picnicTree', 848, 280, 1, 0],
        ['skyWell', 608, 692, 1],
        ['bench', 636, 724, 1],
        ['kite', 116, 700, 0, 0],
        ['kite', 140, 710, 0, 1],
        ['bench', 120, 740, 1],
        ['lookoutScope', 1136, 732, 1],
        ['bench', 1110, 790, 1],
        ['pineTree', 1188, 740, 1, 1]
      ],
      npcs: [
        ['henri', 192, 496, ['The colors up here are perfect. I could stay all day.', 'Look down and the whole island is a mood board.'], true],
        ['jen', 1008, 544, ['I came up for the view. My back still has opinions.', 'Do not ask me to jog the cloud bridges.'], true],
        ['ray', 336, 784, ['Forty years watching the sea. The sky is a nice change.', 'Sit a while. The falls are good company.'], true]
      ],
      spots: []
    },
  };

  const TOWNSFOLK = [
    { id: 'marco', name: 'Marco', home: [740, 1245], street: [650, 1230], look: { skin: '#c68863', hair: '#2a1c12', shirt: '#d94f30', pants: '#33526e' }, job: 'I am a Main Street greeter. I walk this street all day, wave at everybody, and help anyone who looks lost.', fact: 'I live right here on Main Street, in the middle of everything. Best street on the island.', lines: ['Beautiful day for a walk down Main Street.', 'I wave at everybody on this street. It is my whole thing.'] },
    { id: 'jishal', name: 'Jishal', home: [529, 1481], street: [489, 649], look: { skin: '#b07a4e', hair: '#17130f', shirt: '#191a20', pants: '#191a20' }, job: 'I am new here. I asked Sam if I could be in E2 World and she said yes, so here I am, suit and all.', fact: 'I hang around the Garage most days. I like vehicles, and I dress like I am about to close a deal on one.', lines: ['Hi, I am Jishal. Yes, the suit is everyday wear.', 'Have you seen the Garage yet? The go-karts are my favorite.', 'Sam put me in the world. Best day ever, honestly.'] },
    { id: 'priya', name: 'Priya', home: [1000, 1245], street: [780, 1580], look: { skin: '#8a5a34', hair: '#120d0b', shirt: '#7a3fa0', pants: '#26324a' }, job: 'I am a food scout. I taste everything on the island and tell people what is worth the walk. Raj\'s tacos are winning.', fact: 'I live over on Main Street. I moved here for the food and stayed for the people.', lines: ['Have you tried the tacos from Raj\'s truck yet? So good.', 'I love this street. There is always somebody to say hi to.'] },
    { id: 'tomas', name: 'Tomas', home: [1460, 1250], street: [1180, 1980], look: { skin: '#e8b48c', hair: '#6b4423', shirt: '#2e7d4f', pants: '#5a4632' }, job: 'I keep the street looking good. Sweeping, planting, fixing the little things before anyone notices.', fact: 'Main Street is home. I know every corner of it.', lines: ['Main Street is my favorite loop on the whole island.', 'Good people everywhere you look here.'] },
    { id: 'ana', name: 'Ana', home: [1925, 1245], street: [1740, 2680], look: { skin: '#f0c8a0', hair: '#b5522a', shirt: '#e8b93b', pants: '#7a2e3a' }, job: 'I point newcomers to the good stuff: the garden, the radio, the beach. A one woman welcome stand.', fact: 'I live on Main Street, close to the Chateau. Fancy neighbors, friendly street.', lines: ['This island is the friendliest place I have ever lived.', 'If you are new, just start saying hello. It works.'] },

    { id: 'leo', name: 'Leo', home: [2080, 1245], street: [1780, 2580], look: { skin: '#6e4525', hair: '#0e0e12', shirt: '#2b5ea7', pants: '#d8d2c4' }, job: 'I am an errand runner. If it needs carrying across the island, I carry it. G Love\'s records, mostly.', fact: 'I live right on Main Street. You will see me out here most of the day.', lines: ['If you see G Love at the radio station, tell him Leo says hi.', 'I walk, I wave, I snack. That is the whole plan.'] },
    { id: 'mia', name: 'Mia', home: [2360, 1300], street: [2080, 2880], look: { skin: '#ffd9b3', hair: '#e3c565', shirt: '#e56aa0', pants: '#3c5a78' }, job: 'I am the island\'s hello counter. I keep track of greetings. It is a very serious job.', fact: 'Main Street, born and raised. Well, moved here, and raised my hello count.', lines: ['I am collecting hellos today. You are number twelve!', 'Say hi to four of us and you are officially friendly. Island rules.'] },
    { id: 'ken', name: 'Ken', home: [2640, 1250], street: [2380, 3130], look: { skin: '#d9a066', hair: '#3a3a40', shirt: '#4a4e57', pants: '#22242c' }, job: 'I am a dog walker without a dog. I just walk. People join me, we talk, that is the job.', fact: 'I live on Main Street, down near the grocery. Quiet end, good people.', lines: ['Nice day to be outside, right?', 'I have walked this street a thousand times. Never gets old.'] },
    { id: 'rosa', name: 'Rosa', home: [2720, 1305], street: [2480, 3230], look: { skin: '#a0663a', hair: '#571f14', shirt: '#c22f4e', pants: '#efe6d0' }, job: 'I tend the flowers along Main Street. If a planter looks happy, that was me.', fact: 'I live on Main Street by the garden side. Everything smells good there.', lines: ['The garden by the radio station smells amazing today.', 'Main Street mornings are my favorite thing.'] },
    { id: 'eli', name: 'Eli', home: [3000, 1255], street: [2730, 3430], look: { skin: '#8a5a34', hair: '#d8d8dc', shirt: '#3f8f8a', pants: '#4a3626' }, job: 'I am retired, mostly. Now I walk Main Street every morning and make sure everybody starts the day with a hello.', fact: 'Main Street is home. Been here longer than most of these buildings.', lines: ['I walk this street every morning. Best habit I ever made.', 'Slow down and say hello. That is the secret here.'] },
    { id: 'june', name: 'June', home: [3260, 1300], street: [2930, 3480], look: { skin: '#f0c4a0', hair: '#7a4a21', shirt: '#5b8c3e', pants: '#8a3324' }, job: 'I welcome people at the east end of Main Street. First hellos are my specialty.', fact: 'I live at the east end of Main Street, near the radio station. You can hear G Love from my porch.', lines: ['Welcome to Main Street! We are glad you are here.', 'Everybody knows everybody by the second walk. Just watch.'] },
    /* V0.72 (Dave, Nov 24 2026): the friendly wave. Fifteen more walkers so the island feels lived in,
       plus two drivers (nadia, yusuf) whose entries carry a drive route instead of a walk. */
    { id: 'pete', name: 'Pete', home: [598, 1245], street: [1148, 1450], look: { skin: '#e8b48c', hair: '#4a2f1d', shirt: '#38618c', pants: '#2e2a26' }, job: 'I fix bikes and buggies at the west end of Main Street. If it has wheels, I can get it rolling again.', fact: 'I live at the west end of Main Street, close to the Welcome Center.', lines: ['If your buggy ever gives up, come find Pete.', 'West end is the best end. Do not tell June I said that.'] },
    { id: 'sofia', name: 'Sofia', home: [898, 1470], street: [1448, 1500], look: { skin: '#d9a066', hair: '#1d1410', shirt: '#b03a5b', pants: '#efe6d0' }, job: 'I run the little flower stand on Second Street. Well, it is a bucket of flowers, but I run it like a shop.', fact: 'Second Street is my home. I know which doorsteps get the morning sun.', lines: ['Second Street flowers today. Smell one, it is free.', 'Buenas! This street is small but it is all heart.'] },
    { id: 'ben', name: 'Ben', home: [1748, 1245], street: [2248, 2400], look: { skin: '#8a5a34', hair: '#0e0e12', shirt: '#707a88', pants: '#33526e' }, job: 'I deliver packages up and down Main Street. The uniform is just whatever I put on, but the service is real.', fact: 'I live mid Main Street. Everything is a short walk from my door, which is good, because walking is the job.', lines: ['Package for somebody, somewhere, always.', 'Main Street tip: the empanada cart. You are welcome.'] },
    { id: 'lucia', name: 'Lucia', home: [2198, 1470], street: [2748, 2700], look: { skin: '#c68863', hair: '#241118', shirt: '#e07b39', pants: '#26324a' }, job: 'I teach the island kids to swim at the beach, and I walk Second Street every day between lessons.', fact: 'I live on Second Street by the gallery. Art on the walls, art in the street.', lines: ['The Gallery has new pictures up. Go look!', 'If you can float, you can swim. I will teach you.'] },
    { id: 'grace', name: 'Grace', home: [2748, 1245], street: [3348, 3400], look: { skin: '#ffd9b3', hair: '#8a3324', shirt: '#4a7a5c', pants: '#d8d2c4' }, job: 'I keep the books for half the shops on Main Street, and I stretch my legs out here between ledgers.', fact: 'East Main Street, near the cinema. Movie nights are my weakness.', lines: ['Numbers all morning, sunshine all afternoon. Balance.', 'Have you seen what is playing at the Cinema?'] },
    { id: 'hugo', name: 'Hugo', home: [3048, 1470], street: [3198, 3500], look: { skin: '#a0663a', hair: '#17130f', shirt: '#2b5ea7', pants: '#5a4632' }, job: 'I am the night watchman for the east shops, so I walk Second Street like I own it. Politely.', fact: 'I live on Second Street near the Orange Store. Quiet street, good people.', lines: ['All quiet on Second Street. Just how I like it.', 'I walk so the shops can sleep.'] },
    { id: 'ivy', name: 'Ivy', home: [1298, 1520], street: [1298, 2450], look: { skin: '#f0c8a0', hair: '#b5522a', shirt: '#7a3fa0', pants: '#3c5a78' }, job: 'I sketch people in Peaceful Park. Sit still for two minutes and you get a portrait, free.', fact: 'The park is my studio. Best light on the island, no rent.', lines: ['Hold still, the light is perfect right now.', 'Everyone in this park ends up in my sketchbook.'] },
    { id: 'carlos', name: 'Carlos', home: [598, 1700], street: [598, 1750], look: { skin: '#c68863', hair: '#2a1c12', shirt: '#c22f4e', pants: '#33526e' }, job: 'I work the E2 Farm fields. Tractors, hay, and the best sunrises anywhere.', fact: 'I live out by the farm. Bessie the cow is my neighbor and my alarm clock.', lines: ['The field pays fair if you mow it neat.', 'Farm mornings beat everything. Even I admit it, and I am tired.'] },
    { id: 'dana', name: 'Dana', home: [1698, 2200], street: [2248, 2000], look: { skin: '#6e4525', hair: '#120d0b', shirt: '#e8b93b', pants: '#7a2e3a' }, job: 'I walk the beach every day and pick up anything the tide leaves behind. Treasures, mostly. Some trash.', fact: 'I live down by the beach. Sand in everything I own, and I would not change it.', lines: ['The tide brought in something shiny today. It always does.', 'Beach rule: if you find a shell, you have to show somebody.'] },
    { id: 'felix', name: 'Felix', home: [2548, 2090], street: [2548, 3700], look: { skin: '#e8b48c', hair: '#6b4423', shirt: '#4a4e57', pants: '#22242c' }, job: 'I set up chairs at the Amphitheater before shows and sweep confetti after. Glamorous, I know.', fact: 'I live near the Amphitheater. Every show night sounds like it is in my kitchen.', lines: ['Show nights are the best nights on this island.', 'Sit anywhere. Every seat hears Sally just fine.'] },
    { id: 'maria', name: 'Maria', home: [3398, 1610], street: [3398, 4550], look: { skin: '#d9a066', hair: '#571f14', shirt: '#2e7d4f', pants: '#efe6d0' }, job: 'I walk out to Peaceful Lookout most days. The sea air fixes almost everything.', fact: 'I live on the east shore path. The lighthouse light sweeps my window at night.', lines: ['The lookout is worth every step. Go see it.', 'Buenas! The sea is showing off today.'] },
    { id: 'ruth', name: 'Ruth', home: [1618, 792], street: [1618, 2750], look: { skin: '#f0c4a0', hair: '#d8d8dc', shirt: '#5b8c3e', pants: '#4a3626' }, job: 'I study at Starvard and walk the grounds between classes. Learning keeps you young, ask me how I know.', fact: 'I live by the university. My window faces the library, which explains a lot about me.', lines: ['Starvard classes are free. Free! Tell everyone.', 'I am on my third course. Or is it my fourth?'] },
    { id: 'emre', name: 'Emre', home: [2468, 1010], street: [2468, 3620], look: { skin: '#b07a4e', hair: '#17130f', shirt: '#3f8f8a', pants: '#5a4632' }, job: 'I fish the west shore of Crystal Lake. The fish are smart here. So far they are winning.', fact: 'I live by the lake path. Quiet water, loud birds.', lines: ['The lake fish have seen every lure I own.', 'Best thinking happens by still water.'] },
    { id: 'tessa', name: 'Tessa', home: [1740, 2330], street: [2148, 2600], look: { skin: '#ffd9b3', hair: '#e3c565', shirt: '#38618c', pants: '#8a3324' }, job: 'I help down at the E2 Marina. Ropes, docks, and pointing at boats like I know things.', fact: 'I live by the marina. The speedboats are my favorite neighbors, even the loud one.', lines: ['Boats go west to the little resort island. No fare, just hop in.', 'Marina rule: wave at every boat. They wave back.'] },
    { id: 'walt', name: 'Walt', home: [1955, 1888], street: [1955, 3107], look: { skin: '#8a5a34', hair: '#3a3a40', shirt: '#d94f30', pants: '#26324a' }, job: 'I hang around the Studio and carry cables for the band. Roadie work, island edition.', fact: 'I live near the Studio. If music is playing, I am probably nearby holding a cable.', lines: ['The Studio is where the songs come from. Go peek in.', 'I have carried this cable across the whole island. Twice.'] },
    { id: 'nadia', name: 'Nadia', home: [408, 1282], street: [408, 1560], look: { skin: '#a0663a', hair: '#120d0b', shirt: '#e56aa0', pants: '#33526e' }, job: 'I drive the little Tugboat Mini up and down Main Street all day. Island taxi, no meter, just wave me down in your heart.', fact: 'That is me in the Mini on Main Street. I have done this loop so many times the car steers itself. Almost.', lines: ['That is me driving the Mini on Main Street!', 'Main Street loop, all day, every day. Best route anywhere.'], drive: { car: 'Tugboat Mini', y: 1282, x0: 408, x1: 3328, speed: 58, s: 900 } },
    { id: 'yusuf', name: 'Yusuf', home: [898, 1500], street: [898, 2050], look: { skin: '#6e4525', hair: '#0e0e12', shirt: '#2e7d4f', pants: '#2e2a26' }, job: 'I drive the City Cruiser along Second Street. Slow, steady, and I wave at every single person.', fact: 'That is me in the Cruiser on Second Street. I know every bump on that road by name.', lines: ['That is me driving the Cruiser on Second Street!', 'Second Street loop. Slow and steady, that is my whole style.'], drive: { car: 'City Cruiser', y: 1500, x0: 898, x1: 3128, speed: 50, s: 300 } }
  ];

  /* ---- West ocean extension (Dave, Nov 23 2026: "grow the ocean 15% west, full size SW") ----
     The world grew 576 px (36 tiles) of new ocean on its west edge, and map.json grew with it.
     Every position defined above is in the OLD layout, so shift them all +1152 here, in one
     place, instead of editing hundreds of literals. The Resort Island below is defined in the
     NEW layout (it sits in the added ocean), so it is pushed after the shift, unshifted. */
  const OX = 1152;
  for (const b of BUILDINGS) b.x += OX;
  for (const d of DECALS) d.x += OX;
  for (const r of WALKABLE) r.x += OX;
  for (const w of WALLS) w[0] += OX;
  for (const p of PROPS) p[1] += OX;
  for (const v of VEHICLES) if (!v[6]) v[4] += OX; // entries with a home room keep room-local coords
  for (const p of PLACES) p[2] += OX;
  for (const id in CREW) CREW[id].home[0] += OX;
  for (const c of CRITTERS) if (!c.room) c.home[0] += OX; // entries with a home room keep room-local coords (the office llama was shifted out of La Oficina by this line)
  for (const s of SCENES) s.x += OX;
  for (const t of TOWNSFOLK) { t.home[0] += OX; t.street[0] += OX; t.street[1] += OX; if (t.drive) { t.drive.x0 += OX; t.drive.x1 += OX; } }
  for (const s of STOPS) s[1] += OX;
  SCENES.push(
    /* Resort Island (Dave, Nov 23 2026): his painted resort island in the bottom-left of the map, reached by boat.
       The scene rect is the painting; game.js setup() shapes the tiles to the painted landmass, keeps the pool as
       swimmable LAKE. It sits in open ocean west of the mainland (the ocean grew west twice, Nov 23 2026), reached by open water. */
    { id: 'resort', img: 'island.webp', x: 40, y: 1960, w: 840, h: 560, ref: [1536, 1024],
      mask: 'AAAAAAAAAAAA4fOAAAAB1//9gAAAH////kAAB/////4AAB/////wAAP/////+AB//////8AD//////4AP//////+A///////8D///////4P///////4P///////w////////z////////n////////v///////+P///////8P///////w////////B///////+B///////4D///////AB//////+AB//////4AD//////AAA/////AAAAP///gAAAAB//gAAAAAAH/AAAAAAAL6AAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      solids: [[514, 108, 422, 262], [192, 558, 138, 138], [498, 558, 148, 138], [1251, 374, 148, 138]],
      doors: [[725, 378, 'resortvilla', 'Resort Villa'], [261, 704, 'resortcab1', 'Driftwood Cabin'], [572, 704, 'resortcab2', 'Lagoon Cabin'], [1325, 520, 'resortcab3', 'Rattan Cabin']], // Dave, Nov 30 2026: interiors for the villa and the three cabins
      spots: [
        [783, 425, 46, 'Dip in', 'the pool', 'me', ['Cool, clear, and exactly the right temperature.', 'The villa pool. Cannonballs are technically allowed.']],
        [1024, 642, 40, 'Lounge by', 'the villa', 'me', ['Two chairs, two umbrellas, zero meetings.', 'This is the quiet end of the island.']],
        [1010, 790, 42, 'Sit on', 'the beach', 'me', ['Striped chairs under a striped umbrella.', 'The sand here is the softest on either island.']],
        [745, 950, 40, 'Stand on', 'the dock', 'me', ['The resort dock. Boats from the marina tie up right here.', 'Salt air and nowhere to be.']],
      ] }
  );
  WALKABLE.push({ x: 427, y: 2400, w: 42, h: 125 }); // the Resort Island dock: its tiles stay open water for boats, the rect is what lets you stand on the painted planks
  PLACES.push(['resort', 'Resort Island', 460, 2240, 200]);

  const SPOTS = [
    { x: 2302, y: 905, r: 50, label: 'Play', what: 'E2 Dirtbike Ride', name: null, lines: null, li: 0, room: null, snd: 'dirtbike' },
    { x: 2730, y: 2015, r: 55, label: 'Play', what: 'Monster Truck Alley', name: null, lines: null, li: 0, room: null, snd: 'monstertruck' },
    { x: 2715, y: 2341, r: 55, label: 'Play', what: 'Monster Truck Alley', name: null, lines: null, li: 0, room: null, snd: 'monstertruck' },
    { x: 2804, y: 812, r: 36, label: 'Admire', what: "the Founder's Statue", name: 'me', lines: ['"To every builder, dreamer, and traveler who calls E2 Island home."', 'The bronze plaque gleams in the campus sun.'], li: 0, room: null },
    { x: 2762, y: 1012, r: 36, label: 'Read', what: 'the Starvard Campus Map', name: 'me', lines: ['Starvard University: Library (North), Labs (NW), VR Lab (NE), Humanities & Science Halls (Quad).', 'Classes are free and the library never closes!'], li: 0, room: null },
    { x: 3064, y: 440, r: 55, label: 'Go', what: 'Skiing', name: null, lines: null, li: 0, room: null, snd: 'ski_open' },
    { x: 2244, y: 1920, r: 42, label: 'Shoot', what: 'Free Throws', name: null, lines: null, li: 0, room: null, snd: 'hoops' } /* live coords: SPOTS are not shifted by the OX pass; the bcourt decal (1008,1888 authored) sits at 2160 live */
  ];
  return { SCENES, CRITTERS, BUILDINGS, DECALS, WALKABLE, WALLS, PROPS, VEHICLES, PLACES, CREW, TOWNSFOLK, ROOMS, SPOTS, STOPS, JOKES, START: [1600, 1252] /* West Dock step-off: fresh players land at the dock end of Main Street where Sam greets them (Dave, Dec 5 2026) */, PORTAL: [1960, 868] };

})();

