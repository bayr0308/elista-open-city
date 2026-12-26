// Produce an optional single-file player from the verified release.
// The original Unity loader receives local blob URLs for the exact build files.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const base=path.join(root,'docs');
const read=f=>fs.readFileSync(path.join(base,f));
const file=path.resolve(process.argv[2]||'elista-open-city.html');
let html=read('index.html').toString('utf8');
const parts=[];
function embedded(name,type){
 const raw=read(name).toString('base64');
 const index=parts.length;parts.push([raw,type]);
 return 'window.__ElistaLocal['+index+']'
}
html=html.replace(/"Build\/(Elista\.[a-z.]+)\?v=[0-9a-f]{12}"/g,(_,name)=>embedded('Build/'+name,name.endsWith('.loader.js')?'text/javascript':'application/octet-stream'));
if(parts.length!==4)throw Error('Expected the Unity loader and its three player assets');
html=html.replaceAll('url(./splash.jpg)','url(data:image/jpeg;base64,'+read('splash.jpg').toString('base64')+')');
embedded('classic/index.html','text/html;charset=utf-8');
const inline='<script>window.__ElistaLocal='+JSON.stringify(parts)+'.map(([s,t])=>{const chunks=[];for(let i=0;i<s.length;i+=65536){let a=atob(s.slice(i,i+65536)),b=new Uint8Array(a.length);for(let n=0;n<a.length;n++)b[n]=a.charCodeAt(n);chunks.push(b)}return URL.createObjectURL(new Blob(chunks,{type:t}))});document.getElementById("lite").href=window.__ElistaLocal[4];document.addEventListener("click",e=>{if(e.target.closest(\'a[href="classic/"]\')){e.preventDefault();location.href=window.__ElistaLocal[4]}});</script>';
const body=html.indexOf('<script>');
if(body<0)throw Error('Missing game code');
html=html.slice(0,body)+inline+html.slice(body);
fs.writeFileSync(file,html);
console.log('Single-file Unity Web',Buffer.byteLength(html),'bytes');
