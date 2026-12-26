// Portraits are sculpted at authoring time. The features are positioned on
// the same facial profile as the head, not on a billboard in front of it.
import {METAL,LEATHER,SKIN,HAIR} from './couture.mjs';
const {cos,sin,abs,pow,max,min,sqrt,exp,PI}=Math;
const lerp=(a,b,t)=>a+(b-a)*t, sat=t=>min(1,max(0,t));
const bell=(x,y)=>exp(-x*x-y*y);
const skinTone=[0xe7a77e,0xc68a62,0xf0b78c,0xcf9168,0xe29d6e,0xeab18c,0xf0bc96,0xd3986f,0xe7a37a,0xeaae88,0xe1b18f,0xb87b51,0xf5c1a0];
const hairTone=[0x251d1e,0x1e1a20,0x281e21,0x817675,0x4c2c22,0x392a26,0x211c23,0x543a2d,0x272024,0x3e302b,0x766764,0x241e1b,0x683824];
export const complexion=v=>skinTone[v];

export function portrait(api) {
 const {rig,v,kit,skin,shade,material,oval,cord,sheet}=api;
 const {head}=rig;
 const lead=!v, woman=v>0&&!(v%2), elder=v===3||v===10, beard=v===7||v===11;
 const tint=skinTone[v],dark=hairTone[v],eyebrow=shade(dark,elder?.7:.85);
 const eyeBlack=0x291e1b,earRose=woman?0xe59176:0xc88161;
 // Cheekbones, muzzle, temple and ears vary independently.
 const width=[1,.98,1.02,1.077,.96,1.003,1.05,.993,1.03,1.06,1.02,.985,.964][v];
 const jaw=woman?.92:beard?1.12:v===1?.966:1.034;
 const tilt=(woman?.0036:.0015)+sin(2*v)*.0012;
 const nose=woman?.83:elder?1.21:v===5?1.15:1;
 const frame=[
   // y, half width, front depth, back depth
   [1.53,.036*jaw,.089,.013],[1.536,.052*jaw,.105,.029],
   [1.548,.067*jaw,.110,.050],[1.564,.077*jaw,.108,.069],
   [1.578,.083*jaw,.110,.079],[1.591,.088*(.55+.45*jaw),.110,.085],
   [1.602,.091,.109,.090],[1.61,.093,.109,.094],
   [1.615,.094,.109,.096],[1.622,.096,.109,.099],
   [1.632,.097,.108,.101],[1.646,.096,.107,.103],
   [1.656,.095,.106,.104],[1.666,.094,.106,.105],
   [1.679,.094,.109,.106],[1.695,.096,.109,.104],
   [1.718,.096,.105,.098],[1.743,.091,.094,.088],
   [1.767,.075,.078,.073],[1.784,.051,.056,.052],[1.793,.018,.026,.016]
 ];
 const W=.0372*width+(v===3?.002:0);
 const eyeHeight=1.654+sin(v)*.002;
 function profile(y) {
   let j=0;
   while(j<frame.length-2&&frame[j+1][0]<y)j++;
   const a=frame[j],b=frame[j+1],f=sat((y-a[0])/(b[0]-a[0]));
   return [lerp(a[1],b[1],f)*width,lerp(a[2],b[2],f),lerp(a[3],b[3],f)];
 }
 // Smooth nose bridge, orbital socket with supraorbital rim, philtrum,
 // malar pad and cleft under the lower lip.
 function plane(x,y,f=1) {
   x=abs(x);
   let relief=nose*(.019*bell(x/.013,(y-1.627)/.036)+.0146*bell(x/.015,(y-1.618)/.011)
     +.013*bell((x-.013)/.007,(y-1.612)/.006)-.0018*bell(x/.004,(y-1.599)/.008));
   relief+=.0058*bell((x-.037)/.031,(y-1.674)/.011)
     -.005*bell((x-W)/.022,(y-eyeHeight)/.015)
     +.0046*bell((x-.052)/.032,(y-1.632)/.025)+.0012*bell(x/.038,(y-1.582)/.014);
   return f*relief;
 }
 function front(x,y) {
   const [rx,rz]=profile(y),k=sqrt(max(0,1-(x/rx)**2));
   return -.008-rz*pow(k,.76)-plane(x,y,k);
 }
 material(SKIN);
 const rings=frame.map(([y,w,f])=>[y,w*width,f,-.008]);
 const sides=lead?44:28;
 skin(head,tint,rings,sides,1,(p,a,j)=>{
   // Remap the front half to keep a dense nose and concentric eyelids.
   const h=a>PI?a-2*PI:a;
   const t=h-.45*sin(h);
   const [y,rx,f,b]=frame[j],m=cos(t);
   p[0]=rx*width*sin(t);
   p[2]=m>0?front(p[0],y):-.008-b*m;
   if(j<5)p[1]+=(1-sat(j/5))*.02*(1-max(m,0));
 },(p,a,j)=>{
   const [x,y,z]=p, q=abs(x), face=sat(-z/.08);
   const deep=.157*bell((q-W)/.024,(y-eyeHeight)/.016)+.22*bell(q/.017,(y-1.604)/.007)
     +.13*bell(q/.02,(y-1.57)/.007)+.15*bell(q/.096,(y-1.72)/.015);
   const stubble=woman?0:beard?.62:elder?.12:.153;
   const warm=q>.029&&q<.069&&y>1.613&&y<1.642&&z<-.069;
   const amount=.93-.38*sat((1.546-y)*47)+.074*face-face*deep
       -sat((1.602+q*.17-y)*40)*stubble-.15*sat((q-.07)*30);
   const c=shade(tint,max(.16,amount));
   if(!warm)return c;
   return (min(255,(c>>16)+6)<<16)+max(0,(c&0xffff)-0x0302);
 },true);
 for(const s of [-1,1]){
   const x0=s*width*.096;
   // The ears include a rolled helix and recessed concha.
   skin(head,tint,[[1.599,.006,.009,-.008,x0],[1.607,.01,.015,-.008,x0+s*.003],
     [1.634,.014,.021,-.007,x0+.004*s],[1.66,.015,.022,.001,x0+.006*s],
     [1.67,.008,.013,.002,x0+.006*s]],lead?10:7,.93,null,(p,a)=>shade(tint,.81+.13*cos(a)));
   oval(head,shade(earRose,.7),x0+.016*s,1.637,-.003,.003,.021,.012,6,.002*s);
   if(lead||woman){
     cord(head,shade(tint,1.17),[[x0+.011*s,1.609,-.012,.002],[x0+.018*s,1.637,.01,.0035],
       [x0+.019*s,1.657,.011,.0037],[x0+.018*s,1.664,0,.0036],[x0+.016*s,1.649,-.013,.002]],5);
     if(woman){material(METAL);oval(head,0xf9cf79,x0+.011*s,1.605,-.01,.004,.005,.004,6);material(SKIN)}
   }
   const eye=rig.eyes[s>0?1:0];
   const ex=W*s,ew=woman?.018:.0169;
   const rad=woman?.00735:.0069;
   const lid=(u,v)=>{
     const q=(2*u-1),x=ex+q*ew*s,y=eyeHeight+tilt*q;
     const arc=pow(max(0,1-q*q),.79);
     const dy=lerp(-.0044,.00645,v)*arc;
     const z=front(x,y+dy)-.0036-.003*arc;
     return [x,y+dy,z];
   };
   material(LEATHER);
   sheet(eye,8,2,(u,v)=>[lid(u,v),v===1?0xad8880:v?0xeedcd1:0xe8c7b4],s<0);
   // Upper and lower lids close into the temple. The opening, limbal
   // ring and pupil are deliberately small at street-camera scale.
   const iris=elder?0x4f4239:[1,6,9,10].includes(v)?0x555745:0x633f2c;
   let cz=front(ex,eyeHeight)-.00725;
   function pupil(col,radius,dz,dx=0,dy=0) {
     const arc=lead?14:10;
     sheet(eye,arc,1,(u,v)=>{
       const f=2*PI*u;
       const t=radius*v;
       const x=ex+t*sin(f)+dx,y=eyeHeight+min(.006,max(-.0043,t*.91*cos(f)+dy+.00058));
       const z=cz-dz+((x-ex)*.269*s)+t*.04;
       return [[x,y,z],col];
     },false);
   }
   pupil(eyeBlack,rad,.001);pupil(iris,rad*.81,.00142);
   pupil(0x161219,rad*.56,.00194);pupil(0xfffaf0,lead?.00135:.00119,.00257,-.0024,.0022);
   material(SKIN);
   for(const upper of [0,1]){
     sheet(eye,8,1,(u,v)=>{
       const [x,y,z]=lid(u,upper),h=sin(u*PI);
       return [[x,y+(upper?1:-1)*v*(.001+h*.003),z+v*.003],upper?shade(tint,.62):shade(tint,.85)];
     },(s<0)===!!upper);
     if(upper||lead)sheet(eye,8,1,(u,v)=>{
       const [x,y,z]=lid(u,upper);
       return [[x,y+v*((upper?.0016:-.00086)*(.42+sin(u*PI))),z-.0015],upper?eyebrow:shade(tint,.52)];
     },(s<0)===!!upper);
   }
   const arch=woman?.007:.0045;
   sheet(head,7,2,(u,t)=>{
     const x=s*lerp(.013*width,.065*width,u);
     const y=eyeHeight+.016+arch*sin(PI*u*.91)+.0017*u-.004*max(0,3*u-2)
       +t*(.0012+(woman?.0045:.0064)*sin((.245+u*.785)*PI));
     return [[x,y,front(x,y)-.00265-.00065*sin(t*PI)],shade(eyebrow,.92+t*.4)];
   },s<0);
   if(lead||elder){
     sheet(head,8,1,(u,t)=>{
       let [x,y]=lid(u,elder?0:1);y+=(elder?-1:1)*(.004+.003*sin(u*PI)+.001*t);
       return [[x,y,front(x,y)-.0013],shade(tint,.69)];
     },(s<0)!==elder);
   }
   // Nares lie on the underside of the tip of the nose.
   const nx=.0105*s,ny=1.609;
   oval(head,shade(earRose,.28),nx,ny,front(nx,ny)-.001,.0041,.00165,.0021,6);
 }
 const halfMouth=(woman?.025:.0275)+.0014*cos(v);
 const smile=(v===7?.001:woman?.0032:.00245);
 for(const upper of [false,true])sheet(upper?head:rig.lip,lead?16:10,2,(u,t)=>{
   const q=u*2-1,x=q*halfMouth,b=max(0,1-q*q);
   const mid=1.5838+smile*q*q+.0005*sin(u*5*PI);
   const curve=upper?(.0045+.0019*sin(abs(q)*2.1*PI)):-.0062;
   const y=mid+t*curve*b;
   const col=woman?(upper?0xa64a46:0xd67468):(upper?0x9a5344:0xd58973);
   return [[x,y,front(x,y)-.0015-(1-t*t)*.0035*b],t===0?0x643333:t>.9?shade(tint,.84):col];
 },!upper);
 sheet(head,14,1,(u,t)=>{
   const q=u*2-1,x=q*halfMouth,y=1.5834+smile*q*q+.0005*sin(u*5*PI)+.00105*t;
   return [[x,y,front(x,y)-.0025-.0036*(1-q*q)],0x552a25,t?head:rig.lip];
 });
 if(beard)for(const s of [-1,1]){
   material(HAIR);
   sheet(head,9,2,(u,t)=>{
     const x=s*(.001+u*.031),y=1.5905-.007*u**3+t*.006;
     return [[x,y,front(x,y)-.003],shade(dark,t>.5?1.9:1.39)];
   },s<0);
 }
 // Hair follows the scalp all the way down to the neckline. The moving
 // part and separate fringe sit over the cap with continuous normals.
 material(HAIR);
 const crop=[1,3,11].includes(v), loose=[6,8,12].includes(v), part=v===6||v===5?-1:1;
 const top=(crop?1.801:woman?1.815:1.824)+(v===9?.009:0);
 const edge=a=>{
   const c=cos(a),s=sin(a)*part;
   let y=1.582+.075*(1+c);
   y+=.024*bell((c-.092)/.181,0)-.048*bell((c-.348)/.095,0);
   if(c>.3)y-=.015*(1-abs(s))*(elder?-1:1)+.004*sin(7*a)+.003*cos(12*a)+(woman?.005:.002)*s;
   return y;
 };
 // Point on an ellipsoidal crown, bottomedge to tip. A second layer of
 // narrow tapered splines describes the direction of growth.
 function crown(a,t,extra=0) {
   const y=lerp(edge(a),top,sin(t*PI*.5));
   const b=max(0,(y-1.712)/(top-1.712));
   const k=sqrt(max(0,1-b*b));
   const u=sin(a),f=cos(a);
   const vol=(crop?.008:woman?.011:.011)+extra+.0016*sin(13*a+t*3);
   const fade=sat((1.666-y)*11);
   const x=(.097*width+vol-.035*fade)*u*k-b*b*(crop?.004:.01)*part;
   const z=-.007-k*f*((f>0?.113:.113)+vol+-.029*fade)-.011*max(0,f)*sin(b*PI);
   return [x,y,z];
 }
 sheet(head,lead?42:26,8,(u,t)=>{
    const a=2*PI*u;
    const c=shade(dark,.64+.63*sin(t*PI)+.17*cos(a*13+t*3)+.38*t);
    return [crown(a,t),c];
 });
 sheet(head,lead?42:26,1,(u,t)=>{
   const p=crown(u*PI*2,0,-.013*t);
   p[1]+=t*.006;
   return [p,shade(dark,.66)];
 },true);
 if(!kit){
   const count=lead?15:crop?5:9;
   for(let j=0;j<count;j++){
     const a0=(j/(count-1)-.5)*2.59*part;
     const right=a0*part>.58,phase=sin(j*3.67);
     const width=lead?.0115:crop?.006:.014;
     const strand=[];
     for(let i=0;i<7;i++){
       const t=i/6;
       const a=lerp(a0,(right?.86:.33)*part,t)+part*(right?.12:.41)*sin(t*PI);
       const p=crown(a,t*(right?.53:.84),.0004+.0038*sin(t*PI));
       if(i===0)p[1]-=max(0,cos(a0))*(crop?.001:loose?.015+phase*.011:.006+phase*.007);
       p[1]+=.004*sin(t*PI);
       strand.push([...p,width*(.11+.9*sin(pow(t,.7)*PI)),shade(dark,.79+.62*sin(PI*t)+.21*phase)]);
     }
     cord(head,dark,strand,lead?6:4,.64);
   }
 }
 if(!loose){
   const count=lead?14:7;
   for(let j=0;j<count;j++){
     const a0=PI+(j/(count-1)-.5)*3.02,phase=cos(j*21.62);
     const trail=[];
     for(let i=0;i<5;i++){
       const t=i/4;
       const p=crown(a0+.128*t*part,t*.846,.0001);
       p[1]-=(1-t)*(.004+.003*phase);
       trail.push([...p,(.003+sin(PI*t)*.012),shade(dark,.55+.55*sin(PI*t)+.18*phase)]);
     }
     cord(head,dark,trail,4,.28);
   }
 }
 if(loose&&!kit)for(const s of [-1,1]){
   sheet(head,9,7,(u,t)=>{
     const a=(1.08+u*2.08)*s;
     const root=crown(a,.51);
     const low=(v===6?1.432:1.505)+.013*sin(a*7)**2+.02*cos(a);
     const y=lerp(low,root[1],t);
     const d=(.111+.014*sin((1-t)*PI)+.015*(1-t))*(1-.09*t*t);
     return [[lerp(sin(a)*d,root[0],t**4),y,lerp(-cos(a)*(d+.011)+.037*(1-t),root[2],t**4)],
       shade(dark,(.67+.86*t)+.26*sin(a*12+t))];
   },s<0);
   for(let j=0;j<3;j++){
     const a=1.02+j*.148;
     const p=crown(a*s,.42);
     cord(head,dark,[[s*(.085+j*.017),1.49+.017*j,-.036,.0008],[s*(.107+j*.009),1.56,-.052,.014],
       [s*(.095+j*.009),1.654,-.066,.018],[...p,.013]],4,.72);
   }
 }
 if(woman&&!loose){
   const pony=v===2;
   oval(head,dark,0,1.713,.114,.055,.059,.054,9);
   if(pony){
     cord(head,dark,[[.036,1.406,.156,.013],[.003,1.476,.165,.029],[-.015,1.578,.182,.042],
       [-.013,1.679,.163,.044],[0,1.708,.129,.027]],8);
     oval(head,0x86412e,0,1.69,.153,.045,.02,.034,7);
   }
 }
 if([3,5,10].includes(v)&&!kit){
   // Distinct frames and bridge. Optical frames leave the eyes visible.
   const lens=v===3,frameColor=v===10?0xb3804d:0x2d2526;
   material(METAL);
   for(const s of [-1,1]){
     const loop=[],ex=.0378*s;
     for(let j=0;j<=14;j++){
       const t=j/14*PI*2;
       const x=ex+.0308*s*sin(t);
       const y=eyeHeight+(v===5?.021:.0185)*Math.sign(cos(t))*pow(abs(cos(t)),.76);
       loop.push([x,y,-.132+.016*sin(t),.0023]);
     }
     cord(head,frameColor,loop,4);
     cord(head,frameColor,[[s*.064,1.66,-.118,.003],[s*.091,1.66,-.076,.003],[s*.108,1.657,.006,.0035]],4);
     if(lens){
       material(LEATHER);
       sheet(head,14,1,(u,t,i)=>{
         const [x,y,z]=loop[i];
         return [[lerp(ex,x,t),lerp(eyeHeight,y,t),lerp(-.135,z,t)],y>eyeHeight?0x465260:0x231e21];
       },s<0);material(METAL);
     }
   }
   cord(head,frameColor,[[-.009,1.66,-.146,.0026],[0,1.662,-.149,.003],[.009,1.66,-.146,.0026]],5);
 }
}
