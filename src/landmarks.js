import * as T from 'three';

// Local units are metres. Positive Z is the principal entrance.
// Geometry is baked into a few batches so ornamentation does not add draw calls.
const PI = Math.PI, TAU = 2 * PI, { sin, cos } = Math;
const RED = 0xc42219, BRIGHT = 0xf0471f, WINE = 0x791b20, DARK = 0x492022;
const GOLD = 0xffc33e, PALE = 0xffe397, OCHRE = 0xd88714, BRONZE = 0x9e5722;
const BLUE = 0x1c5485, JADE = 0x127c74, NIGHT = 0x243849, GRAY = 0xa99988;
const SNOW = 0xfff8df, IVORY = 0xe9ddc9, STONE = 0xb7b2a7;
const GLAZE = 0xe8a02c;
const LUSTRE = new Set([GOLD, PALE, OCHRE, BRONZE, GLAZE]);
const GLAZING = new Set([0x958956,0x897449,0x82734b,0x683530]);
const SIGNS = [-1, 1];
const rgb = new Map();
function shade(c) {
  if (!rgb.has(c)) rgb.set(c, new T.Color(c).toArray());
  return rgb.get(c);
}
const offsetY = ([x, y, z], d) => [x, y + d, z];
const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);

class Workshop {
  constructor() {
    this.batches = Array.from({length:3},()=>({pos:[],col:[]}));
    this.frame = [0, 0, 0, 0];
    this.boxes = [];
  }
  point([x,y,z]) {
    const [u,v,w,a] = this.frame;
    return [u + x*cos(a) + z*sin(a), v + y, w - x*sin(a) + z*cos(a)];
  }
  at(x,y,z,a,fn) {
    const save = this.frame;
    this.frame = [...this.point([x,y,z]), a+save[3]];
    fn();
    this.frame = save;
  }
  radial(n,r,fn,a=0) {
    for(let i=0;i<n;i++) {
      const t = a + TAU*i/n;
      this.at(r*sin(t),0,r*cos(t),t,()=>fn(i));
    }
  }
  face(a,b,c,d,color) {
    const {pos,col} = this.batches[LUSTRE.has(color)?1:GLAZING.has(color)?2:0];
    const v = shade(color), A=this.point(a), B=this.point(b), C=this.point(c);
    pos.push(...A,...B,...C);
    col.push(...v,...v,...v);
    if(d) {
      pos.push(...A,...C,...this.point(d));
      col.push(...v,...v,...v);
    }
  }
  glazed(a,b,c,d,low,high) {
    const {pos,col} = this.batches[2];
    const u=shade(low), v=shade(high), A=this.point(a), B=this.point(b), C=this.point(c);
    pos.push(...A,...B,...C,...A,...C,...this.point(d));
    col.push(...u,...u,...v,...u,...v,...v);
  }
  plane(x,y,z,w,h,color) {
    this.face([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color);
  }
  block(x,y,z,w,h,d,color,topW=w,topD=d) {
    const Y=y+h/2, L=y-h/2, a=w/2,b=d/2, p=topW/2,q=topD/2;
    const A=[x-a,L,z+b],B=[x+a,L,z+b],C=[x+a,L,z-b],D=[x-a,L,z-b];
    const E=[x-p,Y,z+q],F=[x+p,Y,z+q],G=[x+p,Y,z-q],H=[x-p,Y,z-q];
    this.face(A,B,F,E,color); this.face(B,C,G,F,color);
    this.face(C,D,H,G,color); this.face(D,A,E,H,color);
    this.face(E,F,G,H,color); this.face(D,C,B,A,color);
  }
  // Ring profiles use tuples [y, radius, colour of the band above].
  turn(x,z,rings,n=12,angle=0) {
    let prev;
    for (let j=0;j<rings.length;j++) {
      const [y,r] = rings[j];
      const row = Array.from({length:n},(_,i)=>[x+r*sin(angle+i*TAU/n),y,z+r*cos(angle+i*TAU/n)]);
      if(prev) for(let i=0;i<n;i++) {
        const k=(i+1)%n, c=rings[j-1][2];
        if(!rings[j-1][1]) this.face(prev[i], row[k], row[i], null, c);
        else this.face(prev[i], prev[k], row[k], r?row[i]:null, c);
      }
      prev=row;
    }
  }
  disk(x,y,z,r,h,color,n=12,t=r,angle=0) {
    const rings = [[y,r,color]];
    if(h) rings.push([y+h,t,color]);
    rings.push([y+h,0]);
    this.turn(x,z,rings,n,angle);
  }
  bead(x,y,z,r,color,n=8,ry=r) {
    this.turn(x,z,[[y-ry,0,color],[y-.64*ry,.76*r,color],[y,r,color],[y+.64*ry,.76*r,color],[y+ry,0]],n);
  }
  rod(a,b,r,color,n=5,rTop=r) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u = new T.Vector3(Math.abs(dir.y)>.9?1:0,Math.abs(dir.y)>.9?0:1,0).cross(dir).normalize();
    const v = dir.clone().cross(u);
    let lastA, lastB;
    for(let i=0;i<=n;i++) {
      const t=i*TAU/n;
      const d = u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t)).toArray();
      const p=a.map((f,k)=>f+r*d[k]), q=b.map((f,k)=>f+rTop*d[k]);
      if(i) this.face(lastA,p,q,rTop?lastB:null,color);
      lastA=p; lastB=q;
    }
  }
  finish(name) {
    const group = new T.Group();
    group.name=name;
    group.userData.boxes = this.boxes;
    const lamps=[];
    this.batches.forEach(({pos,col},i)=>{
      if (!pos.length) return;
      // Extend the buried edge only, since the town's paving is layered
      // a few centimetres below the elevation used for the player.
      for(let j=1;j<pos.length;j+=3) if(Math.abs(pos[j])<.00001) pos[j]=-.15;
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(col,3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mat = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
        roughness:[.86,.34,.44][i],metalness:[0,.22,.07][i],emissive:i===1?0x351900:0x000000});
      const mesh = new T.Mesh(g,mat);
      mesh.name=name+[' · основа',' · золочение',' · окна'][i];
      mesh.receiveShadow = mesh.castShadow = true;
      group.add(mesh);
      if(i===1) lamps.push(on=>mat.emissive.setHex(on?0xab5a13:0x351900));
      if(i===2) {
        const day=g.getAttribute('color');
        let lit, illumination;
        lamps.push(on=>{
          if(on&&!lit) {
            lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
            illumination=day.clone();
            const p=g.getAttribute('position');
            // Each window is a quad. Keep the two triangles of each pane
            // together and leave a few offices dark after sunset.
            for(let k=0;k<p.count;k+=6){
              const h=p.getY(k), f=Math.abs(sin(p.getX(k)*2.65+p.getZ(k)*1.13+h*6.92));
              const atrium=day.getZ(k)>day.getX(k);
              const shadeA=atrium&&h>=13 ? 0x20345a : f<.26 ? 0x2d3e56 : 0xa66431;
              const shadeB=atrium&&h>=13 ? 0x394975 : f<.26 ? 0x415878 : (f<.68?0xf7b459:0xffdd8f);
              for(let j=0;j<6;j++) illumination.setXYZ(k+j,...shade(j===2||j>=4?shadeB:shadeA));
            }
          }
          mesh.material=on?lit:mat;
          g.setAttribute('color',on?illumination:day);
        });
      }
    });
    group.userData.setNight=on=>{
      for(const set of lamps) set(on);
      group.userData.drum?.userData.setNight(on);
    };
    return group;
  }
}
// Hipped roofs. The height falls quickly towards the gutter and turns upward
// again at the tips. Ribs and the red timber fascia follow the same profile.
function roof(m, y, w, d, rise, opt={}) {
  const {oct=false, lift=.26, trim=.17, cap=.34, ribs=12, tile=GOLD, tile2=GLAZE,
    eave=GOLD, base=WINE, dragon=true, ridge=false} = opt;
  const points = oct
    ? Array.from({length:8},(_,i)=>[w*.5*sin(PI/8+i*PI/4),0,d*.5*cos(PI/8+i*PI/4)])
    : [[-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2]];
  const peak = points.map(([x,_,z])=>[x*(ridge?Math.max(.05,(w-d)/w):cap),y+rise,z*(ridge ? .045 : cap)]);
  const n=points.length;
  for(let i=0;i<n;i++) {
    const j=(i+1)%n, p=points[i], q=points[j];
    const sample=(u,t)=>{
      const a=mix(p,q,u), b=mix(peak[i],peak[j],u);
      return [a[0]*(1-t)+b[0]*t, y+rise*(.42*t+.58*t*t)+lift*Math.pow(1-t,2)*Math.pow(2*u-1,4), a[2]*(1-t)+b[2]*t];
    };
    const pieces=Math.max(4,Math.round(ribs*Math.min(1,Math.hypot(p[0]-q[0],p[2]-q[2])/(oct?w*.38:w))));
    for(let k=0;k<pieces;k++) {
      const u=k/pieces,v=(k+1)/pieces;
      const a=sample(u,0),b=sample(v,0),c=sample(v,.48),f=sample(u,.48);
      const shade=(k%3)?tile:tile2;
      m.face(a,b,c,f,shade);
      m.face(f,c,sample(v,1),sample(u,1),shade);
      const l=offsetY(a,-trim*.46),r=offsetY(b,-trim*.46);
      const A=offsetY(a,-trim),B=offsetY(b,-trim);
      m.face(l,r,b,a,(k%2 || eave!==GOLD)?eave:PALE);
      m.face(A,B,r,l,base);
      const axis=[0,y-trim,0];
      m.face(B,A,axis,null,base);
      if(k%2===0) {
        const s=offsetY(mix(A,B,.43),-.016), t=offsetY(A,-.016);
        m.face(s,t,mix(t,axis,.52),mix(s,axis,.52),base===WINE?RED:DARK);
      }
    }
    m.face(peak[i],peak[j],[0,y+rise,0],null,tile);
    const outer=sample(0,0),mid=sample(0,.48);
    const thick=Math.max(.035,trim*.32);
    m.rod(outer,mid,thick,eave,5);
    m.rod(mid,peak[i],thick,eave,5);
    if(dragon) {
      // Upturned gilded corner finials.
      const k = Math.sqrt(p[0]**2+p[2]**2);
      const tip=[p[0]+p[0]/k*lift*1.35,outer[1]+lift*.7,p[2]+p[2]/k*lift*1.35];
      m.rod(outer,tip,thick*2,eave,5,thick*1.45);
      m.rod(tip,[tip[0]*1.018,tip[1]+lift*.82,tip[2]*1.018],thick*1.35,PALE,4,0);
      m.rod(outer,offsetY(outer,lift*1.07),thick*1.7,GOLD,4,0);
    }
  }
}

function crown(m,x,y,z,s) {
  const band=[[0,.38,OCHRE],[.12,.4,GOLD],[.19,.25,GOLD],[.39,.33,PALE],
    [.57,.29,GOLD],[.66,.19,OCHRE],[.72,.27,GOLD],[.77,.27,GOLD]];
  for(let i=0;i<7;i++) {
    const r=.21-.024*i, h=.77+i*.15;
    band.push([h+.01,r,PALE],[h+.055,r+.023,GOLD],[h+.15,r-.024,OCHRE]);
  }
  band.push([1.86,.09,PALE],[1.94,.09,GOLD],[2.25,0]);
  m.turn(x,z,band.map(([h,r,c])=>[y+h*s,r*s,c]),10,PI/10);
}

function pillar(m,x,z,bottom,h,r,color=RED) {
  m.turn(x,z,[
    [bottom,r*1.29,DARK],[bottom+h*.058,r*1.29,WINE],[bottom+h*.078,r*1.15,OCHRE],
    [bottom+h*.12,r*1.15,PALE],[bottom+h*.13,r,color],[bottom+h*.74,r,OCHRE],
    [bottom+h*.753,r*1.13,PALE],[bottom+h*.781,r*1.13,BRONZE],[bottom+h*.81,r*1.12,GOLD],
    [bottom+h*.835,r*1.12,color],[bottom+h*.95,r,OCHRE],[bottom+h,r*1.44]],10);
}

function fret(m,y,z,width,height,count,accent=NIGHT) {
  const cell=width/count;
  for(let i=0;i<count;i++) {
    const x=(i+.5)*cell-width/2;
    m.plane(x,y,z,cell*.86,height,PALE);
    m.plane(x,y,z+.012,cell*.796,height*.84,accent);
    for(const j of [-1,0,1]) m.plane(x+j*cell*.195,y,z+.023,.022,height*.83,BRONZE);
    m.plane(x,y,z+.024,cell*.8,.019,GOLD);
  }
}

function prayerWheel() {
  const m = new Workshop();
  m.turn(0,0,[
    [1.32,0,WINE],[1.32,1.05,BRONZE],[1.37,1.08,GOLD],[1.45,1.06,RED],
    [1.58,1.06,PALE],[1.63,1.04,OCHRE],[1.74,1.03,WINE],[2.97,1.03,OCHRE],
    [3.06,1.04,PALE],[3.1,1.06,RED],[3.26,1.06,GOLD],[3.36,1.09,BRONZE],
    [3.4,1.05,BRONZE],[3.4,0]],32);
  m.radial(16,1.033,(i)=>{
    for(const y of [1.515,3.18]) m.plane(0,y,.003,.18,.065,GOLD);
    for(const y of [1.94,2.77]) {
      m.face([-.16,y,0],[0,y-.146,0],[.16,y,0],[0,y+.146,0],i%2?PALE:GOLD);
      m.face([-.085,y,.01],[0,y-.084,.01],[.085,y,.01],[0,y+.084,.01],RED);
    }
    if(i%2) {
      m.plane(0,2.36,.002,.048,.29,PALE);
      for(const s of SIGNS) m.rod([0,2.26,.012],[s*.14,2.43,.012],.025,GOLD,4);
    } else {
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        m.face([0,2.36,.009],[.142*sin(a-.44),2.36+.142*cos(a-.44),.012],
          [.26*sin(a),2.36+.26*cos(a),.019],[.142*sin(a+.44),2.36+.142*cos(a+.44),.012],j%2?PALE:GOLD);
      }
      m.bead(0,2.36,.04,.063,JADE,6);
    }
  });
  return m.finish('Молитвенный барабан');
}
// Seven Days Pagoda — an octagonal pavilion and six square storeys.
function pagoda() {
  const m = new Workshop(), oct=PI/8;
  m.disk(0,0,0,6.45,.56,GRAY,8,6.45,oct);
  m.disk(0,.56,0,6.55,.14,IVORY,8,6.55,oct);
  m.disk(0,.7,0,6.4,.046,0xbc8065,8,6.4,oct);
  m.disk(0,.746,0,5.87,.018,0xe4c6a9,8,5.87,oct);
  m.radial(4,0,()=>{
    // Pale granite stairways and their red side rails.
    for(let i=0;i<6;i++) {
      const t=5-i;
      m.block(0,.061*(i+1),6.02+t*.49,4.52,.122*(i+1),.491,i%2?STONE:IVORY);
    }
    for (const s of SIGNS) {
      m.block(s*2.35,.485,7.23,.27,.97,2.77,IVORY);
      m.block(s*2.35,.96,7.23,.38,.09,2.78,SNOW);
      for(const z of [6.02,8.64]) {
        m.block(s*2.35,.605,z,.58,1.21,.56,IVORY);
        m.block(s*2.35,1.2,z,.67,.13,.67,SNOW);
        m.bead(s*2.35,1.56,z,.34,SNOW,10);
      }
      for(const y of [1.01,1.52]) m.rod([s*2.35,y+.3,6.02],[s*2.35,y,8.64],.063,RED,6);
      for(let j=1;j<=9;j++) m.disk(s*2.35,.99,6.02+j*.26,.036,.55+.3*(1-j/10),RED,5);
    }
  });
  m.radial(4,0,()=>{
    // Pools, scalloped bronze bowls and fine streams of water.
    m.disk(0,0,8.04,1.99,.23,STONE,20);
    m.disk(0,.23,8.04,2,.1,IVORY,20);
    m.disk(0,.33,8.04,1.82,.017,0x52bbcf,20);
    m.turn(0,8.04,[[.345,.68,BRONZE],[.65,.43,OCHRE],[.75,.8,GOLD],[.87,.81,0x66b8c2],[.87,0]],12);
    m.disk(0,.87,8.04,.085,.99,BRONZE,8);
    m.bead(0,1.86,8.04,.155,GOLD);
    m.at(0,0,8.04,0,()=>{
      m.radial(10,0,i=>{
        const peak=1.99+(i%2)*.24;
        const a=[0,1.87,0], b=[0,peak,.57],c=[0,peak-.27,.98],d=[0,.35,1.44];
        m.rod(a,b,.022,0xd4f8f6,4);
        m.rod(b,c,.022,0x8ddcec,4);
        m.rod(c,d,.022,0xa7ecf7,4,.015);
      });
    });
    for(const s of SIGNS) {
      m.block(s*1.78,1.145,5.74,.65,.79,.64,IVORY);
      m.block(s*1.78,1.56,5.74,.78,.14,.79,SNOW);
      m.bead(s*1.78,2.06,5.74,.46,SNOW,10);
    }
    for(const y of [.89,1.43,1.54]) m.block(0,y,5.74,3.43,.07,.07,RED);
    for(let j=-5;j<=5;j++) m.disk(j*.26,.86,5.74,.033,.69,RED,5);
  },PI/4);
  m.radial(8,4.66,()=>{
    for(const s of SIGNS) pillar(m,s*.26,0,.76,3.44,.21);
  },oct);
  m.disk(0,.764,0,1.34,.13,WINE,32);
  m.disk(0,.894,0,1.23,.06,GOLD,32);
  m.disk(0,.954,0,.19,3.43,RED,12);
  m.turn(0,0,[[3.93,0,WINE],[3.93,5.36,WINE],[4.12,5.45,RED],[4.15,6.18,RED],
    [4.78,6.18,WINE],[4.83,6.36,DARK],[4.92,6.43]],8,oct);
  m.radial(8,0,()=>{
    fret(m,4.46,5.728,4.56,.54,5);
    fret(m,4.02,4.993,3.78,.14,5,BRONZE);
    for(const s of SIGNS) m.block(s*2.32,4.45,5.7,.095,.8,.14,BRIGHT);
  });
  roof(m,5.06,14.4,14.4,1.02,{oct:true,cap:.59,ribs:22,lift:.30,trim:.22,tile2:OCHRE});
  m.block(0,6.2,0,5.87,.53,5.87,RED);
  m.radial(4,0,()=>fret(m,6.22,2.95,5.72,.34,8));
  m.block(0,6.51,0,6.13,.14,6.13,OCHRE);
  m.block(0,6.65,0,4.41,.2,4.41,BRIGHT);
  let y=6.75;
  for(let i=0;i<6;i++) {
    const wall=3.71-i*.21, h=i===0 ? .81 : .66, w=6.42-i*.305, top=i===5;
    m.block(0,y+h/2,0,wall,h,wall,RED);
    m.block(0,y+.026,0,wall+.11,.06,wall+.11,BRIGHT);
    m.radial(4,0,()=>fret(m,y+h*.46,wall/2+.011,wall-.15,h*.55,4,0x683530));
    const a=y+h+.075;
    roof(m,a,w,w,top?1.39:.38,{cap:top ? .21 : (wall-.21)/w,lift:.22,trim:.145,ribs:21});
    y=a+(top?1.39:.34);
  }
  crown(m,0,y,0,.88);
  const object = m.finish('Пагода семи дней');
  object.userData.drum = prayerWheel();
  object.userData.radius = 9.65;
  object.add(object.userData.drum);
  return object;
}

export function makeLandmark(id) {
  switch(id) {
    case 'pagoda': return pagoda();
    case 'gates': return gates();
    case 'arch': return arch();
    case 'temple': return temple();
    case 'chess': return chess();
    default: throw new Error('Неизвестный объект Элисты: '+id);
  }
}
// Small geometric paintings in the spirit of the framed friezes over both gates.
function painting(m,x,y,z,w,h,seed) {
  m.plane(x,y,z,w,h,SNOW);
  m.plane(x,y,z+.013,w*.92,h*.91,BRONZE);
  m.plane(x,y,z+.026,w*.86,h*.82,[0x80b6c3,0xe4c389,0x68a4bd,0xeda76d][seed%4]);
  const sunX=x+sin(seed*4.6)*w*.22, sunY=y+h*.192, r=Math.min(w,h)*.093;
  m.face([sunX-r,sunY,z+.033],[sunX,sunY-r,z+.033],[sunX+r,sunY,z+.033],[sunX,sunY+r,z+.033],PALE);
  const a=x-w*.43,b=x+w*.43,bot=y-h*.15;
  m.face([a,bot,z+.045],[b,bot,z+.045],[x+w*sin(seed)*.23,y+.202*h,z+.045],null,0x64798a);
  m.face([a,bot,z+.052],[b,bot,z+.052],[x-w*sin(seed)*.28,y+.08*h,z+.052],null,0x4a8479);
  m.plane(x,y-h*.28,z+.065,w*.86,h*.26,seed%2?0xa9a550:0x758650);
  const scene=seed%5;
  if(scene===0) {
    // A broad river and a sailing boat.
    m.plane(x,y-h*.28,z+.071,w*.86,h*.26,0x268ba9);
    m.plane(x,y-h*.05,z+.083,w*.018,h*.452,DARK);
    m.face([x-w*.19,y-h*.142,z+.091],[x-w*.021,y-h*.142,z+.091],[x-w*.021,y+h*.16,z+.091],null,SNOW);
    m.face([x+w*.016,y-h*.142,z+.091],[x+w*.18,y-h*.142,z+.091],[x+w*.016,y+h*.081,z+.091],null,RED);
    m.face([x-w*.149,y-h*.28,z+.092],[x+w*.149,y-h*.28,z+.092],[x+w*.221,y-h*.17,z+.092],[x-w*.221,y-h*.17,z+.092],BRONZE);
  } else if(scene===1) {
    for (const q of SIGNS) {
      const px=x+q*w*.159;
      m.plane(px,y-h*.153,z+.074,w*.173,h*.123,WINE);
      m.face([px+w*.044,y-h*.147,z+.09],[px+w*.146,y+h*.008,z+.09],[px+w*.069,y+h*.021,z+.09],null,DARK);
      m.plane(px+w*.114,y+h*.004,z+.093,w*.09,h*.067,WINE);
      for (const p of SIGNS) m.plane(px+p*w*.063,y-h*.261,z+.091,w*.021,h*.116,DARK);
    }
  } else if(scene===2) {
    for(let i=0;i<3;i++) {
      const px=x+(i-1)*w*.228,s=i===1 ? 1 : .71;
      m.plane(px,y-h*.238,z+.075,w*.198*s,h*.076,SNOW);
      m.plane(px,y-h*.136,z+.081,w*.12*s,h*.15,IVORY);
      m.face([px-w*.104*s,y-h*.075,z+.099],[px+w*.104*s,y-h*.075,z+.099],[px,y+h*.195*s,z+.099],null,GOLD);
    }
  } else if(scene===3) {
    const hut=x+w*.16*cos(seed);
    m.plane(hut,y-h*.19,z+.077,w*.27,h*.19,IVORY);
    m.face([hut-w*.17,y-h*.1,z+.087],[hut+w*.17,y-h*.1,z+.087],[hut,y+h*.026,z+.087],null,SNOW);
    m.plane(hut,y-h*.21,z+.096,w*.071,h*.14,RED);
  } else {
    m.plane(x,y-h*.18,z+.08,w*.19,h*.22,RED);
    m.face([x-w*.19,y-h*.07,z+.09],[x+w*.19,y-h*.07,z+.09],[x,y+h*.057,z+.09],null,GOLD);
  }
}

function medallion(m,x,y,z,r,c=GOLD) {
  for(let i=0;i<16;i++) {
    const t=i*PI/8;
    const p=(a,d,h)=>[x+r*sin(a)*d,y+r*cos(a)*d,z+h];
    m.face(p(t,1,0),p(t+PI/8,1,0),p(t+PI/8,.78,.055),p(t,.78,.055),i%2?c:PALE);
    if(!(i%2)) m.face(p(t-.27,.34,.06),p(t,.73,.02),p(t+.27,.34,.06),p(t,0,.07),c);
  }
  m.bead(x,y,z+.068,r*.227,PALE,6);
}
function motif(m,x,y,z,r,c) {
  for(let i=0;i<4;i++) {
    const a=PI*i*.5, px=x+sin(a)*r*.4, py=y+cos(a)*r*.4;
    for(let j=0;j<4;j++) {
      const o=j*PI*.5;
      const p=(t,k)=>[px+sin(t)*r*k,py+cos(t)*r*k,z+.003*i];
      m.face(p(o,.40),p(o,.52),p(o+PI/2,.52),p(o+PI/2,.40),c);
    }
  }
}

function gates() {
  const m=new Workshop(), azure=0x65b1d3, green=0x419042;
  // Five small, open roof pavilions, with the highest in the middle.
  function pavilion(x,base,w,d,y,rise,central,outer) {
    m.at(x,0,0,0,()=>{
      m.block(0,base,0,w,.17,d,BLUE);
      m.block(0,base+.126,0,w+.12,.082,d+.08,GOLD);
      for(const s of SIGNS) {
        for(const z of [-1,0,1]) {
          const X=s*(w/2-.23), Z=z*(d/2-.23);
          m.disk(X,base,Z,.105,y-base,RED,6);
        }
        m.block(0,base+.67,s*(d/2-.04),w,.067,.067,GOLD);
        m.block(0,base+.43,s*(d/2-.04),w,.043,.043,OCHRE);
        for(let i=-2;i<=2;i++) m.block(i*w*.219,base+.405,s*(d/2-.04),.048,.62,.045,PALE);
        m.block(s*w/2,base+.67,0,.067,.067,d,GOLD);
      }
      m.block(0,y-.31,0,w-.08,.21,d-.1,JADE);
      roof(m,y,w+1.23,d+1.05,rise,{ridge:!outer,ribs:central?30:18,lift:central ? .44 : .34,
        trim:.225,cap:.12,tile2:OCHRE,base:BLUE});
      crown(m,0,y+rise,0,central ? .84 : .48);
      if(!outer) for(const s of SIGNS) m.disk(s*(w-d)*.5,y+rise-.09,0,.133,.3,BRIGHT,6,.041);
    });
  }
  for(const s of SIGNS) {
    // Red cylindrical paired posts leave the three walkways clear below.
    for(const [a,z,h] of [[3.46,2.01,6.37],[4.34,2.01,6.37],[9.51,1.58,5.5],[13.46,1.58,5.5]]) {
      for(const t of SIGNS) {
        const x=s*a, Z=t*z;
        m.disk(x,0,Z,.352,.18,STONE,8);
        m.disk(x,.18,Z,.232,h-.18,RED,10);
        m.disk(x,h-.16,Z,.3,.2,BRIGHT,8);
        m.boxes.push([x,Z,.68,.68]);
      }
    }
    const mid=9.36*s;
    m.block(mid,5.32,0,10.36,.27,3.8,azure);
    m.block(mid,6.27,0,10.36,1.62,3.67,JADE);
    m.block(mid,7.23,0,10.43,1.61,3.86,0xc0581e);
    m.block(mid,8.05,0,10.54,.18,4,RED);
    m.at(mid+s*.29,0,0,0,()=>roof(m,8.36,11.53,4.92,1.05,{ridge:true,lift:.30,ribs:27,base:JADE}));
    for(const a of [6.61,12.09]) {
      const outer=a>10, top=outer?9.96:9.72;
      m.block(s*a,(top+7.86)/2,0,3.36,top-7.86,4.13,azure);
      pavilion(s*a,top,3.52,3.09,top+1.23,outer?1.06:.86,false,outer);
    }
    m.block(s*3.94,6.55,0,1.36,1.99,4.59,BLUE);
    m.block(s*3.94,5.59,0,1.52,.17,4.78,GOLD);
    m.block(s*3.94,7.57,0,1.54,.18,4.79,GOLD);
    m.block(s*2.355,7.16,0,2.31,1.49,3.97,RED);
    m.block(s*2.355,6.38,0,2.31,.16,4.17,JADE);
  }
  // A semicircular soffit in the centre and turquoise trim following its edge.
  for(let i=0;i<16;i++) {
    const a=PI*i/16, b=PI*(i+1)/16;
    const p=(t,r,z)=>[cos(t)*r,6.30+sin(t)*r,z];
    m.face(p(a,1.2,2),p(a,1.2,-2),p(b,1.2,-2),p(b,1.2,2),BLUE);
    for(const s of SIGNS) {
      m.face(p(a,1.2,s*2),p(b,1.2,s*2),[cos(b)*1.2,7.92,s*2],[cos(a)*1.2,7.92,s*2],RED);
      m.face(p(a,1.2,s*2.02),p(b,1.2,s*2.02),p(b,1.36,s*2.02),p(a,1.36,s*2.02),JADE);
    }
  }
  m.block(0,8.83,0,7.46,1.96,4.07,green);
  pavilion(0,9.82,7.26,4.05,11.59,1.43,true,false);
  m.radial(2,0,i=>{
    const seed=17*i;
    m.block(0,10.95,2.53,1.55,2.27,.28,BLUE);
    m.face([-.78,12.08,2.68],[.78,12.08,2.68],[0,12.97,2.68],null,BLUE);
    medallion(m,0,11.89,2.71,.45);
    motif(m,0,10.7,2.72,.42,SNOW);
    medallion(m,0,8.77,2.075,.73);
    for(const s of SIGNS) {
      painting(m,s*2.79,8.86,2.055,1.63,1.54,seed+3+s);
      m.plane(s*1.39,8.86,2.07,.846,1.57,SNOW);
      m.plane(s*1.39,8.86,2.08,.72,1.46,NIGHT);
      for(const y of [8.52,9.18]) motif(m,s*1.39,y,2.11,.36,IVORY);
      medallion(m,s*2.29,7.14,2.027,.60);
      m.plane(s*3.94,6.6,2.311,1.26,1.79,PALE);
      m.plane(s*3.94,6.6,2.32,1.1,1.67,BLUE);
      medallion(m,s*3.94,6.6,2.344,.451,BRONZE);
      for(const a of [6.61,12.09]) {
        for(const side of SIGNS) painting(m,s*a+side,8.91,2.085,1.03,1.18,seed+Math.round(a)+2*side+s);
        m.plane(s*a,8.87,2.09,.79,1.39,NIGHT);
        motif(m,s*a,8.91,2.12,.39,SNOW);
      }
      for(const a of [5.82,8.16]) painting(m,s*a,7.23,1.95,2.17,1.41,seed+Math.round(a)+s);
      m.plane(s*10.67,7.24,1.95,2.25,1.42,WINE);
      motif(m,s*10.67,7.24,2.02,.68,SNOW);
      m.plane(s*13.12,7.24,1.95,2.38,1.43,BLUE);
      medallion(m,s*13.12,7.24,1.98,.54);
      for(let j=0;j<6;j++) {
        const x=s*(5.32+j*1.53);
        m.plane(x,5.95,1.855,1.39,.68,0x244963);
        m.plane(x,5.95,1.87,.072,.69,azure);
      }
      // Stepped lacquer lattice bracing the central span.
      for(let j=0;j<5;j++) {
        m.block(s*(3.25-(5-j)*.153),6.23-j*.223,2.01,(5-j)*.306,.06,.06,RED);
        m.block(s*(3.25-(5-j)*.306),6.23-j*.223/2,2.02,.06,j*.223+.073,.06,WINE);
      }
    }
  });
  return m.finish('Алтн Босх');
}
// Southern Gate on Pushkina Street. The shafts are painted in spirals.
function arch() {
  const m=new Workshop(), mahogany=0x6a2c25, tile=0xa84436, cedar=0x913a27;
  for(const s of SIGNS) {
    for(const a of [5.26,10.64]) for(const b of SIGNS) {
      const x=s*a,z=b*2.35;
      m.disk(x,0,z,.47,.21,STONE,8);
      m.turn(x,z,[[.21,.39,mahogany],[.44,.36,BRONZE],[.54,.34,GOLD],[.69,.34,PALE],[.75,.288]],12);
      m.turn(x,z,[[4.75,.291,BLUE],[4.92,.291,GOLD],[4.96,.355,OCHRE],[5.17,.355,GOLD],[5.61,.419]],12);
      const palette=[0xd74e30,0xed6946,OCHRE,GOLD,GOLD,GOLD,0x417bab,0x5fa6c3,0x76adcf,GOLD,GOLD,PALE];
      for(let j=0;j<18;j++){
        const point=(k,l)=>[x+.29*sin(k*.49+l*PI/6),.74+k*.225,z+.29*cos(k*.49+l*PI/6)];
        for(let l=0;l<12;l++) m.face(point(j,l),point(j,l+1),point(j+1,l+1),point(j+1,l),palette[l]);
      }
      m.boxes.push([x,z,.88,.88]);
    }
    const mid=s*8.15;
    m.block(mid,6.45,0,8.68,1.78,5.77,mahogany);
    m.block(mid,5.53,0,8.87,.159,5.91,cedar);
    m.block(mid,7.44,0,8.93,.35,5.96,cedar);
    m.block(mid,7.9,0,8.48,.58,5.7,DARK);
    m.at(mid,0,0,0,()=>{
      roof(m,8.36,10.65,7.58,1.45,{ridge:true,lift:.48,trim:.27,ribs:30,tile,tile2:cedar,eave:mahogany,base:mahogany,dragon:false});
      for(let j=-4;j<=4;j++) for(let k=-2;k<=2;k++)
        m.face([j*.89-.4,5.437,k*1.03-.46],[j*.89+.4,5.437,k*1.03-.46],
          [j*.89+.4,5.437,k*1.03+.46],[j*.89-.4,5.437,k*1.03+.46],null,0xd1bb93);
    });
    m.at(s*12.49,0,0,s*PI/2,()=>painting(m,0,6.45,.026,4.92,1.43,5+s));
  }
  m.block(0,7.97,0,7.8,1.33,5.49,cedar);
  m.block(0,9.25,0,10.87,1.34,5.53,mahogany);
  m.block(0,10.25,0,11.44,.84,5.71,cedar);
  m.block(0,11.31,0,11.31,1.42,5.49,mahogany);
  m.block(0,12.02,0,11.79,.24,5.78,DARK);
  for(let j=-3;j<=3;j++) for(let k=-2;k<=2;k++)
    m.face([j*1.05-.48,7.293,k*1.03-.46],[j*1.05+.48,7.293,k*1.03-.46],
      [j*1.05+.48,7.293,k*1.03+.46],[j*1.05-.48,7.293,k*1.03+.46],null,IVORY);
  m.radial(2,0,i=>{
    painting(m,0,7.97,2.769,4.3,1.07,i);
    for(const s of SIGNS) {
      m.plane(s*2.936,7.97,2.769,1.2,1.04,IVORY);
      motif(m,s*2.936,7.97,2.856,.54,mahogany);
      for(const q of SIGNS) painting(m,s*8.15+q*2.79,6.45,2.92,2.37,1.26,6+q+s+i);
      m.plane(s*8.15,6.45,2.93,2.37,1.28,IVORY);
      m.plane(s*8.15,6.45,2.96,2.22,1.16,NIGHT);
      for(const q of SIGNS) motif(m,s*8.15+q*.5,6.45,3,.554,IVORY);
      m.at(s*8.15,0,0,0,()=>fret(m,7.91,2.86,7.98,.38,10,DARK));
    }
    for(let j=-2;j<=2;j++){
      const x=j*2.21;
      if(j!==0) painting(m,x,11.34,2.791,1.923,1.14,9+j+6*i);
      else {
        m.plane(0,11.34,2.791,1.92,1.14,PALE);
        medallion(m,0,11.34,2.83,.493,RED);
      }
      m.plane(x,10.25,2.864,2,.61,DARK);
      for(const s of [-1,0,1]) motif(m,x+s*.54,10.25,2.925,.268,OCHRE);
      m.block(x+1.09,10.81,2.88,.141,2.39,.19,mahogany);
    }
    fret(m,9.24,2.79,10.8,.977,16,DARK);
    for(let j=-6;j<=6;j++) m.block(j*.884,12.1,3.027,.158,.24,.787,cedar);
  });
  roof(m,12.43,15.46,7.86,1.77,{ridge:true,lift:.89,ribs:44,trim:.31,tile,tile2:cedar,eave:mahogany,base:mahogany,dragon:false});
  m.block(0,14.23,0,7.7,.143,.421,tile);
  return m.finish('Южные ворота');
}
// Central Khurul. Four façades share the same upper gallery. The southern
// portal alone has the broad approach stairs and the two small pavilions.
function temple() {
  const m=new Workshop(), white=0xfffaeb, cream=0xffe6ad, saffron=0xeeb858;
  const light=0xf3eddd, goldGlass=0x958956, maroon=0x8c1a28, plum=0x8b6462;
  m.boxes.push([0,0,41,41],[0,30,16.3,8.5]);
  // Granite plinth and the three main bands of the cloister façade.
  m.block(0,1.21,0,40.86,2.42,40.86,0x92725f);
  for(const y of [.22,1.24,2.37]) m.block(0,y,0,41.02,.148,41.02,0xc0a384);
  m.block(0,8.65,0,39.82,12.58,39.82,white);
  m.block(0,15.7,0,39.86,1.6,39.86,plum);
  m.block(0,18.22,0,39.85,3.54,39.85,saffron);
  m.block(0,22.94,0,39.84,5.98,39.84,light);
  m.block(0,25.9,0,40.62,.55,40.62,white);
  m.block(0,26.26,0,40.83,.21,40.83,GOLD);
  m.block(0,26.52,0,40.17,.35,40.17,white);
  function glass(x,y,z,w,h,n,v,c=goldGlass){
    m.plane(x,y,z,w+.31,h+.33,OCHRE);
    m.plane(x,y,z+.047,w+.176,h+.17,PALE);
    m.plane(x,y,z+.096,w,h,c);
    for(let i=1;i<n;i++) m.plane(x-w/2+i*w/n,y,z+.13,.066,h,GOLD);
    for(let i=1;i<v;i++) m.plane(x,y-h/2+i*h/v,z+.136,w,.068,GOLD);
  }
  m.radial(4,0,i=>{
    const front=!i, w=front?17.42:14.48;
    m.boxes.push(i%2?[i===1?23.41:-23.41,0,5.86,w+1]:[0,i===0?23.41:-23.41,w+1,5.86]);
    // Deep bronze-glass atrium and paired lacquer columns.
    m.block(0,10.48,20.05,w+3.19,16.12,.94,white);
    glass(0,10.43,20.56,w+1.06,14.12,12,8);
    m.block(0,1.22,23.47,w+1.28,2.44,5.95,0xb99f88);
    m.block(0,2.41,23.47,w+1.42,.21,6.09,IVORY);
    for(const s of SIGNS) {
      m.block(s*1.27,5.08,20.93,2.49,5.12,.53,maroon);
      m.plane(s*1.27,5.05,21.21,2.07,4.71,0x572527);
      m.plane(s*.384,5.04,21.241,.106,.89,GOLD);
      for(const x of [w/2-.91,w*.187]) {
        for(const z of [22.68,25.16]){
          const X=x*s;
          m.disk(X,2.52,z,.537,.35,DARK,8);
          m.disk(X,2.87,z,.449,9.37,maroon,10);
          m.disk(X,12.06,z,.478,.23,GOLD,8);
          m.block(X,12.51,z,1.34,.51,1.29,RED,1.82,1.72);
          m.block(X,12.83,z,1.9,.26,1.73,GOLD);
        }
      }
      glass(s*12.18,7.88,19.94,2.38,7.86,2,4,0x897449);
      glass(s*12.61,17.92,19.95,2.81,2.13,3,2);
    }
    m.block(0,13.03,23.38,w+.86,.33,6.75,WINE);
    m.block(0,14.46,23.38,w+.63,2.57,6.73,cream);
    m.block(0,15.75,23.38,w+.98,.23,7.02,white);
    m.block(0,15.93,23.38,w+.86,.114,6.93,PALE);
    for(let j=-1;j<=1;j++){
      const x=j*w/3;
      m.plane(x,14.46,26.76,w/3-.227,2.17,BRONZE);
      m.plane(x,14.46,26.81,w/3-.435,1.966,white);
      medallion(m,x,14.46,26.87,.528);
    }
    if(front) {
      m.block(0,16.22,25.95,5.14,.55,.49,PALE);
      medallion(m,0,17.65,25.97,1.28);
      for(const s of SIGNS){
        m.rod([s*1.74,16.5,26],[s*2.9,16.73,26],.21,GOLD,6,.22);
        m.rod([s*1.78,16.51,26],[s*1.55,17.13,26],.147,GOLD,6,.092);
        m.bead(s*1.53,17.13,26,.169,GOLD);
      }
    }
    // Eight wheel medallions between pilasters on each façade.
    m.block(0,20.47,20.07,29.34,.47,.69,white);
    m.block(0,20.77,20.14,29.43,.123,.65,PALE);
    m.block(0,25.41,20.13,29.59,.281,.74,white);
    for(let j=0;j<8;j++){
      const x=(j-3.5)*3.58;
      m.plane(x,23.04,19.963,3.38,4.09,cream);
      m.plane(x,23.04,20.021,3.08,3.79,white);
      m.block(x,21.34,20.26,2.21,.36,.83,white);
      m.block(x,21.62,20.36,1.83,.21,.53,GOLD);
      medallion(m,x,23.03,20.37,1.116);
      m.block(x+1.79,22.96,20.12,.344,4.53,.61,white);
      m.block(x+1.79,25.02,20.12,.71,.251,.87,PALE);
      if(j%2===0) m.disk(x+1.79,26.66,19.84,.182,1.33,GOLD,6,.036);
    }
  });
  // Four corner towers capped by white and gold stupas.
  m.radial(4,0,()=>{
    const x=17.41,z=17.41;
    m.block(x,8.64,z,6.16,12.49,6.16,white);
    m.block(x,15.7,z,6.174,1.71,6.174,plum);
    m.block(x,18.32,z,6.168,3.61,6.168,saffron);
    m.block(x,20.12,z,6.33,.41,6.33,white);
    m.block(x,24.34,z,5.97,8.29,5.97,white);
    m.block(x,28.59,z,6.38,.334,6.38,IVORY);
    m.block(x,28.96,z,6.49,.384,6.49,white);
    m.block(x,29.51,z,5.86,.8,5.86,white,4.7,4.7);
    m.at(x,0,z,0,()=>{
      m.radial(4,0,i=>{
        if(i<2) {
          glass(0,18.14,3.096,1.77,1.91,2,2);
          m.plane(0,24.33,3.012,3.57,4.69,saffron);
          m.plane(0,24.29,3.051,2.94,4.213,white);
          glass(0,24.18,3.088,2.02,3.38,2,3);
        }
        m.plane(0,32.17,2.036,2.05,2.95,OCHRE);
        m.plane(0,32.17,2.09,1.65,2.56,DARK);
        m.bead(0,32.3,2.166,.344,BRONZE);
        m.bead(0,31.61,2.142,.497,GOLD,6,.61);
        m.rod([0,33.57,2.05],[0,36.69,0],.106,GOLD,6);
      });
      m.turn(0,0,[[29.86,1.61,IVORY],[30.62,1.92,white],[32.87,2.11,white],[33.83,.95,GOLD],
        [34.13,.77,GOLD],[36.64,.15]],12);
      crown(m,0,36.59,0,.73);
    });
  });
  // Square, gilded upper shrine with a second pavilion on its roof.
  m.block(0,30.23,0,25.77,7.21,25.77,light);
  m.block(0,35.18,0,25.82,2.77,25.82,saffron);
  m.radial(4,0,()=>{
    m.block(0,30.79,13.09,12.81,8.36,.71,white);
    m.block(0,29.96,13.74,9.86,6.62,.67,white);
    glass(0,29.88,14.107,8.65,4.75,4,2);
    for(const s of SIGNS) glass(s*9.39,29.5,12.91,3.14,3.64,2,2);
    medallion(m,0,34.066,13.561,.716);
  });
  m.block(0,36.61,0,27.17,.48,27.17,BRONZE);
  m.block(0,36.97,0,28.69,.372,28.69,GOLD);
  roof(m,37.74,33.28,33.28,4.14,{cap:.368,lift:1.75,trim:.77,ribs:43,base:0x7d4827});
  m.block(0,42.06,0,12.89,.57,12.89,white);
  m.block(0,45.68,0,10.58,7.12,10.58,white);
  m.radial(4,0,()=>{
    for(const j of [-1,0,1]) glass(j*3.47,45.61,5.34,2.32,4.74,2,3,0x82734b);
    for(const j of [-1.5,-.5,.5,1.5]) m.block(j*3.47,45.62,5.41,.335,6.78,.309,maroon);
    m.block(0,43.21,6.19,12.58,.15,.17,white);
    for(let j=-5;j<=5;j++) m.block(j*1.139,42.77,6.19,.152,1.06,.164,IVORY);
  });
  m.block(0,49.19,0,12.39,.38,12.39,WINE);
  roof(m,49.91,15.41,15.41,4.98,{cap:.136,lift:1.36,trim:.61,ribs:32,base:maroon});
  crown(m,0,54.89,0,3.604);
  for(let i=0;i<15;i++) {
    const y=2.49-i*.166;
    m.block(0,y*.5,26.59+i*.525,15.78,y,.53,i%2?STONE:IVORY);
    for(const s of SIGNS) m.block(s*7.9,y*.5+.234,26.59+i*.525,.49,y+.468,.53,white);
  }
  for(const s of SIGNS) {
    const X=s*7.9;
    for(let i=0;i<=6;i++) m.disk(X,2.92-i*.39,26.67+i*1.23,.093,1.14,GOLD,6);
    m.rod([X,4.04,26.61],[X,1.67,34.04],.101,GOLD,6);
    const x=s*17,z=27;
    m.boxes.push([x,z,5,5]);
    m.at(x,0,z,0,()=>{
      m.block(0,.201,0,5,.402,5,GRAY);
      m.block(0,.563,0,4.53,.34,4.53,0x6a5845);
      m.block(0,.844,0,4.07,.227,4.07,BRONZE);
      m.block(0,1.266,0,1.37,.64,1.37,0x695341);
      m.block(0,1.65,0,1.56,.168,1.56,GOLD);
      m.bead(0,2.04,0,.592,BRONZE,8,.35);
      m.bead(0,2.48,0,.377,GOLD,8,.64);
      m.bead(0,3.126,0,.242,BRONZE);
      m.radial(4,0,()=>pillar(m,1.66,1.66,.958,3.54,.136,maroon));
      m.block(0,4.47,0,4.14,.234,4.14,BLUE);
      m.block(0,4.69,0,4.52,.244,4.52,JADE);
      roof(m,5.04,5.96,5.96,1.53,{lift:.396,trim:.21,cap:.05,ribs:17,base:BLUE});
      crown(m,0,6.57,0,.49);
    });
  }
  return m.finish('Золотая обитель Будды Шакьямуни');
}
// City Chess. The fan-shaped footprint fits the southwest corner of its block.
// Stacked white wings wrap around a glazed atrium with a two-part conical roof.
function chess() {
  const m=new Workshop(), marble=0xeef1f4, stripe=0xc4cbd2, navy=0x304960, steel=0x647586;
  const sand=0xe9c69e, warm=0xd6ae84, brass=0xd6ae5e, gray=0x919ca5;
  // Narrow cross sections preserve the oblique walls for collisions.
  for(let i=0;i<24;i++) {
    const z=-27.17+1.964*i;
    const l=z<1.19 ? -22.21+(1.19-z)*1.406 : -22.21+(z-1.19)*.51;
    const r=z<7.59 ? 19.1-(28.19+z)*.012 : 18.67-(z-7.59)*.754;
    m.boxes.push([(r+l)/2,z,r-l,1.966]);
  }
  m.boxes.push([0,20.02,22.64,2.14],[0,23.28,17.22,4.5],[0,28.28,13.72,5.62]);
  // Free-form wings: points travel from left to right across the front.
  function prism(points,bottom,top,color) {
    const center=points.reduce(([x,z],[u,v])=>[x+u/points.length,z+v/points.length],[0,0]);
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i], [u,v]=points[(i+1)%points.length];
      m.face([x,bottom,z],[u,bottom,v],[u,top,v],[x,top,z],color);
      m.face([x,top,z],[u,top,v],[center[0],top,center[1]],null,color);
    }
  }
  function edge(a,b,fn) {
    const [x,z]=a,[u,v]=b, len=Math.hypot(u-x,v-z);
    m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,u-x),()=>fn(len));
  }
  function fenestrate(y,w,h,n,z=.088) {
    m.plane(0,y,z,w,h,navy);
    const cell=w/n;
    for(let i=0;i<n;i++) {
      const x=-w/2+i*cell+.055;
      m.glazed([x,y-h*.47,z+.025],[x+cell-.11,y-h*.47,z+.025],[x+cell-.11,y+h*.47,z+.025],
        [x,y+h*.47,z+.025],0x293d54,i%3===0?0x6593a9:0x527993);
    }
    m.plane(0,y-h*.5,z+.02,w+.11,.12,gray);
  }
  const plan=[[-13.08,19.12],[-8.75,19.12],[-8.75,14.61],[8.62,14.61],[8.62,18.73],[10.27,18.73],
    [18.67,7.59],[19.1,-28.19],[-22.21,1.19]];
  prism(plan,0,2.4,sand);
  prism(plan,2.4,13.96,marble);
  prism(plan,13.96,14.35,gray);
  prism(plan,14.35,14.77,marble);
  for(let i=0;i<plan.length;i++){
    const a=plan[i], b=plan[(i+1)%plan.length];
    edge(a,b,w=>{
      for(let j=0;j<7;j++) m.plane(0,4.78+j*1.35,.037,w,.65,stripe);
      if(w>5.5) {
        fenestrate(3.83,w-1.11,2.57,Math.round(w/2.1));
        if(i===5) {
          for(let j=0;j<5;j++) m.plane(0,6.51+j*1.152,.061,w-.33,.61,steel);
        } else {
          const n=Math.floor(w/3.3);
          for(let j=0;j<n;j++) for(const y of [7.28,10.91]) {
            const x=-w/2+w*(j+.5)/n;
            m.plane(x,y,.069,1.86,2.18,marble);
            m.plane(x,y,.097,1.49,1.81,navy);
            m.plane(x,y,.114,.081,1.81,steel);
          }
        }
        m.plane(0,13.64,.073,w,.126,gray);
      }
    });
  }
  const upper=[[-13.91,8.99],[14.58,8.99],[15.27,-21.91],[-17.42,1.95]];
  prism(upper,14.68,18.11,marble);
  prism(upper,18.11,18.49,stripe);
  prism(upper,18.49,18.93,marble);
  for(let i=0;i<upper.length;i++) {
    edge(upper[i],upper[(i+1)%upper.length],w=>fenestrate(16.74,w-1.87,2.21,Math.round(w/2.4)));
  }
  m.block(-13.94,15.11,5.72,5.44,1.06,8.65,marble);
  m.block(14.55,15.15,3.98,5.11,1.17,8.23,marble);
  for(const s of SIGNS) {
    m.disk(s*13.97,18.91,s>0?-7:4,.091,3.49,gray,6);
    m.disk(s*13.97,22.4,s>0?-7:4,.049,1.37,marble,6);
  }
  // The main glass façade darkens at ground level. Narrow mullions continue
  // up the sloping roof and converge at a small gilt point.
  m.block(0,1.26,16.51,20.72,2.52,8.37,warm);
  m.disk(0,0,8.38,14.31,2.57,sand,36);
  const rows=[
    [2.57,14.19,0x24384a,0x2d4556],[4.67,14.19,0x405e71,0x293e55],
    [6.82,14.19,0x56809a,0x3d647f],[8.97,14.19,0x7b9fb7,0x5b7c99],
    [11.12,14.19,0x86a8bf,0x7193ab],[13.27,14.19,0xa9ccdb,0x7ea1b5],
    [13.39,14.19,0x35526e,0x2e4662],[14.63,12.39,0x41617e,0x354c6d],
    [15.87,10.59,0x426585,0x324e72],[17.11,8.79,0x46668a,0x34537a],
    [18.35,6.99,0x496b8c,0x375982],[19.59,5.19,0x4f7194,0x3c5a77],
    [19.86,5.19,0x7493ad,0x53779a],[20.93,3.51,0x6a8da4,0x3b5679],
    [22,1.83,0x516f91,0x3f5676],[22.92,.296,0x4d7186,0x345473]];
  const pane=(theta,y,r)=>[r*sin(theta),y,8.38+r*cos(theta)];
  for(let i=-24;i<24;i++){
    const a=i*PI/24,b=(i+1)*PI/24;
    for(let j=(i< -16||i>=16)?10:0;j<rows.length-1;j++){
      const [y,r]=rows[j], [Y,R]=rows[j+1];
      const tint=((i+36)%8<2 || i< -7)?3:2;
      if(j===5||j===11) m.face(pane(a,y,r),pane(b,y,r),pane(b,Y,R),pane(a,Y,R),brass);
      else m.glazed(pane(a,y,r),pane(b,y,r),pane(b,Y,R),pane(a,Y,R),rows[j][tint],rows[j+1][tint]);
      const t=Math.min(1,.078/(Y-y));
      m.face(pane(a,y,r+.027),pane(b,y,r+.027),pane(b,y+(Y-y)*t,r+(R-r)*t+.027),
        pane(a,y+(Y-y)*t,r+(R-r)*t+.027),brass);
      m.face(pane(a,y,r+.039),pane(a+.068/r,y,r+.039),pane(a+.068/R,Y,R+.039),pane(a,Y,R+.039),brass);
    }
  }
  m.disk(0,22.84,8.38,.447,.311,GOLD,12,.025);
  // A shallow entrance canopy on pale granite steps.
  m.block(0,1.296,23.04,17.24,2.592,4.97,sand);
  m.block(0,1.47,20.52,22.66,2.49,1.12,warm);
  m.block(0,4.13,22.58,6.66,3.08,.38,navy);
  m.block(0,6.46,23.77,11.76,.49,5.39,steel);
  m.block(0,6.75,23.77,11.89,.123,5.49,gray);
  for(const s of SIGNS) {
    for(const z of [22.64,25.54]) {
      m.block(s*4.29,4.32,z,.526,3.79,.537,marble);
      m.block(s*4.29,5.77,z,.561,.18,.57,brass);
      m.block(s*4.29,2.69,z,.738,.257,.753,gray);
    }
    m.plane(s*1.25,4.19,22.83,2.43,3.16,0x844334);
    m.plane(s*1.25,4.19,22.88,2.08,2.8,0x1e3448);
    m.plane(s*.396,4.092,22.97,.106,.76,brass);
  }
  for(let i=0;i<15;i++) {
    const h=(15-i)*.171,z=25.69+i*.373;
    m.block(0,h/2,z,12.67,h,.38,i%2?sand:warm);
    for(const s of SIGNS) m.block(s*6.51,h*.5+.319,z,.68,h+.638,.38,sand);
  }
  for(const s of SIGNS) {
    m.block(s*8.01,2.715,24.1,.94,.33,2.41,warm);
    m.block(s*8.01,2.936,24.1,1.08,.122,2.51,marble);
    for(let i=0;i<4;i++) m.bead(s*8.01,3.11,23.29+i*.53,.507,0x567c42,7,.39);
  }
  return m.finish('Дворец шахмат');
}

// Gate of the Central Khurul. Four pillars leave the centre open, with two
// lower roofs above the side passages and a wheel on the main ridge.
export function templePortal(){
 const m=new Workshop();
 for(let side of SIGNS){
  for(let i=0;i<2;i++){
   let x=side*(i?8.2:4.45),tall=i?4.52:6.14;
   m.block(x,.28,0,1.21,.88,1.19,0xc3b7ab);
   m.block(x,.75,0,1.26,.13,1.25,IVORY);
   pillar(m,x,0,.78,tall-.7,i?.326:.438,RED);
   m.block(x,tall-.08,0,i?1.13:1.55,.37,1.34,WINE);
   m.block(x,tall+.12,0,i?1.29:1.74,.092,1.5,GOLD);
   m.boxes.push([x,0,1.18,1.19])
  }
  m.at(side*6.39,0,0,0,()=>{
   m.block(0,4.2,0,3.8,.56,1.26,RED);
   m.block(0,4.34,0,4.2,.12,1.52,BLUE);
   for(let k=-2;k<=2;k++)motif(m,k*.67,4.16,.65,.209,PALE);
   roof(m,4.57,5.1,3.2,1.23,{ridge:true,lift:.48,trim:.235,ribs:14,base:JADE,tile:GLAZE,tile2:GOLD})
  })
 }
 m.block(0,5.82,0,9.43,.95,1.75,RED);
 m.block(0,5.82,0,8.48,.63,1.79,BLUE);
 for(let y of [5.36,6.21])m.block(0,y,0,9.9,.127,2,GOLD);
 for(let side of SIGNS)m.at(0,0,0,side===1?0:PI,()=>{
  for(let i=-5;i<=5;i++)motif(m,i*.726,5.82,.9,.312,i%2?PALE:GOLD);
  for(let x of [-3.6,3.6]){
   m.bead(x,5.15,.84,.285,RED,9,.334);
   m.disk(x,4.83,.84,.243,.07,GOLD,8);m.disk(x,4.59,.84,.029,.25,GOLD,5)
  }
 });
 roof(m,6.37,12.25,4.27,1.765,{ridge:true,lift:.74,trim:.291,ribs:28,base:JADE,tile:GLAZE,tile2:GOLD});
 m.block(0,8.32,0,2.1,.19,.53,BRONZE);
 medallion(m,0,9.07,.01,.782);m.at(0,9.07,0,PI,()=>medallion(m,0,0,.01,.782));
 for(let side of SIGNS){
  let x=side*1.65;
  m.bead(x,8.571,0,.36,GOLD,8,.192);
  m.rod([x,8.5,0],[side*1.26,8.91,0],.118,GOLD,7,.082);
  m.bead(side*1.24,8.91,0,.156,PALE,7,.11);
  m.rod([side*1.31,8.92,0],[side*1.47,9.2,0],.062,GOLD,5,.008)
 }
 return m.finish('Южный вход в Центральный хурул')
}
