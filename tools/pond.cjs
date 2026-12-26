// OSM relation 10224190, outer ways. Keep the decimetre grid of extract.cjs.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const {elements}=JSON.parse(fs.readFileSync(process.argv[2]||path.join(root,'pond.json'),'utf8'));
const pond=elements.find(t=>t.type==='relation'&&t.id===10224190);
if(pond?.tags?.natural!=='water')throw Error('Missing Kolonsky Pond');
const lines=pond.members.filter(m=>m.role==='outer'&&m.geometry?.length>=2).map(o=>o.geometry.slice());
const g=lines.shift();
const eq=(a,b)=>a.lon===b.lon&&a.lat===b.lat;
while(lines.length){
 const j=lines.findIndex(p=>eq(p[0],g.at(-1))||eq(p.at(-1),g.at(-1)));
 if(j<0)throw Error('Disconnected pond outline');
 const line=lines.splice(j,1)[0];
 if(!eq(line[0],g.at(-1)))line.reverse();
 g.push(...line.slice(1))
}
if(!eq(g[0],g.at(-1)))throw Error('Pond outline is not closed');
g.pop();
const edge=g.flatMap(p=>[Math.round((p.lon-44.2696)*770200),Math.round((46.308-p.lat)*1111700)]);
const out={name:pond.tags.name,source:'https://www.openstreetmap.org/relation/10224190',license:'© OpenStreetMap contributors · ODbL 1.0',edge};
fs.writeFileSync(path.join(root,'src/kolonsky.json'),JSON.stringify(out)+'\n');
console.log(out.name,edge.length/2,'vertices')
