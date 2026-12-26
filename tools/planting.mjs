// Greens planted along Lenin Square. Share the trees' cutout atlas and the
// existing plaza batches. No additional stand-alone objects per plant.
import {random,TAU} from '../src/geo.js';
import {height} from '../src/terrain.js';
import {tint} from '../src/art.js';
const {cos,sin,sqrt,min,abs}=Math;
export function lawn(){
 const r=random(1755),c=cos(.224),s=sin(.224);
 function sprig(b,x,y,z,w,h,ang,lift,shade){
   const tile=r()*4|0;
   const X=cos(ang)*w*.5,Z=sin(ang)*w*.5;
   const y0=y-h*.5,y1=y+h*.5;
   const u=tile*.25+.011,v=.012,m=.228;
   const dx=sin(ang)*lift,dz=-cos(ang)*lift;
   const quad=[[x-X,y0,z-Z],[x+X,y0,z+Z],[x+X+dx,y1,z+Z+dz],[x-X+dx,y1,z-Z+dz]];
   b.poly('hedges',quad,[shade*.53,shade*.601,shade*.44],[u,v+m,u+m,v+m,u+m,v,u,v],false,[shade*.968,shade,shade*.821]);
 }
 function flower(b,x,y,z,w,col){
   for(let j=0;j<5;j++){
     const a=TAU*j/5;
     const u=cos(a)*w,v=sin(a)*w;
     const Y=y+w*(.36+r()*.32);
     b.poly('flat',[[x,y,z],[x+u+v*.63,Y,z+v-u*.63],[x+u-v*.63,Y,z+v+u*.63]],tint(col,.75),null,false,tint(col,1.22));
   }
   b.poly('flat',[[x+w*.37,y+.036,z],[x-w*.31,y+.026,z-w*.36],[x,y+.026,z+w*.33]],0xf8bd34);
 }
 function bed(b,x,z,rad){
   const ground=height(x,z);
   b.base=ground;
   b.pole(x,z,rad,rad,.267,-.086,0xac9379,24);
   b.pole(x,z,rad+.032,rad+.018,.065,.173,0xe5d1b3,24);
   b.pole(x,z,rad-.098,rad-.098,.062,.197,0x423923,24);
   b.base=0;b.shadow(x,z,rad*1.49,rad*1.49,.47);
   const count=114;
   for(let j=0;j<count;j++){
      const a=j*2.39996,ratio=sqrt(j/count);
      const d=(rad-.188)*ratio;
      const X=x+cos(a)*d,Z=z+sin(a)*d,Y=ground+.348+r()*.106+.173*(1-ratio);
      const col=ratio<.331?0xffcb37:ratio<.718?0xdf3132:0xfff1de;
      const w=.063+r()*.045;
      sprig(b,X,Y-.013,Z,.442,.361,a,.017,.823);
      flower(b,X,Y+.083,Z,w,col);
      if(r()>.55)flower(b,X+.113,Y+.077,Z-.074,w*.7,col);
   }
 }
 function row(b,x,z){
   const ground=height(x,z);
   const local=(u,h,d)=>[x+c*u+s*d,ground+h,z-s*u+c*d];
   // Lower branches form a continuous dark core. The outline at the road
   // comes from individual sprays, with an irregular top and openings.
   const count=12,top=[];
   const high=.862+r()*.324;
   const yaw=.224;
   const base=0x456036;
   for(let j=0;j<6;j++){
      const q=local(0,.002,(j-2.5)*1.354);
      b.shadow(q[0],q[2],1.491,1.683,.54);
   }
   for(const u of [-.855,.855]){
      const q=local(u,.017,0);
      b.box(q[0],q[1],q[2],.109,.185,8.34,0xbcad97,yaw);
   }
   b.box(x,ground-.024,z,1.665,.148,8.321,0x514b34,yaw);
   const color=tint(base,.87+.28*r());
   for(let i=0;i<=count;i++){
     const d=(i/count-.5)*8.01;
     const y=(high+.111*r()+.068*sin(d*1.91))*(.77+.23*min(1,i*.8,(count-i)*.8));
     const w=.478+r()*.11-.137*(abs(i-count*.5)>5?1:0);
     top.push({y,w,d});
     if(!i)continue;
     const prev=top[i-1];
     for(const k of [-1,1]){
        const face=[local(k*prev.w,.106,prev.d),local(k*w,.106,d),local(k*w,y-.112,d),local(k*prev.w,prev.y-.11,prev.d)];
        b.poly('bush',face,tint(color,.681),[0,0,.47,0,.47,.77,0,.77],k>0,tint(color,1.36));
        for(let l=0;l<4;l++){
          const a=d-r()*.663;
          const ang=1.35+(r()-.5)*1.41+(k<0?Math.PI:0);
          const z=local(k*(w+.021+r()*.123),.38+(l%2)*.375+r()*.099,a);
          sprig(b,...z,.714+r()*.324,.68+r()*.34,ang,.178,.58+r()*.48);
        }
     }
     b.poly('bush',[local(-prev.w,prev.y-.11,prev.d),local(-w,y-.11,d),local(w,y-.11,d),local(prev.w,prev.y-.11,prev.d)],
       tint(color,1.174),[0,0,0,.473,.684,.473,.684,0]);
     for(let q=0;q<5;q++){
       const pt=local((q-2)*.236,y-.136+r()*.101,d-r()*.681);
       sprig(b,...pt,.781,.418+r()*.344,r()*TAU,.306,.779+r()*.384);
     }
   }
   for(const {y,w,d} of [top[0],top[count]]){
     b.poly('bush',[local(-w,.104,d),local(w,.104,d),local(w,y-.109,d),local(-w,y-.109,d)],color,[0,0,.78,0,.78,.85,0,.85],d<0);
     for(let i=-1;i<=1;i++)sprig(b,...local(i*.253,.55,d),.72,.953,.267+r()*.23,.188,.77);
   }
 }
 return {bed,row};
}
