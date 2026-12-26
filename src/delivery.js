import {makeCourier,makeCyclist} from './courier.js';
import {makeRunner} from './runner.js';
import {Batch} from './art.js';
import {height,incline} from './terrain.js';
import {dist,route} from './geo.js';

// Fictional, offline orders at public places. No calls to the delivery service.
export const depot={x:-14.6,z:21.9,name:'Забрать заказ'};
export const orders=[
 {dish:'Борцоки',name:'Золотые ворота',x:-128.8,z:28.6,detail:'У парковой аллеи, со стороны площади Ленина.',pace:48},
 {dish:'Джомба и цуйван',name:'Триумфальная арка',x:72,z:94.6,detail:'За аркой, со стороны улицы Пушкина.',pace:43},
 {dish:'Бериги',name:'Центральный хурул',x:1118,z:-89,detail:'Рядом с южным входом на территорию хурула.',pace:146},
 {dish:'Махан',name:'Сити-Чесс',x:2180,z:1220,detail:'На дорожке к югу от Дворца шахмат.',pace:270}
];
for(let o of orders){
 let points=route(depot,o,o.pace<70);o.distance=points.reduce((s,p,i)=>i?s+dist(p,points[i-1]):s,0)
}
export function deliveryScene(scene){
 const pickup=makeCourier(1),customer=makeRunner(5);pickup.scale.setScalar(.954);
 const cyclist=makeCyclist(2),s=new Batch();cyclist.scale.setScalar(.968);s.shadow(0,0,.62,1.55,.47);cyclist.add(s.finish(false));scene.add(cyclist);
 let travel=15,velocity=3.65;
 const way=[];
 // Paved circuit around the pagoda, with constant-speed rounded corners.
 const c=Math.cos(.224),q=Math.sin(.224);
 function add(u,v){
  let x=u*c+v*q,z=v*c-u*q,prev=way.at(-1),d=prev?prev.d+Math.hypot(x-prev.x,z-prev.z):0;
  way.push({x,z,d})
 }
 for(let [i,j,a] of [[-5,30,Math.PI*.5],[-5,-19,Math.PI],[11.3,-19,Math.PI*1.5],[11.3,30,0]]){
  for(let n=0;n<=12;n++){let t=a+Math.PI*n/24;add(i+5*Math.cos(t),j+5*Math.sin(t))}
 }
 add(-5,35);
 function sample(t){
  t%=way.at(-1).d;
  for(let i=1;i<way.length;i++)if(way[i].d>t){
   let a=way[i-1],b=way[i],f=(t-a.d)/(b.d-a.d);
   return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f}
  }
  return way[0]
 }
 function ride(dt,p){
  cyclist.visible=p.x*p.x+p.z*p.z<210*210;
  if(!cyclist.visible)return;
  let ahead=sample(travel+1.6);
  let speed=dist(ahead,p)<2.06?0:3.85;
  velocity+=(speed-velocity)*(1-Math.exp(-dt*(speed?2:9)));
  travel+=velocity*dt;
  let pos=sample(travel),to=sample(travel+.56),prev=sample(travel-.56+way.at(-1).d);
  let angle=Math.atan2(prev.x-to.x,prev.z-to.z);
  let bend=Math.atan2(pos.x-to.x,pos.z-to.z)-Math.atan2(prev.x-pos.x,prev.z-pos.z);
  let [pitch,bank]=incline(pos.x,pos.z,angle);
  cyclist.position.set(pos.x,height(pos.x,pos.z)-.047,pos.z);
  cyclist.rotation.set(pitch,angle,bank+Math.sin(bend)*velocity*.39,'YXZ');
  cyclist.userData.step(dt,velocity,false)
 }
 const shadow=new Batch();shadow.shadow(0,0,.68,.52,.52);
 const sh=shadow.finish(false),ch=sh.clone();
 pickup.visible=customer.visible=sh.visible=ch.visible=false;scene.add(pickup,customer,sh,ch);
 function place(who,shade,at,look,dt){
  let {x,z}=at,y=height(x,z);who.visible=shade.visible=true;
  who.position.set(x,y-.05,z);who.rotation.y=look;
  shade.position.set(x,y+.005,z);let [u,v]=incline(x,z,0);shade.rotation.set(u,0,v,'YXZ');
  who.userData.step(dt,0,false)
 }
 return function update(dt,state,time){
  const job=state.job,p=state.player;
  ride(dt,p);
  const near=dist(p,depot);
  pickup.visible=sh.visible=false;
  customer.visible=ch.visible=false;
  if(near<135){
   const ang=!state.drive&&near<4.2?Math.atan2(depot.x-p.x,depot.z-p.z):-.55+.18*Math.sin(time*.7);
   place(pickup,sh,depot,ang,dt)
  }
  if(job?.collected){
   const dest=orders[job.id];
   if(dist(dest,p)<145)place(customer,ch,dest,Math.atan2(dest.x-p.x,dest.z-p.z),dt)
  }
 }
}
export function jobAction(s){
 if(s.race)return '';
 if(!s.job){
  return !s.drive&&dist(s.player,depot)<3.15?'Заказы Foodster':''
 }
 if(dist(s.player,s.goal)>(s.drive?8.2:3.75))return '';
 if(s.drive)return Math.abs(s.player.speed)>1.1?'Остановись':'Выйти из Приоры';
 return s.job.collected?'Отдать заказ':'Забрать заказ'
}
