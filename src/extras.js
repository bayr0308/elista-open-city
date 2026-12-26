import * as T from 'three';
import {height,incline} from './terrain.js';
import {dist,places,roadName} from './geo.js';
export function guidance(scene){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-.98,0,.62,0,0,-.32,.98,0,.62,.98,0,.02,0,0,-.95,-.98,0,.02],3));
 g.setIndex([0,1,5,1,4,5,1,2,3,1,3,4]);
 const material=new T.MeshBasicMaterial({color:0xffdc47,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2});
 const arrows=new T.InstancedMesh(g,material,12),o=new T.Object3D();
 arrows.frustumCulled=false;arrows.renderOrder=2;arrows.count=0;scene.add(arrows);
 return {arrows,update(state){
  arrows.count=0;material.color.setHex(state.job?0x4fea89:0xffdc47);
  if(!state.goal||state.race||dist(state.player,state.goal)<67)return;
  let points=state.path,step=state.drive?13:7,next=step*.8;
  o.scale.setScalar(state.drive?1:.6);
  for(let i=1;i<points.length&&arrows.count<12;i++){
   let p=points[i-1],q=points[i],len=dist(p,q);if(len<.08)continue;
   o.rotation.y=Math.atan2(p.x-q.x,p.z-q.z);
   while(next<len&&arrows.count<12){
    let t=next/len;o.position.set(p.x+(q.x-p.x)*t,0,p.z+(q.z-p.z)*t);const {x,z}=o.position;o.position.y=height(x,z)+.041;let [ti,ba]=incline(x,z,o.rotation.y);o.rotation.set(ti,o.rotation.y,ba,'YXZ');o.updateMatrix();
    arrows.setMatrixAt(arrows.count++,o.matrix);next+=step
   }
   next-=len
  }
  arrows.instanceMatrix.needsUpdate=true
 }}
}
export function postcard(renderer,scene,camera,player,hide){
 let canvas=document.createElement('canvas'),src=renderer.domElement;
 let visible=hide.map(s=>s.visible);
 hide.forEach(s=>s.visible=false);renderer.render(scene,camera);
 canvas.width=src.width;canvas.height=src.height;
 let c=canvas.getContext('2d');c.drawImage(src,0,0);
 hide.forEach((s,i)=>s.visible=visible[i]);
 let w=canvas.width,h=canvas.height,unit=Math.min(w/900,h/590),pad=unit*27;
 let name=places.find(a=>dist(a,player)<(a.id==='temple'?155:65))?.name||roadName(player);
 let grad=c.createLinearGradient(0,h-156*unit,0,h);grad.addColorStop(0,'#00000000');grad.addColorStop(1,'#051326c9');c.fillStyle=grad;c.fillRect(0,0,w,h);
 c.fillStyle='#ffda47';c.font='700 '+(unit*36)+'px Oswald';c.fillText('ЭЛИСТА  08',pad,h-pad-unit*27);
 c.fillStyle='#fff';c.font='800 '+(unit*17)+'px Manrope';c.fillText(name,pad,h-pad);
 c.textAlign='right';c.font='600 '+(unit*11)+'px Manrope';c.fillStyle='#e2e8ef';c.fillText('© OpenStreetMap contributors',w-pad,h-pad);
 canvas.toBlob(blob=>{
  if(!blob)return;
  let a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download='Элиста — '+name.replace(/[<>:"/\\|?*]/g,' ') +'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)
 },'image/png')
}
