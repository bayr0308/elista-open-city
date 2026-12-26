import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {buildSync} from 'esbuild';
import path from 'node:path';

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
assert.equal(i(),809);
assert.deepEqual([f(),f(),f(),f()],raw.box);
skip(2*u()*u());
for(let j=u();j>0;j--)str();
const nodes=i();skip(nodes*8);
const roads=i();skip(roads*20);
const houses=i(),ids=new Set();
for(let j=0;j<houses;j++){
 polygon();ids.add(i());skip(4);if(byte())skip(16)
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
for(let j=0;j<2;j++)for(let n=byte();n>0;n--){str();skip(32)}
assert.equal(pos,data.length,'Survey format mismatch');
const models=read('Unity/Assets/Resources/Models.bytes');
assert.equal(models.readInt32LE(),803);
for(const name of ['car','bike','bag','post','traffic2','traffic4','playground','busstop','seat','patio','kiosk','entrance','cafe0','cafe1','cafe2','pagoda','temple'])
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
}
console.log('OK · Unity scene · '+restaurants+' venues · '+(total-restaurants)+' delivery addresses · '+fixtures[0]+' crossings · '+fixtures[1]+' signal points · '+fixtures[2]+' transit stops');
