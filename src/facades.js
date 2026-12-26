import data from './elista.json';
import {random,TAU} from './geo.js';

// One atlas for the entire city. Window geometry and its night illumination
// are painted together so changing the time cannot change the arrangement.
export function makeWalls(canvas,noise){
 const lights=document.createElement('canvas');lights.width=lights.height=2048;
 let l=lights.getContext('2d');l.fillStyle='black';l.fillRect(0,0,2048,2048);
 let day=canvas(2048,2048,(c,w,h)=>{
  const rand=random(62518);
  const fill=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const brick=(color)=>{
   fill(color,0,0,128,128);
   for(let j=0;j<32;j++)for(let i=-1;i<13;i++){
    let x=i*10.67+(j%2)*5.335,y=j*4;
    fill('rgba(42,26,13,'+(.03+rand()*.16)+')',x+.37,y+.52,10,3.54);
    if(rand()>.92)fill('#ffffff2c',x+1,y+1,9,3)
   }
  };
  function glass(x,y,w,h,n,bars,shop=false){
   let v=rand(),lit=rand()<.37||shop;
   fill('#1e181657',x-3,y-3,w+7,h+8);
   fill('#4b4d4a',x-2,y-2,w+5,h+5);
   fill(rand()<.15?'#b49779':'#f9f8f2',x-2,y-2,w+4,h+4);
   let g=c.createLinearGradient(0,y,0,y+h);
   g.addColorStop(0,v>.62?'#bdd3df':v>.26?'#879fb7':'#4c667b');
   g.addColorStop(.52,v>.62?'#7897ad':'#455868');
   g.addColorStop(1,v>.62?'#41566a':'#253341');
   fill(g,x,y,w,h);
   if(lit){
    let glare=l.createLinearGradient(0,y,0,y+h);
    glare.addColorStop(0,v>.53?'#fff5ce':v>.22?'#ffcd81':'#b0c9d4');glare.addColorStop(1,v>.22?'#d57f3e':'#889da8');
    l.fillStyle=glare;l.fillRect(x,y,w,h);
    l.fillStyle='#27180c61';l.fillRect(x,y,w,6)
   }
   for(let j=0;j<n;j++){
    let u=x+j*w/n;
    if(rand()>.46&&!shop){
     let a=rand()*(w/n-2)+2;fill(['#fcf6ec94','#dfe1e769','#eccea879','#eeddd26d'][Math.floor(rand()*4)],u,y,a,h);
     for(let k=1;k<a;k+=4)fill('#fefefe26',u+k,y,1,h);
     if(lit){l.fillStyle='#db844b62';l.fillRect(u,y,a,h)}
    }
    if(rand()>.81)fill('#f8ece493',u,y,w/n,h*rand()*.73);
    if(rand()>.74){
     let a=u+rand()*(w/n-8);
     fill('#293944aa',a,y+h-6,7,6);fill('#57634f',a+2,y+h-10,3,5)
    }
   }
   // soft reflection and a shadow inside the window reveal
   c.fillStyle='#d3ecf532';c.beginPath();c.moveTo(x,y+h*.63);c.lineTo(x+w*.52,y);c.lineTo(x+w*.84,y);c.lineTo(x,y+h*.77);c.fill();
   fill('#1c20264d',x,y,w,6);fill('#2019164a',x,y,3,h);
   for(let i=1;i<n;i++){
    let a=Math.floor(x+w*i/n);
    fill('#ffffff',a-1,y,2,h);fill('#27334367',a+1,y,1,h);
    l.fillStyle='#101010';l.fillRect(a-1,y,2,h)
   }
   if(bars){fill('#fffefa',x,y+h*.285,w,2);l.fillStyle='#101010';l.fillRect(x,y+h*.285,w,2)}
   fill('#281e1957',x-4,y+h+3,w+9,5);fill('#fffcf0',x-4,y+h+2,w+8,3)
  }
  for(let f=0;f<16;f++)for(let i=0;i<16;i++){
   c.save();l.save();c.translate(i*128,f*128);l.translate(i*128,f*128);
   c.beginPath();c.rect(0,0,128,128);c.clip();l.beginPath();l.rect(0,0,128,128);l.clip();
   fill(['#dedbd0','#e9e6d9','#e8a77d','#f7efe0','#fff0d6','#eae5da','#ffdbb0','#fae5c4','#d79470','#f0eadc','#9ac1c5','#f1e7ce','#d3c59e','#d1d6d2','#faedd6','#c4c0af'][f],0,0,128,128);
   if([2,3,7,8,9,14].includes(f)){
    brick(['','','#ecb08d','#fdf8e8','','','','#fbead0','#df9876','#f5ede1','','','','','#ffedcf'][f]);
    if(f===2||f===14){fill('#fff6de',0,1,128,7);fill('#926a4c55',0,8,128,3)}
    if(f===7||f===8)for(let k=0;k<8;k++)fill('#fffbe5a7',k*16,6,9,5)
   }
   if(f===1||f===0||f===6){
    fill('#554940a3',0,0,128,2);fill('#56473b99',0,0,2,128);fill('#fef4e2',2,2,126,2);fill('#fcf8f5',2,3,2,125);
    if(f===6)fill('#faf8f3',0,107,128,19)
   }
   if(f===4){fill('#e2c6a9',0,115,128,13);fill('#fffdf0',0,114,128,5);fill('#ffffff',0,120,128,3)}
   if(f===15){
    for(let k=0;k<8;k++){fill('#1d212719',k*16,0,6,128);fill('#ffffff4a',k*16+6,0,2,128)}
    fill('#2e241a59',0,0,128,4);fill('#f3f3e973',0,5,128,2)
   }else if(f>=10&&f<=12){
    glass(2,5,124,118,4+(i%2),i%3===0);
   }else if(f===5){glass(7,19,114,98,3,true,true)}
   else if(f!==0&&f!==9){
    let width=f===13?38:f===4?71:f===7||f===8?53:i%3===0?78:60;
    let top=f===13?50:f===4?19:f===7||f===8?36:31;
    if(f===4||f===7||f===8){fill('#fffae8',60-width/2,top-5,width+9,71);fill('#fff9ec',56-width/2,top-7,width+16,4)}
    glass((128-width)/2,top,width,f===4?77:f===13?44:60,width>=70?3:2,i%5===1||f===4||f===8)
   }
   if(f<10)for(let j=0;j<33;j++)fill('#35251909',rand()*128,rand()*128,1+rand()*2,rand()*30);
   c.restore();l.restore()
  }
  noise(c,w,h,13)
 });
 let lit=canvas(2048,2048,c=>c.drawImage(lights,0,0));lights.width=1;
 return {day,lit}
}

const glyphs=new Map();
export const namesByShop={convenience:'Продукты',bank:'Банк',clinic:'Поликлиника',pharmacy:'Аптека',school:'Школа',florist:'Цветы',restaurant:'Ресторан',cafe:'Кафе',mall:'Торговый центр',supermarket:'Супермаркет',fast_food:'Кафе',bakery:'Пекарня'};
export const generic=['Продукты','Кофе','Аптека','Булочная','Цветы','Чайная','Магазин','Кафе','Калмыкия','Ткани','Книги','Кулинария','Мастерская','Почта','Элиста','Пекарня'];
export function signage(canvas){
 return canvas(2048,2048,(c,w,h)=>{
  c.textAlign='center';c.textBaseline='middle';
  function paint(key,x,y,w,h,bg,fg,text,size,outline=false){
   glyphs.set(key,[(x+1)/2048,1-(y+h-1)/2048,(x+w-1)/2048,1-(y+1)/2048]);
   c.fillStyle=bg;c.fillRect(x,y,w,h);c.fillStyle=fg;c.font='bold '+size+'px Arial';
   if(outline){c.strokeStyle=fg;c.lineWidth=1.35;c.strokeRect(x+3,y+3,w-6,h-6)}
   c.fillText(text,x+w*.5,y+h*.53,w-10)
  }
  let nums=new Set(data.buildings.map(b=>b[3]).filter(Boolean)),i=0;
  for(let n of nums){
   paint('#'+n,i%32*64,Math.floor(i/32)*32,64,32,'#155289','#fff',n,23,true);i++
  }
  i=0;
  let shops=new Set([...generic,...Object.values(namesByShop),...data.shops.map(e=>e[3]).filter(Boolean)]);
  for(let s of shops){
   let bg=/аптек|вета|сбер|фарм/i.test(s)?'#068456':['#bc302c','#144260','#14685c','#65382a','#985180','#933131','#21628d','#b95d29','#263238'][i%9];
   paint('s'+s,i%8*256,768+Math.floor(i/8)*32,256,32,bg,'#fff9e6',s.toUpperCase(),22);
   i++
  }
  for(let n of new Set(data.fixtures.filter(o=>o[0]===2).map(o=>o[3]||'Элиста'))){
   paint('b'+n,i%8*256,768+Math.floor(i/8)*32,256,32,'#1e549b','#ffffff',n.toUpperCase(),20);i++
  }
  // Traffic pictograms occupy the free space in the lower right.
  for(let j=0;j<3;j++){
   let x=1808+j*80,y=1968;
   glyphs.set(['cross','bus','fan'][j],[(x+1)/2048,1/2048,(x+79)/2048,79/2048]);
   c.save();c.translate(x,y);
   const rect=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
   const circle=(col,x,y,r)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
   rect(j===2?'#e7e5df':'#ccde28',0,0,80,80);
   if(j===2){
    circle('#9e9c95',40,40,36);circle('#4d5256',40,40,32);
    for(let r=5;r<33;r+=3){c.beginPath();c.arc(40,40,r,0,TAU);c.strokeStyle='#c2c3bd';c.lineWidth=1;c.stroke()}
    rect('#b1b2ac',39,7,2,66);rect('#b1b2ac',7,39,66,2);circle('#d7d4cb',40,40,6)
   }else{
    rect('#fff',6,6,68,68);rect('#1057b2',9,9,62,62);
    if(!j){
     c.fillStyle='#fff';c.beginPath();c.moveTo(40,15);c.lineTo(68,64);c.lineTo(12,64);c.fill();
     circle('#13171a',40,32,3.5);
     c.strokeStyle='#13171a';c.lineWidth=4;c.beginPath();c.moveTo(28,56);c.lineTo(38,45);c.lineTo(41,36);c.lineTo(49,45);c.moveTo(38,45);c.lineTo(47,56);c.moveTo(29,43);c.lineTo(40,37);c.stroke();
     for(let k=0;k<5;k++)rect('#101215',21+8*k,58,5,3)
    }else{
     rect('#fff',14,14,52,47);rect('#181d1e',19,25,42,24);circle('#181d1e',28,49,4);circle('#181d1e',51,49,4);
     for(let u=0;u<4;u++)rect('#fff',21+10*u,28,8,10)
    }
   }
   c.restore()
  }
 })
}
export function signUV(key){
 let [u,v,U,V]=glyphs.get(key)||glyphs.get('sКафе');
 return [u,v,U,v,U,V,u,V]
}
export function wallUV(index,style,count=1){
 let u=index/16,v=1-(style+1)/16+.0005,U=(index+count)/16,V=v+.0615;
 return [u,v,U,v,U,V,u,V]
}
