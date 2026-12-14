import { paintJourney, paintYurt } from './scenery.js';
const W = 960, H = 540;
const C = { sky: '#101e2d', ink: '#0a151f', deep: '#102632', pine: '#183a3e', teal: '#37635a', moss: '#65765b', gold: '#e5b66d', cream: '#ead6ab', dirt: '#293b38', rock: '#253d41' };
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const hash = (x,y=0) => { const n=Math.sin(x*127.1+y*311.7)*43758.5453123; return n-Math.floor(n); };
function rect(c,x,y,w,h,color) { c.fillStyle=color; c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); }
function poly(c,points,color) { c.fillStyle=color; c.beginPath(); points.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.closePath(); c.fill(); }
function circle(c,x,y,r,color) { c.fillStyle=color; for(let sy=-Math.ceil(r);sy<r;sy+=2){const sw=Math.sqrt(Math.max(0,r*r-sy*sy));c.fillRect(Math.floor(x-sw),Math.floor(y+sy),Math.ceil(sw*2),2);} }
function line(c,x1,y1,x2,y2,color,width=2) { c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke(); }

/** Pure drawing layer. World coordinates are unchanged; rendering uses a 480×270 pixel surface. */
export class Renderer {
  constructor(canvas,world) {
    this.canvas=canvas;this.world=world;this.ctx=canvas.getContext('2d',{alpha:false});
    this.buffer=document.createElement('canvas');this.buffer.width=W/2;this.buffer.height=H/2;
    this.c=this.buffer.getContext('2d',{alpha:false});this.c.imageSmoothingEnabled=false;
    this.assets={};this.loaded={};this.time=0;this.camera={x:0,y:0};
    this.platformCache=new WeakMap();this.pineCache=new Map();
    // Smooth illumination has its own full-resolution surface; geometry stays pixel sharp.
    this.lightLayer=document.createElement('canvas');this.lightLayer.width=W;this.lightLayer.height=H;
    this.lightContext=this.lightLayer.getContext('2d');this.lightContext.imageSmoothingEnabled=true;
    this.lightTextures=new Map();this.lightSources=[];this.lightCount=0;
    for(const [key,url] of Object.entries({background:'./assets/background.png',orgoli:'./assets/orgoli.png'})) {
      const img=new Image();img.onload=()=>{this.assets[key]=img;this.loaded[key]=true;};img.onerror=()=>{this.loaded[key]=false;};img.src=url;
    }
    this.resize();
  }
  resize(){this.canvas.width=W;this.canvas.height=H;this.ctx.imageSmoothingEnabled=false;}
  visible(x,w=80,pad=100){return x+w>this.camera.x-pad&&x<this.camera.x+W+pad;}
  lightTexture(color){
    let cached=this.lightTextures.get(color);
    if(!cached){
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
      const c=canvas.getContext('2d'),g=c.createRadialGradient(128,128,0,128,128,128);
      g.addColorStop(0,`rgba(${color},1)`);g.addColorStop(.12,`rgba(${color},.82)`);
      g.addColorStop(.32,`rgba(${color},.38)`);g.addColorStop(.61,`rgba(${color},.08)`);
      g.addColorStop(1,`rgba(${color},0)`);c.fillStyle=g;c.fillRect(0,0,256,256);
      cached=canvas;this.lightTextures.set(color,cached);
    }
    return cached;
  }
  queueLight(x,y,rx,ry,alpha,color='255,185,119'){
    if(x+rx<0||x-rx>W||y+ry<0||y-ry>H||alpha<=0)return;
    const source=this.lightSources[this.lightCount]||(this.lightSources[this.lightCount]={});
    Object.assign(source,{x,y,rx,ry,alpha,color});this.lightCount++;
  }
  glow(x,y,r,alpha=.18,color='255,185,119'){
    // Capture the current world/local transform so lights also follow lanterns
    // drawn inside scaled decorations, camera movement, and subtle screen shake.
    const m=this.c.getTransform(),sx=(m.a*x+m.c*y+m.e)*2,sy=(m.b*x+m.d*y+m.f)*2;
    this.queueLight(sx,sy,r*Math.hypot(m.a,m.b)*3.3,r*Math.hypot(m.c,m.d)*3.0,alpha*(this.c.globalAlpha??1),color);
  }
  groundGlow(x,y,rx,alpha=.15){
    const m=this.c.getTransform();
    this.queueLight((m.a*x+m.c*y+m.e)*2,(m.b*x+m.d*y+m.f)*2,rx*Math.hypot(m.a,m.b)*2,22*Math.hypot(m.c,m.d)*2,alpha,'255,191,126');
  }
  softLighting(game){
    const c=this.lightContext;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
    c.globalCompositeOperation='screen';c.imageSmoothingEnabled=true;
    // Broad peach light is anchored to the distant sun, never a flat yellow filter.
    const sunX=this.sunX??724,sunY=this.sunY??105;
    this.queueLight(sunX,sunY,285,230,.12,'255,191,144');
    this.queueLight(620,324,580,172,.075,'225,146,118');
    for(let i=0;i<this.lightCount;i++){
      const q=this.lightSources[i];c.globalAlpha=q.alpha;
      c.drawImage(this.lightTexture(q.color),q.x-q.rx,q.y-q.ry,q.rx*2,q.ry*2);
    }
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    this.ctx.save();this.ctx.globalCompositeOperation='screen';this.ctx.imageSmoothingEnabled=true;
    this.ctx.drawImage(this.lightLayer,0,0);this.ctx.restore();
  }
  render(game,dt=0){
    const c=this.c;this.time=game.time||0;this.camera=game.camera||{x:0,y:0};this.world=game.world||this.world;this.game=game;this.lightCount=0;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,480,270);c.scale(.5,.5);c.imageSmoothingEnabled=false;
    this.background(game);
    const shake=Math.max(0,game.shake||0);
    c.save();c.translate(-Math.round(this.camera.x)+(shake?Math.sin(this.time*79)*shake:0),-Math.round(this.camera.y)+(shake?Math.cos(this.time*93)*shake*.55:0));
    this.backForest();
    paintJourney(this);
    for(const d of this.world.decor||[]) if(this.visible(d.x,180)&&['tree','birch','ruin','tent','cart','banner','bones','bridgePost'].includes(d.type))this.decor(d);
    for(const p of this.world.platforms||[]) if(this.visible(p.x,p.w))this.platform(p);
    this.mechanismLinks(game);
    for(const plate of game.plates||[])if(this.visible(plate.x,plate.w))this.pressurePlate(plate);
    for(const crate of game.crates||[])if(this.visible(crate.x,crate.w))this.crate(crate);
    for(const h of game.hazards||this.world.hazards||[])if(this.visible(h.x,h.w))this.hazard(h);
    for(const g of game.gates||[])if(this.visible(g.x,g.w))this.gate(g);
    for(const s of game.switches||[])if(this.visible(s.x))this.switchObject(s,game);
    for(const p of game.bossPosts||[])if(this.visible(p.x))this.bossPost(p,game);
    for(const d of this.world.decor||[]) if(this.visible(d.x,100)&&!['tree','birch','ruin','tent','cart','banner','bones','bridgePost','bush','grass'].includes(d.type))this.decor(d);
    for(const cp of game.checkpoints||this.world.checkpoints||[])if(this.visible(cp.x))this.checkpoint(cp);
    if(this.world.exit&&this.visible(this.world.exit.x,100))this.exit(this.world.exit,game);
    for(const hook of this.world.hooks||[])if(this.visible(hook.x))this.hook(hook,game);
    for(const sign of this.world.signs||[])if(this.visible(sign.x))this.sign(sign);
    if(game.mode!=='title')for(const item of game.collectibles||[])if(!item.collected&&this.visible(item.x))this.collectible(item);
    if(game.mode!=='title')for(const npc of game.npcs||this.world.npcs||[])if(this.visible(npc.x))this.npc(npc,game);
    if(game.mode!=='title')for(const enemy of game.enemies||[])if(enemy.alive!==false&&enemy.hp>0&&this.visible(enemy.x,enemy.w))this.enemy(enemy);
    if(game.boss&&!game.boss.defeated&&this.visible(game.boss.x,game.boss.w,140))this.boss(game.boss);
    if(game.hookTarget&&game.player){const p=game.player;line(c,p.x+p.w/2,p.y+14,game.hookTarget.x,game.hookTarget.y,'#c8c0a2',2);line(c,p.x+p.w/2+2,p.y+14,game.hookTarget.x+2,game.hookTarget.y,'#5a665b',1);}
    if(game.mode==='title') {this.campfire(760,460,true);this.donkey(850,460);}
    if(game.player){
      this.player(game.player);
      const p=game.player;this.glow(p.x+p.w/2+p.facing*11,p.y+p.h-13,91,.16,'255,190,126');
      const floor=this.groundAt(p.x+p.w/2,p.y+p.h);
      if(floor-p.y-p.h<115)this.groundGlow(p.x+p.w/2,floor+3,88,.13);
    }
    for(const a of game.arrows||[])this.arrow(a);
    for(const d of this.world.decor||[])if(this.visible(d.x,90)&&['bush','grass'].includes(d.type))this.decor(d);
    for(const p of game.particles||[])if(this.visible(p.x,10,0)){c.globalAlpha=clamp(p.life/(p.maxLife||p.life||1),0,1);rect(c,p.x,p.y,p.size||3,p.size||3,p.color||C.gold);}c.globalAlpha=1;
    c.restore();this.atmosphere(game);
    if(game.flash>0){c.globalAlpha=Math.min(.32,game.flash);rect(c,0,0,W,H,'#fae8bd');c.globalAlpha=1;}
    this.ctx.setTransform(1,0,0,1,0,0);this.ctx.imageSmoothingEnabled=false;this.ctx.drawImage(this.buffer,0,0,W,H);this.softLighting(game);
  }
  background(game){
    const c=this.c, cx=this.camera.x, cy=this.camera.y;
    const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#262330');sky.addColorStop(.4,'#4e4b54');sky.addColorStop(.82,'#a78e75');sky.addColorStop(1,'#43554c');c.fillStyle=sky;c.fillRect(0,0,W,H);
    if(this.loaded.background){
      const img=this.assets.background; // Overscan covers the complete parallax excursion, including deep falls.
      const scale=Math.max((W+56)/img.width,(H+44)/img.height);const iw=img.width*scale,ih=img.height*scale;
      this.sunX=(W-iw)/2-Math.sin(cx/3200)*28+iw*.807;
      this.sunY=(H-ih)/2+cy*.06+ih*.241;
      c.globalAlpha=.82;c.drawImage(img,(W-iw)/2-Math.sin(cx/3200)*28,(H-ih)/2+cy*.06,iw,ih);c.globalAlpha=1;
      const veil=c.createLinearGradient(0,0,0,H);veil.addColorStop(0,'rgba(48,31,43,.18)');veil.addColorStop(.55,'rgba(145,91,68,.08)');veil.addColorStop(1,'rgba(26,42,38,.68)');c.fillStyle=veil;c.fillRect(0,0,W,H);
    }
    // Sparse stars stay legible around the eclipsed sun.
    for(let i=0;i<39;i++){let x=((i*89.1-cx*.025)%1040+1040)%1040-40,y=20+hash(i,7)*178;c.globalAlpha=.12+hash(i,3)*.35;rect(c,x,y,i%8===0?3:2,2,'#e9d9b8');}c.globalAlpha=1;
    if(!this.loaded.background){
      const sx=724-cx*.018,sy=105+cy*.03;
      this.glow(sx,sy,130,.12,'230,187,114');circle(c,sx,sy,46,'#c6ae76');circle(c,sx-4,sy-2,40,'#e4c58a');circle(c,sx+16,sy-15,43,'#263b47');
      for(let i=0;i<9;i++)rect(c,sx-45+hash(i,8)*65,sy+23+hash(i,9)*10,2,2,'#b99c62');
    }
    // Hand-cut mountain silhouettes continue across the entire journey.
    for(let layer=0;layer<(this.loaded.background?0:3);layer++){
      const par=.055+layer*.045,base=290+layer*38+cy*.08;
      const colors=['#3d5860','#304d54','#244348'];
      for(let j=-1;j<5;j++){
        const seed=j+Math.floor(cx*par/360), x=j*360-(cx*par%360),height=80+hash(seed,layer+43)*85;
        const points=[[x-80,base+70],[x+40,base-height*.25],[x+115,base-height],[x+143,base-height*.77],[x+171,base-height*.83],[x+254,base-height*.22],[x+390,base+70]];
        poly(c,points,colors[layer]);
        if(layer===0){poly(c,[[x+89,base-height*.68],[x+115,base-height],[x+143,base-height*.77],[x+127,base-height*.80],[x+117,base-height*.68],[x+106,base-height*.76]],'#8a988b');line(c,x+115,base-height,x+205,base+30,'#4b6467',3);}
      }
    }
    for(let layer=0;layer<3;layer++){
      const par=.14+layer*.12,step=64-layer*8,base=(this.loaded.background?412+layer*25:372+layer*32)+cy*.22;
      const start=Math.floor(cx*par/step)-2;
      for(let j=0;j<Math.ceil(W/step)+5;j++){
        const id=start+j,x=id*step-cx*par, h=72+hash(id,layer+81)*((this.loaded.background?45:90)-layer*10);
        this.pine(x,base,h,['#29494c','#1b3d40','#143237'][layer],layer===2?'#1c3b3b':null,hash(id,2));
      }
    }
    // River ribbons and low mist separate playable terrain from the forest.
    c.globalAlpha=.16;rect(c,0,424+cy*.12,W,2,'#c1c1a0');rect(c,130-cx*.09%220,437+cy*.12,540,3,'#abb59b');c.globalAlpha=1;
  }
  pine(x,y,h,color,light=null,seed=.3){
    // Reuse a small atlas of silhouettes. Four world units equal two rendered
    // pixels, so height buckets preserve the existing pixel-art density.
    h=Math.max(4,Math.round(h/4)*4);
    const bark=seed>.5,key=`${h}|${color}|${light||''}|${bark?1:0}`;
    let cached=this.pineCache.get(key);
    if(!cached){
      const left=Math.ceil((h*.45+4)/2)*2,top=h+2;
      const canvas=document.createElement('canvas');canvas.width=left;canvas.height=Math.ceil((top+2)/2);
      const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.setTransform(.5,0,0,.5,left*.5,top*.5);
      this.paintPine(c,0,0,h,color,light,bark);
      cached={canvas,left,top,w:canvas.width*2,h:canvas.height*2};this.pineCache.set(key,cached);
    }
    this.c.drawImage(cached.canvas,x-cached.left,y-cached.top,cached.w,cached.h);
  }
  paintPine(c,x,y,h,color,light,bark){
    const w=h*.45;rect(c,x-3,y-h*.65,6,h*.65,color);
    for(let i=0;i<5;i++){
      const ty=y-h+i*h*.145,tw=w*(.30+i*.15),hh=h*(.29-i*.015);
      poly(c,[[x,ty],[x+tw*.36,ty+hh*.45],[x+tw*.29,ty+hh*.45],[x+tw*.63,ty+hh*.77],[x+tw*.48,ty+hh*.77],[x+tw,ty+hh],[x+tw*.22,ty+hh-4],[x-tw*.13,ty+hh],[x-tw,ty+hh],[x-tw*.60,ty+hh*.70],[x-tw*.72,ty+hh*.70],[x-tw*.35,ty+hh*.36]],color);
      if(light){poly(c,[[x,ty+3],[x+tw*.31,ty+hh*.50],[x+tw*.14,ty+hh*.45],[x+tw*.55,ty+hh*.88],[x+tw*.10,ty+hh*.74],[x-tw*.18,ty+hh*.77]],light);}
    }
    if(bark)rect(c,x-2,y-25,2,25,'#263f3b');
  }
  backForest(){
    const c=this.c,cx=this.camera.x,cy=this.camera.y;
    for(let i=Math.floor(cx/260)-1;i<(cx+W)/260+2;i++){
      const x=i*260+hash(i,6)*120;const h=160+hash(i,7)*155;const y=475+hash(i,4)*32;
      if(hash(i,5)>.35)this.pine(x,y,h,'#173338','#20413f',hash(i,9));
    }
    const g=c.createLinearGradient(0,cy+H-150,0,cy+H+70);g.addColorStop(0,'rgba(12,29,32,0)');g.addColorStop(1,'rgba(10,23,29,.75)');c.fillStyle=g;c.fillRect(cx,cy+H-150,W,230);
  }
  platform(p){
    const c=this.c;
    if(p.motion){
      const hx=p.homeX??p.x,hy=p.homeY??p.y,r=p.motion.range||0,vertical=p.motion.axis==='y';
      c.save();c.globalAlpha=.35;c.setLineDash([3,8]);
      line(c,hx+p.w/2-(vertical?0:r),hy+8-(vertical?r:0),hx+p.w/2+(vertical?0:r),hy+8+(vertical?r:0),'#82aaa1',2);
      c.restore();
      for(const d of [-1,1])circle(c,hx+p.w/2+(vertical?0:r*d),hy+8+(vertical?r*d:0),3,'#73948c');
    }
    if(p.phaseSwitch)this.phaseMark(p);
    if(p.enabled===false||p.brokenTimer>0){
      // Broken and retracted platforms are outlines, never solid-looking terrain.
      c.save();c.globalAlpha=p.enabled===false?.25:.14+.08*Math.sin(this.time*5);c.setLineDash([5,7]);
      line(c,p.x,p.y,p.x+p.w,p.y,p.enabled===false?'#8bafa4':'#d7ad73',2);c.restore();
      if(p.brokenTimer>0){rect(c,p.x+3,p.y+9,8,3,'#555b48');rect(c,p.x+p.w-12,p.y+13,7,3,'#555b48');}
      return;
    }
    let cached=this.platformCache.get(p);
    // Cache the shape, then translate it. Motion must not allocate a canvas each frame.
    const signature=`${p.w}|${p.h}|${p.type}|${p.oneWay}|${p.id==='vent-ceiling'}`;
    if(!cached||cached.signature!==signature){
      const wood=p.type==='wood',supports=wood&&!p.oneWay&&(p.h||18)>25;
      const overhang=p.id==='vent-ceiling';
      const left=p.x-(overhang?18:8),top=p.y-(wood?64:overhang?190:8),right=p.x+p.w+(supports?42:overhang?20:10),bottom=p.y+(p.h||18)+(supports?26:overhang?40:4);
      const canvas=document.createElement('canvas');canvas.width=Math.ceil((right-left)/2);canvas.height=Math.ceil((bottom-top)/2);
      const cc=canvas.getContext('2d');cc.imageSmoothingEnabled=false;cc.setTransform(.5,0,0,.5,-left*.5,-top*.5);
      this.paintPlatform(cc,p);
      cached={canvas,offsetX:left-p.x,offsetY:top-p.y,w:canvas.width*2,h:canvas.height*2,signature};this.platformCache.set(p,cached);
    }
    const shake=p.crumbleTimer>0?Math.round(Math.sin(this.time*73)*2):0;
    c.drawImage(cached.canvas,p.x+cached.offsetX+shake,p.y+cached.offsetY,cached.w,cached.h);
    if(p.grabbable&&p.w<220){
      for(const x of [p.x,p.x+p.w-8]){rect(c,x,p.y-2,8,3,'#d7b97e');rect(c,x+(x===p.x?0:6),p.y+1,2,6,'#a0875b');}
    }
    if(p.motion){
      rect(c,p.x+p.w/2-8,p.y+5,16,5,'#3b5f59');rect(c,p.x+p.w/2-3,p.y+6,6,3,'#b2d8be');
    }
    if(p.crumble){
      const hot=p.crumbleTimer>0,col=hot?'#f3bd72':'#a08a66';
      for(let i=0;i<Math.max(1,Math.floor(p.w/30));i++){
        const x=p.x+17+i*29;line(c,x,p.y+2,x+4,p.y+8,col,2);line(c,x+4,p.y+8,x-2,p.y+14,col,2);
      }
      if(hot){
        const fraction=clamp(p.crumbleTimer/(p.crumble.delay||.65),0,1);
        rect(c,p.x,p.y-7,p.w,3,'#473c32');rect(c,p.x,p.y-7,p.w*fraction,3,'#e6a56c');
        for(let i=0;i<3;i++){const t=(this.time*2+i*.3)%1;rect(c,p.x+(i+.5)*p.w/3,p.y+12+t*25,3,3,'#a28b64');}
      }
    }
  }
  phaseMark(p){
    const c=this.c,active=p.enabled!==false,xx=p.x+p.w/2,second=p.phase===1;
    c.save();c.globalAlpha=active?.9:.45;
    circle(c,xx,p.y+29,9,'#263d37');circle(c,xx,p.y+29,7,active?(second?'#8da88b':'#ad9665'):'#687165');
    const count=(p.phase||0)+1;
    for(let i=0;i<count;i++)rect(c,xx-2-(count-1)*3+i*6,p.y+25,3,8,active?(second?'#e0ecc5':'#f3d9a3'):'#b0b49b');
    c.restore();
  }
  paintOverhang(c,p){
    const {x,y,w,h}=p;
    // Branches continue above the view, anchoring this canopy to the forest.
    // The entire composition is baked into the existing platform cache once.
    poly(c,[[x+w*.57,y+73],[x+w*.68,y-14],[x+w*.73,y-85],[x+w*.82,y-184],[x+w*.89,y-184],[x+w*.8,y-76],[x+w*.77,y+15],[x+w*.73,y+99]],'#182e2a');
    poly(c,[[x+w*.72,y-18],[x+w*.53,y-54],[x+w*.39,y-128],[x+w*.35,y-184],[x+w*.39,y-184],[x+w*.46,y-127],[x+w*.58,y-77],[x+w*.77,y-57]],'#21382e');
    poly(c,[[x+w*.17,y+75],[x+w*.13,y-12],[x+w*.2,y-69],[x+w*.16,y-123],[x+w*.19,y-136],[x+w*.25,y-67],[x+w*.2,y-8],[x+w*.3,y+57]],'#21372e');
    line(c,x+w*.77,y-31,x+w*.8,y-85,'#37483a',5);
    line(c,x+w*.8,y-85,x+w*.85,y-148,'#37483a',3);
    line(c,x+w*.54,y-66,x+w*.45,y-117,'#3b4b3b',3);
    // An uneven crown of dark rock and soil, rather than a rectangular wood face.
    const crown=[[x,y+43],[x+21,y+21],[x+52,y+28],[x+83,y+1],[x+116,y+13],[x+151,y-17],[x+191,y+2],[x+223,y-8],[x+258,y+18],[x+296,y-4],[x+329,y+11],[x+369,y-15],[x+407,y+8],[x+447,y+1],[x+w,y+32],[x+w-6,y+77],[x+w,y+118],[x+w-8,y+145],[x+w,y+h],[x,y+h],[x+7,y+143],[x,y+111],[x+9,y+77]];
    poly(c,crown,'#24382e');
    c.save();c.beginPath();crown.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));c.closePath();c.clip();
    // Offset, unequal stone facets break up both the silhouette and horizontal rhythm.
    for(let i=0;i<18;i++){
      const row=Math.floor(i/6),xx=x-18+(i%6)*86+(row%2)*27+hash(i,18)*18;
      const yy=y+row*56+hash(i,22)*30,ww=58+hash(i,9)*54,hh=37+hash(i,11)*40;
      poly(c,[[xx,yy+13],[xx+ww*.28,yy-5],[xx+ww*.77,yy+3],[xx+ww,yy+hh*.44],[xx+ww*.79,yy+hh],[xx+ww*.23,yy+hh-6],[xx-5,yy+hh*.6]],i%4===0?'#394737':i%3===0?'#2d4033':'#20352d');
      if(i%3===0)line(c,xx+ww*.3,yy+1,xx+ww*.7,yy+7,'#4c5440',2);
      if(i%4===1)line(c,xx+ww*.75,yy+hh*.6,xx+ww*.61,yy+hh-7,'#142d27',3);
    }
    // A few thick roots cross diagonally; they never form repeated plank-like bands.
    poly(c,[[x-9,y+99],[x+62,y+76],[x+109,y+29],[x+140,y+20],[x+157,y+35],[x+125,y+44],[x+83,y+92],[x+3,y+119]],'#3a4632');
    poly(c,[[x+132,y+56],[x+207,y+73],[x+251,y+125],[x+310,y+142],[x+383,y+101],[x+w+8,y+86],[x+w+8,y+103],[x+389,y+117],[x+312,y+160],[x+239,y+142],[x+194,y+88],[x+129,y+70]],'#172e27');
    poly(c,[[x+142,y+56],[x+204,y+73],[x+252,y+126],[x+310,y+143],[x+383,y+103],[x+410,y+100],[x+389,y+112],[x+313,y+151],[x+246,y+134],[x+199,y+81],[x+139,y+64]],'#4b5039');
    poly(c,[[x+363,y-21],[x+351,y+45],[x+326,y+76],[x+344,y+112],[x+333,y+126],[x+307,y+77],[x+334,y+38],[x+341,y-21]],'#283b2e');
    line(c,x+348,y+8,x+341,y+41,'#586047',3);
    line(c,x+341,y+41,x+321,y+74,'#48543e',3);
    // Sparse moss catches the sky; most of the canopy remains in deep shade.
    for(let i=0;i<15;i++){
      const xx=x+14+hash(i,7)*(w-26),yy=y+8+hash(i,27)*71;
      rect(c,xx,yy,7+hash(i,12)*13,3,i%3===0?'#59674a':'#3e563b');
      if(i%3===0)rect(c,xx+6,yy-4,5,6,'#465f41');
    }
    c.restore();
    // This thin edge still describes the exact solid underside at y+h.
    rect(c,x,y+h-5,w,5,'#182e27');rect(c,x+2,y+h-2,w-4,2,'#62634a');
    for(let i=0;i<9;i++){
      const xx=x+17+hash(i,36)*(w-36),len=9+hash(i,8)*24;
      line(c,xx,y+h-4,xx-5,y+h+len*.6,'#354631',4);
      line(c,xx-5,y+h+len*.6,xx+2,y+h+len,'#536044',2);
      if(i%3===0)line(c,xx-3,y+h+8,xx-13,y+h+15,'#40513a',2);
      rect(c,xx+7,y+h-3,11+hash(i,6)*17,2,'#777154');
    }
  }
  paintPlatform(c,p){
    const x=p.x,y=p.y,w=p.w,h=p.h||18;
    // Always paint the entire platform. The viewport is used only by render's
    // visibility culling; moving the camera can never reveal an uncached edge.
    const left=x,right=x+w;
    if(p.id==='vent-ceiling'){this.paintOverhang(c,p);return;}
    if(p.type==='wood'){
      if(y<410){for(const xx of [x+13,x+w-13]){line(c,xx,y,xx,y-58,'#566653',2);line(c,xx-3,y-54,xx+3,y-54,'#8f9470',2);}}
      rect(c,x,y,w,h,'#3a3430');rect(c,x,y,w,3,'#b3a379');rect(c,x,y+3,w,4,'#75684c');rect(c,x,y+h-3,w,3,'#242c2c');
      for(let xx=Math.floor(left/16)*16;xx<right;xx+=16){if(xx<x)continue;rect(c,xx,y+4,2,Math.max(3,h-6),'#282d28');rect(c,xx+4,y+7,7,2,'#91805b');rect(c,xx+5,y+3,2,2,'#d0bc86');}
      if(!p.oneWay&&h>25){for(let xx=x+12;xx<x+w;xx+=80){rect(c,xx,y+h,6,22,'#393a2e');line(c,xx,y+h+20,xx+34,y+h,'#5c6047',3);}}
      return;
    }
    const rocky=p.type==='rock';rect(c,x,y,w,h,rocky?'#273c3d':'#263732');
    // Larger blocks, chipped seams and mineral flecks; all anchored to world space.
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    for(let row=0;row<Math.min(h,680)/22;row++){
      const yy=y+row*22+7;const stagger=(row%2)*21;
      for(let xx=Math.floor((left-stagger)/44)*44+stagger;xx<right+44;xx+=44){
        const n=hash(xx,row+13);poly(c,[[xx+3,yy+2],[xx+32,yy],[xx+42,yy+10],[xx+35,yy+20],[xx+7,yy+19],[xx,yy+9]],n>.6?'#30423b':n>.3?'#283c36':'#21322e');
        if(n>.58){line(c,xx+4,yy+2,xx+28,yy+2,'#405044',2);rect(c,xx+28,yy+4,6,2,'#425348');}
        if(n<.20)line(c,xx+9,yy+3,xx+13,yy+18,'#182c29',2);
        if(n>.88)rect(c,xx+21,yy+12,3,2,'#6f7351');
      }
    }
    // Dangling roots in the upper cliff face.
    for(let xx=Math.floor(left/48)*48;xx<right;xx+=48){const n=hash(xx,55);if(n>.4){let len=12+n*40;line(c,xx,y+6,xx+3,y+len,'#596044',2);line(c,xx+3,y+len-7,xx-3,y+len+7,'#46503b',2);}}
    c.restore();
    rect(c,x,y,w,4,rocky?'#829083':'#7d8863');rect(c,x,y+4,w,4,rocky?'#576d63':'#526c50');rect(c,x,y+8,w,4,'#3f5943');
    for(let xx=Math.ceil(left/6)*6;xx<right;xx+=6){const n=hash(xx,23);if(n>.24){rect(c,xx,y-2,2,3,'#93a077');if(n>.7){rect(c,xx+2,y-5,2,5,'#85946a');rect(c,xx+4,y-2,2,3,'#667953');}}if(n>.75)rect(c,xx+2,y+5,4,3,'#71815b');}
    // A few lighter chalk pixels suggest frost without whitening the whole ground.
    for(let xx=Math.ceil(left/34)*34;xx<right;xx+=34)if(hash(xx,28)>.55)rect(c,xx,y,8,2,'#a1a98a');
    rect(c,x,y+8,3,Math.min(h-8,75),'#172e2b');
  }
  decor(d){
    const c=this.c,x=d.x,y=d.y,s=d.scale||1;c.save();c.translate(x,y);c.scale(s,s);
    switch(d.type){
      case 'tree': this.pine(0,0,190+hash(x,2)*110,'#102e32','#25433b',hash(x,8));rect(c,-5,-63,9,63,'#34423a');rect(c,-1,-55,3,55,'#4a4e3c');line(c,-1,-35,-18,-46,'#394b3c',4);break;
      case 'birch':
        rect(c,-5,-180,10,180,'#718179');rect(c,-5,-180,3,180,'#a2aa93');line(c,0,-130,-28,-160,'#78867b',5);line(c,1,-90,32,-128,'#657c72',5);for(let i=0;i<12;i++)rect(c,-4+i%3,-i*16,6,2,'#334b48');for(let i=0;i<8;i++){const px=(hash(i,x)*2-1)*35,py=-150-hash(x,i)*45;rect(c,px,py,15,5,'#547264');rect(c,px+4,py-3,7,4,'#78866a');}break;
      case 'rock':poly(c,[[-22,0],[-17,-12],[-5,-22],[12,-18],[24,-6],[27,0]],'#40534b');poly(c,[[-17,-12],[-5,-22],[12,-18],[3,-12]],'#70806b');line(c,3,-12,8,0,'#273c37',2);break;
      case 'stump':rect(c,-14,-22,27,21,'#464a35');rect(c,-14,-25,29,6,'#8b8860');rect(c,-10,-23,19,2,'#aea37a');rect(c,-11,-17,4,17,'#303c2b');rect(c,4,-16,3,16,'#687051');poly(c,[[-14,-7],[-22,0],[-7,0]],'#3c4c34');break;
      case 'bush':for(let i=0;i<8;i++){const px=(hash(x,i)-.5)*45,py=-hash(i,x)*17;rect(c,px,py,12,7,i%3===0?'#5a704b':'#304e3d');if(i%3===0)rect(c,px+3,py-2,6,2,'#7d8c5c');}break;
      case 'grass':for(let i=0;i<8;i++){const xx=-18+i*5,hh=8+hash(i,x)*12;line(c,xx,0,xx+(i%2?4:-4),-hh,i%3===0?'#9a9a69':'#5f794d',2);}break;
      case 'lantern':this.lantern(0,-48);rect(c,-3,-48,5,48,'#555b43');break;
      case 'banner':rect(c,-2,-95,4,95,'#72785b');line(c,-3,-90,29,-90,'#74765a',3);poly(c,[[1,-88],[31,-88],[29,-52],[17,-58],[2,-52]],'#9c6047');rect(c,6,-83,19,2,'#c19d64');rect(c,7,-62,15,2,'#c19d64');rect(c,15,-77,3,11,'#dfb87d');break;
      case 'tent':paintYurt(this);break;
      case 'cart':circle(c,-24,-8,12,'#26372e');circle(c,24,-8,12,'#26372e');circle(c,-24,-8,8,'#7c7855');circle(c,24,-8,8,'#7c7855');for(const xx of [-24,24]){line(c,xx-8,-8,xx+8,-8,'#343b2e',2);line(c,xx,-16,xx,0,'#343b2e',2);}rect(c,-41,-33,82,19,'#655f42');for(let i=0;i<4;i++)rect(c,-38+i*21,-32,3,18,'#a39162');rect(c,-30,-43,50,11,'#596d58');rect(c,-20,-51,34,8,'#8b7453');line(c,42,-18,70,-8,'#8b7d54',3);break;
      case 'bones':rect(c,-14,-3,28,3,'#919981');rect(c,-19,-4,6,5,'#c0bba0');rect(c,12,-5,6,5,'#c0bba0');break;
      case 'cage':
        {const open=(this.game?.npcs||[]).some(n=>n.kind==='captive'&&n.rescued&&Math.abs(n.x-x)<50&&Math.abs(n.y-y)<70);
        rect(c,-22,-57,44,4,'#87907c');rect(c,-25,-5,50,5,'#6b7869');for(let i=0;i<5;i++){if(open&&i>0&&i<4)continue;rect(c,-21+i*10,-54,3,49,'#61756c');}line(c,-22,-57,0,-72,'#687e76',2);line(c,22,-57,0,-72,'#687e76',2);if(open){line(c,21,-54,42,-47,'#61756c',3);line(c,42,-47,42,-4,'#61756c',3);line(c,21,-5,42,-4,'#61756c',3);}else rect(c,-23,-31,46,3,'#3b5751');break;}
      case 'ruin':
        rect(c,-27,-90,20,90,'#3c5551');rect(c,13,-67,24,67,'#334d49');poly(c,[[-31,-91],[-12,-103],[1,-99],[0,-85],[-24,-81]],'#52665a');for(let i=0;i<5;i++)line(c,-26,-i*18,-8,-i*18,'#243f3c',2);rect(c,-23,-67,5,11,'#74806c');break;
      case 'bridgePost':rect(c,-4,-45,8,45,'#4d5140');rect(c,-6,-47,12,5,'#8e8962');for(let i=0;i<3;i++)rect(c,-6,-38+i*5,12,2,'#b4a878');break;
      case 'mushrooms':for(let i=0;i<3;i++){let xx=i*9-9,hh=6+i*3;rect(c,xx,-hh,3,hh,'#9ba68b');rect(c,xx-4,-hh-3,11,4,'#bd8661');rect(c,xx-1,-hh-5,5,2,'#dbac77');}break;
      default:break;
    }
    c.restore();
  }
  lantern(x,y){const c=this.c;this.glow(x,y,88,.26,'255,191,127');rect(c,x-6,y-9,12,17,'#3d4436');rect(c,x-4,y-6,8,11,'#d89b54');rect(c,x-2,y-5,4,9,'#ffe1a1');rect(c,x-8,y-10,16,3,'#79836d');rect(c,x-7,y+7,14,3,'#3c4538');line(c,x-4,y-11,x,y-17,'#8d957b',2);line(c,x+4,y-11,x,y-17,'#8d957b',2);}
  campfire(x,y,active=true){
    const c=this.c,t=this.time;if(active){this.glow(x,y-15,142,.31*(1+Math.sin(t*2.1)*.025),'255,177,111');this.groundGlow(x,y+3,178,.23);}
    for(let i=0;i<5;i++)circle(c,x-17+i*8,y-2+Math.sin(i)*3,5,'#7e8671');line(c,x-14,y-4,x+14,y-9,'#7d6848',5);line(c,x-13,y-10,x+13,y-3,'#4e4735',5);
    if(active){for(let i=0;i<4;i++){const xx=x-10+i*6,hh=13+((Math.floor(t*9)+i*3)%5)*3;poly(c,[[xx-4,y-7],[xx-4,y-hh+4],[xx,y-hh-4],[xx+4,y-hh+2],[xx+5,y-8]],i%2?'#f2b061':'#d57a40');rect(c,xx-1,y-15,4,10,'#ffe7ac');}for(let i=0;i<4;i++){const q=(t*.45+i*.28)%1;rect(c,x+Math.sin(t+i*7)*9,y-20-q*45,2,3,q<.7?'#f5bd74':'#865d3b');}}
  }
  checkpoint(cp){this.campfire(cp.x,cp.y,cp.active!==false);const c=this.c;line(c,cp.x+36,cp.y,cp.x+36,cp.y-58,'#5b604a',3);poly(c,[[cp.x+36,cp.y-57],[cp.x+57,cp.y-53],[cp.x+52,cp.y-40],[cp.x+36,cp.y-43]],cp.active?'#b88553':'#547260');rect(c,cp.x+42,cp.y-50,5,5,cp.active?'#ebc987':'#b6b692');}
  hook(h,game){
    const c=this.c,p=game.player,near=p&&Math.hypot(h.x-(p.x+p.w/2),h.y-(p.y+20))<330;
    const selected=game.hookCandidate===h||game.hookCandidate?.id===h.id||game.hookTarget?.id===h.id;
    line(c,h.x,h.y-28,h.x,h.y-7,'#6c7e71',2);circle(c,h.x,h.y,selected?9:7,selected?'#f8d78e':near?'#c5ad75':'#899d8a');circle(c,h.x,h.y,selected?5:3,'#223d3c');
    if(near){this.glow(h.x,h.y,selected?32:22,selected?.22:.1);rect(c,h.x-1,h.y-15,2,3,'#f4d398');}
    if(selected&&p&&!game.hookTarget&&game.mode==='playing'&&Math.hypot(h.x-p.x,h.y-p.y)<210){
      c.save();c.globalAlpha=.10;c.setLineDash([2,14]);line(c,p.x+p.w/2,p.y+16,h.x,h.y,'#edd3a0',2);c.restore();
      for(const s of [-1,1])line(c,h.x+s*13,h.y-5,h.x+s*16,h.y,'#edca85',2);
    }
  }
  runeIcon(symbol,x,y,color='#e8ca91',scale=1){
    const c=this.c;c.save();c.translate(x,y);c.scale(scale,scale);
    if(symbol==='sun'){
      circle(c,0,0,5,color);circle(c,0,0,2,'#344942');
      for(const [x,y]of [[0,-10],[0,10],[-10,0],[10,0]])rect(c,x-1,y-1,3,3,color);
      for(const [x,y]of [[-7,-7],[7,7],[-7,7],[7,-7]])rect(c,x-1,y-1,2,2,color);
    }else if(symbol==='tree'){
      rect(c,-1,-8,3,18,color);poly(c,[[0,-11],[-8,-2],[-4,-2],[-10,5],[10,5],[4,-2],[8,-2]],color);
      rect(c,-1,6,3,4,'#c9ac76');
    }else if(symbol==='flame'){
      poly(c,[[-6,7],[-9,0],[-5,-6],[-4,-1],[1,-11],[3,-5],[8,1],[5,7],[0,9]],color);
      poly(c,[[-2,7],[-3,2],[0,-3],[3,3],[2,7]],'#52614c');
    }else{
      poly(c,[[0,-9],[8,0],[0,9],[-8,0]],color);circle(c,0,0,3,'#334e47');
    }
    c.restore();
  }
  weightGlyph(x,y,color='#dfc18a',scale=1){
    const c=this.c;c.save();c.translate(x,y);c.scale(scale,scale);
    rect(c,-5,-12,10,3,color);rect(c,-5,-9,3,5,color);rect(c,2,-9,3,5,color);
    poly(c,[[-7,-6],[7,-6],[10,10],[-10,10]],color);
    c.restore();
  }
  mechanismLinks(game){
    const c=this.c;
    for(const puzzle of game.puzzles||[]){
      if(puzzle.kind!=='coupled')continue;
      const stones=(game.switches||[]).filter(s=>s.puzzle===puzzle.id).sort((a,b)=>a.index-b.index);
      for(let i=0;i<stones.length;i++){
        const a=stones[i],b=stones[(i+1)%stones.length];if(!a||!b||!this.visible(Math.min(a.x,b.x),Math.abs(a.x-b.x)))continue;
        const y=Math.max(a.y,b.y)+(i===stones.length-1?17:6),hot=a.activePulse>0&&b.activePulse>0;
        line(c,a.x,a.y-15,a.x,y,'#675d43',2);line(c,a.x,y,b.x,y,hot?'#d9b477':'#7a7051',2);line(c,b.x,y,b.x,b.y-15,'#675d43',2);
        if(hot){const t=(this.time*1.6)%1;rect(c,a.x+(b.x-a.x)*t-3,y-1,6,3,'#f1d5a0');}
      }
    }
    for(const bell of (game.switches||[]).filter(s=>s.kind==='bell')){
      const lever=game.switches.find(s=>s.id===bell.target),parts=this.world.platforms.filter(p=>p.phaseSwitch===bell.target);
      if(!lever||!this.visible(lever.x,bell.x-lever.x+160))continue;
      const railY=bell.y-69;
      line(c,lever.x+9,lever.y-30,lever.x+9,railY,'#7d795d',2);
      line(c,lever.x+9,railY,Math.max(...parts.map(p=>p.x+p.w/2),bell.x),railY,'#8b8566',2);
      for(const q of parts){const x=q.x+q.w/2;circle(c,x,railY,6,'#a28b5e');circle(c,x,railY,3,'#3b4e40');line(c,x,railY+4,x,q.y-3,q.enabled!==false?(q.phase===1?'#b7c8a4':'#b3a073'):'#655f49',2);}
      line(c,bell.x,railY,bell.x,bell.y-31,'#b29b6d',2);
      if(bell.activePulse>0){circle(c,bell.x,railY,7,'#e1c281');circle(c,bell.x,railY,3,'#52634d');}
    }
    for(const plate of game.plates||[]){
      const gate=(game.gates||[]).find(g=>g.requires===plate.id);if(!gate||!this.visible(plate.x,gate.x-plate.x+gate.w))continue;
      const y=plate.y+plate.h+8,hot=plate.pressed||gate.open;
      line(c,plate.x+plate.w/2,y,gate.x+gate.w/2,y,hot?'#c5ab73':'#75694f',3);
      line(c,gate.x+gate.w/2,y,gate.x+gate.w/2,plate.y-33,hot?'#b4aa75':'#75694f',2);
      for(let xx=plate.x+plate.w+18;xx<gate.x;xx+=44){rect(c,xx,y-3,7,6,'#465447');rect(c,xx+1,y-2,5,2,hot?'#e1c88a':'#aa9771');}
    }
  }
  pressurePlate(p){
    const c=this.c,x=p.x,y=p.y,w=p.w,h=p.h||10,down=p.pressed,secured=p.weight==='crate'||p.latched;
    // A solid bronze tray and a weight mark distinguish this from slotted fire grates.
    rect(c,x-6,y+h-5,w+12,9,'#26392f');rect(c,x-5,y+h-5,w+10,2,secured?'#e7c786':'#a48a61');
    rect(c,x,y+(down?5:1),w,5,secured?'#c3a16a':down?'#758c7b':'#9a8058');
    rect(c,x+3,y+(down?5:1),w-6,2,secured?'#ffe0a0':down?'#a7bba3':'#d6b780');
    for(const xx of [x-6,x+w+2]){rect(c,xx,y-2,4,12,secured?'#e4be7a':'#917b54');rect(c,xx,y-2,4,3,secured?'#ffe6b0':'#ceaf76');}
    const cx=x+w/2;this.weightGlyph(cx,y-14,secured?'#f4d493':'#ceb17a',.9);
    if(secured){this.glow(cx,y,72,.19,'255,196,126');this.groundGlow(cx,y+h,86,.2);}
  }
  crate(p){
    const c=this.c,x=p.x,y=p.y,w=p.w||44,h=p.h||44;
    this.shadow(x+w/2,y+h,w+10);rect(c,x,y,w,h,'#302f28');rect(c,x+3,y+3,w-6,h-6,'#7e6948');
    for(let i=0;i<4;i++){const xx=x+4+i*(w-8)/4;rect(c,xx,y+5,Math.max(3,(w-8)/4-2),h-10,i%2?'#897553':'#6e6047');rect(c,xx+1,y+8,2,h-17,'#a38b5e');}
    line(c,x+5,y+h-6,x+w-6,y+6,'#b09a6b',5);line(c,x+6,y+6,x+w-6,y+h-6,'#4e4c38',4);
    rect(c,x,y,w,4,'#b9a476');rect(c,x,y+h-4,w,4,'#5a5841');rect(c,x,y,4,h,'#a69267');rect(c,x+w-4,y,4,h,'#504d39');
    for(const xx of [x+3,x+w-7])for(const yy of [y+3,y+h-7]){rect(c,xx,yy,4,4,'#3b4b40');rect(c,xx,yy,2,2,'#c7bd91');}
    const cx=x+w/2,cy=y+h/2;
    const seated=(this.game.plates||[]).some(plate=>plate.weight==='crate'&&x+w>plate.x&&x<plate.x+plate.w&&Math.abs(y+h-plate.y-plate.h)<9);
    rect(c,cx-12,cy-14,24,28,'#3b4839');this.weightGlyph(cx,cy,seated?'#ffe0a0':'#d5bb83',.85);
    if(p.grabbed){c.save();c.strokeStyle='#e5c992';c.lineWidth=2;c.strokeRect(x-2,y-2,w+4,h+4);c.restore();}
  }
  objectiveStar(x,y){
    const c=this.c,v=y+Math.round(3*Math.sin(this.time*2.7));
    poly(c,[[x,v-12],[x+10,v],[x,v+12],[x-10,v]],'#292932');
    poly(c,[[x,v-10],[x+8,v],[x,v+10],[x-8,v]],'#ffda83');
    poly(c,[[x,v-6],[x+4,v],[x,v+6],[x-4,v]],'#8f511c');
    rect(c,x-1,v-2,2,4,'#fff4c4');
    this.glow(x,v,42,.27,'255,192,64');
  }
  switchObject(s,game){
    const c=this.c,x=s.x,y=s.y;
    if(s.kind==='beacon'){
      const lit=game.trail[s.flag];
      this.shadow(x,y,38);
      for(const side of [-1,1]){
        line(c,x+side*13,y,x-side*8,y-38,'#4e3530',6);
        line(c,x+side*11,y-1,x-side*10,y-38,'#ad7546',2);
      }
      poly(c,[[x-18,y-41],[x+18,y-41],[x+10,y-28],[x-10,y-28]],'#4e4236');
      rect(c,x-20,y-43,40,5,'#c79855');rect(c,x-12,y-31,24,3,'#856038');
      rect(c,x-8,y-19,16,5,'#458092');
      if(lit){
        for(let i=0;i<5;i++){
          const h=12+Math.sin(i*3+this.time*6)*5+(2-Math.abs(i-2))*6;
          rect(c,x+i*5-12,y-41-h,6,h,i%2?'#ffcd63':'#e57832');
        }
        rect(c,x-6,y-54,12,12,'#fff18b');this.glow(x,y-48,105,.43,'255,151,49');
      }else if(game.interaction?.id!==s.id)this.objectiveStar(x,y-71);
      return;
    }
    const puzzle=Array.isArray(game.puzzles)?game.puzzles.find(p=>p.id===s.puzzle):null;
    const answered=puzzle?.solved||(puzzle?.kind==='coupled'?puzzle.states?.[s.index]===puzzle.target?.[s.index]:puzzle?.sequence?.slice(0,puzzle.progress||0).includes(s.symbol));
    const parent=(game.switches||[]).find(q=>q.id===s.target),plate=(game.plates||[]).find(q=>q.id===s.target);
    const active=s.kind==='rune'?answered:s.latched||s.timer>0||(s.kind==='latch'&&(parent?.latched||plate?.latched));
    if(s.kind==='latch'&&!active&&game.interaction?.id!==s.id)this.objectiveStar(x,y-66);
    const error=s.errorPulse>0,col=error?'#e9987c':active?'#d1ddab':'#dec18a';
    if(active||s.activePulse>0||error)this.glow(x,y-33,58,error?.2:.16,error?'242,144,107':'255,203,139');
    if(s.kind==='bell'){
      const pulse=s.activePulse>0,mode=parent?.mode||0;const tilt=pulse?Math.sin(this.time*25)*.16:0;
      c.save();c.translate(x,y-17);c.rotate(tilt);
      line(c,0,-24,0,-14,'#b39a69',2);circle(c,0,-13,4,'#b4945e');
      poly(c,[[-11,13],[-9,-5],[-5,-12],[5,-12],[9,-5],[11,13]],'#9a683e');
      poly(c,[[-7,10],[-5,-5],[-2,-10],[3,-10],[6,10]],pulse?'#ffdda0':'#d5a765');
      rect(c,-14,10,28,5,'#d7b17a');rect(c,-12,10,24,2,'#f0d097');circle(c,0,17,4,'#e0c58f');
      for(let i=0;i<mode+1;i++)rect(c,-1-mode*3+i*6,-1,3,7,'#654830');
      if(pulse){line(c,-20,-7,-24,-10,'#f4d8a0',2);line(c,20,-7,24,-10,'#f4d8a0',2);}
      c.restore();return;
    }
    this.shadow(x,y,38);rect(c,x-20,y-5,40,5,'#506354');rect(c,x-14,y-10,28,5,'#75816a');
    if(s.kind==='rune'){
      poly(c,[[x-13,y-10],[x-17,y-47],[x-10,y-57],[x+10,y-57],[x+17,y-47],[x+13,y-10]],'#303e35');
      line(c,x-12,y-48,x-9,y-14,'#7a7a5a',3);rect(c,x-9,y-54,18,3,'#a89a72');
      circle(c,x,y-35,15,'#6d6c4d');circle(c,x,y-35,12,'#293e33');
      const symbol=puzzle?.kind==='coupled'?puzzle.symbols?.[puzzle.states?.[s.index]??puzzle.initial?.[s.index]??0]:s.symbol;
      this.runeIcon(symbol||s.symbol,x,y-35,col,.85);
      for(let i=0;i<(s.index??0)+1;i++)rect(c,x-((s.index??0)*3)-2+i*6,y-16,3,3,active?'#e5d7a4':'#928765');
      if(s.activePulse>0){c.save();c.globalAlpha=Math.min(.65,s.activePulse);c.strokeStyle='#f0cf91';c.lineWidth=2;c.strokeRect(x-18,y-53,36,36);c.restore();}
    }else{
      rect(c,x-12,y-31,24,20,'#4e4b38');rect(c,x-15,y-33,30,4,'#aa9464');
      if(s.kind==='latch'){
        rect(c,x-4,y-44,8,15,'#566959');line(c,x-8,y-42,x+8,y-42,col,4);
        circle(c,x,y-24,7,active?'#d4d7a0':'#9e926b');circle(c,x,y-24,3,'#33473d');
      }else{
        circle(c,x,y-25,10,'#a18c61');circle(c,x,y-25,6,'#384b3d');
        const handle=active?12:-12;line(c,x,y-25,x+handle,y-52,'#d0b886',4);circle(c,x+handle,y-52,4,col);
        line(c,x+9,y-25,x+24,y-12,'#8d8a67',2);
      }
      if(s.timer>0&&!s.latched){rect(c,x-24,y-66,48,5,'#172d2c');rect(c,x-23,y-65,46*clamp(s.timer/(s.duration||9),0,1),3,s.timer<2?'#ea9a73':'#ded6a0');}
      else if(active){for(let i=0;i<3;i++)rect(c,x-8+i*7,y-59,3,3,'#d9d6a7');}
    }
  }
  gate(g){
    const c=this.c,x=g.x,w=g.w||34;
    if(g.story){
      if(g.open)return;
      const bottom=g.floor,mid=x+w/2,t=this.time,top=this.camera.y-20;
      const pulse=.5+.5*Math.sin(t*2.7);
      c.save();c.globalAlpha=.16+pulse*.08;
      rect(c,x,top,w,bottom-top,'#51d4c7');c.globalAlpha=.45;
      for(const side of [-1,1])line(c,mid+side*7,top,mid+side*7,bottom,'#86ddcf',2);
      c.globalAlpha=.68;
      for(let i=0;i<15;i++){
        const f=(t*.19+hash(i,8))%1;
        const u=mid+Math.sin(i*8+f*10)*(10+hash(i,4)*10);
        rect(c,u,bottom-24-f*488,3,3+i%3,i%3?'#98ebd0':'#ffd584');
      }
      c.restore();
      rect(c,x-4,bottom-8,w+8,8,'#3f5b50');rect(c,x-6,bottom-10,w+12,4,'#c7ab69');
      rect(c,mid-6,bottom-126,12,116,'#244c48');rect(c,mid-4,bottom-126,3,116,'#709988');
      for(const off of [15,22,93,108,122])rect(c,mid-9,bottom-off,18,4,'#d7ad64');
      const sway=4*Math.sin(t*2.2);
      poly(c,[[mid-8,bottom-110],[mid+8,bottom-107],[mid+21,bottom-83],[mid+13,bottom-68],[mid+25+sway,bottom-45],[mid+12+sway,bottom-50],[mid+4,bottom-69],[mid+11,bottom-84]],'#3285a7');
      line(c,mid+15,bottom-86,mid+9,bottom-69,'#84cbda',3);
      rect(c,mid-11,bottom-110,23,9,'#4797b0');rect(c,mid-10,bottom-109,20,2,'#90d7dc');
      const sy=bottom-145+Math.sin(t*2.2)*3;
      poly(c,[[mid,sy-16],[mid+11,sy],[mid,sy+16],[mid-11,sy]],'#e4b466');
      poly(c,[[mid,sy-11],[mid+7,sy],[mid,sy+11],[mid-7,sy]],'#23665d');
      rect(c,mid-2,sy-5,4,10,'#b3ffe9');this.glow(mid,sy,78,.24+pulse*.1,'120,240,215');
      this.groundGlow(mid,bottom,56,.15);
      return;
    }
    const floor=this.world.platforms.filter(p=>p.x<=x+w&&p.x+p.w>=x&&p.y>270).reduce((y,p)=>Math.min(y,p.y),this.world.height||900);
    const base=Number.isFinite(floor)?floor:460;
    if(g.open){
      for(const xx of [x,x+w-5]){rect(c,xx,base-22,5,22,'#47624d');rect(c,xx-3,base-24,10,4,'#75936e');}
      circle(c,x+w/2,base-10,5,'#d5d9a5');return;
    }
    const top=Math.max(g.y||0,this.camera.y-20),bottom=Math.min((g.y||0)+(g.h||1000),this.camera.y+H+20);
    rect(c,x,top,w,bottom-top,'#303a2e');rect(c,x+2,top,5,bottom-top,'#83764f');rect(c,x+w-7,top,5,bottom-top,'#596248');
    for(let yy=Math.floor(top/40)*40;yy<bottom;yy+=40){line(c,x-2,yy,x+w+3,yy+32,'#95835a',5);line(c,x+w+1,yy+4,x-2,yy+36,'#455a40',5);rect(c,x+w*.4,yy+15,4,7,'#bd9c66');}
    const puzzle=(this.game.puzzles||[]).find(p=>p.id===g.requires);
    if(puzzle?.kind==='coupled'){
      // The target is carved into the gate itself, with matching one/two/three notches.
      const cx=x+w/2,cy=base-92;line(c,cx-43,cy-35,cx-43,cy,'#9b8a5d',2);line(c,cx+43,cy-35,cx+43,cy,'#9b8a5d',2);
      rect(c,cx-55,cy-24,110,50,'#3b3e2e');rect(c,cx-52,cy-21,104,44,'#6d6848');rect(c,cx-49,cy-18,98,36,'#343c2d');
      for(let i=0;i<puzzle.target.length;i++){
        const xx=cx-32+i*32;this.runeIcon(puzzle.symbols[puzzle.target[i]],xx,cy-3,'#e7c992',.9);
        for(let n=0;n<i+1;n++)rect(c,xx-i*3-1+n*6,cy+14,3,2,puzzle.states?.[i]===puzzle.target[i]?'#e9dbaa':'#8c8260');
      }
      this.glow(cx,cy,62,.13,'255,197,129');
    }else if(g.requires==='rescues:2'){
      const cx=x+w/2,cy=base-90,count=clamp(this.game.rescued||0,0,2);
      this.glow(cx,cy,62,.13,'255,196,131');
      rect(c,cx-37,cy-34,74,68,'#28382d');rect(c,cx-34,cy-31,68,62,'#8e7951');rect(c,cx-31,cy-28,62,56,'#303e31');
      for(let i=0;i<2;i++){
        const hx=cx-16+i*32,hy=cy-23,col=i<count?'#f3d9a1':'#819483';
        rect(c,hx-3,hy,6,6,col);rect(c,hx-5,hy+8,10,10,col);
        line(c,hx-5,hy+9,hx-8,hy+17,col,3);line(c,hx+5,hy+9,hx+8,hy+17,col,3);
        rect(c,hx-5,hy+18,3,7,col);rect(c,hx+2,hy+18,3,7,col);
      }
      // 3×5 pixel numerals keep the world-space 0/2 or 1/2 label crisp at every zoom.
      const glyphs={0:['111','101','101','101','111'],1:['010','110','010','010','111'],2:['111','001','111','100','111'],'/':['001','001','010','100','100']};
      for(const [i,ch] of `${count}/2`.split('').entries())for(let row=0;row<5;row++)for(let col=0;col<3;col++)if(glyphs[ch][row][col]==='1')rect(c,cx-16+i*12+col*3,cy+9+row*3,3,3,'#f3dbab');
    }else{
      this.glow(x+w/2,base-85,48,.11,'255,196,131');rect(c,x-8,base-108,w+16,48,'#26382b');rect(c,x-4,base-104,w+8,40,'#6b6949');
      if((this.game.plates||[]).some(p=>p.id===g.requires))this.weightGlyph(x+w/2,base-84,'#e7c992',1.1);
      else this.runeIcon('seal',x+w/2,base-84,'#e1ba76',1.25);
    }
  }
  hazard(h){
    const c=this.c,x=h.x,y=h.y,w=h.w||40,ht=h.h||20;
    if(h.type==='spikes'){
      rect(c,x,y+ht-5,w,5,'#3a4938');
      for(let xx=x;xx<x+w-4;xx+=13){
        poly(c,[[xx,y+ht-2],[xx+5,y],[xx+11,y+ht-2]],'#a1a48a');
        poly(c,[[xx+5,y],[xx+6,y+ht-4],[xx+11,y+ht-2]],'#526a5b');rect(c,xx+4,y+1,2,5,'#e0c596');
      }
      return;
    }
    if(h.type!=='vent')return;
    const base=y+ht;
    rect(c,x-3,base-9,w+6,10,'#38433a');rect(c,x,base-9,w,3,'#8d7653');
    for(let xx=x+2;xx<x+w;xx+=11){rect(c,xx,base-7,6,5,h.active?'#ec9354':h.warning?'#b56e47':'#172b2c');}
    if(h.active){
      this.glow(x+w/2,base-ht*.45,Math.max(w,ht)*.65,.18,'239,135,58');
      for(let i=0;i<Math.max(3,Math.floor(w/11));i++){
        const xx=x+5+i*11,fh=ht*(.72+.24*Math.sin(this.time*15+i*2));
        poly(c,[[xx-5,base-8],[xx-5,base-fh*.65],[xx-2,base-fh],[xx+3,base-fh*.8],[xx+6,base-8]],i%2?'#ce673a':'#e98d49');
        poly(c,[[xx-2,base-8],[xx,base-fh*.67],[xx+3,base-8]],'#f7c477');
      }
      // The hit region's top remains visible even between animated flame tongues.
      c.save();c.globalAlpha=.5;c.setLineDash([3,5]);line(c,x,y,x+w,y,'#e4b783',2);c.restore();
    }else{
      for(let i=0;i<3;i++){const t=(this.time*.5+i*.32)%1;c.globalAlpha=(1-t)*(h.warning?.5:.2);rect(c,x+w*.5+Math.sin(t*7+i)*w*.25,base-14-t*35,5+t*5,4+t*3,h.warning?'#efba79':'#9aa99a');}c.globalAlpha=1;
      if(h.warning){
        const pulse=Math.floor(this.time*8)%2;line(c,x+2,base-13,x+w-2,base-13,pulse?'#edb573':'#b77746',3);
        poly(c,[[x+w/2,base-43],[x+w/2-7,base-30],[x+w/2+7,base-30]],'#ebbc78');rect(c,x+w/2-1,base-39,2,4,'#6a4930');
      }
    }
  }
  bossPost(p,game){
    const c=this.c,x=p.x,y=p.y,armed=p.armedTimer>0&&!p.spent;
    this.shadow(x,y,45);
    if(p.spent){
      poly(c,[[x-18,y],[x-15,y-23],[x-7,y-29],[x-3,y-17],[x+4,y-25],[x+13,y-18],[x+18,y]],'#475344');
      line(c,x+14,y-9,x+31,y-21,'#8e8d65',6);rect(c,x-10,y-16,9,4,'#b3a574');return;
    }
    if(armed)this.glow(x,y-45,80,.22,'217,167,84');
    rect(c,x-10,y-92,20,92,'#484b34');rect(c,x-10,y-90,4,90,'#8a8053');rect(c,x+6,y-90,4,90,'#2b3c2b');
    for(const yy of [-78,-49,-20]){rect(c,x-14,y+yy,28,5,'#8e865c');rect(c,x-13,y+yy,25,2,'#c0ae76');}
    line(c,x-3,y-88,x+4,y-68,armed?'#efd08c':'#b0a177',3);line(c,x+4,y-68,x-5,y-53,'#242f26',3);
    line(c,x-10,y-88,x-32,y-112,'#8e9474',3);rect(c,x-39,y-128,19,20,'#637460');rect(c,x-36,y-126,13,4,'#abb18a');
    // A bronze release handle gives the trap the same interaction language as levers.
    circle(c,x+17,y-38,8,armed?'#e7c37a':'#9a9568');circle(c,x+17,y-38,4,'#2a4236');
    line(c,x+13,y-33,x+8,y-22,'#a8a47a',2);
    if(armed){rect(c,x-22,y-144,44,5,'#223b32');rect(c,x-21,y-143,42*clamp(p.armedTimer/(p.duration||4.8),0,1),3,'#ebc57e');}

  }
  sign(s){const c=this.c;rect(c,s.x-2,s.y-35,4,35,'#696a4e');poly(c,[[s.x-19,s.y-39],[s.x+13,s.y-39],[s.x+22,s.y-31],[s.x+13,s.y-24],[s.x-19,s.y-24]],'#806d49');rect(c,s.x-15,s.y-36,24,2,'#b0a074');rect(c,s.x-11,s.y-31,15,2,'#d4c18a');}
  shadow(x,y,w=30){const c=this.c;c.globalAlpha=.22;rect(c,x-w/2,y-1,w,4,'#071715');rect(c,x-w*.35,y-3,w*.7,3,'#071715');c.globalAlpha=1;}
  groundAt(x,y){let best=Infinity;for(const p of this.world.platforms||[])if(p.enabled!==false&&!(p.brokenTimer>0)&&x>=p.x&&x<=p.x+p.w&&p.y>=y-5&&p.y<best)best=p.y;return best;}
  player(p){
    const c=this.c,foot=p.y+p.h,mid=p.x+p.w/2,ground=this.groundAt(mid,foot);if(ground-foot<140)this.shadow(mid,ground,32-Math.min(13,(ground-foot)*.08));
    if(p.invuln>0&&Math.floor(this.time*15)%2===0)return;
    const moving=Math.abs(p.vx)>20&&p.onGround;const frame=Math.floor((p.animTime||this.time)*12)%4;const bob=moving?frame%2:Math.sin(this.time*2)*.3;
    c.save();c.translate(Math.round(mid),Math.round(foot));c.scale(p.facing||1,1);c.scale(2,2);
    if(p.dashTimer>0){c.globalAlpha=.22;poly(c,[[-9,-22],[-35,-18],[-27,-4],[-4,-2]],'#7bbaa0');c.globalAlpha=1;}
    let left=moving?[0,-3,0,3][frame]:0,right=moving?[0,3,0,-3][frame]:0;if(!p.onGround){left=-3;right=3;}if(p.ledge){left=-2;right=1;}
    // Backpack, arrow quiver and warm wind-tossed cloak.
    rect(c,-7,-20,4,11,'#413c31');line(c,-7,-18,-9,-27,'#b8ad83',1);line(c,-5,-18,-7,-27,'#968d68',1);rect(c,-10,-27,2,2,'#e0d4aa');
    poly(c,[[-4,-20],[-8,-17],[-9-(moving?3:0),-8],[-6,-3],[0,-5],[4,-6],[3,-17]],'#173d45');
    poly(c,[[-4,-18],[-7,-8],[-4,-4],[1,-6],[0,-18]],'#2a6970');rect(c,-6,-13,2,8,'#438b83');
    rect(c,-3+left,-7,3,7,'#293c3a');rect(c,1+right,-7,3,7,'#304946');rect(c,-4+left,-2,5,2,'#3b342d');rect(c,right,-2,6,2,'#493d2e');rect(c,-3+left,-3,3,1,'#9a875d');
    rect(c,-3,-19+bob,8,12,'#397d79');rect(c,2,-17+bob,3,9,'#508f80');rect(c,-3,-9,8,2,'#ab8452');rect(c,2,-9,2,3,'#e1bc77');
    rect(c,-3,-24+bob,7,7,'#bc9470');rect(c,3,-23+bob,3,5,'#ddba8a');rect(c,3,-20+bob,1,1,'#28332e');
    poly(c,[[-4,-26+bob],[2,-27+bob],[5,-25+bob],[5,-23+bob],[-1,-23+bob],[-1,-20+bob],[-4,-21+bob]],'#182e32');rect(c,-4,-24+bob,2,6,'#203b3c');rect(c,-4,-27+bob,7,1,'#3d5550');
    // Saffron-copper scarf is the player's persistent silhouette accent.
    rect(c,-3,-18+bob,9,3,'#bd674e');rect(c,0,-18+bob,5,1,'#e29462');poly(c,[[-3,-18+bob],[-10,-17+bob],[-17-(moving?3:0),-19+Math.sin(this.time*9)*2],[-12,-15],[-4,-15]],'#a65043');
    const attack=p.attackTimer>0&&!(p.shootCooldown>.25);
    if(p.ledge){
      rect(c,4,-23,3,11,'#4e8c7d');rect(c,4,-27,3,5,'#dab589');line(c,5,-25,8,-27,'#edc99a',2);
      rect(c,-6,-22,3,8,'#2b6569');rect(c,-6,-24,3,4,'#c29d78');
    }else if(p.grabbing){rect(c,4,-17,9,3,'#548d79');rect(c,12,-17,3,4,'#d9b489');rect(c,-2,-13,13,3,'#397b74');rect(c,10,-13,3,3,'#cfa97f');
    }else if(attack){rect(c,4,-16,8,3,'#548d79');rect(c,11,-16,3,3,'#d5af80');line(c,13,-16,25,-20,'#e6d8b0',2);rect(c,13,-18,2,5,'#b58d55');
      c.globalAlpha=.5;line(c,24,-27,29,-19,'#f8e6b1',2);line(c,29,-19,27,-10,'#f8e6b1',2);c.globalAlpha=1;
    }else if(p.shootTimer>0||p.shootCooldown>.25){rect(c,4,-16,8,3,'#4c897a');rect(c,11,-16,3,3,'#d9b589');line(c,14,-25,17,-16,'#c6a574',1);line(c,17,-16,14,-7,'#c6a574',1);line(c,14,-25,14,-7,'#ddd1aa',1);}
    else {let arm=moving?[1,0,-1,0][frame]:0;rect(c,4,-15+arm,3,7,'#2e6768');rect(c,4,-9+arm,3,3,'#cba37c');line(c,7,-20,10,-14,'#ad925e',1);line(c,10,-14,7,-7,'#ad925e',1);line(c,7,-20,7,-7,'#b7b28b',1);}
    rect(c,7,-8,4,6,'#795b3d');rect(c,8,-7,2,4,'#ffe0a2');rect(c,7,-9,4,1,'#b89361');
    c.restore();
    if(p.ledge?.platform){const q=p.ledge.platform,edge=Math.abs(p.x+p.w/2-q.x)<Math.abs(p.x+p.w/2-(q.x+q.w))?q.x:q.x+q.w;line(c,mid+4*p.facing,p.y+12,edge,p.y+4,'#438a7e',5);rect(c,edge-3,q.y-2,7,4,'#e6c095');}
    if(!p.onGround&&!p.ledge&&p.dashReady===true){rect(c,mid-3,foot+7,6,2,'#b5dfcd');}
  }
  npc(n,game){
    if(n.hidden)return;if(n.kind==='donkey'){this.donkey(n.x,n.y);return;}
    const c=this.c,x=n.x,y=n.y;this.shadow(x,y,27);
    const isNara=n.kind==='nara',elder=n.kind==='elder',robe=isNara?'#a96e55':elder?'#768170':n.rescued?'#668579':'#788075';
    if(((isNara&&!game.trail?.nara)||(n.rescue&&!n.rescued))&&game.interaction?.id!==n.id){
      this.objectiveStar(x,y-(isNara?66:92));
    }
    c.save();c.translate(x,y);c.scale(2,2);
    const ht=isNara?21:25,bob=Math.floor(this.time*1.6+hash(x,3)*3)%2;
    rect(c,-5,-ht+7,10,ht-10,robe);rect(c,-3,-3,3,3,'#34413a');rect(c,2,-3,3,3,'#34413a');
    rect(c,-4,-ht+1,8,7,'#c4a27d');rect(c,-5,-ht,9,3,elder?'#acb29a':'#273d3e');rect(c,-5,-ht+2,2,7,elder?'#bac1a5':'#283e3c');rect(c,3,-ht+4,1,1,'#2e352e');
    if(elder){rect(c,0,-ht+8,5,6,'#bac0a0');line(c,8,-ht+4,8,0,'#937e57',2);}
    if(isNara){rect(c,-6,-ht+5,2,12,'#253d3d');rect(c,-6,-ht+14,2,3,'#e0ae73');rect(c,-3,-11,8,7,'#cfbf8e');line(c,-2,-10,3,-10,'#8f8769',1);rect(c,-6,-ht+8,13,2,'#d5ae70');}
    else{rect(c,-6,-ht+9,2,9,'#526557');rect(c,5,-ht+9,2,9,'#526557');rect(c,-4,-9,9,2,'#9b895a');}
    c.restore();

  }
  donkey(x,y){
    const c=this.c;this.shadow(x,y,49);c.save();c.translate(x,y);c.scale(2,2);
    rect(c,-11,-15,19,10,'#687772');rect(c,-8,-16,13,3,'#86938a');rect(c,-11,-9,3,9,'#4c5c56');rect(c,-7,-8,3,8,'#6c7b70');rect(c,3,-8,3,8,'#4c5c56');rect(c,6,-8,3,8,'#6c7b70');
    poly(c,[[5,-14],[8,-23],[13,-23],[14,-16],[18,-14],[18,-10],[9,-10]],'#87958a');rect(c,8,-31,3,10,'#7a8b80');rect(c,12,-30,3,8,'#9da899');rect(c,9,-29,1,5,'#b7b79b');rect(c,13,-28,1,5,'#c6bea2');rect(c,12,-20,2,2,'#172e2e');rect(c,15,-13,4,3,'#a2ad9d');
    rect(c,-6,-16,9,9,'#80614c');rect(c,-5,-16,7,2,'#c09c68');rect(c,-4,-13,5,5,'#a3855b');line(c,-11,-14,-14,-5+Math.sin(this.time*2)*2,'#3a4f47',2);c.restore();
  }
  enemy(e){const c=this.c;this.shadow(e.x+e.w/2,e.y+e.h,e.w);c.save();c.translate(Math.round(e.x+e.w/2),Math.round(e.y+e.h));c.scale(e.facing||((e.vx||0)<0?-1:1),1);if(e.hitTimer>0)c.globalAlpha=.55;
    if(e.type==='crow'){
      c.translate(0,-e.h/2);c.scale(2,2);const flap=Math.floor(this.time*10+e.x*.01)%3;
      poly(c,[[-7,0],[-11,flap===0?-9:flap===1?-4:5],[-4,-4],[3,-3],[8,1],[5,5],[-4,4]],'#26333d');
      poly(c,[[-4,-2],[2,flap===0?-13:flap===1?-6:6],[8,flap===0?-12:flap===1?-3:10],[3,3]],'#48535a');rect(c,4,-5,6,6,'#24343b');rect(c,7,-4,2,2,'#d9b871');poly(c,[[10,-2],[15,0],[10,1]],'#8a9a88');rect(c,-4,4,5,3,'#69796f');line(c,-4,7,-7,10,'#9aa38a',1);
    }else if(e.type==='root'){
      c.scale(2,2);for(let i=0;i<5;i++){let xx=-13+i*6;line(c,xx,-4,xx+(i-2)*3,0,'#647450',3);}poly(c,[[-11,-2],[-12,-15],[-8,-23],[5,-24],[11,-17],[11,-2]],'#5a5e3f');rect(c,-8,-20,3,17,'#757b50');rect(c,5,-18,3,14,'#353f2e');rect(c,-6,-15,3,3,'#dfb56c');rect(c,3,-15,3,3,'#dfb56c');rect(c,-6,-9,12,4,'#1b2b24');rect(c,-4,-9,3,2,'#cbbd8c');rect(c,3,-9,2,2,'#cbbd8c');for(let i=0;i<3;i++){rect(c,-9+i*6,-25+i%2*2,3,6,'#7e8860');}if(e.phase==='attack'){line(c,8,-14,28,-11,'#74815a',4);poly(c,[[27,-12],[31,-17],[30,-10],[35,-8],[27,-7]],'#a6a572');}else if(e.phase==='windup'){rect(c,-7,-15,5,3,'#efd48a');rect(c,2,-15,5,3,'#efd48a');}
    }else{
      c.scale(2,2);const step=Math.floor(this.time*9)%2;for(let i=0;i<4;i++){rect(c,-10+i*6,-5,3,5-(i%2===step?2:0),'#5f6a4b');}poly(c,[[-14,-7],[-10,-15],[-4,-19],[7,-17],[14,-11],[12,-4],[-10,-3]],'#75754c');for(let i=0;i<5;i++){let xx=-10+i*5;poly(c,[[xx-2,-12],[xx,-22+(i%2)*5],[xx+3,-13]],i%2?'#9d9864':'#b3ab77');}rect(c,9,-11,7,6,'#4f6045');rect(c,11,-11,2,2,'#e5bf7b');poly(c,[[16,-8],[20,-6],[15,-5]],'#a39c68');rect(c,-7,-12,5,3,'#969367');
    }c.restore();}
  boss(b){
    const c=this.c,x=b.x+b.w/2,y=b.y+b.h;this.shadow(x,y,b.w*.85);
    if(b.phase==='feint'){this.glow(x,y-42,86,.12,'245,185,99');line(c,x-27,y-112,x-17,y-117,'#dfba80',3);line(c,x+17,y-117,x+27,y-112,'#dfba80',3);}
    if(b.phase==='windup'){
      this.glow(x,y-30,130,.14,'229,132,70');for(let i=0;i<3;i++)line(c,x-35+i*30,y-115,x-32+i*30,y-128,'#e8b173',3);
      for(let i=0;i<4;i++){const xx=x+(b.facing||1)*(b.w*.48+18+i*24);rect(c,xx-7,y-3,14,2,i%2?'#c98958':'#e0ad6d');}
    }
    if(b.phase==='stunned'){for(let i=0;i<3;i++){const a=this.time*3+i*2;rect(c,x+Math.cos(a)*28,y-b.h-16+Math.sin(a)*7,4,4,'#e0c583');}}
    if(b.phase==='recover'){for(let i=0;i<3;i++)rect(c,x-23+i*23,y-8-((this.time*13+i*11)%23),3,3,'#a4a17b');}
    if(b.hp<=b.maxHp*.5&&b.phase!=='stunned'){
      this.glow(x+(b.facing||1)*b.w*.33,y-70,35,.12,'214,105,66');
    }
    if(b.phase==='charge'){for(let i=0;i<4;i++){const xx=x-(b.facing||1)*(b.w*.4+i*12);rect(c,xx,y-6-i%2*4,7,3,'#8f9173');}}
    c.save();c.translate(x,y);c.scale(-(b.facing||-1),1);
    if(this.loaded.orgoli){
      const img=this.assets.orgoli;const scale=Math.min((b.w+42)/img.width,(b.h+28)/img.height);const iw=img.width*scale,ih=img.height*scale;let by=b.phase==='charge'?Math.sin(this.time*22)*3:b.phase==='windup'?3:b.phase==='feint'?-2:Math.sin(this.time*2)*1;
      if(b.hitTimer>0)c.globalAlpha=.62;c.drawImage(img,-iw/2,-ih+by,iw,ih);c.globalAlpha=1;
    }else this.tiger(b);
    c.restore();
  }
  tiger(b){
    const c=this.c; c.scale(2,2); const moving=b.phase==='charge',stride=moving?Math.sin(this.time*17)*5:0;
    // Compact fallback follows the approved massive saber-toothed tiger silhouette.
    const tail=[[32,-36],[47,-46],[53,-60],[48,-68],[41,-68]];for(let i=0;i<tail.length-1;i++)line(c,...tail[i],...tail[i+1],i%2?'#b98540':'#d6a356',5);
    poly(c,[[-38,-10],[-39,-33],[-30,-46],[-13,-51],[17,-46],[34,-35],[38,-14],[28,-7],[-12,-7]],'#bd8748');
    poly(c,[[-27,-39],[-14,-48],[17,-42],[29,-34],[12,-31],[-11,-34]],'#d8a758');
    for(let i=0;i<6;i++){const xx=-20+i*9;poly(c,[[xx,-44+i%2*3],[xx+5,-42],[xx+1,-31],[xx+6,-21],[xx+2,-16],[xx-6,-30]],'#3a352b');}
    for(const [xx,ph] of [[-26,stride],[-11,-stride],[20,-stride],[32,stride]]){rect(c,xx+ph,-19,9,17,'#ba8b50');rect(c,xx-3+ph,-5,16,6,'#e2c491');rect(c,xx+ph,-2,2,3,'#f5dfb0');rect(c,xx+5+ph,-2,2,3,'#f5dfb0');}
    poly(c,[[-39,-43],[-48,-36],[-50,-18],[-43,-8],[-25,-10],[-20,-28],[-25,-43]],'#dfbc7d');
    poly(c,[[-44,-35],[-51,-28],[-46,-10],[-37,-6],[-27,-15],[-25,-32]],'#a2763f');
    rect(c,-47,-31,8,4,'#f4cd7e');rect(c,-46,-30,3,3,'#1c302c');rect(c,-46,-23,8,4,'#413d30');rect(c,-47,-19,18,9,'#382b25');rect(c,-45,-20,4,10,'#f0dba5');rect(c,-34,-20,3,8,'#e2c58e');rect(c,-44,-12,9,3,'#ac6e51');
    poly(c,[[-41,-45],[-43,-54],[-34,-51],[-31,-44]],'#e5c087');rect(c,-40,-50,4,5,'#665442');poly(c,[[-26,-44],[-20,-51],[-17,-46],[-20,-36]],'#e2bd80');
    for(let i=0;i<4;i++)poly(c,[[-31+i*4,-44],[-28+i*4,-51-(i%2)*4],[-24+i*4,-40]],'#e4ce9b');
  }
  collectible(item){const c=this.c,x=item.x,y=item.y+Math.sin(this.time*2.7+item.x*.02)*4;
    if(item.type==='heart'){this.glow(x,y,25,.12,'216,129,90');poly(c,[[x,y+7],[x-8,y-1],[x-8,y-6],[x-3,y-8],[x,y-5],[x+3,y-8],[x+8,y-6],[x+8,y-1]],'#d88c70');rect(c,x-5,y-5,3,2,'#f3c393');}
    else if(item.type==='page'){this.glow(x,y,27,.13);rect(c,x-7,y-10,14,19,'#d4c394');rect(c,x-5,y-8,10,15,'#ecdbac');for(let i=0;i<3;i++)rect(c,x-3,y-5+i*4,6,2,'#9a936b');rect(c,x+3,y+5,4,4,'#b3a675');}
    else{this.glow(x,y,24,.16);poly(c,[[x,y-9],[x+5,y-3],[x+6,y+3],[x,y+9],[x-5,y+3],[x-4,y-3]],'#bd7e43');poly(c,[[x,y-8],[x+3,y-2],[x,y+5],[x-3,y+1]],'#f1ca79');rect(c,x-1,y-3,2,5,'#ffedb7');}
  }
  arrow(a){const c=this.c;c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.vy||0,a.vx||1));line(c,-15,0,8,0,'#cfb783',2);poly(c,[[9,0],[3,-3],[3,3]],'#e5e0be');line(c,-14,0,-18,-3,'#b0c0ac',2);line(c,-14,0,-18,3,'#b0c0ac',2);c.restore();}
  exit(e,game){
    // Roof and ribbons are part of the static pass. Only lights move here.
    this.lantern(e.x-42,e.y-94);this.lantern(e.x+42,e.y-94);
    if(game.boss?.defeated){
      this.glow(e.x,e.y-40,132,.25);
      for(let i=0;i<8;i++)rect(this.c,e.x-29+i*8,e.y-9-((this.time*14+i*17)%90),2,3,'#e4c58c');
    }
  }
  atmosphere(game){
    const c=this.c,t=this.time,cx=this.camera.x,cy=this.camera.y;
    // Low-density motes and distant light snow; silhouettes remain crisp and readable.
    for(let i=0;i<32;i++){const speed=.7+hash(i,3),x=((hash(i,1)*1100+t*speed*5-cx*.22)%1100+1100)%1100-60,y=((hash(i,8)*590+t*speed*4+Math.sin(t*.4+i)*9-cy*.05)%590+590)%590-25;c.globalAlpha=.18+hash(i,9)*.25;rect(c,x,y,i%8===0?3:2,2,i%5===0?'#d7b57d':'#a8bbb0');}c.globalAlpha=1;
    const vignette=c.createLinearGradient(0,0,0,H);vignette.addColorStop(0,'rgba(28,20,27,.21)');vignette.addColorStop(.18,'rgba(4,13,20,0)');vignette.addColorStop(.78,'rgba(4,13,20,0)');vignette.addColorStop(1,'rgba(21,27,25,.22)');c.fillStyle=vignette;c.fillRect(0,0,W,H);
    // Foreground leaves give the scene depth without covering the playable route.
    c.globalAlpha=.65;for(let i=0;i<6;i++){const x=i*210-(cx*.6%210),y=H-6;poly(c,[[x,y+8],[x+5,y-14],[x+11,y-3],[x+17,y-27],[x+21,y-5],[x+34,y-16],[x+29,y+8]],'#0b252b');}c.globalAlpha=1;
  }
}
