// Distinct clothing patterns use the same skeleton, approximate joint
// lengths and named hand sockets, including the Foodster riding animations.
import {dressKit,METAL,LEATHER,SKIN,WEAVE} from './couture.mjs';
import {portrait,complexion} from './portraits.mjs';
const {cos,sin,abs,pow,sign,PI,min,max,exp}=Math;
const ivory=0xfff5dc,white=0xf5f2ea,ink=0x20232b;
const lerp=(a,b,t)=>a+(b-a)*t, sat=t=>min(1,max(0,t)), powg=(x,n)=>pow(abs(x),n)*sign(x);
const looks=[
 // coat, knit ribs, contrasting piping, trousers, footwear
 [0xd62030,0x8c1022,ivory,0x273145,0xe5e3d9],
 [0x345f89,0x1d3148,0x94b9d1,0x364052,0xe2e1d7],
 [0xe69537,0xb95623,0xffddb7,0x335079,0xf7ecdd],
 [0x283e47,0x18242e,0xbfa382,0x9d8161,0x513b33],
 [0x42715a,0x30443d,0xf0b14c,0x2a364c,0xebe2ce],
 [0xdad7ca,0x34433f,0x5b7f68,0x4c6886,0x36302a],
 [0xb44f68,0x6a364d,0xf3cbad,0x463743,0x623f35],
 [0x845134,0x422d26,0xf3e7d2,0x28323e,0x553523],
 [0x314974,0x202c46,0x99a9c8,0xa2957a,0xefdfca],
 [0x943b29,0x582522,0xe8c098,0x302d28,0x3f3832],
 [0x9a8b75,0x675945,0x813a42,0x463633,0x7d5037],
 [0x225d5e,0x14303c,0xd3cfc5,0x7e7158,0xd9dbc6],
 [0xdad4bd,0xb9a880,0x99492c,0x3b4e59,0xeee1d5],
];
function body(api){
 const {v,kit,rig,shade,skin,loft,material,cord,sheet,block,panel,oval}=api;
 const {chest,pelvis,head}=rig;
 const lead=!v,woman=v>0&&!(v%2),hood=!kit&&[1,2,8,11].includes(v);
 const scarf=!kit&&[4,6,10].includes(v),open=!kit&&[3,5,7,9,12].includes(v);
 const [coat,rib,edge,pants]=kit?.colors??looks[v];
 const waist=kit?1:[1,.986,.91,1.116,.876,1,.96,1.04,.884,1.08,1.034,.945,.913][v];
 const fit=kit?1:woman?.918:1;
 const front=kit?.013:woman?.019:.005;
 material(WEAVE);
 skin(pelvis,pants,[[.846,.131,.075,.008],[.89,.172,.118,.008],[.946,.174,.118,.007],[.981,.163,.105,.001]],
   lead?16:10,.91,null,(p,a,j)=>shade(pants,.68+.23*(j===1?1:.5)));
 // Every fold, welt and piping segment is evaluated on this same pattern.
 // The lower edge follows the pelvis when leaning into a turn.
 const rows=[
   [.955,.187,.134,.004],[.969,.188,.132,.005],[.992,.187,.133,.004],
   [1.007,.205,.138,.005],[1.028,.208,.139,.005],[1.047,.195,.134,.004],
   [1.072,.2,.137,.005],[1.144,.188,.127,.004],[1.193,.194,.126,.003],
   [1.241,.199,.129,.001],[1.296,.205,.129,-front*.28],
   [1.339,.212,.133,-front*.39],[1.365,.218,.133,-.004],[1.385,.219,.131,-.004],
   [1.404,.221,.123,-.004],[1.433,.218,.111,-.004],[1.454,.194,.098,-.005],
   [1.477,.135,.086,-.007],[1.491,.082,.071,-.01]
 ].map(([y,rx,rz,z],j)=>{
   const w=sat((y-1.144)*4);
   const tight=woman&&!kit?.013*exp(-((y-1.151)**2)/.006):0;
   const drape=(v===6||v===10)&&!kit?.026*sat((1.13-y)*6):0;
   const k=sat((y-.94)/.19);
   return [y-drape,rx*lerp(j<3?max(.996,waist):waist,fit,w)-tight,rz*lerp(j<3?max(1,waist):.4+.6*waist,fit,w)-tight*.46,z,0,k>=1?chest:[pelvis,chest,k]];
 });
 function fold(j,a){
   const [y,rx,rz,z]=rows[j];
   let f=sin(5*a+2*j)*.002+cos(9*a-j)*.0015;
   if(j===0||j>14)f*=.18;
   if(j>2&&j<7)f+=cos(6*a+j*.83)*.003;
   const x=(rx+f)*powg(sin(a),.84);
   const dz=(rz+f)*powg(cos(a),.84);
   return [x,y+.004*sin(2*a+.41)*sin(j*1.21)+(j===3||j===5?.008*sin(a*3+1):0),z-dz];
 }
 const nx=lead?24:14;
 skin(chest,coat,rows,nx,.84,(p,t,j)=>{
    const w=fold(j,t);p[0]=w[0];p[1]=w[1];p[2]=w[2];
 },(p,a,j)=>{
    const k=abs(sin(a));
    const under=1-.28*k**4*sat((1.42-p[1])*10);
    const c=j<2?rib:(lead||kit)&&k>.96&&j<12?rib:coat;
    return shade(c,under*(.98+.046*sin(5*a+j*.81)-(j===5?.18:0)-(j===3?.08:0)-.12*sat((p[1]-1.442)*24)));
 });
 // Interpolate on the tessellated jacket for snugly fitted markings.
 function on(j,a,d=.004){
   const t=a/(2*PI)*nx,i=Math.floor(t),u=t-i;
   const p=fold(j,2*PI*i/nx),q=fold(j,2*PI*(i+1)/nx);
   return [lerp(p[0],q[0],u)+sin(a)*d,lerp(p[1],q[1],u),lerp(p[2],q[2],u)-cos(a)*d];
 }
 function tape(c,j0,j1,a,b,d=.004,steps=1){
   sheet(chest,steps,j1-j0,(u,t,i,n)=>{
     const j=j0+n;
     return [on(j,lerp(a(j),b(j),u),d),c,rows[j][5]];
   });
 }
 function belt(c,j,frac,h,d=.004){
   sheet(chest,nx,1,(u,t)=>{
     const a=2*PI*u,p=on(j,a,d);
     p[1]+=frac+t*h;
     return [p,c,rows[j][5]];
   });
 }
 if(lead||kit) {
   belt(edge,13,-.008,.02);
   belt(shade(coat,.51),13,-.014,.003);
   belt(shade(edge,.92),1,.004,.0045);
 }else if(v===1||v===11){
   belt(edge,10,0,.026);
   belt(edge,11,.001,.005);
 }
 if(open){
   const split=j=>.26+sat((j-10)*.13)*.38;
   tape(v===5?0x46534a:v===9?0x303743:0xe9ddc9,0,18,j=>-split(j)-.021,j=>split(j)+.021,.006,6);
   for(const s of [-1,1]){
     tape(rib,0,17,j=>s*split(j)-.062,j=>s*split(j)+.062,.009);
     tape(shade(coat,1.19),0,17,j=>s*(split(j)+.073)-.014,j=>s*(split(j)+.073)+.014,.009);
   }
 }else if(!scarf||v===10){
   tape(rib,0,18,()=>-.043,()=>.043,.005);
   tape(lead?0xe2b092:ink,0,17,()=>-.008,()=>.008,.006);
   if(lead){
     for(const s of [-1,1]){
       tape(shade(coat,.76),2,11,j=>s*(.95-.055*(j-2))-.014,j=>s*(.95-.055*(j-2))+.014,.005);
       tape(shade(coat,.78),2,16,j=>PI+s*(.89-.025*(j-2))-.012,j=>PI+s*(.89-.025*(j-2))+.012,.004);
     }
   }
 }
 for(const s of [-1,1]){
   const cut=j=>s*(.782+(j-3)*.035);
   tape(rib,3,8,j=>cut(j)-.058,j=>cut(j)+.058,.005);
   tape(shade(coat,1.2),3,8,j=>cut(j)-.026,j=>cut(j)+.026,.007);
   if(lead){
     const p=on(8,cut(8),.01);material(METAL);
     cord(chest,0xd5cfb6,[[...p,.004],[p[0]-.006*s,p[1]-.029,p[2]-.002,.003]],5);
     material(WEAVE);
   }
 }
 // The nape and collar are separate volumes, with occlusion at the folds.
 material(SKIN);
 const neck=complexion(v);
 skin(chest,neck,[[1.433,.09,.078,.001],[1.502,.065,.066,-.004,0,[chest,head,.19]],
   [1.55,.064,.066,-.009,0,[chest,head,.73]],[1.61,.069,.074,-.011,0,head]],
   lead?16:10,.95,null,(p,a,j)=>shade(neck,.68-.23*max(0,cos(a))));
 material(WEAVE);
 if(hood){
   skin(chest,coat,[[1.238,.045,.039,.127],[1.302,.122,.054,.127],[1.401,.173,.076,.112],
     [1.464,.161,.084,.085],[1.499,.118,.089,.056],[1.504,.086,.051,.041]],11,.81,
     (p,a,j)=>{if(j>2)p[1]+=.011*sin(3*a);},(p,a,j)=>shade(coat,j===3?1.09:j===4?.65:.91));
   for(const s of [-1,1]){
     cord(chest,edge,[[s*.069,1.465,-.089,.005],[s*.047,1.407,-.129,.004],
       [s*.044,1.346,-.151,.0035],[s*.05,1.29+s*.021,-.141,.0035,ink]],5);
   }
 }
 if(scarf){
   loft(chest,edge,[[1.412,.099,.106,-.025],[1.44,.14,.132,-.016],[1.466,.137,.127,-.01],
    [1.48,.126,.12,-.008],[1.492,.128,.124,-.008],[1.511,.106,.106,-.008]],12,.87,
    j=>shade(edge,[.63,.93,.73,1.04,.94][j]),(p,a,j)=>{p[1]+=.013*sin(a+j*.64);});
   cord(chest,edge,[[.077,1.218,-.141,.032],[.085,1.304,-.153,.038],[.053,1.392,-.151,.042],
     [.043,1.458,-.123,.046]],6,.31);
 }else{
   const collar=lead||kit?rib:hood?coat:rib;
   const drop=lead||kit?0:open?.043:.019;
   loft(chest,collar,[[1.447,.101,.091,-.003],[1.475,.098,.091,-.008],
     [1.5-drop*.38,.092,.087,-.009],[1.509-drop*.63,.092,.087,-.01],
     [1.517-drop*.75,.089,.083,-.01],[1.517-drop*.75,.073,.072,-.01]],lead?18:10,.92,
     j=>(lead||kit)&&j===2?edge:j===4?shade(collar,.37):collar);
   if(lead||kit){
     material(LEATHER);
     block(chest,ink,0,1.475,-.108,.014,.078,.017);
     material(METAL);block(chest,0xdbcab9,0,1.451,-.118,.009,.03,.008);
     material(WEAVE);
   }
 }
 if(lead&&!kit){
   // Varsity lettering follows the back as it twists. The border loop,
   // centre of the eight and small sewn lotus are independently fitted.
   function back(x,y,d=.005){
     let j=6;
     while(rows[j+1][0]<y)j++;
     const f=(j)=>{
       const a=PI-Math.asin(powg(x/rows[j][1],1/.84));
       return on(j,a,d);
     };
     const a=f(j),b=f(j+1);
     return [x,y,lerp(a[2],b[2],(y-a[1])/(b[1]-a[1]))];
   }
   for(const s of [-1,1]){
     const cx=.055*s,cy=1.258;
     function loop(w,h,r,color,d){
       sheet(chest,20,1,(u,t)=>{
         const x=cx+(w-r*t)*powg(sin(PI*2*u),.48);
         const y=cy+(h-r*t)*powg(cos(PI*2*u),.48);
         return [back(x,y,d),color];
       });
     }
     loop(.046,.075,.025,0x781626,.005);
     loop(.043,.072,.022,ivory,.007);
     loop(.038,.067,.002,0xf2bd87,.008);
     if(s>0)sheet(chest,3,1,(u,t)=>[back(cx+(u-.5)*.064,cy+(t-.5)*.018,.008),ivory],true);
   }
   for(const s of [-2,-1,0,1,2]){
     const y=1.412,q=s*.022;
     const a=back(s*.004,y),b=back(q*.6-.009,y+.023-abs(q)*.21),
       c=back(q,y+.046-abs(q)*.53),d=back(q*.6+.009,y+.023-abs(q)*.21);
     panel(chest,s?0xf9ba4b:0xffe6a1,[d,c,b,a]);
   }
   // Matching stitched motif above the heart.
   for(const s of [-1,0,1]){
     const x=-.091;
     const tag=(q,y)=>[x+q,y,-.132-q*.25];
     panel(chest,s?ivory:0xffca4e,[tag(.002*s,1.278),tag(.01*s-.009,1.293),
       tag(.022*s,1.31-.011*abs(s)),tag(.01*s+.009,1.293)]);
   }
 }else if(!kit&&[2,5,8,11].includes(v)){
   // Day packs and their curved webbing help distinguish people in crowds.
   const bag=v===2?0x633f2c:v===5?0x37423b:v===8?0xa35d35:ink;
   material(LEATHER);
   skin(chest,bag,[[1.049,.109,.04,.143],[1.073,.148,.085,.149],[1.114,.161,.085,.15],
     [1.32,.154,.075,.139],[1.401,.136,.063,.133],[1.444,.09,.037,.119]],10,.63,
     null,(p,a,j)=>shade(bag,j===4?1.13:j===2?.77:.95));
   loft(chest,shade(bag,1.34),[[1.087,.097,.023,.228],[1.118,.128,.03,.225],[1.211,.117,.028,.213],
     [1.229,.112,.026,.214]],9,.61,j=>j===2?ink:shade(bag,1.33));
   block(chest,0xcb9b68,0,1.313,.215,.062,.047,.009);
   for(const s of [-1,1]){
     cord(chest,bag,[[.146*s,1.14,.155,.026],[.178*s,1.137,-.021,.02],[.13*s,1.296,-.121,.023],
       [.126*s,1.423,-.105,.023],[.126*s,1.482,-.029,.025],[.12*s,1.472,.062,.025],
       [.112*s,1.361,.143,.024]],6,.48);
     block(chest,ink,s*.135,1.313,-.131,.047,.032,.009);
   }
 }
}

function legs(api,side) {
 const {rig,v,kit,skin,shade,material,loft,cord,sheet,joint}=api;
 const {s,thigh,knee,calf,shoe}=side;
 const lead=!v,slim=v>0&&!(v%2),loose=[3,8,9,10,12].includes(v);
 const pants=kit?.colors[3]??looks[v][3],trainer=kit?0x333b45:looks[v][4];
 const x=.096*s;
 const k=slim&&!loose?.846:loose?1.043:.961;
 const ring=(y,rx,rz,z=0,dx=0)=>[y,k*rx,k*rz,z,x+dx*s,joint(calf,knee,thigh,(y-.523)/.093)];
 const rows=[ring(.128,.058,.068,0,.002),ring(.151,.057,.065,.002),
   ring(.174,.063,.069,-.001),ring(.192,.059,.067,.004,-.001),ring(.212,.062,.064,.005),
   ring(.284,.067,.07,.009,-.002),ring(.371,.074,.08,.008,-.002),ring(.452,.068,.071,.003,-.002),
   ring(.492,.074,.076,-.001),ring(.509,.071,.079,-.004),ring(.528,.074,.08,-.003),
   ring(.551,.074,.079,-.002),ring(.589,.078,.084,.002),ring(.661,.083,.089,.002,-.002),
   ring(.762,.094,.1,.004,-.003),ring(.819,.096,.11,.001,-.004),
   ring(.856,.101,.109,.006,-.007),ring(.908,.09,.104,.005,-.014),ring(.936,.078,.094,.003,-.017)];
 const use=lead?rows:rows.filter((_,i)=>![3,4,8,11,15].includes(i));
 for(const row of use)if(row[0]>.798)row[5]=[thigh,rig.pelvis,sat((row[0]-.798)/.13)];
 material(WEAVE);
 function fold(p,a,j){
   const y=use[j][0];
   const q=exp(-(((y-.53)/.062)**2))+.7*exp(-(((y-.18)/.06)**2));
   const ridge=sin(3*a+1.6*j+s)*.004*(q+.16);
   p[0]+=ridge*sin(a);p[2]-=ridge*cos(a);
   p[1]+=.011*q*sin(a*2+j*.89)+.009*s*cos(a+1.2)*exp(-(((y-.84)/.078)**2));
 }
 skin(thigh,pants,use,lead?14:9,.907,fold,(p,a,j)=>{
   const y=use[j][0];
   const inner=max(0,-sin(a)*s);
   const wear=.17*exp(-(((y-.531)/.054)**2))+.13*exp(-(((y-.745)/.105)**2));
   const crease=(lead&&[3,9,16].includes(j))?.16:0;
   return shade(pants,(j<2?.73:1)+wear*cos(a)-.29*inner**3-.28*sat((y-.87)*9)-crease+.045*sin(3*a+j));
 });
 if(lead){
   // Narrow double welt follows both helpers at the knee.
   function seam(color,d,width) {
     sheet(thigh,1,use.length-1,(u,t,i,j)=>{
       const [y,rx,rz,z,x,b]=use[j],a=s*(1.565+d+u*width);
       const p=[x+rx*powg(sin(a),.907),y,z-rz*powg(cos(a),.907)];
       fold(p,a,j);p[0]+=.001*s;
       return [p,color,b];
     },s<0);
   }
   seam(shade(pants,.41),-.078,.164);seam(shade(pants,1.89),.093,.037);
   for(const t of [-1,1]){
     const c=t>0?shade(pants,.57):shade(pants,1.28);
     cord(thigh,c,[[x+.018*s,.771,.106+.002*t,.0014],[x-.036*s,.792,.109+.002*t,.002],
       [x-.056*s,.845,.104+.002*t,.0015]],4);
   }
 }
 material(LEATHER);
 const sole=lead||slim||v===1||v===11?0xf3eddf:0x3d342d;
 const vamp=lead?0xced0c9:shade(trainer,.69);
 const m=lead?14:10;
 // Toe spring, an inward waist at the arch and a separate heel cup.
 const shift=(p,a,j)=>{
   const t=p[2];
   p[0]+=s*.009*sat((-t-.048)*7);
   p[1]+=.015*sat((-t-.139)*13)**2;
   if(p[0]*s<.096)p[0]+=s*.007*exp(-(((t+.018)/.045)**2));
 };
 loft(shoe,sole,[[.004,.058,.137,-.062,x],[.011,.063,.143,-.064,x],
   [.028,.064,.143,-.064,x],[.041,.062,.14,-.066,x],[.048,.06,.139,-.066,x]],
   m,.694,j=>j===0?0x554539:j===2?shade(sole,.81):sole,shift,ink);
 skin(shoe,trainer,[[.044,.063,.139,-.064,x],[.062,.062,.137,-.063,x],
   [.079,.061,.126,-.056,x],[.094,.056,.098,-.031,x],[.126,.057,.08,-.012,x],
   [.144,.051,.068,-.006,x],[.146,.041,.061,-.005,x]],m,.713,shift,
   (p,a,j)=>j>4?ink:j===0||j===1&&cos(a)>.58?vamp:j===4&&cos(a)<-.3?shade(trainer,.45):trainer);
 if(lead){
   for(let j=0;j<4;j++){
     const y=.085+j*.011,z=-.161+j*.02;
     cord(shoe,white,[[x-.032,y-.004,z,.003],[x+.005,y+.004,z-.003,.0038],[x+.033,y-.004,z+.004,.003]],5);
   }
   for(let j=0;j<2;j++) {
     const z=-.076+j*.024;
     sheet(shoe,1,1,(u,t)=>[[x+s*(.067-.006*t),.054+t*.044,z+.031*t+u*.012],j?ink:0x8f2f28],s<0);
   }
 }
}

function arms(api,side){
 const {v,kit,skin,shade,material,loft,cord,sheet,joint,oval}=api;
 const {s,shoulder,elbow,forearm}=side;
 const lead=!v,slim=v>0&&!(v%2),cardigan=v===5&&!kit;
 const [coat,rib,edge]=kit?.colors??looks[v];
 const cloth=cardigan?0x587462:coat;
 const x=.224*s,k=(slim?.891:1)*([1,3,7,9,10].includes(v)?1.05:1);
 const ring=(y,rx,rz,z=0,dx=0)=>[y,k*rx,k*rz,z,x+dx*s,joint(forearm,elbow,shoulder,(y-1.097)/.074)];
 const rows=[ring(.801,.04,.047),ring(.822,.045,.049),ring(.843,.043,.05),ring(.864,.055,.061,.003),
   ring(.889,.053,.056,.003,-.002),ring(.93,.059,.063,.001),ring(1.015,.066,.071,0,.001),
   ring(1.061,.059,.067,.002,-.002),ring(1.085,.06,.068,.001,-.003),ring(1.106,.063,.065,.003,-.003),
   ring(1.127,.059,.066,.004,-.003),ring(1.15,.062,.07,.002,-.004),ring(1.193,.067,.075,0,-.004),
   ring(1.273,.069,.081,.003,-.003),ring(1.344,.076,.091,.001,-.003),
   ring(1.385,.078,.098,0,-.011),ring(1.42,.079,.095,0,-.015),
   ring(1.438,.071,.088,0,-.021),ring(1.451,.057,.068,-.002,-.03),ring(1.464,.028,.046,-.003,-.044)];
 const use=lead?rows:rows.filter((_,i)=>![4,7,10,12,16,18].includes(i));
 for(const row of use)if(row[0]>1.405)row[5]=[shoulder,api.rig.chest,sat((row[0]-1.405)/.076)];
 function crease(p,a,j){
   const y=use[j][0];
   const k=exp(-(((y-1.102)/.06)**2))+.66*exp(-(((y-.873)/.059)**2));
   const dz=.005*k*cos(3*a+j*2.35);
   p[1]+=.011*k*cos(2*a+.94*j)-.020*sin(a)*s*sat((y-1.331)*7);
   p[0]+=sin(a)*dz;p[2]-=cos(a)*dz;
 }
 material(WEAVE);
 skin(shoulder,cloth,use,lead?14:9,.947,crease,(p,a,j)=>{
   const y=use[j][0];
   const wrinkle=j===3||abs(y-1.085)<.002||abs(y-1.15)<.003?.115:0;
   return shade(j<2?rib:cloth,.991-.28*max(0,-sin(a)*s)**3-wrinkle+.053*cos(4*a+j*.61));
 });
 if(lead||kit||v===1||v===11){
   const band=(c,start,offset,w)=>{
     sheet(shoulder,12,1,(u,t)=>{
       const a=u*PI*2,[y,rx,rz,z,x,b]=use[start];
       const p=[x+(rx+.003)*powg(sin(a),.947),y+offset+t*w,z-(rz+.003)*powg(cos(a),.947)];
       crease(p,a,start);return [p,c,b];
     });
   };
   band(edge,lead?15:11,-.009,.02);
   if(lead)band(edge,1,-.004,.005);
   if(lead||kit){
     sheet(shoulder,3,use.length-3,(u,t,i,n)=>{
       const j=n+2;
       const [y,rx,rz,z,x,b]=use[j];
       const a=(1.571+(u-.5)*.51)*s;
       const p=[x+(rx+.002)*powg(sin(a),.947),y,z-(rz+.002)*powg(cos(a),.947)];
       crease(p,a,j);return [p,edge,b];
     },s<0);
   }
 }
 const flesh=complexion(v);
 const h=slim?.91:1;
 material(SKIN);
 skin(forearm,flesh,[[.729,.017,.036,-.006,x-s*.002],[.745,.022*h,.042*h,-.004,x+s*.002],
   [.766,.027*h,.044*h,-.001,x+s*.003],[.79,.026*h,.039*h,0,x],
   [.811,.027,.035,-.002,x],[.837,.029,.035,-.002,x]],lead?10:7,.88,
   null,(p,a,j)=>shade(flesh,.82+(j===2?.18:.04)-.32*(j===4?1:0)));
 const rose=shade(flesh,.82);
 const fingers=lead?4:2;
 for(let f=0;f<fingers;f++){
   const j=lead?f:f*2+.5;
   const z=-.034+.019*j;
   const w=(lead?.01:.018)*h*(j>2?.9:1);
   const length=(.057-.009*abs(j-1)-.004*j)*h;
   cord(forearm,rose,[[x+s*.008,.747,z,w,rose],[x+s*.005,.739-length*.51,z,w,shade(flesh,.95)],
     [x-s*.009,.737-length*.85,z-.002,w*.94,flesh],[x-s*.024,.738-length*.89,z-.005,w*.68,rose]],
     lead?6:5,lead?.97:1.04);
 }
 cord(forearm,rose,[[x-s*.009,.778,-.018,.017*h],[x-s*.022,.758,-.033,.015*h,flesh],
   [x-s*.032,.739,-.039,.012*h,flesh],[x-s*.035,.727,-.035,.0075,rose]],lead?7:5);
 if(lead&&s===1){
   material(LEATHER);
   loft(forearm,ink,[[.789,.032,.044,.001,x],[.806,.033,.045,.001,x]],10);
   material(METAL);
   oval(forearm,0xaba591,x+.031,.798,.001,.005,.019,.019,8);
   oval(forearm,0x172239,x+.036,.798,.001,.003,.016,.016,8);
 }
}
export function resident(raw){
 const api=dressKit(raw);
 body(api);
 for(const side of raw.rig.sides){
   legs(api,side);
   arms(api,side);
 }
 portrait(api);
}

// Additional joints must precede the bike frame. The parked bicycle is
// extracted from vertices whose bone indices start at the frame.
resident.prepare=(rig,v)=>{
 const wx=[1,.98,1.02,1.077,.96,1.003,1.05,.993,1.03,1.06,1.02,.985,.964][v];
 const ex=.0372*wx+(v===3?.002:0);
 rig.eyes=[-1,1].map(s=>rig.bone('lid'+s,rig.head,s*ex,1.654+sin(v)*.002-1.536,-.099));
 rig.lip=rig.bone('lip',rig.head,0,1.584-1.536,-.102);
};
