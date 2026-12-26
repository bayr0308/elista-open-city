import {places,roads,areas,buildings,roadIndex,buildIndex,names,clamp,dist,TAU,box} from './geo.js';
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
const mini=$('mini').getContext('2d'),big=$('bigmap').getContext('2d');
const accent='#ffda46';
let miniHash='';
function drawMap(c,w,h,pos,k,yaw,state,small=false){
 const {player,car,drive,path,goal,visited,selected,race}=state;
 let mx=small?w*.5:innerWidth<=720?w*.5:w*.5+157,my=small?h*.5:innerWidth<=720?h*.33:h*.5;
 let radius=Math.hypot(w*.5+Math.abs(mx-w*.5),h*.5+Math.abs(my-h*.5))/k+120;
 let list=radius>1200?roads:roadIndex.near(pos.x,pos.z,radius);
 let toXY=(x,z)=>[mx+k*((x-pos.x)*Math.cos(yaw)-(z-pos.z)*Math.sin(yaw)),my+k*((z-pos.z)*Math.cos(yaw)+(x-pos.x)*Math.sin(yaw))];
 c.fillStyle=small?'#283344':'#1c2938';c.fillRect(0,0,w,h);
 c.save();c.translate(mx,my);c.rotate(yaw);c.scale(k,k);c.translate(-pos.x,-pos.z);c.lineCap='round';c.lineJoin='round';
 const poly=p=>{c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath()};
 if(!small){
  c.fillStyle='#253445';c.fillRect(box[0],box[1],box[2]-box[0],box[3]-box[1]);
  c.lineWidth=1/k;c.strokeStyle='#ffffff08';c.beginPath();
  let grid=2**Math.ceil(Math.log2(52/k));
  for(let n=-10000;n<=10000;n+=grid){c.moveTo(-10000,n);c.lineTo(10000,n);c.moveTo(n,-10000);c.lineTo(n,10000)}
  c.stroke()
 }
 for(let a of areas){
  if(a.R<pos.x-radius||a.L>pos.x+radius||a.B<pos.z-radius||a.T>pos.z+radius)continue;
  c.fillStyle=a.kind===1?'#26718a':a.kind===2?'#296353':'#355e58';c.beginPath();poly(a.p);c.fill()
 }
 if(k>.14){
  c.fillStyle=small?'#435264':'#364658';c.beginPath();
  for(let a of (radius>1700?buildings:buildIndex.near(pos.x,pos.z,radius)))poly(a.p);c.fill()
 }
 for(let n=0;n<4;n++){
  if(k<.16&&n===0)continue;
  c.beginPath();
  for(let r of list){
   if((r.walk?0:r.kind>5?1:r.kind>2?2:3)!==n)continue;
   c.moveTo(r.a.x,r.a.z);c.lineTo(r.b.x,r.b.z)
  }
  c.strokeStyle=(small?['#627680','#a2afbb','#c1ccd3','#e6e9e9']:['#465f6e','#677d91','#92a2b3','#c1cdd7'])[n];
  c.lineWidth=Math.max((small?[1.2,3.8,5,7.8]:[.75,1,1.8,2.7])[n]/k,[1.5,4.7,7,10][n]);c.stroke()
 }
 if(path.length>1){
  stroke(c,path,'#564019',7/k);stroke(c,path,accent,4.4/k)
 }
 c.restore();c.lineJoin='round';
 if(!small&&k>.19){
  let used=[],seen=new Set;c.font='700 12px Manrope';c.textAlign='center';c.textBaseline='middle';
  for(let r of list){
   if(r.kind>3||r.len<36||!r.n||seen.has(r.n))continue;
   let [x,y]=toXY(r.x,r.z);if(x<70||y<30||x>w-60||y>h-35||used.some(p=>Math.hypot(x-p[0],y-p[1])<148))continue;
   if(places.some(p=>{let [a,b]=toXY(p.x,p.z);return Math.hypot(x-a,y-b)<86}))continue;
   used.push([x,y]);seen.add(r.n);
   c.save();c.translate(x,y);let a=Math.atan2(r.dz,r.dx);if(Math.cos(a)<0)a+=Math.PI;
   c.rotate(a);c.lineWidth=3.5;c.strokeStyle='#223345';c.fillStyle='#d5e0ef';
   let text=names[r.n].replace('улица ','ул. ');c.strokeText(text,0,0);c.fillText(text,0,0);c.restore()
  }
 }
 c.font='800 14px Manrope';c.textBaseline='middle';c.textAlign='center';
 for(let i=places.length-1;i>=0;i--){
  let p=places[i],[x,y]=toXY(p.x,p.z);
  if(small){
   if(!race&&goal?.site!==i)dot(c,x,y,4.8,visited.includes(i)?'#6ae4b7':'#f8f6df');
  }else{
   let on=selected===i,done=visited.includes(i),col=on?accent:done?'#5aeabe':'#fff';
   if(on)dot(c,x,y,24,'#ffde4733',accent,1.3);
   dot(c,x,y,on?16:13,col);c.fillStyle='#1b2b3e';c.fillText(i+1,x,y+.5);
   if(k>.53||on||i>2&&k>.11){
    c.fillStyle=col;c.lineWidth=4;c.strokeStyle='#152437';c.strokeText(p.short,x,y-28);c.fillText(p.short,x,y-28)
   }
  }
 }
 if(goal&&(small||goal.site===undefined)){
  let [x,y]=toXY(goal.x,goal.z);
  if(small){
   let d=Math.hypot(x-mx,y-my);if(d>w*.439){x=mx+(x-mx)*w*.439/d;y=my+(y-my)*w*.439/d}
  }
  dot(c,x,y,small?8:11,accent,'#172436',2);dot(c,x,y,small?3:4,'#1d283b','',0)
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
  if($('atlas').hidden)return;
  w=innerWidth;h=innerHeight;let pr=Math.min(2,devicePixelRatio);
  if(big.canvas.width!==Math.round(w*pr)||big.canvas.height!==Math.round(h*pr)){big.canvas.width=Math.round(w*pr);big.canvas.height=Math.round(h*pr)}
  big.setTransform(pr,0,0,pr,0,0);
  drawMap(big,w,h,pos,k,0,state);
  let length=[10,20,50,100,200,500,1000,2000,5000].find(x=>x*k>=64);
  $('scale').textContent=meter(length);$('scale').style.width=(length*k)+'px'
 }
 function focus(p=state.player,zoom=.88){pos={x:p.x,z:p.z};k=clamp(zoom,.035,3);draw()}
 function zoom(factor,x,y){
  let before=x!==undefined?coords(x,y):null;k=clamp(k*factor,.035,3);if(before){let p=coords(x,y);pos.x+=before.x-p.x;pos.z+=before.z-p.z}draw()
 }
 big.canvas.onpointerdown=e=>{big.canvas.setPointerCapture(e.pointerId);pan=[e.clientX,e.clientY,pos.x,pos.z]};
 big.canvas.onpointermove=e=>{if(!pan)return;pos.x=clamp(pan[2]+(pan[0]-e.clientX)/k,box[0],box[2]);pos.z=clamp(pan[3]+(pan[1]-e.clientY)/k,box[1],box[3]);draw()};
 big.canvas.onpointercancel=()=>pan=null;
 big.canvas.onpointerup=e=>{
  if(pan&&Math.hypot(e.clientX-pan[0],e.clientY-pan[1])<6){
   let p=coords(e.clientX,e.clientY),idx=-1,d=24;
   places.forEach((v,i)=>{let l=dist(v,p)*k;if(l<d){d=l;idx=i}});
   if(idx>=0)onPick(idx);else onPick(-1,{x:clamp(p.x,box[0]+8,box[2]-8),z:clamp(p.z,box[1]+8,box[3]-8)})
  }
  pan=null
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
