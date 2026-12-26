// Hard-surface models for Unity's mesh catalogue. Authoring axes are
// x right, y up, -z forward, one metre per unit. Surface tags are stored
// per vertex so a whole parked car can be drawn as a single instance.
import * as T from 'three';
import {makeCar} from '../src/car.js';
import {makeRunner} from '../src/runner.js';
import {resident} from './residents.mjs';
import {instruments} from './dashboard.mjs';
const {sin,cos,hypot,PI,abs,sqrt,max,min,pow,sign}=Math;
const TAU=2*PI,sides=[-1,1],mix=(a,b,t)=>a+(b-a)*t,lerp=(p,q,t)=>p.map((x,i)=>mix(x,q[i],t));
const sq=(a,n)=>sign(a)*pow(abs(a),n);
const black=0x141820,ink=0x20232b,bright=0xf5f2e8,chrome=0xcad3dc,smoke=0x3c4653;
const paint=1, windowGlass=.8, nickel=.62, tyre=.43, lamp=.23, rear=.03;
const cache=new Map();
function shade(c,s){
 if(!cache.has(c))cache.set(c,new T.Color(c));
 return cache.get(c).clone().multiplyScalar(s).getHex()
}
class Form{
 constructor(){this.p=[];this.c=[];this.tri=[]}
 vertex(pt,c,a){
   if(!cache.has(c))cache.set(c,new T.Color(c));
   const col=cache.get(c);
   this.p.push(...pt);this.c.push(col.r,col.g,col.b,a);
 }
 grid(c,a,w,h,point,ring=false){
   const base=this.p.length/3,cols=ring?w:w+1;
   for(let j=0;j<=h;j++)for(let i=0;i<cols;i++){
     const pt=point(i/w,j/h,i,j);this.vertex(pt,typeof c==='number'?c:c(i/w,j/h,i,j),a);
     if(i===w||j===h)continue;
     const l=base+cols*j+i,r=i===cols-1?l-i:l+1;
     this.tri.push(l,r,l+cols,r,r+cols,l+cols);
   }
 }
 rect(c,a,f,x,y,w,h,d=0,n=1,m=1){
    this.grid(c,a,n,m,(u,v)=>f(x+u*w,y+v*h,d));
 }
 cube(c,a,x,y,z,w,h,d){
   for(const s of sides){
    this.grid(c,a,1,1,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z+d*s*.5]);
    this.grid(c,a,1,1,(u,v)=>[x+w*(u-.5),y+h*s*.5,z+d*(v-.5)]);
    this.grid(c,a,1,1,(u,v)=>[x+w*s*.5,y+h*(u-.5),z+d*(v-.5)]);
   }
 }
 loft(col,a,rings,n=14,p=.72){
    this.grid(col,a,n,rings.length-1,(u,v,i,j)=>{
      const [x,y,z,w,d]=rings[j];
      return [x+w*sq(sin(TAU*u),p),y,z+d*sq(cos(TAU*u),p)];
    },true)
 }
 pill(c,a,x,y,z,rx,ry,rz,n=10,p=.52){
   this.loft(c,a,[-1,-.923,-.7,.7,.923,1].map((t,j)=>{
      const f=[.009,.862,.999,.999,.862,.009][j];return [x,y+t*ry,z,rx*f,rz*f]
   }),n,p);
 }
 tube(c,a,from,to,r,n=7,R=r){
   const axis=new T.Vector3(...to).sub(new T.Vector3(...from)).normalize();
   const b=new T.Vector3(abs(axis.y)>.91?1:0,abs(axis.y)>.91?0:1,0).cross(axis).normalize();
   const right=new T.Vector3().crossVectors(axis,b);
   const p=b.toArray(),q=right.toArray();
   this.grid(c,a,n,1,(u,v)=>(v?to:from).map((w,j)=>w+(p[j]*cos(u*TAU)+q[j]*sin(u*TAU))*(v?R:r)),true);
 }
 finish(key){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
   g.setAttribute('color',new T.Float32BufferAttribute(this.c,4));
   g.setIndex(this.tri);
   g.computeVertexNormals();
   const o=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
   o.name=key;return o
 }
}
// Extend the same skinned character into a seated pose. The windshield
// shows the driver's shoulders, neck, hair, face and hands on the wheel.
function driver(){
 const geo=makeRunner(0,null,resident).children[0].geometry,form=new Form;
 const {position:p,color:c}=geo.attributes,idx=geo.index.array;
 const point=i=>{
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const bone=geo.attributes.skinIndex.getX(i);
   const reach=((bone>=7&&bone<10)||bone>=14)&&y<1.416?min(1,(1.416-y)/.701):0;
   let h=y*.892-.341;
   if(reach>0)h+=.63*reach*reach;
   return [-.342+x*(.89-.16*reach),h,-.141+z*.91-(y-1.42)*.12-.437*reach]
 };
 const used=new Map();
 function give(i){
   if(!used.has(i)){
    used.set(i,form.p.length/3);form.p.push(...point(i));
    form.c.push(c.getX(i),c.getY(i),c.getZ(i),1);
   }
   return used.get(i)
 }
 for(let i=0;i<idx.length;i+=3){
    const l=idx[i],b=idx[i+1],d=idx[i+2];
    const bone=geo.attributes.skinIndex.getX(l);
    if(p.getY(l)<1.02&&(bone<7||(bone>=10&&bone<14)))continue;
    form.tri.push(give(l),give(b),give(d));
 }
 // Diagonal three-point belt.
 form.grid(0x23252c,1,1,7,(u,v)=>[-.545+.278*v+.033*u,1.036-.303*v,-.184-.121*sin(PI*v*.83)]);
 return form.finish('driver')
}
function saloon(){
 const g=new Form(), cloth=0x4c535d;
 // Dash with separate pad and glove compartment. Include the rear shelf
 // so neither the ground nor the exterior paint shows through the cabin.
 g.cube(0x202329,1,0,.318,.188,1.46,.116,2.52);
 g.pill(0x2d3036,1,0,.886,1.208,.726,.103,.415,14);
 g.pill(0x32353a,1,0,.692,.771,.684,.277,.121,14);
 for(const s of sides){
   const x=s*.347;
   for(const t of sides){
      const a=s*(.306+t*.102);
      g.tube(chrome,1,[a,.95,.143],[a,1.137,.158],.011,7);
   }
   // Lumbar rolls, headrests and piping catch a narrow line of light.
   g.loft(0x333943,1,[[x,.394,-.028,.23,.123],[x,.59,.041,.262,.111],
      [x,.923,.117,.244,.094],[x,1.016,.138,.196,.081],[x,1.032,.138,.102,.049],[x,1.032,.138,.001,.001]],16,.51);
   g.pill(cloth,1,x,.494,-.172,.237,.075,.217);
   g.pill(0x464d57,1,x,1.152,.152,.151,.117,.089,16,.68);
   g.pill(0x333945,1,x,1.143,.161,.147,.089,.092,14,.62);
   g.pill(cloth,1,x,1.059,.881,.143,.087,.081,12);
   for(const edge of sides)g.tube(0x92928d,1,[x+edge*.203,.69,-.023],[x+edge*.166,.986,.042],.006);
 }
 const parts=instruments(Form,g);
 return [g.finish('cabin'),...parts]
}
export function pri() {
 const b=makeCar(0xffffff,true);
 b.children.forEach((m,k)=>{if(k>=8&&k<12)m.name='wheel'+(k-8)});
 b.children.slice(12).forEach(o=>b.remove(o));
 b.add(...saloon(),driver());
 return b;
}

// length, width, height, base of windscreen, roof front, roof rear,
// base of tailgate, body colour, tyre radius, front/rear axles.
const fleet=[
 [3.94,1.71,1.47,-1.06,-.34,1.08,1.66,0x972d37,.298,-1.24,1.21],
 [4.51,1.79,1.455,-1.12,-.33,.75,1.58,0xe9e9e3,.308,-1.374,1.272],
 [6.45,2.14,2.69,-2.62,-2.13,2.86,3.023,0xd5a329,.384,-2.13,1.99],
 [4.53,1.845,1.711,-1.11,-.442,1.265,1.956,0x40536d,.354,-1.351,1.346],
 [4.396,1.759,1.463,-1.132,-.326,.863,1.596,0xffbd1a,.302,-1.363,1.202],
 [4.395,1.763,1.489,-1.144,-.382,.769,1.54,0x516f65,.307,-1.41,1.204]
];
function tyres(b,side,x,z,r,id){
 const start=b.p.length/3,scale=r/.30, pos=(q,m,t)=>[side*(x+t*scale),r+cos(q)*r*m,z+sin(q)*r*m];
 const ring=(col,a,path,n=20)=>b.grid(col,a,n,path.length-1,(u,v,i,j)=>pos(u*TAU,...path[j]),true);
 ring(0x171922,tyre,[[.02,-.095],[.89,-.095],[.99,-.073],[1,.066],[.964,.086],[.84,.103],[.64,.096],[.01,.087]]);
 ring(chrome,nickel,[[.63,.092],[.662,.105],[.60,.108],[.561,.087]]);
 ring(0x3e444d,tyre,[[.58,.086],[.02,.089]]);
 ring(0xc9ccd2,nickel,[[.178,.102],[.168,.116],[.088,.118],[.082,.106]],10);
 const count=[5,10,8,6,12,8][id];
 for(let i=0;i<count;i++){
   const shift=i*TAU/count;
   b.grid(i%3===0?0xb5b8bf:0xd9dde0,nickel,2,1,(u,v)=>pos(shift+(u-.5)*(1-.46*v)*2.65/count+.092*v,.143+.47*v,.107+.006*sin(PI*u)-v*.006));
 }
 // Coordinates also drive the wheel skinning in the vertex shader.
 for(let i=start;i<b.p.length/3;i++)b.axles[i]=[r,z];
}
// Raised plate characters and amber route boards stay legible in a
// close pass, without one texture or a separate draw call per vehicle.
const digits={
 '0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,7,1,7],
 '4':[5,5,7,1,1],'5':[7,4,7,1,7],'6':[7,4,7,5,7],'7':[7,1,2,2,2],
 '8':[7,5,7,5,7],'9':[7,5,7,1,7],'А':[2,5,7,5,5],'Е':[7,4,7,4,7],
 'К':[5,5,6,5,5],'О':[7,5,5,5,7],'Т':[7,2,2,2,2],'Х':[5,5,2,5,5],
 'С':[7,4,4,4,7],'Р':[7,5,7,4,4],'Н':[5,5,7,5,5],'Ц':[5,5,5,7,1],
 'В':[6,5,6,5,6],' ':[0,0,0,0,0]
};
function lettering(b,text,x,y,w,h,face,col,tag){
 const dx=w/(text.length*4-1),dy=h/5;
 for(let k=0;k<text.length;k++){
   const rows=digits[text[k]];
   for(let j=0;j<5;j++)for(let m=0;m<3;){
     if(!(rows[j]&(4>>m))){m++;continue}
     const start=m;
     while(m<3&&rows[j]&(4>>m))m++;
     b.grid(col,tag,1,1,(u,v)=>face(x+dx*(4*k+mix(start,m,u)),y+dy*(4-j+v)));
   }
 }
}
const plates=['А724ТХ','С194КЕ','К163ЕТ','О532ВА','Е238ХТ','Р821КК'];
function buildFleet(id){
 const b=new Form();b.axles=[];
 const [length,w,height,scuttle,top0,top1,hatch,color,r,z0,z1]=fleet[id];
 const van=id===2,utility=id===3,taxi=id===4,compact=!id;
 const half=length*.5, H=w*.5, sill=van?.24:utility?.2:.151;
 const shadeCol=shade(color,.74),chromeLine=0xc4cad0;
 const waist=z=>van?1.289+.029*z:height*(.622+.036*z)-(z<scuttle?.084*(scuttle-z):.008*max(0,z-hatch));
 const end=z=>max(0,(abs(z)-half+.3)/.3);
 const edge=(z,y)=>H-(max(0,.37-y)**2)*1.13-.028*pow(max(0,(y-.666)/(waist(z)-.621)),1.57)-.141*end(z)**2;
 const shift=(z,u)=>z-sign(z)*end(z)*(.11*abs(u)**4+.021*(1-u*u));
 const panel=s=>(z,y,d=0)=>[s*(edge(z,y)+d),y,shift(z,1)];
 const cap=(u,z,d=0)=>[u*edge(z,waist(z)),waist(z)+(.062-(van?.02:0))*(1-u*u)+d,shift(z,u)];
 const endcap=s=>(u,y,d=0)=>[u*edge(s*half,y),y,shift(s*half,u)+s*d];
 const radius=r+.048;
 const shell=[-half,-half+.087,-half+.22,-half+.31,z0-radius-.013,z0-radius-.002];
 for(const z of [z0,z1]){
   for(let j=0;j<=16;j++)shell.push(z-radius*cos(j/16*PI));
   shell.push(z+radius+.001,z+radius+.045)
 }
 shell.push(z0+radius+.181,0,z1-radius-.14,z1-radius-.003,half-.33,half-.225,half-.093,half);
 shell.sort((a,b)=>a-b);
 for(const s of sides){
    const surf=panel(s);
    b.grid((u,v)=>shade(color,.81+.19*v),paint,shell.length-1,5,(u,v,i,j)=>{
      const z=shell[i],dist=min(abs(z-z0),abs(z-z1));
      const y=dist>radius+.00001?sill:r+sqrt(max(0,radius*radius-dist*dist));
      const h=waist(z);return surf(z,max([sill,.293,.407,h-.174,h-.058,h][j],y));
    });
    for(const z of [z0,z1]){
      const arc=(u,t=0)=>[z-(radius+t)*cos(PI*u),r+(radius+t)*sin(PI*u)];
      b.grid(utility?ink:shadeCol,utility?tyre:paint,16,2,(u,v)=>surf(...arc(u,v*(utility?.081:.028)),.019-.014*v));
      b.grid(black,tyre,16,1,(u,v)=>{
         const p=surf(...arc(u),.012);p[0]-=s*v*.264;return p;
      });
      b.grid(0x0e1117,tyre,16,1,(u,v)=>{
         const [q,y]=arc(u);return [s*(H-.269),mix(sill,y,v),q]
      });
      tyres(b,s,H-r*.354,z,r,id);
    }
    const l=z1-z0-radius*2;
    b.rect(utility?ink:shadeCol,utility?tyre:paint,surf,z0+radius,sill,l,.074,.009,3,2);
    b.rect(id===5||van?black:shadeCol,tyre,surf,z0+radius,.393,l,.034,.011,4);
    b.grid(shadeCol,paint,11,1,(u,v)=>{const z=mix(z0+.11,z1+.373,u);return surf(z,waist(z)-.119+.014*v,.012-.011*v)});
    const mid=van?-1.343:.124;
    for(const z of [z0+radius+.101,mid,z1+.01]){
      const lo=z>1?.691:.233;
      b.grid(0x26252b,tyre,1,7,(u,v)=>{
        const t=z+.008*u+(z>1?-.112*(1-v):.056*v);return surf(t,mix(lo,waist(t),v),.007);
      });
    }
    for(const z of [mid-.137,z1-.325]){
      const y=waist(z)-.151;
      const [x,,a]=surf(z,y,.021);
      b.pill(black,tyre,x,y,a,.009,.023,.09,6);
      b.pill(id%2===0?color:chrome,id%2===0?paint:nickel,x+s*.012,y+.005,a,.016,.012,.084,6)
    }
    b.tube(black,tyre,surf(scuttle+.22,waist(scuttle+.22)-.042),[s*(H+.079),waist(scuttle)+.065,scuttle+.145],.026,5);
    b.pill(ink,tyre,s*(H+.096),waist(scuttle)+.073,scuttle+.166,.103,.071,.074,8);
    b.pill(utility?ink:color,paint,s*(H+.096),waist(scuttle)+.089,scuttle+.142,.109,.055,.061,8);
    b.pill(0x80939e,nickel,s*(H+.096),waist(scuttle)+.073,scuttle+.237,.086,.049,.008,8);
    if(taxi){
       for(let j=0;j<15;j++)b.rect(0x17191b,tyre,surf,-.718+j*.077,.594+(j%2)*.077,.077,.077,.013);
    }
    if(van){
      b.rect(0xe9e7da,paint,surf,-2.63,.936,5.51,.158,.019,10);
      b.rect(0x214760,tyre,surf,-2.63,.869,5.51,.06,.021,10);
    }
    if(utility)b.tube(chrome,nickel,[.57*s,height-.048,top0+.081],[.57*s,height+.011,top1-.095],.027,6);
 }
 b.cube(black,tyre,0,sill+.105,0,w-.32,.193,length-.155);
 const deck=[-half,-half+.087,-half+.22,-half+.31,scuttle,.5*(scuttle+hatch),hatch,half-.33,half-.225,half-.093,half].sort((a,b)=>a-b);
 b.grid(color,paint,16,deck.length-1,(u,v,i,j)=>cap(2*u-1,deck[j]));
 // Radiused bumper cheeks join the end caps to the wheel arches.
 for(const s of sides)for(const e of sides){
    const surf=panel(s),f=endcap(e);
    b.grid(shadeCol,paint,6,4,(u,v)=>{
       const z=e*(half-.187);
       const y=mix(sill+.05,waist(e*half)-.043,v);
       const a=f(s*.84,y,.009),c=surf(z,y,.004);
       const d=surf(e*half,y,.013);
       d[2]+=.061*e;
       return lerp(lerp(a,d,u),lerp(d,c,u),u);
    });
 }
 for(const s of sides){
   const f=endcap(s),y=waist(s*half),isFront=s<0;
   b.grid((u,v)=>shade(color,v<.21?.78:1),paint,16,6,(u,v)=>{
     let u1=u*2-1;
     return f(u1,mix(sill,y+(.062-(van?.02:0))*(1-u1*u1),v),.016*sin(PI*v));
   });
   const h=isFront?y-.149:y-.225;
   const lower=sill+.055;
   b.rect(black,tyre,f,-.917,lower,1.834,.077,.022,10);
   b.rect(0x433e3e,tyre,f,-.968,h-.144,1.936,.009,.022,10);
   if(isFront){
      const size=van?.451:id===5?.49:.414;
      const grill=(u,v,d)=>f(u*size*(.84+.16*v),h-.136+.219*v,d);
      b.rect(0x13181d,tyre,grill,-1,0,2,1,.022,9,3);
      for(let j=0;j<4;j++)b.rect(j===3?chrome:smoke,nickel,grill,-.99,.148+j*.244,1.98,j===3?.086:.041,.028,8);
      b.rect(black,tyre,f,-.513,lower+.049,1.026,.117,.022,12);
      b.rect(0x7d8184,nickel,f,-.493,lower+.073,.986,.012,.025,9);
      b.rect(chrome,nickel,grill,-.087,.31,.174,.397,.032);
   }else{
      b.rect(shadeCol,paint,f,-.405,h-.184,.81,.207,.023,7);
      b.rect(chromeLine,nickel,f,-.449,h+.025,.898,.027,.039,9);
      if(utility||compact)b.rect(ink,tyre,f,-.32,h+.018,.64,.04,.05,8);
   }
   for(const k of sides){
     const of=(u,v,d)=>f(k*(.452+.482*u-.054*v),h-.05+u*.064+(v-.5)*.167,d);
     b.rect(black,tyre,of,0,-.013,1,1.05,.034,5,3);
     b.rect(isFront?0x607583:0xb60920,isFront?nickel:rear,of,.022,.102,.946,.801,.039,6,2);
     if(isFront){
       for(const x of [.27,.63])b.grid(0xd4e5e9,lamp,10,1,(t,v)=>of(x+cos(t*TAU)*(.081+.056*v),.517+sin(t*TAU)*(.213+.109*v),.046),true);
       b.rect(0xfffaf3,lamp,of,.283,.806,.688,.073,.053,3);
       b.rect(ink,tyre,f,k*.618,lower+.074,k*.268,.104,.033,3);
       b.rect(chrome,nickel,f,k*.706,lower+.092,k*.093,.061,.045,2);
     }else{
       b.rect(0xf51e27,rear,of,.112,.69,.767,.125,.043,5);
       b.rect(0xc0c7ca,nickel,of,.09,.378,.639,.158,.046,4);
       b.rect(0xa6101a,rear,f,k*.683,lower+.101,k*.184,.033,.036,4);
     }
     b.rect(0xfd9e41,nickel,of,.804,.25,.157,.252,.047,2);
   }
   const plate=isFront?max(h-.248,lower+.153):h-.072;
   const w=.265/H;
   b.rect(ink,tyre,f,-w-.017,plate-.068,w*2+.034,.136,.049,4);
   b.rect(0xf0f0eb,tyre,f,-w,plate-.055,w*2,.11,.053,4);
   const onPlate=(x,y)=>f(x*s,y,.059);
   lettering(b,plates[id],-w*.902,plate-.029,w*1.351,.061,onPlate,0x151825,tyre);
   lettering(b,'08',w*.609,plate-.009,w*.288,.047,onPlate,0x151825,tyre);
   b.rect(ink,tyre,f,s*w*.511,plate-.054,.004,.106,.059);
   b.rect(0x355580,tyre,f,s*w*.714,plate-.025,s*w*.164,.009,.06);
   b.rect(0xc43733,tyre,f,s*w*.714,plate-.034,s*w*.164,.009,.06);
 }

 // Coherent glasshouse profile shared by the roof, the windshield and
 // side windows. Different overhangs change the whole silhouette.
 const rim=(u,v)=>{
   const a=mix(scuttle,top0,v)-sin(PI*v)*.064;
   const d=mix(hatch,top1,v)+sin(PI*v)*.053;
   const z=mix(a,d,u);
   const y=mix(waist(z)-.028,height-.091+.035*sin(PI*u),v);
   const x=mix(H-.03,H-(van?.094:.21)+.022*sin(PI*u),v)+.031*sin(PI*v);
   return [x,y,z]
 };
 b.grid(color,paint,10,7,(u,v)=>{
    const [x,y,z]=rim(v,1),t=u*2-1;
    return [x*t,y+.052*(1-t*t),z+(2*v-1)*.059*(1-t*t)]
 });
 for(const s of sides){
    const side=(u,v,d=0)=>{const [x,y,z]=rim(u,v);return [(x+d)*s,y,z]};
    b.grid(color,paint,8,7,(u,v)=>side(u,v));
    b.rect(ink,tyre,side,.024,.077,.882,.858,.014,15,7);
    const windows=van?5:utility||compact?3:2;
    const div=windows===2?[.05,.478,.861]:windows===3?[.05,.392,.686,.85]:[.052,.239,.39,.553,.702,.861];
    const pane=(u,v,d)=>side(u,v,d+.001*sin(u*TAU));
    for(let i=0;i<windows;i++){
      const left=div[i]+.012,width=div[i+1]-left-.016;
      b.grid((u,v)=>v>.95?0x25313c:i&&v<.87?0x243546:0x344c61,windowGlass,5,4,
        (u,v)=>pane(left+u*width+(i===0?v*v*(van?.014:.063)*(1-u):i===windows-1?-v*v*(van?.013:.043)*u:0),.137+.719*v,.025));
    }
    b.rect(0x9ca5ae,nickel,side,.034,.076,.835,.023,.027,13);
    const screen=(u,v,d=0)=>{
       const [x,y,z]=rim(s===1?1:0,v),a=1-u*u;
       return [u*x,y+a*mix(.09,.052,v)+d*.74,z+s*(a*(.06+sin(PI*v)*.04)+d)]
    };
    b.rect(color,paint,screen,-1,0,2,1,0,8,7);
    b.rect(black,tyre,screen,-.937,.056,1.874,.889,.012,9,6);
    b.grid((u,v)=>shade(0x34516b,.63+.48*v),windowGlass,10,6,(u,v)=>screen((2*u-1)*.909,.103+v*.786,.021));
    if(s>0)b.rect(0xb90e22,rear,screen,-.206,.878,.412,.066,.026,4);
    if(utility||compact)b.pill(color,paint,0,height-.032,top1,.657,.029,.133);
    if(s<0){
       for(const q of sides)b.tube(black,tyre,screen(-.454+q*.409,.111,.025),screen(.229+q*.409,.201,.043),.009,4);
    }
 }
 if(taxi){
   b.pill(0xffa819,paint,0,height+.035,-.028,.24,.093,.113,10);
   for(const s of sides)for(let k=-2;k<=2;k++)b.cube(black,tyre,k*.059,height+.047+((k+2)%2)*.042,-.028+.116*s,.049,.043,.013)
 }
 if(van){
    b.pill(0xe4c584,paint,0,height-.064,.26,.562,.154,.82);
    b.pill(0x253645,tyre,0,2.351,-2.401,.699,.156,.061);
    b.cube(0x0e1721,tyre,0,2.351,-2.463,1.278,.234,.019);
    lettering(b,'08 ЦЕНТР',-.561,2.268,1.122,.166,(x,y)=>[-x,y,-2.478],0xffb935,lamp);
    for(const s of sides){
      const onSide=(z,y)=>[s*(H+.019),y,-z];
      b.cube(0x242b2c,tyre,s*(H+.015),.681,0,.005,.285,1.271);
      lettering(b,'08 ЦЕНТР',-.522*s,.608,1.044*s,.149,onSide,0xffdea6,lamp);
    }
 }
 const obj=b.finish('vehicle'),g=obj.geometry,uv=new Float32Array(g.attributes.position.count*2);
 b.axles.forEach(([y,z],i)=>{uv[i*2]=y;uv[i*2+1]=z});
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 return obj
}
export function localTraffic(){
 return fleet.map((spec,i)=>buildFleet(i))
}
