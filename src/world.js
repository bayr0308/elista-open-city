import * as T from 'three';
import {furniture,templeFence,utilities} from './street.js';
import {Batch,makeSky,nightMats,tint,rgb,signalTime} from './art.js';
import {registerProps,streets,places,random,TAU,clamp,inside,walls,buildIndex,roadIndex,nearRoad,landIndex,areas,dist,penetration,rectWall} from './geo.js';
import {makeLandmark,templePortal} from './landmarks.js';
import {height,datum} from './terrain.js';
import {makeSquare} from './square.js';
import {grassDetail} from './meadow.js';
import {landscape} from './horizon.js';
import {makeGrove} from './foliage.js';
const bespoke=new Set();
const size=140,white=0xf2eee3,grass=0xd4e2ad;
import {building} from './homes.js';
const shrub=new T.IcosahedronGeometry(1,1).getAttribute('position').array;
const crown=new T.IcosahedronGeometry(1,0).getAttribute('position').array;
const greens=[0x639034,0x7d9e36,0x527f36,0x94b340,0x476f34,0x779535,0x638d37,0x9aaa32,0x658237];
function ball(b,x,y,z,w,h,d,color,rng,rough=.14){
 let c=rgb(color),map=new Map(),buf=w>.8?shrub:crown;y+=height(x,z);
 let angle=rng()*TAU,s=Math.sin(angle),v=Math.cos(angle);
 for(let j=0;j<buf.length;j+=9){
  let a=[],l=0;
  for(let k=j;k<j+9;k+=3){
   let u=buf[k],t=buf[k+1],q=buf[k+2],key=Math.round(u*10+t*250+q*5000);
   let m=map.get(key);if(!m){m=1+rough*(rng()-.5);map.set(key,m)}
   a.push([x+(u*v+q*s)*m*w,y+t*m*h,z+(-u*s+q*v)*m*d]);l+=t
  }
  if(w>.8){
   let A=a[0],B=a[1],C=a[2];
   let u=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]);
   let v=(B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]);
   let normal=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
   let U=Math.abs(u)>Math.abs(normal)?2:0,V=Math.abs(v)>Math.max(Math.abs(u),Math.abs(normal))?2:1;
   if(V===2)U=0;
   b.poly('bush',a,tint(c,1.05+l*.115+rng()*.21),a.flatMap(v=>[v[U]/2.34,v[V]/2.34]))
  }
  else b.poly('flat',a,tint(c,.86+l*.16+rng()*.23))
 }
}
function clearRoad(x,z,margin){
 for(let r of streets.at(x,z)){
  if(r.walk)continue;
  let t=clamp((x-r.a.x)*r.dx+(z-r.a.z)*r.dz,0,r.len);
  if(Math.hypot(x-r.a.x-t*r.dx,z-r.a.z-t*r.dz)<r.w*.5+margin)return false;
 }
 return true
}
function tree(b,x,z,h,rng,near,pop=false){
 if(penetration(x,z,.8)||!clearRoad(x,z,1.05)||Math.hypot(x-65,z-82)<18||Math.hypot(x+139,z-29)<20||Math.hypot(x+116,z-22)<12||Math.hypot(x-2191,z-1186)<42)return;
 (b.obstacles??=[]).push([x,z,.025*h]);
 b.grove.push({x,y:height(x,z)-.1,z,h,pop,seed:(Math.floor(x*47)*1847+Math.floor(z*203)*2209)>>>0});
 if(near){
  let r=h*(pop?.22:.4);b.shadow(x,z,r,r,.34);b.shadow(x,z,.87,.87,.5)
 }
}
function lamp(b,x,z,dx,dz,big){
 if(!clearRoad(x,z,.35)||Math.hypot(x-1123,z+52)<11)return;
 (b.obstacles??=[]).push([x,z,.16]);
 b.base=height(x,z);let H=big?8.2:4.7;
 b.pole(x,z,.139,.071,H,0,0x353d40,7);
 b.pole(x,z,.26,.18,.81,0,0x47474a,8);
 if(big){
  b.pole(x,z,.077,.055,.9,H-.7,0x303338,5,dx*1.6,dz*1.6);
  b.box(x+dx*1.76,H+.2,z+dz*1.76,.94,.18,.41,0x323838,-Math.atan2(dz,dx),'flat',true);
  b.box(x+dx*1.76,H+.11,z+dz*1.76,.81,.065,.37,0xffefc6,-Math.atan2(dz,dx),'lit',true)
 }else{
  b.pole(x,z,.24,.31,.16,H-.1,0x323d46);
  b.pole(x,z,.24,.34,.57,H+.06,0xffefc3,6);b.box(x,H+.33,z,.386,.391,.386,0xffefc5,0,'lit');
  b.pole(x,z,.43,.045,.36,H+.63,0x323d46,6);
  b.pole(x,z,.07,.07,.17,H+.94,0xecac35,6)
 }
 b.shadow(x,z,.9,.9,.39);b.base=0;
 let v=big?2.45:0;b.light(x+dx*v,z+dz*v,big?8.8:5.35,big?.72:.69)
}
function road(b,r,near,rng){
 let {x,z,dx,dz,w,len,kind,walk,lanes,a,b:end}=r;
 let major=kind<=3,sw=major?2.45:kind<6?1.55:1.04,middle=major||w>=8,pad=walk?0:sw;
 const line=(id,width,l,y,col,shift,offset=0,scale=0)=>b.strip(id,x-dz*shift+dx*offset,z+dx*shift+dz*offset,dx,dz,width,l,y,col,scale);
 if(!walk){
  line('tile',w+2*sw,len+.3,-.041,0xe7eaec,0,0,5.6);
  b.disc('tile',a.x,a.z,w/2+sw,-.041,0xe7eaec,5.6);
  b.disc('tile',end.x,end.z,w/2+sw,-.041,0xe7eaec,5.6)
 }
 let id=walk?'tile':'street',y=walk?-.037:-.018,scale=walk?5.4:8,base=walk?0xfff9f2:kind===7?0xf9dfa9:0xe3e6ee;
 line(id,w,len+.05,y,base,0,0,scale);
 b.disc(id,a.x,a.z,w*.5,y,base,scale);b.disc(id,end.x,end.z,w*.5,y,base,scale);
 if(!near||walk)return;
 utilities(b,r);
 let left=a.degree>=3?a.w*.5+1:0,right=end.degree>=3?end.w*.5+1:0,run=len-left-right;
 let center=(left-right)/2;
 if(run>0&&middle){
  for(let side of [-1,1]){
   line('decal',.125,run,-.009,0xf7f0d7,side*(w*.5-.34),center);
   line('decal',.17,run,-.007,0x848286,side*(w*.5-.1),center);
   if(lanes>=4)line('decal',.108,run,-.006,0xfff8dc,side*.13,center)
  }
  for(let v=-(r.offset%7.5);v<len;v+=7.5){
   let begin=Math.max(left,v),stop=Math.min(len-right,v+3.45);
   if(stop-begin<.15)continue;
   for(let lane of lanes>=4?[-w*.25,w*.25]:[0])line('decal',.14,stop-begin,-.004,0xf3efe7,lane,(stop+begin-len)/2)
  }
  if(major&&run>11&&a.degree>=3&&a.w>=7&&kind<=1){
   for(let t=-w*.5+.71;t<w*.5-.3;t+=1.02)line('decal',.47,3.7,-.002,0xf7f6e8,t,left+2.4-len*.5)
  }
 }
 let seed=random(Math.floor(x*4421+z*6037));
 for(let side of [-1,1]){
  let radius=(w*.5+sw+.76)*side;
  for(let v=6+seed()*5;v<len-3;v+=10+seed()*5){
   let u=a.x+dx*v-dz*radius,q=a.z+dz*v+dx*radius;
   if(isCenter(u,q)||penetration(u,q,3.2)||kind===7)continue;
   let close=nearRoad(u,q,true);
   if(close&&close.r!==r&&close.d<close.r.w*.5+1.4)continue;let street=nearRoad(u,q,false);if(street&&street.d<street.r.w*.5+1)continue;
   if(major||seed()>.27)tree(b,u,q,5.5+seed()*5,rng,true,seed()<.32)
  }
  if((major||w>=8)&&len>15)for(let v=10;v<len-6;v+=33){
   let u=a.x+dx*v-dz*side*(w*.5+.74),q=a.z+dz*v+dx*side*(w*.5+.74);
   if(isCenter(u,q)||penetration(u,q,.5))continue;
   let close=nearRoad(u,q);
   if(!close||close.d>=close.r.w*.5+.2)lamp(b,u,q,dz*side,-dx*side,true)
  }
 }
}
function isCenter(x,z){return Math.abs(.975*x-.222*z)<42&&Math.abs(.222*x+.975*z-10)<54}
function chunk(i,j,detail){
 let x=i*size,z=j*size,seed=random(7853*i+2371*j+1263),b=new Batch(true),land=landIndex.at(x+1,z+1);
 b.ground(x,z,size);b.clip=[x,z,x+size,z+size];
 for(let a of land){
  if(a.kind===2||a.kind===3)b.floor('grass',a.p,a.kind===2?-.106:-.095,a.kind===2?0xb7e79f:0x9bf7bc,12);
  else if(a.kind===1)b.floor('flat',a.p,-.092,0x559fac);
  else b.floor('tile',a.p,-.073,white,5.6)
 }
 b.clip=null;
 for(let r of roadIndex.at(x+1,z+1))road(b,r,detail,seed);
 for(let o of buildIndex.at(x+1,z+1)){
  if(bespoke.has(o.id))continue;
  b.base=height(o.x,o.z);building(b,o,detail);b.base=0
 }
 if(detail)furniture(b,x+1,z+1,tree,seed);
 for(let k=0;k<(land.length?235:33);k++){
  let u=x+seed()*size,v=z+seed()*size;
  if(isCenter(u,v)||penetration(u,v,1.9))continue;
  let close=nearRoad(u,v,true);
  if(close&&close.d<close.r.w*.5+2.1)continue;let street=nearRoad(u,v);if(street&&street.d<street.r.w*.5+2)continue;
  let park=land.find(p=>p.kind===2&&inside(u,v,p.p));
  if(!park&&k>16)continue;
  if(Math.hypot(u-1098,v+182)<80||Math.hypot(u-2194,v-1189)<30)continue;
  if(park&&k%3===0){if(detail)ball(b,u,.53,v,1.7,1.18,1.52,0x779a39,seed)}
  else tree(b,u,v,5+seed()*5.6,seed,detail&&k%3!==1,seed()<.18)
 }
 let result=b.finish(detail);if(detail)registerProps(result,b.obstacles);return result
}

function centerSquare(garden=null){
 let b=new Batch(true),rng=random(99),A=.224,C=Math.cos(A),S=Math.sin(A);
 const proj=(x,z)=>[x*C+z*S,z*C-x*S];
 function bench(x,z,yaw){
  b.base=height(x,z);
  for(let i=0;i<5;i++){
   let c=Math.cos(yaw),s=Math.sin(yaw);
   b.box(x+s*(i-2)*.116,.485,z+c*(i-2)*.116,2.4,.08,.105,0xb96c37,yaw);
   if(i<3)b.box(x-s*.27,.66+i*.145,z-c*.27,2.4,.11,.08,0xb96c37,yaw)
  }
  for(let i of [-.85,.85]){
   let c=Math.cos(yaw),s=Math.sin(yaw);
   b.box(x+i*c,.24,z-i*s,.099,.46,.54,0x35373a,yaw);
   b.box(x+i*c-s*.27,.63,z-i*s-c*.27,.074,.77,.07,0x35373a,yaw)
  }
  b.shadow(x,z,1.44,.96,.29);b.base=0
 }
 function flowers(x,z,r){
  if(garden)return garden.bed(b,x,z,r);
  b.base=height(x,z);
  b.pole(x,z,r,r,.25,-.08,0xe7d5b9,18);
  b.pole(x,z,r-.14,r-.14,.13,.06,0x625e28,18);
  b.base=0;for(let j=0;j<57;j++){
   let u=rng()*TAU,d=Math.sqrt(rng())*(r-.22);
   ball(b,x+d*Math.cos(u),.28+rng()*.16,z+d*Math.sin(u),.159,.17,.159,[0xffb400,0xf1383f,0xeb4c32,0xffd351,0xfff0cf][j%5],rng)
  }
  b.shadow(x,z,r*1.35,r*1.35,.35)
 }
 let q=proj(2,13);
 b.strip('tile',...q,C,-S,100,79,-.063,0xfff1ea,5.75);
 for(let u of [-15,21]){
  let p=proj(u,10);b.strip('tile',...p,S,C,1.18,98,-.055,0xc4856b,4.1);
  for(let z of [-35,-24,-13,4,15,28,40,52]){
   let [x,v]=proj(u,z);
   if(u===-15&&z>0&&z<26)continue;
   if(z===-24||z===15||z===40)lamp(b,x,v,C,-S,false);
   else if(z===4||z===-13)flowers(x,v,1.85);
   else tree(b,x,v,7.8+rng()*1.7,rng,true,true);
   if(z===28||z===-24)bench(...proj(u,z+4),A+Math.PI*.5*(u<0?1:-1))
  }
 }
 for(let side of [-1,1]){
  let u=side<0?-34:32;
  for(let j=-33;j<=68;j+=8.7){
   if(Math.abs(j)<3||j>50)continue;
   let [x,z]=proj(u,j);
   tree(b,x,z,7+rng()*3,rng,true,j>12&&j<45);
   if(j<55){
    let [a,d]=proj(u,j+4.3);lamp(b,a,d,1,0,false);
    if(garden)garden.row(b,a+C*1.5,d-S*1.5);
    else for(let i=0;i<5;i++)ball(b,a+C*1.5+(i-2)*S*1.7,.64,d-S*1.5+(i-2)*C*1.7,1.14,.93,1.1,0x5d902e,rng)
   }
  }
 }
 for(let z of [-28,22,44]){
  for(let i of [-1,1]){
   let [x,v]=proj(3+i*8,z);flowers(x,v,1.72);
   bench(...proj(3+i*8,z+3.1),A)
  }
 }
 for(let u of [-10,-2,7,15,23,31])tree(b,...proj(u,-48),7+rng()*3,rng,true,false);
 for(let i=-1;i<2;i+=2){
  b.strip('tile',...proj(3+i*14,12),S,C,.32,94,-.052,0xb87861,4)
 }
 let h=places[3];b.disc('tile',h.x,h.z,44,-.06,0xffefe0,6,56);
 for(let i=0;i<32;i++){
  let a=TAU*(i+.5)/32;if(i%8===0||i%8===7)continue;
  tree(b,h.x+56*Math.sin(a+A),h.z+56*Math.cos(a+A),8,rng,true,true)
 }
 let ch=places[4];b.disc('tile',ch.x,ch.z,33,-.061,0xffeddb,6,40);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  b.strip('flat',ch.x-8+i*2,ch.z+17+j*2,1,0,2,2,-.028,(i+j)%2?0x5c6366:0xf0e3c9)
 }
 let group=b.finish();registerProps(group,b.obstacles);return group
}
const times=[
 {haze:0xc3deef,top:0x2483d6,sky:0xb6d6fd,ground:0xffe6d3,power:1.54,light:0xffedcf,intensity:2.52,dir:[-79,95,34],cloud:0xfffdfa},
 {haze:0xfbd1aa,top:0x6773af,sky:0xd0c3f5,ground:0xffac89,power:1.15,light:0xffb561,intensity:2.91,dir:[59,26,-76],cloud:0xffd09a},
 {haze:0x303958,top:0x071433,sky:0x98baff,ground:0xb9a7e4,power:.57,light:0x9fbbfa,intensity:.73,dir:[66,64,-50],cloud:0x7d91b9}
];
export function createWorld(scene,renderer){
 let sky=makeSky(scene),hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 scene.add(hemi,sun,sun.target);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:1,far:300});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.028;sun.shadow.bias=-.00016;sun.shadow.radius=1.65;
 scene.fog=new T.FogExp2(0xc9dce4,.00345);
 const horizon=landscape(scene),meadow=grassDetail(scene);
 let grove=makeGrove(),trees=[],dirty=true;scene.add(grove.group);
 const square=makeSquare();
 for(let {id,model,x,z,yaw} of square){
  bespoke.add(id);model.position.set(x,height(x,z),z);model.rotation.y=yaw;scene.add(model)
 }
 const south=templePortal(),entrance=new Batch(true),yaw=.219;
 south.position.set(1122,height(1122,-78.4),-78.4);south.rotation.y=yaw;
 templeFence(entrance);
 entrance.strip('tile',1117.32,-99.2,Math.sin(yaw),Math.cos(yaw),14.9,68.3,-.05,0xfdf4e0,5.75);
 entrance.strip('tile',1110.1,-130.7,Math.sin(yaw),Math.cos(yaw),11.66,47.1,-.052,0xf4dcc4,5.75);
 let boundary=entrance.finish();registerProps(boundary,entrance.obstacles);
 for(let [x,z,w,d] of south.userData.boxes)rectWall(1122+x*Math.cos(yaw),-78.4-x*Math.sin(yaw),w/2,d/2,yaw);
 scene.add(south,boundary);
 let center=centerSquare();scene.add(center);
 let marks=places.map(p=>{
  let obj=makeLandmark(p.id);
  obj.position.set(p.x,height(p.x,p.z),p.z);obj.rotation.y=p.yaw;scene.add(obj);
  if(p.id!=='pagoda')for(let [x,z,w,d] of obj.userData.boxes||[])rectWall(p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw),w/2,d/2,p.yaw);
  return obj
 });
 let sunDir=new T.Vector3(),cache=new Map(),mode=0,quality=1,queue=[],lastKey='',shadowAt=new T.Vector3(1e6,0,1e6);
 function lighting(n){
  mode=n;let t=times[n],u=sky.uniforms;
  sunDir.set(...t.dir);u.sun.value.copy(sunDir).normalize();u.haze.value.set(t.haze);u.zenith.value.set(t.top);u.light.value.set(t.cloud);u.stars.value=n===2?1:0;
  hemi.color.set(t.sky);hemi.groundColor.set(t.ground);hemi.intensity=t.power;sun.color.set(t.light);sun.intensity=t.intensity;scene.fog.color.set(t.haze);
  nightMats(n===2);south.userData.setNight(n===2);square.forEach(o=>o.model.userData.setNight?.(n===2));marks.forEach(g=>g.userData.setNight?.(n===2));shadowAt.x=1e6
 }
 function level(q){
  quality=q;lastKey='';renderer.shadowMap.enabled=q>0;
  scene.fog.density=[.00485,.0032,.00245][q];
  sun.shadow.mapSize.setScalar(q===2?3072:2048);
  sun.shadow.map?.dispose();sun.shadow.map=null
 }
 function remove(g){
  dirty=true;g.userData.releaseProps?.();scene.remove(g);g.children.forEach(m=>m.geometry.dispose())
 }
 function stream(p,instant=false){
  let x=Math.floor(p.x/32),z=Math.floor(p.z/32),key=x+'|'+z;
  if(key!==lastKey){
   lastKey=key;let active=new Set();queue=[];
   let depth=[480,720,930][quality],high=[154,236,298][quality],cx=x*32+16,cz=z*32+16;
   for(let i=Math.floor((cx-depth)/size);i<=Math.floor((cx+depth)/size);i++)
   for(let j=Math.floor((cz-depth)/size);j<=Math.floor((cz+depth)/size);j++){
    let d=Math.hypot((i+.5)*size-cx,(j+.5)*size-cz);if(d>depth+45)continue;
    let id=i+':'+j,old=cache.get(id);active.add(id);let detail=d<high||(old?.detail&&d<high+65);
    if(!old||detail!==old.detail)queue.push({id,i,j,detail,d})
   }
   for(let [id,g] of cache)if(!active.has(id)){remove(g.obj);cache.delete(id)}
   queue.sort((a,b)=>a.d-b.d)
  }
  let t=performance.now();
  while(queue.length&&(instant||performance.now()-t<3)){
   let n=queue.shift(),o=cache.get(n.id);if(o)remove(o.obj);
   dirty=true;let g=chunk(n.i,n.j,n.detail);scene.add(g);cache.set(n.id,{obj:g,detail:n.detail});
   if(instant&&queue[0]?.d>310)break
  }
  if(dirty){
    trees=center.userData.trees.slice();
    for(let g of cache.values())trees.push(...g.obj.userData.trees);
    dirty=false
  }
  for(let i=0;i<marks.length;i++)marks[i].visible=dist(p,places[i])<(i===3?840:565);
  south.visible=boundary.visible=dist(p,places[3])<[445,645,825][quality];
  for(let o of square)o.model.visible=dist(o,p)<[435,645,825][quality];
  center.visible=p.x>-610&&p.x<2800&&p.z>-710&&p.z<1780
 }
 function update(p,camera,t){
  signalTime.value=t;stream(p);horizon(p,quality,mode,sunDir);meadow(p,t,quality,mode);grove.update(trees,camera,mode===2);sky.mesh.position.copy(camera.position);sky.uniforms.time.value=t;
  if(Math.abs(shadowAt.x-p.x)>5||Math.abs(shadowAt.z-p.z)>5){
   shadowAt.set(p.x,height(p.x,p.z),p.z);sun.target.position.copy(shadowAt);sun.position.copy(shadowAt).add(sunDir)
  }
 }
 lighting(0);level(1);
 return {lighting,level,update,stream,marks,sky}
}
