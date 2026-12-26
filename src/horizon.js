import * as T from 'three';
import {height} from './terrain.js';

// A second, coarse mesh extends to the hills behind the streamed streets.
// It is buried under the local mesh near the player. The distant colour
// meets the street fog and keeps the silhouette legible through the haze.
export function landscape(scene){
 const step=80,n=104,w=n+1;
 let position=new T.BufferAttribute(new Float32Array(w*w*3),3);
 let colors=new T.BufferAttribute(new Float32Array(w*w*3),3);
 let index=[],geometry=new T.BufferGeometry();
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=j*w+i;index.push(k,k+w,k+w+1,k,k+w+1,k+1)
 }
 geometry.setIndex(index);geometry.setAttribute('position',position);geometry.setAttribute('color',colors);
 let uniforms={fogTone:{value:scene.fog.color},near:{value:510},light:{value:new T.Color()},sun:{value:new T.Vector3()}};
 const material=new T.ShaderMaterial({vertexColors:true,uniforms,
  vertexShader:`
    varying float shade;
    varying float range;
    uniform vec3 sun;
    void main(){
     vec2 offset=position.xz-cameraPosition.xz;
     float d=length(offset);
     range=d;
     shade=clamp(dot(vec3(color.x,1.,color.z),normalize(sun)),.04,1.)*.48+.4+color.y*.087;
     vec3 p=position;p.y-=mix(7.,1.8,smoothstep(405.,900.,d));
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    uniform vec3 fogTone;
    uniform vec3 light;
    uniform float near;
    varying float shade;
    varying float range;
    void main(){
     float k=smoothstep(near*1.43,near*3.,range);
     k*=1.-smoothstep(1700.,4000.,range);
     vec3 col=mix(fogTone,light*shade,.245*k);
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
 });
 let mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=-8;scene.add(mesh);
 let lastX=Infinity,lastZ=Infinity;
 function update(p,quality,mode,sun){
  uniforms.near.value=[355,490,660][quality];
  uniforms.light.value.setHex([0x829681,0xad8172,0x151d3c][mode]);uniforms.sun.value.copy(sun);
  let i=Math.floor(p.x/step),j=Math.floor(p.z/step);
  if(Math.abs(i-lastX)<5&&Math.abs(j-lastZ)<5)return;
  lastX=i;lastZ=j;
  for(let m=0;m<w;m++)for(let a=0;a<w;a++){
   let x=(i+a-n/2)*step,z=(j+m-n/2)*step,k=m*w+a;
   let y=height(x,z),dx=(height(x-step,z)-height(x+step,z))/step,dz=(height(x,z-step)-height(x,z+step))/step;
   position.setXYZ(k,x,y,z);colors.setXYZ(k,dx*2.7,Math.sin(.017*x)*Math.cos(.013*z),dz*2.7)
  }
  position.needsUpdate=colors.needsUpdate=true
 }
 return update
}
