// Painted on the same two-world-unit pixel grid as the actors. Only the scenery
// in sight is baked, and each patch survives checkpoint resets and map travel.
const seed=(i,j=0)=>{const a=Math.sin(i*12.9898+j*78.233)*43758.5453;return a-Math.floor(a);};
const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
function box(c,x,y,w,h,ink){
  c.fillStyle=ink;c.fillRect(Math.round(x),Math.round(y),w,h);
}
function face(c,ink,...points){
  c.fillStyle=ink;c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fill();
}
function stroke(c,x,y,u,v,ink,width=2){
  c.beginPath();c.strokeStyle=ink;c.lineWidth=width;c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function mirror(c,paint){
  c.save();paint(1);c.scale(-1,1);paint(-1);c.restore();
}

// Round felt walls, a roof ring, tied felt panels and a timber door.
function yurt(c){
  face(c,'#484944',-67,0,-65,-43,-15,-67,16,-67,67,-43,68,0);
  box(c,-64,-43,128,40,'#b4a584');box(c,-64,-43,15,40,'#746f60');
  box(c,-49,-43,17,40,'#998e74');box(c,45,-43,15,40,'#c6af87');
  for(const z of [-38,-30,-9])box(c,-65,z,130,3,z===-30?'#7b5541':'#71513d');
  for(let x=-58;x<61;x+=12){
    box(c,x,-35,7,3,'#905949');box(c,x+2,-36,3,5,'#905949');
  }
  face(c,'#73695a',-70,-43,-16,-69,17,-69,71,-43,34,-39,-46,-39);
  face(c,'#aca083',-52,-43,-13,-68,12,-68,51,-42,7,-40);
  face(c,'#cfb793',-18,-43,-5,-66,12,-66,36,-43);
  for(const dx of [-60,-35,-6,32,55])stroke(c,dx/4,-67,dx,-42,'#85765c');
  box(c,-16,-70,33,5,'#62513f');box(c,-13,-72,27,2,'#bfa67d');
  box(c,-10,-87,9,19,'#52483d');box(c,-12,-87,13,3,'#9b865e');
  box(c,-13,-34,29,34,'#714532');box(c,-15,-35,33,5,'#a16242');
  box(c,-9,-29,21,29,'#3f3930');box(c,-6,-26,15,22,'#bb7445');
  for(const x of [-4,3]){box(c,x,-24,5,8,'#f1bd76');box(c,x,-13,5,7,'#8a5336');}
  box(c,-15,-3,32,3,'#877253');
}
function larch(c,x,base,h){
  c.save();c.translate(x,base);c.scale(h/300,h/300);
  face(c,'#3a3b35',-10,0,-4,-251,1,-292,6,-114,13,0);
  stroke(c,3,-211,6,-12,'#70513b',4);
  for(let i=0;i<22;i++){
    const side=i%2?1:-1,y=-70-i*10,s=side*(78-i*3)*(.6+seed(i,x)*.55);
    stroke(c,0,y,s,y-23,'#4e4536',4);
    for(let n=0;n<6;n++){
      const dx=s*(.25+n*.15),dy=y-21-n*2+seed(n,i)*12;
      const w=(10+seed(n,i+12)*17)*(1-i/35);
      box(c,dx-w/2,dy,w,13,'#50523a');
      box(c,dx-w/2,dy-5,w,9,i%3?'#705534':'#825e38');
      box(c,dx-w/2+3,dy-8,w*.67,6,side>0?'#ab783c':'#8c6637');
      if(seed(n,i)>.45)box(c,dx+2,dy-10,4,3,'#d7984f');
    }
  }
  c.restore();
}
function cedarGrove(c){
  for(const [x,h] of [[-505,288],[-424,365],[-326,263],[-208,315],[-8,240],[127,355],[264,304],[411,247],[475,295]])larch(c,x,460,h);
}
function crag(c,x,y,w,h,dark,mid,light){
  c.save();c.translate(x,y);c.scale(w/100,h/100);
  const cut=seed(x,y)*13,lip=seed(y,h)*14;
  face(c,dark,-55,100,-45,72,-47,43,-30,29,-25,7,-9,0,9,3,12+cut,13,
    26,17,33,37,33+lip,41,38,53,43,55,55,100);
  c.clip();
  face(c,mid,-8,0,9,3,18,14,26,17,36,49,43,52,55,100,11,100,17,65,-10,40,4,29);
  face(c,light,-8,0,9,3,18,14,26,17,35,48,9,26,2,24,7,16);
  face(c,mid,-33,45,-26,11,-11,2,-14,19,-28,43,-29,66,-39,76);
  face(c,dark,20,78,26,41,38,88,31,76,29,91);
  // Chipped vertical ledges break up repeating faces without bright rims
  // that could be mistaken for reachable footholds.
  for(let i=0;i<15;i++){
    const u=seed(i,x)*47-23,v=seed(y,i)*68+14;
    const a=seed(i,y)*8+3,b=seed(x,i)*10+3;
    face(c,i%2?mid:dark,u,v,u+a,v-2,u+a+1,v+b*.4,u+a*.5,v+b,u,v+b+1);
    if(i%4===0)face(c,light,u,v,u+a,v-2,u+a*.5,v,u+2,v+2);
  }
  c.restore();
}
function falls(c){
  face(c,'#294751',-380,715,-336,281,-244,261,-163,285,-103,263,104,224,175,196,267,237,345,228,398,715);
  for(const [x,y,w] of [[-503,133,296],[-292,182,175],[-73,211,284],[182,166,224],[390,226,344]]){
    crag(c,x,y,w,740-y,'#233c4d','#2d4d60','#4b6670');
  }
  for(const [x,y] of [[-156,287],[265,236]]){
    for(let i=0;i<35;i++){
      const u=x-90+seed(x,i)*180;
      const v=y+seed(i,x)*180;
      box(c,u,v,3+seed(i,12)*13,7+seed(i,17)*45,i%2?'#314e5a':'#29414f');
    }
    face(c,'#2d5363',x-24,y-6,x+20,y,x+29,707,x-44,707);
    box(c,x-24,y-1,45,5,'#527580');
    for(let i=0;i<10;i++){
      const u=x+i*4-22,v=y+seed(x,i)*6;
      box(c,u,v,4,690-v,['#416574','#608491','#4f7584'][i%3]);
      box(c,u,v+10,4,22+seed(i,15)*85,'#70969c');
    }
    for(let i=0;i<64;i++)box(c,x-71+seed(x,i)*130,520+seed(i,x)*54,6+seed(i,14)*19,4,'#537784');
  }
}
function roof(c,w){
  c.save();c.scale(w/100,w/100);
  mirror(c,()=>{
    face(c,'#2a292b',-2,-38,30,-35,63,-21,92,-20,102,-32,98,-12,85,-4,-2,3);
    face(c,'#3e5a5e',-2,-41,25,-40,48,-30,79,-22,95,-24,87,-13,60,-10,-2,-7);
    face(c,'#597578',0,-39,17,-39,43,-30,65,-24,43,-26,14,-33);
    for(let x=6;x<80;x+=10)stroke(c,x*.58,-36+x*.17,x,-8-x*.05,'#344e56',3);
    stroke(c,0,-6,85,-11,'#bd8b52',4);stroke(c,85,-11,98,-24,'#ad7747',3);
    box(c,63,-4,11,8,'#825234');box(c,68,-7,4,7,'#c3985d');
  });
  box(c,-37,-43,74,6,'#354145');box(c,-39,-45,78,3,'#b9894d');
  box(c,-4,-60,8,19,'#9b6c3e');face(c,'#dfad62',0,-68,7,-54,0,-50,-7,-54);
  c.restore();
}
function belfry(c){
  // The actual bell hangs below the eaves; leave its arrow lane unobstructed.
  for(const side of [-1,1]){
    const x=side*81;
    box(c,x-6,259,12,351,'#273b3d');box(c,x-2,260,5,349,'#3d5050');
    stroke(c,x,326,side*40,263,'#465250',7);box(c,x-10,272,20,8,'#664d3c');
    box(c,side*352-5,158,10,470,'#334647');box(c,side*352-8,161,16,6,'#7c7352');
    stroke(c,x,290,side*352,177,'#5d655b',3);
    for(let i=0;i<8;i++){
      const xp=side*(96+i*30),yp=284-i*12.5;
      box(c,xp,yp,5,11+seed(i,side)*29,['#425f71','#755744','#8b794e'][i%3]);
    }
  }
  box(c,-95,257,190,10,'#614a36');box(c,-75,267,150,6,'#322f2c');
  box(c,-4,268,8,29,'#725c40');
  c.translate(0,260);roof(c,111);
}
function furnace(c){
  for(let i=0;i<10;i++){
    const x=i*93-415,y=162+seed(i,24)*109+(i-4.5)**2*6;
    crag(c,x,y,148+seed(i,72)*92,630-y,'#302f30','#453635','#624034');
    if(i%3===0)continue;
    const u=x+6;
    stroke(c,u,y+46,u+12,y+104,'#995138',4);
    stroke(c,u+12,y+104,u-5,y+135,'#813f2e',3);
    stroke(c,u-5,y+135,u+18,y+215,'#a35635');
  }
}
function watchtower(c){
  crag(c,0,230,252,512,'#273a43','#3b5055','#736653');
  crag(c,-126,365,110,342,'#23373c','#30454b','#655e49');
  for(const x of [-38,-18,18,38])box(c,x-3,165,6,82,'#3c3431');
  for(const sign of [-1,1])stroke(c,sign*34,238,-sign*34,205,'#635044',4);
  box(c,-39,157,78,43,'#3b3330');box(c,-35,162,70,30,'#ab7042');
  for(const x of [-30,-14,8,26])box(c,x,163,9,24,'#c28a4e');
  for(const x of [-36,-18,0,18,36])box(c,x,158,5,35,'#594239');
  box(c,-48,199,96,7,'#413832');
  c.translate(0,159);roof(c,65);
  box(c,-44,-61,3,102,'#584235');
  face(c,'#974d39',-44,-58,-81,-44,-120,-50,-94,-30,-45,-46);
  stroke(c,-45,-56,-81,-42,'#d18a4d');
}
function sanctuary(c){
  // The face is carved into layered stone. The jaws open into the play space.
  mirror(c,side=>{
    crag(c,side===1?334:360,152,385,456,'#192f36','#293e46','#4c5050');
    face(c,'#23323a',-2,47,83,60,159,86,236,121,306,206,339,372,403,535,-2,535);
    face(c,'#172a32',-2,193,113,196,211,287,278,475,-2,480);
    face(c,'#2e4046',-2,52,95,65,112,96,159,75,193,81,200,125,179,164,217,243,203,281,170,239,125,219,85,233,-2,206);
    face(c,'#192931',128,103,170,91,181,99,173,141);
    face(c,'#1b2b34',-1,74,69,88,53,97,-2,89);
    face(c,'#23323a',0,103,51,108,33,121,0,114);
    face(c,'#202e35',16,137,123,111,85,145,137,146,101,166,44,159);
    face(c,'#88542f',49,146,96,131,84,145,65,151);
    face(c,'#de9951',58,146,87,136,77,145,67,148);
    box(c,69,140,4,8,'#352f2d');
    face(c,'#405054',0,120,23,126,37,158,89,181,64,203,0,184);
    face(c,'#526063',21,187,78,170,120,182,129,207,87,220,48,213,3,200);
    face(c,'#28323a',0,178,34,182,25,196,0,207);
    face(c,'#6c685b',76,216,111,211,106,237,85,266);
    face(c,'#464944',76,216,92,215,85,266);
    for(let i=0;i<3;i++)face(c,'#202e34',133,163+i*22,184,147+i*29,195,169+i*28);
    for(let i=0;i<26;i++)box(c,32+seed(i,side)*116,76+seed(i,22)*30,3+seed(i,1)*11,3,'#4b5651');
  });
}
function pass(c){
  for(const side of [-1,1]){
    const x=side*62;
    box(c,x-8,312,17,148,'#52372d');box(c,x-5,315,9,143,'#9b5032');
    box(c,x+2,315,3,140,'#d38a4e');box(c,x-12,436,25,24,'#31403c');
    for(const y of [327,342,424])box(c,x-10,y,21,5,'#b68c4f');
    stroke(c,x,358,side*31,319,'#833c29',7);
    const end=side<0?310:177;
    for(let i=0;i<end;i+=3){
      const f=i/end,xx=x+side*i,yy=325+Math.sin(f*Math.PI)*56-42*f;
      box(c,xx,yy,4,3,'#91825c');
      if(i%21!==0)continue;
      const len=18+seed(i,side)*41;
      const col=['#487081','#6d92a8','#a85a40','#c3ae76','#386081'][(i/21)%5];
      face(c,col,xx-5,yy,xx+9,yy,xx+5,yy+len*.6,xx+9,yy+len,xx-4,yy+len-4,xx-7,yy+len*.5);
      box(c,xx-4,yy+4,10,3,'#bcb68e');
    }
    box(c,x+side*end-3,269,6,191,'#63513f');
  }
  box(c,-87,307,174,13,'#754332');box(c,-93,306,186,4,'#c38d51');
  box(c,-42,321,84,8,'#9a5837');box(c,-18,312,36,26,'#354a48');
  face(c,'#ecc181',0,315,10,325,0,335,-10,325);
  c.translate(0,305);roof(c,124);
}

const patches=[
  // anchor, width, top, bottom, depth, painting
  [1740,1200,64,480,.84,cedarGrove],
  [3250,1360,120,764,.74,falls],
  [4660,746,160,640,1,belfry],
  [5880,1100,100,680,.85,furnace],
  [6730,500,74,765,.68,watchtower],
  [7880,1168,38,650,.81,sanctuary],
  [9160,764,190,460,1,pass],
];
function image(patch){
  if(patch.canvas)return patch.canvas;
  const [,width,top,bottom,,paint]=patch;
  const canvas=document.createElement('canvas');
  canvas.width=width/2;canvas.height=Math.ceil((bottom-top)/2);
  const c=canvas.getContext('2d');
  c.setTransform(.5,0,0,.5,width/4,-top/2);
  paint(c);
  patch.canvas=canvas;
  return canvas;
}

export function paintYurt(r){
  const c=r.c;
  yurt(c);r.glow(2,-16,48,.20);
  for(let i=0;i<5;i++){
    const f=(r.time*.22+i*.2)%1;c.globalAlpha=(1-f)*.23;
    box(c,-11+f*32+4*Math.sin(f*12),-86-f*70,7+f*12,6+f*4,'#d7c8ac');
  }
  c.globalAlpha=1;
}
export function paintJourney(r){
  const c=r.c,cx=r.camera.x,cy=r.camera.y,mid=cx+480,t=r.time;
  const ice=ramp(mid,2120,2720)*(1-ramp(mid,3600,4180));
  const ash=ramp(mid,5060,5700)*(1-ramp(mid,5990,6570));
  const den=ramp(mid,6740,7510)*(1-ramp(mid,8040,8780));
  const dawn=ramp(mid,8000,8870)*(r.game.boss?.defeated?1:.22);
  if(ice||ash||den){
    c.globalAlpha=ice*.31+ash*.35+den*.45;
    box(c,cx-18,cy-18,996,576,ice?'#265173':ash?'#6a362d':'#081e2f');c.globalAlpha=1;
  }
  if(dawn){
    c.globalAlpha=dawn*.26;box(c,cx-18,cy-18,996,576,'#eea35c');c.globalAlpha=1;
    const sun=r.sunX??744;
    r.queueLight(sun,r.sunY??128,344,311,.84*dawn,'255,199,116');
    r.queueLight(sun,r.sunY??128,124,111,.95*dawn,'255,226,154');
    r.queueLight(641,276,790,161,.41*dawn,'255,189,118');
  }
  for(const patch of patches){
    const [anchor,width,top,bottom,depth,paint]=patch;
    const x=Math.round(mid+(anchor-mid)*depth),y=Math.round(cy*(1-depth));
    if(x+width/2<cx-24||x-width/2>cx+984)continue;
    c.globalAlpha=paint===cedarGrove?.91:paint===falls?.93:1;
    c.drawImage(image(patch),x-width/2,y+top,width,bottom-top);
    c.globalAlpha=1;
    if(paint===cedarGrove){
      r.glow(x+90,y+256,215,.12,'255,171,66');
      for(let i=0;i<16;i++){
        const f=(seed(i,43)+t*.11)%1;
        const u=x+seed(i,3)*950-475+Math.sin(f*11+i)*24;
        c.globalAlpha=.6*Math.sin(f*Math.PI);box(c,u,y+100+f*365,4,3,'#dba352');
      }
    }else if(paint===falls){
      for(let i=0;i<18;i++){
        c.globalAlpha=.12;
        const u=x+seed(i,15)*810-452+Math.sin(t*.32+i)*26;
        box(c,u,y+439+seed(i,20)*78,32+seed(i,6)*88,2+seed(i,37)*4,'#b1dae0');
      }
      c.globalAlpha=1;
      for(const [dx,dy] of [[-156,287],[265,236]]){
        r.glow(x+dx,y+488,142,.17,'129,204,217');
        for(let i=0;i<24;i++){
          const f=(t*.53+seed(i,6))%1;
          c.globalAlpha=.35*Math.sin(f*Math.PI);
          box(c,x+dx+seed(i,82)*40-22,y+dy+19+f*f*(496-dy),2,4+f*20,'#b1dae0');
        }
        c.globalAlpha=1;
      }
    }else if(paint===furnace){
      r.glow(x,y+441,289,.15,'234,100,52');
      for(let i=0;i<17;i++){
        const f=(t*.24+seed(i,4))%1;
        c.globalAlpha=.57*Math.sin(f*Math.PI);
        box(c,x+seed(i,7)*688-344+Math.sin(i+f*6)*8,y+480-f*240,2,3,'#e79557');
      }
    }else if(paint===watchtower)r.glow(x,y+176,96,.23,'255,157,75');
    else if(paint===sanctuary&&!r.game.boss?.defeated){
      for(const side of [-1,1])r.glow(x+side*71,y+144,53,.28+.06*Math.sin(t*1.6),'255,134,48');
    }
    c.globalAlpha=1;
  }
}
