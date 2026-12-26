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
  // Detail sheet in the previously unused first row. Keep these features
  // on the same batched material as the bay beside the entrance.
  function fittings(i){
    const rect=(x,y,w,h,col)=>fill(col,x,y,w,h);
    const circle=(x,y,r,col,stroke=false,w=1)=>{
      c.beginPath();c.arc(x,y,r,0,TAU);
      if(stroke){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
      else {c.fillStyle=col;c.fill()}
    };
    if(i===0){
      rect(0,0,128,128,'#ebe7da');rect(3,4,91,120,'#bbbcb6');
      c.save();c.translate(49,64);c.scale(1,1.31);
      circle(0,0,44,'#444948');
      for(let j=0;j<4;j++){
        c.rotate(TAU/4);
        c.beginPath();c.ellipse(17,-4,23,11,-.31,0,TAU);
        c.fillStyle='#777b77';c.fill();
      }
      for(let j=0;j<10;j++)circle(0,0,4+j*4.3,'#d7d4cb',true,1.45);
      circle(0,0,6,'#dad8cd');
      for(let k=0;k<8;k++){c.rotate(TAU/8);rect(6,-.83,39,1.66,'#c7c7c2')}
      c.restore();
      rect(100,14,24,7,'#618391');rect(99,26,26,2,'#9b9e97');
      for(let k=0;k<8;k++)rect(100,75+5*k,21,2,'#7f8986');
    }else if(i===1){
      rect(0,0,128,128,'#9f9787');
      for(let k=0;k<16;k++){
        rect(0,k*8,128,2,'#797469');
        rect(0,k*8+2,128,1,'#c6b8a3');
        for(let l=0;l<=1;l++)rect(l*64+(k%2)*32,k*8,1,8,'#766e61');
      }
    }else if(i===2){
      rect(0,0,128,128,'#444d4d');
      rect(4,4,120,121,'#232a2f');
      rect(6,5,116,117,'#475254');
      for(const x of [9,90]){
        rect(x,16,30,87,'#e1e3dc');
        rect(x+1,17,28,85,'#d4c6ab');
        for(let n=0;n<11;n++)rect(x+4,25+6*n,20*(.63+.32*rand()),2,'#8e8879');
      }
      rect(45,28,41,57,'#f8e9be');
      rect(50,32,31,8,'#b14b3f');
      for(let k=0;k<9;k++)rect(48,44+4*k,34,1,'#8a8065');
      rect(9,8,105,4,'#e9edf18f');
    }else if(i===3){
      fill('#79726c',0,0,128,128);
      fill('#292d2f',5,4,118,121);fill('#454849',7,6,114,116);
      fill('#1f2c29',12,12,104,25);fill('#82dd7b',34,19,59,8);
      for(let k=0;k<12;k++){
        const x=14+k%3*26,y=44+Math.floor(k/3)*18;
        fill('#202423',x,y,22,16);fill('#a5a491',x+2,y,18,14);
      }
      circle(103,59,12,'#272b2c');circle(103,59,7,'#7e877e');
      for(let k=0;k<6;k++)rect(92,81+5*k,19,2,'#232628');
    }else if(i===4){
      rect(0,0,128,128,'#1c344b');
      c.strokeStyle='#c9d8e6';c.lineWidth=3;c.strokeRect(4,5,120,118);
      c.font='bold 34px Arial';c.fillStyle='#fffef9';c.textAlign='center';c.textBaseline='middle';
      c.fillText('ПОДЪЕЗД',64,66,103);
    }else if(i===5||i===6){
      const simple=i===5;
      rect(0,0,128,128,simple?'#6c4a31':'#38474a');
      for(const y of [5,72]){
        rect(8,y,112,52,'#120d0c74');rect(11,y+2,106,49,'#faf1dc43');
        rect(15,y+4,98,44,simple?'#936548':'#566060');
        rect(16,y+5,95,42,simple?'#734a32':'#434e4c');
      }
      for(let j=0;j<60;j++)rect(rand()*128,rand()*94,rand()*1.7,30,'#25160e13');
      circle(62,34,3,'#151616');circle(62,34,1,'#f7dba4');
    }else if(i===7){
      fill('#585b59',0,0,128,128);
      for(let k=0;k<13;k++){fill('#e0dbcb',0,10*k,128,5);fill('#88887d',0,10*k+5,128,3)}
    }else if(i===8){
      fill('#3d4942',0,0,128,128);
      for(let k=0;k<14;k++)fill('#a1b0a7',9*k,0,2,128);
      fill('#d2cdc6',60,0,5,128);
    }
  }
  function glass(x,y,w,h,n,bars,shop=false){
    const pane=w/n,light=rand(),lit=light<.46||shop;
    const fy=y+h,v=rand(),quiet=rand()<.38,wood=rand()<.18&&!shop;
    const frame=wood?'#a18161':quiet?'#e7e5df':'#f9f8f3';
    const f=(t,col,a,b,d,e)=>{t.fillStyle=col;t.fillRect(a,b,d,e)};
    const gradient=(t,a,b,colors)=>{
      const g=t.createLinearGradient(0,a,0,b);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    };
    const both=(a,b,d,e,am,pm)=>{fill(am,a,b,d,e);if(lit)f(l,pm,a,b,d,e)};
    fill('#472f2028',x-5,y-3,w+11,h+12);
    fill('#392f23ae',x-4,y-3,w+8,h+7);
    fill('#8b8679',x-3,y-2,w+6,h+5);
    fill(frame,x-2,y-2,w+4,h+4);
    fill('#473832',x-.75,y-.75,w+1.5,h+1.5);
    fill(gradient(c,y,fy,v<.24?['#7894a6','#465868','#203144']:v<.74?
      ['#b2cbda','#647d91','#364350']:['#c3d6dc','#8298a7','#44596d']),x,y,w,h);
    if(lit){
      const lamps=v<.16?['#d2dee6','#c3d4d7','#819cac']:v<.64?
        ['#fff8df','#f4be74','#ad5e2e']:['#ffffea','#ffddaa','#cd8b52'];
      f(l,gradient(l,y,fy,lamps),x,y,w,h);
    }
    // Light falls off across the ceiling. Furniture and the textile folds
    // have matching silhouettes in the lit and unlit maps.
    both(x,y,w,h*.16,'#10234018','#87473246');
    if(!shop&&rand()>.42){
      const a=x+w*(.16+rand()*.41),b=y+h*.3;
      both(a,b,w*.214,h*.222,'#212f3d37','#5627119d');
      both(a+1.5,b+2,w*.214-3,h*.222-4,'#89969e3c','#e4bc82ae');
    }
    if(lit){
      const bulb=x+w*(.31+rand()*.38),low=y+h*(.12+rand()*.18);
      const glow=l.createRadialGradient(bulb,low,1,bulb,low,w*.45);
      glow.addColorStop(0,'#ffffe8e0');glow.addColorStop(1,'#ffffcc00');
      f(l,glow,x,y,w,h);
      f(l,'#49201692',bulb-.5,y,1,low-y);
      f(l,'#fffada',bulb-3.5,low-1,7,3.8);
    }
    if(!shop){
      const blind=rand()<.28;
      if(blind){
        const d=h*(.25+.62*rand());
        both(x,y,w,d,'#e3e3db9c','#ceb48eb5');
        for(let k=3;k<d;k+=2.9)both(x,y+k,w,.83,'#23314472','#55312469');
      }else{
        const lace=rand(),hue=['#fff2dc','#d0e0e9','#ecd6ad','#caa59b'][Math.floor(rand()*4)];
        for(const s of [-1,1]){
          const wide=w*(lace<.27?.49:.04+rand()*.265);
          for(let k=0;k<wide;k+=1){
            const len=1-.065*rand();
            const u=s>0?x+w-1-k:x+k;
            const dim=sinPhase(k*.156);
            both(u,y,1.05,h*len,hue+(dim>.5?'86':'49'),dim>.5?'#613d3271':'#985b2847');
          }
        }
      }
      if(rand()<.43){
        const u=x+6+rand()*(w-13);
        both(u-3,fy-5,6,5,'#673c32','#472b1e');
        both(u-4,fy-6,8,1.65,'#bb7252','#603419');
        for(let k=0;k<8;k++){
          const dx=rand()*8-4,dy=rand()*7+7;
          for(const [t,col] of [[c,'#334c42'],[l,lit?'#3d3121':'black']]){
            t.fillStyle=col;t.beginPath();t.ellipse(u+dx,fy-dy,1.44,3.1,dx*.32,0,TAU);t.fill();
          }
        }
      }
    }
    function sinPhase(x){return .5+.5*Math.sin(x*TAU)}
    fill(gradient(c,y,y+10,['#17273592','#17273500']),x,y,w,10);
    fill('#13203047',x,y,3,h);
    if(lit)f(l,'#3b221338',x,y,w,3);
    const rail=y+Math.round(h*.285);
    for(let i=1;i<n;i++){
      const a=Math.round(x+w*i/n);
      fill('#18273c60',a-2,y,4.7,h);
      both(a-1.2,y,2.4,h,frame,'#211914');
      fill('#766d5d',a+.55,y,.47,h);
    }
    if(bars){both(x,rail,w,2,frame,'#1d1919');fill('#12181e61',x,rail+2,w,1.1)}
    // Use the night texture's alpha to mask the glass separately from the
    // light switch. This keeps frames, shades and walls free of highlights.
    l.save();l.globalCompositeOperation='destination-out';l.fillStyle='rgba(0,0,0,.59)';
    for(let j=0;j<n;j++){
      const a=Math.round(x+j*pane)+(j?1.31:.12),r=Math.round(x+(j+1)*pane)-(j<n-1?1.24:.12);
      if(bars){l.fillRect(a,y,r-a,rail-y);l.fillRect(a,rail+2,r-a,fy-rail-2)}
      else l.fillRect(a,y,r-a,h);
    }
    l.restore();
    fill(gradient(c,fy+2,fy+13,['#251d17ab','#291e1200']),x-4,fy+2,w+10,11);
    fill('#fbf6e8',x-4,fy+2,w+8,2.9);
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
   if(f===0)fittings(i);
   else if(f===15){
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
   if(f>0&&f<10)for(let j=0;j<33;j++)fill('#35251909',rand()*128,rand()*128,1+rand()*2,rand()*30);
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
