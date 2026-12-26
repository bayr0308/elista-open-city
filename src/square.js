import * as T from 'three';

// Lenin Square, Elista. Local X runs along each building's primary façade.
// All street-facing elevations are original geometry. A small, shared atlas
// keeps even the individual sashes, curtains and grilles in a single batch.
const PI=Math.PI,HALF=PI/2,{sin,cos}=Math;
const ivory=0xf5eddd, white=0xfffcf4, gypsum=0xe6e1d7, bronze=0x9b7758;
const ochre=0xe99326, slate=0x424e5b, ice=0xe7ebeb, steel=0x84919b;
const dark=0x31343c, walnut=0x754533;
const rgb=new Map();
function shade(c){
  if(!rgb.has(c))rgb.set(c,new T.Color(c).toArray());
  return rgb.get(c);
}
const sequence=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function texture(w,h,paint,repeat=false){
  if(typeof document==='undefined')return new T.Texture();
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'));
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;
  return t;
}
function cladding(){
  return texture(512,512,c=>{
    const rnd=sequence(7813);
    c.fillStyle='#cec8bc';c.fillRect(0,0,512,512);
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const n=234+Math.round(rnd()*18);
      c.fillStyle='rgb('+n+','+n+','+(n-2)+')';
      c.fillRect(i*64+1,j*32+1,63,31);
      c.fillStyle='#ffffff7f';c.fillRect(i*64+1,j*32+1,62,1);
    }
    for(let k=0;k<8300;k++){
      c.fillStyle=rnd()>.5?'#b8aa9e22':'#ffffffe0';
      c.fillRect(rnd()*512,rnd()*512,1+rnd()*6,.5+rnd());
    }
  },true);
}
const sheets=[
  ['КАЛМЫЦКИЙ ГОСУДАРСТВЕННЫЙ УНИВЕРСИТЕТ им. Б. Б. ГОРОДОВИКОВА','#233d81','#fffef0'],
  ['Г А Л Е Р Е Я','#28262c','#fff0ba'],
  ['ЭЛИСТА','#b1201d','#fff3b7'],
  ['С У В Е Н И Р Ы','#874130','#fff5dc'],
  ['КОФЕ','#493429','#ffdf9a'],
  ['ОДЕЖДА   И   АКСЕССУАРЫ','#23252c','#ffffff'],
  ['СВЯЗЬ','#e6e3d8','#36285f'],
  ['ПИЦЦА  •  КАФЕ','#6c331d','#fffbe1'],
  ['ПРАВИТЕЛЬСТВО РЕСПУБЛИКИ КАЛМЫКИЯ','#293758','#fff0b2'],
  ['АДМИНИСТРАЦИЯ ГОРОДА ЭЛИСТЫ','#224f83','#fff0b2']
];
function atlas(night){
  return texture(2048,1024,c=>{
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()};
    const poly=(pts,color)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);
      for(let j=1;j<pts.length;j++)c.lineTo(...pts[j]);
      c.closePath();c.fill();
    };
    const label=(x,y,w,h,text,ink)=>{
      c.font='bold '+h+'px Arial, sans-serif';c.fillStyle=ink;
      c.textBaseline='middle';c.textAlign='center';c.fillText(text,x,y,w);
    };
    rect(0,0,2048,1024,night?'#161c27':'#566978');
    for(let type=0;type<4;type++)for(let i=0;i<8;i++) {
      const rnd=sequence((type+2)*130976+i*4119);
      const x=i*192, y=type*128;
      const frame=type===2?'#766348':type===3?'#899399':'#f1efe6';
      const lit=night&&[0,3,4,6].includes(i),k=rnd();
      rect(x,y,192,128,night?'#19202e':'#625c54');
      rect(x+7,y+8,178,115,frame);
      const g=c.createLinearGradient(0,y,0,y+128);
      if(lit){
        g.addColorStop(0,'#fffed4');g.addColorStop(.28,'#ffdc8d');g.addColorStop(1,'#cf692b');
      }else if(night){
        g.addColorStop(0,'#323f5d');g.addColorStop(1,'#111a2a');
      }else if(type===2){
        g.addColorStop(0,'#81929b');g.addColorStop(.46,'#435567');g.addColorStop(1,'#202936');
      }else{
        g.addColorStop(0,k<.3?'#c3d6dc':k>.65?'#8497ab':'#aec7d2');
        g.addColorStop(.62,k<.3?'#8cabb7':k>.65?'#4c6375':'#6d8fa8');
        g.addColorStop(1,'#364953');
      }
      rect(x+12,y+13,168,104,g);
      if(type!==2&&i%3){
        const w=i%2?34:57;
        rect(x+12,y+13,w,104,lit?'#ffba5899':'#fffee447');
        for(let l=0;l<w;l+=6)rect(x+12+l,y+13,2,104,'#555d6d2b');
      }
      if(type!==2&&(i===1||i===6)){
        const len=i===1?52:85;
        rect(x+12,y+13,168,len,lit?'#ebaf73a0':'#b0b4b385');
        for(let s=14;s<len+13;s+=5)rect(x+12,y+s,168,1,'#2426225a');
      }
      // Window blinds, desk lamps and plant silhouettes follow each room
      // between lighting states, also on the upper floors of the square.
      if(type!==2&&i%3!==1){
        const q=x+(i%2?144:37);
        rect(q-7,y+106,14,11,lit?'#6c3727':'#665652');
        for(let j=-2;j<3;j++){
          c.fillStyle=lit?'#48311e':'#334842';
          c.beginPath();c.ellipse(q+j*3,y+99+Math.abs(j)*1.4,2.1,10,j*.45,0,2*PI);c.fill();
        }
      }
      if(lit){
        const a=x+58+i*9;
        rect(a,y+13,1.9,18,'#834425');
        const light=c.createRadialGradient(a,y+31,1,a,y+31,37);
        light.addColorStop(0,'#ffffe8e0');light.addColorStop(1,'#ffffef00');
        rect(a-34,y+13,68,54,light);
        rect(a-9,y+29,18,4,'#fffff0');
        rect(x+19+(i%2)*111,y+79,30,38,'#73422a75');
      }
      if(!night&&i%2===0)poly([[x+75,y+13],[x+164,y+13],[x+91,y+117],[x+17,y+117]],'#d0f5ff20');
      if(type===1)for(const l of [64,125])rect(x+l,y+9,5,109,frame);
      else if(type===0)rect(x+67,y+11,5,111,frame);
      else if(type===3)rect(x+94,y+11,4,111,frame);
      if(type===0)rect(x+67,y+36,116,4,frame);
      if(type===1)rect(x+9,y+36,174,3,frame);
      rect(x+8,y+8,176,6,'#28303f4f');rect(x+8,y+8,4,111,'#161a243a');
      rect(x+3,y+122,186,3,night?'#49515d':'#fffdf4');
    }
    // Civic shield and street address plates.
    c.save();c.translate(1536,0);
    rect(0,0,256,256,'#e9d39a');
    rect(5,5,246,246,'#c59f4f');
    rect(10,9,236,237,'#fff4c2');
    rect(13,10,230,54,'#bc271b');
    label(128,39,212,34,'ЭЛИСТА','#ffefb5');
    rect(14,70,91,170,'#243c8c');rect(151,70,91,170,'#269d67');
    disc(60,151,35,'#f9d041');disc(60,151,28,'#d33a2a');
    for(let j=0;j<12;j++){
      const t=j*PI/6;
      poly([[60+26*cos(t-.12),151+26*sin(t-.12)],[60+41*cos(t),151+41*sin(t)],[60+26*cos(t+.12),151+26*sin(t+.12)]],'#d33a2a');
    }
    for(const y of [106,151,196]){
      poly([[161,y+12],[166,y-3],[196,y-15],[227,y-3],[232,y+12]],'#fff9cd');
      rect(190,y+2,12,10,'#c39350');
    }
    rect(116,73,23,165,'#fffbe6');
    c.translate(256,0);
    ['11','249','253','255','18','255А'].forEach((number,j)=>{
      const x=j%2*128,y=Math.floor(j/2)*83;
      rect(x,y,128,83,'#223867');rect(x+5,y+5,118,73,'#fcfff9');
      rect(x+7,y+7,114,69,'#224579');
      label(x+64,y+20,103,17,j===0||j===4?'ПУШКИНА':'ЛЕНИНА','#fff');
      label(x+64,y+53,102,43,number,'#fff');
    });
    c.restore();
    // Condenser grilles, colour panels and a simple traditional lotus.
    c.save();c.translate(1536,256);
    rect(0,0,256,256,'#e5e3d8');
    disc(99,125,85,'#5e6462');
    for(let j=0;j<9;j++){
      c.strokeStyle='#b8bbb5';c.lineWidth=5;c.beginPath();c.arc(99,125,8+j*9,0,2*PI);c.stroke();
    }
    rect(201,23,32,14,'#73868d');
    for(let j=0;j<7;j++)rect(202,145+j*9,32,4,'#a5a99f');
    c.translate(256,0);
    rect(0,0,256,256,'#fcd528');disc(128,128,91,'#5eb1df');
    for(let j=-3;j<=3;j++){
      c.save();c.translate(128,174);c.rotate(j*.416);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-23,-35,-16,-72,0,-94);
      c.bezierCurveTo(16,-72,23,-35,0,0);c.fillStyle='#fffef5';c.fill();c.restore();
    }
    c.restore();
    sheets.forEach(([txt,bg,fg],i)=>{
      const x=(i%2)*1024, y=512+Math.floor(i/2)*102;
      rect(x,y,1024,102,bg);label(x+512,y+53,971,64,txt,fg);
    });
  });
}
let day,afterDark,stone;
function materials(){
  day??=new T.MeshLambertMaterial({side:T.DoubleSide,map:atlas(false)});
  stone??=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:cladding()});
  return [new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),stone,day];
}
export function illuminated(){
  if(!afterDark){
    const map=atlas(true);
    afterDark=new T.MeshLambertMaterial({side:T.DoubleSide,map,emissiveMap:map,emissive:0xa3a3a3});
  }
  return afterDark;
}
// Geometry batches implement local frames so the sides and returns line up
// even when the street alignment differs between the two sides of the square.
class Block {
  constructor(seed){
    this.rnd=sequence(seed);
    this.frame=[0,0,0];
    this.batches=[0,1,2].map(()=>({p:[],c:[],uv:[]}));
  }
  point([x,y,z]){
    const [u,v,a]=this.frame;
    return [u+x*cos(a)+z*sin(a),y,v-x*sin(a)+z*cos(a)];
  }
  at(x,z,a,f){
    const old=this.frame, [u,,v]=this.point([x,0,z]);
    this.frame=[u,v,old[2]+a];f();this.frame=old;
  }
  quad(A,B,C,D,color,type=0,tex=null,top=color){
    const a=this.point(A),b=this.point(B),c=this.point(C),d=this.point(D);
    const batch=this.batches[type];
    batch.p.push(...a,...b,...c,...d);
    if(type!==2) {
      const l=shade(color),h=shade(top);
      batch.c.push(...l,...l,...h,...h);
    }
    if(type!==0) {
      const [u,v,U,V]=tex;
      batch.uv.push(u,v,U,v,U,V,u,V);
    }
  }
  panel(x,y,z,w,h,color,type=0,tex=null,top=color){
    const u=x-w/2,v=x+w/2,l=y-h/2,t=y+h/2;
    this.quad([u,l,z],[v,l,z],[v,t,z],[u,t,z],color,type,tex,top);
  }
  // An extra 2.8 metres below the pavement avoids floating foundations.
  mass(x,z,w,d,h,color=ivory,base=.67,stoneBase=0x9c8b7b){
    this.box(x,(base-2.8)/2,z,w+.055,base+2.8,d+.055,stoneBase);
    this.box(x,(base+h)/2,z,w,h-base,d,color,true);
    this.box(x,h+.086,z,w+.21,.174,d+.21,white);
    this.box(x,h+.211,z,w+.29,.095,d+.29,slate);
  }
  box(x,y,z,w,h,d,color,stoneWall=false){
    const X=x+w/2,L=x-w/2,Y=y+h/2,B=y-h/2,Z=z+d/2,F=z-d/2;
    const a=[L,B,Z],b=[X,B,Z],c=[X,B,F],e=[L,B,F];
    const A=[L,Y,Z],D=[X,Y,Z],C=[X,Y,F],E=[L,Y,F];
    const side=stoneWall?1:0,uv=[0,B/6.4,w/7.68,Y/6.4],vu=[0,B/6.4,d/7.68,Y/6.4];
    this.quad(a,b,D,A,color,side,uv);this.quad(b,c,C,D,color,side,vu);
    this.quad(c,e,E,C,color,side,uv);this.quad(e,a,A,E,color,side,vu);
    this.quad(A,D,C,E,color);
    if(B>0)this.quad(e,c,b,a,color);
  }
  picture(x,y,z,w,h,u,v,U,V,g=3){
    this.panel(x,y,z,w,h,0xffffff,2,[(u+g)/2048,1-(V-g)/1024,(U-g)/2048,1-(v+g)/1024]);
  }
  label(x,y,z,w,h,i){
    const u=(i%2)*1024, v=512+Math.floor(i/2)*102;
    this.box(x,y,z,w+.122,h+.093,.124,slate);
    this.picture(x,y,z+.077,w,h,u,v,u+1024,v+102,6);
  }
  address(x,y,z,i){
    const u=1792+(i%2)*128,v=Math.floor(i/2)*83;
    this.box(x,y,z,.904,.606,.107,white);
    this.picture(x,y,z+.062,.876,.572,u,v,u+128,v+83);
  }
  window(x,y,z,w,h,k=0,sill=true){
    const v=k*128,u=192*Math.floor(this.rnd()*8);
    // The daylight texture sits at the back of a real reveal. Inner
    // returns are shadowed, while the outside edges catch low sun.
    const film=z+.029,front=z+(k===2?.091:.132);
    const L=x-w*.5,R=x+w*.5,B=y-h*.5,T=y+h*.5;
    const frame=k===2?0x765d46:k===3?0xb5b8b8:0xfff9e9;
    const shade=k===2?0x453731:0xa59987;
    this.picture(x,y,film,w,h,u,v,u+192,v+128,3.8);
    if(w>.77&&h>.73){
      for(const s of [-1,1]){
        const xx=x+w*.5*s;
        this.panel(xx,y,front,.064,h+.056,frame);
        const t=xx-.032*s;
        this.quad([t,B,film],[t,B,front],[t,T,front],[t,T,film],shade,0,null,0x776b5c);
      }
      this.panel(x,T,front,w+.064,.073,frame);
      this.quad([L,T-.036,film],[R,T-.036,film],[R,T-.036,front],[L,T-.036,front],0x7b7061);
      const channels=k===1?[.34,.66]:k===0?[.357]:k===3?[.5]:[];
      for(const f of channels)this.panel(L+w*f,y,film+.034,.052,h-.04,frame);
      if(k<2){
        const span=k===0?.632:1,mid=k===0?.18:0;
        this.panel(x+mid*w,B+h*.711,film+.035,w*span,.045,frame);
      }
      if(!sill)this.panel(x,B,front,w+.07,.056,frame);
    }
    if(sill){
      this.box(x,B-.023,z+.134,w+.136,.104,.298,gypsum);
      this.panel(x,B-.036,z+.285,w+.137,.029,white);
    }
  }
  row(x,y,z,span,n,w,h,k=0,sill=true,ac=0){
    for(let i=0;i<n;i++){
      const u=x+(i+.5-n/2)*span/n;
      this.window(u,y,z,Math.min(w,span/n-.011),h,k,sill);
      if(ac&&this.rnd()<ac)this.ac(u+w*.25,y-h/2-.499,z+.02);
    }
  }
  ac(x,y,z){
    this.box(x,y,z+.23,.936,.636,.446,0xcac9be);
    this.picture(x,y,z+.469,.88,.573,1536,256,1792,512);
    this.box(x,y-.344,z+.19,.96,.052,.455,steel);
  }
  door(x,z,bottom,w,h,wood=false){
    this.box(x,bottom+h/2,z-.18,w+.35,h+.26,.358,slate);
    this.panel(x,bottom+h/2,z+.041,w+.29,h+.27,dark);
    for(const s of [-1,1]){
      const q=x+s*w*.249;
      this.panel(q,bottom+h/2,z+.076,w*.486,h,wood?walnut:slate);
      this.window(q,bottom+h*.66,z+.10,w*.416,h*(wood ? .435 : .577),2,false);
      this.box(x+s*.128,bottom+h*.384,z+.18,.042,.53,.098,0xe2c37b);
    }
    for(let j=0;j<4;j++) {
      const y=bottom-j*.145;
      this.box(x,(y-2.35)/2,z+.23+j*.409,w+1.01,2.35+y,.416,j%2?0xa2988c:0xbcb2a2);
    }
  }
  rail(x,y,z,w,color=slate,h=.76){
    for(const t of [.09,h])this.box(x,y+t,z,w,.049,.059,color);
    const n=Math.ceil(w/1.53);
    for(let j=0;j<=n;j++)this.box(x-w/2+j*w/n,y+h/2,z,.05,h,.051,color);
  }
  flag(x,y,z,state=true){
    const h=4.88;
    this.box(x,y+h/2,z,.064,h,.065,steel);
    const lines=state?3:1;
    for(let i=0;i<5;i++)for(let j=0;j<lines;j++){
      const p=(u,v)=>[x+u*2.39,y+h-.139-v*1.48-.148*sin(6.7*u)-.25*u,z+.264*sin(7*u)];
      const l=i/5,r=(i+1)/5,v=j/lines,V=(j+1)/lines;
      if(state) this.quad(p(l,V),p(r,V),p(r,v),p(l,v),[0xffffff,0x2353ad,0xdf292e][j]);
      else this.quad(p(l,V),p(r,V),p(r,v),p(l,v),0xffffff,2,[(1796+l*248)/2048,.504,(1796+r*248)/2048,.746]);
    }
  }
  hip(x,y,z,w,d,rise,col,end=.57){
    const e=(s,t)=>[x+s*w/2,y,z+t*d/2],p=(s,t)=>[x+s*w*end/2,y+rise,z+t*d*.062];
    const A=e(-1,1),B=e(1,1),C=e(1,-1),D=e(-1,-1),a=p(-1,1),b=p(1,1),c=p(1,-1),f=p(-1,-1);
    this.quad(A,B,b,a,col);this.quad(B,C,c,b,col);this.quad(C,D,f,c,col);this.quad(D,A,a,f,col);
    this.quad(a,b,c,f,col);this.box(x,y-.08,z,w,.171,d,col);
  }
  finish(name){
    const root=new T.Group(),mats=materials();root.name=name;
    this.batches.forEach(({p,c,uv},i)=>{
      if(!p.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      if(c.length)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
      if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const idx=[];
      for(let j=0;j<p.length/3;j+=4)idx.push(j,j+1,j+2,j,j+2,j+3);
      g.setIndex(idx);
      g.computeVertexNormals();g.computeBoundingSphere();
      const mesh=new T.Mesh(g,mats[i]);
      mesh.name=name+[' · детали',' · фасады',' · окна и вывески'][i];
      mesh.castShadow=i!==2;mesh.receiveShadow=true;
      root.add(mesh);
      if(i===2)root.userData.setNight=on=>{mesh.material=on?illuminated():day};
    });
    return root;
  }
}
// Former House of Soviets. The tower marks the re-entrant entry corner;
// its five-storey western face has the projecting balcony and pale relief.
function university(){
  const m=new Block(88875714), wall=0xefd1a5, edge=0xf9e1ba;
  const strip=0x7d6851;
  m.mass(-26.22,-2.36,20.54,53.05,9.33,wall,.62);
  m.mass(-2.51,-24,44.88,9.83,10.43,wall,.69);
  m.mass(9.98,15.78,51.83,11.44,12.95,wall,.62);
  m.mass(11.25,24.07,32.43,5.49,13.07,wall,.62);
  m.mass(31.67,21.02,8.39,21.64,11.09,wall,.62);
  m.mass(-19.48,17.41,7.61,21.59,21.28,wall,.63);
  m.mass(-23.19,7.19,6.47,6.82,21.91,wall,.63);
  // Upper tower and terrace.
  // The rays of the relief stand proud of the tower's limestone facing.
  m.at(-19.48,28.205,0,()=>{
    const ray=(r,a,d)=>[r*cos(a),16.68+r*sin(a),d];
    for(let j=0;j<24;j++){
      const a=j*PI/12,b=a+PI/12;
      m.quad(ray(.82,a,.088),ray(.82,b,.088),ray(.66,b,.211),ray(.66,a,.211),0xb58a58,0,null,0xffedb5);
      m.quad(ray(.66,a,.211),ray(.66,b,.211),ray(.57,b,.085),ray(.57,a,.085),0xe2af70);
      if(!(j%2))m.quad(ray(.76,a-.207,.092),ray(1.63,a-.029,.009),ray(1.63,a+.029,.009),ray(.76,a+.207,.092),0xe0b278,0,null,0xffe6ad);
    }
    for(let j=-4;j<=4;j++){
      const a=HALF+j*PI/9;
      m.quad([0,16.29,.112],ray(.326,a-.264,.184),ray(.543,a,.235),ray(.326,a+.264,.184),0xba8350,0,null,0xffeac3);
    }
  });
  m.box(-20.37,12.38,29,5.68,.207,1.67,edge);
  m.rail(-20.37,12.52,29.784,5.63,slate,.91);
  for(const s of [-1,1])m.at(-20.37+s*2.8,28.99,HALF,()=>m.rail(0,12.52,0,1.57,slate,.91));
  m.window(-21.09,7.18,28.22,1.76,2.4,1);
  m.ac(-19.36,7.58,28.23);
  m.rail(-19.48,21.53,28.19,7.54);
  m.at(-15.666,17.41,HALF,()=>{
    for(let i=1;i<5;i++)m.row(0,2.61+i*4.12,0,20.69,5,2.72,1.86,1,true,.135);
    m.rail(0,21.55,0,21.22);m.box(-10.31,13.07,.104,.116,16.21,.113,steel);
  });
  m.at(-23.297,17.41,-HALF,()=>{
    for(let y of [15.07,19.22])m.row(1.03,y,0,18.19,5,2.49,1.86,1,false);
    m.rail(0,21.55,0,21.22);
  });
  m.at(-19.48,6.594,PI,()=>{
    for(let y of [11.41,15.47,19.51])m.window(-1.59,y,0,1.48,2.17,0);
  });
  // Pale stone-clad entrance beam, bronze name plates and oak doors.
  m.box(-20.42,4.52,25.15,34.4,1.18,7.22,edge,true);
  m.box(-20.42,5.13,28.748,34.42,.12,.199,strip);
  m.box(-20.42,3.95,28.735,34.53,.121,.22,bronze);
  for(const x of [-12.64,-8.32]){
    m.door(x,21.58,.49,2.28,3.38,true);
    for(const z of [22.65,26.31]){
      m.box(x,3.906,z,1.296,.082,.384,slate);
      m.box(x,3.86,z,1.143,.031,.311,0xffebbc);
    }
  }
  m.label(-10.2,5.17,28.94,15.56,.90,0);
  for(const [x,z] of [[-16.71,28.225],[-5.66,21.541]]){
    m.box(x,1.95,z,.92,.72,.126,0x765a3c);
    for(let i=0;i<5;i++)m.panel(x,2.127-.082*i,z+.074,i===0 ? .73 : .51,.021,0xd9bb84);
  }
  m.address(-22.381,2.679,28.242,0);
  for(const x of [-35.61,-24.268])m.box(x,1.74,24.21,.33,4.52,.34,wall);
  m.row(-29.93,2.15,24.182,11.13,4,2.62,2.74,2,false);
  m.row(-29.93,7.15,24.182,11.83,4,2.27,1.64,1,false);
  m.row(-10.29,7.11,21.532,10.31,3,2.03,2.24,1);
  m.row(-10.29,11.05,21.532,10.31,3,2.03,2.24,1);
  // Long classroom wing with irregular cooling units and stepped end bay.
  for(let i=0;i<3;i++){
    const y=2.49+i*4.04;
    m.row(11.21,y,26.852,31.54,10,2.21,1.96,1,true,i ? .124 : 0);
    m.row(31.62,2.17+i*3.59,31.86,7.69,3,1.84,1.59,1,false);
  }
  m.box(11.25,12.79,26.973,32.69,.195,.44,white);
  m.box(31.61,10.96,31.962,8.67,.205,.41,edge);
  m.at(35.922,21.04,HALF,()=>{
    for(let i=0;i<3;i++)m.row(0,2.23+3.57*i,0,20.44,6,2.36,1.73,1,false);
  });
  m.at(-36.526,-2.36,-HALF,()=>{
    for(let i=0;i<2;i++)m.row(-1.3,2.74+i*4.28,0,47.66,14,2.56,1.66,1,false,.093);
    m.box(0,4.57,.14,53.32,.42,.46,edge);
    m.box(0,9.13,.14,53.51,.27,.54,edge);
    m.door(-21.73,.14,.53,2.14,3.23,true);
  });
  m.at(-8.36,-28.928,PI,()=>{
    for(let i=0;i<2;i++)m.row(0,2.64+i*4.32,0,54.61,17,2.21,1.83,1,false);
  });
  m.at(19.951,-23.96,HALF,()=>{
    for(let i=0;i<2;i++)m.row(0,2.64+i*4.32,0,8.81,3,2.12,1.83,1,false);
  });
  m.at(9.95,10.024,PI,()=>{
    for(let i=0;i<3;i++)m.row(0,2.73+i*3.81,0,49.57,14,2.11,1.83,1,false,.05);
  });
  m.at(-15.917,-6.59,HALF,()=>{
    for(let i=0;i<2;i++)m.row(0,2.74+i*4.28,0,23.54,7,2.21,1.65,1,false);
  });
  for(let i=0;i<2;i++)m.row(2.07,2.75+i*4.32,-19.05,33.48,11,2.1,1.83,1,false);
  for(const x of [3.76,21.03])m.box(x,13.88,18.71,2.81,1.36,2.62,gypsum);
  return m.finish('КалмГУ · Дом Советов');
}

// City Hall. The public façade consists of two staggered blocks with
// deep vertical piers and a shield and two flagpoles above the eastern wing.
function cityHall(){
  const m=new Block(1147703891), limestone=0xe6ddca;
  m.mass(-14.67,5.143,30.77,12.831,25.93,limestone,.55);
  m.mass(8.626,-4.706,42.263,13.995,25.85,limestone,.55);
  m.mass(-10.631,-2.881,17.349,3.474,24.28,gypsum,.55);
  m.mass(6.983,-13.091,9.12,2.577,25.38,limestone,.55);
  const bay=(x,z,w,n)=>{
    const step=w/n;
    for(let i=0;i<=n;i++) {
      const px=x-w/2+i*step;
      m.box(px,15.68,z+.387,.324,16.68,.826,ivory,true);
      m.box(px,24.96,z+.65,.139,.36,.15,slate);
      if(i<n){
        m.box(px+step*.5,25.06,z+.39,step-.039,1.87,1.08,0xf0e7d6,true);
        m.panel(px+step*.5,23.37,z+.032,.48,.167,0x524f52);
        m.box(px,5.34,z+.289,.286,3.91,.672,white);
      }
    }
    for(let j=0;j<5;j++)m.row(x,9.05+3.22*j,z,w,n,1.989,2.04,0,true,j ? .29 : 0);
    m.row(x,5.78,z,w,n,2.56,1.96,0,false);
    m.row(x,1.904,z,w,n,2.09,1.74,2,false);
    m.box(x,7.355,z+.314,w+.181,.213,1.04,0xf6e9ce);
    m.box(x,3.89,z+.693,w+.331,1.56,1.59,ivory,true);
    m.box(x,3.13,z+.753,w+.375,.146,1.66,white);
    m.box(x,25.981,z+.536,w+.461,.153,.978,gypsum);
  };
  bay(-14.66,11.593,30.491,10);
  bay(15.241,2.31,28.811,9);
  // Continuous stone return between the recessed and the projecting bays.
  m.box(.707,3.871,7.18,1.44,1.56,9.81,ivory,true);
  m.door(-2.347,11.907,.48,3.87,2.49);
  m.door(8.93,2.61,.48,4.13,2.49);
  m.label(10.65,3.954,3.906,9.282,.727,9);
  m.address(-8.57,2.41,11.597,1);
  m.box(-2.358,3.207,13.07,8.84,.20,3.13,white);
  for(const x of [-6.25,1.52])m.box(x,1.113,14.18,.245,4.26,.24,ivory);
  // Side elevations have a single stairwell window on each landing.
  for(const [x,z,a] of [[-30.075,5.07,-HALF],[29.848,-4.668,HALF],[.741,7.01,HALF]]){
    m.at(x,z,a,()=>{
      for(let j=0;j<6;j++)m.window(-1.44,5.805+j*3.212,0,1.144,1.961,0,false);
      m.ac(.946,18.61,.13);m.ac(.946,21.76,.13);
    });
  }
  m.at(8.73,-11.762,PI,()=>{
    for(let j=0;j<6;j++)m.row(0,5.7+j*3.212,0,41.19,13,1.85,1.92,0,false,.071);
  });
  m.at(-24.68,-1.293,PI,()=>{
    for(let j=0;j<6;j++)m.row(0,5.7+j*3.212,0,10.31,3,1.85,1.92,0,false,.06);
  });
  for(let j=0;j<6;j++)m.at(6.95,-14.403,PI,()=>m.row(0,5.81+j*3.212,0,8.32,3,1.79,1.77,0,false));
  m.box(-11.29,26.71,3.09,7.14,1.48,4.07,ivory);
  m.box(-11.29,27.49,3.09,7.29,.19,4.19,steel);
  for(const x of [-27.77,-16.78,-10.51,-6.53,-3.52,7.49]) {
    const ht=1.65+1.93*m.rnd();
    m.box(x,26+ht*.5,x>0?-.62:8.42,.09,ht,.09,slate);
    m.box(x,25.89+ht*.821,x>0?-.62:8.42,.192,1.24,.184,gypsum);
  }
  m.box(15.31,28.046,1.69,3.89,4.14,.33,0xe6c063);
  m.picture(15.31,28.046,1.89,3.858,4.12,1536,0,1792,256);
  for(const x of [10.78,19.84])m.box(x,26.994,1.6,5.07,1.49,.13,white);
  m.flag(9.94,26.12,-.581,true);m.flag(20.76,26.12,-.581,false);
  return m.finish('Мэрия Элисты');
}
// The government building is a long, six-storey concrete screen. Its
// window surrounds are subdivided on both axes, unlike City Hall's piers.
function government(){
  const m=new Block(20170924), cream=0xf9f3ea, cobalt=0x28426a, base=0x734237;
  m.mass(0,0,113.78,14.18,24.073,cream,.836,base);
  m.mass(-57.39,30.28,40.76,25.22,15.46,0xe9e3da,.82,base);
  m.mass(-42.48,12.41,7.56,10.81,10.85,gypsum,.81,base);
  m.box(0,24.373,0,114.96,.547,15.33,cobalt);
  m.box(-57.39,15.76,30.28,41.34,.329,25.75,cobalt);
  const w=112.98,step=w/34;
  for(let j=0;j<35;j++){
    const x=-w/2+j*step;
    m.box(x,13.119,7.228,.161,18.272,.442,white);
    if(!(j%2))m.panel(x,23.28,7.141,.886,.23,0x394251);
    if(j<34){
      const X=x+step/2;
      if(Math.abs(X)>14.2)m.window(X,2.38,7.114,1.396,1.83,0,false);
      for(let f=0;f<5;f++){
        const y=5.96+3.536*f;
        m.window(X,y,7.126,2.44,2.33,0,false);
        if(m.rnd()<.086)m.ac(X-.43,y-1.42,7.22);
      }
    }
  }
  for(let j=0;j<=5;j++)m.box(0,4.14+j*3.536,7.293,113.26,.202,.481,ivory);
  m.box(0,2.058,7.226,27,3.966,.326,slate);
  m.row(0,2.317,7.422,26.65,11,2.282,2.883,2,false);
  for(const s of [-1,1]){
    m.door(s*4.68,7.663,.66,3.92,2.836);
    for(const x of [1.73,8.33,11.67])m.box(x*s,1.573,9.33,.432,4.919,.476,white);
  }
  m.box(0,4.139,8.998,35.853,.804,4.187,white);
  m.box(0,4.561,8.998,36.11,.104,4.353,cobalt);
  m.label(0,4.163,11.182,15.96,.67,8);
  m.address(16.617,2.59,7.115,4);
  m.box(0,25.681,0,20.36,2.354,9.322,steel);
  m.box(0,26.931,0,20.928,.32,9.82,cobalt);
  m.row(0,25.74,4.722,19.96,15,1.302,1.862,3,false);
  m.flag(-5.614,26.98,3.71,true);m.flag(5.614,26.98,3.71,false);
  m.at(0,-7.114,PI,()=>{
    for(let i=0;i<6;i++)m.row(0,2.45+i*3.53,.014,112.46,34,2.048,2.21,0,false,.048);
    for(let i=0;i<3;i++)m.door((i-1)*39,.09,.55,2.73,2.79);
  });
  for(const s of [-1,1])m.at(s*56.924,0,s*HALF,()=>{
    for(let j=0;j<6;j++)m.row(0,2.4+j*3.53,0,12.29,3,1.912,2.17,0,false);
  });
  for(const [x,z,a,w] of [[-57.4,42.918,0,39.46],[-57.4,17.607,PI,39.46],[-77.81,30.28,-HALF,24.38],[-36.969,30.28,HALF,24.38]]){
    m.at(x,z,a,()=>{
      for(let j=0;j<4;j++)m.row(0,2.35+j*3.52,0,w,Math.round(w/3.42),2.139,2.018,0,false);
      m.box(0,4.015,.084,w+.476,.244,.315,white);
    });
  }
  return m.finish('Дом правительства');
}

// Low shops at the corner of Lenin and Pushkin Streets.
function cornerShops(){
  const m=new Block(958131774), wall=0xf1d596, green=0x40775c, base=0x834f3d;
  m.mass(-2.409,12.031,22.076,7.564,4.566,wall,1.071,base);
  m.mass(.135,2.278,16.894,12.092,4.583,wall,1.065,base);
  m.mass(2.576,-10.217,12.025,13.319,4.625,wall,1.061,base);
  m.hip(-2.43,4.936,12.031,22.871,8.441,1.84,green,.51);
  m.at(1.472,-1.757,HALF,()=>m.hip(0,5.016,0,31.156,15.216,2.32,green,.56));
  m.box(0,4.39,15.971,17.45,.242,.355,ivory);
  m.row(-6.951,2.365,15.846,11.94,5,2.172,2.19,2,false);
  m.row(6.102,2.365,15.846,4.186,2,1.93,2.19,2,false);
  m.door(1.513,15.897,.594,3.141,2.601);
  m.label(-7.186,3.941,16.18,8.39,.62,3);m.label(5.67,3.941,16.18,4.3,.62,4);
  m.address(3.606,2.65,15.858,2);
  m.box(1.513,3.559,16.39,4.41,.138,1.26,green);
  m.at(8.684,.072,HALF,()=>{
    m.row(-9.929,2.354,0,9.3,4,2.08,2.208,2,false);
    m.row(3.84,2.354,0,9.52,4,2.09,2.208,2,false);
    m.row(14.5,2.354,0,3.36,2,1.53,2.208,2,false);
    m.label(-2.42,4.021,.151,8.2,.681,5);
    m.box(0,4.514,.221,32.62,.213,.437,ivory);
    for(const x of [-3.19,10.71]){
      m.door(x,.068,.62,2.674,2.648);
      m.box(x,3.537,.559,4.02,.216,1.29,green);
    }
  });
  for(const [x,z,w] of [[-13.53,11.942,6.37],[-8.37,2.26,10.61],[-3.531,-10.18,11.33]])
    m.at(x,z,-HALF,()=>m.row(0,2.49,0,w,Math.round(w/2.39),1.96,2.1,0,false));
  return m.finish('Улица Ленина, 253');
}

function gallery(){
  const m=new Block(1324034556), pearl=0xeee9d9, coffee=0x71463a;
  // White ceramic panels, bronze glass and the ochre cornices of the arcade.
  m.mass(-41.51,-5.69,22.83,26.98,16.724,pearl,.829,dark);
  m.mass(-21.685,-3.478,17.16,22.731,16.646,pearl,.833,dark);
  m.mass(17.982,-2.974,62.35,22.076,21.279,pearl,.836,bronze);
  m.mass(52.75,-2.621,7.69,9.856,13.378,pearl,.827,bronze);
  m.mass(49.471,5.189,1.391,5.792,21.267,pearl,.819,bronze);
  m.mass(-11.98,-17.214,7.937,7.287,21.116,pearl,.833,dark);
  m.box(-33.016,17.133,-5.59,40.323,.686,27.76,ochre);
  m.box(18.462,21.634,-2.974,63.994,.549,22.86,ochre);
  for(const x of [-45.9,-16.855]){
    const tower=x< -30?19.52:26.78;
    m.mass(x,1.822,7.256,24.09,tower,ice,.713,coffee);
    m.box(x,tower+.234,1.822,7.79,.366,24.593,ochre);
    m.panel(x,tower*.564,13.944,5.078,tower*.812,dark);
    for(let i=0;i<Math.floor((tower-3)/3.2);i++)
      m.row(x,5.012+3.03*i,13.988,4.91,2,2.472,3.012,2,false);
    m.door(x,14.07,.612,3.695,2.797);
    m.box(x,3.647,14.464,6.068,.303,1.621,ochre);
    m.at(x-3.676,10.867,-HALF,()=>m.window(0,9.04,0,1.017,10.91,2,false));
    m.at(x+3.676,10.867,HALF,()=>m.window(0,9.04,0,1.017,10.91,2,false));
    if(x> -30){
      m.hip(x,tower+.731,6.286,7.92,8.61,1.561,ochre,.29);
      m.box(x,tower+3.659,6.282,.083,3.358,.082,steel);
      m.box(x,tower+2.519,6.282,.319,.644,.311,bronze);
    }
  }
  m.address(-48.921,2.264,13.911,5);
  m.address(25.375,2.356,8.096,3);
  for(let i=0;i<10;i++){
    const x=-41.119+i*2.15;
    m.box(x-.98,2.063,8.125,.438,4.567,.56,coffee);
    m.window(x,2.249,7.956,1.773,3.165,2,false);
    for(let f=0;f<3;f++)m.window(x,6.71+3.48*f,7.954,1.853,3.461,2,false);
    m.box(x-.999,10.88,8.039,.332,11.487,.38,ice);
  }
  m.box(-31.258,4.492,8.586,21.56,1.203,1.524,walnut);
  m.label(-31.31,4.53,9.414,8.67,.794,7);
  m.label(-31.28,15.689,8.414,14.66,1.533,1);
  m.at(-52.999,-5.71,-HALF,()=>{
    for(let j=0;j<4;j++)m.row(0,2.516+3.944*j,.028,25.431,11,2.037,3.348,2,false);
    m.box(0,4.224,.366,26.88,.629,1.066,coffee);
    m.label(-4.84,4.273,.961,6.717,.562,4);
  });
  const w=61.32,x=18.081;
  for(let i=0;i<3;i++){
    m.box(x,9.644+i*4.097,8.109,w,2.124,.131,slate);
    m.row(x,9.644+i*4.097,8.19,w,23,2.663,2.037,2,false);
  }
  m.box(x,4.264,8.168,w+1.073,.39,.516,ochre);
  m.row(x,5.522,8.218,w,21,2.11,1.819,0,false);
  m.row(x,1.977,8.179,w,21,1.783,1.283,2,false);
  m.box(21.291,3.586,8.938,23.981,.929,1.943,ivory);
  m.label(21.301,3.586,9.949,6.297,.704,6);
  m.door(21.29,8.331,.49,2.41,2.493);
  m.door(-3.428,8.331,.49,3.086,2.493);
  m.box(-3.428,3.876,8.917,8.74,.368,1.331,ochre);
  m.at(49.234,-5.736,HALF,()=>{
    for(let i=0;i<4;i++)m.row(0,5.67+4.109*i,0,15.736,6,2.24,2.12,2,false);
  });
  m.at(50.226,5.193,HALF,()=>{
    for(let i=0;i<4;i++)m.row(0,5.67+4.109*i,0,5.12,2,2.12,2.12,2,false);
  });
  m.at(17.967,-14.087,PI,()=>{
    for(let i=0;i<5;i++)m.row(0,2.56+3.799*i,0,60.87,20,2.239,2.02,3,false,.096);
  });
  m.at(-41.517,-19.261,PI,()=>{
    for(let i=0;i<4;i++)m.row(0,2.52+3.809*i,0,20.9,7,1.98,1.904,3,false);
  });
  m.box(14.881,22.363,-4.593,9.29,1.701,7.11,steel);
  return m.finish('Улица Ленина, 255 и 255А');
}

// Anchors and orientations measured from the local OSM grid. Rotation is
// applied by the caller so the terrain sampler and collision grid stay aligned.
export function makeSquare(){
  return [
    {id:88875714,x:93.77,z:-14.91,yaw:.209-HALF,model:university()},
    {id:1147703891,x:-50.18,z:-108.06,yaw:.21,model:cityHall()},
    {id:958131774,x:-5.95,z:-120.63,yaw:.197,model:cornerShops()},
    {id:1324034556,x:85.35,z:-133.94,yaw:.221,model:gallery()},
    {id:20170924,x:-32.25,z:70.50,yaw:.253+HALF,model:government()}
  ];
}
