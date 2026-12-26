// Bake static skins, textures and local skeletal poses once, in metres.
// Unity coordinates are east / up / north. GIS coordinates are east / south.
import * as T from 'three';
import {pri,localTraffic} from './garage.mjs';
import {makeRunner} from '../src/runner.js';
import {resident} from './residents.mjs';
import {lawn} from './planting.mjs';
import {makeCourier,makeCyclist} from '../src/courier.js';
import {makeSquare,illuminated} from '../src/square.js';
import {makeLandmark,templePortal} from '../src/landmarks.js';
import {centerSquare} from '../src/world.js';
import {templeFence} from '../src/street.js';
import {Batch,makeSky,canvas,mats,litWindows} from '../src/art.js';
import {makeGrove} from '../src/foliage.js';
import {places,districts,rectWall,walls,props,roads,buildings,areas,nodes,box,nearRoad,inside,penetration,dist,clamp,random,names,route} from '../src/geo.js';
import raw from '../src/elista.json';
import {height,post} from '../src/terrain.js';
import custom from './blender/street.json';
import cafes from './cafes.json';

const output=new ArrayBuffer(72*1024*1024),u8=new Uint8Array(output),v=new DataView(output);
let offset=0;
function b(n){u8[offset++]=n}
function u(n){v.setUint16(offset,n,true);offset+=2}
function i(n){v.setInt32(offset,n,true);offset+=4}
function f(n){if(!Number.isFinite(n))throw Error('Non-finite number at '+offset);v.setFloat32(offset,n,true);offset+=4}
function write(arr){u8.set(arr,offset);offset+=arr.length}
function str(s){const bytes=new TextEncoder().encode(s);u(bytes.length);write(bytes)}
function pair(o){f(o.x);f(o.z)}
function xyz(p){f(p.x);f(p.y);f(-p.z)}
function pose(p){xyz(p.position);let q=p.quaternion;f(-q.x);f(-q.y);f(q.z);f(q.w)}
async function flush(file){
 for(let q=0;q<offset;q+=393216){
  let s='';
  for(let n=q;n<Math.min(q+393216,offset);n+=8192)s+=String.fromCharCode(...u8.subarray(n,Math.min(offset,n+8192)));
  await window.acceptBytes(file,btoa(s));
 }
 offset=0
}
const textures=new Map(),assets=[],transforms=[],fixedTrees=[];
const texture=(name,tex)=>{
 if(!tex)return '';
 if(!textures.has(tex.image))textures.set(tex.image,name);
 return textures.get(tex.image)
};
const register=(name,obj,dynamic=false)=>{
 const pieces=[];
 obj.traverse(p=>{if(p.isMesh&&p.geometry.getAttribute('position').count)pieces.push(p)});
 assets.push({name,pieces,dynamic});
 return obj
};
function monument(name,obj,x,z,yaw,collide=true){
 let drum=obj.userData.drum;
 if(drum){obj.remove(drum);register('drum',drum)}
 register(name,obj);transforms.push({name,x,z,yaw});
 if(collide)for(const [a,d,w,l] of obj.userData.boxes||[]){
  rectWall(x+a*Math.cos(yaw)+d*Math.sin(yaw),z-a*Math.sin(yaw)+d*Math.cos(yaw),w/2,l/2,yaw)
 }
}
function makeProps(){
 const sky=makeSky(new T.Scene());
 texture('sky',sky.uniforms.clouds.value);
 for(let [key,m] of Object.entries(mats))texture(key,m.map);
 texture('night',litWindows);
 texture('civicNight',illuminated().map);
 register('car',pri());
 for(const [id,body] of localTraffic().entries())register('traffic'+id,body);
 register('walk',makeRunner(0,null,resident),true);
 register('bag',makeCourier(0,resident),true);
 register('bike',makeCyclist(0,resident),true);
 for(let n=1;n<=12;n++)register('ped'+n,makeRunner(n,null,resident),true);
 register('post',makeCourier(3,resident),true);
 register('rider',makeCyclist(2,resident),true);
 const grove=makeGrove();
 for(let [index,obj] of grove.group.children.entries()){
  texture('leaves',obj.material.map); register('tree'+index,obj)
 }
 for(let [key,{v,i,c}] of Object.entries(custom)){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));
   g.setAttribute('color',new T.Float32BufferAttribute(c.flatMap(x=>new T.Color(x).toArray()),3));g.setIndex(i);g.computeVertexNormals();
   register(key.replace(/^traffic/,'distant'),new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true})))
 }
 for(let p of places)monument(p.id,makeLandmark(p.id),p.x,p.z,p.yaw,p.id!=='pagoda');
 for(let s of makeSquare())monument('center'+s.id,s.model,s.x,s.z,s.yaw,false);
 monument('south',templePortal(),1122,-78.4,.219);
 const entrance=new Batch(true),yaw=.219;
 templeFence(entrance);
 entrance.strip('tile',1117.32,-99.2,Math.sin(yaw),Math.cos(yaw),14.9,68.3,-.05,0xfdf4e0,5.75);
 entrance.strip('tile',1110.1,-130.7,Math.sin(yaw),Math.cos(yaw),11.66,47.1,-.052,0xf4dcc4,5.75);
 monument('fence',entrance.finish(),0,0,0,false);
 mats.hedges=new T.MeshLambertMaterial({map:grove.group.children[0].material.map,vertexColors:true,side:T.DoubleSide});
 const center=centerSquare(lawn());
 fixedTrees.push(...center.userData.trees);
 monument('plaza',center,0,0,0,false);
}
function surface(obj,asset){
 const n=obj.name, m=obj.material;
 for(let [key,a] of Object.entries(mats))if(m===a)return key;
 if(obj.isSkinnedMesh)return 'tailored';
 if(asset==='car')return n.startsWith('wheel')?'wheel':n;
 if(asset.startsWith('tree'))return 'leaves';
 if(asset.startsWith('traffic'))return 'vehicle';
 if(asset.startsWith('distant'))return 'vehicleFar';
 if(['seat','patio','playground'].includes(asset))return 'streetprop';
 if(n.includes('золочение'))return 'gold';
 if(n.includes('окна'))return 'window';
 if(n.includes('фасады'))return 'masonry';
 return 'flat'
}
function gamma(x){return Math.round(255*clamp(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055,0,1))}
function mesh(obj,asset,dynamic){
 const g=obj.geometry,m=obj.material;
 if(!g.getAttribute('normal'))g.computeVertexNormals();
 const {position:p,normal:n,color:c,uv,skinIndex,skinWeight}=g.attributes;
 let idx=g.getIndex()?.array,count=p.count,num=idx?.length||count;
 if(num%3)throw Error(asset+' indices');
 const type=surface(obj,asset);
 str(type);str(texture('tex'+textures.size,m.map));str(asset==='car'?obj.name:type);
 pose(obj);f(obj.scale.x);f(obj.scale.y);f(obj.scale.z);
 i(count);i(num);b(uv?1:0);b(dynamic?1:0);
 for(let j=0;j<count;j++){
  f(p.getX(j));f(p.getY(j));f(-p.getZ(j));
  b(Math.round(n.getX(j)*127));b(Math.round(n.getY(j)*127));b(Math.round(-n.getZ(j)*127));
  b(gamma((c?c.getX(j):1)*m.color.r));b(gamma((c?c.getY(j):1)*m.color.g));b(gamma((c?c.getZ(j):1)*m.color.b));
  b(Math.round(c?.itemSize===4?c.getW(j)*255:255));
  if(uv){f(uv.getX(j));f(uv.getY(j))}
  if(dynamic){
   for(let q=0;q<4;q++)b(skinIndex.array[j*4+q]);
   for(let q=0;q<4;q++)b(Math.round(255*skinWeight.array[j*4+q]));
  }
 }
 const index=count<65536?u:i;
 for(let j=0;j<num;j+=3){index(idx?idx[j]:j);index(idx?idx[j+2]:j+2);index(idx?idx[j+1]:j+1)}
 if(dynamic)animation(obj,asset);
}
function animation(obj,asset) {
 const s=obj.skeleton, bones=s.bones, step=obj.parent.userData.step;
 const cycle=asset==='bike'||asset==='rider';
 b(bones.length);
 for(let j=0;j<bones.length;j++) {
   let p=bones[j],e=s.boneInverses[j].elements;
   str(p.name);b(bones.indexOf(p.parent)+1);
   for(let k=0;k<16;k++)f(e[k]*((k%4===2)!==(Math.floor(k/4)===2)?-1:1))
 }
 const clips=cycle?[[5.5,2*Math.PI/6.05,30]]:[[0,2.673,20],[1.5,.848,24],[4,.699,24],[8,.59,24],[4,.78,12,true]];
 b(clips.length);
 for(let [speed,duration,frames,air] of clips) {
   for(let j=0;j<20;j++)step(.05,speed*obj.scale.y,air);
   b(frames);f(duration);
   for(let k=0;k<frames;k++){
    for(let bone of bones)pose(bone);
    const dt=duration/frames;step(dt*.5,speed*obj.scale.y,air);step(dt*.5,speed*obj.scale.y,air);
   }
 }
}
async function bakeModels(){
 i(803);u(assets.length);
 let report=[];
 for(let {name,pieces,dynamic} of assets){
  str(name);u(pieces.length);let from=offset;
  for(let obj of pieces)mesh(obj,name,dynamic);
  report.push(name+' '+Math.round((offset-from)/1024)+'k');
 }
 console.log(report.join(' · '));
 u(textures.size);
 for(let [image,key] of textures) {
  let bitmap=image;
  if(image.data){
    bitmap=document.createElement('canvas');bitmap.width=image.width;bitmap.height=image.height;
    const c=bitmap.getContext('2d'),img=c.createImageData(bitmap.width,bitmap.height);
    for(let i=0;i<image.height;i++)img.data.set(image.data.subarray(4*image.width*i,4*image.width*(i+1)),4*image.width*(image.height-1-i));
    c.putImageData(img,0,0);
  }
  const jpg=!['pool','leaves','brands','numbers','night','sky'].includes(key);
  const raw=atob(bitmap.toDataURL(jpg?'image/jpeg':'image/png',key==='facade'?.88:.93).split(',')[1]);
  str(key);i(raw.length);
  for(let k=0;k<raw.length;k++)b(raw.charCodeAt(k));
  console.log(key+' '+image.width+'×'+image.height+' '+Math.round(raw.length/1024)+'k')
 }
 await flush('Models')
}

import {density} from '../src/homes.js';
import {signUV,namesByShop} from '../src/facades.js';
const addr=o=>(o.street||'').replace(/^улица (им. )?/,'ул. ').replace(/А\. ?С\. Пушкина/,'Пушкина').replace(/М\. Горького/,'Горького').replace(/Ю\. ?Клыкова/,'Клыкова').replace(/Б\.Б\.Городовикова/,'Городовикова').replace(/([А-Я])\.(?=[А-Я])/g,'$1. ')+', '+o.num;
const publicStops=[];
const houseNumbers=new Map();
for(const b of buildings){
  if(b.num&&!houseNumbers.has(b.num))houseNumbers.set(b.num,houseNumbers.size);
}
if(houseNumbers.size>16*45)throw Error('House number sheet is full');
function entrance(o,store=false){
 const p=o.p;let winner=null;
 for(let a=0,d=p.length-2;a<p.length;d=a,a+=2){
  let x=p[d],z=p[d+1],dx=p[a]-x,dz=p[a+1]-z,len=Math.hypot(dx,dz);if(len<(store?6.6:4.2))continue;
  dx/=len;dz/=len;
  let nx=-dz,nz=dx;
  if(inside(x+dx*len*.5+nx*.08,z+dz*len*.5+nz*.08,p)){nx=-nx;nz=-nz}
  for(let offset of [.5,.26,.74]){
   let t=clamp(offset*len,store?3.3:2, len-(store?3.3:2)),cx=x+dx*t,cz=z+dz*t;
   let ax=cx+nx*3.43,az=cz+nz*3.43;
   if(penetration(ax,az,1.15)||penetration(cx+nx*1.72,cz+nz*1.72,.66))continue;
   let near=nearRoad(ax,az,true,53);
   let rd=nearRoad(ax,az,false,70,r=>r.n>0);
   if(!near)continue;
   let candidate=near.walk?near:rd||near;
   let toStreet=candidate.x-cx,tz=candidate.z-cz;
   let score=Math.min(len,19)*.4-near.d*.53-candidate.d*.5+(toStreet*nx+tz*nz>0?14:-22);
   if(store&&o.shop)score-=Math.hypot(o.shop.x-cx,o.shop.z-cz)*1.3;
   if(!near.r.walk&&near.d<near.r.w*.5)score-=23;
   if(near.d>0.1)for(let f=.14;f<1;f+=.105){
    if(penetration(ax+(near.x-ax)*f,az+(near.z-az)*f,.36)){score-=61;break}
   }
   if(!winner||score>winner.score)winner={score,x:cx,z:cz,nx,nz,ax,az}
  }
 }
 return winner
}
function stops(){
 for(let [name,address,id,dish,style] of cafes){
  const o=buildings.find(b=>b.id===id),p=entrance(o,true);
  if(!p)throw Error('Missing door '+name);
  publicStops.push({...p,name,address,dish,style,id,num:o.num});
  console.log(name+' '+[p.ax,p.az,p.nx,p.nz,p.score].map(x=>x.toFixed(2)).join(' '));
 }
 const targets=buildings.filter(a=>a.kind===2&&a.street&&a.num&&!a.shop&&a.area>160&&a.area<3200&&!cafes.some(c=>c[2]===a.id));
 const clients=new Set;
 for(const p of publicStops.slice(0,cafes.length)){
  let candidates=targets.map(o=>({o,d:dist(o,p)})).filter(t=>t.d>115&&t.d<1450);
  for(let length of [182,220,265,300,335,375,410,460,510,550,625,675,760,860,970,1080,1200,1330]){
   candidates.sort((a,b)=>Math.abs(a.d-length)-Math.abs(b.d-length));
   for(let {o,d} of candidates.slice(0,20)){
    if(clients.has(o.id)||Math.abs(d-length)>215)continue;
    const e=entrance(o);
    if(!e||e.score< -8)continue;
    let a={x:p.ax,z:p.az},b={x:e.ax,z:e.az},path=route(a,b,true);
    if(path.length<3||path.reduce((n,q,j)=>n+(j?dist(q,path[j-1]):0),0)>d*2.35)continue;
    clients.add(o.id);publicStops.push({...e,name:'',address:addr(o),dish:'',style:0,id:o.id,num:o.num});break
   }
  }
 }
 console.log('Verified delivery entrances: '+clients.size);
 const banners=canvas(2048,1024,(c,w,h)=>{
  for(let n=0;n<16;n++){
   c.save();c.translate((n%2)*1024,Math.floor(n/2)*128);
   const p=publicStops[n],style=p?.style||0;
   c.fillStyle=n===9?'#008d3a':['#2f6165','#942536','#2c3941'][style];c.fillRect(0,0,1024,128);
   c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fffbec';
   c.font='900 85px Arial';const s=n<9?p.name.toUpperCase():['FOODSTER','ЗАКАЗЫ','ПРОДУКТЫ','ПЕКАРНЯ','АПТЕКА','КОФЕ','МАГАЗИН'][n-9];
   const fit=Math.min(n===9?1.86:1.26,902/c.measureText(s).width);
   c.translate(512,69);c.scale(fit,1);
   c.fillText(s,0,0);c.restore();
  }
 });
 texture('brands',banners);
 const numbers=canvas(1024,2048,(c,w,h)=>{
  for(let j=0;j<publicStops.length;j++){
    const x=(j%8)*128,y=Math.floor(j/8)*48;
    c.fillStyle='#163a63';c.fillRect(x,y,128,48);
    c.strokeStyle='#e2eff7';c.lineWidth=1.6;c.strokeRect(x+4,y+3,120,42);
    c.textAlign='center';c.fillStyle='#f9ffff';c.font='bold 34px Arial';c.fillText(String(publicStops[j].num),x+64,y+37,111)
  }
  for(const [number,idx] of houseNumbers){
    const x=(idx%16)*64,y=960+Math.floor(idx/16)*24;
    c.fillStyle='#153969';c.fillRect(x,y,64,24);
    c.strokeStyle='#c1d9e9';c.lineWidth=1;c.strokeRect(x+1.5,y+1.5,61,21);
    c.fillStyle='#f9ffff';c.font='bold 19px Arial';c.textAlign='center';
    c.fillText(number,x+32,y+19,56);
  }
  console.log('House plates',houseNumbers.size);
 });
 texture('numbers',numbers);
}
const faceIndex=(p)=>{
 let pts=[];for(let j=0;j<p.length;j+=2)pts.push(new T.Vector2(p[j],p[j+1]));
 return T.ShapeUtils.triangulateShape(pts,[]).flat()
};
function polygon(o){
 b(o.kind);u(o.p.length/2);for(let n of o.p)f(n);
 let tris=faceIndex(o.p);u(tris.length);for(let q of tris)u(q)
}
function shape(o){
 if(o.r){u(0);pair(o);f(o.r);return}
 u(o.p.length/2);for(let n of o.p)f(n)
}
async function bakeSurvey(){
 i(810);
 for(let n of box)f(n);
 const width=901,rows=621;
 u(width);u(rows);
 for(let j=0;j<rows;j++)for(let k=0;k<width;k++)u(Math.round(post(k-430,j-340)*100));
 u(names.length);for(let name of names)str(name||'');
 i(nodes.size);let key=0;
 for(let pt of nodes.values()){pt.idx=key++;pair(pt)}
 i(roads.length);for(let r of roads){
   i(r.a.idx);i(r.b.idx);b(r.kind);b(r.lanes);u(r.n);f(r.w);f(r.offset)
 }
 const fixed=new Set(transforms.filter(p=>p.name.startsWith('center')).map(p=>+p.name.slice(6)));
 i(buildings.length);for(let o of buildings){
  polygon(o);i(o.id);b(density(o));u(o.year||0);b(fixed.has(o.id)?1:0);u(o.num?1+houseNumbers.get(o.num):0);
  const a=o.shop;
  if(a){
   b(1);const uv=signUV('s'+(a.name||namesByShop[a.type]||'Кафе'));
   f(uv[0]);f(uv[1]);f(uv[4]);f(uv[5])
  }else b(0)
 }
 i(areas.length);for(let o of areas)polygon(o);
 let extra=Array.from(walls.near(1000,500,2800)).filter(a=>!a.id&&!a.kind&&!a.area||!a.id&&a.kind===undefined);
 const deco=[...props.near(1000,500,2400)];
 u(extra.length);for(let p of extra)shape(p);
 u(deco.length);for(let p of deco)shape(p);
 const fixtures=raw.fixtures.filter(a=>a[0]>=0);
 i(fixtures.length);for(let [type,x,z,name] of fixtures){b(type);f(x*.1);f(z*.1);str(name||'')}
 const fences=[];
 for(let [kind,...p] of raw.fences)for(let j=2;j<p.length;j+=2){
   let a=p.slice(j-2,j+2).map(x=>x*.1);
   if(Math.hypot(a[0]-a[2],a[1]-a[3])<290)fences.push([kind,...a])
 }
 i(fences.length);for(let [kind,...p] of fences){b(kind);for(let x of p)f(x)}
 u(fixedTrees.length);for(let t of fixedTrees){pair(t);f(t.h);b(t.pop?1:0)}
 u(transforms.length);for(let t of transforms){str(t.name);pair(t);f(t.yaw)}
 b(cafes.length);u(publicStops.length);for(let s of publicStops){
  str(s.name);str(s.address);str(s.dish);b(s.style);i(s.id);pair(s);f(s.nx);f(s.nz)
 }
 for(let list of [places,districts]){
  b(list.length);for(let p of list){str(p.name);pair(p);f(p.range||12);let [x,z,yaw]=p.start||[p.x,p.z,p.yaw];f(x);f(z);f(yaw);let [a,d]=p.at||[p.x,p.z];f(a);f(d)}
 }
 console.log('Survey '+[nodes.size,roads.length,buildings.length,areas.length,extra.length,deco.length,fixtures.length,fences.length,publicStops.length].join(' / '));
 await flush('Survey');
}
window.bakeCity=async()=>{
 makeProps();stops();await bakeModels();await bakeSurvey();
};
