import raw from '../src/elista.json';
import {buildings,places,districts,roads,names,nearRoad,penetration,dist} from '../src/geo.js';
import cafes from '../tools/cafes.json';

// The browser already has the survey for the minimap. Keep a single list of
// references, then score at most the eight best results on a keystroke.
const rows=[];
const fold=s=>(s||'').toLowerCase().replace(/ё/g,'е')
 .replace(/(\d+)[- ]?(?:й|я|ый|ой|ая)(?=[^а-я]|$)/g,'$1 ')
 .replace(/мкр(?:-?н|район)?|микрорайон/g,' мкр ')
 .replace(/(?:проспект|пр-т)/g,' ')
 .replace(/[^а-яa-z0-9]+/g,' ')
 .replace(/(?:^| )(?:ул|улица|дом|г|д|имени|им|элиста|республика|калмыкия)(?= |$)/g,' ')
 .replace(/(\d) (?:к|корпус) ?(?=\d)/g,'$1к')
 .replace(/ +/g,' ').trim()
 .replace(/^мкр (\d+)(?= |$)/,'$1 мкр');
const indexItem=(kind,item,id,title,detail='',extra='')=>{
 if(!title)return;
 rows.push({kind,item,id,title,detail,query:fold(title+' '+extra),short:fold(title),alias:fold(item.short)})
};
const fullName=b=>b.street+', '+b.num;
function build(){
 if(rows.length)return;
 places.forEach((v,j)=>indexItem('place',v,j,v.name,'Место',v.short+(j===0?' Площадь Ленина':j===3?' Золотая обитель Будды Шакьямуни':'')));
 districts.forEach((v,j)=>indexItem('district',v,j,v.name,j===5?'У воды':'Район',v.short+(j===5?' озеро 10 микрорайон берег':'')));
 cafes.forEach(([name,addr],j)=>{
  const item=buildings.find(b=>b.id===cafes[j][2]);
  if(item)indexItem('cafe',item,j,name,addr,addr+' кафе '+(j===1?'мистер папа гриль':''))
 });
 const grouped=new Map();
 for(const r of roads){
   if(!r.n||!names[r.n])continue;
   if(!grouped.has(r.n))grouped.set(r.n,[]);
   grouped.get(r.n).push(r)
 }
 for(const [id,lines] of grouped){
   const item=lines[Math.floor(lines.length/2)];
   indexItem('street',item,id,names[id],'Улица')
 }
 for(const b of buildings){
  if(b.street&&b.num)indexItem('house',b,b.id,fullName(b),'Дом');
  // The mapped arcade has one unnumbered footprint. Both addresses are
  // on the hand-built facade in square.js. Look up the two doors separately.
  if(b.id===1324034556&&!b.num)for(const [num,x] of [['255',21.29],['255А',-45.9]]){
   const z=x>0?8.33:14.07,c=Math.cos(.221),s=Math.sin(.221);
   const item={x:85.35+x*c+z*s,z:-133.94+z*c-x*s,p:b.p};
   indexItem('house',item,b.id,'улица Ленина, '+num,'Дом')
  }
 }
 raw.shops.forEach(([_,x,z,name],id)=>{
  if(name&&!cafes.some(c=>c[0]===name))indexItem('shop',{x:x*.1,z:z*.1},id,name,'Заведение')
 })
}
const base={place:11,district:9,cafe:12,street:8,house:3,shop:5};
export function search(typed,player){
 const target=fold(typed),terms=target.split(' ').filter(Boolean);
 if(!target||target.length>96)return [];
 build();
 const district=target.match(/^(\d+) мкр(?: |$)/)?.[1];
 const numbers=terms.filter(t=>/^\d+$/.test(t));
 const hits=[];
 for(const ref of rows){
   const s=ref.query;
   if(district&&!s.startsWith(district+' мкр')&&!(ref.kind==='district'&&s.endsWith(' '+district+' мкр берег')))continue;
   if(!terms.every(u=>s.includes(u)))continue;
   if(numbers.length&&ref.kind==='house'){
     const tokens=ref.short.match(/\d+/g)||[];
     if(!numbers.every(u=>tokens.includes(u)))continue;
   }
   let rank=base[ref.kind];
   if(ref.short===target)rank+=51;
   else if(ref.alias===target)rank+=46;
   if(s.startsWith(target))rank+=19;
   if(s.endsWith(' '+target))rank+=17;
   if(s.includes(target))rank+=6;
   for(const v of terms){
     const n=s.indexOf(v);
     if(n===0||s[n-1]===' ')rank+=4;
     if(s.endsWith(' '+v)||s===v||s.startsWith(v+' ')||s.includes(' '+v+' '))rank+=/^\d/.test(v)?25:6;
   }
   const distance=dist(player,ref.item);
   rank-=distance*.00025;
   if(hits.length===8&&rank<hits[7].rank)continue;
   const next={ref,rank,distance};
   let k=hits.length;
   while(k>0&&hits[k-1].rank<rank)k--;
   hits.splice(k,0,next);
   if(hits.length>8)hits.pop();
 }
 return hits
}
export function approach({item,kind,title}){
 const {x,z}=item;
 // Place the marker on an accessible nearby lane, never in the middle of
 // the building's polygon. The roof itself is highlighted separately.
 const open=r=>!r.walk&&r.kind<=6;
 let p=kind==='street'?item:nearRoad(x,z,true,107,r=>r.n&&open(r));
 if(!p||p.d>62||penetration(p.x,p.z,.46))p=nearRoad(x,z,true,135);
 if(!p||penetration(p.x,p.z,.425))p=nearRoad(x,z,false,214,open);
 const point={x:p?.x??x,z:p?.z??z,name:title,center:{x,z}};
 if(item.p)point.polygon=item.p;
 return point
}
export function prepareSearch(){
 if(!rows.length&&typeof requestIdleCallback==='function')requestIdleCallback(t=>{if(t.timeRemaining()>23)build()})
}
