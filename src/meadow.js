import * as T from 'three';
import {height} from './terrain.js';
import {landIndex,inside,streets,penetration,clamp,random,TAU} from './geo.js';

// Deterministic near-field patches. Empty space on roads is checked against
// the whole segment footprint, including the verge and the rounded ends.
function surface(x,z){
 if(Math.abs(x)<60&&Math.abs(z)<84||Math.hypot(x-1098,z+182)<58||Math.hypot(x-2191,z-1186)<37)return;
 for(let r of streets.at(x,z)){
  let t=clamp((x-r.a.x)*r.dx+(z-r.a.z)*r.dz,0,r.len);
  let u=x-r.a.x-t*r.dx,v=z-r.a.z-t*r.dz;
  let m=.35+r.w*.5+(r.walk?0:r.kind<=3?2.45:r.kind<6?1.55:1.04);
  if(u*u+v*v<m*m)return
 }
 if(penetration(x,z,.42))return;
 for(let a of landIndex.at(x,z))if(inside(x,z,a.p))return a.kind===2?.107:0;
 return .16
}
function patch(i,j){
 let rng=random((i*829903+j*148029+7399)>>>0),points=[];
 for(let n=0;n<73;n++){
  let x=(i+rng())*12,z=(j+rng())*12;
  let s=surface(x,z);if(!s)continue;
  let mood=Math.sin(x*.27+Math.sin(z*.39))+Math.sin(z*.43);
  if(mood<-.4&&rng()<.66)continue;
  let scale=(.57+rng()**2*.64)*(s>.13?1.38:.82);
  let tint=rng();
  points.push([x,height(x,z)-s-.025,z,scale,rng()*TAU,s>.13?tint>.7?0xf9d77c:tint>.48?0xd4c365:0xa7b950:tint>.8?0xc2c759:0x74a13d])
 }
 return points
}
export function grassDetail(scene){
 const geo=new T.BufferGeometry(),pts=[],color=[],r=random(173);
 for(let i=0;i<20;i++){
  const t=r()*TAU,sw=.015+r()*.02,d=r()*.38,x=d*Math.cos(t),z=d*Math.sin(t);
  let a=r()*TAU,u=Math.cos(a)*sw,v=Math.sin(a)*sw,w=.17+r()*.19;
  pts.push(x-u,0,z-v,x+u,0,z+v,x+x*.31+v*1.1,w,z+z*.36+u);
  color.push(.36,.43,.22,.46,.54,.24,1.34,1.32,1.04)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 let phase={value:0};
 mat.onBeforeCompile=s=>{
  s.uniforms.swayTime=phase;
  s.vertexShader='uniform float swayTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 base=instanceMatrix[3].xyz;
   float a=sin(base.x*.71+base.z*.41+swayTime*1.58);
   transformed.x+=.126*a*position.y;
   transformed.y*=1.-smoothstep(27.,41.,length(base-cameraPosition));
  `)
 };
 let mesh=new T.InstancedMesh(geo,mat,2600);mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=false;scene.add(mesh);
 let cache=new Map(),key='',dummy=new T.Object3D(),col=new T.Color();
 return function update(p,t,quality,mode){
  phase.value=t;
  mesh.visible=quality>0;
  if(!mesh.visible)return;
  mat.color.setHex([0xe5e6db,0xd38756,0x353c59][mode]);
  let x=Math.floor(p.x/6),z=Math.floor(p.z/6),k=x*10000+z;
  if(key===k)return;key=k;
  let map=new Map(),n=0;
  for(let i=Math.floor(x/2)-4;i<=Math.floor(x/2)+4;i++)for(let j=Math.floor(z/2)-4;j<=Math.floor(z/2)+4;j++){
   if(Math.hypot((i+.5)*12-p.x,(j+.5)*12-p.z)>54)continue;
   let id=i*10000+j,list=cache.get(id)||patch(i,j);map.set(id,list);
   for(let [a,y,b,s,r,c] of list){
    if(n>=2600||(a-p.x)**2+(b-p.z)**2>46*46)continue;
    dummy.position.set(a,y,b);dummy.rotation.y=r;dummy.scale.set(s,s,s);dummy.updateMatrix();
    mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,col.setHex(c))
   }
  }
  cache=map;mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
  if(n)mesh.instanceColor.needsUpdate=true
 }
}
