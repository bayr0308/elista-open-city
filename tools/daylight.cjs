// Visible upper hemisphere from Poly Haven's 4K Radiance RGBE panorama.
// See tools/README.md for the source link and re-bake instructions.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
if(!process.argv[2])throw Error('Usage: node tools/daylight.cjs source.hdr [output.bytes]');
const src=fs.readFileSync(process.argv[2]);
const header=src.subarray(0,2000).toString('ascii').match(/-Y 2048 \+X 4096\r?\n/);
if(!header)throw Error('Expected a 4096x2048 Radiance panorama in -Y +X order');
const w=4096,h=1024,data=new Float32Array(w*h*3),row=new Uint8Array(w*4);
let i=header.index+header[0].length;
for(let j=0;j<h;j++){
 if(src[i]!==2||src[i+1]!==2||src[i+2]*256+src[i+3]!==w)throw Error('Bad RGBE scanline');
 i+=4;
 for(let p=0;p<4*w;){
  const b=src[i++],n=b>128?b-128:b,len=b>128?1:n;
  if(!n||n>4*w-p||i+len>src.length)throw Error('Invalid RGBE run');
  if(b>128)row.fill(src[i],p,p+n);
  else row.set(src.subarray(i,i+n),p);
  i+=len;p+=n;
 }
 for(let x=0;x<w;x++){
  const k=2**(row[3*w+x]-136);
  for(let n=0;n<3;n++)data[(j*w+x)*3+n]=(row[n*w+x]+.5)*k;
 }
}
const luma=[];
for(let j=0;j<h;j+=4)for(let x=0;x<w;x+=4)luma.push(data[(j*w+x)*3+1]);
luma.sort((x,y)=>x-y);
const med=luma[Math.round(luma.length*.57)],gamma=.4545;
const rgb=Buffer.alloc(w*h*3);
for(let j=0;j<w*h;j++){
 const a=data[j*3],b=data[j*3+1],c=data[j*3+2],avg=.26*a+.58*b+.16*c;
 const t=(avg/med)**1.11*.85,u=(t/(1+t))/avg;
 for(let n=0;n<3;n++){
   const k=Math.min(1,Math.max(0,data[j*3+n]*u));
   rgb[j*3+n]=Math.round(255*Math.pow(k,gamma));
 }
}
const input=Buffer.concat([Buffer.from('P6\n'+w+' '+h+'\n255\n'),rgb]);
const jpeg=execFileSync('ffmpeg',['-v','error','-i','pipe:0','-frames:v','1','-vf','scale=4096:-2',
 '-q:v','1','-f','image2pipe','-vcodec','mjpeg','pipe:1'],{input,windowsHide:true,maxBuffer:16384000});
fs.writeFileSync(process.argv[3]||path.resolve(__dirname,'../Unity/Assets/Resources/SkyDay.bytes'),jpeg);
console.log('SkyDay',w,h,jpeg.length);
