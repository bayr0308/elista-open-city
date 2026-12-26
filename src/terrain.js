import dem from './elevation.json';
import pond from './kolonsky.json';
export const attribution=dem.license;
const {x0,z0,sx,sz,W,H}=dem;
const grid=new Int16Array(W*H);
{
 let d=atob(dem.data),last=0;
 for(let i=0,j=0;i<grid.length;i++){
  let b=d.charCodeAt(j++);
  if(b===255)last=((d.charCodeAt(j++)|d.charCodeAt(j++)<<8)<<16)>>16;
  else last+=b-127;
  grid[i]=last
 }
}
export const datum=124;
export const STEP=20;
const mix=(a,b,t)=>a+(b-a)*t;
const sat=(a,b,c)=>Math.min(c,Math.max(a,b));
const smooth=t=>t*t*(3-2*t);
function cubic(a,b,c,d,t){
 return b+.5*t*(c-a+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)))
}
function row(k,t){return cubic(grid[k-1],grid[k],grid[k+1],grid[k+2],t)}
export function survey(x,z){
 let u=sat((x-x0)/sx,1,W-2.001),v=sat((z-z0)/sz,1,H-2.001);
 let ix=Math.floor(u),iz=Math.floor(v),t=u-ix,k=iz*W+ix;
 return cubic(row(k-W,t),row(k,t),row(k+W,t),row(k+2*W,t),v-iz)*.1
}
const platforms=[[4,-6,38,61],[-139,29,25,46],[65,82,24,52],[1098,-182,54,112],[2191,1186,44,86]].map(([x,z,r,R])=>[x,z,r,R,survey(x,z)-datum]);
// Copernicus is a surface model. Its samples across the pond vary by a few
// metres. Hold the water at the median of a 5 m survey grid in the polygon.
// One lattice diagonal outside the bank keeps the last triangle horizontal.
const shore=pond.edge.map(v=>v*.1);
export const waterline=135.94;
function bankDistance(x,z){
 let hit=false,d2=1e8;
 for(let j=0,i=shore.length-2;j<shore.length;i=j,j+=2){
  const u=shore[i],v=shore[i+1],dx=shore[j]-u,dz=shore[j+1]-v;
  if((v>z)!==(v+dz>z)&&x<u+dx*(z-v)/dz)hit=!hit;
  const t=sat(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
  d2=Math.min(d2,(x-u-dx*t)**2+(z-v-dz*t)**2)
 }
 return hit?0:Math.sqrt(d2)
}
// Work in local metres. The heights are never vertically exaggerated.
// A small level pad at each hero building keeps its steps and base attached.
function sample(x,z){
 let value=survey(x,z)-datum;
 if(x>-570&&x< -140&&z> -1860&&z< -1440){
  const d=bankDistance(x,z);
  if(d<93)return mix(waterline-datum,value,smooth(sat((d-28.5)/64.5,0,1)))
 }
 if(x>-230&&x<2350&&z>-320&&z<1320)for(let [u,v,r,R,h] of platforms){
  if(Math.abs(x-u)>R||Math.abs(z-v)>R)continue;
  let d=Math.hypot(x-u,z-v);
  if(d<r)return h;if(d<R)value=mix(h,value,smooth((d-r)/(R-r)))
 }
 return value
}
const cols=1032,rows=854,cache=new Float32Array(cols*rows);cache.fill(NaN);
export function post(ix,iz){
 let k=ix+510+(iz+450)*cols;
 if(k<0||k>=cache.length||ix< -510||ix>=cols-510)return sample(ix*STEP,iz*STEP);
 let h=cache[k];if(h===h)return h;
 cache[k]=sample(ix*STEP,iz*STEP);return cache[k]
}
export function height(x,z){
 let i=Math.floor(x/STEP),j=Math.floor(z/STEP),u=(x-i*STEP)/STEP,v=(z-j*STEP)/STEP;
 let a=post(i,j),b=post(i+1,j+1);
 if(u>=v)return (1-u)*a+(u-v)*post(i+1,j)+v*b;
 return (1-v)*a+(v-u)*post(i,j+1)+u*b
}
export function grade(x,z,yaw,span=1.5){
 let u=Math.sin(yaw)*span,v=Math.cos(yaw)*span;
 return (height(x-u,z-v)-height(x+u,z+v))/(2*span)
}
export function incline(x,z,yaw){
 let a=grade(x,z,yaw),b=grade(x,z,yaw-Math.PI/2,1.05);
 return [Math.atan(a),Math.atan(b)]
}
// Slice each road, walkway, plaza and road marking along exactly the same
// triangles as the terrain. Independent narrow strips then meet at any slope.
function split(p,a,b,t){
 let neg=[],pos=[],prev=p.at(-1),d=prev[0]*a+prev[2]*b-t;
 for(let q of p){
  let f=q[0]*a+q[2]*b-t;
  if((d<0&&f>0)||(d>0&&f<0)){
   let s=d/(d-f),m=[mix(prev[0],q[0],s),prev[1],mix(prev[2],q[2],s)];neg.push(m);pos.push(m)
  }
  if(f<=0)neg.push(q);
  if(f>=0)pos.push(q);
  prev=q;d=f
 }
 return [neg,pos]
}
export function drape(p,out,clip){
 if(clip){
  let [x,z,r,s]=clip;
  p=split(p,1,0,x)[1];if(p.length<3)return;
  p=split(p,1,0,r)[0];if(p.length<3)return;
  p=split(p,0,1,z)[1];if(p.length<3)return;
  p=split(p,0,1,s)[0];if(p.length<3)return
 }
 let L=Infinity,R=-Infinity,T=L,B=R;
 for(let a of p){if(a[0]<L)L=a[0];if(a[0]>R)R=a[0];if(a[2]<T)T=a[2];if(a[2]>B)B=a[2]}
 if(R-L<.00001||B-T<.00001)return;
 function put(poly){
  if(poly.length<3)return;
  let v=[];for(let a of poly)v.push([a[0],a[1]+height(a[0],a[2]),a[2]]);
  out(v)
 }
 function slice(q,i,j,u,v){
  if(q.length<3)return;
  if(i<u){
   let m=(i+u)>>1,[a,b]=split(q,1,0,(m+1)*STEP);
   slice(a,i,j,m,v);slice(b,m+1,j,u,v)
  }else if(j<v){
   let m=(j+v)>>1,[a,b]=split(q,0,1,(m+1)*STEP);
   slice(a,i,j,u,m);slice(b,i,m+1,u,v)
  }else{
   let flag=0;for(let a of q){let d=a[0]-a[2]-(i-j)*STEP;if(d<-.00001)flag|=1;else if(d>.00001)flag|=2}
   if(flag===3){let [a,b]=split(q,1,-1,(i-j)*STEP);put(a);put(b)}else put(q)
  }
 }
 slice(p,Math.floor(L/STEP),Math.floor(T/STEP),Math.ceil(R/STEP)-1,Math.ceil(B/STEP)-1)
}
export function reliefMap(){
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d'),im=ctx.createImageData(W,H);
 for(let i=0;i<grid.length;i++){
  let h=grid[i]*.1,dx=(grid[i+1]-grid[i-1])*.05/sx,dz=(grid[i+W]-grid[i-W])*.05/sz;
  let t=sat((h-56)/157,0,1),shade=sat((dx+dz)*240,-34,32);
  let edge=Math.floor(h/10)!==Math.floor(grid[i+1]/100)||Math.floor(h/10)!==Math.floor(grid[i+W]/100);
  let l=shade+(edge?12:0);
  im.data.set([22+t*110+l,69+t*40+l,83-t*13+l,255],i*4)
 }
 ctx.putImageData(im,0,0);
 return {c,x:x0-.5*sx,z:z0-.5*sz,w:W*sx,h:H*sz}
}
