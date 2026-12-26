import {features,lots,polygon,nearRoad,penetration,random,clamp,TAU,grid,streets,dist} from './geo.js';
import {height} from './terrain.js';
import {tint} from './art.js';
import {signUV,wallUV} from './facades.js';

const grey=0x4e5658,black=0x192329,white=0xfafff7;
const steel=[0x4d7864,0x8c4a3b,0x495867,0x985444,0x5f7578,0x486553,0x7f847d];
function plaque(b,x,z,dx,dz,bottom,top,w,texture){
 let W=dx*w*.5,D=dz*w*.5;
 b.poly('sign',[[x-W,bottom,z-D],[x+W,bottom,z+D],[x+W,top,z+D],[x-W,top,z-D]],white,signUV(texture))
}
function closed(b,x,z,X,Z,r){
 let d=Math.hypot(X-x,Z-z),a=(X-x)/d*r,q=(Z-z)/d*r;
 (b.obstacles??=[]).push(polygon([x-q,z+a,X-q,Z+a,X+q,Z-a,x+q,z-a]))
}
function barrier(b,x,z,X,Z,color,wall,post,gate=false){
 let d=Math.hypot(X-x,Z-z);if(d<.26)return;
 let dx=(X-x)/d,dz=(Z-z)/d,y=height(x,z),Y=height(X,Z);
 const h=gate?1.84:wall?2.06:1.67;
 const a=-Math.atan2(dz,dx);
 let uv=wallUV(0,wall?2:15,Math.max(1,Math.round(d/(wall?3.3:1.12))));
 let trim=wall?0x995948:gate?0x473b32:0x56595c;
 if(post){
  b.box(x,y+h/2-.06,z,wall?.39:.18,h+.26,wall?.39:.18,wall?0xaa7959:trim,a);
  b.box(x,y+h+.09,z,wall?.46:.23,.095,wall?.46:.23,wall?0xe0c7a2:0xb4b3ad,a)
 }
 for(let s of [-1,1]){
  let u=-dz*s*.057,v=dx*s*.057;
  b.poly('facade',[[x+u,y-.16,z+v],[X+u,Y-.16,Z+v],[X+u,Y+h,Z+v],[x+u,y+h,z+v]],tint(color,.66),uv,s===-1,color);
  b.poly('flat',[[x+u,y+h-.07,z+v],[X+u,Y+h-.07,Z+v],[X+u,Y+h+.016,Z+v],[x+u,y+h+.016,z+v]],trim,null,s===-1)
 }
 b.poly('flat',[[x+dz*.06,y+h+.012,z-dx*.06],[x-dz*.06,y+h+.012,z+dx*.06],[X-dz*.06,Y+h+.012,Z+dx*.06],[X+dz*.06,Y+h+.012,Z-dx*.06]],trim);
 closed(b,x,z,X,Z,.068)
}
function blocked(x,z,r){
 for(let a of streets.at(x,z)){
  let t=clamp((x-a.a.x)*a.dx+(z-a.a.z)*a.dz,0,a.len);
  if(Math.hypot(x-a.a.x-t*a.dx,z-a.a.z-t*a.dz)<a.w*.5+r)return true
 }
 return false
}
// OSM barrier segments, clipped at through paths to keep entrances traversable.
function rail(b,x,z,X,Z){
 let d=Math.hypot(X-x,Z-z),a=-Math.atan2(Z-z,X-x);
 let c=0x46534d;
 for(let f of [0,.5,1]){
  let u=x+f*(X-x),v=z+f*(Z-z),y=height(u,v);
  b.pole(u,v,.047,.046,1.18,y-.16,c,6);
  b.pole(u,v,.079,.048,.077,y+1.01,0xc49136,6)
 }
 for(let y of [.15,.86,.98])b.box((x+X)/2,height((x+X)/2,(z+Z)/2)+y,(z+Z)/2,d,.044,.055,c,a);
 let count=Math.max(2,Math.round(d/.23));
 for(let j=1;j<count;j++){
  let t=j/count,u=x+t*(X-x),v=z+t*(Z-z);
  b.box(u,height(u,v)+.51,v,.026,.713,.026,c,a)
 }
 closed(b,x,z,X,Z,.05)
}
function fences(b,x,z){
 for(let seg of lots.at(x,z)){
  let {x:a,z:q,u,v,d,wall}=seg,dx=(u-a)/d,dz=(v-q)/d;
  if(a>=986&&a<1213&&q>=-295&&q< -56&&u>=986&&u<1213&&v>=-295&&v< -56)continue;
  let n=Math.ceil(d/3.64),len=d/n;
  let color=wall?0xe5ddd7:steel[Math.abs(Math.floor(a*.11+q*.17))%steel.length];
  for(let i=0;i<n;i++){
   let l=a+dx*i*len,t=q+dz*i*len,w=l+dx*len,h=t+dz*len;
   if(blocked((l+w)/2,(t+h)/2,.58)||blocked(l,t,.16)||blocked(w,h,.16))continue;
   if(penetration((l+w)/2,(t+h)/2,.05))continue;
   if(Math.hypot(l,t)<90)rail(b,l,t,w,h);
   else barrier(b,l,t,w,h,color,wall,true)
  }
 }
}
// A short path from the lintel to the verge and a front yard for low-rise homes.
// This layer is decorative. Surveyed walls take precedence over inferred ones.
export function frontage(b,o,e,house,apartment,retail){
 let {a,q,dx,dz,nx,nz,d,st}=e;
 let rng=random(o.seed+5711);
 if(d<5||!st||st.d>25||!e.road)return;
 let old=b.base;b.base=0;
 const W=st.r.w*.5;
 let len=(st.x-a)*nx+(st.z-q)*nz-W;
 let delta=(st.x-a)*dx+(st.z-q)*dz;
 let tx=a+nx*(len*.5),tz=q+nz*(len*.5);
 if(len>1.3&&len<26&&Math.abs(delta)<.42*len&&!penetration(tx,tz,.52)){
  const width=house?1.35:retail?Math.min(d,8.7):2.15;
  b.strip('tile',tx,tz,nx,nz,width,len+.05,-.076,house?0xcfc7b8:0xe9e5e0,4.2);
  if(house&&len>4.65&&len<19&&d>6.95){
   let s=Math.min(9,len-2),X=a+nx*s,Z=q+nz*s;
   let existing=lots.near(X,Z,20),paint=steel[Math.floor(rng()*steel.length)];
   const point=u=>[X+dx*u,Z+dz*u];
   let hasWall=false;
   for(let f of existing){
    let u=clamp(((X-f.x)*(f.u-f.x)+(Z-f.z)*(f.v-f.z))/(f.d*f.d),0,1);
    if(Math.hypot(X-f.x-(f.u-f.x)*u,Z-f.z-(f.v-f.z)*u)<6){hasWall=true;break}
   }
   if(!hasWall){
    let w=Math.min(d*.5+.35,10.6);
    for(let side of [-1,1]){
     for(let k=1.04;k<w-.38;k+=3.14){
      let [u,v]=point(k*side),[U,V]=point(Math.min(w,k+3.14)*side);
      if(!blocked(u,v,.6)&&!blocked(U,V,.45)&&!penetration((u+U)/2,(v+V)/2,.33))
       barrier(b,u,v,U,V,paint,false,true,k===1.04&&side===1)
     }
     let [u,v]=point(side*w);
     if(!blocked(u,v,.45))b.box(u,height(u,v)+.85,v,.26,1.94,.26,0xa88065,-Math.atan2(dz,dx))
    }
   }
   let u=a+nx*s*.48+dx*d*.27,v=q+nz*s*.48+dz*d*.27;
   if(s>3.9&&!blocked(u,v,.6)&&!penetration(u,v,1.2)){
    b.grove.push({x:u,y:height(u,v)-.15,z:v,h:4.7+rng()*2.49,pop:false,seed:o.seed>>>0});
    b.shadow(u,v,1.85,1.85,.35);(b.obstacles??=[]).push([u,v,.155])
   }
  }
 }
 b.base=old
}
function bus(b,f){
 let r=nearRoad(f.x,f.z,false,27,v=>v.kind<=5);
 if(!r||r.d>30)r=nearRoad(f.x,f.z,false,24);
 if(!r||r.d>30)return;
 let sign=(f.z-r.z)*r.r.dx-(f.x-r.x)*r.r.dz<0?-1:1;
 let dx=-r.r.dx*sign,dz=-r.r.dz*sign,nx=-dz,nz=dx;
 let d=r.r.w*.5+2.35;
 let x=r.x-nx*d,z=r.z-nz*d;
 if(penetration(x,z,1.1)||blocked(x,z,.24)&&nearRoad(x,z)?.d<r.r.w*.5+.65)return;
 let a=-Math.atan2(dz,dx),px=(u,v)=>x+u*dx+v*nx,pz=(u,v)=>z+u*dz+v*nz;
 const box=(u,y,v,w,h,l,c,under=false)=>b.box(px(u,v),y,pz(u,v),w,h,l,c,a,'flat',under);
 b.strip('tile',x,z,dx,dz,3.54,8.74,-.046,0xdfd7c6,5.4);
 b.base=height(x,z);
 for(let side of [-1,1]){
  for(let v of [-.78,.76])box(side*2.35,1.29,v,.1,2.95,.104,grey);
  box(side*2.35,1.49,-.13,.052,1.75,1.36,0x779ba7);
  box(side*2.35,2.43,-.12,.12,.095,1.45,grey);
  box(side*1.35,.2,-.33,.16,.46,.36,black);
  box(side*1.18,1.4,-.79,.084,2.67,.09,grey);
  closed(b,px(side*2.35,-.78),pz(side*2.35,-.78),px(side*2.35,.76),pz(side*2.35,.76),.08)
 }
 box(0,1.38,-.805,4.74,2.36,.096,0x8faab1);
 box(0,2.75,.12,5.29,.17,2.27,0x365782,true);
 box(0,2.56,1.17,5.13,.43,.13,white,true);
 plaque(b,px(0,1.247),pz(0,1.247),dx,dz,2.37,2.77,5.04,'b'+(f.name||'Элиста'));
 for(let j=0;j<3;j++)box(0,.485,-.54+j*.16,3.57,.087,.148,0xc17a45);
 box(0,.9,-.64,3.58,.26,.09,0xca8347);
 closed(b,px(-2.39,-.56),pz(-2.39,-.56),px(2.39,-.56),pz(2.39,-.56),.48);
 let tx=px(2.96,1.27),tz=pz(2.96,1.27);
 b.pole(tx,tz,.056,.046,3.16,-.21,grey,6);
 for(let s of [-1,1])plaque(b,tx+dx*.065*s,tz+dz*.065*s,-nx*s,-nz*s,2.18,3.09,.73,'bus');
 b.shadow(x,z,4.04,2.53,.39);b.base=0
}
function crossing(b,f,signals){
 let hit=nearRoad(f.x,f.z,false,10,r=>r.kind<=5);
 if(!hit||hit.d>3.6)return;
 let {x,z,r}=hit,{dx,dz,w}=r;
 if(!signals){
  for(let s=-w*.5+.65;s<w*.5-.27;s+=1.02)
   b.strip('decal',x-dz*s,z+dx*s,dx,dz,.49,3.65,-.001,0xf5f2e3)
 }
 for(let s of [-1,1]){
  const offset=signals?Math.max(w*.5+2.3,6.3):2.34;
  const X=x-dz*s*(w*.5+.86)-dx*s*offset,Z=z+dx*s*(w*.5+.86)-dz*s*offset;
  if(penetration(X,Z,.38))continue;
  const hit=nearRoad(X,Z);
  if(hit&&hit.d<hit.r.w*.5+.22)continue;
  b.base=height(X,Z);
  b.pole(X,Z,signals?.104:.061,.048,signals?4.7:3.47,-.25,signals?grey:0x8d9598,6);
  if(signals){
   const a=-Math.atan2(dx,-dz);
   b.box(X,3.72,Z,.56,1.46,.32,black,a,'flat',true);
   for(let j=0;j<3;j++){
    let k=3.72+(1-j)*.44;
    const ring=[];
    for(let n=0;n<12;n++){
     let ang=TAU*n/12,u=.165*Math.cos(ang),v=.165*Math.sin(ang);
     ring.push([X+dz*s*u-dx*s*.166,k+v,Z-dx*s*u-dz*s*.166])
    }
    b.poly('lamps',ring,[0xf43220,0xffb400,0x27ec82][j],null,true);
    b.box(X-.23*dx*s,k+.199,Z-.23*dz*s,.44,.048,.28,black,a,'flat',true)
   }
  }else{
   b.box(X,2.8,Z,.886,.886,.078,grey,-Math.atan2(dx,-dz),'flat',true);
   for(let t of [-1,1])plaque(b,X+.05*dx*t,Z+.05*dz*t,dz*t,-dx*t,2.36,3.24,.88,'cross')
  }
  (b.obstacles??=[]).push([X,Z,.086]);
  b.base=0
 }
}
export function furniture(b,x,z,tree,seed){
 fences(b,x,z);
 for(let f of features.at(x,z)){
  if(f.type===2)bus(b,f);
  else if(f.type===3)tree(b,f.x,f.z,6+seed()*3.5,seed,true,seed()<.4);
  else crossing(b,f,f.type===1)
 }
}

export function templeFence(b){
 // The four surveyed sides are split at the entrances. Each side has 27
 // white finials, including the first corner but excluding the last.
 const corners=[[1029,-57],[1205,-96],[1174,-294],[987,-253]];
 const doors=[[1122,-78.4],[1195,-204],[1081,-274],[1006,-163]];
 for(let k=0;k<4;k++){
  let A=corners[k],B=corners[(k+1)%4],D=doors[k];
  for(let n=0;n<2;n++){
   let M=n?B:A,N=D;
   let dx=N[0]-M[0],dz=N[1]-M[1],L=Math.hypot(dx,dz);
   dx/=L;dz/=L;
   let count=n?13:14,d=(L-(k===0?8.23:5.86))/count,angle=-Math.atan2(dz,dx);
   let X=M[0]+dx*d*count,Z=M[1]+dz*d*count;
   closed(b,M[0],M[1],X,Z,.113);
   for(let j=0;j<count;j++){
    let x=M[0]+dx*d*j,z=M[1]+dz*d*j,X=x+dx*d,Z=z+dz*d;
    let u=x+(n?dx*d:0),v=z+(n?dz*d:0),base=height(u,v);
    let warm=0xfffaeb,cap=0xffbb33,dark=0x594744;
    b.box(u,base+.71,v,.73,1.96,.73,warm,angle);
    b.box(u,base+1.73,v,.94,.18,.94,0x993328,angle);
    b.box(u,base+1.92,v,.82,.22,.82,warm,angle);
    b.pole(u,v,.31,.43,.48,base+2,warm,8);
    b.pole(u,v,.43,.22,.19,base+2.48,warm,8);
    b.pole(u,v,.19,.055,.55,base+2.67,cap,8);
    b.pole(u,v,.197,.16,.08,base+3.1,cap,8);
    let a=height(x,z),q=height(X,Z);
    for(let [lo,hi,hue] of [[-.19,.28,0x977867],[.28,.41,warm],[.48,.55,dark],[1.51,1.58,dark],[1.71,1.77,0xa77833]]){
     let p=[[x,a+lo,z],[X,q+lo,Z],[X,q+hi,Z],[x,a+hi,z]];
     b.poly('flat',p,hue);b.poly('flat',p,hue,null,true)
    }
    const bars=Math.ceil(d/.33);
    for(let h=1;h<bars;h++){
     let t=h/bars,Y=a+(q-a)*t,P=x+dx*t*d,Q=z+dz*t*d;
     let p=[[P-dx*.022,Y+.38,Q-dz*.022],[P+dx*.022,Y+.38,Q+dz*.022],[P+dx*.022,Y+1.8,Q+dz*.022],[P-dx*.022,Y+1.8,Q-dz*.022]];
     b.poly('flat',p,dark);b.poly('flat',p,dark,null,true);
     if(h%2===0)b.pole(P,Q,.078,.001,.21,Y+1.77,cap,4)
    }
   }
  }
 }
}

// Decorative residential distribution lines. Each continuous OSM way keeps
// the same pole spacing even where its segments cross a streaming boundary.
export function utilities(b,r){
 if((r.kind!==4&&r.kind!==5)||Math.abs(r.x)+Math.abs(r.z)<385)return;
 const step=32.4;
 const pole=(seg,t)=>{
  const side=seg.n%2?1:-1,d=(seg.w*.5+2.17)*side;
  const x=seg.a.x+seg.dx*t-seg.dz*d,z=seg.a.z+seg.dz*t+seg.dx*d;
  if(blocked(x,z,.14)||penetration(x,z,.62))return;
  return {x,z,y:height(x,z),dx:seg.dx,dz:seg.dz}
 };
 for(let t=(step+10.17-r.offset%step)%step;t<r.len;t+=step){
  let p=pole(r,t);if(!p)continue;
  const {x,y,z,dx,dz}=p,rot=-Math.atan2(dx,-dz);
  b.pole(x,z,.172,.095,7.88,y-.37,0x928e82,7);
  b.pole(x,z,.181,.178,1.01,y-.29,0x756f64,7);
  b.box(x,y+7.13,z,1.7,.117,.123,grey,rot);
  for(let k of [-.68,0,.68])b.pole(x-dz*k,z+dx*k,.061,.061,.19,y+7.18,0xbec5ba,5);
  (b.obstacles??=[]).push([x,z,.162]);
  let u=t+step,e=r;
  while(e&&u>=e.len){u-=e.len;e=e.next}
  if(!e)continue;
  let q=pole(e,u);if(!q)continue;
  let length=dist(p,q);if(length<13||length>40)continue;
  for(let k of [-.68,0,.68]){
   let ax=x-dz*k,az=z+dx*k,bx=q.x-q.dz*k,bz=q.z+q.dx*k;
   const cord=(f,h)=>[ax+(bx-ax)*f,y+7.365+(q.y-y)*f-3.63*f*(1-f)+h,az+(bz-az)*f];
   for(let j=0;j<7;j++){
    let a=j/7,d=(j+1)/7;
    let points=[cord(a,0),cord(d,0),cord(d,.024),cord(a,.024)];
    b.poly('flat',points,0x262525);b.poly('flat',points,0x262525,null,true)
   }
  }
 }
}
