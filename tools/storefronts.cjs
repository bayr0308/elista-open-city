// Illustrate shop interiors offline. No external fonts, photographs or runtime canvas.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
  const page=await browser.newPage();
  const data=await page.evaluate(()=>{
   const image=document.createElement('canvas'),s=384;
   image.width=4*s;image.height=2*s;
   const c=image.getContext('2d');
   let seed=36541;
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
   function rect(fill,x,y,w,h){c.fillStyle=fill;c.fillRect(x,y,w,h)}
   function oval(fill,x,y,w,h=w,deg=0){
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,deg,0,Math.PI*2);c.fill();
   }
   function line(color,w,x,y,u,v){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   }
   function shade(x,y,r,center='#ffedb18f',edge='#ffc87300'){
    let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,center);g.addColorStop(1,edge);rect(g,x-r,y-r,r*2,r*2)
   }
   function grad(y,h,top,bottom){
    const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g
   }
   const pot=(x,y,n)=>{
    c.save();c.translate(x,y);c.scale(n,n);
    for(let i=0;i<18;i++){
     let u=rnd()*58-29,v=-36-rnd()*53;
     line('#303728',2,0,-12,u,v);
     oval(['#2c3c29','#597037','#7d8b40','#213528'][i%4],u,v,7,17,Math.atan2(u,v))
    }
    rect('#b36941',-16,-29,32,29);rect('#77353170',-16,-24,8,24);
    rect('#de8a47',-18,-31,36,5);c.restore();
   };
   function pendant(x,y,k){
    line('#392025',2.4,x,-9,x,y);
    rect('#462331',x-4,y-8,8,6);
    shade(x,y+11,77);
    if(k%2===1){
     oval('#fffadd',x,y+6,10,12);
     oval('#381f1f',x,y,20,9);
     rect('#efbe63',x-20,y+4,40,4);
     oval('#fffce5',x,y+8,19,3)
    }else{
     oval('#fffbd4',x,y+15,14,15);oval('#fffeee',x+2,y+13,11,12)
    }
    shade(x,y+13,44,'#fff5bdbd')
   }
   function shelves(x,y,w,kind){
    rect('#432527',x,y,w,114);
    for(let r=0;r<3;r++){
     let v=y+35+r*37;
     rect(grad(v-30,30,'#fcd8879f','#7d4631'),x+5,v-30,w-10,30);
     rect('#ffe5a7',x+5,v-32,w-10,2.25);
     for(let u=x+6;u<x+w-15;){
      const size=5+rnd()*7;
      if(kind===1){
       oval(rnd()<.6?'#eb913e':'#ffce68',u+7,v-6,9,6,-.13);
       for(let j=0;j<3;j++)line('#ffebba99',1,u+j*4,v-8,u+3+j*4,v-6);
       u+=18;
      }else{
       let h=8+rnd()*14,ink=['#465844','#d97540','#cfaaa4','#fcce81','#fff0e4','#50827a','#995537','#f6b56f'][Math.floor(rnd()*8)];
       if(kind===0)rect(ink,u+2,v-h-5,size*.41,10);
       rect(ink,u,v-h,size,h);rect('#fff8d98c',u,v-h*.66,size,4);
       rect('#43181136',u,v-h,size*.32,h);u+=size+1.68;
      }
     }
     rect('#6e3827',x,v,w,5);rect('#df9255',x,v,w,1.3);
    }
   }
   const menu=(x,y,w)=>{
    rect('#804729',x-4,y-4,w+8,76);
    rect('#283633',x,y,w,68);
    oval('#eac499',x+w*.5,y+15,11,6);
    for(let j=0;j<5;j++){
     rect('#fdf4d691',x+8,y+28+j*7,16+rnd()*(w-50),1.6);rect('#ffdfa7',x+w-15,y+28+j*7,7,1.8)
    }
   };
   function barista(x,y,k){
    c.save();c.translate(x,y);
    oval('#3c2020',0,-43,12,16);oval('#b9744d',3,-39,10,13);
    oval('#381e1f',-4,-47,13,9,.14);
    if(k%3===0)oval('#472121',-13,-51,7);
    rect('#d18c5a',-3,-32,7,9);oval('#f6dfc4',0,-6,20,24);
    rect(k%2?'#475159':'#654036',-13,-19,26,34);
    for(let a of [-1,1])line('#442625',3,6*a,-29,10*a,-14);
    c.restore()
   }
   const colors=[['#ae5c31','#612824'],['#e69350','#94543a'],['#4d6f70','#224044'],['#c68b61','#8b563e'],
    ['#dda15b','#783d23'],['#dc8261','#942638'],['#c27850','#754538'],['#4c817c','#154747']];
   for(let j=0;j<8;j++){
    c.save();c.translate((j%4)*s,Math.floor(j/4)*s);c.beginPath();c.rect(0,0,s,s);c.clip();
    const [main,dark]=colors[j];
    rect(grad(0,280,dark,'#fabc83'),0,0,s,s);
    for(let i=0;i<s;i+=21)rect('#ffe7ce28',i,0,2,s);
    for(let x=-180;x<720;x+=55)line('#3e1a1d6b',5,x,0,(x-192)*.61+192,72);
    rect(dark,0,67,s,11);rect('#ffcc87',0,77,s,2);
    for(let x=45;x<s;x+=74){shade(x,79,67);oval('#fffad6',x,73,4,2)}
    rect(grad(242,144,'#924b34','#ffbd6c'),0,242,s,150);
    for(let i=-500;i<950;i+=65)line('#f8dfbe70',1,i,393,(i-192)*.48+192,242);
    for(let y=247,d=8;y<400;y+=d,d*=1.23)rect('#56283e62',0,y,s,1.4);
    if(j===0||j===3||j===5||j===7){
     shelves(17,97,128,j%3);shelves(265,97,140,j%2);
     menu(157,93,91);
     barista(j===3?265:161,211,j);
     rect('#291a24',82,183,50,24);rect('#c5a593',84,197,47,5);
     for(let k=0;k<4;k++)rect('#fff4da',86+k*11,173,9,9);
     rect(grad(206,81,main,dark),-2,208,411,82);
     for(let i=-1;i<437;i+=9)rect('#53271b91',i,209,2,81);
     rect('#361f21',0,204,s,7);rect('#ffe8b1',0,211,s,2);
     rect('#321b1f',0,281,s,10);
     for(let u=44;u<411;u+=98){
      for(let k of [-1,1])line('#30232b',4,u+k*7,244,u+k*14,301);
      oval(dark,u,244,20,6);rect('#f9ad55',u-19,241,38,2)
     }
    }else{
     shelves(-13,99,150,j===1?1:j%3);shelves(242,99,156,j===1?1:0);
     rect(dark,154,92,68,155);rect('#ffdc94',160,97,56,145);rect('#fff1aa',161,197,55,2);
     if(j===2||j===6)pot(180,249,1);
     if(j===1||j===4){
      rect('#583528',-1,215,389,81);
      for(let k=0;k<3;k++)shelves(3+k*128,180,123,1);
      rect('#fde2c91a',-1,178,389,123);
      rect('#fff4ce',-1,179,401,4);
      rect('#5b2b26',-3,296,404,17)
     }else{
      for(let i of [63,313]){
       line('#342327',6,i,311,i,237);oval('#764134',i,244,68,12);
       oval('#ffbc6a',i,240,64,9);pot(i+15,234,.316);
       rect('#ffeed5',i-20,224,14,16);
       for(let k of [-1,1])rect('#3d2830',i-50+k*11,259,5,71);
       rect(dark,i-69,215,40,61);
       rect(main,i-67,215,36,31);
      }
     }
    }
    if(j%2===0)pot(326,332,1.58);else pot(44,366,1.73);
    for(let k=0;k<3;k++)pendant(73+122*k,45+rnd()*38,j);
    let g=c.createLinearGradient(0,0,s,0);
    g.addColorStop(0,'#1d0f1878');g.addColorStop(.21,'#ffd3aa09');g.addColorStop(.74,'#ffb35a13');g.addColorStop(1,'#130d1c75');
    rect(g,0,0,s,s);
    rect(grad(283,102,'#41283900','#311c28ad'),0,283,s,102);
    c.restore()
   }
   return image.toDataURL('image/jpeg',.937).split(',')[1]
  });
  const image=Buffer.from(data,'base64');
  fs.writeFileSync(path.resolve(__dirname,'../Unity/Assets/Resources/Shop.bytes'),image);
  console.log('Shop.bytes',image.length);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
