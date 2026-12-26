import {reliefMap,height,datum} from './terrain.js';
import {places,districts,roads,areas,buildings,roadIndex,grid,names,clamp,dist,TAU,box} from './geo.js';
export const $=id=>document.getElementById(id);
export const ico=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
export const meter=d=>d<999?Math.round(d)+' м':(d/1000).toFixed(1).replace('.',',')+' км';
export function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*10)%10)}
export const label=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function stroke(c,pts,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();for(let p of pts)c.lineTo(p.x,p.z);c.stroke()
}
function dot(c,x,z,r,bg,outline='#102032',thick=2){
 c.beginPath();c.arc(x,z,r,0,TAU);c.fillStyle=bg;c.fill();if(thick){c.lineWidth=thick;c.strokeStyle=outline;c.stroke()}
}
function arrow(c,x,y,angle,size){
 c.save();c.translate(x,y);c.rotate(-angle);c.beginPath();c.moveTo(0,-size);c.lineTo(size*.74,size*.77);c.lineTo(0,size*.48);c.lineTo(-size*.74,size*.77);c.closePath();c.lineWidth=4;c.strokeStyle='#142035';c.stroke();c.fillStyle='#56d8ff';c.fill();c.strokeStyle='#ffffff';c.lineWidth=1.6;c.stroke();c.restore()
}
const mini=$('mini').getContext('2d'),big=$('bigmap').getContext('2d',{alpha:false});
const accent='#ffda46';
let miniHash='',terrain;
// Static map tiles stay independent of the route, camera, pins and player.
// Bound both work per frame and memory. A tile has a bleed around all four edges.
const tiles=new Map(),edges=384,bleed=2,maxTiles=matchMedia('(pointer:coarse)').matches?30:64;
const labels=roads.filter(r=>r.kind<=3&&r.len>=36&&r.n).map(r=>({
  x:r.x,z:r.z,n:r.n,title:names[r.n].replace('улица ','ул. '),angle:Math.atan2(r.dz,r.dx)+(r.dx<0?Math.PI:0)
 }));
const canSnapshot=typeof OffscreenCanvas!=='undefined'&&typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
let queued=false,refresh,footprints;
function buildTile(i,j,scale,style) {
 const size=edges/scale,x=i*size,z=j*size,rx=x+size/2,rz=z+size/2;
 const pad=bleed/scale+12,L=x-pad,T=z-pad,R=x+size+pad,B=z+size+pad;
 const tile=canSnapshot?new OffscreenCanvas(edges+bleed*2,edges+bleed*2):document.createElement('canvas');
 if(!canSnapshot)tile.width=tile.height=edges+bleed*2;
 const c=tile.getContext('2d',{alpha:false,willReadFrequently:true});
 const mini=style===2,topo=style===1;
 c.fillStyle=mini?'#283344':'#1c2938';c.fillRect(0,0,tile.width,tile.height);
 c.setTransform(scale,0,0,scale,bleed-x*scale,bleed-z*scale);
 const poly=p=>{c.moveTo(p[0],p[1]);for(let q=2;q<p.length;q+=2)c.lineTo(p[q],p[q+1]);c.closePath()};
 if(!mini) {
  c.fillStyle='#253445';c.fillRect(box[0],box[1],box[2]-box[0],box[3]-box[1]);
  if(topo){
   terrain??=reliefMap();
   c.save();c.beginPath();c.rect(box[0],box[1],box[2]-box[0],box[3]-box[1]);c.clip();
   c.drawImage(terrain.c,terrain.x,terrain.z,terrain.w,terrain.h);c.restore();
   c.globalAlpha=.54
  }
  c.lineWidth=1/scale;c.strokeStyle='#ffffff08';c.beginPath();
  const grid=2**Math.ceil(Math.log2(52/scale));
  for(let n=Math.ceil(L/grid)*grid;n<=R;n+=grid){c.moveTo(n,T);c.lineTo(n,B)}
  for(let n=Math.ceil(T/grid)*grid;n<=B;n+=grid){c.moveTo(L,n);c.lineTo(R,n)}
  c.stroke()
 }
 for(let a of areas){
  if(a.R<L||a.L>R||a.B<T||a.T>B)continue;
  c.fillStyle=a.kind===1?'#26718a':a.kind===2?'#296353':'#355e58';c.beginPath();poly(a.p);c.fill()
 }
 if(scale>=.2){
  if(!footprints){
   footprints=grid(256);
   for(const a of buildings)footprints.add(a,a.L,a.T,a.R,a.B)
  }
  c.fillStyle=mini?'#435264':'#364658';let n=0;c.beginPath();
  for(let a of footprints.near(rx,rz,size/2+pad)){
   if(a.R<L||a.L>R||a.B<T||a.T>B||a.area*scale*scale<1)continue;
   poly(a.p);if(++n%32===0){c.fill();c.beginPath()}
  }
  c.fill()
 }
 const groups=[[],[],[],[]];c.lineCap='round';c.lineJoin='round';
 for(let r of size>3900?roads:roadIndex.near(rx,rz,size*.5+pad+48)){
  if((scale<.16&&r.walk)||r.x<L-44||r.x>R+44||r.z<T-44||r.z>B+44)continue;
  groups[r.walk?0:r.kind>5?1:r.kind>2?2:3].push(r)
 }
 for(let n=0;n<4;n++){
  c.strokeStyle=(mini?['#627680','#a2afbb','#c1ccd3','#e6e9e9']:['#465f6e','#677d91','#92a2b3','#c1cdd7'])[n];
  c.lineWidth=Math.max((mini?[1.2,3.8,5,7.8]:[.75,1,1.8,2.7])[n]/scale,[1.5,4.7,7,10][n]);
  c.beginPath();let count=0;
  for(let r of groups[n]){
   c.moveTo(r.a.x,r.a.z);c.lineTo(r.b.x,r.b.z);
   if(++count%80===0){c.stroke();c.beginPath()}
  }
  c.stroke()
 }
 return canSnapshot?tile.transferToImageBitmap():tile
}
function drawTiles(c,mx,my,w,h,pos,k,small,relief){
 const style=small?2:relief?1:0;
 const scale=small?1:Math.min(4,Math.max(.0625,2**Math.round(Math.log2(k*Math.min(devicePixelRatio,1.25)))));
 const size=edges/scale;
 let range=small?Math.hypot(w,h)*.5/k:0;
 let i0=Math.floor(Math.max(box[0],pos.x-(range||mx/k))/size),i1=Math.floor(Math.min(box[2],pos.x+(range||(w-mx)/k))/size);
 let j0=Math.floor(Math.max(box[1],pos.z-(range||my/k))/size),j1=Math.floor(Math.min(box[3],pos.z+(range||(h-my)/k))/size);
 let need=[],used=[],limit=performance.now()+6;
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const key=[style,scale,i,j].join('/'),x=i*size,z=j*size,p={key,i,j,x,z,d:(x+size*.5-pos.x)**2+(z+size*.5-pos.z)**2};
  let tile=tiles.get(key);
  if(tile){tiles.delete(key);tiles.set(key,tile);p.tile=tile;used.push(p)}
  else need.push(p)
 }
 need.sort((a,b)=>a.d-b.d);let missing=false;
 for(let p of need){
  if(!small&&performance.now()>limit&&used.length){missing=true;break}
  p.tile=buildTile(p.i,p.j,scale,style);tiles.set(p.key,p.tile);used.push(p)
 }
 for(const p of used){
  // Include a half-pixel of bleed to avoid seams at fractional zoom levels.
  let extra=.6/k;
  c.drawImage(p.tile,bleed-extra*scale,bleed-extra*scale,edges+extra*2*scale,edges+extra*2*scale,p.x-extra,p.z-extra,size+extra*2,size+extra*2)
 }
 while(tiles.size>Math.max(maxTiles,(i1-i0+1)*(j1-j0+1)+4)){
  const key=tiles.keys().next().value;
  tiles.get(key)?.close?.();tiles.delete(key)
 }
 if(missing)refresh?.()
}
function drawMap(c,w,h,pos,k,yaw,state,small=false){
 const {player,car,drive,path,goal,visited,selected,race}=state;
 let wards=!small&&state.wards,cafes=!small&&state.cafes;
 let pins=(state.job||race)&&!small?[]:cafes?state.venues:wards?districts:places;
 let mx=small?w*.5:innerWidth<=720?w*.5:w*.5+157,my=small?h*.5:innerWidth<=720?h*.33:h*.5;
 let radius=Math.hypot(w*.5+Math.abs(mx-w*.5),h*.5+Math.abs(my-h*.5))/k+120;
 const sin=Math.sin(yaw),cos=Math.cos(yaw);
 let toXY=(x,z)=>[mx+k*((x-pos.x)*cos-(z-pos.z)*sin),my+k*((z-pos.z)*cos+(x-pos.x)*sin)];
 c.fillStyle=small?'#283344':'#1c2938';c.fillRect(0,0,w,h);
 c.save();c.translate(mx,my);c.rotate(yaw);c.scale(k,k);c.translate(-pos.x,-pos.z);c.lineCap='round';c.lineJoin='round';
 drawTiles(c,mx,my,w,h,pos,k,small,state.relief);
 c.globalAlpha=1;
 if(!small&&state.spot?.polygon){
  const v=state.spot.polygon;
  c.beginPath();c.moveTo(v[0],v[1]);
  for(let n=2;n<v.length;n+=2)c.lineTo(v[n],v[n+1]);
  c.closePath();c.lineWidth=2/k;c.fillStyle='#ffcb4257';c.strokeStyle='#ffda46';c.fill();c.stroke()
 }
 const active=state.job?'#61f59d':accent;
 if(path.length>1){
  stroke(c,path,state.job?'#145032':'#564019',7/k);stroke(c,path,active,4.4/k)
 }
 c.restore();c.lineJoin='round';
 if(!small&&state.relief&&k<=.28){
  c.font='800 12px Manrope';c.textAlign='center';c.textBaseline='middle';
  let space=2**Math.ceil(Math.log2(85/k));
  for(let u=Math.max(box[0],Math.floor((pos.x-radius)/space)*space);u<Math.min(box[2],pos.x+radius);u+=space)
   for(let v=Math.max(box[1],Math.floor((pos.z-radius)/space)*space);v<Math.min(box[3],pos.z+radius);v+=space){
    let [x,y]=toXY(u,v);if(pins.some(p=>dist(p,{x:u,z:v})*k<90)||x<24||x>w-24||y<28||y>h-33||x>w-232&&y<278||x>w-266&&y>h-84||w>720&&x<355)continue;
    let s=Math.round(height(u,v)+datum)+' м';c.fillStyle='#fffcde';c.strokeStyle='#162b37bf';c.lineWidth=3.4;c.strokeText(s,x,y);c.fillText(s,x,y)
   }
 }
 if(!small&&k>.19){
  let used=[],seen=new Set;c.font='700 12px Manrope';c.textAlign='center';c.textBaseline='middle';
  const anchors=pins.map(p=>toXY(p.x,p.z));
  const inside=(x,y,p,d)=>{for(let a of p)if((x-a[0])**2+(y-a[1])**2<d*d)return true;return false};
  for(let r of labels){
   if(seen.has(r.n))continue;
   let x=mx+k*(r.x-pos.x),y=my+k*(r.z-pos.z);
   if(x<(w>720?332:51)||y<30||x>w-60||y>h-35||inside(x,y,used,148))continue;
   if(inside(x,y,anchors,86))continue;
   used.push([x,y]);seen.add(r.n);
   c.save();c.translate(x,y);c.rotate(r.angle);c.lineWidth=3.5;c.strokeStyle='#223345';c.fillStyle='#d5e0ef';
   c.strokeText(r.title,0,0);c.fillText(r.title,0,0);c.restore()
  }
 }
 c.font='800 14px Manrope';c.textBaseline='middle';c.textAlign='center';
 for(let i=pins.length-1;i>=0;i--){
  let p=pins[i],[x,y]=toXY(p.x,p.z);
  if(small){
   if(!race&&goal?.site!==i)dot(c,x,y,4.8,visited.includes(i)?'#6ae4b7':'#f8f6df');
  }else{
   let on=selected===i,done=!wards&&!cafes&&visited.includes(i),col=on?accent:cafes?'#8cffb8':done?'#5aeabe':'#fff';
   if(on)dot(c,x,y,24,'#ffde4733',accent,1.3);
   dot(c,x,y,on?16:13,col);c.fillStyle='#1b2b3e';c.fillText(i+1,x,y+.5);
   if(on||(cafes?k>.54:k>.53||i>2&&k>.11)){
    c.fillStyle=col;c.lineWidth=4;c.strokeStyle='#152437';c.strokeText(p.short,x,y-28);c.fillText(p.short,x,y-28)
   }
  }
 }
 if(goal&&(small||!(goal.site!==undefined&&!wards&&!cafes||goal.ward!==undefined&&wards||goal.venue!==undefined&&cafes))){
  let [x,y]=toXY(goal.x,goal.z);
  if(small){
   let d=Math.hypot(x-mx,y-my);if(d>w*.439){x=mx+(x-mx)*w*.439/d;y=my+(y-my)*w*.439/d}
  }
  dot(c,x,y,small?8:11,active,'#172436',2);dot(c,x,y,small?3:4,'#1d283b','',0)
 }
 if(!small&&state.spot){
  const point=state.spot;
  const [x,y]=toXY(point.x,point.z);
  dot(c,x,y,17,'#ffde4733',accent,1.3);
  dot(c,x,y,8,accent);dot(c,x,y,3,'#182635','',0);
  if(point.name){
   const line=point.name;
   c.font='800 14px Manrope';c.textAlign='center';c.textBaseline='middle';
   const width=Math.min(w-32,c.measureText(line).width+18);
   c.fillStyle='#132232e6';c.fillRect(x-width/2,y-54,width,28);
   c.fillStyle='#ffe292';c.fillText(line,x,y-40,width-10)
  }
 }
 if(!drive){
  let [x,y]=toXY(car.x,car.z);if(dist(player,car)*k>14){
   dot(c,x,y,9,'#70ccff');c.fillStyle='#152539';c.fillRect(x-5,y-3,10,6)
  }
 }
 let [x,y]=toXY(player.x,player.z);arrow(c,x,y,player.yaw-yaw,small?11.8:13.5);
 if(small){
  let n=$('north');n.style.left=(50+Math.sin(yaw)*47)+'%';n.style.top=(50-Math.cos(yaw)*47)+'%'
 }
}
export function radar(state,yaw){
 let k=1.07-clamp(Math.abs(state.car.speed)*.015,0,.54),p=state.player;
 let hash=[Math.floor(p.x),Math.floor(p.z),Math.floor(yaw*80),state.goal?.x,state.goal?.z,state.drive,Math.round(p.yaw*45),state.visited.length].join();
 if(hash===miniHash)return;miniHash=hash;mini.setTransform(2,0,0,2,0,0);drawMap(mini,220,220,p,k,yaw,state,true)
}
export function atlas(state,onPick){
 let pos={x:0,z:0},k=.45,w,h,pan=null;
 const coords=(x,y)=>({x:pos.x+(x-w*.5-(w<=720?0:157))/k,z:pos.z+(y-h*(w<=720?.33:.5))/k});
 function draw(){
  if(queued||$('atlas').hidden)return;
  queued=true;requestAnimationFrame(paint)
 }
 refresh=draw;
 function paint(){
  queued=false;
  if($('atlas').hidden)return;
  w=innerWidth;h=innerHeight;let pr=Math.min(1.5,devicePixelRatio,Math.sqrt(3000000/(w*h)));
  if(big.canvas.width!==Math.round(w*pr)||big.canvas.height!==Math.round(h*pr)){big.canvas.width=Math.round(w*pr);big.canvas.height=Math.round(h*pr)}
  big.setTransform(pr,0,0,pr,0,0);
  $('legend').hidden=!state.relief;$('terrainSwitch').classList.toggle('on',state.relief);$('terrainSwitch').setAttribute('aria-pressed',String(state.relief));
  drawMap(big,w,h,pos,k,0,state);
  let length=[10,20,50,100,200,500,1000,2000,5000].find(x=>x*k>=64);
  $('scale').textContent=meter(length);$('scale').style.width=(length*k)+'px'
 }
 function focus(p=state.player,zoom=.88){w=innerWidth;h=innerHeight;pos={x:p.x,z:p.z};k=clamp(zoom,.035,3);draw()}
 function zoom(factor,x,y){
  let before=x!==undefined?coords(x,y):null;k=clamp(k*factor,.035,3);if(before){let p=coords(x,y);pos.x+=before.x-p.x;pos.z+=before.z-p.z}draw()
 }
 const touches=new Map();
 function spread(){
  let [a,b]=touches.values();
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 function resetGesture(tap){
  if(touches.size>=2){let p=spread();pan={...p,origin:coords(p.x,p.y),k,pinch:true}}
  else if(touches.size===1)pan={...touches.values().next().value,px:pos.x,pz:pos.z,tap};
  else pan=null
 }
 big.canvas.style.touchAction='none';
 big.canvas.onpointerdown=e=>{
  big.canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});resetGesture(true)
 };
 big.canvas.onpointermove=e=>{
  if(!pan||!touches.has(e.pointerId))return;
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pan.pinch){
   let p=spread();k=clamp(pan.k*p.d/pan.d,.035,3);let v=coords(p.x,p.y);
   pos.x=clamp(pos.x+pan.origin.x-v.x,box[0],box[2]);pos.z=clamp(pos.z+pan.origin.z-v.z,box[1],box[3])
  }else{
   if(Math.hypot(pan.x-e.clientX,pan.y-e.clientY)>5)pan.tap=false;
   pos.x=clamp(pan.px+(pan.x-e.clientX)/k,box[0],box[2]);pos.z=clamp(pan.pz+(pan.y-e.clientY)/k,box[1],box[3])
  }
  draw()
 };
 big.canvas.onpointercancel=big.canvas.onlostpointercapture=e=>{if(touches.delete(e.pointerId))resetGesture(false)};
 big.canvas.onpointerup=e=>{
  if(!state.job&&!state.race&&pan?.tap&&Math.hypot(e.clientX-pan.x,e.clientY-pan.y)<6){
   let p=coords(e.clientX,e.clientY),idx=-1,d=24;
   (state.cafes?state.venues:state.wards?districts:places).forEach((v,i)=>{let l=dist(v,p)*k;if(l<d){d=l;idx=i}});
   if(idx>=0)onPick(idx);else onPick(-1,{x:clamp(p.x,box[0]+8,box[2]-8),z:clamp(p.z,box[1]+8,box[3]-8)})
  }
  touches.delete(e.pointerId);resetGesture(false)
 };
 big.canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.26:1/1.26,e.clientX,e.clientY)};
 window.addEventListener('resize',draw);return {draw,focus,zoom}
}
let lastKmh=-1;
export function speedo(kmh){
 let n=Math.round(Math.abs(kmh));if(n===lastKmh)return;lastKmh=n;
 $('speed').textContent=n;
 let c=$('speedArc').getContext('2d');c.setTransform(2,0,0,2,250,242);c.clearRect(-126,-122,252,222);
 let a=2.49,L=TAU+Math.PI-2*a;
 function arc(r,v,width,color){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.arc(0,0,r,a,a+L*v);c.stroke()
 }
 c.lineCap='round';arc(106,1,4.5,'#eeeeef68');arc(106,Math.max(.012,n/180),5,accent);
 for(let i=0;i<=54;i++){
  let t=a+L*i/54,x=Math.cos(t),y=Math.sin(t),major=i%6===0;
  let r=major?85:92;c.lineWidth=major?2.45:1.55;c.strokeStyle=i>47?'#ff7858':i*180/54<=n?accent:major?'#ffffff':'#ffffffad';
  c.beginPath();c.moveTo(r*x,r*y);c.lineTo(98*x,98*y);c.stroke();
  if(major){c.textAlign='center';c.textBaseline='middle';c.font='800 12px Manrope';c.fillStyle='#ffffffec';c.fillText(i*180/54,71*x,71*y)}
 }
 let t=a+L*Math.min(1,n/180);
 c.rotate(t);c.fillStyle=accent;c.beginPath();c.moveTo(81,0);c.lineTo(113,-4);c.lineTo(113,4);c.fill()
}
