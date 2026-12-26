import {frontage} from './street.js';
import {height} from './terrain.js';
import {random,nearRoad,clamp,inside} from './geo.js';
import {tint} from './art.js';
import {signUV,wallUV,namesByShop,generic} from './facades.js';

const pick=(l,r)=>l[Math.floor(r()*l.length)];
const roofs=[0x903d32,0x854643,0x9a4936,0x597272,0x386559,0x486076,0x4e5e70,0x7d7e7b,0x8c8274];
const verandas=[0xf1dfbc,0xf5ebd7,0x86a8b7,0x5c848c,0x90725e,0xd3c2a8,0x9e573e,0xe8c368,0x9ab3a4];
const finishes=[0xfffdf3,0xfffcf8,0xfff9f0,0xfff8eb,0xecefe8,0xf6ebdc];
const snow=0xfffdfa;
function roofHouse(b,p,roof,h,x,z,area,near){
 let L=0,c=0,s=0;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  let a=p[i]-p[j],u=p[i+1]-p[j+1],d=Math.hypot(a,u);
  if(d>L){L=d;c=a/d;s=u/d}
 }
 let u=Infinity,v=u,U=-u,V=-u;
 for(let i=0;i<p.length;i+=2){
  let a=(p[i]-x)*c+(p[i+1]-z)*s,q=(p[i+1]-z)*c-(p[i]-x)*s;
  u=Math.min(u,a);U=Math.max(U,a);v=Math.min(v,q);V=Math.max(V,q)
 }
 if(area/((U-u)*(V-v))<.86)return false;
 const pos=(a,q,y)=>[x+a*c-q*s,h+y,z+a*s+q*c];
 const add=(pts,col)=>b.poly('flat',pts,col,null,true);
 let pad=near?.38:.23;
 u-=pad;U+=pad;v-=pad;V+=pad;
 let m=(v+V)*.5,rise=clamp((V-v)*.25,1.12,3.8),wide=(U-u)*.3;
 let hip=Math.min((V-v)*.35,wide);
 let A=pos(u,v,0),B=pos(U,v,0),C=pos(U,V,0),D=pos(u,V,0);
 let a=pos(u+hip,m,rise),q=pos(U-hip,m,rise);
 add([A,B,q,a],roof);add([B,C,q],roof);add([C,D,a,q],roof);add([D,A,a],roof);
 if(near){
  let angle=-Math.atan2(s,c);
  let [X,Y,Z]=pos((u+U)/2,m,rise);
  b.box(X,Y,Z,U-u-2*hip+.15,.125,.18,tint(roof,.9),angle);
  let [ax,ay,az]=pos(U-hip-1.6,m-.75,rise);
  b.box(ax,ay-.33,az,.59,2.1,.55,0xd8be9f,angle);
  b.box(ax,ay+.77,az,.74,.15,.68,0x545353,angle);
  for(let f of [v,V]){
   let [wx,wy,wz]=pos((u+U)/2,f,0);
   b.box(wx,wy-.1,wz,U-u+.05,.22,.11,0xdfd7ca,angle,'flat',true);
   for(let j=0;j<2;j++){
    let [x0,y0,z0]=pos(j?U-.53:u+.53,f+.26*Math.sign(m-f),-.12);
    b.pole(x0,z0,.065,.065,h+.4,-.54,0x927c66,6)
   }
  }
  for(let j=u+hip;j<U-hip;j+=.91){
   for(let f of [v,V]){
    let slope=f===v?1:-1;
    b.poly('flat',[pos(j,f,.015),pos(j,m,rise+.016),pos(j+.032,m,rise+.016),pos(j+.032,f,.015)],tint(roof,.59),null,slope<0)
   }
  }
 }
 return true
}
export function density(o){
 if(o.levels>0)return o.levels;
 let r=random(o.seed),{kind,area,x,z,year,street}=o;
 let central=Math.abs(x)<600&&Math.abs(z)<320;
 if(kind===1)return year>2000&&area>120||r()<.13?2:1;
 if(kind===2)return area<300?3:year&&year<1960?2:/[1-9]-й микрорайон/.test(street)&&area>1080&&r()<.26?9:5;
 if(kind===3)return 1;
 if(kind===4)return area>620?2:1;
 if(kind===5)return area>500?3:2;
 if(area<166)return 1;
 if(area<315)return o.num?2:1;
 if(o.shop)return area>550?3:1;
 if(central)return 3+Math.floor(r()*3);
 if((o.num||/микрорайон/.test(street))&&area>470)return 5;
 return area>950?3:2
}
export function building(b,o,near){
 const {kind,p,area,cw,x:cx,z:cz,year}=o;
 const rng=random(o.seed),floors=density(o),garage=kind===3;
 const home=floors<3&&!garage&&kind!==4&&kind!==5&&(area<315||kind===1);
 const flats=kind===2||kind===0&&floors>=3;
 const newer=year>2001||(!year&&(/([8-9]|10)-й микрорайон/.test(o.street)||floors>=8&&rng()<.34));
 const panel=flats&&!newer&&(floors>=6||(!year||year>1966)&&rng()<.37);
 const style=garage?0:kind===5?4:kind===4?5:home?(rng()<.5?7:8):panel?1:newer?14:flats?pick([3,3,2,3,6],rng):pick([4,3,7,6],rng);
 const base=garage?.26:home?.48:flats?.76:.6,level=garage?2.54:flats?3.02:3.26;
 const h=base+floors*level+.21,roof=home?pick(roofs,rng):newer?0x535f68:0x878787;
 const col=pick(finishes,rng),trim=pick([0xede6d7,0xf0eee5,0xe9ddd2,0xe3dec7],rng);
 const plinth=pick([0x857869,0x7c746f,0x918b87,0x6a6d6c,0x92715e],rng);
 const accent=pick(newer?[0xa45333,0x464e5a,0x975e46]:[0x95afb2,0xb7c7bd,0xebb96b,0x9ba5a9,0xc0ad8e,0xb27258],rng);
 const edges=[];let longest=0;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  let x=p[i],z=p[i+1],X=p[j],Z=p[j+1];if(!cw){[x,X]=[X,x];[z,Z]=[Z,z]}
  let d=Math.hypot(X-x,Z-z);if(d<.05)continue;
  let dx=(X-x)/d,dz=(Z-z)/d,nx=-dz,nz=dx;
  let a=(x+X)/2,q=(z+Z)/2;longest=Math.max(longest,d);
  let st=near&&d>4?nearRoad(a+nx*4,q+nz*4,false,22):null;
  let road=st&&st.d<25&&((st.x-a)*nx+(st.z-q)*nz>0);
  let shopDist=o.shop?Math.hypot(o.shop.x-a,o.shop.z-q):0;
  let score=d>=5?(road?50:0)+Math.min(d,22)-shopDist-(st?st.d*.2:5):-Infinity;
  edges.push({x,z,X,Z,dx,dz,nx,nz,d,a,q,road,st,score})
 }
 let front=edges.reduce((top,t)=>!top||t.score>top.score?t:top,null);
 let off=Math.floor(rng()*16);
 for(let e of edges){
  let {x,z,X,Z,dx,dz,nx,nz,d,a,q,road,st}=e;
  let r=random(o.seed+Math.floor(x*273)-Math.floor(z*719));
  const ang=-Math.atan2(dz,dx);
  const ax=(u,v)=>a+nx*v+dx*u,az=(u,v)=>q+nz*v+dz*u;
  const block=(u,y,v,w,dy,dz,color,under=false)=>b.box(ax(u,v),y,az(u,v),w,dy,dz,color,ang,'flat',under);
  const face=(id,y,Y,color,uv,expand=0,col2=null,w=d,shift=0)=>{
   let U=shift-w*.5,V=shift+w*.5;
   b.poly(id,[[ax(U,expand),y,az(U,expand)],[ax(V,expand),y,az(V,expand)],[ax(V,expand),Y,az(V,expand)],[ax(U,expand),Y,az(U,expand)]],color,uv,false,col2)
  };
  let foot=Math.min(-.46,Math.min(height(x,z),height(X,Z))-b.base-.62);
  face('flat',foot,base+.04,tint(plinth,.54),null,.012,plinth);
  const count=Math.max(1,Math.round(d/(home?3.06:flats?3.13:3.65))),bay=d/count;
  let end=flats&&d<16.8&&longest>24&&d>6;
  let blank=garage||end&&(panel||r()<.69);
  let retail=!home&&!garage&&e===front&&(o.shop||kind===4||flats&&road&&st.r.kind<=3&&d>18&&r()>.43);
  if(d<1.8)face('flat',base,h,style===2||style===8?0xda9b7b:0xe1d7c6,null,0,trim);
  else{
   for(let f=0;f<floors;f++){
    let y=base+level*f,tex=retail&&!f?5:blank?(panel||garage?0:9):style;
    face('facade',y,y+level+.008,tint(col,f?.94:.74),wallUV(off+(f*3)%17,tex,count),0,tint(col,f===floors-1?.86:1.04))
   }
  }
  face('flat',h-.23,h+.09,home?roof:trim,null,.012,null,d+.015);
  if(!near)continue;
  face('flat',base-.14,base+.08,tint(plinth,1.29),null,.034);
  if(d<2.1)continue;
  block(0,h-.06,.1,d+.22,.26,.23,home?trim:0xe0dacf,true);
  if(!home&&floors>2)block(0,h+.115,.04,d+.33,.08,.35,0x716e69);
  if(d>6.1&&(!home||p.length!==8)){
   let s=-d*.5+.32;
   b.pole(ax(s,.08),az(s,.08),.076,.076,h-foot-.08,foot,0x848682,6);
   for(let y=2;y<h;y+=5)b.pole(ax(s,.08),az(s,.08),.091,.091,.105,y,0x5b5751,6)
  }
  if(garage){
   for(let j=0;j<Math.floor(d/3.6);j++){
    let u=-d/2+2+j*3.6;
    face('facade',-.22,2.45,pick(roofs,r),wallUV(0,15,2),.04,null,3.22,u);
    block(u,1.14,.073,.04,2.64,.06,0x4b4343)
   }
   continue
  }
  if(flats&&!blank&&d>11.4){
   let sections=Math.max(1,Math.round(count/5)),used=new Set();
   for(let j=0;j<sections;j++){
    const bayCenter=Math.min(count-1,Math.floor(count*(j+.5)/sections));
    const u=(bayCenter+.5)*bay-d/2;
    if(!retail&&(!road||!o.shop)){
     used.add(bayCenter);
     if(!road||e!==front){
      for(let f=1;f<floors;f++)face('facade',base+f*level,base+(f+1)*level,tint(accent,1.06),wallUV(f,13),.07,null,bay,u)
     }
     if(!road||j%2===0)door(u,false)
    }
    let sides=panel||newer||count>=6&&r()<.56?[-1,1]:[j%2?1:-1];
    for(let s of sides){
     let ix=bayCenter+s*(newer?1:2);
     if(ix<0||ix>=count||used.has(ix))continue;
     used.add(ix);
     const mid=(ix+.5)*bay-d/2,w=bay*.945;
     const deep=newer?1.32:1.02;
     if(inside(ax(mid,1),az(mid,1),p))continue;
     for(let f=1;f<floors;f++){
      let y=base+f*level,glazed=newer||r()<.54,clad=newer||r()<.36?accent:pick(verandas,r);
      block(mid,y,deep*.5-.02,w+.15,.16,deep+.08,0xb5b0a7,true);
      block(mid,y+.57,deep-.065,w,1.06,.124,clad);
      face('facade',y+.12,y+1.05,clad,wallUV(j,15,2),deep+.007,null,w-.11,mid);
      block(mid,y+1.13,deep-.053,w+.085,.068,.15,glazed?0xfefefa:0x41494e);
      for(let k of [-1,1]){
       let x0=mid+k*(w*.5-.055);
       block(x0,y+.54,deep/2,.095,1.06,deep-.07,tint(clad,.86));
       if(glazed)block(x0,y+2,deep/2,.09,1.91,deep-.07,0x708796)
      }
      if(glazed){
       face('facade',y+1.14,y+level-.07,0xf4f8ff,wallUV(Math.floor(r()*16),10),deep-.01,null,w-.04,mid);
       if(f===floors-1)block(mid,y+level-.08,deep*.53,w+.17,.16,deep+.16,0x6d7575,true)
      }
     }
    }
   }
   if(!newer&&d>22){
    let u=-d*.5+.6;
    for(let j=0;j<Math.floor(d*.16);j++){
     let f=Math.floor(r()*floors),xx=u+Math.floor(r()*count)*bay;
     if(used.has(Math.floor((xx-u)/bay))||retail&&!f)continue;
     const y=base+level*f+.87;
     block(xx,y,.21,.76,.53,.42,0xe5e2dc,true);
     face('sign',y-.23,y+.23,0xffffff,signUV('fan'),.427,null,.46,xx-.09)
    }
   }
  }
  function door(u,commercial){
   let ground=clamp(height(ax(u,.88),az(u,.88))-b.base,-1.45,base+.2);
   if(flats||commercial){
    const fixed=b.base;b.base=0;
    let r=nearRoad(ax(u,1.8),az(u,1.8),true,20);
    let access=r?(r.x-ax(u,0))*nx+(r.z-az(u,0))*nz:0;
    let shift=r?(r.x-ax(u,0))*dx+(r.z-az(u,0))*dz:0;
    if(access>1&&access<23&&Math.abs(shift)<access*.7){
     let len=access-r.r.w*.5;len=Math.max(2.1,len);
     b.strip('tile',ax(u,len*.5),az(u,len*.5),nx,nz,2.25,len+.22,-.068,0xcac0b4,5.6)
    }
    b.light(ax(u,1.77),az(u,1.77),3.29,.34);
    b.base=fixed
   }
   let bottom=Math.max(ground+.08,base-.38),top=bottom+2.25;
   block(u,bottom+.99,.13,1.64,2.39,.24,0xafa692);
   block(u,bottom+1,.258,1.34,2.16,.116,commercial?0x344c5c:0x485754);
   block(u+.33,bottom+1.04,.36,.065,.33,.13,0xe2dbb9);
   if(commercial)block(u,bottom+1.53,.323,1.19,.86,.025,0x7c98a1);
   else{
    block(u+.83,bottom+1.26,.196,.24,.29,.135,0x36393b);
    block(u+.83,bottom+1.33,.266,.113,.067,.022,0xd4e6d3);
    block(u,bottom+1.58,.326,.319,.121,.023,0xd4d8dc);
    block(u,top+.035,.31,.351,.117,.127,0xffecb2)
   }
   block(u,top+.16,.66,2.56,.156,1.47,commercial?0x35373b:0x6f7778,true);
   const count=clamp(Math.round((bottom-ground)/.18),1,7);
   for(let j=0;j<count;j++){
    let y=bottom-(bottom-ground)*j/count;
    block(u,y-.13,.46+j*.155,1.88,.27,.87+j*.31,0xb9b2a7)
   }
  }
  if(e===front&&d>4.9){
   frontage(b,o,e,home,flats,retail);
   if(!flats||retail)door(retail?-.19*d:0,retail);
   if(o.num){
    let u=d/2-.93,w=o.num.length>3?1.23:.86;
    face('sign',2.08,2.56,0xffffff,signUV('#'+o.num),.165,null,w,u)
   }
   if(retail){
    let title=o.shop?.name||namesByShop[o.shop?.type]||pick(generic,r);
    let sw=Math.min(d-1.2,Math.max(4.5,Math.min(11,title.length*.62)));
    face('sign',2.96,3.9,0xffffff,signUV('s'+title),.34,null,sw);
    block(0,3.41,.148,sw+.095,1.02,.37,0x383c46);
    block(0,2.91,.54,sw+.19,.14,1.13,0x354854,true)
   }
  }
 }
 if(!home||!roofHouse(b,p,roof,h,cx,cz,area,near)){
  b.floor('flat',p,h,roof,0,true);
  if(near&&floors>2&&area>260&&inside(cx,cz,p)){
   b.box(cx,h+.84,cz,4,1.62,3.3,0xbfb9af);
   b.box(cx,h+1.69,cz,4.35,.17,3.71,0x73706c);
   if(floors>4)b.pole(cx,cz,.047,.03,3.5,h+1.6,0x55595a,5)
  }
 }
 if(near)b.shadow(cx,cz,(o.R-o.L)*.73+3,(o.B-o.T)*.72+3,.52)
}
