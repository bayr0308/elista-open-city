import * as T from 'three';
import {clipRange} from './art.js';

const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const lerp=(a,b,t)=>a+(b-a)*t;
const sat=x=>Math.max(0,Math.min(1,x));

function random(seed) {
  let n=seed|0;
  return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296};
}
const rgba=(r,g,b,a=1)=>'rgba('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+','+a+')';

// Each atlas tile is a different spray of leaves on slender, forked twigs.
// The outer leaves are individually drawn; transparent gaps remain between
// branches, including in the shadow pass.
function spray(c,id) {
  const rand=random(71918+id*484117);
  const slender=id>4;
  const count=slender?12:14;
  const density=.91+(id%3-1)*.18;
  const lobes=[];
  c.lineCap='round';
  for(let i=0;i<count;i++) {
    const a=TAU*(i/count+rand()*.05);
    const depth=i<9?1:.53;
    const rx=(slender?48:71)*depth*(.72+rand()*.45);
    const x=127+sin(a)*rx+rand()*12-6;
    const y=120+cos(a)*(55+23*rand())*depth;
    const w=30+rand()*20,h=28+rand()*18;
    const m=107+x*.17+rand()*13-7;
    const q=186+rand()*22;
    c.lineWidth=1.4+rand()*1.7;
    c.strokeStyle=['#726246','#655635','#7c713f'][i%3];
    c.beginPath();c.moveTo(128+rand()*5-2,173-rand()*8);
    c.quadraticCurveTo(m,q,x,y);c.stroke();
    c.lineWidth=.8;
    for(let j=0;j<5;j++) {
      const t=rand()*TAU;
      c.beginPath();c.moveTo(lerp(x,m,.34),lerp(y,q,.34));
      c.lineTo(x+sin(t)*w*.67,y+cos(t)*h*.72);c.stroke();
    }
    lobes.push({x,y,w,h,tone:(.76+rand()*.24)*(i<9?.94:1.04)});
  }
  for(const {x,y,w,h,tone} of lobes) {
    const n=Math.floor(w*h*density*.072);
    for(let i=0;i<n;i++) {
      const a=rand()*TAU, r=Math.sqrt(rand());
      const u=x+cos(a)*r*w, v=y+sin(a)*r*h;
      if(u<13||u>243||v<14||v>238)continue;
      const t=tone*(.72+rand()*.45+.09*sat((y-v)/h));
      const d=(slender?4.9:4.7)+rand()*4.6;
      const f=(slender?.35:.51)+rand()*.24;
      const angle=(a*.44+(v>114?.73:-.66))+(rand()-.5)*2.68;
      const dx=cos(angle)*d,dy=sin(angle)*d;
      c.fillStyle=rgba((155+rand()*20)*t,(199+rand()*9)*t,(76+rand()*32)*t);
      c.beginPath();c.moveTo(u-dx,v-dy);
      c.quadraticCurveTo(u-dy*f*1.6,v+dx*f*1.6,u+dx,v+dy);
      c.quadraticCurveTo(u+dy*f*1.35,v-dx*f*1.35,u-dx,v-dy);
      c.fill();
      if(i%5===1) {
        c.fillStyle=rgba(223*t,236*t,127*t,.79);
        c.beginPath();c.moveTo(u-dx,v-dy);
        c.quadraticCurveTo(u-dy*f*1.37,v+dx*f*1.37,u+dx*.84,v+dy*.84);
        c.fill();
      }
    }
  }
}

function bark(c) {
  const r=random(57941);
  c.fillStyle='#776652';c.fillRect(0,0,256,512);
  for(let i=0;i<3050;i++) {
    const x=r()*256,y=r()*577-32;
    const h=(i<370?90:23)*r()+4;
    const dx=r()*9-4;
    const w=i<370?2+r()*10:.7+r()*3;
    c.fillStyle=['#2e271e71','#bfad8e75','#6047349a','#3e372589','#b2977767','#dcc6ae40'][i%6];
    c.beginPath();c.moveTo(x,y);
    c.lineTo(x+dx+.33*w,y+h*.32);c.lineTo(x+dx+w*.46,y+h);
    c.lineTo(x+dx+w,y+h*.24);c.closePath();c.fill();
  }
  // Broken ridges, knots and patches of lichen on the mature bark.
  for(let i=0;i<106;i++) {
    let x=r()*256,y=r()*524-10;
    if(i<67) {
      for(let j=0;j<7;j++) {
        const dx=(r()-.53)*8,dy=r()*5+2;
        c.fillStyle=j%3?'#3c322ccc':'#4a3d329f';
        c.beginPath();c.moveTo(x-1,y);c.lineTo(x+1.1,y-.2);
        c.lineTo(x+dx+1.4,y+dy);c.lineTo(x+dx-1.6,y+dy);c.fill();
        c.fillStyle='#ebd5ac80';c.fillRect(x+dx-2,y+dy,1.3,1.4);
        x+=dx;y+=dy;
      }
    } else {
      const tone=i%5===1?'#55413385':'#b8bca545';
      for(let j=0;j<24;j++){
        c.fillStyle=tone;
        c.fillRect(x+(r()+r()-1)*17,y+(r()+r()-1)*6,r()*6+1,r()*2.2+.65);
      }
    }
  }
  for(let i=0;i<8300;i++) {
    c.fillStyle=i%2?'#e7ded13a':'#2d261d57';
    c.fillRect(r()*256,r()*512,r()*3.4+.9,r()*2.1+.4);
  }
}

function atlas(trees) {
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const g=c.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<8;i++){
    g.save();g.translate((i%4)*256,(i>>2)*256);
    spray(g,i);g.restore();
  }
  g.save();g.translate(0,512);
  g.beginPath();g.rect(0,0,256,512);g.clip();
  bark(g);g.restore();
  const sheets=document.createElement('canvas');
  sheets.width=1024;sheets.height=512;
  sheets.getContext('2d',{willReadFrequently:true}).drawImage(c,0,0);
  // Project the same crowns once for the horizon. Each far tree is made
  // from three intersecting sheets, so no billboard spins with the camera.
  trees.forEach((tree,n)=>{
    const {wide,wood,cards}=tree;
    const X=x=>128+x*256/wide,Y=y=>501-493*y;
    g.save();g.translate(256+n*256,512);
    g.beginPath();g.rect(3,3,250,506);g.clip();
    g.lineCap='round';
    for(const limb of wood) {
      const {path,radii}=limb;
      for(let j=1;j<path.length;j++) {
        const a=path[j-1],b=path[j];
        g.strokeStyle='#6d5e43';g.lineWidth=Math.max(.85,radii[j-1]*475/wide);
        g.beginPath();g.moveTo(X(a.x),Y(a.y));g.lineTo(X(b.x),Y(b.y));g.stroke();
      }
    }
    for(const leaf of cards.slice().sort((a,b)=>a.p.z-b.p.z)) {
      if(leaf.extra)continue;
      const {p,id,w,h}=leaf;
      const sx=id%4*256,sy=(id>>2)*256;
      const a=(w*1.18/wide)*256,b=h*1.08*493;
      g.drawImage(sheets,sx,sy,256,256,X(p.x)-a/2,Y(p.y)-b/2,a,b);
    }
    g.restore();
  });
  const image=g.getImageData(0,0,1024,1024);
  const bytes=new Uint8Array(image.data.buffer);
  // Fill transparent texels with leaf colour before building mip levels.
  // This avoids black seams and lost saturation in distant crowns.
  for(let k=0;k<bytes.length;k+=4) if(!bytes[k+3]) {
    bytes[k]=121;bytes[k+1]=153;bytes[k+2]=72;
  }
  const tex=new T.DataTexture(bytes,1024,1024,T.RGBAFormat);
  tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// One normalized skeleton per species. Other members vary in rotation,
// width and tint. The same branch endpoints drive every level of detail.
function treeShape(type) {
  const rand=random(943144+type*32387);
  const pop=type===2, spreading=type===1;
  const wood=[],cards=[];
  const phase=rand()*TAU;
  const axis=y=>vec((sin(9*y+phase)-sin(phase))*.008+y*(spreading?.04:.012),y,
    (sin(7*y)-.7*y)*.012+(spreading?.017:0)*y);
  function stem(path,radii,order,base=null) {
    wood.push({path,radii,order,base});
  }
  const trunk=[-.042,.012,.095,.24,.395,.57,.72,.85,.918];
  stem(trunk.map(axis),[.038,.029,.022,.018,.014,.011,.007,.004,.001],0);
  const aim=(a,r,y)=>vec(r*cos(a),y,r*sin(a));
  function tuft(p,angle,extra=false) {
    const id=pop?5+(rand()*3|0):rand()*5|0;
    const w=(pop?.114:spreading?.235:.21)*(.75+rand()*.45);
    const h=(pop?.205:spreading?.161:.189)*(.80+rand()*.38);
    const light=(.93+rand()*.26)*(.76+sat(p.y-.34)*.52);
    cards.push({p,angle:angle+rand()*.91-.455,w,h,id,extra,light,
      bank:(rand()-.5)*.95,tilt:pop?.12+rand()*.35:.27+rand()*.73});
  }
  const count=pop?17:spreading?11:13;
  for(let i=0;i<count;i++) {
    const t=i/(count-1),a=2.39996*i+phase+rand()*.41;
    const k=(pop?.153:spreading?.242:.203)+t*(pop?.586:spreading?.383:.51);
    const p0=axis(k);
    const reach=pop?.073*(1-.45*t*t):(spreading?.232:.201)*Math.sqrt(1-.945*t*t);
    const peak=Math.min(.906,k+(pop?.248:.236)+rand()*.058);
    const top=axis(peak).add(aim(a,reach*(.76+rand()*.36),0));
    const bend=p0.clone().lerp(top,.43).add(aim(a+.49,.014+rand()*.033,-rand()*.026));
    const joint=p0.clone().lerp(top,.74).add(aim(a-.71,.021,rand()*.034-.024));
    const scale=(1-t*.54)*(pop?.66:1);
    stem([p0,bend,joint,top],[.013*scale,.009*scale,.005*scale,.0028*scale],1);
    tuft(top,a);
    for(let s of [-1,1]) {
      const start=s<0?bend:joint;
      const j=a+s*(.22+rand()*.32);
      const y=Math.min(.913,peak+(s<0?-.068:.027)+rand()*.064);
      const tip=axis(y).add(aim(j,reach*(.79+rand()*.56),0));
      const mid=start.clone().lerp(tip,.5).add(aim(j,(pop?.01:.031)*rand(),-.012));
      stem([start,mid,tip],[.006*scale,.0036*scale,.0015],2,p0.clone().lerp(top,s<0?.43:.74));
      tuft(tip,j);
    }
    const inner=bend.clone().lerp(top,.41);
    inner.y+=.038;
    tuft(inner,a+1.48,true);
  }
  for(let i=0;i<4;i++)tuft(axis(.904+rand()*.024).add(aim(.51+1.57*i,pop?.018:.043,0)),i*1.57);
  return {wood,cards,wide:pop?.425:spreading?1.048:.958,pop};
}

function geometry(tree,type,level) {
  const pos=[],norm=[],col=[],uv=[],wind=[],idx=[],anchor=[],face=[];
  function vertex(p,n,c,tile,u,v,bend,center=null,dx=0,dy=0) {
    pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
    anchor.push(center?.x||0,center?.y||0,center?.z||0);face.push(dx,dy);
    col.push(c,c,c);wind.push(bend);
    const w=tile<8?.25:.5;
    const guard=tile===8?.064:tile<8?.041:.014;
    uv.push((tile%4+guard+(1-2*guard)*u)*.25,(tile>>2)*.25+w*(1-guard-(1-2*guard)*v));
  }
  function quad(a,b,c,d){idx.push(a,b,d,b,c,d)}
  function limb(spec) {
    const {path,radii,order}=spec;
    const near=level===0;
    if(!near&&order===2) {
      const a=spec.base,b=path[path.length-1],s=pos.length/3;
      const side=vec(0,1,0).cross(b.clone().sub(a)).normalize();
      const n=vec(0,.8,.2).normalize();
      vertex(a.clone().addScaledVector(side,-radii[0]),n,.85,8,0,0,0);
      vertex(a.clone().addScaledVector(side,radii[0]),n,.85,8,1,0,0);
      vertex(b,n,.85,8,.5,1,0);
      idx.push(s,s+1,s+2);return;
    }
    const sides=near?[11,4,3][order]:order?3:5;
    const rows=near?path.map((_,i)=>i):order?[0,3]:[0,3,5,8];
    const dir=path[path.length-1].clone().sub(path[0]).normalize();
    const right=vec(0,0,1).cross(dir).normalize();
    const across=dir.clone().cross(right);
    const start=pos.length/3;
    for(let i=0;i<=sides;i++) {
      const a=i*TAU/sides;
      const normal=right.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a));
      for(let j=0;j<rows.length;j++) {
        const k=rows[j];
        const radius=radii[k]*(1+sin(a*3+1.4*k)*(order?.042:.106));
        const p=path[k].clone().addScaledVector(normal,radius);
        const shade=order===0?.59+.63*sat(p.y*10)-.22*sat(p.y):.86;
        const height=order===0?[0,.044,.193,.436,.644,.804,.885,.947,1][k]:j/(rows.length-1);
        vertex(p,normal,shade,8,i/sides,height,0);
      }
    }
    for(let i=0;i<sides;i++)for(let j=0;j<rows.length-1;j++){
      const a=start+i*rows.length+j,b=a+rows.length;
      quad(a,b,b+1,a+1);
    }
  }
  function sprayCard(leaf,cross) {
    const {p,id,angle,light,tilt,bank}=leaf;
    const a=angle+(cross?1.493:0);
    const lean=cross?-.78:tilt;
    const right=vec(-sin(a),bank*(cross?-.55:.70),cos(a)).normalize();
    const up=vec(lean*cos(a),1,lean*sin(a)).normalize();
    const w=leaf.w*(cross?.81:level?1.12:1),h=leaf.h*(cross?.79:level?1.11:1);
    // Alternate use of the anchor attribute on fixed sprays. A negative Y
    // identifies the encoded plane normal for grazing-angle attenuation.
    const facing=right.clone().cross(up).normalize();
    facing.y-=2;
    const base=pos.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const q=p.clone().addScaledVector(right,(u-.5)*w).addScaledVector(up,(v-.5)*h);
      const normal=vec(q.x*(tree.pop?2.45:1),.115+(q.y-.64)*.98,q.z*(tree.pop?2.45:1))
        .addScaledVector(up,(v-.5)*.132).normalize();
      const depth=sat(Math.hypot(p.x,p.z)*(tree.pop?9:3.87));
      const s=light*(.67+.26*depth+.18*v);
      const x=w*(u-.5),y=h*(v-.5);
      if(cross||leaf.extra)vertex(q,normal,s,id,u,v,.24+.76*v,facing);
      else vertex(q,normal,s,id,u,v,.24+.76*v,p,x*cos(bank)-y*sin(bank),x*sin(bank)+y*cos(bank));
    }
    quad(base,base+1,base+2,base+3);
  }
  if(level===2) {
    for(let i=0;i<3;i++) {
      const a=i*TAU/6,base=pos.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
        const p=vec(cos(a)*(u-.5)*tree.wide,v*1.039-.022,sin(a)*(u-.5)*tree.wide);
        const n=vec(cos(a)*(u-.5),.18+.53*v,sin(a)*(u-.5)).normalize();
        vertex(p,n,.58+.55*v,9+type,u,v,v*.17);
      }
      quad(base,base+1,base+2,base+3);
    }
  } else {
    tree.wood.forEach(limb);
    if(!level) {
      const start=tree.wood[0].path[2];
      for(let i=0;i<5;i++){
        const a=i*TAU/5+type*.37,k=.046+.012*cos(a*3);
        const mid=vec(.023*cos(a),.024,.023*sin(a));
        const low=vec(k*cos(a+.18),-.014,k*sin(a+.18));
        limb({path:[start,mid,low],radii:[.011,.013,.008],order:2});
      }
    }
    for(const card of tree.cards) {
      if(!level||!card.extra)sprayCard(card,false);
      if(!level&&!card.extra)sprayCard(card,true);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('bend',new T.Float32BufferAttribute(wind,1));
  geo.setAttribute('sprayAnchor',new T.Float32BufferAttribute(anchor,3));
  geo.setAttribute('sprayOffset',new T.Float32BufferAttribute(face,2));
  geo.setIndex(idx);geo.computeBoundingSphere();
  return geo;
}

function materials(map) {
  const phase={value:0},fill={value:.094};
  const paint=new T.MeshLambertMaterial({
    map,vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide,
    alphaTest:.43
  });
  const depth=new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking,map,side:T.DoubleSide,alphaTest:.47
  });
  const sway=shader=>{
    shader.uniforms.groveTime=phase;
    shader.vertexShader='uniform float groveTime;\nattribute float bend;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float breeze = groveTime + instanceMatrix[3].x*.37 + instanceMatrix[3].z*.14;
        vec2 drift = vec2(sin(breeze),cos(breeze*.81));
        float flutter = sin(breeze*1.78 + position.y*9.2 + position.x*13.8);
        transformed.xz += (.0051*drift+.0023*flutter)*bend*position.y;
      `);
  };
  depth.onBeforeCompile=sway;
  paint.onBeforeCompile=shader=>{
    sway(shader);
    shader.uniforms.groveNearClip=clipRange;
    shader.uniforms.leafFill=fill;
    shader.vertexShader='varying float vLeaf; varying float vCover; attribute vec3 sprayAnchor; attribute vec2 sprayOffset;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vLeaf = min(1.,bend*4.);
        // Keep one small leaf spray per fork readable from glancing angles.
        // Fixed crossing sprays and the full branching mesh preserve depth.
        vCover=1.;
        mat3 basis=mat3(modelViewMatrix)*mat3(instanceMatrix);
        if(sprayAnchor.y>0.) {
          vec3 dx=normalize(vec3(basis[0].x,basis[1].x,basis[2].x));
          vec3 dy=normalize(vec3(basis[0].y,basis[1].y,basis[2].y));
          transformed=sprayAnchor+dx*sprayOffset.x+dy*sprayOffset.y;
        }else if(sprayAnchor.y<0.) {
          vec3 n=normalize(basis*(sprayAnchor+vec3(0.,2.,0.)));
          vec3 eye=normalize((modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz);
          vCover=smoothstep(.04,.55,abs(dot(n,eye)));
        }
      `);
    shader.fragmentShader='varying float vLeaf;varying float vCover;uniform float leafFill;uniform float groveNearClip;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>','diffuseColor.a*=vCover;\n#include <alphatest_fragment>')
      .replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float eyeDist=1.0/gl_FragCoord.w;
        if(eyeDist<groveNearClip) {
          float coverage=smoothstep(.76*groveNearClip,groveNearClip,eyeDist);
          if(fract(dot(floor(gl_FragCoord.xy),vec2(.65,.39)))>=coverage) discard;
        }
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        // Normals follow the volume of each crown, not the thin leaf cards.
        normal=normalize(vNormal);
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight+=leafFill*vLeaf*diffuseColor.rgb;
        #include <opaque_fragment>
      `);
  };
  paint.customProgramCacheKey=()=> 'grove-color-1';
  depth.customProgramCacheKey=()=> 'grove-depth-1';
  return {paint,depth,phase,fill};
}

const palette=[
  [1,.99,.90],[.79,.93,.91],[1.11,1.04,.83],[.84,.93,1.12],
  [1.01,1.09,1.19],[.77,.84,.72],[1.14,1.03,.86],[.76,.91,.98]
];
function describe(p) {
  let n=p.seed|0;
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  n=(n^(n>>>16))>>>0;
  const type=p.pop?2:n&1;
  const angle=(n>>>16)*TAU/65536;
  const w=p.h*(.855+((n>>>3)&127)*.00219);
  const c=cos(angle)*w,s=sin(angle)*w;
  const tint=palette[(n>>>10)&7],l=.91+.16*((n>>>13)&7)/7;
  return {p,type,dist:0,matrix:new T.Matrix4().set(
    c,0,s,p.x, 0,p.h,0,p.y, -s,0,c,p.z, 0,0,0,1
  ),color:new T.Color(tint[0]*l,tint[1]*l,tint[2]*l)};
}

export function makeGrove() {
  const group=new T.Group();
  group.name='Вязы, акации и тополя';
  const trees=[0,1,2].map(treeShape),mat=materials(atlas(trees));
  const capacities=[48,225,3600];
  const layers=capacities.map((size,level)=>trees.map((tree,type)=>{
    const g=geometry(tree,type,level);
    const mesh=new T.InstancedMesh(g,mat.paint,size);
    mesh.name=['Вяз','Акация','Тополь'][type]+' · '+level;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
    mesh.customDepthMaterial=mat.depth;
    mesh.castShadow=level!==2;
    mesh.receiveShadow=level!==2;
    mesh.frustumCulled=false;
    mesh.matrixAutoUpdate=false;
    mesh.count=0;mesh.visible=false;
    group.add(mesh);
    return mesh;
  }));
  const items=[],visible=[],records=new WeakMap(),oldPosition=vec(Infinity,0,0),oldRotation=new T.Quaternion();
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere();
  let old=null,aspect=0,fov=0;
  const byDistance=(a,b)=>a.dist-b.dist;

  function update(points,camera,night) {
    mat.phase.value=performance.now()*.00135;
    mat.fill.value=night?.035:.105;
    const pos=camera.position;
    if(old!==points||points.length!==items.length) {
      items.length=points.length;
      for(let i=0;i<points.length;i++) {
        const point=points[i];
        let entry=records.get(point);
        if(!entry) {entry=describe(point);records.set(point,entry)}
        items[i]=entry;
      }
      old=points;
    } else if(oldPosition.distanceToSquared(pos)<.36 &&
      Math.abs(oldRotation.dot(camera.quaternion))>.99977 &&
      aspect===camera.aspect && fov===camera.fov) return;
    oldPosition.copy(pos);oldRotation.copy(camera.quaternion);
    aspect=camera.aspect;fov=camera.fov;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    visible.length=0;
    for(const entry of items) {
      const {x,y,z,h}=entry.p;
      const d=(x-pos.x)**2+(z-pos.z)**2+(y+h*.52-pos.y)**2;
      if(d>440*440)continue;
      if(d>63*63) {
        bounds.center.set(x,y+.51*h,z);
        bounds.radius=h*.71+2+Math.sqrt(d)*.055;
        if(!frustum.intersectsSphere(bounds))continue;
      }
      entry.dist=d;
      visible.push(entry);
    }
    visible.sort(byDistance);
    for(const m of group.children)m.count=0;
    let near=0,mid=0,far=0;
    for(const entry of visible) {
      let lod=2;
      if(entry.dist<48*48 && near<capacities[0]) {lod=0;near++}
      else if(entry.dist<137*137 && mid<capacities[1]) {lod=1;mid++}
      else if(++far>capacities[2])break;
      const m=layers[lod][entry.type];
      m.setMatrixAt(m.count,entry.matrix);m.setColorAt(m.count,entry.color);m.count++;
    }
    for(const m of group.children) {
      m.visible=m.count>0;
      if(!m.visible)continue;
      for(const [a,n] of [[m.instanceMatrix,16],[m.instanceColor,3]]) {
        a.clearUpdateRanges();a.addUpdateRange(0,m.count*n);a.needsUpdate=true;
      }
    }
  }
  return {group,update};
}
