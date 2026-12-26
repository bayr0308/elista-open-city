import * as T from 'three';
import {makeWalls,signage} from './facades.js';
import {height,STEP,post,drape} from './terrain.js';
import {random,clamp,TAU} from './geo.js';
export function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex
}
function noise(c,w,h,amount,seed=5211){
 let r=random(seed),im=c.getImageData(0,0,w,h),a=im.data;
 for(let i=0;i<a.length;i+=4){let n=(r()+r()-1)*amount;a[i]+=n;a[i+1]+=n;a[i+2]+=n}c.putImageData(im,0,0)
}
export const asphalt=canvas(512,512,(c,w,h)=>{
 c.fillStyle='#77777b';c.fillRect(0,0,w,h);let r=random(73);
 for(let i=0;i<800;i++){c.fillStyle=i%2?'#ffffff05':'#0a142407';c.beginPath();c.arc(r()*w,r()*h,r()*58,0,TAU);c.fill()}
 for(let i=0;i<47;i++){
  c.strokeStyle='#28252836';c.lineWidth=.85;let x=r()*w,y=r()*h;c.beginPath();c.moveTo(x,y);
  for(let j=0;j<7;j++){x+=r()*10-3;y+=r()*12-4;c.lineTo(x,y)}c.stroke()
 }
 noise(c,w,h,37)
});
export const pave=canvas(512,512,(c,w,h)=>{
 let r=random(322);c.fillStyle='#96908a';c.fillRect(0,0,w,h);
 for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
  let b=178+Math.round(r()*28);c.fillStyle='rgb('+b+','+(b-4)+','+(b-12)+')';c.fillRect(i*64+(j%2)*32+1,j*32+1,62,30);c.fillStyle='#ffffff44';c.fillRect(i*64+(j%2)*32+1,j*32+1,62,1)
 }
 noise(c,w,h,19)
});
export const turf=canvas(512,512,(c,w,h)=>{
 c.fillStyle='#9fab61';c.fillRect(0,0,w,h);let r=random(283);
 for(let i=0;i<5000;i++){c.fillStyle=['#536d2a12','#fff0a023','#617d2522','#8aab3220'][i%4];
 let x=r()*w,y=r()*h,s=r()**2*24+1;c.beginPath();c.arc(x,y,s,0,TAU);c.fill()}
 for(let i=0;i<25000;i++){c.fillStyle=i%2?'#f4ec814a':'#445b2832';c.fillRect(r()*w,r()*h,1+r()*1.7,r()*6)}
 noise(c,w,h,27)
});
const {day:facade,lit:litWindows}=makeWalls(canvas,noise);
const signsTex=signage(canvas);
const lam=(map=null,extra={})=>new T.MeshLambertMaterial({vertexColors:true,map,...extra});
export const mats={facade:lam(facade),flat:lam(),street:lam(asphalt),tile:lam(pave),grass:lam(turf),sign:lam(signsTex),lit:new T.MeshBasicMaterial({vertexColors:true}),decal:lam(null,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),ao:new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3})};
mats.bush=lam(canvas(256,256,(c,w,h)=>{
 c.fillStyle='#8c917b';c.fillRect(0,0,w,h);
 let r=random(311);
 for(let j=0;j<3200;j++){
  c.fillStyle=['#363726','#b9ce91','#b6c09d','#c1ccad','#c5c6b7','#e7e7bf','#b9cbb6','#eef4bd','#e9eee7'][j%9];
  c.beginPath();c.ellipse(r()*w,r()*h,2.5+r()*2,4+r()*4,TAU*r(),0,TAU);c.fill()
 }
 noise(c,w,h,7)
}));
export const signalTime={value:0};
mats.lamps=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
mats.lamps.onBeforeCompile=s=>{
 s.uniforms.phase=signalTime;
 s.fragmentShader='uniform float phase;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float t=mod(phase, 28.0);
 float id=diffuseColor.g>.75 ? 2. : diffuseColor.g>.27 ? 1. : 0.;
 float activeLamp=t<12.?2.:t<14.?1.:t<26.?0.:1.;
 diffuseColor.rgb*=abs(activeLamp-id)<.1?1.32:.048;
 `)
};
export const clipRange={value:5};
for(let m of [mats.flat,mats.facade,mats.sign]){
 m.onBeforeCompile=shader=>{
  shader.uniforms.nearClip=clipRange;
  shader.fragmentShader='uniform float nearClip;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(1./gl_FragCoord.w<nearClip && abs(gl_FragCoord.z)<1.){
    vec2 coord=gl_FragCoord.xy;
    float f=1./gl_FragCoord.w/nearClip;
    if(f<.84||fract(dot(floor(coord),vec2(.65,.39)))>(f-.84)*6.25)discard;
   }
  `);
 }
}
export function nightMats(on){
 mats.pool.visible=on;
 mats.facade.emissive.setScalar(on?1.12:0);mats.facade.emissiveMap=litWindows;mats.facade.needsUpdate=true;
 mats.sign.emissive.setScalar(on?.48:0);mats.sign.emissiveMap=on?signsTex:null;mats.sign.needsUpdate=true
}
const aura=canvas(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'#ffe7b494');g.addColorStop(.31,'#ffdea75d');g.addColorStop(.72,'#e5b4671f');g.addColorStop(1,'#ffbd5200');
 c.fillStyle=g;c.fillRect(0,0,128,128)
});
mats.pool=new T.MeshBasicMaterial({map:aura,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const colorCache=new Map();
export function rgb(x){
 if(typeof x!=='number'&&typeof x!=='string')return x;
 if(!colorCache.has(x))colorCache.set(x,new T.Color(x).toArray());
 return colorCache.get(x)
}
export function tint(x,amt){return rgb(x).map(a=>a*amt)}
export class Batch {
 constructor(terrain=false){this.b={};this.terrain=terrain;this.base=0;this.clip=null;this.grove=[]}
 ground(i,j,size){
  const b=this.buf('grass'),count=size/STEP,first=b.p.length/3,skip=count+1;
  for(let n=0;n<=count;n++)for(let m=0;m<=count;m++){
   let x=i+m*STEP,z=j+n*STEP,h=height(x,z),k=first+n*skip+m;
   b.p.push(x,h-.16,z);b.uv.push(x/12,z/12);
   let t=.99+.13*Math.cos(x*.023+z*.007)*Math.sin(z*.038)+.07*Math.sin(x*.056+z*.08);
   b.col.push(t*1.04,t,t*.87);
   if(m<count&&n<count)b.i.push(k,k+skip,k+skip+1,k,k+skip+1,k+1)
  }
 }
 surface(id,p,col,scale){
  let put=q=>this.poly(id,q,col,scale?q.flatMap(t=>[t[0]/scale,t[2]/scale]):null);
  if(this.terrain)drape(p,put,this.clip);else put(p)
 }
 buf(id){return this.b[id]??(this.b[id]={p:[],uv:[],col:[],i:[]})}
 poly(id,verts,color,uv,rev=false,col2=null){
  let b=this.buf(id),i=b.p.length/3,cc=rgb(color),dd=col2?rgb(col2):cc;
  for(let j=0;j<verts.length;j++){
   let c=j>=2?dd:cc,v=verts[j];b.p.push(v[0],v[1]+this.base,v[2]);b.col.push(...c);
   if(uv)b.uv.push(uv[2*j],uv[2*j+1])
  }
  for(let j=2;j<verts.length;j++)if(rev)b.i.push(i,i+j,i+j-1);else b.i.push(i,i+j-1,i+j)
 }
 floor(id,p,y,col=0xffffff,scale=0,roof=false){
  if(this.terrain&&!roof){
   let pts=[];for(let i=0;i<p.length;i+=2)pts.push(new T.Vector2(p[i],p[i+1]));
   let indices=T.ShapeUtils.triangulateShape(pts,[]);
   for(let [a,q,d] of indices)this.surface(id,[a,d,q].map(k=>[pts[k].x,y,pts[k].y]),col,scale);
   return
  }
  let b=this.buf(id),idx=b.p.length/3,pts=[],c=rgb(col);
  for(let i=0;i<p.length;i+=2){b.p.push(p[i],y+this.base,p[i+1]);b.col.push(...c);if(scale)b.uv.push(p[i]/scale,p[i+1]/scale);pts.push(new T.Vector2(p[i],p[i+1]))}
  for(let [a,q,d] of T.ShapeUtils.triangulateShape(pts,[]))b.i.push(idx+a,idx+d,idx+q)
 }
 strip(id,x,z,dx,dz,w,len,y,color,scale=0){
  let a=dx*len*.5,b=dz*len*.5,u=-dz*w*.5,v=dx*w*.5;
  let p=[[x-a-u,y,z-b-v],[x-a+u,y,z-b+v],[x+a+u,y,z+b+v],[x+a-u,y,z+b-v]];
  this.surface(id,p,color,scale)
 }
 disc(id,x,z,r,y,color,scale=0,n=12){
  let p=[];
  for(let j=0;j<n;j++){let a=j*TAU/n;p.push([x+Math.sin(a)*r,y,z+Math.cos(a)*r])}
  this.surface(id,p,color,scale)
 }
 box(x,y,z,w,h,d,col,yaw=0,id='flat',under=false){
  let a=Math.cos(yaw),b=Math.sin(yaw),u=w*.5,v=d*.5,B=y-h/2,H=y+h/2;
  let p=[[x-a*u-b*v,B,z+b*u-a*v],[x+a*u-b*v,B,z-b*u-a*v],[x+a*u+b*v,B,z-b*u+a*v],[x-a*u+b*v,B,z+b*u+a*v]],q=p.map(t=>[t[0],H,t[2]]);
  for(let i=0;i<4;i++){let k=(i+1)%4;this.poly(id,[p[i],q[i],q[k],p[k]],col)}
  this.poly(id,q,col,null,true);if(under)this.poly(id,p,col)
 }
 pole(x,z,r,R,h,y,col,n=8,offX=0,offZ=0){
  let p=[],q=[];
  for(let i=0;i<n;i++){let a=i*TAU/n,s=Math.sin(a),c=Math.cos(a);p.push([x+s*r,y,z+c*r]);q.push([x+offX+s*R,y+h,z+offZ+c*R])}
  for(let i=0;i<n;i++){let k=(i+1)%n;this.poly('flat',[p[i],p[k],q[k],q[i]],col,null,false,tint(col,1.08))}
  if(R>0)this.poly('flat',q,col)
 }
 shadow(x,z,r,s=r,alpha=.27,y=.002){
  let b=this.buf('ao'),i=b.p.length/3;b.p.push(x,y+(this.terrain?height(x,z):0),z);b.col.push(.013,.012,.021,alpha);
  for(let j=0;j<10;j++){let a=j*TAU/10;let X=x+r*Math.sin(a),Z=z+s*Math.cos(a);b.p.push(X,y+(this.terrain?height(X,Z):0),Z);b.col.push(.013,.012,.021,0);b.i.push(i,i+j+1,i+1+(j+1)%10)}
 }
 light(x,z,r,intensity){
  const quad=[[x-r,.025,z-r],[x-r,.025,z+r],[x+r,.025,z+r],[x+r,.025,z-r]];
  drape(quad,q=>this.poly('pool',q,[intensity,intensity,intensity],q.flatMap(p=>[(p[0]-x)/(2*r)+.5,(p[2]-z)/(2*r)+.5])))
 }
 finish(shadows=true){
  let group=new T.Group();group.userData.trees=this.grove;
  for(let [id,b] of Object.entries(this.b)){
   let g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('color',new T.Float32BufferAttribute(b.col,id==='ao'?4:3));g.setIndex(b.i);
   if(b.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
   if(!mats[id].isMeshBasicMaterial)g.computeVertexNormals();
   g.computeBoundingSphere();let mesh=new T.Mesh(g,mats[id]);mesh.castShadow=shadows&&(id==='flat'||id==='facade'||id==='bush');mesh.receiveShadow=!mats[id].isMeshBasicMaterial;mesh.matrixAutoUpdate=false;if(id==='ao')mesh.renderOrder=1;group.add(mesh)
  }
  this.b={};return group
 }
}
export function makeSky(scene){
 const map=canvas(512,512,(c,w,h)=>{
  let r=random(115),img=c.createImageData(w,h);
  for(let s=4;s<=256;s*=2){
   let a=Array.from({length:s*s},r),v=(x,y)=>a[(x%s)+(y%s)*s],f=val=>val*val*(3-2*val);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let u=x*s/w,t=y*s/h,i=Math.floor(u),j=Math.floor(t),a1=f(u-i),b1=f(t-j),n=(v(i,j)*(1-a1)+v(i+1,j)*a1)*(1-b1)+(v(i,j+1)*(1-a1)+v(i+1,j+1)*a1)*b1;
    let k=4*(y*w+x);img.data[k]+=n*85*Math.pow(4/s,.53);img.data[k+3]=255
   }
  }c.putImageData(img,0,0)
 });map.colorSpace=T.NoColorSpace;
 const uniforms={clouds:{value:map},haze:{value:new T.Color()},zenith:{value:new T.Color()},sun:{value:new T.Vector3()},light:{value:new T.Color()},time:{value:0},stars:{value:0}};
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms,
 vertexShader:`varying vec3 d;
 void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
 fragmentShader:`uniform sampler2D clouds;
 uniform vec3 haze,zenith,sun,light;
 uniform float time,stars; varying vec3 d;
 void main(){
  vec3 v=normalize(d);float h=max(v.y,0.);
  vec3 col=mix(haze,zenith,pow(smoothstep(.0,.56,h),.36));
  vec2 uv=v.xz/(h+.055)*.06+vec2(.65+time*.00024,.18);
  float m=texture2D(clouds,uv).r*.8+texture2D(clouds,uv*3.1).r*.2;
  float c=smoothstep(.554,.712,m)*smoothstep(.02,.17,h);
  col=mix(col,mix(haze,light,smoothstep(.54,.65,m)),c*.92);
  float sd=max(0.,dot(v,sun));
  col+=light*(.34*pow(sd,9.)+.36*pow(sd,90.)+.57*pow(sd,1050.)+1.6*smoothstep(.99964,.99978,sd));
  if(stars>.1){vec2 p=floor(v.xz/(h+.1)*450.);float n=fract(sin(dot(p,vec2(67.1,13.2)))*4500.);col+=smoothstep(.997,1.,n)*smoothstep(.1,.45,h)*.6;}
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`});
 let mesh=new T.Mesh(new T.SphereGeometry(900,32,18),mat);mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh);
 return {mesh,uniforms}
}
