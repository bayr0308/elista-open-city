import * as T from 'three';
import {height,grade,incline} from './terrain.js';
import {clamp,dist,mix,delta,penetration,nearRoad,box,spawn,places,TAU} from './geo.js';
import {Batch,clipRange} from './art.js';
import {makeCar} from './car.js';
import {makeRunner} from './runner.js';
import {makeCourier} from './courier.js';
export const colors=[['Жемчуг','#f5f2e9'],['Графит','#313844'],['Гранат','#b41621'],['Балтика','#1460a2'],['Кедр','#1b765c'],['Серебро','#a4abb8'],['Мёд','#e3a124']];
export const held=new Set();
export function controls(state,scene,camera,fx,toast){
 const car=state.car,foot=state.foot;
 const model=makeCar(colors[state.color][1]),civilian=makeRunner(),courier=makeCourier(0);
 const shadow=new Batch();shadow.shadow(0,0,.7,.57,.53);let shade=shadow.finish(false);
 const spot=new T.SpotLight(0xffefd1,175,48,.58,.52,1.3);
 spot.position.set(0,.72,-2.16);spot.target.position.set(0,-.7,-13.7);model.add(spot,spot.target);
 scene.add(model,civilian,courier,shade);
 let showcase=0,yaw=-.46,pitch=.082,drag=null,wait=0,hero=true,zoom=0,turn=0,slip=0,spin=0,bump=0,cool=0,roll=0,acc=0,steer=0,skid=false,brake=false,gas=0,walkX=0,walkZ=0,lastBoundary=-100,elapsed=0;
 const vec=new T.Vector3(),pose=new T.Vector3();
 function resetView(start=false){
  showcase=0;
  hero=start;yaw=start?-.46:state.player.yaw;pitch=start?.082:state.camera===3?.62:state.drive?.184:.17;wait=0;drag=null
 }
 function jump(){if(!state.drive&&foot.y<=0){foot.v=5.65;foot.y=.015;fx.ping(86,.055,.12,'triangle',43)}}
 function warp(p,intro=false,landmark=0){
  Object.assign(car,{x:p.x,z:p.z,yaw:p.yaw,speed:0});turn=slip=steer=acc=roll=gas=0;brake=skid=false;
  state.drive=true;state.player=car;state.camera=0;held.clear();zoom=0;resetView(intro);showcase=landmark;
 }
 function interact(){
  if(state.race){toast('Заверши заезд или выйди из него в меню');return}
  if(state.drive){
   if(Math.abs(car.speed)>1.1){toast('Сначала останови машину');return}
   let s=Math.sin(car.yaw),c=Math.cos(car.yaw),safe=null;
   let side=state.job&&(state.goal.x-car.x)*c-(state.goal.z-car.z)*s>0?1:-1;
   for(let [u,v] of [[side*1.95,-.23],[-side*1.95,-.23],[-1.88,1.6],[1.88,1.6],[0,2.95],[0,-3.22],[-2.65,0],[2.65,0]]){
    let x=car.x+c*u+s*v,z=car.z-s*u+c*v;
    if(!penetration(x,z,.44,true)){safe={x,z};break}
   }
   if(!safe){toast('Нет места для выхода. Отъедь от стены');return}
   car.speed=0;slip=0;steer=0;walkX=walkZ=0;
   Object.assign(foot,safe,{y:0,v:0,yaw:hero&&!showcase?-.52:yaw,speed:0});
   state.drive=false;state.player=foot;state.camera=0;hero=false;pitch=.122;wait=0;
   if(state.job&&dist(foot,state.goal)<12){
    let look=Math.atan2(foot.x-state.goal.x,foot.z-state.goal.z);
    yaw=look+.245;foot.yaw=look;pitch=.16
   }
  }else{
   if(dist(car,foot)>4.4){toast('Подойди к машине или нажми R, чтобы вернуть её');return}
   state.drive=true;state.player=car;resetView();state.camera=0
  }
  fx.ping(121,.17,.26,'triangle',41)
 }
 function recover(){
  if(!state.drive&&dist(car,foot)<6){interact();return}
  let p=state.player,r=nearRoad(p.x,p.z,false,150,v=>v.w>=5.4&&v.kind!==7);
  if(!r)r=nearRoad(p.x,p.z,false,600);
  if(r){
   let a=Math.atan2(-r.r.dx,-r.r.dz);
   if(Math.abs(delta(car.yaw,a))>Math.PI*.5)a+=Math.PI;
   if(!penetration(r.x,r.z,1.2)){warp({x:r.x,z:r.z,yaw:a});toast('Приора на ближайшей дороге','car');return}
  }
  warp(spawn,true);toast('Снова на площади Ленина','car')
 }
 function changeCamera(aerial=false){
  state.camera=aerial?(state.camera===3?0:3):state.camera===3?0:!state.drive&&state.camera===1?3:state.camera+1;
  resetView();toast([state.drive?'Камера за машиной':'Камера за спиной','Дальний вид','Вид с капота','Панорама города'][state.camera],'camera')
 }
 function hit(p,r,offset){
  let x=p.x-Math.sin(p.yaw)*offset,z=p.z-Math.cos(p.yaw)*offset;
  let h=penetration(x,z,r,true);
  if(!h)return;
  p.x+=h.depth*h.x;p.z+=h.depth*h.z;
  if(state.drive){
   let impact=-(Math.sin(car.yaw)*h.x+Math.cos(car.yaw)*h.z);
   if(car.speed*impact<0){
    if(Math.abs(car.speed*impact)>3&&cool<=0){bump=.12;cool=.45;fx.ping(80,.4,.32,'triangle',23)}
    car.speed*=1-Math.min(1.09,1.25*impact*impact+.032);slip*=.18
   }
  }
 }
 function update(dt,block){
  elapsed+=dt;cool-=dt;wait-=dt;bump=Math.max(0,bump-dt);
  const input=(k,m)=>!block&&(held.has(k)||held.has(m))?1:0;
  let up=input('KeyW','ArrowUp')-input('KeyS','ArrowDown'),left=input('KeyA','ArrowLeft')-input('KeyD','ArrowRight'),space=input('Space'),shift=input('ShiftLeft','ShiftRight');
  let steps=Math.ceil(dt*100),step=dt/steps;
  if(state.drive){
   if(up||left||space)hero=false;
   let ground=nearRoad(car.x,car.z,true),offRoad=(!ground||ground.d>ground.r.w*.5+1.6)&&!(Math.abs(car.x)<53&&Math.abs(car.z)<90);
   let speed=car.speed,slope=grade(car.x,car.z,car.yaw,2.1);
   for(let j=0;j<steps;j++){
    let v=car.speed,a=Math.abs(v),dir=Math.sign(v);
    brake=!!space||up*v<-.1;gas=up;
    let accel=up*(up*v<0?13.5:up>0?7.35*Math.max(.09,1-(a/49)**1.5):5.5);
    if(space)accel=0;
    let dragForce=(space?11.2:!up?1.87:.32)+a*a*.00092+(offRoad?.19*a+.48:0);
    if(!space&&(Math.abs(v)>1||up))accel-=9.81*slope;
    v+=accel*step;
    v=Math.sign(v)*Math.max(0,Math.abs(v)-step*dragForce);
    v=clamp(v,-12.5,49);if(Math.abs(v)<.018&&!up)v=0;
    steer=mix(steer,left,1-Math.exp(-step*(left?6.3:9.6)));
    let angle=.53/(1+.075*a+.00285*a*a)*steer;
    let yawRate=clamp(Math.tan(angle)*v/2.5,-1.45,1.45)*(space?1.58:1);
    turn=mix(turn,yawRate,1-Math.exp(-step*11));
    car.yaw+=turn*step;
    slip=mix(slip,-turn*v*(space?.46:.061),1-Math.exp(-step*(space?4.6:8)));
    skid=(space&&a>3)||Math.abs(slip)>4;
    car.x-=(Math.sin(car.yaw)*v+Math.cos(car.yaw)*slip)*step;
    car.z-=(Math.cos(car.yaw)*v-Math.sin(car.yaw)*slip)*step;
    car.speed=v;spin+=v*step/.297;
    hit(car,.93,1.19);hit(car,.93,-1.19);hit(car,.91,0)
   }
   acc=mix(acc,clamp((car.speed-speed)/Math.max(.001,dt),-12,9),1-Math.exp(-dt*7));
   roll=mix(roll,clamp(-turn*car.speed*.0023,-.056,.056),1-Math.exp(-dt*6))
  }else{
   gas=0;skid=brake=false;acc=roll=0;
   let rate=shift||state.touch?7.5:4.05,r=rate/Math.max(1,Math.hypot(up,left));
   let dx=(-Math.sin(yaw)*up-Math.cos(yaw)*left)*r,dz=(-Math.cos(yaw)*up+Math.sin(yaw)*left)*r;
   let f=1-Math.exp(-dt*14);
   walkX=mix(walkX,dx,f);walkZ=mix(walkZ,dz,f);
   foot.speed=Math.hypot(walkX,walkZ);
   if(foot.speed>.22)foot.yaw+=delta(foot.yaw,Math.atan2(-walkX,-walkZ))*f;
   for(let j=0;j<steps;j++){
    foot.x+=walkX*step;foot.z+=walkZ*step;foot.v-=15*step;foot.y=Math.max(0,foot.y+foot.v*step);
    if(!foot.y)foot.v=0;
    hit(foot,.355,0);
    if(foot.y<1.38){
     for(let v of [-1.23,0,1.23]){
      let x=foot.x-car.x+Math.sin(car.yaw)*v,z=foot.z-car.z+Math.cos(car.yaw)*v,d=Math.hypot(x,z);
      if(d<1.24&&d>.001){foot.x+=x*(1.24/d-1);foot.z+=z*(1.24/d-1)}
     }
    }
   }
  }
  let p=state.player,x=clamp(p.x,box[0]+4,box[2]-4),z=clamp(p.z,box[1]+4,box[3]-4);
  if(p.x!==x||p.z!==z){p.x=x;p.z=z;car.speed=0;if(elapsed-lastBoundary>5){toast('Граница игровой карты. Нажми R для возврата');lastBoundary=elapsed}}
  fx.update(dt,state.sound,state.drive,p.speed,!!gas&&!brake,skid,foot.y>.02);
  const [tilt,bank]=incline(car.x,car.z,car.yaw);
  model.position.set(car.x,height(car.x,car.z)-.019,car.z);model.rotation.set(tilt+acc*.00155,car.yaw,roll+bank,'YXZ');
  model.userData.drive(spin,steer*.42,brake,state.lights);
  spot.intensity=state.lights?(state.time===2?390:205):0;
  const runner=state.job?.collected?courier:civilian;
  civilian.visible=courier.visible=false;
  runner.visible=shade.visible=!state.drive;
  if(runner.visible){
   let ground=height(foot.x,foot.z);
   runner.position.set(foot.x,ground+foot.y-.035,foot.z);shade.position.set(foot.x,ground+.006,foot.z);
   let [ty,rz]=incline(foot.x,foot.z,0);shade.rotation.set(ty,0,rz,'YXZ');runner.rotation.y=foot.yaw;
   runner.userData.step(dt,foot.speed,foot.y>0)
  }
  let hood=state.drive&&state.camera===2;
  const panorama=state.camera===3;
  if(!hero&&!panorama&&state.drive&&!drag&&(wait<0||hood)){
   yaw+=delta(yaw,car.yaw)*(hood?1:1-Math.exp(-dt*(Math.abs(car.speed)>1?4.7:3.35)));
   pitch=mix(pitch,hood?.058:state.camera===1?.258:.184,1-Math.exp(-dt*3.4))
  }
  let portrait=innerWidth<innerHeight,vel=clamp(Math.abs(car.speed)/40,0,1);
  if(hero){yaw=showcase?[0,1.68,.13,.112,-.11][showcase]:portrait?-.71:-.46;pitch=showcase?[0,.037,.082,.012,.035][showcase]:portrait?.07:.082}
  let d=state.drive?(hero?(portrait?11.2:6.9):state.camera===1?10.3:7.45+vel*.82):(state.camera?6.9:4.2);
  let y=state.drive?(hero?(portrait?2.94:2.16):state.camera===1?4.9:3.21+vel*.42):(state.camera?3.7:2.26)+foot.y*.64;
  if(hero&&showcase){d=portrait?9:7.7;y=2.68}
  let off=state.drive?pitch-(hero?pitch:state.camera===1?.258:.184):pitch-.16;
  y=Math.max(.56,y+d*Math.sin(off)*.89);
  d*=Math.cos(off);
  let r=1+zoom;d*=r;y=1.1+(y-1.1)*r;
  let fov=state.drive?(hero?(showcase?58:52):58+vel*9):59;
  if(hood){d=-.77;y=1.285;fov=74;yaw=car.yaw;pitch=.061}
  if(panorama){
   pitch=clamp(pitch,.29,1.33);
   d=96*r*Math.cos(pitch);y=96*r*Math.sin(pitch)+1;
   fov=59
  }
  if(portrait)fov+=11;
  camera.fov=fov;camera.updateProjectionMatrix();
  clipRange.value=panorama?3:hood?.14:Math.max(.1,d-(state.drive?1.14:.45));
  vec.set(p.x+Math.sin(yaw)*d,Math.max(.4,y)+bump*Math.sin(elapsed*100),p.z+Math.cos(yaw)*d);
  let ag=panorama?0:grade(p.x,p.z,yaw,hood?1.4:5);
  vec.y+=height(p.x,p.z)-ag*d;
  vec.y=Math.max(vec.y,height(vec.x,vec.z)+.42);
  camera.position.copy(vec);camera.rotation.set(-pitch+Math.atan(ag),yaw,hood?bank:-roll*.28,'YXZ');camera.updateMatrixWorld()
 }
 function pointerStart(e){if(state.drive&&state.camera===2)return;drag=[e.pointerId,e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId)}
 function pointerMove(e){
  if(!drag||drag[0]!==e.pointerId)return;let dx=e.clientX-drag[1],dy=e.clientY-drag[2];
  if(Math.abs(dx)+Math.abs(dy)<.2)return;
  hero=false;yaw-=dx*.006;pitch=state.camera===3?clamp(pitch+dy*.004,.29,1.33):clamp(pitch+dy*.004,-.11,.79);drag[1]=e.clientX;drag[2]=e.clientY;wait=2.3
 }
 function pointerEnd(){drag=null}
 return {warp,interact,jump,update,changeCamera,recover,pointerStart,pointerMove,pointerEnd,
  get yaw(){return yaw},get brake(){return brake},get skid(){return skid},get intro(){return hero},
  paint:()=>model.userData.paint(colors[state.color][1]),zoom:v=>zoom=clamp(zoom+v*.001,-.21,.68)}
}
