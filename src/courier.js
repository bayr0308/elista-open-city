import {makeRunner} from './runner.js';

// Original uniforms, insulated packs and pedal bike. The cuts, lettering
// and insignia are geometry, without external images, fonts or canvas.
const GREEN=0x00802b, FOREST=0x0a5c25, DEEP=0x08491e, BRIGHT=0x19a34c;
const INK=0x19262c, ZIP=0x243b36, EDGE=0x354e46, WHITE=0xffffff, REFLECT=0xd9eee3;
const {cos,sin,PI,atan2,acos,hypot,min,max}=Math;
const TAU=2*PI;

// Surface-local coordinates let the same graphic wrap around the pack,
// fit a cap or lie flat on the lid while keeping all faces outward.
function insignia(panel,bone,surface) {
  function patch(points) {
    let winding=0;
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i], [u,v]=points[(i+1)%points.length];
      winding+=x*v-y*u;
    }
    panel(bone,WHITE,points.map(([x,y])=>surface(x,y)),winding<0);
  }
  function ribbon(fn,rows) {
    for(let i=0;i<rows.length-1;i++){
      const [a,b]=rows[i], [c,d]=rows[i+1];
      fn([a,b,d,c]);
    }
  }
  function bolt(height,base,center=0) {
    const draw=points=>patch(points.map(([x,y])=>[center+(x-.5)*height*.6,base+y*height]));
    ribbon(draw,[
      [[0,.398],[.347,.398]],[[.143,.797],[.409,.731]],
      [[.195,.875],[.44,.773]],[[.275,.934],[.493,.797]],
      [[.39,.973],[.568,.81]],[[.521,.99],[.637,.812]],
      [[1,1],[.936,.82]]
    ]);
    draw([[.168,0],[.843,.603],[.351,.603]]);
  }

  function name(width,base) {
    const h=width/7.74;
    let x=-width*.5;
    const draw=points=>patch(points.map(([u,v])=>[x+(u+.157*v)*h,base+v*h]));
    const rect=(u,v,w,d)=>draw([[u,v],[u+w,v],[u+w,v+d],[u,v+d]]);
    const advance=w=>{x+=(w+.075)*h;};
    // F
    rect(0,0,.303,1);rect(.303,.74,.455,.26);rect(.303,.328,.4,.258);
    advance(.758);
    // The pair of counters in OO is left open, so the shell shows through.
    for(let j=0;j<2;j++){
      const circle=[];
      for(let i=0;i<=14;i++){
        const a=i/14*TAU;
        circle.push([[.5+.501*cos(a),.5+.514*sin(a)],[.5+.203*cos(a),.5+.236*sin(a)]]);
      }
      ribbon(draw,circle);
      advance(1);
    }
    // D
    rect(0,0,.3,1);
    ribbon(draw,[
      [[.3,1],[.3,.73]],[[.463,1],[.418,.73]],[[.69,.963],[.541,.69]],
      [[.846,.85],[.606,.61]],[[.92,.687],[.627,.554]],[[.937,.5],[.632,.5]],
      [[.917,.313],[.621,.424]],[[.837,.16],[.58,.338]],[[.69,.042],[.505,.288]],
      [[.47,0],[.412,.271]],[[.3,0],[.3,.271]]
    ]);
    advance(.937);
    // S
    ribbon(draw,[
      [[.75,.945],[.75,.666]],[[.589,1],[.59,.738]],[[.383,1.016],[.441,.76]],
      [[.19,.982],[.339,.746]],[[.061,.885],[.309,.715]],[[.016,.724],[.33,.68]],
      [[.05,.575],[.427,.638]],[[.135,.49],[.564,.589]],[[.28,.427],[.681,.529]],
      [[.413,.369],[.771,.443]],[[.482,.327],[.803,.309]],[[.486,.287],[.76,.16]],
      [[.445,.26],[.643,.042]],[[.323,.249],[.427,-.015]],[[.154,.284],[.182,.003]],
      [[0,.364],[.01,.066]]
    ]);
    advance(.803);
    // T and E
    rect(0,.728,.846,.272);rect(.268,0,.31,.728);
    advance(.846);
    rect(0,0,.3,1);rect(.3,.752,.45,.248);rect(.3,.38,.389,.24);rect(.3,0,.45,.247);
    advance(.75);
    // R
    rect(0,0,.3,1);
    ribbon(draw,[
      [[.3,1],[.3,.75]],[[.547,1],[.476,.75]],[[.734,.958],[.548,.724]],
      [[.84,.85],[.57,.685]],[[.874,.685],[.564,.632]],[[.837,.544],[.534,.59]],
      [[.719,.431],[.477,.567]],[[.577,.357],[.42,.563]],[[.3,.35],[.3,.563]]
    ]);
    draw([[.352,.422],[.671,.422],[.934,0],[.573,0]]);
  }
  return {bolt,name};
}

function uniform(tools) {
  const {hero,rig,loft,block,panel}=tools;
  const {head,chest,cycle}=rig;
  const pack=(c,x,y,z,w,h,d)=>block(chest,c,x,y,z,w,h,d);
  const mark=surface=>insignia(panel,chest,surface);
  if(cycle) {
    // Vented helmet with a rear lamp, a short peak and a Y-shaped chin strap.
    loft(head,GREEN,[
      [1.7,.126,.143,-.006],[1.716,.136,.154,-.002],[1.729,.14,.164,.003],
      [1.782,.137,.157,.005],[1.829,.115,.137,.009],
      [1.853,.078,.099,.009],[1.865,.034,.05,.01]
    ],16,.94,(j,i,t)=>{
      if (j<=1) return j===0?INK:REFLECT;
      const vent=sin(t)>0 ? i%4===1 : i%4===2;
      return j>=3 && vent ? INK : j>3?BRIGHT:GREEN;
    });
    loft(head,INK,[[1.714,.111,.066,-.129],[1.725,.111,.066,-.129]],10,.74);
    for (const s of [-1,1]) {
      loft(head,INK,[[1.532,.012,.009,-.063,s*.048],[1.578,.013,.009,-.065,s*.087],
        [1.623,.009,.009,-.052,s*.107],[1.712,.01,.01,-.047,s*.123]],5);
      loft(head,INK,[[1.601,.009,.009,-.056,s*.102],[1.711,.009,.01,.059,s*.115]],5);
    }
    block(head,INK,0,1.754,.165,.079,.034,.014);
    block(head,0xee4e31,0,1.754,.174,.059,.02,.008);
    insignia(panel,head,(u,y)=>[-u,y,-.164+(y-1.736)*.141]).bolt(.059,1.735);
  } else {
    // Structured six-panel cap, curved visor and catch at the nape.
    loft(head,GREEN,[
      [1.71,.123,.14,-.014],[1.729,.125,.141,-.014],[1.784,.12,.134,-.014],
      [1.823,.094,.104,-.011],[1.842,.037,.054,-.008]
    ],hero?16:12,.9,(j,i,t)=>j===0?FOREST:cos(t)<-.5?0x0a7333:GREEN);
    loft(head,FOREST,[[1.718,.108,.089,-.135],[1.728,.107,.089,-.135]],10,.72,
      null,p=>{p[1]-=p[0]**2*1.24;},DEEP);
    block(head,INK,0,1.727,.124,.088,.021,.011);
    block(head,REFLECT,.015,1.727,.133,.019,.016,.009);
    insignia(panel,head,(u,y)=>[-u,y,-.157+max(0,y-1.755)*.205]).bolt(.066,1.739);
    if(hero) {
      loft(head,DEEP,[[1.84,.013,.013,0],[1.849,.012,.012,0]],7);
      for(const s of [-1,1]) block(head,REFLECT,.095*s,1.769,.071,.018,.008,.014);
    }
  }

  // Chest flash and padded harness. The webbing returns under the arms.
  const bodyLogo=mark((u,y)=>[-.07-u,y,-.14+.15*u-.029*(y-1.274)]);
  bodyLogo.bolt(.082,1.259);
  for(const s of [-1,1]) {
    loft(chest,INK,[
      [1.132,.022,.052,.059,s*.198],[1.17,.026,.076,-.023,s*.196],
      [1.269,.027,.02,-.102,s*.166],[1.354,.027,.021,-.11,s*.148],
      [1.442,.025,.02,-.101,s*.138],[1.486,.026,.064,-.037,s*.134],
      [1.49,.025,.086,.049,s*.133]
    ],6,.66);
    pack(EDGE,s*.154,1.311,-.123,.06,.037,.015);
    pack(REFLECT,s*.154,1.311,-.131,.046,.014,.005);
    pack(INK,s*.139,1.466,.116,.048,.041,.104);
  }
  pack(INK,0,1.224,-.136,.302,.027,.016);
  pack(EDGE,.04,1.224,-.15,.058,.04,.019);
  pack(ZIP,0,1.212,.139,.293,.375,.069);
  for(const s of [-1,1]) {
    pack(INK,s*.117,1.217,.129,.071,.372,.088);
    pack(INK,s*.181,1.149,.122,.041,.046,.128);
  }

  // Chamfered insulated shell. Bands follow its entire perimeter.
  const shell=[
    [.923,.22,.163,INK],[.942,.241,.179,ZIP],[.981,.242,.181,FOREST],
    [1.006,.243,.181,REFLECT],[1.032,.243,.181,GREEN],[1.372,.243,.181,ZIP],
    [1.391,.248,.187,BRIGHT],[1.431,.247,.187,GREEN],[1.458,.239,.179,FOREST],
    [1.467,.218,.159,FOREST]
  ];
  const z0=.331;
  function rim([y,x,z]) {
    const d=.027;
    return [[x-d,z],[-x+d,z],[-x,z-d],[-x,-z+d],
      [-x+d,-z],[x-d,-z],[x,-z+d],[x,z-d]].map(([u,w])=>[u,y,w+z0]);
  }
  const loops=shell.map(rim);
  for(let k=0;k<loops.length-1;k++){
    const low=loops[k], high=loops[k+1];
    for(let j=0;j<8;j++){
      const n=(j+1)%8;
      const seam=j%2 && k===4;
      panel(chest,seam?FOREST:shell[k][3],[low[j],high[j],high[n],low[n]]);
    }
  }
  panel(chest,INK,loops[0]);
  panel(chest,0x189241,loops.at(-1),true);

  const rear=mark((x,y)=>[x,y,.514]);
  rear.bolt(.192,1.153);
  rear.name(.393,1.068);
  for(const s of [-1,1]) {
    const side=mark((x,y)=>[s*.245,y,z0-s*x]);
    side.bolt(.164,1.17);
    side.name(.248,1.097);
    pack(FOREST,s*.211,1.196,.513,.012,.344,.008);
    pack(INK,s*.177,1.373,.519,.03,.067,.012);
    pack(EDGE,s*.177,1.362,.528,.041,.028,.012);
    pack(REFLECT,s*.177,1.362,.536,.024,.009,.006);
    pack(INK,s*.217,.935,.458,.046,.035,.092);
    if(hero){
      pack(DEEP,s*.241,1.163,.199,.015,.257,.012);
      pack(REFLECT,s*.247,1.412,.329,.006,.008,.24);
      pack(INK,s*.25,1.38,.254,.015,.018,.036);
      pack(EDGE,s*.257,1.356,.245,.01,.054,.021);
    }
  }
  pack(INK,0,1.461,.347,.248,.021,.032);
  pack(EDGE,0,1.477,.347,.159,.024,.038);
  if(hero) {
    pack(REFLECT,0,1.411,.52,.314,.01,.003);
    for(const s of [-1,1]) pack(INK,s*.13,1.469,.347,.035,.012,.047);
  }
  mark((x,y)=>[x,1.469,.474-y]).name(.287,0);
  if(cycle) bike(tools);
}

const colors=[0x109446,DEEP,REFLECT,0x202c38];
const walking={colors,cache:[],decorate:uniform};

export function makeCourier(variant=0,pattern=null) {
  return makeRunner(variant,walking,pattern);
}

const radius=.342, axle=.541, crankY=.317, pedalLength=.165;
const saddleZ=.142, hipY=1.069, handleY=1.02, handleZ=-.515;

function frameRig(rig) {
  const {bone}=rig;
  const frame=bone('bike frame',null,0,0);
  const front=bone('front wheel',frame,0,radius,-axle);
  const rear=bone('back wheel',frame,0,radius,axle);
  const crank=bone('chainring',frame,0,crankY);
  const pedals=[-1,1].map(s=>bone('pedal '+s,crank,s*.13,s*pedalLength));
  rig.roots.push(frame);
  rig.cycle={frame,front,rear,crank,pedals};
}

function bike({rig,loft,block,panel,vertex,faces}) {
  const {frame,front,rear,crank,pedals}=rig.cycle;
  const BLACK=0x14191f,RUBBER=0x232833,STEEL=0x818e98,ALLOY=0xb4bdc4;
  // Tube axes and spoke directions are in bind-pose coordinates.
  function tube(bone,col,p,q,r,n=6,sealed=false) {
    let dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
    const len=hypot(dx,dy,dz);
    dx/=len;dy/=len;dz/=len;
    const m=hypot(dy,dz);
    const ux=0,uy=m?dz/m:1,uz=m?-dy/m:0;
    const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
    const a=[],b=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n, u=r*cos(t), v=r*sin(t);
      const radial=([x,y,z])=>[x+ux*u+vx*v,y+uy*u+vy*v,z+uz*u+vz*v];
      a.push(radial(p));b.push(radial(q));
    }
    const va=a.map(p=>vertex(p,col,bone)), vb=b.map(p=>vertex(p,col,bone));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      faces.push(va[i],va[j],vb[j],va[i],vb[j],vb[i]);
    }
    if(sealed) {panel(bone,col,a,true);panel(bone,col,b);}
  }
  function torus(bone,col,x,y,z,r,w,segments,sides) {
    const ids=[];
    for(let i=0;i<segments;i++){
      const a=i/segments*TAU;
      for(let j=0;j<sides;j++){
        const t=j/sides*TAU;
        const d=r+w*cos(t);
        ids.push(vertex([x+w*sin(t),y+d*cos(a),z+d*sin(a)],col,bone));
      }
    }
    for(let i=0;i<segments;i++) for(let j=0;j<sides;j++){
      const a=i*sides,b=((i+1)%segments)*sides,k=(j+1)%sides;
      faces.push(ids[a+j],ids[b+j],ids[b+k],ids[a+j],ids[b+k],ids[a+k]);
    }
  }
  const rail=(col,p,q,r,n)=>tube(frame,col,p,q,r,n);
  for(const [bone,z] of [[front,-axle],[rear,axle]]) {
    torus(bone,RUBBER,0,radius,z,.316,.026,28,6);
    torus(bone,STEEL,0,radius,z,.286,.012,28,4);
    tube(bone,BLACK,[-.061,radius,z],[.061,radius,z],.029,9,true);
    for(let i=0;i<14;i++){
      const a=i/14*TAU, s=i%2?-1:1;
      const point=r=>[0,radius+r*cos(a),z+r*sin(a)];
      const hub=[s*.033,radius+.021*cos(a+.8*s),z+.021*sin(a+.8*s)];
      tube(bone,STEEL,hub,point(.285),.0029,3);
      if(i%7===0)tube(bone,0xffbb48,point(.17),point(.245),.012,5,true);
    }
  }

  // Diamond frame, narrow stays, cable housing and raised flat handlebar.
  const bottom=[0,crankY,0], top=[0,.819,.105], fork=[0,.78,-.443], stem=[0,.901,-.413];
  rail(GREEN,bottom,top,.025,8);
  rail(INK,top,[0,.968,saddleZ],.016);
  rail(GREEN,top,stem,.024,8);
  rail(BLACK,bottom,fork,.034,8);
  rail(BRIGHT,[0,.432,-.11],[0,.714,-.38],.035,8);
  rail(REFLECT,[0,.67,-.337],[0,.693,-.359],.036,8);
  rail(INK,fork,stem,.034,8);
  rail(STEEL,stem,[0,.993,-.396],.016,6);
  rail(BLACK,[0,.993,-.396],[0,handleY,handleZ],.021,6);
  tube(frame,INK,[-.268,handleY,handleZ],[.268,handleY,handleZ],.014,7,true);
  loft(frame,BLACK,[[.922,.054,.084,.144],[.937,.078,.141,.129],[.963,.082,.14,.132],
    [.975,.074,.115,.149]],9,.83,j=>j===0?STEEL:BLACK,(p,t)=>{p[0]*=1-.51*cos(t);});
  block(frame,0xf73f38,0,.91,.17,.082,.036,.035);
  block(frame,INK,0,1.015,-.539,.073,.057,.058);
  block(frame,0xfff2cd,0,1.016,-.569,.059,.044,.009);
  for(const s of [-1,1]) {
    const wheel=[s*.054,radius,-axle], back=[s*.052,radius,axle];
    const crown=[s*.05,.769,-.447];
    rail(INK,back,[s*.042,crankY,0],.014);
    rail(INK,back,[s*.021,.798,.108],.012);
    rail(BLACK,crown,wheel,.021);
    rail(STEEL,crown,[s*.051,.657,-.47],.023);
    rail(GREEN,[s*.051,.651,-.471],[s*.053,.499,-.506],.023);
    tube(frame,BLACK,[s*.166,handleY,handleZ],[s*.276,handleY,handleZ],.022,8,true);
    rail(STEEL,[s*.161,handleY,handleZ],[s*.189,handleY-.042,handleZ-.041],.007);
    rail(STEEL,[s*.189,handleY-.042,handleZ-.041],[s*.243,handleY-.043,handleZ-.054],.007);
    const tie=[s*.119,.82,-.574];
    rail(INK,[s*.164,1.01,handleZ],tie,.004,4);
    rail(INK,tie,[s*.045,.772,-.437],.004,4);
  }
  tube(frame,BLACK,[-.071,.77,-.445],[.071,.77,-.445],.026,6,true);
  // Fixed chain runs along the drive side, independent of pedal rotation.
  tube(rear,BLACK,[.042,radius,axle],[.061,radius,axle],.053,10,true);
  torus(crank,INK,.06,crankY,0,.09,.014,18,4);
  tube(crank,STEEL,[-.069,crankY,0],[.069,crankY,0],.026,8,true);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;
    tube(crank,EDGE,[.06,crankY,0],[.06,crankY+.088*cos(a),.088*sin(a)],.011,4);
  }
  for(let i=0;i<2;i++){
    const s=i?1:-1, y=crankY+s*pedalLength;
    rail(BLACK,[.06,crankY+.094*s,0],[.058,radius+.049*s,axle],.006,4);
    tube(crank,BLACK,[s*.069,crankY,0],[s*.069,y,0],.015,6,true);
    tube(crank,STEEL,[s*.069,y,0],[s*.12,y,0],.009,5);
    block(pedals[i],BLACK,s*.13,y,0,.095,.023,.079);
    block(pedals[i],0xffb534,s*.177,y,0,.007,.013,.046);
  }
}

function ride({cycle,sides,pelvis,chest,head},v,scale) {
  let turn=.89*v, spin=0, time=.39*v;
  const {front,rear,crank,pedals}=cycle;
  const angle=value=>acos(max(-1,min(1,value)));
  return (dt,velocity=0,airborne=false)=>{
    dt=min(.12,max(0,dt));
    const speed=Math.abs(velocity)/scale;
    time+=dt;
    spin=(spin+speed*dt/radius)%TAU;
    turn=(turn+min(speed*1.1,9.1)*dt*(airborne?.24:1))%TAU;
    front.rotation.x=rear.rotation.x=-spin;
    crank.rotation.x=-turn;
    pedals[0].rotation.x=pedals[1].rotation.x=turn;

    // Both feet follow the actual crank centres. A second two-link solve
    // keeps the rider's hands on the grips while the upper body moves.
    const rock=.005*sin(turn*2), lean=-.584-.011*sin(time*2.7)-rock;
    const py=hipY+rock;
    pelvis.position.set(0,py,saddleZ);
    chest.rotation.x=lean;
    head.rotation.set(-lean*.866+.017*sin(time*2.72),.04*sin(time*1.22),0);
    const sy=py+.055+.399*cos(lean), sz=saddleZ+.399*sin(lean);
    const dy=sy-handleY,dz=sz-handleZ;
    const grip=hypot(dy,dz);
    const flex=angle((grip**2-.317**2-.347**2)/(2*.317*.347));
    const arm=atan2(dz,dy)-angle((grip**2+.317**2-.347**2)/(2*.317*grip));
    for(const {s,thigh,knee,calf,shoe,shoulder,elbow,forearm} of sides) {
      const toe=-.078+.11*sin(turn)*s;
      const footY=crankY+s*pedalLength*cos(turn)+.104*cos(toe)-.105*sin(toe);
      const footZ=-s*pedalLength*sin(turn)+.105*cos(toe)+.104*sin(toe);
      const y=py-footY, z=saddleZ-footZ, d=hypot(y,z);
      const bend=-angle((d*d-.437**2-.43**2)/(2*.437*.43));
      const rise=atan2(z,y)+angle((d*d+.437**2-.43**2)/(2*.437*d));
      thigh.position.x=.11*s;
      thigh.rotation.set(rise,0,s*.046,'ZXY');
      knee.rotation.x=calf.rotation.x=bend*.5;
      shoe.rotation.x=toe-rise-bend;
      shoulder.rotation.x=arm-lean;
      elbow.rotation.x=forearm.rotation.x=flex*.5;
    }
  };
}

const cycling={colors,cache:[],decorate:uniform,extendRig:frameRig,animate:ride};
export function makeCyclist(variant=1,pattern=null) {
  return makeRunner(variant,cycling,pattern);
}
