// Soft modelling tools shared by the clothes and the portraits. All
// operations are offline. A ring carries an optional pair of joint weights.
import * as T from 'three';
const {sin,cos,abs,pow,sign,PI}=Math;
export const METAL=.12, LEATHER=.31, HAIR=.49, SKIN=.65, WEAVE=.82;
export function dressKit(r) {
 const {vertex,faces,shade}=r;
 const ap=(x,k)=>sign(x)*pow(abs(x),k);

 // The separate lid, rim and main surface retain their own normals.
 function skin(bone,color,rows,sides,shape=1,change=null,dye=null,caps=true){
   const points=[];
   for(let j=0;j<rows.length;j++){
     const [y,rx,rz,z=0,x=0,b=bone]=rows[j];
     for(let i=0;i<sides;i++){
       const t=2*PI*i/sides;
       let p=[x+rx*ap(sin(t),shape),y,z-rz*ap(cos(t),shape)];
       if(change)change(p,t,j);
       const c=dye?dye(p,t,j,color):color;
       const k=vertex(p,c,b);
       points.push([k,p,c,b]);
       const a=i===sides-1?k+1-sides:k+1;
       if(j)faces.push(k-sides,k,a,k-sides,a,a-sides);
     }
   }
   if(caps)for(let end=0;end<2;end++){
     const ix=(end?rows.length-1:0)*sides;
     const last=[];
     for(let i=0;i<sides;i++){
       const [,p,c,b]=points[ix+i];
       last.push(vertex(p,shade(c,end?1:.76),b));
     }
     for(let i=1;i<sides-1;i++)faces.push(last[0],last[end?i+1:i],last[end?i:i+1]);
   }
 }

 // Transport a frame along each seam, hair lock, drawstring or finger.
 // Optional per-cross-section tint and compression along the minor axis.
 function cord(bone,c,knots,n=5,flat=1,up=[0,0,1]){
   const axis=new T.Vector3(...up), q=knots.map(p=>new T.Vector3(...p.slice(0,3)));
   let first;
   for(let j=0;j<knots.length;j++){
     const dir=q[Math.min(q.length-1,j+1)].clone().sub(q[Math.max(0,j-1)]).normalize();
     if(abs(dir.dot(axis))>.97)axis.set(abs(dir.y)>.75?1:0,abs(dir.y)>.75?0:1,0);
     const side=new T.Vector3().crossVectors(dir,axis).normalize();
     axis.crossVectors(side,dir).normalize();
     const [,,,radius,col=c,b=bone]=knots[j];
     for(let i=0;i<n;i++){
       const t=i/n*2*PI;
       const p=q[j].clone().addScaledVector(axis,radius*cos(t)*flat).addScaledVector(side,radius*sin(t));
       const k=vertex(p.toArray(),col,b),a=i===n-1?k+1-n:k+1;
       if(!j&&!i)first=k;
       if(j)faces.push(k-n,a,k,k-n,a-n,a);
     }
   }
   const end=first+(q.length-1)*n;
   for(let i=1;i<n-1;i++)faces.push(first,first+i+1,first+i,end,end+i,end+i+1);
 }
 // A row of hand-cut, doubly curved strips. Normal winding can be flipped
 // independently on the two halves of the face.
 function sheet(bone,nu,nv,fn,flip=false){
   const w=nu+1;
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
     const [p,c,b=bone]=fn(i/nu,j/nv,i,j);
     const k=vertex(p,c,b);
     if(i&&j){
       const a=k-1-w,x=k-1,y=k-w;
       if(flip)faces.push(a,y,k,a,k,x);else faces.push(a,x,k,a,k,y);
     }
   }
 }
 return {...r,skin,cord,sheet};
}
