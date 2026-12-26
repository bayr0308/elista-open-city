import { fromFile } from 'geotiff';
import fs from 'node:fs';
const tile=await fromFile(process.argv[2]||'N46E044.tif'),image=await tile.getImage();
const X0=500,Y0=2200,W=960,H=560;
if(image.getOrigin()[0]!==44||image.getOrigin()[1]!==47||image.getWidth()!==3600||image.getHeight()!==3600)throw Error('Use Copernicus GLO-30 COG N46 E044');
const [raw]=await image.readRasters({window:[X0,Y0,X0+W,Y0+H]});await tile.close();
const sx=77020/3600,sz=111170/3600;
const x0=(44+X0/3600-44.2696)*77020,z0=(46.308-47+Y0/3600)*111170;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function smooth(a,sig){
 let out=a.slice();
 for(let [step,s] of [[1,sx],[W,sz]]){
  let b=out.slice(),n=Math.ceil(2.7*sig/s),kernel=Array.from({length:2*n+1},(_,i)=>Math.exp(-((i-n)**2)*s*s/(2*sig*sig))),tot=kernel.reduce((s,v)=>s+v,0);
  for(let i=0;i<b.length;i++){
   let k=step===1?i%W:Math.floor(i/W),len=step===1?W:H,v=0;
   for(let j=-n;j<=n;j++)v+=kernel[j+n]*out[i+step*clamp(j,-k,len-k-1)];b[i]=v/tot
  }out=b
 }
 return out
}
// Winsorise high returns from roofs and vegetation relative to the local mean.
// Remove single-cell outliers before the final low-pass filtering.
let low=smooth(raw,43),denoised=raw.map((v,i)=>clamp(v,low[i]-2.9,low[i]+.65)),terrain=smooth(denoised,41);
let bytes=[],last=0,min=Infinity,max=-Infinity,xmin,zmin,xmax,zmax;
for(let i=0;i<terrain.length;i++){
 let v=terrain[i],x=x0+i%W*sx,z=z0+Math.floor(i/W)*sz;
 if(!Number.isFinite(v)||v<-300||v>400)throw Error('Bad elevation');
 if(x>=-7900&&z>=-5960&&x<=8750&&z<=5050){
  if(v<min){min=v;xmin=x;zmin=z}
  if(v>max){max=v;xmax=x;zmax=z}
 }
 let h=Math.round(v*10),diff=h-last;last=h;
 if(diff>=-127&&diff<=127)bytes.push(diff+127);else bytes.push(255,h&255,h>>8&255)
}
let out={source:'Copernicus WorldDEM-30 N46 E044',license:'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',x0,z0,sx,sz,W,H,encoding:'delta-dm-127-escape255-i16le',data:Buffer.from(bytes).toString('base64')};
fs.writeFileSync(process.argv[3]||'src/elevation.json',JSON.stringify(out));
console.log({min,xmin,zmin,max,xmax,zmax,x0,z0,size:out.data.length});
for(let [x,z] of [[0,0],[-139,30],[1098,-182],[2191,1186],[-1600,-450],[2300,-500],[180,1220]]){
 let idx=Math.round((x-x0)/sx)+Math.round((z-z0)/sz)*W;console.log(x,z,raw[idx].toFixed(2),terrain[idx].toFixed(2))
}
