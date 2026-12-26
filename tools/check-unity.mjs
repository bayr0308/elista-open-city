import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {buildSync} from 'esbuild';
import path from 'node:path';
import {checkCatalogue} from './check-catalogue.mjs';

const base=fileURLToPath(new URL('../',import.meta.url));
const read=f=>fs.readFileSync(path.resolve(base,f));
const text=f=>read(f).toString('utf8');
const readJSON=f=>JSON.parse(text(f));
const raw=readJSON('src/elista.json');
const cafes=readJSON('tools/cafes.json');
assert.equal(cafes.length,9);
assert.equal(new Set(cafes.map(c=>c[2])).size,cafes.length);
for(const [name,address,id,dish,style,source] of cafes){
 const b=raw.buildings.find(o=>o[2]===id);
 assert(b&&(address.endsWith(', '+b[3])||id===397813169&&b[3]==='3А к1'&&address.endsWith(', 3А'))&&name&&dish&&style>=0&&style<=2&&source.startsWith('https://'),name+' mapping');
}

const data=read('Unity/Assets/Resources/Survey.bytes');
let pos=0;
const byte=()=>data[pos++],u=()=>data.readUInt16LE((pos+=2)-2),i=()=>data.readInt32LE((pos+=4)-4),f=()=>data.readFloatLE((pos+=4)-4);
function str(){const n=u(),s=data.toString('utf8',pos,pos+n);pos+=n;return s}
function skip(n){pos+=n;assert(pos<=data.length)}
function polygon(typed=true){
 if(typed)byte();
 const n=u();skip(n?8*n:12);
 if(typed)skip(2*u())
}
assert.equal(i(),810);
assert.deepEqual([f(),f(),f(),f()],raw.box);
skip(2*u()*u());
for(let j=u();j>0;j--)str();
const nodes=i();skip(nodes*8);
const roads=i();skip(roads*20);
const houses=i(),ids=new Set();
const plateIDs=new Map(),plates=new Map();
for(const b of raw.buildings){
 if(b[3]&&!plateIDs.has(b[3]))plateIDs.set(b[3],1+plateIDs.size);
 plates.set(b[2],plateIDs.get(b[3])||0);
}
for(let j=0;j<houses;j++){
 polygon();const id=i();ids.add(id);skip(4);assert.equal(u(),plates.get(id));if(byte())skip(16)
}
assert(roads>=25000&&houses>=11500);
for(let n=i();n>0;n--)polygon();
for(let j=0;j<2;j++)for(let n=u();n>0;n--)polygon(false);
const fixtures=[0,0,0,0];
for(let n=i();n>0;n--){fixtures[byte()]++;skip(8);str()}
assert(fixtures[0]>=300&&fixtures[1]>=35&&fixtures[2]>=120);
skip(i()*17);skip(u()*13);
for(let n=u();n>0;n--){str();skip(12)}
const restaurants=byte(),total=u(),seen=new Set();
assert.equal(restaurants,cafes.length);assert.equal(total-restaurants,144);
for(let j=0;j<total;j++){
 const name=str(),address=str(),dish=str(),style=byte(),id=i(),x=f(),z=f(),nx=f(),nz=f();
 assert(ids.has(id)&&!seen.has(id),'Unknown or duplicate entrance '+id);
 assert(address.length>3&&Number.isFinite(x+z)&&Math.abs(Math.hypot(nx,nz)-1)<.001);
 if(j<restaurants)assert.deepEqual([name,address,id,dish,style],cafes[j].slice(0,5));
 seen.add(id)
}
const sites=[[],[]];
for(let j=0;j<2;j++)for(let n=byte();n>0;n--){sites[j].push(str());skip(32)}
assert.equal(sites[0].length,5);
assert.equal(sites[1][5],'Колонский пруд');
assert.equal(pos,data.length,'Survey format mismatch');
const models=read('Unity/Assets/Resources/Models.bytes');
checkCatalogue(models);
for(const name of ['car','bike','bag','post','traffic2','traffic4','playground','busstop','seat','patio','kiosk','entrance','cafe0','cafe1','cafe2','pagoda','temple','tailored','ped12','traffic5','civicNight','masonry','driver','vehicleFar'])
 assert(models.includes(Buffer.from(name)),name);
for(const part of ['City','Resources','Editor','Plugins/WebGL','Scenes']){
 for(const file of fs.readdirSync(path.join(base,'Unity/Assets/',part))){
  if(file.endsWith('.meta')||file.startsWith('.'))continue;
  const meta=text('Unity/Assets/'+part+'/'+file+'.meta');
  assert.match(meta,/^guid: [0-9a-f]{32}$/m);
 }
}
assert(text('Unity/ProjectSettings/EditorBuildSettings.asset').includes('Assets/Scenes/Elista.unity'));
const code=buildSync({entryPoints:[path.join(base,'web/directions.js')],write:false,bundle:true,format:'cjs'}).outputFiles[0].text;
let mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);
const {instruction}=mod.exports;
const start={x:0,z:0},north={x:0,z:-25};
assert.match(instruction([start,north,{x:40,z:-25}],start,0),/Направо через 25 м/);
assert.match(instruction([start,north,{x:-40,z:-25}],start,0),/Налево через 25 м/);
assert.match(instruction([start,north],start,Math.PI),/Разворот/);
// Exercise the exact index used by the browser. The search result and its
// usable street approach are deliberately distinct for a building.
for(const sky of ['SkyDay','SkyDusk','Shop']){
 const jpg=read('Unity/Assets/Resources/'+sky+'.bytes');
 assert(jpg.length>102400&&jpg.length<1048576);
 assert.equal(jpg.readUInt16BE(),0xffd8);
 assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
}
const bundle=buildSync({entryPoints:[path.join(base,'web/search.js')],write:false,bundle:true,format:'cjs'}).outputFiles[0].text;
let finder={exports:{}};new Function('module','exports',bundle)(finder,finder.exports);
const {search,approach}=finder.exports;
const first=s=>search(s,start)[0]?.ref;
assert.equal(first('ХУРУЛ').kind,'place');
assert.equal(first('пруд').id,5);
assert.equal(first('Колонский пруд').kind,'district');
assert.equal(first('мкр 1 дом 20').title,'1-й микрорайон, 20');
assert.equal(first('1 микрорайон 20').title,'1-й микрорайон, 20');
assert.equal(first('Элиста, улица Номто Очирова, д. 9').kind,'house');
assert(first('ул Ленина д. 255').title.endsWith('255'));
assert(first('Ленина 255а').title.endsWith('255А'));
assert(search('5 мкр',start).every(v=>v.ref.title.startsWith('5-')));
assert.equal(search('     ',start).length,0);
assert.equal(search('город-на-Луне',start).length,0);
assert(search('ленина',start).length<=8);
for(const [name] of cafes){
 const top=first(name);assert.equal(top.kind,'cafe',name);
 assert.equal(top.title,name);
}
for(const address of ['1 мкр 20','Номто Очирова 9','Ленина 255','Кирова']){
 const best=first(address),goal=approach(best);
 assert(Number.isFinite(goal.x)&&Number.isFinite(goal.z));
 assert(Math.hypot(goal.x-best.item.x,goal.z-best.item.z)<136,address);
 if(best.kind==='house')assert(goal.polygon?.length>2);
}
console.log('OK · baked skies · interiors · address, landmark and café search');
if(process.argv.includes('--release')){
 const html=text('docs/index.html');
 const assets=[...html.matchAll(/"(Build\/Elista\.[a-z.]+)\?v=([a-f0-9]{12})"/g)];
 assert.equal(assets.length,4);
 for(const [,name,sha] of assets){
  const bytes=read('docs/'+name);
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,12),sha);
  if(name.endsWith('unityweb')){
   const blob=gunzipSync(bytes);
   if(name.includes('wasm'))assert.equal(blob.readUInt32LE(0),0x6d736100);
   if(name.includes('data'))assert(blob.toString('ascii',0,14).startsWith('UnityWebData'));
  }
 }
 assert(html.includes('createUnityInstance')&&html.includes('classic/'));
 assert(text('docs/classic/index.html').includes('Foodster'));
 assert(html.includes('kloofendal_48d_partly_cloudy_puresky'));
 assert(html.includes(readJSON('package.json').version));
 for(const name of ['query','matches','modes','bystander','flightToggle','weather','recoverHud'])assert(html.includes('id="'+name+'"'),name);
}
console.log('OK · Unity scene · '+restaurants+' venues · '+(total-restaurants)+' delivery addresses · '+fixtures[0]+' crossings · '+fixtures[1]+' signal points · '+fixtures[2]+' transit stops');
