const d=require('../osm.json'),e=d.elements,fs=require('fs');
const types=['trunk','primary','secondary','tertiary','unclassified','residential','service','track','footway','path','pedestrian','steps','living_street'];
const roads=[],buildings=[],areas=[],names=[''];
const origin=[44.2696,46.308];
const box=[-7900,-5960,8750,5050];
function id(s) {let i=names.indexOf(s);if(i<0){i=names.length;names.push(s)}return i;}
for(let a of e){
 if(a.type!=='way'||!a.geometry)continue;
 let t=a.tags,g=a.geometry.map(p=>[Math.round((p.lon-origin[0])*770200),Math.round((origin[1]-p.lat)*1111700)]).filter((p,i,g)=>!i||p[0]!==g[i-1][0]||p[1]!==g[i-1][1]);
 if (g.length<2)continue;
 let pts=g.flat(),h=t.highway?.replace('_link',''),rank=types.indexOf(h);
 if(rank>=0&&t.area!=='yes'){
    let lanes=Number.parseInt(t.lanes)||((rank<2&&!t.oneway)?4:2);
    let w=Number.parseFloat(t.width)||((rank<=3)?lanes*3.55+1.4:[7,7.2,5.4,4,2.2,1.8,5.4,3,5][rank-4]);
    if(a.id===92474413)w=9;
    if(a.id===957859754)w=8;
    if(a.id===1047804437)w=6;
    roads.push([rank,Math.round(Math.min(24,Math.max(1.2,w))*10),id(t.name||''),lanes,...pts]);
 }else if(g.length>2){
   if(g[0][0]===g.at(-1)[0]&&g[0][1]===g.at(-1)[1])pts.length-=2;
   if(pts.length<6)continue;
   if(t.building){
     if([304109913,304110032,88056964,1050281235].includes(a.id))continue;
     let kind=t.building==='house'?1:t.building==='apartments'||t.building==='dormitory'?2:/garage|shed|warehouse|industrial|roof/.test(t.building)?3:/retail|commercial|store|office/.test(t.building)?4:/university|government|school|hospital/.test(t.building)||t.name?.includes('Мэрия')?5:0;
     let l=parseInt(t['building:levels'])||Math.round((Number.parseFloat(t.height)||0)/3.2);
     if(a.id===88875714)l=4;
     buildings.push([kind,Math.min(l,18),...pts]);
   } else {
     let type=t.natural==='water'||t.leisure==='swimming_pool'?1:/park|garden|grass|wood|scrub|forest/.test(t.natural||t.leisure||t.landuse)?2:t.leisure==='pitch'||t.leisure==='stadium'?3:t.highway?4:0;
     if(type) areas.push([type,...pts]);
   }
 }
}
let m={origin,box,names,roads,buildings,areas};
fs.writeFileSync('src/elista.json',JSON.stringify(m));
console.log(roads.length,buildings.length,areas.length,names.length,JSON.stringify(m).length);
let a=roads.flatMap(r=>r.slice(4).filter((s,i)=>i%2===0)).sort((a,b)=>a-b);
console.log(a.length,a[0],a.at(-1));
