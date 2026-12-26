// The page handles browser input, overlay accessibility, audio and the cached
// 2D map. Unity owns the 3D world, camera, actors, navigation and payments.
import {$,ico,label,meter,clock,atlas,radar,speedo} from '../src/maps.js';
import {places,districts,clamp,dist} from '../src/geo.js';
import {height,datum,attribution} from '../src/terrain.js';
import {soundFX} from '../src/sound.js';
import cafes from '../tools/cafes.json';
import {weatherNames,talk,cameraState,setClean,daylight,sceneUI,caption} from './vista.js';
import raw from '../src/elista.json';
import {search,prepareSearch,approach} from './search.js';
import {instruction} from './directions.js';
const view=$('view'),key='elista-city-08-v2',legacy='elista-city-08-v1';
const touch=matchMedia('(pointer:coarse)').matches||innerWidth<740;
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const old=read(legacy),now=read(key);
let profile={quality:old.quality??(touch?0:1),day:old.time??1,weather:0,paint:old.color||0,
 visited:Array.isArray(old.visited)?old.visited.reduce((a,i)=>a|(1<<i),0):0,best:old.best||0,
 delivered:old.total||0,cash:0,record:0,shift:0,shifts:0,earned:0,topShift:0,equipment:0,gratuity:0,lights:false,sound:old.sound??true,...now};
const state={player:{x:-19.7,z:22.3,yaw:.226},car:{x:-19.7,z:22.3,speed:0},drive:true,ride:1,
 goal:null,job:null,race:null,visited:[],selected:-1,path:[],wards:false,cafes:false,venues:[],relief:false};
const fx=soundFX(),held=new Set(),pressing=new Map();
const action=(a,text,i='',sub='',kind='row')=>'<button class="'+kind+'" data-action="'+a+'">'+(i?ico(i):'')+text+(sub?'<small>'+sub+'</small>':'')+'</button>';
const section=(title,body)=>'<div class="section"><h2>'+title+'</h2>'+body+'</div>';
const hot=(a,k,name)=>'<button data-action="'+a+'"><kbd>'+k+'</kbd>'+name+'</button>';
const back=action('menu','В меню'),cash=n=>Number(n).toLocaleString('ru-RU')+' ₽';
const active=()=>state.job!=null;
const working=()=>state.goal?.kind==='dropoff';
let fees=[],selectedUpgrade=-1,found=[],cursor=0;
const workshop=[
 ['Дисковые тормоза','Торможение на 30% сильнее'],
 ['Новая трансмиссия','Разгон на 17% быстрее'],
 ['Термосумка','На 20% больше времени для чаевых']
];
const equipment=()=>action('equipment','Смена и мастерская','bike',cash(profile.cash));
const map=atlas(state,pick);
const paints=[['Жемчуг','#f5f2e9'],['Графит','#313844'],['Гранат','#b41621'],['Балтика','#1460a2'],['Кедр','#1b765c'],['Серебро','#a4abb8'],['Мёд','#e3a124']];
const masks={KeyW:1,ArrowUp:1,KeyS:2,ArrowDown:2,KeyA:4,ArrowLeft:4,KeyD:8,ArrowRight:8,ShiftLeft:16,ShiftRight:16,Space:32,KeyQ:64};
const bind={KeyJ:'fly',KeyO:'orbit',KeyI:'clean',KeyY:'weather',KeyG:'food',KeyB:'bike',KeyV:'sound',KeyH:'horn',KeyC:'camera',KeyK:'photo',KeyT:'day',KeyF:'interact',KeyE:'context',KeyL:'lights',KeyR:'recover',KeyM:'map',KeyP:'menu',Escape:'menu'};
const api=window.ElistaWeb={held:0,axis:[0,0,0],update,event};
const choice=(s,k)=>s[k]||'';
const dayTimes=['14:30','19:18','22:45'];
let instance,started=false,booted=false,opened=false,modal='',board,receipt,finished=0,ride=-1,ctx=-1,cam=0;
let lastTimer=0,hideMessage,hm='',goalDist=0,remaining=0,point=null,drag=null;
const cmd=s=>{if(instance)instance.SendMessage('Elista','Do',s)};
const text=(id,s)=>{if($(id).textContent!==String(s))$(id).textContent=s};
function html(el,s){if(el._value===s)return;el._value=s;el.innerHTML=s}
function save(){
 try{localStorage.setItem(key,JSON.stringify(profile))}catch{}
 state.visited=places.map((_,j)=>j).filter(j=>(profile.visited&(1<<j))!==0);
 text('unit','КМ/Ч');sync();
}
function sync(){
 daylight(profile);
 html($('day'),ico(profile.day===2?'moon':'sun')+dayTimes[profile.day]);
 html($('sound'),ico(profile.sound?'sound':'mute'));
 $('sound').title=(profile.sound?'Выключить':'Включить')+' звук  ·  V';
}
function toast(message,symbol='check',ms=2550){
 clearTimeout(hideMessage);
 html($('message'),ico(symbol)+label(message));
 hideMessage=setTimeout(()=>html($('message'),''),ms);
}
function sound(name){
 if(!profile.sound)return;
 const tone=(a,b=.15,c=.12,t='sine',z=a)=>fx.ping(a,b,c,t,z);
 if(name==='horn')fx.horn();
 else if(name==='bump')tone(95,.42,.29,'triangle',24);
 else if(name==='wheel'){tone(283,.31,1.8);tone(439,.166,1.56);tone(564,.098,1.77)}
 else if(name==='bell'){tone(1432,.14,.56);tone(2821,.042,.26);setTimeout(()=>tone(1422,.12,.43),103)}
 else if(name==='success'||name==='pickup'){tone(774,.19,.19,'sine',1021);setTimeout(()=>tone(1590,.14,.41),110)}
 else if(name==='birds'){
   tone(380,.14,.074,'sine',530);setTimeout(()=>tone(463,.31,.05,'sine',310),124);
 }
 else if(name==='ducks'){
   for(let j=0;j<3;j++)setTimeout(()=>{tone(545,.11,.119,'triangle',301);tone(735,.069,.081,'sine',411)},j*216);
 }
 else if(name==='flap'){
   for(let j=0;j<4;j++)setTimeout(()=>tone(118,.124,.033,'triangle',47),j*111);
 }
 else if(name==='jump')tone(118,.091,.156,'triangle',250);
 else tone(name==='pass'?981:687,.119,.23,'sine',997);
}
function ready(){
 if(!instance||!started||booted)return;
 booted=true;
 cmd('init '+JSON.stringify(profile));resize();save();
 $('loading').style.width='100%';text('loadtext','Площадь Ленина');
}
function event(name,data){
 switch(name){
  case 'ready':started=true;queueMicrotask(ready);break;
  case 'save':profile={...profile,...JSON.parse(data)};save();break;
  case 'sound':sound(data);break;
  case 'street':caption(data);break;
  case 'flight':cameraState(data);hm='';break;
  case 'talk':talk(data);break;
  case 'toast':toast(data,active()?'food':'check');break;
  case 'venues':{
   const {coords,prices}=JSON.parse(data);fees=prices;
   state.venues=cafes.map(([name,desc],i)=>({name,short:name,desc,x:coords[i*2],z:coords[i*2+1]}));
   break
  }
  case 'route':{
   const t=JSON.parse(data);state.goal=t.kind==='free'?null:t;
   if(t.site<0)delete t.site;if(t.ward<0)delete t.ward;if(t.venue<0)delete t.venue;
   state.race=t.kind==='race'?t:null;
   state.path=[];for(let i=0;i<t.path.length;i+=2)state.path.push({x:t.path[i],z:t.path[i+1]});
   break
  }
  case 'job':state.job=JSON.parse(data);queueMicrotask(()=>panel('food'));break;
  case 'board':board=JSON.parse(data);queueMicrotask(()=>panel('food'));break;
  case 'accepted':case 'pickup':state.job=JSON.parse(data);hm='';if(modal)queueMicrotask(close);break;
  case 'paid':receipt=JSON.parse(data);state.job=null;hm='';queueMicrotask(()=>panel('paid'));break;
  case 'canceled':state.job=null;hm='';break;
  case 'tourDone':queueMicrotask(()=>panel('tourDone'));break;
  case 'result':finished=Number(data);queueMicrotask(()=>panel('finish'));break;
 }
}
function controls(){
 let car=ride===1,bike=ride===2,job=active();

 $('hud').classList.toggle('working',job);$('hud').classList.toggle('cycling',bike);
 sceneUI(ride,cam===4,!!state.race||job,!!state.race,job);
 $('food').querySelector('span').textContent=job?cash(state.job.fee):profile.cash?cash(profile.cash):'Заказы';
 $('pin').innerHTML=ico(job?'food':'flag');
 text('touchF',state.race?'На трассу':car?'Выйти':bike?'Слезть':job?'На вело':'Сесть');
}
function update(a){
 if(!opened&&booted&&a[25]>.21&&a[22]<12){
  opened=true;$('hud').hidden=false;$('load').style.opacity=0;
  setTimeout(()=>{$('load').hidden=true;prepareSearch()},375);
 }
 let p=state.player,c=state.car;
 p.x=a[0];p.z=a[1];p.yaw=a[2];p.speed=a[4];ride=state.ride=a[5];state.drive=ride===1;
 c.x=a[7];c.z=a[8];c.speed=state.drive?a[4]:0;cam=a[21];goalDist=a[14];remaining=a[15];
 if(modal)return;
 const g=state.goal,car=ride===1,bike=ride===2,job=state.job,race=state.race;
 const flying=cam===4;
 const id=[cam,ride,g?.kind,g?.name,g?.step,profile.cash,job?.number,profile.visited,a[20],(a[20]===2||a[20]===3)&&Math.abs(a[4])>2.43].join('/');
 if(id!==hm){
   hm=id;controls();
   const n=race?g.step:job?+working():state.visited.length,total=race?g.total:job?2:g?.kind==='tour'?5:0;
   text('objtitle',race?'Заезд по Ленина':job?working()?'Доставь заказ':'Забери заказ':g?.kind==='tour'?'Открыть Элисту':g?'Маршрут':'Свободный режим');
   html($('objicon'),ico(race?'watch':job?'food':g?'flag':'map'));
   text('place',g?.name||'Выбрать маршрут');
   text('address',job&&!working()||g?.venue!=null?g?.address||'':'');
   text('count',job?working()?'':'1 / 2':total?n+' / '+total:'');
   $('progress').innerHTML=Array.from({length:total},(_,j)=>'<i'+(j<n?' class="done"':'')+'></i>').join('');
   ctx=a[20];
   html($('context'),ctx?'<kbd>E</kbd>'+choice(['','Крутить барабан',Math.abs(a[4])>2.43?'Притормози у входа':'Забрать заказ',Math.abs(a[4])>2.43?'Притормози у дома':'Передать заказ','Заказы Foodster','Сесть в Приору','Сесть на велосипед','Поговорить','Покормить голубей','Остановись у голубей','Позвать уток'],ctx):'');
   $('context').classList.toggle('exchange',ctx===2||ctx===3);
 }
 if(ctx===2||ctx===3)html($('context'),'<kbd>E</kbd>'+(Math.abs(a[4])>2.43?'Притормози':ctx===2?'Забрать заказ':'Передать заказ'));
 const delay=job&&working()?Math.max(0,Math.ceil(job.seconds-a[16])):0;
 if(job&&working())text('count',delay?clock(delay).split('.')[0]:'Без чаевых');
 if(race)text('count',clock(Math.max(0,a[16])));
 text('countdown',race&&a[16]<.68?a[16]<0?Math.ceil(-a[16]):'СТАРТ':'');
 text('distance',g?meter((job||g.kind==='nav')&&remaining>0&&goalDist>17?Math.max(goalDist,remaining):goalDist):'Карта');
 html($('altitude'),ico('hill')+Math.round(a[6])+' м');
 if(flying)html($('footmode'),ico('flight')+'<strong>'+Math.round(a[16])+'</strong> м над землёй');
 else if(car){
   let v=a[4]*3.6;
   speedo(v);text('gear',v<-.65?'R':v<.55?'N':'D'+Math.min(5,Math.floor(v/34.56)+1));
   $('beam').classList.toggle('active',!!a[24]);$('brake').classList.toggle('active',!!a[17]);
 }else html($('footmode'),bike?ico('bike')+'<strong>'+Math.round(Math.abs(a[4])*3.6)+'</strong> км/ч':ico('car')+'Приора · '+meter(dist(p,c)));
 const tag=$('tag'),on=!flying&&g&&(g.kind!=='tour'||goalDist>55||ride===0&&goalDist<24)&&goalDist>(job?5.8:4.71)&&a[13]>.4&&a[11]>.034&&a[11]<.972&&a[12]>.105&&a[12]<.87;
 tag.hidden=!on;
 if(on){tag.style.left=(a[11]*100)+'%';tag.style.top=(a[12]*100)+'%';text('meters',meter(goalDist))}
 const turn=$('turn');
 turn.hidden=flying||!g||!(job||g.kind==='nav')||ctx>0||goalDist<7;
 if(!turn.hidden){
   text('turn',instruction(state.path,p,p.yaw));
   turn.classList.toggle('ordinary',!job);
 }
 radar(state,a[3]);
 let step=Math.min(.18,Math.max(0,a[25]-lastTimer));lastTimer=a[25];
 fx.update(step,profile.sound&&!flying,car&&!flying,a[4],a[23],a[18],a[19],bike);
}

function panel(id){
 setClean(false);release();modal=id;cmd('pause');fx.silence();
 $('hud').hidden=true;$('panel').hidden=false;$('pause').hidden=id==='map';$('atlas').hidden=id!=='map';
 $('panel').classList.toggle('mapOpen',id==='map');
 $('pause').classList.toggle('orderPane',['food','paid','equipment','endshift','buy'].includes(id));
 if(id==='map'){
   resetSearch();
   $('addressBox').hidden=!!(active()||state.race);
   state.wards=state.goal?.ward!==undefined;state.cafes=state.goal?.venue!==undefined;
   pick(state.goal?.site??state.goal?.ward??state.goal?.venue??-1,state.goal,false);
   document.querySelector('.mapbox').scrollTop=0;
   const p=state.player,q=cam===4?p:state.goal||p;
   let a=Math.min(p.x,q.x),b=Math.max(p.x,q.x),z=Math.min(p.z,q.z),w=Math.max(p.z,q.z);
   if(cam!==4&&(active()||state.goal?.kind==='nav'))for(const t of state.path){a=Math.min(a,t.x);b=Math.max(b,t.x);z=Math.min(z,t.z);w=Math.max(w,t.z)}
   map.focus({x:(a+b)*.5,z:(z+w)*.5},Math.min(innerWidth<680?.62:1.04,Math.max(240,innerWidth-(innerWidth<=720?90:439))*.77/(b-a+54),(innerHeight*(innerWidth<=720?.37:.69))/(w-z+73)));
   return
 }
 let title='Пауза',content='';
 const balance='<div class="finance"><div><em>Баланс</em><strong>'+cash(profile.cash)+'</strong></div><div><em>Доставлено</em><strong>'+profile.delivered+'</strong></div><div><em>Рекорд за заказ</em><strong>'+cash(profile.record)+'</strong></div></div>';
 const routeButton=action('map','Смотреть маршрут','map','M'),resume=action('close','Продолжить','','','cta');
 const help=action('controls','Управление','foot');
 const foodCaption='<span class="foodTitle">'+ico('food')+'FOODSTER</span>';
 const moneyNote='<footer>Игровые заказы и выплаты. Денежных переводов нет.</footer>';
 switch(id){
  case 'menu':
   content=resume+action('map','Карта Элисты','map','M')+(!state.race?action('food',active()?'Мой заказ Foodster':'Заказы Foodster','food','G','row green')+action('bike',ride===2?'Слезть с велосипеда':'Велосипед Foodster','bike','B'):'')+
    (ride===1&&cam!==4?action('cockpit',cam===5?'Камера за машиной':'Вид из салона','focus'):'')+
    action('activities','Задания','flag',state.visited.length+' / 5')+action('garage','Гараж и графика','car')+help+
    (!active()&&!state.race?action('fly',cam===4?'Вернуться из полёта':'Свободный полёт','flight','J')+action('orbit','Облёт города','orbit','O'):'')+
    action('aerial',cam===3?'Камера за спиной':'Панорама города','hill')+action('photo','Сохранить открытку','camera','K')+
    action('recover',state.race?'Вернуться на трассу':active()?'Вернуть велосипед':'Вернуть машину','focus','R')+
    (state.race?action('free','Выйти из заезда','close'):'')+
    '<footer>© <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL<br>Элиста 08 · Unity Web · <button data-action="info">Об игре и лицензии</button></footer>';break;
  case 'food':{
   title='<span class="foodTitle">'+ico('food')+'FOODSTER</span>';
   if(!active()&&board){
    const cards=board.offers.map((o,i)=>'<button class="offer" data-action="order'+i+'"><span class="offerTop"><b>'+label(o.name)+'</b><strong>'+cash(o.fee)+'</strong></span>'+
     '<span class="offerPay"><span>'+label(o.dish)+'</span><span>+ '+cash(o.bonus)+' чаевых</span></span>'+
     '<span class="hops"><span>'+label(o.origin)+'</span><span>'+label(o.address)+'</span></span>'+
     '<span class="offerBottom"><span>'+ico('bike')+meter(o.approach)+' до кафе · '+meter(o.meters)+' до дома</span><strong>Взять '+ico('left')+'</strong></span></button>').join('');
    content=balance+'<div class="foodTop"><h2>'+(board.restaurant>=0?label(cafes[board.restaurant][0]):'Заказы рядом')+'</h2><button data-action="'+(board.restaurant>=0?'food':'venues')+'">'+ico(board.restaurant>=0?'bike':'map')+(board.restaurant>=0?'Все заказы':'Кафе на карте')+'</button></div>'+
     '<p class="hint">Выбери заказ, чтобы сесть на велосипед. Отсчёт времени для чаевых начнётся в кафе.</p>'+cards+
     '<button data-action="equipment" class="shiftLink"><span>За смену · '+board.shift+' зак. · '+cash(board.earned)+'</span><b>Мастерская ›</b></button>';
   }else if(active()){
    const o=state.job;
    content='<div class="orderStatus">'+(working()?'Заказ в сумке':'Получение в кафе')+' · № '+o.number+'</div>'+
     '<div class="tripCard"><h2>'+label(o.dish)+'</h2><div class="hops"><span>'+label(o.name)+' · '+label(o.origin)+'</span><span>'+label(o.address)+'</span></div>'+
     '<div class="offerTop"><span>За доставку</span><strong>'+cash(o.fee)+'</strong></div><div class="offerPay"><span>Чаевые за '+clock(o.seconds).split('.')[0]+'</span><span>+ '+cash(o.bonus)+'</span></div></div>'+
     '<p>Подъедь к зелёной метке, притормози и нажми E или кнопку на экране. Можно спешиться по B.</p>'+
     action('close','Продолжить доставку','bike','','cta go')+routeButton+action('cancelJob','Отменить заказ','close')+moneyNote;
   }
   break
  }
  case 'paid':
   title='<span class="foodTitle">'+ico('food')+'FOODSTER</span>';
   content='<div class="payment"><span>'+ico('check')+' Заказ доставлен</span><strong>+ '+cash(receipt.sum)+'</strong><p>'+label(receipt.name)+' → '+label(receipt.address)+'</p></div>'+
    '<div class="finance"><div><em>Время</em><strong>'+clock(receipt.duration).split('.')[0]+'</strong></div><div><em>Чаевые</em><strong>'+cash(receipt.tip)+'</strong></div><div><em>Баланс</em><strong>'+cash(receipt.balance)+'</strong></div></div>'+
    '<p>За смену доставлено '+receipt.shift+' · '+cash(receipt.earned)+'</p>'+
    action('food','Следующий заказ','food','','cta go')+equipment()+action('close','Свободная поездка','bike')+moneyNote;break;
  case 'equipment':{
   title=foodCaption;
   const shift=profile.shift||0,amount=profile.earned||0;
   content=balance+section('Смена № '+(1+(profile.shifts||0)),
    '<p>Доставлено '+shift+' · Заработано '+cash(amount)+'<br>Из них чаевых '+cash(profile.gratuity||0)+'</p>'+
    (shift?action('endshift','Завершить смену','check'):'')+
    (profile.topShift?'<p>Лучшая смена · '+cash(profile.topShift)+'</p>':''))+
    section('Мастерская',workshop.map(([name,benefit],j)=>{
     const owned=!!(profile.equipment&(1<<j)),locked=owned||profile.cash<fees[j];
     return '<button data-action="kit'+j+'" class="shopItem" '+(locked?'disabled':'')+'><span><b>'+name+'</b><small>'+benefit+'</small></span><strong>'+(owned?ico('check')+' Есть':cash(fees[j]))+'</strong></button>'
    }).join('')+'<p class="hint">Улучшения действуют постоянно и сохраняются в этом браузере. Расчёт в игровых рублях.</p>')+
    action('food','Выбрать заказ','food','','cta go')+action('close','Вернуться в город','bike');break
  }
  case 'buy':{
   title=foodCaption;
   const [name,benefit]=workshop[selectedUpgrade];
   const price=fees[selectedUpgrade];
   content=balance+section(name,'<p>'+benefit+'. После покупки останется '+cash(profile.cash-price)+'.</p>')+
    action('purchase','Купить за '+cash(price),'check','','cta go')+action('equipment','Назад в мастерскую','bike')+moneyNote;break
  }
  case 'endshift':
   title=foodCaption;
   content='<div class="payment"><span>Смена № '+((profile.shifts||0)+1)+'</span><strong>'+cash(profile.earned)+'</strong><p>Доставлено '+profile.shift+' · Чаевые '+cash(profile.gratuity)+'</p></div>'+
     '<p>Баланс, улучшения и общее число доставок сохранятся. Следующий заказ откроет новую смену.</p>'+
     action('confirmshift','Завершить смену','check','','cta go')+action('equipment','Назад','bike');break;
  case 'controls':
   title='Управление';content=section('Город','<p>WASD или стрелки — движение. Тяни мышью или пальцем по городу, чтобы оглянуться. Колесо меняет расстояние до камеры.</p><p>F — сесть или выйти. B — велосипед. Shift — бежать или быстрее крутить педали. Пробел — прыжок или тормоз.</p>')+
    section('За рулём','<p>Нажми C три раза от обычного вида или выбери «Вид из салона» в меню. Потяни мышью или пальцем в сторону, чтобы посмотреть в боковое окно. Ещё одно нажатие C вернёт камеру за машину.</p>')+
    section('На площади','<p>E — покормить голубей, поговорить с прохожим или покрутить молитвенный барабан. Подойди поближе, чтобы увидеть подсказку. С настила у Колонского пруда нажми E, чтобы позвать уток.</p>')+
    section('Поиск','<p>Нажми / и введи название кафе, улицу или номер дома. Стрелками выбери результат и нажми Enter. Отсюда можно проложить маршрут или посмотреть на место сверху.</p>')+
    section('Полёт','<p>J — взлететь или вернуться, O — плавный облёт, E — приземлиться пешком. WASD — полёт, мышь — поворот. Пробел поднимает, Q опускает, Shift ускоряет.</p>')+
    section('Доставка','<p>G — заказы Foodster. Поезжай по зелёным стрелкам. У входа в кафе нажми E, затем повтори у получателя. Даже при опоздании платят за доставку.</p>')+
    section('Быстрые клавиши','<p>M — карта, C — камера, T — время суток, Y — погода и сияние. L — фары, V — звук, H — сигнал, K — фото, I — скрыть или вернуть интерфейс, R — вернуть транспорт, Esc — меню.</p>')+back;break;
  case 'activities':
   title='Задания';
   content=active()?action('food','Продолжить заказ','food')+'<p>Заверши или отмени заказ, чтобы начать другое задание.</p>':
    action('tour','Открыть Элисту','flag',state.visited.length+' / 5')+
    '<p>Посети пять мест. Возле Пагоды выйди из машины и подойди к молитвенному барабану.</p>'+
    action('race','Заезд по Ленина','watch',profile.best?clock(profile.best):'12 ворот')+
    '<p>Проедь все ворота по порядку. Повтори заезд, чтобы улучшить своё время.</p>'+
    (!state.race?action('food','Работать в Foodster','food',cash(profile.cash)):'')+action('free','Свободная поездка','car');
   content+=back;break;
  case 'garage':{
   title='Гараж и графика';
   const seg=(key,arr,k)=>'<div class="seg">'+arr.map((t,i)=>'<button data-action="'+key+i+'" class="'+(k===i?'on':'')+'">'+t+'</button>').join('')+'</div>';
   content=section('Приора · '+paints[profile.paint][0],'<div class="paints">'+paints.map(([n,c],i)=>'<button title="'+n+'" aria-label="'+n+'" style="background:'+c+'" class="'+(profile.paint===i?'on':'')+'" data-action="paint'+i+'">'+(profile.paint===i?ico('check'):'')+'</button>').join('')+'</div>')+
     section('Графика',seg('quality',['Лёгкая','Обычная','Высокая'],profile.quality))+
     section('Время суток',seg('day',dayTimes,profile.day))+
     section('Погода',seg('weather',weatherNames,profile.weather))+
     section('В дороге',action('lights','Фары','light',profile.lights?'Вкл':'Авто')+action('sound','Звук',profile.sound?'sound':'mute',profile.sound?'Вкл':'Выкл'))+(!active()&&!state.race?equipment():'')+
     '<p>Лёгкий режим снижает разрешение и дальность детализации.</p>'+back;break
  }
  case 'tourDone':title='Город открыт';content='<p>Ты посетил все пять мест Элисты.</p>'+action('food','Попробовать доставку','food','','cta go')+action('race','Заезд по Ленина','watch')+resume;break;
  case 'finish':title='Финиш';content='<div class="payment"><strong>'+clock(finished)+'</strong><p>Рекорд · '+clock(profile.best)+'</p></div>'+action('race','Ещё заезд','watch','','cta')+action('close','Свободная поездка','car');break;
  case 'info':title='Элиста 08';
    content='<p>Браузерная игра на Unity 6. Улицы и контуры зданий основаны на открытых геоданных. Фасады, положение входов и часть этажности воссозданы приблизительно.</p>'+
     section('Foodster','<p>Адреса кафе соответствуют открытым справочникам. Заказы, клиенты и тарифы вымышлены. Игра не подключена к сервису доставки.</p>'+
     '<div class="sources">'+cafes.map(c=>'<a href="'+c[5]+'" target="_blank" rel="noopener">'+label(c[0])+' · '+label(c[1])+'</a>').join('')+'</div>')+
     section('Карта и высоты','<p>© <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">Участники OpenStreetMap</a> · <a target="_blank" rel="noopener" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a><br><button data-action="data"><u>Скачать городские данные</u></button></p><p>Copernicus GLO-30 · '+label(attribution)+'</p>')+
     '<p>Дневное небо · <a target="_blank" rel="noopener" href="https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky">Kloofendal 48d</a> · Greg Zaal, Jarod Guest · Poly Haven · <a target="_blank" rel="noopener" href="https://polyhaven.com/license">CC0</a>. Вечернее небо сгенерировано для игры. Полярное сияние — художественный эффект.</p><p>Manrope, Oswald · SIL OFL 1.1. Исходные процедурные модели подготовлены с помощью Blender и Three.js.</p><p><a href="classic/">Лёгкая версия игры</a></p>'+back;break;
 }
 $('pauseTitle').innerHTML=title;$('pauseContents').innerHTML=content;$('pause').scrollTop=0
}
function close(){
 if(modal==='map')resetSearch();
 modal='';$('hud').hidden=false;$('panel').hidden=true;$('pause').hidden=$('atlas').hidden=true;
 release();cmd('resume');view.focus({preventScroll:true});hm=''
}
function pick(i,p=null,focus=true){
 if(focus)resetSearch();
 state.selected=i;point=p;state.spot=i<0&&focus?p:null;
 let pins=state.cafes?state.venues:state.wards?districts:places,t=pins[i],lock=active()||state.race;
 $('tabs').hidden=!!lock;$('destinations').hidden=!!lock;
 Array.from($('tabs').children).forEach((el,k)=>el.classList.toggle('on',(state.cafes?2:+state.wards)===k));
 $('destinations').innerHTML=pins.map((t,j)=>'<button data-action="pick'+j+'" class="dest '+(i===j?'on':'')+'"><i class="'+(!state.wards&&!state.cafes&&state.visited.includes(j)?'visited':'')+'">'+(!state.wards&&!state.cafes&&state.visited.includes(j)?ico('check'):j+1)+'</i>'+label(t.name)+'</button>').join('');
 let q=t||p;
 $('routeActions').innerHTML=active()?'<div class="orderStatus">'+(working()?'Доставка':'Получение')+' · № '+state.job.number+'</div><h2>'+label(state.goal.name)+'</h2><p>'+label(state.goal.address)+' · '+meter(remaining||goalDist)+' по пути</p>'+
  action('close','Продолжить заказ','bike','','cta go')+action('food','Детали заказа','food'):
  state.race?'<p>На карте отмечены оставшиеся ворота заезда.</p>'+action('close','Продолжить','','','cta')+action('free','Выйти из заезда'):
  (state.cafes&&t?
   '<h2>'+label(t.name)+'</h2><p>'+label(t.desc)+' · '+meter(dist(t,state.player))+'</p>'+
   action('ordersHere','Заказы отсюда','food','','cta go')+action('navigate','Проложить маршрут','pin'):
   '<p>'+(q?(t?label(t.desc):'Выбранная точка · '+meter(dist(p,state.player)))+' Высота около '+Math.round(height(q.x,q.z)+datum)+' м.':state.cafes?'Выбери кафе, чтобы посмотреть его заказы или построить маршрут.':'Выбери место или нажми на карту. Для масштаба используй колесо, два пальца или кнопки.')+'</p>'+
   (q?action('navigate','Проложить маршрут','pin','','cta'):'')+(t?action('travel','Переместиться','car'):'')+
   (state.goal?action('free','Убрать маршрут'):'')+(state.cafes?action('food','Заказы рядом','food','','cta go'):action('activities','Все задания','flag')));
 if(!lock&&q){
   if(!t&&p?.center){
     $('routeActions').innerHTML='<h2>'+label(p.name)+'</h2><p>'+meter(dist(state.player,p))+' · Метка на ближайшей улице</p>'+action('navigate','Проложить маршрут','pin','','cta');
   }
   $('routeActions').insertAdjacentHTML('beforeend',action('overlook','Посмотреть сверху','flight'));
 }
 $('destinations').classList.toggle('greenPins',state.cafes);
 if(focus&&t&&innerWidth<=720){
    const box=document.querySelector('.mapbox'),which=$('destinations').children[i];
    $('destinations').scrollLeft=which.offsetLeft-innerWidth*.35;
    box.scrollTop=Math.max(0,box.scrollHeight-box.clientHeight);
 }
 if(focus&&t)map.focus(t,.95);else map.draw()
}

function highlight(){
 const list=$('matches').children;
 for(let j=0;j<list.length;j++)list[j].classList.toggle('on',j===cursor);
 list[cursor]?.scrollIntoView({block:'nearest'});
}
function resetSearch(){
 $('query').value='';$('emptyQuery').hidden=$('matches').hidden=true;
 $('addressBox').classList.remove('looking');
 found=[];cursor=0
}
function locate(n){
 const ref=found[n]?.ref;if(!ref)return;
 resetSearch();$('query').blur();
 state.cafes=ref.kind==='cafe';state.wards=ref.kind==='district';
 if(['cafe','place','district'].includes(ref.kind))pick(ref.id);
 else{
   const waypoint=approach(ref);pick(-1,waypoint);map.focus(ref.item,2.14);
   const area=document.querySelector('.mapbox');area.scrollTop=area.scrollHeight
 }
}
$('query').addEventListener('input',()=>{
 const s=$('query').value.trim();
 if(!s){resetSearch();return}
 cursor=0;found=search(s,state.player);
 $('emptyQuery').hidden=$('matches').hidden=false;
 $('addressBox').classList.add('looking');
 $('matches').innerHTML=found.length?found.map(({ref,distance},n)=>'<button data-action="hit'+n+'">'+
   ico(ref.kind==='cafe'?'food':ref.kind==='house'?'pin':'map')+
   '<span>'+label(ref.title)+'<small>'+label(ref.detail)+' · '+meter(distance)+'</small></span></button>').join(''):
   '<p>Ничего не найдено. Попробуй название улицы без номера дома.</p>';
 if(found.length)highlight()
});
$('query').addEventListener('keydown',e=>{
 e.stopPropagation();
 if(e.key==='Escape'){
   if($('query').value)resetSearch();else close();
   e.preventDefault();return
 }
 if(e.isComposing||!found.length)return;
 if(e.key==='Enter'){e.preventDefault();locate(cursor)}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+found.length)%found.length;highlight()
 }
});
function download(blob,name){
 if(!blob){toast('Не удалось сохранить файл');return}
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function run(a){
 if(!a||!opened)return;
 if(a!=='map'&&a!=='relief')fx.unlock();
 let m=a.match(/^(pick|day|weather|quality|paint|order|kit|hit)(\d+)$/);
 if(m){
   if(m[1]==='hit'){locate(+m[2]);return}
   if(m[1]==='kit'){selectedUpgrade=+m[2];panel('buy');return}
   if(m[1]==='pick'){pick(+m[2]);return}
   if(m[1]==='order'){
     if(Math.abs(state.player.speed||0)>3.54){close();toast('Притормози и открой заказы ещё раз');return}
     cmd('order '+m[2]);return
   }
   cmd(m[1]+' '+m[2]);if(m[1]==='quality')resize();panel('garage');return
 }
 const go=s=>{if(modal)close();cmd(s)};
 switch(a){
   case 'close':close();break;
   case 'fly':case 'orbit':release();go(a);break;
   case 'clean':setClean();break;
   case 'weather':cmd('weather');if(modal==='garage')panel('garage');else toast(weatherNames[profile.weather],['cloud','rain','aurora'][profile.weather],1220);break;
   case 'equipment':case 'endshift':if(!active()&&!state.race)panel(a);break;
   case 'purchase':cmd('upgrade '+selectedUpgrade);panel('equipment');break;
   case 'confirmshift':cmd('shift');panel('equipment');break;
   case 'menu':case 'garage':case 'map':case 'activities':case 'info':case 'controls':panel(a);break;
   case 'food':if(state.race){toast('Сначала заверши заезд');return}cmd('shop');break;
   case 'ordersHere':if(state.cafes&&state.selected>=0)cmd('shop '+state.selected);break;
   case 'cancelJob':go('cancel');break;
   case 'context':cmd('action');break;
   case 'interact':go(state.race?'recover':active()&&ride===0?'bike':'interact');break;
   case 'overlook':{
    const t=state.selected>=0?(state.cafes?state.venues:state.wards?districts:places)[state.selected]:point?.center||point;
    if(t)go('overlook '+t.x+' '+t.z);
    break
   }
   case 'emptyQuery':resetSearch();$('query').focus();break;
   case 'travel':if(state.selected>=0)go((state.wards?'district ':'travel ')+state.selected);break;
   case 'navigate':if(state.selected>=0)go((state.cafes?'venue ':state.wards?'ward ':'place ')+state.selected);else if(point)go('point '+point.x+' '+point.z+(point.name?' '+point.name:''));break;
   case 'free':case 'race':case 'tour':case 'recover':case 'aerial':case 'cockpit':case 'bike':go(a);break;
   case 'camera':case 'horn':case 'day':case 'lights':cmd(a);if(modal==='garage')panel('garage');break;
   case 'sound':profile.sound=!profile.sound;if(!profile.sound)fx.silence();save();if(modal==='garage')panel('garage');break;
   case 'venues':{
    if(modal!=='map')panel('map');
    state.wards=false;state.cafes=true;pick(-1,null,false);
    const xs=state.venues.map(v=>v.x),zs=state.venues.map(v=>v.z);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
    map.focus({x:(left+right)*.5,z:(top+bottom)*.5},Math.min((innerWidth-(innerWidth>720?430:67))/(right-left),innerHeight*(innerWidth>720?.77:.43)/(bottom-top)));
    break
   }
   case 'districts':case 'landmarks':
    state.cafes=false;state.wards=a==='districts';pick(-1,null,false);
    map.focus({x:state.wards?1260:840,z:state.wards?340:500},Math.min((innerWidth-(innerWidth>720?395:42))/(state.wards?5200:3030),innerHeight*(innerWidth>720?.84:.46)/(state.wards?3340:1950)));break;
   case 'zoomIn':map.zoom(1.48);break;
   case 'zoomOut':map.zoom(1/1.48);break;
   case 'focus':map.focus();break;
   case 'relief':
    state.relief=!state.relief;
    if(modal==='map')map.draw();else{panel('map');map.focus(state.player,Math.max(.052,Math.min(innerWidth,innerHeight)/7100))}
    break;
   case 'photo':
    if(modal)close();
    requestAnimationFrame(()=>requestAnimationFrame(()=>view.toBlob(b=>download(b,'Элиста-08.png'),'image/png')));
    break;
   case 'data':download(new Blob([JSON.stringify(raw)],{type:'application/json'}),'elista.json');break
 }
}
function keys(){
 let x=0;for(let key of held)x|=masks[key]||0;
 for(let [b,k] of pressing.values())x|=masks[k]||0;
 if(touch&&ride!==1&&cam!==4&&(x&1))x|=16;
 api.held=x
}
function release(){
 held.clear();drag=null;
 for(let [b] of pressing.values())b.classList.remove('pressed');
 pressing.clear();keys();api.axis.fill(0)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');
 if(b){e.preventDefault();run(b.dataset.action)}
});
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||!opened)return;
 const code=e.code;
 if(code==='Slash'&&!active()&&!state.race){e.preventDefault();if(modal!=='map')panel('map');$('query').focus();return}
 if(code in masks||code in bind)e.preventDefault();
 if(e.repeat)return;
 if(modal){
   if(code==='Escape'||code==='KeyP'||code==='KeyM'&&modal==='map'||code==='KeyG'&&modal==='food')close();
   else if(code==='KeyM')panel('map');
   else if(code==='KeyG')run('food');
   else if(modal==='food'&&!active()&&/Digit[123]/.test(code))run('order'+(+code.at(-1)-1));
   else if(code==='Enter'&&modal==='paid')run('food');
   return
 }
 if(code in masks){fx.unlock();held.add(code);keys()}
 if(bind[code])run(bind[code])
});
addEventListener('keyup',e=>{held.delete(e.code);keys()});
addEventListener('blur',()=>{release();fx.silence()});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 release();fx.silence();if(opened&&!modal)panel('menu')
});
for(let b of document.querySelectorAll('[data-hold]')){
 b.addEventListener('pointerdown',e=>{
  b.setPointerCapture(e.pointerId);pressing.set(e.pointerId,[b,b.dataset.hold]);b.classList.add('pressed');keys();fx.unlock()
 });
 b.addEventListener('lostpointercapture',e=>{pressing.delete(e.pointerId);b.classList.remove('pressed');keys()})
}
view.addEventListener('pointerdown',e=>{
 if(!opened||modal)return;
 fx.unlock();view.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]
});
view.addEventListener('pointermove',e=>{
 if(!drag||drag[0]!==e.pointerId||modal)return;
 api.axis[0]+=e.clientX-drag[1];api.axis[1]+=e.clientY-drag[2];drag[1]=e.clientX;drag[2]=e.clientY
});
view.addEventListener('lostpointercapture',()=>drag=null);
view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('wheel',e=>{e.preventDefault();api.axis[2]+=e.deltaY},{passive:false});
function ratio(){
 const q=profile.quality,limit=[990000,1900000,3150000][q];
 return Math.max(.47,Math.min([1.32,1.43,1.81][q],devicePixelRatio,Math.sqrt(limit/(innerWidth*innerHeight))))
}
function resize(){
 let scale=ratio(),w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
 if(view.width!==w||view.height!==h){view.width=w;view.height=h}
}
window.addEventListener('resize',()=>{resize();if(opened&&modal==='map')map.draw()});
const fail=message=>{
 $('load').hidden=false;$('load').style.opacity=1;
 text('loadtext',message);$('load').classList.add('error')
};
view.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('Браузер освободил память 3D. Обнови страницу или открой лёгкую версию.')});
function boot(){
 const cfg=__PLAYER__;
 const loader=document.createElement('script');loader.src=cfg.loader;
 delete cfg.loader;cfg.matchWebGLToCanvasSize=false;
 cfg.webglContextAttributes={preserveDrawingBuffer:true,powerPreference:'high-performance'};
 cfg.showBanner=(s,type)=>{if(type==='error')fail('Ошибка запуска Unity. Проверь поддержку WebGL 2 или открой лёгкую версию.')};
 resize();
 loader.onerror=()=>fail('Не загрузился движок. Проверь подключение и обнови страницу.');
 loader.onload=async()=>{
  try{
   instance=await createUnityInstance(view,cfg,p=>{
    let n=Math.round(94*p);
    $('loading').style.width=n+'%';text('loadtext',p<.9?'Загружаем Элисту · '+n+'%':'Готовим улицы и транспорт…')
   });
   ready();
  }catch(error){console.error(error);fail('Не удалось запустить Unity Web. Обнови браузер или открой лёгкую версию.')}
 };
 document.head.appendChild(loader)
}
boot()
