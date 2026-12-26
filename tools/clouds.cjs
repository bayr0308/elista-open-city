// Bake single-scattered light through a deterministic 3D cumulus layer for
// the sunset. This is a developer tool. Web players sample a panorama instead
// of tracing hundreds of samples per pixel on every frame.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const size=+(process.argv[2]||4096),seed=+(process.argv[3]||71);
const output=process.argv[4]||path.resolve(__dirname,'../Unity/Assets/Resources/SkyDusk.bytes');
async function render({size,seed}){
 const c=document.createElement('canvas'),result=document.createElement('canvas');
 c.width=size;c.height=32;
 result.width=size;result.height=size/4;
 const out=result.getContext('2d');
 const gl=c.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 unavailable');
 let a=seed;
 const data=new Uint8Array(128*128*128);
 for(let i=0;i<data.length;i++)data[i]=(a=Math.imul(a,1664525)+1013904223>>>0)>>>24;
 gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
 gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,128,128,128,0,gl.RED,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const program=gl.createProgram();
 function attach(kind,text){
   const shader=gl.createShader(kind);gl.shaderSource(shader,text);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader)
 }
 attach(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`);
 attach(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 precision highp sampler3D;
 uniform sampler3D lattice;
 uniform vec2 screen;
 uniform float firstRow;
 out vec4 pixel;
 const float pi=3.141592654;
 const mat3 turn=mat3(.00,.8,.60,-.80,.36,-.48,-.60,-.48,.64);
 float noise(vec3 p){
   vec3 a=floor(p),f=fract(p);
   return textureLod(lattice,(a+f*f*(3.-2.*f)+.5)/128.,0.).r;
 }
 float volume(vec3 p){
   float base=p.y;
   vec3 cell=vec3(p.x*.941,p.y*1.03,p.z*.86)+vec3(6.7,1.9,12.5);
   float mass=.49*noise(cell);
   cell=turn*cell*2.15;
   mass+=.248*noise(cell);cell=turn*cell*2.061;
   mass+=.138*noise(cell);cell=turn*cell*2.07;
   mass+=.073*noise(cell);cell=turn*cell*2.05;
   mass+=.038*noise(cell)+.018*noise(turn*cell*2.1);
   float layer=1.-smoothstep(.043,.39,abs(base-1.355));
   return clamp((mass-.559-(1.-layer)*.225)*4.7,0.,1.)*layer;
 }
 void main(){
   vec2 uv=(gl_FragCoord.xy+vec2(0.,firstRow))/screen;
   float az=(uv.x-.5)*2.*pi;
   float alt=(1.-uv.y)*.5*pi;
   vec3 d=vec3(cos(alt)*sin(az),sin(alt),cos(alt)*cos(az)),sun=normalize(vec3(0.,19.,96.421));
   float nearSun=max(0.,dot(d,sun));
   float orange=pow(nearSun,6.);
   float warm=pow(nearSun,36.);
   float altMask=exp2(-alt*3.35);
   vec3 base=mix(vec3(.32,.454,.66),vec3(.86,.694,.606),altMask);
   base+=vec3(.283,.091,.013)*orange;
   base+=vec3(.252,.199,.11)*warm;
   base+=vec3(.103,.222,.12)*pow(nearSun,170.);
   base+=vec3(.141,.056,.001)*exp2(-alt*16.);
   vec3 sky=base;
   float jitter=fract(52.982*fract(dot(uv*screen,vec2(.06711056,.00583715))));
   float start=1.003/max(.022,d.y),stop=min(1.751/max(.022,d.y),19.);
   float ds=max(.00525,(stop-start)/127.);
   float scatter=0.,alpha=0.;
   vec3 cloud=vec3(0.);
   for(int i=0;i<128;i++){
     float t=start+ds*(float(i)+jitter);
     if(t>stop||alpha>.996)break;
     vec3 p=d*t;
     float rho=volume(p);
     if(rho<.001)continue;
     float optical=0.;
     float walk=.024;
     for(int j=0;j<10;j++){
       float stepLen=.038+float(j)*.021;
       optical+=volume(p+sun*walk)*stepLen;
       walk+=stepLen;
     }
     float key=exp(-optical*10.8);
     float up=smoothstep(1.046,1.62,p.y);
     float powder=(1.-exp(-rho*4.85))*.62+.38;
     vec3 shadow=mix(vec3(.406,.34,.414),vec3(.722,.594,.615),up);
     shadow+=vec3(.152,.078,.038)*orange;
     vec3 direct=vec3(.78,.483,.247)*key*(.899+.556*orange)*(.69+.31*powder);
     direct+=vec3(.185,.148,.04)*exp(-optical*3.5)*warm;
     vec3 light=sqrt(shadow*shadow+direct);
     float wi=(1.-alpha)*(1.-exp(-ds*17.9*rho));
     cloud+=mix(light,base,1.-exp(-.022*t))*wi;
     scatter+=key*wi;
     alpha+=wi;
   }
   sky=sky*(1.-alpha)+cloud;
   sky+=vec3(.121,.173,.127)*pow(nearSun,142.)*(1.-alpha*.75);
   vec3 haze=vec3(.982,.785,.65)+vec3(.181,.121,.043)*orange;
   sky=mix(haze,sky,smoothstep(.011,.107,alt));
   pixel=vec4(sky+(jitter-.5)/159.,1.);
 }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 gl.uniform1i(gl.getUniformLocation(program,'lattice'),0);
 gl.uniform2f(gl.getUniformLocation(program,'screen'),size,size/4);
 const rgba=new Uint8Array(size*32*4),image=new ImageData(new Uint8ClampedArray(rgba.buffer),size,32);
 for(let y=0;y<size/4;y+=32){
  gl.uniform1f(gl.getUniformLocation(program,'firstRow'),y);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.readPixels(0,0,size,32,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Graphics context lost');
  out.putImageData(image,0,y)
 }
 return result.toDataURL('image/jpeg',.963).split(',')[1]
}
(async()=>{
 if(size%128||size<512||size>8192)throw Error('Specify a multiple of 128, between 512 and 8192');
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
   const p=await browser.newPage();
   const bytes=Buffer.from(await p.evaluate(render,{size,seed}),'base64');
   console.log(output,size,'×',size/4,seed,bytes.length);fs.writeFileSync(output,bytes);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
