// Driver's view. Vehicle space is metres, +Y up, -Z forward. Keep both
// gauge faces in one small atlas. Actual needles pivot in Rider at runtime.
import * as T from 'three';
const {sin,cos,abs,PI}=Math, TAU=2*PI;
const shade=0x191c23,pad=0x373940,indigo=0x282e37,bead=0x55575c,chrome=0x959a9e;
const cx=-.342,tilt=-.388,centre=-.634,cy=.868,diameter=.141;
const cluster=(x,y,d)=>[cx+x,cy+cos(tilt)*y-sin(tilt)*d,centre+sin(tilt)*y+cos(tilt)*d];
const dial=t=>[-sin(t),cos(t)];
function printCluster(){
 const paper=document.createElement('canvas'),s=paper.getContext('2d');
 paper.width=1024;paper.height=384;
 s.fillStyle='#101619';s.fillRect(0,0,1024,384);
 s.textAlign='center';s.textBaseline='middle';
 const label=(x,y,str,size,tone='#c3f6da')=>{
   s.font='600 '+size+'px Arial';s.fillStyle=tone;s.fillText(str,x,y)
 };
 function round(x,y,r,c,outline=0){
   s.beginPath();s.arc(x,y,r,0,TAU);s.fillStyle=s.strokeStyle=c;
   if(outline){s.lineWidth=outline;s.stroke()}else s.fill();
 }
 function tick(x,y,t,r0,r1,colour,w){
   const [u,v]=dial(t);s.strokeStyle=colour;s.lineWidth=w;s.beginPath();
   s.moveTo(x+r0*u,y-r0*v);s.lineTo(x+r1*u,y-r1*v);s.stroke()
 }
 function gauge(x,max,interval,text){
   const y=192;
   round(x,y,186,'#525e63',5);round(x,y,179,'#313b40',5);
   const bg=s.createRadialGradient(x,225,0,x,y,168);
   bg.addColorStop(0,'#2c3639');bg.addColorStop(.97,'#161b20');bg.addColorStop(1,'#243038');
   round(x,y,168,bg);
   for(let j=0;j<=interval*5;j++){
     const frac=j/(interval*5),theta=(.75-1.5*frac)*PI,whole=j%5===0;
     const c=max===8&&frac>=.76?'#ff5443':whole?'#e1fff5':'#88d7b6';
     tick(x,y,theta,whole?137:151,166,c,whole?5:3);
     if(whole)label(x-111*sin(theta),y-111*cos(theta),String(Math.round(max*frac)),29,c);
   }
   label(x,255,text,18);round(x,y,21,'#10151a');round(x,y,13,'#6b736f');
 }
 gauge(320,8,8,'×1000 об/мин');gauge(704,200,10,'км/ч');
 for(const [x,unit,v] of [[69,'°C',.21],[955,'БАК',-.57]]){
   for(let j=-4;j<=4;j++)tick(x,189,j*.254,36,49,abs(j)===4?'#eb7356':'#b3dcc1',4);
   tick(x,189,v,0,42,'#e76040',5);
   round(x,189,7,'#959e9f');label(x,228,unit,17);
 }
 s.fillStyle='#428673';s.fillRect(610,304,188,47);
 label(704,329,'Э Л И С Т А',26,'#112126');
 label(320,325,'08  RUS',20,'#66716f');
 const tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;
 return tex
}
function gauges(Form){
 const face=new Form;
 const w=diameter*1024/384,h=diameter;
 face.grid(0xffffff,.08,1,1,(u,v)=>cluster((u-.5)*w,(v-.5)*h,0));
 const display=face.finish('gauges');
 display.geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
 display.material.map=printCluster();
 const pair=[display];
 for(const dir of [-1,1]){
   const g=new Form;
   g.grid(0xff3f16,.06,2,1,(u,v)=>[(u-.5)*(.0055-.004*v),-.014+.077*v,.0014-abs(u-.5)*.003]);
   g.grid(0xfa8742,.05,1,1,(u,v)=>[(u-.5)*.00096,.062*v,.0015]);
   g.tube(0x28282a,1,[0,0,0],[0,0,.005],.009,14,.008);
   g.grid(0x535756,1,14,1,(u,v)=>[v*.008*cos(u*TAU),v*.008*sin(u*TAU),.005],true);
   const needle=g.finish(dir===1?'speedNeedle':'revNeedle');
   needle.rotation.x=tilt;needle.position.set(...cluster(dir*h*.5,0,.005));
   pair.push(needle);
 }
 return pair;
}

// Built-up instrument binnacle, dashboard cap, demister grilles, heater
// control and stereo. Highlight bevels as they cross the windscreen.
function dashboard(g){
 const board=x=>.632+.102*x*x;
 g.grid(pad,1,36,9,(u,v)=>{
   const x=(u-.5)*1.46;
   return [x,.867+.025*sin(PI*v)-.077*x*x+.057*v,-board(x)-v*(1.025-board(x)-.1*x*x)];
 });
 g.grid(indigo,1,36,6,(u,v)=>{
   const x=(u-.5)*1.46;return [x,.867-.263*v-.077*x*x,-board(x)+.025*sin(PI*v)]
 });
 g.pill(shade,1,0,.603,-.733,.701,.035,.206,14);
 for(const side of [-1,1]){
   const x=side*.382;
   for(let j=0;j<4;j++)g.cube(0x171a20,1,x,.93-.001*j,-.808-.009*j,.356,.004,.006);
   g.pill(0x323640,1,side*.723,.768,-.062,.056,.118,.612,16,.47);
   g.pill(bead,1,side*.667,.832,-.267,.008,.026,.153);
   g.pill(shade,1,side*.657,.835,-.281,.009,.019,.101);
   g.tube(chrome,1,[side*.645,.824,-.338],[side*.649,.85,-.233],.008,9);
   g.pill(0x303441,1,side*.68,.678,-.118,.062,.032,.256);
 }
 // Slotted leather hood. The rectangle inside the hood stays clear of
 // the needles even at full deflection.
 g.grid(0x1e2228,1,30,6,(u,v)=>{
   const x=(u-.5)*.479,t=abs(u-.5)*2;
   return [cx+x,.985-.121*t**8-.094*v**3,-.567-v*.286-.056*t**6]
 });
 g.grid(0x11151c,1,30,2,(u,v)=>{
   const x=(u-.5)*.479,t=abs(u-.5)*2;
   return [cx+x,.985-.121*t**8-.014*v,-.567-.056*t**6-.003*v];
 });
 g.rect(0x0f1218,1,cluster,-.214,-.089,.428,.183,-.005);
 for(const sign of [-1,1]){
   for(const radius of [.0715,.074]){
     g.grid(radius<.074?0x20242b:0x858989,1,44,3,(u,v)=>{
       const r=radius+.0028*sin(v*PI);
       return cluster(sign*diameter/2+r*sin(TAU*u),r*cos(TAU*u),.011*v);
     },true);
   }
   const x=sign*.59;
   g.pill(0x23252b,1,x,.807,-.66,.08,.063,.043);
   g.pill(bead,1,x,.807,-.619,.073,.047,.012);
   for(let j=-3;j<=3;j++)g.cube(shade,1,x,.807+j*.011,-.603,.131,.007,.012);
   g.cube(chrome,1,x,.807,-.594,.033,.01,.006);
 }
 // Curved fascia and recessed central vents.
 g.pill(0x252930,1,.022,.732,-.632,.148,.176,.065,16,.47);
 g.pill(0x67696a,1,.022,.73,-.574,.139,.166,.019,16,.44);
 for(const side of [-1,1]){
   const x=.022+side*.067;
   g.pill(0x101419,1,x,.844,-.559,.053,.038,.011);
   for(let j=-3;j<=3;j++)g.cube(0x454954,1,x,.842+j*.009,-.547,.095,.004,.011);
   g.cube(chrome,1,x,.842,-.534,.02,.006,.003);
 }
 g.cube(0xb0322b,.54,.022,.844,-.542,.016,.028,.009);
 g.grid(0xedeeee,.13,1,1,(u,v)=>[.022+.012*(u-.5)*(1-v),.837+.013*v,-.537]);
 for(let j=-1;j<=1;j++){
   const x=.022+.076*j;
   g.tube(shade,1,[x,.747,-.564],[x,.747,-.54],.032,22);
   g.grid(chrome,1,24,1,(u,v)=>[x+(.029+.003*v)*sin(u*TAU),.747+(.029+.003*v)*cos(u*TAU),-.538],true);
   g.grid(indigo,1,24,1,(u,v)=>[x+.029*v*sin(u*TAU),.747+.029*v*cos(u*TAU),-.537],true);
   g.cube(0x98fcca,.18,x,.768,-.536,.003,.012,.003);
 }
 g.pill(shade,1,.022,.644,-.55,.105,.043,.012);
 g.cube(0x468d74,.09,.028,.652,-.535,.125,.032,.004);
 for(let j=0;j<6;j++)g.cube(bead,1,-.027+j*.021,.619,-.534,.016,.01,.007);
 g.tube(chrome,1,[-.052,.65,-.545],[-.052,.65,-.526],.016,13,.015);
 g.pill(indigo,1,.369,.723,-.629,.154,.086,.026);
 g.pill(0x171a21,1,.366,.768,-.603,.055,.014,.011);
 g.cube(chrome,1,.366,.77,-.59,.094,.009,.005);
 g.tube(indigo,1,[cx,.705,-.657],[cx,.86,-.417],.052,16,.051);
 // Stalks and indicator symbols.
 for(const s of [-1,1]){
   g.tube(0x161a20,1,[cx+s*.052,.818,-.493],[cx+s*.181,.844,-.499],.011,9,.014);
   g.tube(indigo,1,[cx+s*.152,.84,-.497],[cx+s*.21,.853,-.499],.016,11,.015);
   for(let j=0;j<4;j++)g.cube(0xc3c6b7,1,cx+s*(.164+j*.009),.851,-.485,.002,.006,.002);
 }
}

function steering(Form){
 const g=new Form;
 const ring=(u,v)=>{
   const a=TAU*u,t=TAU*v;
   const swell=1+.168*(1-abs(cos(a)))**12;
   const r=.182+cos(t)*.018*swell;
   return [sin(a)*r,cos(a)*r,sin(t)*.017*swell];
 };
 g.grid((u,v)=>v>.4&&v<.6?0x17181c:0x292a30,1,72,12,ring,true);
 for(let j=0;j<110;j++){
   const a=j/110;
   g.tube(0x75615a,1,ring(a,.403),ring(a+.005,.409),.00087,4);
 }
 for(const s of [-1,1]){
   const shape=(u,v)=>[s*(.047+.128*u),-.032+.03*u+.055*v,.019-.026*u+.014*sin(PI*v)];
   g.grid(pad,1,12,5,shape);
   for(const v of [0,1])g.grid(shade,1,10,1,(u,t)=>{
     const p=shape(u,v);p[2]-=.038*t;return p
   });
   g.grid(0x8e9397,1,10,5,(u,v)=>{
     const p=shape(.133+.661*u,.04+.819*v*(1-u*.31));p[2]+=.002;return p
   });
   g.tube(shade,1,[s*.029,-.035,-.01],[s*.08,-.162,0],.024,9,.017);
 }
 g.loft(0x25262c,1,[[0,-.076,.005,.041,.018],[0,-.036,.01,.063,.029],
   [0,.022,.009,.075,.034],[0,.049,.004,.064,.03],[0,.053,.001,.038,.023],
   [0,.053,.001,.001,.001]],22,.52);
 g.grid(chrome,1,30,1,(u,v)=>[.026*(1-.08*v)*cos(TAU*u),.013*(1-.14*v)*sin(TAU*u),.044],true);
 g.grid(0x1c2943,1,30,1,(u,v)=>[.0242*v*cos(TAU*u),.0118*v*sin(TAU*u),.044],true);
 const crest=[[-.016,-.001],[-.007,.005],[-.005,-.004],[.013,-.006],[.017,-.001],[.008,.006],[-.007,.007]];
 for(let i=1;i<crest.length;i++)g.tube(0xd8dedf,1,[...crest[i-1],.045],[...crest[i],.045],.0011,5);
 const obj=g.finish('steering');
 obj.position.set(cx,.871,-.4);obj.rotation.x=-.439;
 return obj;
}

// One rear view supplies three different fields of view. UVs reverse the
// image horizontally, as seen by a driver through real mirrors.
function mirrors(Form,shell){
 const g=new Form,uv=[];
 const at=(x,y,d)=>[-.083+.948*x-.319*d,1.249+y,-.418+.319*x+.948*d];
 const bevel=(a,b)=>a<0?-((-a)**b):a**b;
 shell.tube(shade,1,[-.077,1.322,-.342],[-.083,1.276,-.465],.013,10);
 shell.tube(shade,1,[-.083,1.276,-.465],[-.083,1.237,-.457],.014,10);
 const rim=(u,v)=>{
   const d=[-.043,-.021,.001,.005][v],r=[.784,1,1,.972][v];
   return at(.108*r*bevel(cos(u*TAU),.33),.036*r*bevel(sin(u*TAU),.33),d);
 };
 shell.grid(shade,1,48,3,(u,v,i,j)=>rim(u,j),true);
 shell.grid(0x12141a,1,48,1,(u,v)=>at(.105*v*bevel(cos(u*TAU),.33),.035*v*bevel(sin(u*TAU),.33),.004),true);
 shell.grid(shade,1,48,1,(u,v)=>at(.085*v*bevel(cos(u*TAU),.33),.0285*v*bevel(sin(u*TAU),.33),-.043),true);
 g.grid(0x95acb4,1,48,1,(u,v)=>{
   const x=v*bevel(cos(u*TAU),.34),y=v*bevel(sin(u*TAU),.34);
   uv.push(.5-.229*x,.5+.232*y);return at(.101*x,.032*y,.006);
 },true);
 for(const side of [-1,1]){
   g.grid(0x95acb4,1,36,1,(u,v)=>{
     const x=v*cos(u*TAU),y=v*sin(u*TAU);
     uv.push(.5-side*.322-x*.144,.5+y*.242);
     return [side*.92+.087*x,.955+.048*y,-.66-.015225*x*side]
   },true)
 }
 const mirror=g.finish('mirrors');
 mirror.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return mirror
}

// In the driver's view the hands follow the wheel. The sleeves are separate
// because the elbows stay near the doors as the grip travels across the rim.
function drivingArms(Form,rim){
 const hands=new Form,parts=[],skin=0xe7a77e;
 for(const side of [-1,1]){
   const angle=side===1?.301:.366,ca=cos(angle),sa=sin(angle);
   // +rad away from wheel centre, +h along its tangent, +d towards driver.
   const point=(rad,h,d)=>[side*((.182+rad)*ca-h*sa),(.182+rad)*sa+h*ca,d];
   const palm=[
    [-.077,.012,.059,.023,.019],[-.058,.012,.055,.031,.023],
    [-.041,.013,.046,.035,.023],[-.023,.011,.036,.038,.024],
    [-.004,.009,.032,.039,.024],[.018,.011,.028,.037,.024],
    [.031,.011,.026,.028,.021],[.039,.009,.025,.017,.013],[.042,.009,.024,.002,.001]];
   hands.grid((u,v)=>v>.765?0xe1a076:cos(TAU*u)<-.75?0xcd916a:skin,.94,16,palm.length-1,(u,v,i,j)=>{
     let [y,r,d,rw,dw]=palm[j];const a=TAU*u;
     return point(r+cos(a)*rw,y,d+sin(a)*dw+.0022*cos(5*PI*v)+.0023*cos(7*PI*v)*sin(a)*sin(a))
   },true);
   for(let finger=0;finger<4;finger++){
     const y=.031-finger*.02;
     const path=[[.017,.027,1],[.028,.018,1],[.03,.004,1],[.026,-.012,.98],[.014,-.023,.96],[.003,-.026,.96],[-.012,-.024,.934],[-.021,-.015,.82],[-.02,-.009,.12]];
     const length=[.96,1,.953,.84][finger];
     hands.grid((u,v)=>v<.226?skin:v<.63?0xe0996e:0xd08b64,.95,10,path.length-1,(u,v,i,j)=>{
       let [r,d,k]=path[j];const prev=path[Math.max(0,j-1)],next=path[Math.min(path.length-1,j+1)];
       const a=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
       const radius=(finger===3?.0091:.0104)*k;
       const t=cos(u*TAU)*radius;
       return point(r*length-sin(a)*t,y+sin(u*TAU)*radius-.002*v,d+cos(a)*t)
     },true)
   }
   const thumb=[[-.036,-.007,.034,.002],[-.026,-.012,.037,.017],[-.013,-.023,.039,.02],[.005,-.032,.036,.018],
     [.02,-.04,.028,.014],[.035,-.04,.018,.012],[.051,-.037,.01,.012],[.057,-.034,.008,.009],[.06,-.033,.008,.001]];
   hands.grid((u,v)=>v>.48?0xeaaa80:skin,.95,12,thumb.length-1,(u,v,i,j)=>{
     const [h,r,d,w]=thumb[j];return point(r+cos(TAU*u)*w,h,d+sin(TAU*u)*w)
   },true);
   hands.grid(0xf4bf99,.95,12,1,(u,v)=>point(-.04+.006*v*cos(TAU*u),.046+.008*v*sin(TAU*u),.026-.0045*v*sin(TAU*u)),true);
   const sleeve=new Form;
   const layers=[[0,.057],[.12,.064],[.22,.061],[.25,.057],[.286,.06],[.531,.052],
     [.659,.05],[.705,.045],[.735,.049],[.787,.045],[.819,.049],[.845,.046],[.865,.039],[.896,.038],[.939,.036],[.952,.032],[1,.029]];
   sleeve.grid((u,v,i,j)=>{
     const facing=cos(TAU*u);
     if(j>=15)return 0xe7a77e;
     if(j===13)return 0xf4ddc4;
     if(j>=12)return 0x9a1526;
     if(facing*side>.976)return 0xfff7db;
     return [3,7,10].includes(j)?0xbc1629:0xd62030;
   },1,20,layers.length-1,(u,v,i,j)=>{
     const [t,r]=layers[j],a=TAU*u;
     return [r*cos(a),t+.009*sin(a*2+v*22)*sin(t*PI),r*.884*sin(a)+.0023*cos(a*3+v*31)]
   },true);
   const obj=sleeve.finish(side<0?'sleeveL':'sleeveR');
   const wrist=point(.013,-.043,.044);
   obj.position.set(...wrist);parts.push(obj);
 }
 const grip=hands.finish('grip');
 grip.position.copy(rim.position);grip.quaternion.copy(rim.quaternion);
 return [grip,...parts];
}

// Store the hinge radius and the distance across each rubber lip in UV.
// City.shader bends these strips back onto the curved windshield in rain.
function wipers(Form){
 const g=new Form,uv=[];
 for(let s of [-1,1]){
   const left=s<0,angle=left?.127:.184;
   const strip=(a,b,w,offset,color,lift)=>{
     g.grid(color,lift*10,16,1,(u,v)=>{
       const r=a+(b-a)*u,h=(v-.5)*w+offset;
       const x=(left?-.387:.098)+r*cos(angle)-h*sin(angle);
       const y=(.025+r*sin(angle)+h*cos(angle))/.952;
       const arc=sin(PI*y),t=-.982+.802*y-.059*arc;
       const width=.783+(.596-.783)*y+.028*arc;
       const crown=1-(x/width)**2;
       uv.push(s*(.012+r),h);
       return [x,.883+.454*y+crown*(.057-.015*y+.014*arc)+.74*lift,
        t-crown*(.105-.052*y+.021*arc)-.74*lift]
     });
   };
   const end=left?.675:.591;
   strip(0,.22,.012,.003,0x15191f,.033);
   strip(.19,end*.73,.013,.003,0x20232b,.032);
   strip(.134,end,.017,0,0x0f141a,.019);
   strip(.136,end-.002,.004,.006,0x30363c,.024);
   strip(.331,.387,.026,.004,0x11151c,.03);
 }
 const mesh=g.finish('wipers');
 mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return mesh;
}
export function instruments(Form,shell){
 dashboard(shell);
 const rim=steering(Form);
 return [rim,...gauges(Form),mirrors(Form,shell),wipers(Form),...drivingArms(Form,rim)];
}
