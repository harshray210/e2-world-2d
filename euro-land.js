// World-anchored patterns stay continuous across chunk boundaries.
window.EuroLand = (() => {
  const moss=['#5ba545','#6eb849','#7dc350','#8dcc54','#9bd35f'];
  const forest=['#347541','#397f3d','#468e40','#509843','#5ba345'];
  const gold=['#839f39','#98af42','#aabc48','#b6c554','#c4cf60'];
  const snow=['#bed5ea','#d1e3ef','#deedf7','#ecf6fa','#fafcff'];
  const within=(x,y)=>x>=E2Euro.X0 && x<E2Euro.X0+7168 && y>=E2Euro.Y0 && y<E2Euro.Y0+3584;
  function zone(x,y) {
    const u=(x-E2Euro.X0)/4.667,v=(y-E2Euro.Y0)/4.143;
    if(v<181 && u>378 && u<1070) return 'alp';
    if(u>1200 && v>390 && v<560) return 'canal';
    if(u>1220 && v<260) return 'cape';
    if(u<396 && v<310) return 'mill';
    if(u<384 && v>517 && v<700) return 'rose';
    if(u<650 && u>390 && v>506 && v<705) return 'lavender';
    if(v>720) return 'beach';
    if(u>=650 && v>505 || u>1200) return 'vine';
    return 'meadow';
  }
  function tile(P,x,y,t,n,s,w,e,K,fr) {
    const seed=Math.imul(x+3,73856093)^Math.imul(y+9,19349663);
    const R=i=>{
      let h=seed^Math.imul(i,0x9e3779b9);
      h=Math.imul(h^(h>>>16),0x7feb352d);
      h=Math.imul(h^(h>>>15),0x846ca68b);
      return ((h^(h>>>16))>>>0)/4294967296;
    };
    const z=zone(x,y), edges=[n,s,w,e];
    if(t===K.PATH) {
      const cool=z==='canal'||z==='alp'||z==='cape';
      const warm=z==='vine'||z==='beach'||z==='rose';
      const [line,base,light,cap]=cool?['#8f999f','#becad0','#d2dadd','#edf1ed']:
        warm?['#b48464','#dbad85','#ecc199','#fcd9ae']:['#beaa86','#dfc99f','#ead6af','#f5e7c7'];
      P(0,0,16,16,line);
      for(let j=0;j<2;j++) for(let i=-6*j;i<16;i+=12){
        const a=Math.max(0,i), l=Math.min(16,i+11)-a;
        P(a,j*8,l,7,R(20+i+j)<.45?base:light);
        P(a,j*8,l,1,cap);
        if(l>=5) P(a+2,j*8+4,2,1,'#87625130');
      }
      edges.forEach((q,i)=>{
        if(q===t) return;
        const c=q<=K.LAKE?'#6b5145':line;
        for(let a=0;a<16;a+=8) {
          const h=i<2,dx=h?a:i===2?0:13,dy=h?(i?13:0):a;
          P(dx,dy,h?8:3,h?3:8,c);
          P(dx,dy,h?7:2,h?2:7,cap);
        }
      });
      return true;
    }
    if(t===K.LAKE||t===K.SHALLOW) {
      const bank=edges.some(q=>q>K.LAKE);
      P(0,0,16,16,bank?'#35b4b4':t===K.LAKE?'#208aaa':'#278fc0');
      for(let i=0;i<4;i++) {
        const a=1+(R(i)*9|0),b=2+i*4;
        P(a,b,5,1,i%2?'#0c719555':'#91f6eb88');
        if(i===fr) P(a+fr,b,2,1,'#edffff');
      }
      edges.forEach((q,i)=>{
        if(q<=K.LAKE) return;
        const stone=q===K.PATH || z==='canal', h=i<2;
        const edge=(d,l,c)=>P(h?0:i===2?d:16-d-l,h?(i?16-d-l:d):0,h?16:l,h?l:16,c);
        edge(0,5,'#156d82');edge(0,3,stone?'#916554':'#56d9cf');edge(0,1,stone?'#f4dcaa':'#eaffff');
        if(stone) for(let a=0;a<16;a+=8) P(h?a:i===2?0:13,h?(i?13:0):a,h?1:3,h?3:1,'#644842');
      });
      return true;
    }
    if(![K.GRASS,K.FOREST,K.SNOW,K.SAND].includes(t)) return false;
    const alpine=t===K.SNOW, sand=t===K.SAND;
    const colors=alpine?snow:sand?['#d3a65d','#e4bb73','#efcc89','#f5da9b','#f7e5b3']:
      t===K.FOREST?forest:z==='vine'?gold:moss;
    const shade=(a,b)=>Math.min(4,Math.max(0,Math.round(2+Math.sin(a/44+b/27)*.7+Math.sin(b/22-a/77)*.62+Math.cos(a/15+b/36)*.34)));
    for(let j=0;j<16;j+=4) for(let i=0;i<16;i+=4) P(i,j,4,4,colors[shade(x+i,y+j)]);
    const verge=edges.includes(K.PATH);
    for(let i=0;i<7;i++) {
      const a=1+(R(i)*12|0), b=2+(R(i+9)*12|0);
      P(a,b,3,1,colors[0]);
      P(a+1,b-1,2,1,colors[4]);
      if(!sand&&!alpine) P(a,b-1,1,1,colors[0]);
    }
    if(!alpine&&!sand&&(R(24)<(verge?.63:.12))) {
      const petals=z==='lavender'?'#c7a2ff':z==='rose'?'#ff839e':z==='mill'?'#f65751':R(31)<.5?'#fff6d9':'#ffe061';
      for(let i=0;i<4;i++){
        const a=2+(R(41+i)*11|0), b=3+(R(52+i)*9|0);
        P(a-1,b+2,4,1,'#367233');P(a,b,1,3,'#458332');
        P(a-1,b-1,3,2,petals);P(a,b-2,1,2,'#fff9d1');
      }
    }
    if(s<=K.LAKE || alpine && s!==t && s!==K.PATH) {
      P(0,10,16,6,alpine?'#7e95bb':'#875f47');
      for(let i=0;i<16;i+=4) P(i,10,3,3+(R(i)*3|0),alpine?'#a6b8d2':'#be9061');
      P(0,9,16,2,colors[4]);
    }
    return true;
  }

  const cache=new Map();
  function tree(x,y,original) {
    if(!within(x,y)) return original;
    const z=zone(x,y),seed=E2Art.hash(x,y,3);
    const type=z==='vine'||z==='cape'?'cypress':z==='alp'?'fir':z==='rose'||z==='mill'?'blossom':
      z==='lavender'?'lilac':seed<.33?'fruit':null;
    if(!type) return original;
    const variant=Math.floor(seed*4), key=type+variant;
    if(cache.has(key)) return cache.get(key);
    const c=document.createElement('canvas');c.width=42;c.height=60;
    const g=c.getContext('2d'), P=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
    const pal=type==='blossom'?['#664457','#b65574','#f18197','#ffc3bb','#fff0d2']:
      type==='lilac'?['#484068','#795999','#a77ac6','#cdace3','#ffe4ff']:
      type==='fir'?['#1b455c','#276163','#539483','#cae4ed','#ffffff']:
      type==='cypress'?['#193e34','#286041','#458045','#72a246','#a9c655']:
      ['#234b34','#387341','#5a9c40','#8ac24d','#c0db61'];
    P(8,53,27,5,'#233b3455');P(13,51,18,8,'#233b3444');
    P(18,33,6,23,'#482c29');P(19,38,3,17,'#915439');P(19,45,1,9,'#da9153');
    function crown(a,b,r,h) {
      for(let j=-h;j<=h;j++) {
        const l=Math.round(r*Math.sqrt(1-(j/(h+1))**2));
        P(a-l,b+j,2*l+1,1,pal[0]);
        if(Math.abs(j)<h-1) {
          P(a-l+2,b+j,l*2-3,1,pal[j>h*.48?1:2]);
          if(j<h*.28) P(a-l+3,b+j,Math.max(1,l-1),1,pal[j<-h*.45?4:3]);
        }
      }
    }
    if(type==='fir') {
      for(let j=0;j<3;j++) for(let i=0;i<20;i++) {
        const l=Math.round((.6-j*.09)*i),y=27-j*11+i;
        P(20-l,y,l*2+2,1,pal[0]);if(l>1) P(21-l,y,l*2,1,pal[i<10?4:i<13?3:i<17?2:1]);
      }
    } else if(type==='cypress') {
      crown(21,29+variant,8,20-variant);crown(21,17+variant,5,15-variant);
    } else {
      crown(21,35,16,12);crown(12,31,10,10);crown(29,29,10,11);crown(20+variant,20,12,10);
      for(let i=0;i<22;i++){
        const a=8+Math.floor(E2Art.hash(i,variant)*24), b=19+Math.floor(E2Art.hash(i,variant,2)*19);
        P(a,b,3,2,type==='fruit'?'#cf4527':pal[3]);P(a,b-1,2,1,type==='fruit'?'#ffc145':pal[4]);
      }
    }
    cache.set(key,c);return c;
  }

  // Small street scenes are positioned relative to the same anchors as the travel pins.
  const scenes = [
    ['station',-125,100,'stall','#bc4436','the flower cart','Fresh tulips from the mills south of the station.'],
    ['harbor',-82,68,'stall','#227d87','the fish market','The first boat brought in silver sardines at dawn.'],
    ['dutch',106,84,'stall','#d04b48','the bulb stall','Each striped bag grows a different colour of tulip.'],
    ['paris',-131,84,'fountain','#ba577a','the rose fountain','A copper rose turns slowly in the water.'],
    ['london',-97,96,'stall','#315e7e','the newsstand','Today’s front page features the clock tower.'],
    ['rome',-135,49,'fountain','#b85532','the marble fountain','A tiny mosaic of a wolf glitters under the water.'],
    ['tuscany',110,82,'stall','#784572','the grape harvest','A basket of purple grapes is still warm from the vineyard.'],
    ['provence',-111,89,'stall','#8b60ad','the lavender cart','Dried lavender scents the entire square.'],
    ['berlin',0,105,'fountain','#316b72','the garden fountain','The water dances in time with the station bell.'],
    ['venice',-130,73,'stall','#2c7d80','the carnival stall','A painted mask with a gold beak hangs beneath the awning.'],
    ['barcelona',126,66,'stall','#d56537','the citrus stand','Oranges are piled high beside the beach road.'],
    ['pisa',108,82,'fountain','#b26f44','the leaning fountain','Even the little stone spout leans to one side.'],
    ['greek',-95,82,'fountain','#3378ae','the spring','The water flows down from the hill below the temple.'],
    ['alpine_village',-107,94,'stall','#a74b35','the chalet kiosk','The baker packs spiced buns for the climb to the ski lift.']
  ];
  function install(W,Z) {
    for(const [key,dx,dy,type,color,what,line] of scenes) {
      const x=Z[key][0]+dx, y=Z[key][1]+dy;
      W.WALKABLE.push({x:x-34,y:y-20,w:68,h:46});
      W.SPOTS.push({x,y:y+12,r:28,label:type==='stall'?'Browse':'Admire',what,lines:[line],name:'me',li:0,room:null});
      (W.euroFootprints ||= []).push([x-16,y-8,32,8]);
    }
  }
  function decorate(list,g,cam,vw,vh,time) {
    if(cam.x+vw<E2Euro.X0 || cam.y>E2Euro.Y0+3584) return;
    const P=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
    const dark='#44313a',cream='#fff0c5',brass='#e9a94e';
    for(const [key,dx,dy,type,color] of scenes) {
      const [a,b]=E2Euro.Z[key], x=a+dx-cam.x,y=b+dy-cam.y;
      if(x<-70||x>vw+70||y<-26||y>vh+70)continue;
      list.push({y:b+dy,draw:()=>{
        g.save();g.translate(Math.round(x),Math.round(y));
        P(-22,-5,49,8,'#39263845');P(-15,3,35,2,'#39263829');
        if(type==='stall') {
          for(const d of [-18,17]){
            P(d,-32,3,31,dark);P(d+1,-31,1,29,'#b47041');
            P(d-1,-39,5,5,dark);P(d,-39,3,3,brass);
          }
          P(-21,-16,44,16,dark);P(-19,-14,40,12,'#995033');
          for(let i=-18;i<=18;i+=6) P(i,-10,4,8,'#c78043');
          P(-23,-16,47,4,dark);P(-22,-15,45,2,'#f7ca80');
          for(let i=0;i<6;i++){
            const u=i*7-20;
            P(u,-20,6,5,i%2?'#6d903a':'#497235');
            P(u+1,-22,4,5,[brass,color,'#ea6646'][i%3]);P(u+1,-22,2,2,cream);
          }
          P(-24,-37,49,13,dark);
          for(let i=0;i<7;i++){
            const u=-23+7*i,c=i%2?cream:color;
            P(u,-36,6,13,c);P(u+1,-23,4,2,c);P(u,-29,6,2,'#59233444');P(u,-35,6,1,'#ffffff88');
          }
          P(-21,-38,43,2,brass);
          for(const d of [-13,13]){P(d-3,-5,7,7,dark);P(d-1,-3,3,3,brass);}
        } else {
          const bowl=(w,h)=>{
            P(-w+3,h-3,2*w-6,11,dark);P(-w,h,2*w,6,dark);
            P(-w+1,h,2*w-2,5,'#bd9273');P(-w+2,h-2,2*w-4,5,cream);
            P(-w+4,h-1,2*w-8,3,'#44bacc');
          };
          bowl(23,-8);P(-4,-27,8,18,'#a57460');P(-2,-27,3,18,cream);bowl(12,-25);
          P(-2,-31,4,6,brass);
          for(let i=0;i<10;i++) {
            const t=(time*1.35+i*.1)%1;
            for(const d of [-1,1]){
              P(d*(1+9*t),-31-26*t+32*t*t,2,2,i%2?'#e7ffff':'#53dcea');
              P(d*(8+7*t),-24+16*t*t,2,3,'#c6fafa');
            }
          }
          for(const d of [-1,1]) {
            P(d*18-5,-5,10,7,'#466333');
            for(let i=0;i<3;i++) P(d*18-5+4*i,-6-i%2*2,3,3,i===1?cream:color);
          }
        }
        g.restore();
      }});
    }
    // Slow pairs of butterflies follow the meadows, gulls drift over the water.
    const bx=Math.floor(cam.x/192),by=Math.floor(cam.y/158);
    for(let i=bx-1;i<=(cam.x+vw)/192+1;i++) for(let j=by-1;j<=(cam.y+vh)/158+1;j++){
      const seed=E2Art.hash(i,j,91);
      if(seed<.54)continue;
      const phase=time*.58+seed*42;
      const x=i*192+68*Math.sin(phase),y=j*158+24*Math.cos(phase*1.6);
      if(!within(x,y)||x<cam.x-10||x>cam.x+vw+10||y<cam.y||y>cam.y+vh)continue;
      const z=zone(x,y);
      if(z==='alp')continue;
      list.push({y:9998,draw:()=>{
        const u=x-cam.x,v=y-cam.y;
        if(z==='canal'||z==='beach'||z==='cape'){
          for(const d of [-1,1]) for(let k=0;k<6;k++)P(u+d*k,v-Math.sin(k*.4)*3*Math.cos(phase*6),2,2,'#fffdf0');
        }else{
          const w=Math.sin(phase*15)>0?3:1;
          P(u-w,v-2,w,3,'#ffb32b');P(u+1,v-2,w,3,'#fff8b1');P(u,v,1,3,dark);
        }
      }});
    }
  }
  // Bend crop rows in field coordinates so adjacent chunks share the same furrows.
  function field(g,d,x0,y0,x1,y1) {
    if(!within(d.x,d.y)) return false;
    const vine=d.t==='vineyard', wheat=d.t==='wheat', tulip=d.t==='tulips';
    const petals=['#fa5650','#ffbf24','#fff2cf','#ed6899','#b795ff'];
    const step=vine?19:13;
    const paint=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    for(let r=0;r*step+15<d.h;r++) {
      const start=d.x+8+Math.round(5*Math.sin(r));
      const end=d.x+d.w-10-Math.round(6*Math.cos(r));
      for(let x=start;x<end;x+=5) {
        if(x<x0-8||x>=x1) continue;
        const i=(x-start)/5;
        const y=d.y+14+r*step+Math.round(4*Math.sin(i/10+r*.16));
        if(y<y0-4||y>=y1+14) continue;
        paint(x,y,5,3,'#527831');
        paint(x,y-3,5,4,wheat?'#c58b35':'#347536');
        if(vine) {
          paint(x,y-6,5,4,'#579333');
          paint(x+1,y-7,3,2,'#abd446');
          if(i%3===1) {
            paint(x,y-3,4,2,'#5c3266');paint(x+1,y-1,2,2,'#492946');
            paint(x+1,y-3,1,1,'#cf91d6');
          }
          if(i%9===0||x+5>=end) {
            paint(x,y-10,3,12,'#75472f');paint(x,y-10,1,11,'#c28d53');
            paint(x,y-11,3,2,'#f0c380');
          }
        } else {
          const c=tulip?petals[r%5]:wheat?'#efba43':'#8861c6';
          const h=5+((i*7+r)%3);
          paint(x+1,y-h,2,h,wheat?'#ffda65':'#79ad39');
          paint(x,y-h,4,3,c);
          paint(x+1,y-h-1,2,2,tulip?'#fff6b8':wheat?'#fff09c':'#d8b8ff');
          if(!tulip) paint(x+4,y-h+2,1,4,c);
        }
      }
    }
    return true;
  }
  return {tile,tree,install,decorate,field};
})();
