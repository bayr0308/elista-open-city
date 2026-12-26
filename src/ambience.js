import * as T from 'three';
import {height,incline} from './terrain.js';
import {random,roadIndex,clamp,dist,delta,penetration,places,TAU} from './geo.js';
import {Batch} from './art.js';
import {makeRunner} from './runner.js';
import {makeCourier,makeCyclist} from './courier.js';
export function soundFX(){
 let ac,master,engine,low,high,tire,wind,beat=0;
 function tone(hz,vol,type='sine',bus=master){
  let o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.value=hz;v.gain.value=vol;o.connect(v);v.connect(bus);o.start();return {o,v}
 }
 function unlock(){
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  if(!window.AudioContext)return;
  ac=new AudioContext();master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
  let filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=435;filter.Q.value=.7;
  engine=ac.createGain();engine.connect(filter);filter.connect(master);
  low=tone(40,.52,'sawtooth',engine);high=tone(80,.24,'triangle',engine);
  function hiss(freq){
   let source=ac.createBufferSource(),buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=buf.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   let f=ac.createBiquadFilter(),v=ac.createGain();v.gain.value=0;f.type='bandpass';f.frequency.value=freq;source.buffer=buf;source.loop=true;source.connect(f);f.connect(v);v.connect(master);source.start();return v
  }
  wind=hiss(430);tire=hiss(1950)
 }
 function ping(hz=730,vol=.09,d=.22,type='sine',end=hz){
  if(!ac)return;
  let {o,v}=tone(hz,vol,type);v.gain.setTargetAtTime(.0001,ac.currentTime+.012,d*.22);o.frequency.exponentialRampToValueAtTime(end,ac.currentTime+d);
  o.stop(ac.currentTime+d+.05);o.onended=()=>{o.disconnect();v.disconnect()}
 }
 function horn(){ping(367,.085,.38,'sawtooth',354);ping(448,.056,.38,'square',434)}
 function update(dt,on,drive,speed,throttle,skid,airborne){
  if(!ac)return;let now=ac.currentTime,a=Math.abs(speed);
  master.gain.setTargetAtTime(on?.66:0,now,.038);
  let gear=Math.max(1,Math.min(5,Math.floor(a/9.6)+1)),hz=30+(a/gear)*10.15+(throttle?13:0)+Math.sin(now*18)*.9;
  low.o.frequency.setTargetAtTime(hz,now,.067);high.o.frequency.setTargetAtTime(hz*2.013,now,.056);
  engine.gain.setTargetAtTime(drive?(throttle?.32:.12):0,now,.079);
  tire.gain.setTargetAtTime(skid?.18:0,now,.04);
  wind.gain.setTargetAtTime(.018+(drive?a*.009:0),now,.16);
  if(!drive&&!airborne&&a>.6){
   beat-=dt;if(beat<=0){beat=.44-.033*a;ping(124,.11,.14,'triangle',56)}
  }
 }
 return {unlock,update,ping,horn,silence:()=>{if(ac)master.gain.setTargetAtTime(0,ac.currentTime,.03)}}
}
function littleCar(col){
 let m=new Batch(),black=0x1e2330;
 m.box(0,.61,0,1.8,.74,4.23,col,0,'flat',true);
 m.box(0,.78,-1.58,1.76,.36,1.16,col);
 m.box(0,.79,1.69,1.76,.33,.79,col);
 m.box(0,1.39,.14,1.5,.1,1.96,col);
 let p=[[-.88,.97,-1.41],[.88,.97,-1.41],[.88,.97,1.53],[-.88,.97,1.53]],q=[[-.75,1.37,-.84],[.75,1.37,-.84],[.75,1.37,1.12],[-.75,1.37,1.12]];
 for(let j=0;j<4;j++){let i=(j+1)%4;m.poly('flat',[p[j],q[j],q[i],p[i]],0x243b51,null,false,[.13,.21,.31])}
 for(let s of [-1,1]){
  m.box(0,.38,s*2.12,1.75,.12,.1,black);
  m.box(0,.58,s*2.125,.48,.116,.03,white);
  m.box(.64*s,.78,-2.129,.44,.17,.03,0xffedc4,0,'lit');
  m.box(.64*s,.76,2.129,.44,.23,.03,0xda1820,0,'lit');
  m.box(s*.852,1,.08,.08,.66,.08,black);
  for(let z of [-1.34,1.34]){
   for(let l=0;l<2;l++){
    let p=[],r=l?.183:.336;
    for(let i=0;i<12;i++){
     let a=s*TAU*i/12;
     p.push([s*(l?.941:.938),.325+r*Math.cos(a),z+r*Math.sin(a)])
    }
    m.poly('flat',p,l?0xb7bdc0:0x151720)
   }
  }
 }
 m.shadow(0,0,1.72,3.8,.91);return m.finish()
}
const white=0xeeeae1;
export function life(scene){
 const rng=random(3747),actors=[];
 const paints=[0x912921,0xbec5ce,0x354359,0xe9e9ee,0x2e4140,0x5d6377,0xbdb7a1,0x1a232f];
 for(let i=0;i<27;i++){
  let courier=i>=22,bike=courier&&i%2===0,walk=i<12||courier;
  let obj=courier?(bike?makeCyclist(1+i%3):makeCourier(1+i%3)):walk?makeRunner(1+i%6):littleCar(paints[i%paints.length]);
  if(walk){let s=new Batch();s.shadow(0,0,.68,bike?1.32:.53,.42);obj.add(s.finish(false))}
  scene.add(obj);obj.visible=false;
  actors.push({walk,bike,courier,obj,speed:bike?3.7+rng()*.85:courier?1.54+rng()*.31:walk?.87+rng()*.57:7.7+rng()*6,r:null,yaw:0,retry:0})
 }
 let near=[],last={x:1e6,z:0},timer=0;
 function reset(o,p){
  o.obj.visible=false;o.r=null;
  for(let i=0;i<24;i++){
   let list=o.walk?near[0]:near[1],r=list[Math.floor(rng()*list.length)];
   if(!r)break;if(o.bike&&r.kind===11)continue;
   let t=rng()*r.len,sign=rng()<.5?1:-1;
   let x=r.a.x+r.dx*t,z=r.a.z+r.dz*t,d=Math.hypot(x-p.x,z-p.z);
   if(d<(timer<.5?14:o.walk?52:85)||d>(o.walk?112:206)||penetration(x,z,1)||actors.some(a=>a.r&&Math.hypot(a.obj.position.x-x,a.obj.position.z-z)<(o.walk?4:14)))continue;
   o.r=r;o.t=t;o.sign=sign;o.yaw=Math.atan2(-r.dx*sign,-r.dz*sign);
   o.obj.visible=true;return
  }
  o.retry=1.5
 }
 function update(dt,p,race,level){
  timer+=dt;
  if(dist(last,p)>33){last={x:p.x,z:p.z};let l=[...roadIndex.near(p.x,p.z,210)];near=[l.filter(r=>r.walk&&r.len>8),l.filter(r=>r.kind<=4&&r.len>16)]}
  for(let i=0;i<actors.length;i++){
   let o=actors[i],obj=o.obj;
   if((race&&!o.walk)||(level===0&&i%2)){obj.visible=false;o.r=null;continue}
   if(!o.r||dist(obj.position,p)>(o.walk?133:235)){
    if((o.retry-=dt)>0)continue;reset(o,p);if(!o.r)continue
   }
   let r=o.r,speed=o.speed,carNear=!o.walk&&dist(o.obj.position,p)<7;
   if(carNear){
    let u=p.x-obj.position.x,v=p.z-obj.position.z;
    if((u*r.dx+v*r.dz)*o.sign>0&&Math.abs(u*r.dz-v*r.dx)<1.8)speed=0
   }
   o.t+=o.sign*speed*dt;
   if(o.t<0||o.t>r.len){
    let end=o.sign===1?r.b:r.a,best=null,val=-5;
    for(let [n,e] of end.links){
     if(e===r||o.bike&&e.kind===11||e.walk!==o.walk||!e.walk&&e.kind>=5)continue;
     let side=e.a===end?1:-1,d=(r.dx*e.dx+r.dz*e.dz)*o.sign*side+rng()*.37;
     if(d>val){val=d;best=e}
    }
    if(!best){o.sign*=-1;o.t=clamp(o.t,0,r.len)}
    else {o.r=r=best;o.sign=end===r.a?1:-1;o.t=o.sign===1?0:r.len}
   }
   let off=o.sign*(o.walk?.31:Math.min(r.w*.25,3.3));
   let x=r.a.x+r.dx*o.t-r.dz*off,z=r.a.z+r.dz*o.t+r.dx*off;
   if(o.walk&&(penetration(x,z,.2)||dist({x,z},p)<1.23)){o.sign*=-1;o.t=clamp(o.t+o.sign*.42,0,r.len);continue}
   obj.position.set(x,height(x,z)-(o.walk?.047:.018),z);let a=Math.atan2(-r.dx*o.sign,-r.dz*o.sign);o.yaw+=delta(o.yaw,a)*Math.min(1,dt*11);obj.rotation.y=o.yaw;if(!o.walk||o.bike){let [ti,ba]=incline(x,z,o.yaw);obj.rotation.set(ti,o.yaw,ba,'YXZ')}
   if(o.walk)obj.userData.step(dt,speed,false)
  }
 }
 return {update}
}
