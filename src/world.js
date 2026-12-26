import * as T from 'three';
import {Batch,makeSky,nightMats,tint,rgb} from './art.js';
import {registerProps,streets,places,random,TAU,clamp,inside,walls,buildIndex,roadIndex,nearRoad,landIndex,areas,dist,penetration,rectWall} from './geo.js';
import {makeLandmark} from './landmarks.js';
const size=140,white=0xf2eee3,grass=0xd4e2ad;
const palette=[0xefc69f,0xffedde,0xf5ebd4,0xe5b593,0xd5d8d1,0xf4debc,0xeae3d8,0xf2dbae,0xdad7c8,0xebc2a8,0xf4f1e9];
function building(b,o,near){
 let {kind,levels,p,area,cw,x:cx,z:cz}=o;
 let rng=random(o.seed),cent=Math.abs(cx)<500&&Math.abs(cz)<275;
 let floors=levels||(kind===1?1+(rng()<.22):kind===2?5:kind===3?1:kind===4?2:kind===5?4:area<160?1:area<300?2:cent?3+Math.floor(rng()*3):2+Math.floor(rng()*3));
 let h=3.12*floors+.48;
 if(kind===3&&area<300)h=2.65;
 let col=palette[Math.floor(rng()*palette.length)];
 if(kind===5)col=0xffefcf;
 const house=floors<3&&kind!==3&&area<360,style=kind===5?4:kind===4?5:kind===2?(rng()<.6?1:3):kind===3?0:house?7:rng()<.5?6:2;
 let roof=house?[0x985442,0x596c74,0x417064,0x855144,0x6a7280][Math.floor(rng()*5)]:0x73767b;
 let off=Math.floor(rng()*11);
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  let x=p[i],z=p[i+1],X=p[j],Z=p[j+1];if(!cw){[x,X]=[X,x];[z,Z]=[Z,z]}
  let d=Math.hypot(X-x,Z-z);if(d<.02)continue;
  let dx=(X-x)/d,dz=(Z-z)/d,nx=-dz,nz=dx;
  let midX=(x+X)/2,midZ=(z+Z)/2;
  let face=(id,y,Y,color,uv,expand=0,col2=null,w=d,shift=0)=>{
   let a=midX+nx*expand+dx*shift,q=midZ+nz*expand+dz*shift,u=dx*w*.5,v=dz*w*.5;
   b.poly(id,[[a-u,y,q-v],[a+u,y,q+v],[a+u,Y,q+v],[a-u,Y,q-v]],color,uv,false,col2)
  };
  if(d<1.6||kind===3)face('flat',-.16,h,col,null,0,tint(col,.93));
  else {
   let num=Math.max(1,Math.round(d/(house?3.2:3.55))),u=off/16,U=(off+num)/16;
   for(let f=0;f<floors;f++){
    let v=1-(style+1)/8+.0008,V=v+1/8-.0016;
    face('facade',f?f*3.12+.32:-.15,(f+1)*3.12+.32,f?col:tint(col,.71),[u,v,U,v,U,V,u,V],0,f===floors-1?tint(col,.94):col)
   }
  }
  face('flat',h-.19,h+.14,house?roof:0xe9e5d9,null,.012);
  if(!near)continue;
  face('flat',-.13,.55,0x777472,null,.04);
  let ang=-Math.atan2(dz,dx);
  if(d>4){
   b.box(midX+nx*.115,h-.17,midZ+nz*.115,d+.18,.17,.22,house?roof:0xede6d9,ang);
   if(floors>2)b.box(midX+nx*.08,3.55,midZ+nz*.08,d,.21,.21,0xe6e1d4,ang)
  }
  if(d>7&&kind!==3){
   let st=nearRoad(midX+nx*4,midZ+nz*4,false,22);
   if(st&&st.d<20&&((st.x-midX)*nx+(st.z-midZ)*nz>0)){
    let shop=!house&&(kind===4||kind===0||kind===2)&&st.r.kind<6;
    let start=Math.floor(rng()*16),sw=Math.min(d-1.6,6),u=start%2*.5+.003,v=1-Math.floor(start/2)/8-.122;
    let left=shop?-.28*d:0;
    face('flat',0,2.7,0x584e45,null,.076,null,1.98,left);
    face('flat',.1,2.54,0x3e5160,null,.083,null,1.73,left);
    b.box(midX+nx*.49+dx*left,2.78,midZ+nz*.49+dz*left,2.55,.14,1.05,0x66544c,ang);
    if(shop){
     face('sign',2.75,3.96,white,[u,v,u+.494,v,u+.494,v+.119,u,v+.119],.26,null,sw);
     b.box(midX+nx*.36,2.63,midZ+nz*.36,sw+.25,.16,.79,0x373f4a,ang)
    }
   }
   if((kind===2||floors>=5)&&d>12){
    let cnt=Math.floor(d/10);
    for(let k=0;k<cnt;k++){
     let s=d*((k+.5)/cnt-.5),u=midX+dx*s,v=midZ+dz*s;
     for(let f=1;f<floors;f++){
      let y=3.12*f+.36;
      b.box(u+nx*.48,y,v+nz*.48,3.27,.19,1.04,0xb9afa0,ang,'flat',true);
      b.box(u+nx*.96,y+.55,v+nz*.96,3.21,.97,.13,rng()<.22?0xb7c9c4:0xd9d3c8,ang);
      b.box(u+nx*.97,y+1.12,v+nz*.97,3.25,.074,.11,0x525b60,ang)
     }
    }
   }
  }
 }
 if(house&&p.length===8){
  for(let i=0,j=6;i<8;j=i,i+=2)b.poly('flat',[[p[i],h,p[i+1]],[p[j],h,p[j+1]],[cx,h+1.65,cz]],roof,null,!cw)
 }else b.floor('flat',p,h,roof);
 if(near){
  b.shadow(cx,cz,(o.R-o.L)*.9+3,(o.B-o.T)*.9+3,.52);
  if(floors>2&&area>230)b.box(cx,h+.84,cz,4,1.62,3.3,0xbfb9af)
 }
}
const crown=new T.IcosahedronGeometry(1,0).getAttribute('position').array;
const greens=[0x639034,0x7d9e36,0x527f36,0x94b340,0x476f34,0x779535,0x638d37,0x9aaa32,0x658237];
function ball(b,x,y,z,w,h,d,color,rng,rough=.14){
 let c=rgb(color),map=new Map;
 let angle=rng()*TAU,s=Math.sin(angle),v=Math.cos(angle);
 for(let j=0;j<crown.length;j+=9){
  let a=[],l=0;
  for(let k=j;k<j+9;k+=3){
   let u=crown[k],t=crown[k+1],q=crown[k+2],key=Math.round(u*10+t*250+q*5000);
   let m=map.get(key);if(!m){m=1+rough*(rng()-.5);map.set(key,m)}
   a.push([x+(u*v+q*s)*m*w,y+t*m*h,z+(-u*s+q*v)*m*d]);l+=t
  }
  b.poly('flat',a,tint(c,.86+l*.16+rng()*.23))
 }
}
function clearRoad(x,z,margin){
 for(let r of streets.at(x,z)){
  if(r.walk)continue;
  let t=clamp((x-r.a.x)*r.dx+(z-r.a.z)*r.dz,0,r.len);
  if(Math.hypot(x-r.a.x-t*r.dx,z-r.a.z-t*r.dz)<r.w*.5+margin)return false;
 }
 return true
}
function tree(b,x,z,h,rng,near,pop=false){
 if(!clearRoad(x,z,1.05)||Math.hypot(x-65,z-82)<18||Math.hypot(x+139,z-29)<20||Math.hypot(x+116,z-22)<12||Math.hypot(x-2191,z-1186)<42)return;
 (b.obstacles??=[]).push([x,z,.025*h]);
 let color=greens[Math.floor(rng()*greens.length)],r=h*(pop?.155:.315);
 if(pop)color=greens[2+Math.floor(rng()*3)];
 let y=pop?h*.55:h*.69;
 b.pole(x,z,.025*h,.013*h,h*.64,-.15,0x6c513d,near?7:4);
 if(near){
  b.shadow(x,z,r*1.6,r*1.55,.37);b.shadow(x,z,.75,.75,.44);
  for(let j=0;j<3;j++){
   let t=TAU*(j/3+rng()*.14),u=Math.sin(t)*r*.58,v=Math.cos(t)*r*.58;
   b.pole(x,z,h*.014,h*.009,h*.23,h*(.27+rng()*.08),0x6b513d,4,u,v);
   ball(b,x+u,y-h*.09+rng()*h*.12,z+v,r*.74,h*(pop?.26:.21),r*.78,tint(color,.8+rng()*.28),rng,.38)
  }
 }
 ball(b,x,y+(near?h*.09:0),z,r,h*(pop?.47:.33),r,tint(color,1.08),rng,.42);
 if(near&&x*x+z*z<18500)for(let k=0;k<11;k++){let a=rng()*TAU,d=.6+rng()*.42,l=.25+rng()*.31;ball(b,x+Math.sin(a)*r*d,y+h*(rng()*.4-.17),z+r*Math.cos(a)*d,r*l,r*l*1.1,r*l,tint(color,.89+rng()*.36),rng,.52)}
}
function lamp(b,x,z,dx,dz,big){
 if(!clearRoad(x,z,.35)||Math.hypot(x-1123,z+52)<11)return;
 (b.obstacles??=[]).push([x,z,.16]);
 let H=big?8.2:4.7;
 b.pole(x,z,.139,.071,H,0,0x353d40,7);
 b.pole(x,z,.26,.18,.81,0,0x47474a,8);
 if(big){
  b.pole(x,z,.077,.055,.9,H-.7,0x303338,5,dx*1.6,dz*1.6);
  b.box(x+dx*1.76,H+.2,z+dz*1.76,.94,.18,.41,0x323838,-Math.atan2(dz,dx),'flat',true);
  b.box(x+dx*1.76,H+.11,z+dz*1.76,.81,.065,.37,0xffefc6,-Math.atan2(dz,dx),'lit',true)
 }else{
  b.pole(x,z,.24,.31,.16,H-.1,0x323d46);
  b.pole(x,z,.24,.34,.57,H+.06,0xffefc3,6);
  b.pole(x,z,.43,.045,.36,H+.63,0x323d46,6);
  b.pole(x,z,.07,.07,.17,H+.94,0xecac35,6)
 }
 b.shadow(x,z,.9,.9,.39)
}
function road(b,r,near,rng){
 let {x,z,dx,dz,w,len,kind,walk,lanes,a,b:end}=r;
 let major=kind<=3,sw=major?2.45:kind<6?1.55:1.04,middle=major||w>=8,pad=walk?0:sw;
 const line=(id,width,l,y,col,shift,offset=0,scale=0)=>b.strip(id,x-dz*shift+dx*offset,z+dx*shift+dz*offset,dx,dz,width,l,y,col,scale);
 if(!walk){
  line('tile',w+2*sw,len+.3,-.041,0xe7eaec,0,0,5.6);
  b.disc('tile',a.x,a.z,w/2+sw,-.041,0xe7eaec,5.6);
  b.disc('tile',end.x,end.z,w/2+sw,-.041,0xe7eaec,5.6)
 }
 let id=walk?'tile':'street',y=walk?-.037:-.018,scale=walk?5.4:8,base=walk?0xfff9f2:kind===7?0xf9dfa9:0xe3e6ee;
 line(id,w,len+.05,y,base,0,0,scale);
 b.disc(id,a.x,a.z,w*.5,y,base,scale);b.disc(id,end.x,end.z,w*.5,y,base,scale);
 if(!near||walk)return;
 let left=a.degree>=3?a.w*.5+1:0,right=end.degree>=3?end.w*.5+1:0,run=len-left-right;
 let center=(left-right)/2;
 if(run>0&&middle){
  for(let side of [-1,1]){
   line('decal',.125,run,-.009,0xf7f0d7,side*(w*.5-.34),center);
   line('decal',.17,run,-.007,0x848286,side*(w*.5-.1),center);
   if(lanes>=4)line('decal',.108,run,-.006,0xfff8dc,side*.13,center)
  }
  for(let v=-(r.offset%7.5);v<len;v+=7.5){
   let begin=Math.max(left,v),stop=Math.min(len-right,v+3.45);
   if(stop-begin<.15)continue;
   for(let lane of lanes>=4?[-w*.25,w*.25]:[0])line('decal',.14,stop-begin,-.004,0xf3efe7,lane,(stop+begin-len)/2)
  }
  if(major&&run>11&&a.degree>=3&&a.w>=7){
   for(let t=-w*.5+.71;t<w*.5-.3;t+=1.02)line('decal',.47,3.7,-.002,0xf7f6e8,t,left+2.4-len*.5)
  }
 }
 let seed=random(Math.floor(x*4421+z*6037));
 for(let side of [-1,1]){
  let radius=(w*.5+sw+.76)*side;
  for(let v=6+seed()*5;v<len-3;v+=10+seed()*5){
   let u=a.x+dx*v-dz*radius,q=a.z+dz*v+dx*radius;
   if(isCenter(u,q)||penetration(u,q,1.4)||kind===7)continue;
   let close=nearRoad(u,q,true);
   if(close&&close.r!==r&&close.d<close.r.w*.5+1.4)continue;let street=nearRoad(u,q,false);if(street&&street.d<street.r.w*.5+1)continue;
   if(major||seed()>.27)tree(b,u,q,5.5+seed()*5,rng,true,seed()<.32)
  }
  if((major||w>=8)&&len>15)for(let v=10;v<len-6;v+=33){
   let u=a.x+dx*v-dz*side*(w*.5+.74),q=a.z+dz*v+dx*side*(w*.5+.74);
   if(isCenter(u,q)||penetration(u,q,.5))continue;
   let close=nearRoad(u,q);
   if(!close||close.d>=close.r.w*.5+.2)lamp(b,u,q,dz*side,-dx*side,true)
  }
 }
}
function isCenter(x,z){return Math.abs(.975*x-.222*z)<42&&Math.abs(.222*x+.975*z-10)<54}
function chunk(i,j,detail){
 let x=i*size,z=j*size,seed=random(7853*i+2371*j+1263),b=new Batch();
 for(let r of roadIndex.at(x+1,z+1))road(b,r,detail,seed);
 for(let o of buildIndex.at(x+1,z+1))building(b,o,detail);
 let land=landIndex.at(x+1,z+1);
 for(let k=0;k<(land.length?235:33);k++){
  let u=x+seed()*size,v=z+seed()*size;
  if(isCenter(u,v)||penetration(u,v,1.9))continue;
  let close=nearRoad(u,v,true);
  if(close&&close.d<close.r.w*.5+2.1)continue;let street=nearRoad(u,v);if(street&&street.d<street.r.w*.5+2)continue;
  let park=land.find(p=>p.kind===2&&inside(u,v,p.p));
  if(!park&&k>16)continue;
  if(Math.hypot(u-1098,v+182)<80||Math.hypot(u-2194,v-1189)<30)continue;
  if(park&&k%3===0){if(detail)ball(b,u,.53,v,1.7,1.18,1.52,0x779a39,seed)}
  else tree(b,u,v,5+seed()*5.6,seed,detail&&k%3!==1,seed()<.18)
 }
 let result=b.finish(detail);if(detail)registerProps(result,b.obstacles);return result
}

function centerSquare(){
 let b=new Batch(),rng=random(99),A=.224,C=Math.cos(A),S=Math.sin(A);
 const proj=(x,z)=>[x*C+z*S,z*C-x*S];
 function bench(x,z,yaw){
  for(let i=0;i<5;i++){
   let c=Math.cos(yaw),s=Math.sin(yaw);
   b.box(x+s*(i-2)*.116,.485,z+c*(i-2)*.116,2.4,.08,.105,0xb96c37,yaw);
   if(i<3)b.box(x-s*.27,.66+i*.145,z-c*.27,2.4,.11,.08,0xb96c37,yaw)
  }
  for(let i of [-.85,.85]){
   let c=Math.cos(yaw),s=Math.sin(yaw);
   b.box(x+i*c,.24,z-i*s,.099,.46,.54,0x35373a,yaw);
   b.box(x+i*c-s*.27,.63,z-i*s-c*.27,.074,.77,.07,0x35373a,yaw)
  }
  b.shadow(x,z,1.44,.96,.29)
 }
 function flowers(x,z,r){
  b.pole(x,z,r,r,.25,-.08,0xe7d5b9,18);
  b.pole(x,z,r-.14,r-.14,.13,.06,0x625e28,18);
  for(let j=0;j<57;j++){
   let u=rng()*TAU,d=Math.sqrt(rng())*(r-.22);
   ball(b,x+d*Math.cos(u),.28+rng()*.16,z+d*Math.sin(u),.159,.17,.159,[0xffb400,0xf1383f,0xeb4c32,0xffd351,0xfff0cf][j%5],rng)
  }
  b.shadow(x,z,r*1.35,r*1.35,.35)
 }
 let q=proj(2,13);
 b.strip('tile',...q,C,-S,100,79,-.063,0xfff1ea,5.75);
 for(let u of [-15,21]){
  let p=proj(u,10);b.strip('tile',...p,S,C,1.18,98,-.055,0xc4856b,4.1);
  for(let z of [-35,-24,-13,4,15,28,40,52]){
   let [x,v]=proj(u,z);
   if(u===-15&&z>0&&z<26)continue;
   if(z===-24||z===15||z===40)lamp(b,x,v,C,-S,false);
   else if(z===4||z===-13)flowers(x,v,1.85);
   else tree(b,x,v,7.8+rng()*1.7,rng,true,true);
   if(z===28||z===-24)bench(...proj(u,z+4),A+Math.PI*.5*(u<0?1:-1))
  }
 }
 for(let side of [-1,1]){
  let u=side<0?-34:32;
  for(let j=-33;j<=68;j+=8.7){
   if(Math.abs(j)<3||j>50)continue;
   let [x,z]=proj(u,j);
   tree(b,x,z,7+rng()*3,rng,true,j>12&&j<45);
   if(j<55){
    let [a,d]=proj(u,j+4.3);lamp(b,a,d,1,0,false);
    for(let i=0;i<5;i++)ball(b,a+C*1.5+(i-2)*S*1.7,.64,d-S*1.5+(i-2)*C*1.7,1.14,.93,1.1,0x5d902e,rng)
   }
  }
 }
 for(let z of [-28,22,44]){
  for(let i of [-1,1]){
   let [x,v]=proj(3+i*8,z);flowers(x,v,1.72);
   bench(...proj(3+i*8,z+3.1),A)
  }
 }
 for(let u of [-10,-2,7,15,23,31])tree(b,...proj(u,-48),7+rng()*3,rng,true,false);
 for(let i=-1;i<2;i+=2){
  b.strip('tile',...proj(3+i*14,12),S,C,.32,94,-.052,0xb87861,4)
 }
 let h=places[3];b.disc('tile',h.x,h.z,44,-.06,0xffefe0,6,56);
 for(let i=0;i<32;i++){
  let a=TAU*(i+.5)/32;if(i%8===0||i%8===7)continue;
  tree(b,h.x+56*Math.sin(a+A),h.z+56*Math.cos(a+A),8,rng,true,true)
 }
 let ch=places[4];b.disc('tile',ch.x,ch.z,33,-.061,0xffeddb,6,40);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  b.strip('flat',ch.x-8+i*2,ch.z+17+j*2,1,0,2,2,-.028,(i+j)%2?0x5c6366:0xf0e3c9)
 }
 let group=b.finish();registerProps(group,b.obstacles);return group
}
const times=[
 {haze:0xd9edf5,top:0x2483d6,sky:0xb6d6fd,ground:0xffe6d3,power:1.54,light:0xffedcf,intensity:2.52,dir:[-79,95,34],cloud:0xfffdfa},
 {haze:0xfbd1aa,top:0x6773af,sky:0xd0c3f5,ground:0xffac89,power:1.15,light:0xffb561,intensity:2.91,dir:[59,26,-76],cloud:0xffd09a},
 {haze:0x303958,top:0x071433,sky:0x98baff,ground:0xb9a7e4,power:.57,light:0x9fbbfa,intensity:.73,dir:[66,64,-50],cloud:0x7d91b9}
];
export function createWorld(scene,renderer){
 let sky=makeSky(scene),hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 scene.add(hemi,sun,sun.target);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:1,far:300});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.028;sun.shadow.bias=-.00016;sun.shadow.radius=1.65;
 scene.fog=new T.FogExp2(0xc9dce4,.00345);
 let land=new Batch();
 for(let a of areas){
  if(a.kind===2||a.kind===3)land.floor('grass',a.p,a.kind===2?-.106:-.095,a.kind===2?0xb7e79f:0x9bf7bc,12);
  else if(a.kind===1)land.floor('flat',a.p,-.092,0x559fac);
  else land.floor('tile',a.p,-.073,white,5.6)
 }
 let ground=new Batch();ground.strip('grass',0,0,1,0,1900,1900,-.125,0xffffff,12);
 ground=ground.finish(false);scene.add(ground,land.finish(false));
 let center=centerSquare();scene.add(center);
 let marks=places.map(p=>{
  let obj=makeLandmark(p.id);
  obj.position.set(p.x,0,p.z);obj.rotation.y=p.yaw;scene.add(obj);
  if(p.id!=='pagoda')for(let [x,z,w,d] of obj.userData.boxes||[])rectWall(p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw),w/2,d/2,p.yaw);
  return obj
 });
 let sunDir=new T.Vector3(),cache=new Map(),mode=0,quality=1,queue=[],lastKey='',shadowAt=new T.Vector3(1e6,0,1e6);
 function lighting(n){
  mode=n;let t=times[n],u=sky.uniforms;
  sunDir.set(...t.dir);u.sun.value.copy(sunDir).normalize();u.haze.value.set(t.haze);u.zenith.value.set(t.top);u.light.value.set(t.cloud);u.stars.value=n===2?1:0;
  hemi.color.set(t.sky);hemi.groundColor.set(t.ground);hemi.intensity=t.power;sun.color.set(t.light);sun.intensity=t.intensity;scene.fog.color.set(t.haze);
  nightMats(n===2);marks.forEach(g=>g.userData.setNight?.(n===2));shadowAt.x=1e6
 }
 function level(q){
  quality=q;lastKey='';renderer.shadowMap.enabled=q>0;
  scene.fog.density=[.00545,.00395,.0031][q];
  sun.shadow.mapSize.setScalar(q===2?3072:2048);
  sun.shadow.map?.dispose();sun.shadow.map=null
 }
 function remove(g){
  g.userData.releaseProps?.();scene.remove(g);g.children.forEach(m=>m.geometry.dispose())
 }
 function stream(p,instant=false){
  let x=Math.floor(p.x/32),z=Math.floor(p.z/32),key=x+'|'+z;
  if(key!==lastKey){
   lastKey=key;let active=new Set();queue=[];
   let depth=[372,532,658][quality],high=[142,244,308][quality],cx=x*32+16,cz=z*32+16;
   for(let i=Math.floor((cx-depth)/size);i<=Math.floor((cx+depth)/size);i++)
   for(let j=Math.floor((cz-depth)/size);j<=Math.floor((cz+depth)/size);j++){
    let d=Math.hypot((i+.5)*size-cx,(j+.5)*size-cz);if(d>depth+45)continue;
    let id=i+':'+j,old=cache.get(id);active.add(id);let detail=d<high||(old?.detail&&d<high+65);
    if(!old||detail!==old.detail)queue.push({id,i,j,detail,d})
   }
   for(let [id,g] of cache)if(!active.has(id)){remove(g.obj);cache.delete(id)}
   queue.sort((a,b)=>a.d-b.d)
  }
  let t=performance.now();
  while(queue.length&&(instant||performance.now()-t<3)){
   let n=queue.shift(),o=cache.get(n.id);if(o)remove(o.obj);
   let g=chunk(n.i,n.j,n.detail);scene.add(g);cache.set(n.id,{obj:g,detail:n.detail});
   if(instant&&queue[0]?.d>310)break
  }
  ground.position.set(Math.round(p.x/12)*12,0,Math.round(p.z/12)*12);
  for(let i=0;i<marks.length;i++)marks[i].visible=dist(p,places[i])<(i===3?840:565);
  center.visible=p.x>-610&&p.x<2800&&p.z>-710&&p.z<1780
 }
 function update(p,camera,t){
  stream(p);sky.mesh.position.copy(camera.position);sky.uniforms.time.value=t;
  if(Math.abs(shadowAt.x-p.x)>5||Math.abs(shadowAt.z-p.z)>5){
   shadowAt.set(p.x,0,p.z);sun.target.position.copy(shadowAt);sun.position.copy(shadowAt).add(sunDir)
  }
 }
 lighting(0);level(1);
 return {lighting,level,update,stream,marks,sky}
}

