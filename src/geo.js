import raw from './elista.json';
export const {box,names}=raw;
export const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
export const mix=(a,b,t)=>a+(b-a)*t;
export const TAU=Math.PI*2;
export const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
export const spawn={x:-19.7,z:22.3,yaw:.226};
export const places=[
 {id:'pagoda',name:'Пагода семи дней',short:'Пагода',x:4.32,z:-6.06,yaw:.224,range:15,at:[-8,-4],start:[-19.7,22.3,.226],desc:'Площадь Ленина. Под семью ярусами крыши стоит молитвенный барабан. Подойди к нему пешком и нажми E.'},
 {id:'gates',name:'Золотые ворота',short:'Алтн Босх',x:-139.2,z:29.06,yaw:-1.349,range:20,at:[-133,28],start:[-98,17.4,1.86],desc:'Калмыцкое название ворот — Алтн Босх. Через них проходит аллея к парку «Дружба».'},
 {id:'arch',name:'Триумфальная арка',short:'Южные ворота',x:65.07,z:81.78,yaw:.235,range:18,at:[64,77],start:[74,125,.226],desc:'Южный вход на площадь Ленина со стороны улицы Пушкина. Попробуй проехать сквозь центральный пролёт.'},
 {id:'temple',name:'Центральный хурул',short:'Хурул',x:1098.48,z:-182.23,yaw:.224,range:82,at:[1114,-114],start:[1128,-62,.24],desc:'«Золотая обитель Будды Шакьямуни». Обойди храм по круговой дорожке и посмотри на него со стороны южного входа.'},
 {id:'chess',name:'Дворец шахмат',short:'Сити-Чесс',x:2191,z:1186,yaw:-.8,range:43,at:[2188,1228],start:[2177,1235,-1.03],desc:'В центре Сити-Чесс стоит Дворец шахмат. Район строили к Шахматной олимпиаде 1998 года.'}
];
export const raceStart={x:-819,z:119.4,yaw:-1.635};
export const raceGates=[[-715,101],[-543,64],[-330,16],[-160,-22],[0,-58],[190,-100],[384,-145],[558,-182],[755,-226],[940,-267],[1105,-303],[1340,-354]].map(([x,z],i)=>({x,z,r:10,name:'Ворота '+(i+1),yaw:-1.346}));
export function grid(n){
 const data=new Map(),index=v=>Math.floor(v/n);
 return {
  add(o,x,z,X=x,Z=z){for(let i=index(x);i<=index(X);i++)for(let j=index(z);j<=index(Z);j++){let k=i*10000+j;if(!data.has(k))data.set(k,[]);data.get(k).push(o)}},
  remove(o,x,z,X=x,Z=z){for(let i=index(x);i<=index(X);i++)for(let j=index(z);j<=index(Z);j++){
   let k=i*10000+j,list=data.get(k);if(!list)continue;
   let ix=list.indexOf(o);if(ix>=0)list.splice(ix,1);
   if(!list.length)data.delete(k)
  }},
  at(x,z){return data.get(index(x)*10000+index(z))||[]},
  near(x,z,r){let found=new Set;for(let i=index(x-r);i<=index(x+r);i++)for(let j=index(z-r);j<=index(z+r);j++){let list=data.get(i*10000+j);if(list)for(let o of list)found.add(o)}return found}
 }
}
export function inside(x,z,p){
 let hit=false;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  if((p[i+1]>z)!=(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])hit=!hit
 }
 return hit
}
export function polygon(p){
 let x=Infinity,z=x,X=-x,Z=X,area=0;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  x=Math.min(p[i],x);X=Math.max(p[i],X);z=Math.min(p[i+1],z);Z=Math.max(p[i+1],Z);area+=p[i]*p[j+1]-p[i+1]*p[j]
 }
 return {p,x:(x+X)/2,z:(z+Z)/2,L:x,T:z,R:X,B:Z,area:Math.abs(area*.5),cw:area<0}
}
export const walls=grid(32),streets=grid(48),buildIndex=grid(140),roadIndex=grid(140),landIndex=grid(140);
export const buildings=[],roads=[],areas=[],nodes=new Map();
export function addWall(b){walls.add(b,b.L-3,b.T-3,b.R+3,b.B+3)}
function coords(m,k){return m.slice(k).map(x=>x*.1)}
for(let a of raw.buildings){
 let b=polygon(coords(a,6));if(b.area<1)continue;
 b.id=a[2];b.num=a[3];b.street=names[a[4]];b.year=a[5];
 b.kind=a[0];b.levels=a[1];b.seed=Math.round(b.x*1083+b.z*2119);
 buildings.push(b);buildIndex.add(b,b.x,b.z);addWall(b)
}
for(let a of raw.areas) {
 let b=polygon(coords(a,1));b.kind=a[0];areas.push(b);landIndex.add(b,b.L,b.T,b.R,b.B);if(b.kind===1&&b.area>100)addWall(b)
}
function node(x,z){
 let key=Math.round(x*10)*1e6+Math.round(z*10),v=nodes.get(key);
 if(!v){v={x,z,links:[],degree:0,w:0};nodes.set(key,v)}
 return v
}
for(let a of raw.roads){
 let [kind,w,n,lanes]=a,walk=kind>=8&&kind<12;w*=.1;
 let prev=node(a[4]*.1,a[5]*.1),offset=0,before=null;
 for(let j=6;j<a.length;j+=2){
  let x=a[j]*.1,z=a[j+1]*.1,X=prev.x,Z=prev.z,parts=Math.ceil(Math.hypot(x-X,z-Z)/85);
  for(let k=1;k<=parts;k++){
   let next=node(mix(X,x,k/parts),mix(Z,z,k/parts)),dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz);if(len<.08)continue;
   let r={x:(prev.x+next.x)*.5,z:(prev.z+next.z)*.5,a:prev,b:next,dx:dx/len,dz:dz/len,len,w,lanes,kind,walk,n,offset};
   offset+=len;
   prev.links.push([next,r]);next.links.push([prev,r]);
   if(!walk){prev.degree++;next.degree++;prev.w=Math.max(prev.w,w);next.w=Math.max(next.w,w)}
   let m=w*.5+9;streets.add(r,Math.min(prev.x,next.x)-m,Math.min(prev.z,next.z)-m,Math.max(prev.x,next.x)+m,Math.max(prev.z,next.z)+m);
   if((kind===5||kind===4)&&before)before.next=r;
   before=r;roads.push(r);roadIndex.add(r,r.x,r.z);prev=next
  }
 }
}
export function nearRoad(x,z,all=false,range=0,filter=null){
 let best=Infinity,hit=null;
 for(let r of range?streets.near(x,z,range):streets.at(x,z)){
  if((!all&&r.walk)||(filter&&!filter(r)))continue;
  let t=clamp((x-r.a.x)*r.dx+(z-r.a.z)*r.dz,0,r.len);
  let u=r.a.x+r.dx*t,v=r.a.z+r.dz*t,d=(x-u)**2+(z-v)**2;
  if(d<best){best=d;hit={x:u,z:v,r,t,d:Math.sqrt(d)}}
 }
 return hit
}
export function roadName(p){
 if(Math.abs(p.x)<55&&Math.abs(p.z)<79)return 'Площадь Ленина';
 if(dist(p,places[3])<100)return 'Центральный хурул';
 if(dist(p,places[4])<180)return 'Сити-Чесс';
 for(let i=2;i<districts.length;i++)if(dist(p,districts[i])<153)return districts[i].name;
 if(p.x<-55&&p.x>-630&&p.z>10&&p.z<155&&landIndex.at(p.x,p.z).some(b=>b.kind===2&&inside(p.x,p.z,b.p)))return 'Парк «Дружба»';
 let s=nearRoad(p.x,p.z,true,85,r=>r.n);
 return (s&&s.d<160)?names[s.r.n].replace(/^улица /,'ул. ').replace(/^проспект /,'пр-т '):'Элиста'
}
export function roundWall(x,z,r){let b={x,z,r,L:x-r,T:z-r,R:x+r,B:z+r};addWall(b);return b}
export function rectWall(x,z,rx,rz,yaw=0) {
 let c=Math.cos(yaw),s=Math.sin(yaw),p=[];
 for(let [a,b] of [[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]])p.push(x+c*a+s*b,z-s*a+c*b);
 addWall(polygon(p))
}
roundWall(4.32,-6.06,9.65);
export const features=grid(140),lots=grid(140);
for(let [type,x,z,name] of raw.fixtures){
 if(type>=0)features.add({type,x:x/10,z:z/10,name},x/10,z/10)
}
for(let [wall,...pts] of raw.fences){
 for(let j=2;j<pts.length;j+=2){
  let x=pts[j-2]*.1,z=pts[j-1]*.1,u=pts[j]*.1,v=pts[j+1]*.1,d=Math.hypot(u-x,v-z);
  if(d<1||d>730)continue;
  lots.add({wall,x,z,u,v,d},(x+u)/2,(z+v)/2)
 }
}
for(let [type,X,Z,name] of raw.shops){
 let x=X/10,z=Z/10;
 let b=walls.at(x,z).find(o=>o.p&&o.id&&inside(x,z,o.p));
 if(b&&!b.shop)b.shop={type,x,z,name}
}
const props=grid(14);
export function registerProps(group,items=[]){
 const entries=[];
 for(let item of items){
  let b;
  if(item.p)b=item;
  else{
   let [x,z,r]=item;
   b={x,z,r,L:x-r,T:z-r,R:x+r,B:z+r}
  }
  props.add(b,b.L-2,b.T-2,b.R+2,b.B+2);
  entries.push(b)
 }
 group.userData.releaseProps=()=>{for(let b of entries)props.remove(b,b.L-2,b.T-2,b.R+2,b.B+2)}
}
export function penetration(x,z,r,decor=false){
 let hit=null,maxDepth=0;
 let nearby=walls.at(x,z);
 if(decor&&props.at(x,z).length)nearby=nearby.concat(props.at(x,z));
 for(let b of nearby){
  if(x+r<b.L||x-r>b.R||z+r<b.T||z-r>b.B)continue;
  let dx=x-b.x,dz=z-b.z,d=dx*dx+dz*dz,inner=false;
  if(b.p){
   let p=b.p;d=Infinity;
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    let u=p[i],v=p[i+1],a=p[j]-u,c=p[j+1]-v,t=clamp(((x-u)*a+(z-v)*c)/(a*a+c*c||1),0,1);
    let tx=x-u-a*t,tz=z-v-c*t,d2=tx*tx+tz*tz;
    if(d2<d){d=d2;dx=tx;dz=tz}
   }
   inner=inside(x,z,p);
  }
  d=Math.sqrt(d);let depth=(r+(b.r||0))+(inner?d:-d);
  if(depth>maxDepth){
   let f=(inner?-1:1)/(d||1);hit={x:d?dx*f:1,z:dz*f,depth};maxDepth=depth
  }
 }
 return hit
}
export function route(a,b,walk=false){
 if(!b)return [];
 if(dist(a,b)<68)return [a,b];
 let p=nearRoad(a.x,a.z,walk,100),q=nearRoad(b.x,b.z,walk,110);
 if(!p||!q)return [a,b];
 let end=q.t<q.r.len*.5?q.r.a:q.r.b,start=p.t<p.r.len*.5?p.r.a:p.r.b;
 let costs=new Map([[start,0]]),came=new Map(),heap=[];
 function push(n,v){
  let i=heap.length;heap.push(null);
  while(i>0){let j=(i-1)>>1;if(heap[j][1]<=v)break;heap[i]=heap[j];i=j}
  heap[i]=[n,v]
 }
 function pop(){
  let top=heap[0],last=heap.pop(),i=0;
  if(heap.length){for(;;){let j=i*2+1;if(j>=heap.length)break;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;if(heap[j][1]>=last[1])break;heap[i]=heap[j];i=j}heap[i]=last}
  return top[0]
 }
 push(start,0);
 while(heap.length){
  let u=pop();if(u===end){
   let result=[q,b];while(u){result.unshift(u);u=came.get(u)}
   if(result.length>=3&&dist(p,result[1])<dist(result[0],result[1]))result.shift();
   if(result.length>=4&&dist(q,result.at(-4))<dist(result.at(-3),result.at(-4)))result.splice(-3,1);
   return [a,p,...result]
  }
  for(let [n,r] of u.links){
   let cost=costs.get(u)+r.len*(walk?1:r.walk?3.4:r.kind>=6?1.27:1);
   if(cost<(costs.get(n)??Infinity)){costs.set(n,cost);came.set(n,u);push(n,cost+dist(n,end))}
  }
 }
 return [a,b]
}

export const districts=[
 {name:'6-й проезд',short:'6-й проезд',x:-484.8,z:1773,yaw:-.215,desc:'Спуск к балке. Посмотри, как меняется высота на пути в сторону центра.'},
 {name:'Улица Чехова',short:'ул. Чехова',x:-401.3,z:647,yaw:-2.882,desc:'Частные дома на склоне. Включи панораму, чтобы увидеть всю улицу.'},
 {name:'1-й микрорайон',short:'1-й мкр.',x:-845.4,z:-1038.5,yaw:1.628,desc:'Дворы у улицы Джангара. Посмотри на кладку пятиэтажек и разные балконы.'},
 {name:'8-й микрорайон',short:'8-й мкр.',x:3573,z:555,yaw:2.764,desc:'Многоэтажные дома и дворовые проезды рядом с улицей М. Эсамбаева.'},
 {name:'9-й микрорайон',short:'9-й мкр.',x:2824,z:1151,yaw:1.176,desc:'Квартал малоэтажных домов к востоку от Сити-Чесс.'},
 {name:'Колонский пруд',short:'Пруд',x:-426,z:-1541.8,yaw:-.308,start:[-540.5,-1604.1,-.121],desc:'Берег в 10-м микрорайоне. Попробуй сменить время суток или включить сияние у воды.'}
];
