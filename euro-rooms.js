// Shop layouts share the outdoor atlas and the normal room collision / action system.
window.E2EuroRooms = (() => {
  const palettes = {
    station:['#16434a','#347776','#be6937','#f8ca74'],
    coast:['#254266','#468ca1','#ce7650','#ffe3a6'],
    alpine:['#422f31','#965744','#365d50','#ffcf79'],
    paris:['#4a3344','#a55662','#346466','#f9ce92'],
    orchard:['#3d304f','#786598','#405941','#fce5ab'],
    piazza:['#673633','#be6445','#35634d','#ffdc93']
  };
  function create(rooms,id,name,subject,message,cafe,x,y) {
    const key='inside-'+id, shop=id.replace(/^euro-(shop-)?/,'');
    const is=re=>re.test(shop);
    const district=shop==='station'?'station':is(/fondue|ski|chocolate/)?'alpine':
      is(/venice|masks|glass|harbour|lakeside|souvenir|taverna/)?'coast':
      is(/lavender|winery/)?'orchard':is(/librairie|boutique|boulangerie|crepe|paris/)?'paris':'piazza';
    const kind=shop==='station'?'station':shop==='harbour-inn'?'inn':shop==='librairie'?'books':
      is(/glass|masks|venice|souvenir|boutique|ski/)?'studio':
      is(/bakery|boulangerie|mercado|market|cheese|lavender|chocolate|gelateria/)?'market':
      is(/pub|winery|beergarden/)?'cellar':(cafe || is(/pizzeria|lakeside|currywurst/))?'cafe':'market';
    const props=[], spots=[];
    const put=(type,x,y,solid=1)=>props.push([type,x,y,solid]);
    const action=(x,y,verb,what,...lines)=>spots.push([x,y,30,verb,what,'me',lines]);
    const euro={district,kind,shop,x,y};
    rooms[key]={name,style:'euro',euro,w:22,h:14,dx:176,props,npcs:[],spots};
    put('plant',15,47); put('plant',322,47);
    put('plant',16,177); put('plant',320,177);
    if (kind==='station') {
      for (const x of [54,256]) for (const y of [94,151]) put('bench',x,y);
      put('globe',110,54); put('lectern',167,58);
      action(176,94,'Read',subject,message);
      action(118,88,'Spin','the globe','The brass pointer lands on the snowy pass above Alpine Village.');
      action(72,178,'Check','the lost property bench','A red mitten, a ferry ticket and a tiny model windmill.');
    } else if (kind==='inn') {
      for(const x of [48,87,245,284]) { put('bed',x,66); put('rug',x-9,101,0); }
      put('couch',52,158); put('table',254,158); put('lectern',167,63);
      action(176,101,'Read',subject,message);
      action(62,110,'Rest by','the harbour window','A ferry horn sounds across the bay.');
      action(269,187,'Read','the postcard','“Wish you were here. The tulips are out by the mills!”');
    } else if (kind==='books') {
      for(const x of [37,68,254,285]) for (const y of [44,109]) put('shelf',x,y);
      put('studyDesk',106,156); put('studyDesk',212,156); put('globe',114,56);
      put('lectern',167,62);
      action(176,102,'Read',subject,message);
      action(66,154,'Browse','the travel shelf','The folded map shows the beach road running east from Barcelona to Rome.');
      action(269,154,'Open','the illustrated atlas','A tiny lighthouse marks the island southeast of Venice.');
    } else if (kind==='cafe' || kind==='cellar') {
      for(const x of [53,269]) for(const y of (kind==='cellar'?[142]:[83,151])) {
        put('seat',x+8,y-14); put('table',x,y); put('seat',x+8,y+22);
      }
      for(const x of [128,176]) put('counter',x,58);
      if(kind==='cellar') { put('piano',34,61); put('couch',269,71); }
      action(176,90,'Read',subject,message);
      action(66,183,kind==='cellar'?'Listen by':'Look at','the corner table',
        kind==='cellar'?'The piano player has left a waltz open on the stand.':'A hand-drawn route to the nearest train platform is tucked under the saucer.');
      action(284,182,'Try','the house special',specials[shop] || 'Warm bread, olive oil and a pinch of sea salt.');
    } else {
      for(const x of [47,257]) put('counter',x,79);
      if(kind==='studio') {
        put('statue',53,135); put('counter',246,145); put('plant',301,135);
      } else {
        for(const x of [47,257]) put('counter',x,144);
      }
      put('lectern',167,64);
      action(176,102,'Read',subject,message);
      action(71,112,'Inspect','the display',specials[shop] || 'A postcard shows the village before the railway arrived.');
      action(279,177,'Examine',kind==='studio'?'the workbench':'the delivery note',
        kind==='studio'?'The maker stamps each piece with a little eight-pointed star.':'The morning delivery arrived on the first Euro Express.');
    }
    action(32,99,'Open','the island map','Find your next stop.');
    spots[spots.length-1][9]='euro_atlas';
    return key;
  }
  const specials={
    glass:'Turn the cobalt vase and a gold spiral appears in the glass.',
    masks:'A feathered carnival mask glitters in the light.',venice:'A model gondola rocks in its little glass canal.',
    souvenir:'A tiny marble temple fits in the palm of your hand.',boutique:'The silk scarf is printed with the Paris skyline.',
    ski:'The carved wooden skis have fresh wax on their edges.',lavender:'The sachet smells like the purple fields outside.',
    cheese:'A wheel of golden cheese is stamped with a windmill.',chocolate:'Inside the box, every chocolate is shaped like an Alpine peak.',
    gelateria:'Pistachio, lemon and wild strawberry, all in one cone.',pizzeria:'A thin crust crackles under basil and fresh tomato.',
    fondue:'A ribbon of melted cheese stretches all the way back to the pot.',crepe:'Sugar and lemon melt together on the warm crêpe.',
    boulangerie:'The croissant flakes apart in dozens of buttery layers.','bakery-de':'A tray of salted pretzels is cooling by the window.',
    taverna:'Lemon, oregano and a little sea salt.',tapas:'Smoked paprika and crisp potatoes, served in a little clay dish.',
    'harbour-market':'Fishing boats bring in silvery sardines before sunrise.',mercado:'A pyramid of oranges fills the stall with citrus scent.'
  };

  function backdrop(room) {
    const canvas=document.createElement('canvas');
    canvas.width=352; canvas.height=224;
    const g=canvas.getContext('2d');
    const {district,kind,shop}=room.euro;
    const [dark,wall,accent,gold]=palettes[district];
    const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    const frame=(x,y,w,h,fill)=>{
      box(x,y,w,h,'#352331');box(x+1,y+1,w-2,h-2,gold);box(x+2,y+2,w-4,h-4,fill);
    };
    const stone=['coast','piazza'].includes(district);
    const board=stone?['#c19371','#edc59a','#f4d6af']:['#74432f','#b5774e','#bf8054'];
    box(0,0,352,224,board[0]);
    for(let y=46;y<224;y+=stone?12:7) for(let x=stone?0:-(y%2)*16;x<352;x+=stone?16:32) {
      const w=stone?16:32;
      box(x,y,w-1,stone?11:6,board[1+((x/w+y)%3===0?1:0)]);
      box(x,y,w-1,1,'#fff6d42e');
      if(!stone) box(x+6,y+4,11,1,'#55261720');
    }
    box(0,0,352,46,wall);
    for(let x=0;x<352;x+=8) box(x,0,1,43,'#00000017');
    for(const y of [0,39]) {box(0,y,352,7,dark);box(0,y+2,352,1,gold);}
    box(0,46,352,6,'#2f19352b');
    for(const x of [0,344]) {box(x,0,8,224,dark);box(x+2,2,1,220,gold);}
    for(const x of [40,250]) {
      frame(x,5,62,37,dark);
      box(x+3,8,56,30,'#85d4f0');
      box(x+3,19,56,18,'#ffdeb1');
      for(let i=0;i<56;i++) {
        const h=4+Math.floor(9*Math.abs(Math.sin((x+i)/11)));
        box(x+3+i,34-h,1,h,district==='alpine'?'#637fac':'#6d9567');
        if(district==='alpine') box(x+3+i,34-h,1,4,'#fff8ed');
      }
      if(district==='coast') box(x+3,29,56,9,'#2498ae');
      for(let i=0;i<4;i++) {
        const a=x+6+i*13,b=22+i%3*3;
        box(a,b,10,34-b,'#ffedc1');box(a-1,b,12,2,accent);
        box(a+1,b-2,8,2,accent);box(a+3,b+4,3,4,dark);
      }
      for(const a of [x+19,x+40]) box(a,7,2,32,dark);
      box(x+2,17,58,2,dark);box(x-2,39,66,3,gold);
      for(const a of [x-4,x+57]) {box(a,5,9,32,accent);box(a+2,7,2,28,'#ffffff33');box(a,25,9,3,gold);}
    }
    frame(111,6,130,33,dark);
    g.textAlign='center'; g.fillStyle='#fff4d3';g.font='bold 11px Georgia';
    g.fillText(room.name,176,22,118);
    const subtitle=({station:'EURO EXPRESS',coast:'WATERFRONT',alpine:'SWISS ALPS',piazza:'MARKET SQUARE',orchard:'VINEYARD ROAD',paris:'PARIS'})[district];
    E2Art.text(g,subtitle,176-Math.floor(E2Art.textW(subtitle)/2),26,gold);
    for(const x of [17,327]) {
      box(x+3,0,2,18,dark);frame(x-2,16,12,14,'#fff4b0');
      box(x,30,8,3,dark);
    }
    // Inlaid runner leads back to the front door.
    frame(145,115,62,109,accent);
    for(let i=0;i<10;i++) for(const x of [149,199]) box(x,120+i*10,4,4,gold);
    for(const y of [142,184]) for(let k=-8;k<=8;k++) {
      const d=8-Math.abs(k);box(176-d,y+k,2*d+1,1,gold);
      if(d>2) box(178-d,y+k,2*d-3,1,dark);
    }
    frame(10,84,22,28,'#f6da98');
    box(14,89,14,15,'#5daec6');box(16,91,9,9,'#7ea447');box(22,95,4,4,'#ad3335');
    if(['market','studio','cellar'].includes(kind)) {
      const colors=shop==='lavender'?['#8762b2','#b58aca','#785299']:
        /glass|venice/.test(shop)?['#48d9cf','#4d91cc','#e79a50']:
        /cheese|bakery|boulangerie/.test(shop)?['#e6993e','#f9cb71','#e87b2b']:['#e75c49','#f0c955','#6fbd85'];
      for(const x of [45,254]) {
        frame(x,47,53,26,dark);
        for(let j=0;j<2;j++) for(let i=0;i<5;i++) {
          const a=x+5+9*i,b=53+j*11;
          box(a,b,6,6,colors[(i+j)%3]);box(a+1,b,1,4,'#fff8cf');
          if(kind!=='market') box(a+2,b-3,2,3,gold);
          box(a-2,b+6,10,1,gold);
        }
      }
    }
    // Keep the centre aisle clear while giving each display its own silhouette.
    if(kind==='studio') {
      for (const [i,c] of ['#3faad2','#ee985d','#5cae8b'].entries()) {
        const x=255+i*12;
        if(shop==='ski') {
          box(x,119,3,28,c);box(x+1,117,3,4,c);box(x,137,3,2,gold);
        } else if(shop==='masks' || shop==='boutique') {
          box(x-2,136,10,6,c);box(x,141,6,3,c);
          box(x,138,2,2,dark);box(x+4,138,2,2,dark);box(x+2,143,2,4,gold);
        } else {
          box(x+1,130,4,8,c);box(x,130,6,2,gold);
          box(x-1,137,8,8,c);box(x,138,2,5,'#bcf8ff');box(x,145,6,2,dark);
        }
      }
    }
    if(kind==='station') {
      for(const x of [58,274]) {
        frame(x,54,20,19,dark);
        box(x+9,57,2,8,gold);box(x+10,63,5,2,gold);
        box(x+9,69,2,1,gold);
      }
    }
    return canvas;
  }
  function draw(g,room,cam) {
    room.euro.canvas ||= backdrop(room);
    g.drawImage(room.euro.canvas,-cam.x,-cam.y);
    // The framed chart shows the building's actual district on the illustrated map.
    const atlas=document.getElementById('mapEuroImg');
    if(atlas?.naturalWidth) {
      const {x,y}=room.euro;
      const u=(x-E2Euro.X0)/(E2Euro.TW*16), v=(y-E2Euro.Y0)/(E2Euro.TH*16);
      const sx=Math.max(0,Math.min(atlas.naturalWidth-192,Math.round(u*atlas.naturalWidth)-96));
      const sy=Math.max(0,Math.min(atlas.naturalHeight-144,Math.round(v*atlas.naturalHeight)-72));
      g.save();
      g.imageSmoothingEnabled=true;
      g.drawImage(atlas,sx,sy,192,144,12-cam.x,87-cam.y,18,18);
      g.restore();
    }
  }
  return {create,draw};
})();

