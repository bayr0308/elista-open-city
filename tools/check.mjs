import {buildSync} from 'esbuild';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Run the same projection, path graph, and triangle sampler as the browser.
const root=fileURLToPath(new URL('../',import.meta.url));
const code=buildSync({
 stdin:{contents:"export * from './src/geo.js';export * from './src/terrain.js';",resolveDir:root},
 platform:'node',bundle:true,format:'esm',write:false
}).outputFiles[0].contents;
const api=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {places,spawn,raceStart,raceGates,districts,roads,route,penetration,buildings,dist,height,datum,drape,STEP,box}=api;

assert.ok(roads.length>20000&&buildings.length>10000,'Incomplete OSM extract');
assert.ok(new Set(buildings.filter(b=>[88875714,1147703891,958131774,1324034556,20170924].includes(b.id)).map(b=>b.id)).size===5,'Plaza geometry changed');
for(let p of [spawn,raceStart,...raceGates,...districts,...places.map(({start:[x,z]})=>({x,z}))]){
 assert.equal(penetration(p.x,p.z,1.05),null,'Spawn or gate overlaps a building at '+[p.x,p.z]);
 assert.ok(Number.isFinite(height(p.x,p.z)))
}
for(let [x,z,h] of [[4,-6,124],[-139,29,123],[1098,-182,131],[2191,1186,109]]){
 assert.ok(Math.abs(height(x,z)+datum-h)<2,'Check DEM origin and scale')
}
const expected=JSON.parse(readFileSync(new URL('../src/elevation.json',import.meta.url),'utf8'));
assert.ok(expected.x0<box[0]&&expected.z0<box[1]&&expected.x0+expected.sx*(expected.W-1)>box[2]&&expected.z0+expected.sz*(expected.H-1)>box[3]);
let min=Infinity,max=-Infinity;
for(let x=box[0];x<=box[2];x+=STEP)for(let z=box[1];z<=box[3];z+=STEP){
 let h=height(x,z)+datum;
 assert.ok(Number.isFinite(h)&&h>0&&h<250);
 min=Math.min(min,h);max=Math.max(max,h)
}
assert.ok(max-min>120,'Incomplete elevation field');
const pond=api.areas.find(a=>a.kind===1&&api.inside(-385,-1642,a.p));
assert(pond&&pond.area>24000&&pond.area<25000,'Survey shoreline');
for(let j=0;j<pond.p.length;j+=2){
 assert.ok(Math.abs(height(pond.p[j],pond.p[j+1])+datum-api.waterline)<.01,'Shore is not level');
}
let count=0;
for(let i=0;i<roads.length;i+=7){
 let r=roads[i],w=r.w*.5,dx=r.dx*w,dz=r.dz*w;
 let poly=[[r.a.x-dz,0,r.a.z+dx],[r.b.x-dz,0,r.b.z+dx],[r.b.x+dz,0,r.b.z-dx],[r.a.x+dz,0,r.a.z-dx]];
 let area=0;
 drape(poly,pts=>{
  for(let n=2;n<pts.length;n++){
   const [a,b,c]=[pts[0],pts[n-1],pts[n]];
   area+=.5*Math.abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]));
   let x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
   assert.ok(Math.abs(height(x,z)-(a[1]+b[1]+c[1])/3)<.0001,'Road floats above its terrain triangle');
   count++
  }
 });
 assert.ok(Math.abs(area-r.len*r.w)<.001,'Missing or overlapping road triangles')
}
for(let p of [...places.slice(1),...districts]){
 const path=route(spawn,p,true);
 assert.ok(path.length>2&&dist(path.at(-1),p)<.1,'Check route to '+p.name)
}
console.log('OK · '+buildings.length+' buildings · '+roads.length+' road sections · '+count+' terrain triangles · '+Math.round(min)+'–'+Math.round(max)+' m');
