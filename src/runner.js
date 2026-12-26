import * as T from 'three';

// Modelled in metres in a neutral pose, looking along -Z. The mesh is shared
// between instances of an outfit. Each instance has its own articulated rig.
const outfits = [
  // shell, ribbing, trim, trousers, hair, skin, height
  [0xe2202c, 0x9d1527, 0xfff9e9, 0x202838, 0x201c24, 0xd99869, 1],
  [0x3672ac, 0x233d61, 0xb7e5dd, 0x303443, 0x372b24, 0xd2996d, 1.01],
  [0xf8b049, 0xd67430, 0xffedc4, 0x324563, 0x221f22, 0xe9ae7e, .928],
  [0x233945, 0x152732, 0xdbb57c, 0x987452, 0x706970, 0xba7956, .985],
  [0x538573, 0x334856, 0xa2ddb8, 0x233044, 0x4a2d24, 0xc68457, .952],
  [0xdad7ce, 0x71777e, 0x3f584b, 0x446387, 0x2d2322, 0xd8986b, 1.045],
  [0xb85b76, 0x75394f, 0xf1d1b8, 0x503b47, 0x291e22, 0xe2a276, .955],
];
const geometryCache = [];
const fabric = new T.MeshLambertMaterial({vertexColors:true});
const tau = Math.PI * 2;
const {sin, cos, abs, max, min, pow, sign} = Math;
const clamp = t => max(0, min(1, t));
const lerp = (a,b,t) => a+(b-a)*t;
const hipY = .96, hipX = .096, kneeY = .523, ankleY = .093;
const armX = .224, armY = 1.414, elbowY = 1.097;

function rig() {
  const bones = [];
  function bone(name, parent, x,y,z=0) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x,y,z);
    if (parent) parent.add(b);
    b.idx = bones.length;
    bones.push(b);
    return b;
  }
  const pelvis = bone('hip',null,0,hipY);
  const chest = bone('spine',pelvis,0,1.015-hipY);
  const head = bone('head',chest,0,1.536-1.015,-.018);
  const sides = [-1,1].map(s => {
    const thigh = bone('thigh'+s,pelvis,s*hipX,0);
    // Half-angle helper bones retain the volume of sleeves and knees.
    const knee = bone('knee'+s,thigh,0,kneeY-hipY);
    const calf = bone('shin'+s,knee,0,0);
    const shoe = bone('foot'+s,calf,0,ankleY-kneeY);
    const shoulder = bone('arm'+s,chest,s*armX,armY-1.015);
    const elbow = bone('elbow'+s,shoulder,0,elbowY-armY);
    const forearm = bone('forearm'+s,elbow,0,0);
    return {s,thigh,knee,calf,shoe,shoulder,elbow,forearm};
  });
  return {bone,bones,roots:[pelvis],pelvis,chest,head,sides};
}

function tailor(v, rig, kit, pattern=null, variant=v) {
  const {pelvis,chest,head,sides}=rig;
  const hero = !v, longHair = v===2 || v===4 || v===6;
  const [red, dark, ivory, pants] = kit?.colors ?? outfits[v];
  const [,,,,hair,skin] = outfits[v];
  const white=0xf5f2e8, black=0x171b26, gold=0xffc549;
  const colorCache = new Map();
  function rgb(c) {
    if (!colorCache.has(c)) colorCache.set(c,new T.Color(c));
    return colorCache.get(c);
  }
  const shade = (c,k)=>rgb(c).clone().multiplyScalar(k).getHex();
  const positions=[], colors=[], idx=[], weights=[], faces=[], uv=[];
  // The WebGL catalogue stores material IDs and a rest-space weave in the
  // same skinned surface, including accessories attached to courier rigs.
  let finish=1;
  const material=id=>{finish=id;};
  function vertex(p, color, bone) {
    const c=rgb(color);
    colors.push(c.r,c.g,c.b);
    if(pattern){
      colors.push(finish);
      uv.push(p[0]+p[2]*.663,p[1]-p[2]*.194);
    }
    positions.push(...p);
    if (Array.isArray(bone)) {
      idx.push(bone[0].idx,bone[1].idx,0,0);
      weights.push(1-bone[2],bone[2],0,0);
    } else {
      idx.push(bone.idx,0,0,0);
      weights.push(1,0,0,0);
    }
    return positions.length/3-1;
  }
  function panel(bone, c, pts, reverse=false) {
    const start = positions.length/3;
    for (const p of pts) vertex(p,c,bone);
    for (let i=1;i<pts.length-1;i++) {
      if (reverse) faces.push(start,start+i+1,start+i);
      else faces.push(start,start+i,start+i+1);
    }
  }
  // Loft through superelliptical cross-sections, optionally rebinding each
  // ring to nearby bones. Reuse vertices within one surface for soft normals.
  function loft(bone, base, rings, segments=hero?12:8, power=1, paint, deform,sole=base) {
    const memo = new Map();
    const apow = x=>sign(x)*pow(abs(x),power);
    function point(j,i,c,cap=0) {
      i%=segments;
      const key = ((j*segments+i)*4+cap)*16777216+c;
      if (memo.has(key)) return memo.get(key);
      const [y,rx,rz,z=0,x=0,b=bone] = rings[j];
      const a=i/segments*tau;
      const p=[x+rx*apow(sin(a)),y,z-rz*apow(cos(a))];
      if (deform) deform(p,a,j);
      const n=vertex(p,c,b);
      memo.set(key,n);
      return n;
    }
    for (let j=0;j<rings.length-1;j++) {
      for (let i=0;i<segments;i++) {
        const c = paint ? paint(j,i,(i+.5)*tau/segments) : base;
        const a=point(j,i,c),b=point(j+1,i,c),d=point(j+1,i+1,c),e=point(j,i+1,c);
        faces.push(a,b,d,a,d,e);
      }
    }
    const k = rings.length-1;
    for (let i=1;i<segments-1;i++) {
      faces.push(point(0,0,sole,1),point(0,i,sole,1),point(0,i+1,sole,1));
      faces.push(point(k,0,base,2),point(k,i+1,base,2),point(k,i,base,2));
    }
  }
  function oval(bone,c,x,y,z,w,h,d,segments=hero?9:6,skew=0) {
    const rings = (hero?[-.982,-.68,0,.68,.982]:[-.96,0,.96]).map(t=>{
      const r=Math.sqrt(1-t*t);
      return [y+h*t,w*r,d*r,z,x+skew*t];
    });
    loft(bone,c,rings,segments);
  }
  function block(bone,c,x,y,z,w,h,d,tilt=0) {
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
    const side = sz=>corners.map(([u,t])=>[x+u*w*.5,y+(h*t+tilt*u)*.5,z+d*.5*sz]);
    const a=side(-1),b=side(1);
    panel(bone,c,a,true);
    panel(bone,c,b);
    for (let i=0;i<4;i++) {
      const k=(i+1)%4;
      panel(bone,c,[a[i],a[k],b[k],b[i]]);
    }
  }
  const joint=(a,b,c,t)=>t<-.999?a:t>.999?c:t<0?[a,b,1+t]:[b,c,t];
  if(pattern) {
    pattern({v:variant,rig,kit,vertex,loft,oval,block,panel,faces,shade,joint,material,positions,colors,uv});
    material(1);
    return complete();
  }
  const skinDark=shade(skin,.77);

  // A relaxed training jacket. Ribbing at waist and collar, contrasting
  // sleeves, a metal zip and embroidered district number on the back.
  loft(pelvis,pants,[[.852,.145,.096,.008],[.894,.181,.113,.011],[.998,.176,.112]],hero?14:8,.88);
  const shell = [
    [.95,.183,.127,0,0,pelvis],[1.002,.185,.126,0,0,[pelvis,chest,.22]],
    [1.035,.199,.139,.002,0,[pelvis,chest,.44]],
    [1.073,.203,.137,.005,0,[pelvis,chest,.64]],
    [1.137,.197,.127,.005],[1.17,.202,.131,.002],
    [1.341,.216,.139,.001],[1.37,.218,.135],[1.397,.222,.129],
    [1.429,.238,.117],[1.46,.214,.095,-.004],[1.488,.092,.084,-.009]
  ];
  loft(chest, red, hero?shell:shell.filter((_,i)=>![3,4,6,8].includes(i)),
    hero?20:10,.81,(j,i,a)=>{
      if (!j) return dark;
      if (!hero) return j===5 && v%2 ? ivory : red;
      if (j===7) return ivory;
      if (j===1 || j===3) return shade(red,.87);
      return abs(sin(a))>.94 && j<7 ? dark : red;
    });
  loft(chest,skinDark,[[1.443,.079,.077,0],[1.532,.07,.067,-.01,0,[chest,head,.35]],
    [1.621,.074,.071,-.023,0,head]],hero?12:7);
  loft(chest,dark,[[1.435,.109,.099,-.003],[1.495,.108,.096,-.009],
    [1.509,.099,.094,-.01],[1.522,.098,.091,-.01]],hero?14:8,.9,
    j=>j===1?ivory:dark);
  if (hero) {
    for (let j=0;j<shell.length-1;j++) {
      const strip = ([y,,rz,z=0,,b=chest],s)=>vertex([s*.007,y,z-rz-.0025],dark,b);
      const a=strip(shell[j],-1),b=strip(shell[j+1],-1),c=strip(shell[j+1],1),d=strip(shell[j],1);
      faces.push(a,b,c,a,c,d);
    }
    block(chest,black,0,1.477,-.109,.013,.081,.021);
    block(chest,0xdfd2bd,0,1.448,-.121,.012,.034,.009);
    // Conform the patches to the jacket surface, including its taper.
    function back(x,y) {
      let j=4;
      while (shell[j+1][0]<y) j++;
      const u=shell[j], w=shell[j+1], t=(y-u[0])/(w[0]-u[0]);
      const rx=lerp(u[1],w[1],t),rz=lerp(u[2],w[2],t);
      const az=lerp(u[3]||0,w[3]||0,t);
      const f=abs(x)/rx;
      let x0=0,z0=1;
      for (let i=1;i<=5;i++) {
        const x1=pow(sin(i*tau/20),.81),z1=pow(cos(i*tau/20),.81);
        if (x1>=f) return [x,y,az+rz*lerp(z0,z1,(f-x0)/(x1-x0))+.0035];
        x0=x1; z0=z1;
      }
    }
    const digit=(x,eight)=>{
      const top=1.332,bottom=1.188;
      const outer=[[-.044,bottom+.016],[-.028,bottom],[.028,bottom],[.044,bottom+.016],
        [.044,top-.016],[.028,top],[-.028,top],[-.044,top-.016]];
      const inner=[[-.018,bottom+.032],[-.011,bottom+.025],[.011,bottom+.025],[.018,bottom+.032],
        [.018,top-.032],[.011,top-.025],[-.011,top-.025],[-.018,top-.032]];
      const p=([u,y])=>back(x+u,y);
      for (let i=0;i<8;i++) {
        const k=(i+1)%8;
        panel(chest,ivory,[p(outer[i]),p(outer[k]),p(inner[k]),p(inner[i])]);
      }
      if (eight) panel(chest,ivory,[[x-.018,1.248],[x+.018,1.248],[x+.018,1.272],[x-.018,1.272]].map(([u,y])=>back(u,y)));
    };
    if (!kit) {
      digit(-.055,false); digit(.055,true);
      for (const s of [-1,0,1]) {
        panel(chest,gold,[back(s*.006,1.408),back(s*.024+.011,1.427),
          back(s*.045,s?1.445:1.461),back(s*.024-.011,1.427)]);
      }
    }
    for (const s of [-1,1]) {
      const strip = (j,x,z,m)=>vertex([s*(x+.0065*m),shell[j][0],z+.004*m],dark,shell[j][5]||chest);
      const a=strip(2,.092,-.133,-1), b=strip(2,.092,-.133,1);
      const c=strip(3,.115,-.122,-1), d=strip(3,.115,-.122,1);
      const e=strip(4,.146,-.098,-1), f=strip(4,.146,-.098,1);
      if (s>0) faces.push(a,c,d,a,d,b,c,e,f,c,f,d);
      else faces.push(a,d,c,a,b,d,c,f,e,c,d,f);
    }
    if (!kit) {
      panel(chest,ivory,[[-.128,1.304,-.12],[-.128,1.316,-.12],[-.075,1.329,-.137],[-.075,1.317,-.137]]);
      panel(chest,ivory,[[-.128,1.284,-.12],[-.128,1.296,-.12],[-.075,1.309,-.137],[-.075,1.297,-.137]]);
    }
  }

  for (const {s,thigh,knee,calf,shoe,shoulder,elbow,forearm} of sides) {
    const x=hipX*s, a=armX*s;
    const legRings=hero?[
      [.15,.051,.056],[.19,.055,.059],[.211,.064,.067],[.234,.063,.071,.01],
      [.28,.058,.069,.009],[.364,.07,.08,.008],[.434,.066,.073],
      [.489,.073,.078,-.004],[.523,.074,.075,-.006],[.56,.075,.08],
      [.616,.077,.088,.004],[.724,.087,.1,.006],[.861,.096,.113,.007],[.958,.087,.1]
    ]:[[.143,.053,.063],[.26,.062,.074],[.407,.067,.077],[.523,.071,.074],
       [.632,.077,.089],[.818,.096,.115,.008],[.95,.091,.101]];
    loft(thigh,pants,legRings.map(([y,w,d,z=0])=>
      [y,w,d,z,x,y>.83?[thigh,pelvis,clamp((y-.82)/.135)]:joint(calf,knee,thigh,(y-kneeY)/.068)]),hero?12:7,.91,
      (j,i,t)=>{
        if (!hero) return pants;
        if (!j) return black;
        if (s*sin(t)>.95) return (cos(t)>.1)?0x454e61:0x30394d;
        return j===2 || j===6?0x1c2231:pants;
      });
    if (hero) {
      // Side pockets and zipper pulls.
      block(thigh,0x293449,x+s*.079,.748,.01,.024,.139,.131);
      block(thigh,0x3c4659,x+s*.084,.793,.01,.027,.039,.135);
      block(thigh,red,x+s*.099,.79,.048,.004,.014,.026);
    }
    loft(calf,white,[[.079,.039,.05,0,x],[.188,.044,.051,0,x]],hero?10:6);
    const sneaker=hero?[
      [0,.063,.136,-.058,x],[.014,.067,.144,-.055,x],[.038,.069,.145,-.057,x],
      [.046,.066,.14,-.056,x],[.072,.063,.135,-.056,x],[.09,.06,.098,-.026,x],
      [.125,.055,.069,.003,x],[.135,.053,.064,.004,x]
    ]:[[0,.063,.14,-.055,x],[.035,.068,.142,-.055,x],[.07,.062,.135,-.056,x],[.13,.052,.066,0,x]];
    loft(shoe,white,sneaker,hero?14:7,.77,(j,i,t)=>{
      if (!j) return hero?black:0xbdb9b2;
      if (!hero) return v%3===0?0x4a3e39:white;
      if (j===2||j===6) return 0xc4c7cf;
      if (j>=4 && cos(t)<-.8) return red;
      if (j===3 && abs(sin(t))>.72) return 0xdde0df;
      return white;
    },(p,t,j)=>{
      if (j<=2 && cos(t)>.45) p[1]+=.017*(cos(t)-.45);
    },hero?0x343a42:0x626568);
    if (hero) {
      // Outsole grips are visible to the chase camera during each stride.
      for (let i=0;i<7;i++) {
        const tint=i===1 ? red : i===4 ? 0x68707a : 0x1d212b;
        const w=i===0 || i===6 ? .079 : .096;
        block(shoe,tint,x,.0003,.052-i*.031,w,.003,.018);
      }
      block(shoe,0x393e4a,x,.095,-.102,.064,.021,.063,.001);
      for (let i=0;i<3;i++) block(shoe,white,x,.095+i*.01,-.131+i*.022,.069,.01,.009,i%2?.007:-.007);
      block(shoe,0x414858,x+s*.062,.054,-.038,.011,.021,.077);
      block(shoe,red,x,.107,.072,.041,.045,.015);
    }

    const sleeve=hero?[
      [.817,.046,.048],[.864,.049,.051],[.882,.06,.063],[.927,.062,.061],
      [.954,.058,.058],[1.028,.066,.07],[1.066,.07,.072],
      [elbowY,.072,.073],[1.129,.071,.077],[1.188,.067,.07],
      [1.314,.078,.081],[1.383,.082,.084],[1.412,.079,.082],[1.448,.064,.067],[1.462,.038,.045]
    ]:[[.821,.046,.049],[.87,.05,.058],[.908,.06,.062],
       [elbowY,.069,.075],[1.25,.069,.077],[1.403,.077,.084],[1.463,.058,.061]];
    loft(shoulder,red,sleeve.map(([y,w,d])=>
      [y,w,d,0,a-max(0,y-armY)*.66*s,joint(forearm,elbow,shoulder,(y-elbowY)/.069)]),
      hero?16:7,.96,(j,i,t)=>{
        if (!j) return dark;
        if (!hero) return j===4 && v%2 ? ivory : red;
        if (s*sin(t)>.97 || j===11) return ivory;
        if (s*sin(t)<-.56 || j===3) return shade(red,.78);
        return red;
      });
    if (hero) {
      // Fingertips curve back into the palm, thumbs face forward.
      loft(forearm,skin,[[.692,.026,.032,-.01,a],[.71,.037,.045,-.004,a+s*.006],
        [.752,.036,.053,0,a+s*.009],[.792,.031,.044,0,a],[.86,.035,.038,0,a]],9,.83);
      oval(forearm,skinDark,a-s*.024,.75,-.044,.019,.04,.021,7,s*.008);
      for (let k=0;k<4;k++) oval(forearm,skin,a-s*.013,.709,-.035+k*.021,.023,.024,.013,6);
    } else {
      loft(forearm,skin,[[.702,.024,.034,0,a],[.741,.038,.049,0,a+s*.006],
        [.795,.031,.044,0,a],[.848,.031,.04,0,a]],7,.8);
      oval(forearm,skinDark,a-s*.024,.751,-.043,.017,.041,.022);
    }
  }

  // Sculpted jaw, cropped sides, swept hair and simple readable features.
  const face=hero?[
    [1.535,.039,.044,-.075],[1.55,.062,.072,-.052],
    [1.585,.091,.092,-.031],[1.635,.103,.112,-.018],
    [1.673,.102,.107,-.015],[1.719,.105,.112,-.018],
    [1.756,.098,.099,-.013],[1.791,.072,.075,-.009]
  ]:[[1.536,.047,.058,-.064],[1.592,.094,.1,-.027],[1.679,.104,.11,-.016],[1.766,.1,.104,-.015]];
  loft(head,skin,face,hero?16:10,.87,j=>j===0?skinDark:skin);
  for (const s of [-1,1]) {
    oval(head,skin,s*.102,1.638,-.002,.021,.039,.026,7);
    if (hero) {
      oval(head,skinDark,s*.119,1.641,-.008,.005,.022,.012,6);
      oval(head,0x382627,s*.044,1.659,-.119,.022,.01,.008,8);
      oval(head,white,s*.044,1.656,-.12,.02,.008,.008,8);
      oval(head,0x2b2020,s*.044,1.657,-.125,.009,.009,.005,7);
      oval(head,white,s*.044+.002,1.66,-.13,.002,.002,.001,5);
      const brow=[ [s*.019,1.676,-.127],[s*.019,1.684,-.127],
        [s*.056,1.69,-.117],[s*.076,1.678,-.101],[s*.057,1.681,-.117] ];
      panel(head,hair,brow,s<0);
    } else {
      oval(head,white,s*.044,1.656,-.119,.019,.009,.007,7);
      oval(head,hair,s*.044,1.656,-.123,.01,.01,.008,7);
      block(head,hair,s*.044,1.679,-.114,.044,.009,.015,s*.007);
    }
  }
  loft(head,skin,[[1.61,.013,.012,-.125],[1.618,.018,.021,-.131],
    [1.668,.011,.012,-.119]],hero?7:5,.9,j=>j?skin:skinDark);
  block(head,0x7d4139,0,1.585,-.125,.045,.005,.006);
  if (hero) oval(head,0xbf7359,0,1.579,-.124,.016,.004,.005,7);
  const cap=hero?[
    [1.615,.086,.084,.001],[1.665,.109,.116,-.005],[1.723,.112,.128,-.014],
    [1.762,.114,.129,-.014],[1.795,.094,.109,-.017,.008],[1.823,.046,.071,-.027,.022]
  ]:[[1.62,.103,.105,-.007],[1.739,.116,.13,-.016],[1.795,.088,.101,-.016],[1.813,.049,.065,-.016]];
  loft(head,hair,cap,hero?18:10,.94,(j)=>j===0?shade(hair,1.96):j===1?shade(hair,1.28):hair,(p,t,j)=>{
    if (j<=1) p[1]+=max(-.4,cos(t))*(j?(hero?.064:.015):.116);
    if (j===0) p[1]+=max(0,sin(2*t))*.01;
    if (j===1) p[1]+=sin(3*t)*.006;
    if (j>2) p[1]+=sin(2*t)*.007;
    if (kit && p[1]>1.724) {
      p[0]*=.925;
      p[1]=1.724+(p[1]-1.724)*.88;
      p[2]*=.926;
    }
  });
  if (hero) {
    if (!kit) for (let i=0;i<5;i++) oval(head,shade(hair,1.15+i*.098),
      -.087+.038*i,1.764+.014*sin(i*.86),-.086-.024*sin(i*.86),
      .036,.038+.009*sin(i*.86),.048,8,.025);
    for (const s of [-1,1]) {
      oval(head,hair,s*.093,1.692,-.049,.012,.051,.026,6);
      if (!kit) oval(head,hair,s*.092,1.734,-.073,.017,.045,.028,7,s*.007);
    }
  }
  if (longHair) {
    oval(head,hair,0,1.656,.076,.114,.146,.067,10);
    oval(head,hair,0,1.727,.141,.064,.069,.058,8);
    if (v!==4 && !kit) oval(head,hair,0,1.575,.171,.053,.153,.052,9);
  }

  // Distinct silhouettes for the walkers, even when seen from a distance.
  if (!kit && (v===1 || v===5)) {
    const canvas=v===1?dark:ivory;
    loft(head,canvas,[[1.712,.118,.137,-.014],[1.752,.12,.136,-.014],
      [1.804,.101,.115,-.013],[1.828,.051,.056,-.015]],11,.92);
    loft(head,canvas,[[1.715,.103,.08,-.13],[1.726,.103,.08,-.13]],9,.75);
    block(head,white,0,1.762,-.149,.048,.021,.009);
  }
  if (!kit && (v===2 || v===5)) {
    const bag=v===2?0x5b3432:0x283544;
    const pouch=v===2?0x954d3b:0x3f5064;
    loft(chest,bag,[[1.078,.131,.042,.163],[1.127,.151,.079,.161],
      [1.352,.149,.081,.155],[1.408,.124,.063,.149],[1.436,.078,.051,.141]],9,.65);
    loft(chest,pouch,[[1.12,.104,.029,.24],[1.234,.117,.037,.239],
      [1.254,.111,.032,.238]],8,.58);
    block(chest,0xd7b184,0,1.215,.278,.047,.021,.006);
    for (const s of [-1,1]) {
      loft(chest,bag,[[1.179,.016,.027,-.058,s*.201],[1.361,.02,.021,-.11,s*.15],
        [1.455,.02,.014,-.088,s*.137],[1.483,.02,.071,-.014,s*.136]],6,.75);
    }
  }
  if (v===3) {
    for (const s of [-1,1]) {
      block(head,black,.046*s,1.656,-.13,.071,.036,.009);
      block(head,0x384657,.046*s,1.656,-.136,.056,.024,.004);
      block(head,black,.09*s,1.662,-.076,.009,.009,.109);
    }
    block(head,black,0,1.661,-.13,.038,.007,.01);
  }
  if (!kit && (v===4 || v===6)) {
    const scarf=v===4?0xf9cb81:0xe9a4ac;
    loft(chest,scarf,[[1.417,.139,.118,-.012],[1.481,.13,.114,-.013],
      [1.528,.117,.102,-.012]],9,.85);
    block(chest,scarf,.082,1.345,-.138,.065,.222,.019,.018);
  }

  return complete();

  function complete() {
  kit?.decorate({hero,rig,loft,block,oval,panel,faces,vertex});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,pattern?4:3));
  if(pattern)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
  }
}

// Ankle trajectories from toe-off through recovery to the next heel strike.
// Each column is sampled at equal intervals during the swing portion.
const walkSwing = [
  [.55,.59,.47,.29,.052,-.15,-.34,-.475,-.45],
  [0,.013,.043,.049,.051,.056,.046,.018,0],
  [-.52,-.72,-.70,-.47,-.15,.01,.095,.15,.13],
];
const runSwing = [
  [.55,.704,.61,.36,.065,-.20,-.401,-.527,-.45],
  [0,.296,.45,.387,.29,.249,.216,.12,0],
  [-.79,-1.23,-1.38,-1.12,-.82,-.51,-.244,-.06,.07],
];
function sample(keys,u,slope,end) {
  const i = min(7,Math.floor(u*8)), t=u*8-i;
  const a=keys[i], b=keys[i+1];
  const slope0 = i ? .5*(b-keys[i-1]) : slope;
  const slope1 = i<7 ? .5*(keys[i+2]-a) : end;
  return lerp(a,b,t*t*(3-2*t)) + t*(1-t)*((1-t)*slope0-t*slope1);
}
const path=(k,u,r,s=0,end=s)=>lerp(sample(walkSwing[k],u,s,end),sample(runSwing[k],u,s,end),r);
const soft=x=>clamp(x)**2*(3-2*clamp(x));
const footY=toe=>ankleY*cos(toe)+max(.078*sin(toe),-.19*sin(toe));

function animate({sides,pelvis,chest,head},v,loaded,nuance=false) {
  let time=v*.94, cycle=(v*.371)%1, speed=0, jump=0;
  const height=outfits[v][6], upper=hipY-kneeY, lower=kneeY-ankleY;
  return (dt,velocity=0,airborne=false)=>{
    dt=min(.12,max(0,dt));
    time+=dt;
    speed=lerp(speed, min(abs(velocity)/height,9), 1-Math.exp(-dt*15));
    jump=lerp(jump, airborne?1:0,1-Math.exp(-dt*(airborne?13:24)));
    const active=clamp(speed/.85), run=clamp((speed-1.45)/1.9), sprint=clamp((speed-3.35)/4.2);
    const contact=.6-.31*run-.09*sprint;
    const travel=.742+.072*run+.123*sprint;
    const cadence=max(.75,speed*contact/travel);
    cycle=(cycle+dt*cadence*active*(1-jump*.87))%1;
    const pulse=cos((cycle+.083*run)*tau);
    const breath=sin(time*2.35);
    const idleTwist=sin((nuance?2.35:.91)*time+.8);
    const rest=nuance?(1-active)*(1-jump):0;
    const favoured=v%2?1:-1;
    const settle=rest*favoured*(.79+.16*breath);
    const bob=cos((cycle-lerp(.03,contact*.5-.021,run))*tau*2);
    const walkHeight=.916-.024*bob;
    const runHeight=.866-.073*bob;
    const h=lerp(.951+breath*.0018,lerp(walkHeight,runHeight,run),active);
    const sway=active*(1-jump)*sin(cycle*tau)*(.03-run*.018);
    const torsoTwist=(.096+.064*run)*active*pulse;
    const lean=-.022-active*(.035+.16*run+.046*sprint)-jump*.083;
    pelvis.rotation.y=-torsoTwist*.69+.057*settle;
    pelvis.rotation.z=.025*settle;
    chest.rotation.set(lean,torsoTwist-pelvis.rotation.y+.027*idleTwist*(1-active),sway*.65,'YXZ');
    chest.rotation.z-=.054*settle;
    chest.rotation.y-=.088*settle;
    head.rotation.set(-lean*.74+.017*breath+rest*.021,-torsoTwist*.84+idleTwist*.105*(1-active),-sway+.015*settle);

    for (const leg of sides) {
      const {s}=leg;
      const t=(cycle+(s===1?.5:0))%1;
      let toe, y, z;
      if (t<=contact) {
        // While planted, move the foot backwards at walking speed, then
        // pivot around its toe as the heel lifts away from the ground.
        const k=t/contact;
        toe=lerp(.13,.07,run)*(1-soft(k/.24))-lerp(.52,.79,run)*soft((k-.59)/.41);
        y=footY(toe);
        z=travel*(k-.45);
      } else {
        const u=(t-contact)/(1-contact);
        z=travel*path(0,u,run,(1-contact)/contact*.125);
        toe=path(2,u,run);
        y=footY(toe)+path(1,u,run,.205*run,-.142*run);
      }
      leg.z=lerp(.047*s,z+s*hipX*sin(pelvis.rotation.y),active)+.021*s*rest;
      leg.y=lerp(ankleY,y,active);
      leg.toe=toe*active;
    }
    pelvis.position.set(-sway+.006*idleTwist*(1-active)+.025*settle,lerp(h,.934,jump),0);

    for (const leg of sides) {
      const {s,thigh,knee,calf,shoe,shoulder,elbow,forearm}=leg;
      const reach=Math.hypot(h-leg.y,leg.z);
      const l=lerp(min(.866,reach),.864-Math.log1p(Math.exp((.864-reach)*56))/56,active);
      const bend=-Math.acos((l*l-upper*upper-lower*lower)/(2*upper*lower));
      const angle=Math.atan2(-leg.z,h-leg.y)+Math.acos((upper*upper+l*l-lower*lower)/(2*upper*l));
      const raised=s<0;
      const a=lerp(angle,raised?1.06:-.36,jump);
      const b=lerp(bend,raised?-1.31:-1.14,jump);
      const foot=lerp(leg.toe,raised?-.16:-1.1,jump);
      // Blending a tucked leg into a planted leg can pass through a
      // straighter pose than either endpoint. Keep its sole above the floor.
      if (jump>.001) pelvis.position.y=max(pelvis.position.y,
        upper*cos(a)+lower*cos(a+b)+footY(foot));
      const spread=s*(.084*(1-active)+.012+.085*jump)-.052*settle;
      thigh.rotation.set(a,-s*.058*(1-active),spread,'YZX');
      knee.rotation.x=calf.rotation.x=b*.5;
      shoe.rotation.set(foot-a-b,-s*(.057+.066*(1-active)),-spread*.72);
      const swing=pulse*s*active;
      const back=.144+active*(.054+.217*run);
      const arm=-back+swing*(.375+.459*run)+s*breath*.026*(1-active)-.053*rest+.086*settle*s;
      const flex=.305+active*(.14+.886*run)+swing*(.112+.118*run)+rest*.146-.113*settle*s;
      shoulder.rotation.set(lerp(arm,raised?-1.19:.64,jump),0,s*(.107+.043*active+.25*jump+(loaded?.065:0)),'ZXY');
      elbow.rotation.x=forearm.rotation.x=lerp(flex,raised?.68:1.41,jump)*.5;
      forearm.rotation.z=-s*(.135+.085*run+.032*rest);
    }
  };
}

// Optional equipment is skinned into the same mesh so the number of draw
// calls stays constant, even for an outfit with animated accessories.
export function makeRunner(variant=0,kit=null,pattern=null) {
  const index=Math.abs(Math.trunc(variant));
  const v=index?1+((index-1)%6):0;
  const root=new T.Group();
  const skeleton=rig();
  pattern?.prepare?.(skeleton,index);
  kit?.extendRig?.(skeleton);
  const cache=kit?.cache ?? geometryCache;
  const geometry=pattern?tailor(v,skeleton,kit,pattern,index):(cache[v] ??= tailor(v,skeleton,kit));
  const body=new T.SkinnedMesh(geometry,fabric);
  body.add(...skeleton.roots);
  body.bind(new T.Skeleton(skeleton.bones));
  body.boundingSphere=new T.Sphere(new T.Vector3(0,.92,0),1.24);
  body.castShadow=body.receiveShadow=true;
  body.scale.setScalar(outfits[v][6]);
  if (v && !(v%2)) body.scale.x*=.93;
  root.add(body);
  root.userData.step=kit?.animate?.(skeleton,v,body.scale.y) ?? animate(skeleton,v,!!kit,!!pattern);
  root.userData.step(0);
  return root;
}
