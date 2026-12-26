import * as T from 'three';
import {height,grade,datum,attribution} from './terrain.js';
import {guidance,postcard} from './extras.js';
import {places,districts,raceGates,raceStart,spawn,dist,delta,TAU,mix,clamp,route,roadName,nearRoad,penetration,box} from './geo.js';
import {createWorld} from './world.js';
import {life,soundFX} from './ambience.js';
import {depot,orders,deliveryScene,jobAction} from './delivery.js';
import {controls,colors,held} from './play.js';
import {$,ico,label,meter,clock,atlas,radar,speedo} from './maps.js';

const elevation=p=>Math.round(height(p.x,p.z)+datum)+' м';
function boot(){
 const view=$('view'),scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.11,5170);
 const renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 let config={};try{config=JSON.parse(localStorage.getItem('elista-city-08-v1'))||{}}catch{}
 const touch=matchMedia('(pointer:coarse)').matches||innerWidth<=720;
 const state={drive:true,car:{...spawn,speed:0},foot:{x:0,z:0,y:0,yaw:0,v:0,speed:0},touch,
  camera:0,sound:config.sound??true,quality:config.quality??(touch?0:1),time:config.time??0,color:config.color??0,lights:config.time===2,
  job:null,deliveries:Array.isArray(config.deliveries)?config.deliveries:[],total:Math.max(0,parseInt(config.total)||0),relief:false,
  visited:Array.isArray(config.visited)?config.visited.filter(i=>places[i]):[],best:config.best||0,mode:'tour',race:null,path:[],selected:-1,goal:null};
 state.player=state.car;
 function save(){
  let {sound,quality,time,color,visited,best,deliveries,total}=state;
  try{localStorage.setItem('elista-city-08-v1',JSON.stringify({sound,quality,time,color,visited,best,deliveries,total}))}catch{}
 }
 const fx=soundFX(),world=createWorld(scene,renderer),actor=controls(state,scene,camera,fx,toast),people=life(scene),couriers=deliveryScene(scene);
 const map=atlas(state,pick);
 let elapsed=0,frame=0,last=0,announce=0,hudTick=0,routeTick=0,drum=0,lap=0,stop=false,modal='',selectedPoint=null,missingFrames=0,pixelScale=1,fadeIn=true,zoomed=false;
 let pressing=new Map();
 function resolution(){
  let ratio=Math.min(devicePixelRatio,[1,1.4,2][state.quality],Math.sqrt([1150000,2350000,4200000][state.quality]/(innerWidth*innerHeight)));
  renderer.setPixelRatio(ratio*pixelScale);renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();state.touch=matchMedia('(pointer:coarse)').matches||innerWidth<=720
 }
 addEventListener('resize',resolution);resolution();world.level(state.quality);world.lighting(state.time);
 function toast(s,i='check',seconds=2.55){
  $('message').innerHTML=ico(i)+label(s);announce=seconds
 }
 const guide=guidance(scene);
 const target=new T.Group();scene.add(target);
 let mat=new T.MeshBasicMaterial({color:0xffcf21,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}),ring=new T.Mesh(new T.RingGeometry(1.81,2,64),mat);
 ring.rotation.x=-Math.PI*.5;ring.position.y=.036;target.add(ring);
 let rayMaterial=new T.ShaderMaterial({uniforms:{tint:{value:new T.Vector3(1,.79,.035)}},transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.28*(1.-v.y)*(1.-v.y));}'});
 let beacon=new T.Mesh(new T.CylinderGeometry(2.15,2,1.5,48,1,true),rayMaterial);beacon.position.y=.76;target.add(beacon);
 const gate=new T.Group();scene.add(gate);
 for(let side of [-1,1]){
  let s=new T.Mesh(new T.BoxGeometry(.37,5.25,.36),mat);s.position.set(side*7.1,2.62,0);gate.add(s);
  for(let i=0;i<5;i++){
   let stripe=new T.Mesh(new T.BoxGeometry(.4,.26,.4),new T.MeshBasicMaterial({color:0x151f2d}));stripe.position.set(side*7.1,i*.73+.55,0);gate.add(stripe)
  }
 }
 const overhead=new T.Mesh(new T.BoxGeometry(14.55,.25,.34),mat);overhead.position.y=5.18;gate.add(overhead);
 const iconPos=new T.Vector3(),fwd=new T.Vector3(),loc=new T.Vector3();
 function gotoSite(i){
  let p=places[i];state.goal=p?{x:p.at[0],z:p.at[1],name:p.name,site:i}:null;routeTick=0
 }
 function tour(){
  state.mode='tour';state.race=null;state.job=null;state.path=[];
  let next=places.findIndex((p,i)=>!state.visited.includes(i));
  if(next<0){state.mode='free';state.goal=null}
  else gotoSite(next);routeTick=0
 }
 function free(){state.job=null;state.mode='free';state.goal=null;state.race=null;state.path=[];routeTick=0;$('countdown').textContent=''}
 function updateRoute(){
  let p=state.player;
  state.path=state.goal?(state.race?[{x:p.x,z:p.z},state.goal,...raceGates.slice(state.race.i+1)]:route({x:p.x,z:p.z},state.goal,!state.drive)):[];
  routeTick=.66
 }
 let result=null,previous='tour';
 function startJob(id){
  if(!orders[id]||state.job)return;
  previous=state.mode==='tour'?'tour':'free';
  free();
  if(dist(state.player,depot)>90){actor.warp(spawn,true);world.stream(state.player,true)}
  state.job={id,collected:false,t:0};state.mode='delivery';state.goal=depot;
  close();toast(state.drive?'Выйди из Приоры и подойди к курьеру':'Подойди к курьеру за заказом','food',3)
 }
 function endJob(){
  if(previous==='tour')tour();else free()
 }
 function handoff(){
  let j=state.job;
  if(!j){openPanel('food');return}
  if(!j.collected){
   j.collected=true;state.goal=orders[j.id];routeTick=0;
   fx.ping(795,.14,.26);toast('Заказ в сумке · '+state.goal.dish+'\n'+state.goal.name,'food',3.3);setHUD();return
  }
  let o=orders[j.id],lastTime=state.deliveries[j.id]||0;
  let record=!lastTime||j.t<lastTime;
  state.total++;
  if(record)state.deliveries[j.id]=j.t;
  result={...j,stars:j.t<=o.pace?3:j.t<o.pace*1.65?2:1,record};
  save();fx.ping(938,.19,.65);announce=0;$('message').textContent='';
  endJob();openPanel('delivered')
 }
 function foodScreen(){
  const job=state.job,order=orders[job?.id],header='<div class="foodKicker"><i>'+ico('food')+'</i><b>FOODSTER</b><em>Выполнено · '+state.total+'</em></div>';
  if(job)return header+section(order.dish+' · '+order.name,
   '<p>'+(job.collected?'Время в пути — '+clock(job.t)+'. '+order.detail+' Подойди к клиенту пешком и передай заказ.':'Забери термосумку у курьера на площади Ленина. Таймер включится при получении.')+'</p>'+
   action('close','Продолжить заказ','food','','row green')+action('map','Карта маршрута','map')+action('cancelJob','Отменить заказ','close'));
  let guide=state.touch?'Для передачи коснись кнопки на экране.':'Нажми E для получения и передачи заказа.';
  return header+'<p>Забери еду у курьера на площади Ленина и доставь клиенту пешком или на Приоре. '+guide+'</p>'+
   orders.map((o,i)=>'<button class="offer" data-action="order'+i+'"><span>'+o.dish+'<i>≈ '+meter(o.distance)+'  →</i></span><small>'+o.name+'<em>'+(state.deliveries[i]?'Лучшее · '+clock(state.deliveries[i]):'')+'</em></small></button>').join('')+
   (dist(state.player,depot)>90?'<p>При выборе заказа ты вернёшься на площадь.</p>':'')+
   '<footer>Все заказы и клиенты вымышлены. Это игровой режим без подключения к сервису.</footer>'
 }
 function beginRace(){
  free();close();actor.warp(raceStart);state.race={t:-3.1,i:0};state.mode='race';state.goal=raceGates[0];announce=0;$('message').textContent='';routeTick=0;
  world.stream(state.player,true);setHUD()
 }
 function recover(){
  if(!state.race){actor.recover();world.stream(state.player,true);setHUD();return}
  let i=state.race.i,a=i?raceGates[i-1]:raceStart,b=raceGates[i];
  actor.warp({x:a.x,z:a.z,yaw:Math.atan2(a.x-b.x,a.z-b.z)});
  if(state.race.t>0){state.race.t+=3;toast('Возврат к воротам  +3 с','watch')}
  routeTick=0
 }
 function raceTick(dt){
  let r=state.race;
  let old=Math.ceil(-r.t);r.t+=dt;
  if(old!==Math.ceil(-r.t)&&r.t<.1)fx.ping(r.t<0?540:930,.16,.29);
  $('countdown').textContent=r.t<0?Math.min(3,Math.ceil(-r.t)):r.t<.72?'СТАРТ':'';
  if(r.t<0)return;
  if(dist(state.player,state.goal)<9.2){
   r.i++;routeTick=0;fx.ping(780,.15,.37);
   if(r.i===raceGates.length){
    let best=!state.best||r.t<state.best;if(best)state.best=r.t;
    save();lap=r.t;free();openPanel('finish');return
   }
   state.goal=raceGates[r.i]
  }
 }
 function advance(dt){
  let p=state.player,g=state.goal;
  if(state.race)raceTick(dt);
  else if(state.job){if(state.job.collected)state.job.t+=dt}
  else if(g){
   let i=g.site,place=places[i];
   if((place&&dist(place,p)<place.range)||dist(p,g)<(place?3.5:6.5)){
    let newPlace=place&&!state.visited.includes(i);
    if(newPlace){state.visited.push(i);save()}
    fx.ping(805,.17,.45);
    if(state.mode==='tour'){tour()}else free();
    if(newPlace&&state.visited.length===places.length){free();openPanel('completed')}
    else toast(place?(newPlace?'Открыто · ':'На месте · ')+place.name:'Точка маршрута достигнута',place?'flag':'pin',3)
   }
  }
  if(drum>0){
   world.marks[0].userData.drum.rotation.y-=Math.min(1,drum)*dt*2.35;drum-=dt
  }
  if((routeTick-=dt)<=0)updateRoute();
  if(state.path.length>0){state.path[0].x=p.x;state.path[0].z=p.z}
 }
 function canPray(){return !state.job&&!state.drive&&dist(state.foot,places[0])<15.2}
 function context(){
  if(!state.drive&&jobAction(state)){handoff();return}
  if(canPray()){
   drum=5;fx.ping(487,.18,2.6);toast('Молитвенный барабан вращается','lotus');return
  }
  actor.interact();routeTick=0;setHUD()
 }
 function syncButtons(){
  $('day').innerHTML=ico(state.time===2?'moon':'sun')+['14:30','19:18','22:45'][state.time];
  $('sound').innerHTML=ico(state.sound?'sound':'mute');
  $('sound').title=(state.sound?'Выключить':'Включить')+' звук  ·  V';
  $('beam').classList.toggle('active',state.lights);
 }
 function hotkey(a,key,name){
  return '<button data-action="'+a+'"><kbd>'+key+'</kbd>'+name+'</button>'
 }
 function setHUD(){
  let d=state.drive;
  const job=state.job;
  if(job&&!job.collected&&!d&&$('message').textContent.startsWith('Выйди из Приоры')){$('message').textContent='';announce=0}
  $('hud').classList.toggle('working',!!job);$('food').hidden=!!state.race;
  $('food').querySelector('span').textContent=job?orders[job.id].dish:'Заказы';
  $('pin').innerHTML=ico(job?'food':'flag');mat.color.setHex(job?0x36eb87:0xffcf21);rayMaterial.uniforms.tint.value.set(...(job?[.16,.94,.46]:[1,.79,.035]));
  $('cluster').hidden=!d;$('footmode').hidden=d;
  $('actions').innerHTML='<button data-action="controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>'+(d?'Ехать':'Идти')+'</button>'+
   (state.race?hotkey('recover','R','На трассу'):hotkey('interact','F',d?'Выйти':'Сесть'))+
   (d?hotkey('camera','C','Камера'):hotkey('controls','Shift','Бег'))+
   hotkey('map','M','Карта')+hotkey('menu','Esc','Меню');
  $('touchF').textContent=state.race?'На трассу':d?'Выйти':'В машину';$('touchJump').textContent=d?'Ручник':'Прыжок';
  syncButtons();hudTick=0
 }
 function updateHUD(){
  let p=state.player,c=state.car,g=state.goal,r=state.race,n=state.visited.length;
  let title='',main='',icon='',count='',sub='',num=0;
  if(r){
   title='Заезд по Ленина';main=clock(Math.max(0,r.t));sub='Ворота · '+meter(dist(p,g));icon='watch';num=raceGates.length;n=r.i;count=n+' / '+num
  }else if(state.job){
   const j=state.job;
   title=j.collected?'Foodster · В пути':'Foodster · Получение';
   main=g.name;icon='food';count=j.collected?clock(j.t):'';num=2;n=j.collected?1:0;sub=meter(dist(p,g))
  }else if(state.mode==='tour'){
   title='Открыть Элисту';main=g.name;icon='flag';count=n+' / 5';num=5;sub=meter(dist(p,g))
  }else if(g){
   title='Маршрут';main=g.name;sub=meter(dist(p,g));icon='pin'
  }else{
   title='Свободный режим';main='Выбрать маршрут';sub='Карта';icon='map'
  }
  $('objtitle').textContent=title;$('objicon').innerHTML=ico(icon);$('place').textContent=main;$('count').textContent=count;$('distance').textContent=sub;
  $('progress').innerHTML=Array.from({length:num},(_,i)=>'<i'+(i<n?' class="done"':'')+'></i>').join('');
  let slope=Math.round(grade(p.x,p.z,p.yaw,5)*100);
  $('altitude').innerHTML=ico('hill')+elevation(p)+(state.drive&&Math.abs(slope)>=3&&innerWidth>880?'<small>'+(slope>0?'↗ ':'↘ ')+Math.abs(slope)+'%</small>':'');
  $('street').innerHTML=ico('pin')+label(roadName(p));
  if(state.drive){
   let v=c.speed*3.6;
   speedo(v);$('gear').textContent=v<-.55?'R':v<.55?'N':'D'+Math.min(5,Math.floor(v/34.56)+1);
   $('brake').classList.toggle('active',actor.brake)
  }else{
   $('footmode').innerHTML=ico('car')+'Приора · '+meter(dist(p,c))
  }
  const task=jobAction(state);
  $('context').innerHTML=task?'<kbd>'+(state.drive?'F':'E')+'</kbd>'+task:canPray()?'<kbd>E</kbd>Крутить барабан':!state.drive&&dist(p,c)<4.4?'<kbd>F</kbd>Сесть в Приору':'';
  radar(state,actor.yaw)
 }
 function updateMarker(){
  guide.update(state);
  let p=state.player,g=state.goal;
  target.visible=!!g&&!state.race;gate.visible=!!state.race;
  if(!g){$('tag').hidden=true;return}
  if(state.race){
   gate.position.set(g.x,height(g.x,g.z),g.z);gate.rotation.y=g.yaw;
  }else target.position.set(g.x,height(g.x,g.z),g.z);
  let d=dist(g,p);
  iconPos.set(g.x,height(g.x,g.z)+(state.race?6.6:2.6)+Math.min(13,d*.028)+Math.sin(elapsed*2.14)*.09,g.z);
  let behind=loc.copy(iconPos).sub(camera.position).dot(camera.getWorldDirection(fwd))<=0;iconPos.project(camera);
  let vis=!behind&&Math.abs(iconPos.x)<.926&&iconPos.y<.74&&iconPos.y>-.6;
  if((1+iconPos.x)*innerWidth*.5<(innerWidth>720?350:259)&&(1-iconPos.y)*innerHeight*.5<(innerHeight<540?180:260))vis=false;
  $('tag').hidden=!vis||d<(state.job?3.7:5);
  if(vis){
   $('tag').style.left=((1+iconPos.x)*50)+'%';$('tag').style.top=((1-iconPos.y)*50)+'%';$('meters').textContent=meter(d)
  }
 }
 function chooseTime(n){state.time=n;state.lights=n===2;world.lighting(n);syncButtons();save()}
 function release(){
  held.clear();pressing.clear();actor.pointerEnd();
  document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
 }
 function close(){
  release();stop=false;modal='';$('hud').hidden=false;$('panel').hidden=true;$('pause').hidden=$('atlas').hidden=true;
  $('countdown').textContent='';routeTick=0;setHUD();last=performance.now()
 }
 const action=(a,text,i='',sub='',kind='row')=>'<button class="'+kind+'" data-action="'+a+'">'+(i?ico(i):'')+text+(sub?'<small>'+sub+'</small>':'')+'</button>';
 const section=(name,content)=>'<div class="section"><h2>'+name+'</h2>'+content+'</div>';
 function openPanel(id){
  release();stop=true;modal=id;fx.silence();$('hud').hidden=true;$('panel').hidden=false;$('atlas').hidden=id!=='map';$('pause').hidden=id==='map';
  if(id==='map'){
   state.wards=state.goal?.ward!==undefined;
   if(!state.path.length&&state.goal)updateRoute();pick(state.goal?.site??state.goal?.ward??-1,state.goal?.site===undefined&&state.goal?.ward===undefined?state.goal:null,false);
   let p=state.player,q=state.goal||p,mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2};
   map.focus(mid,Math.min(innerWidth<680?.62:1.04,(Math.max(260,innerWidth-430)*.78)/(Math.abs(p.x-q.x)+50),(innerHeight*.46)/(Math.abs(p.z-q.z)+70)));return
  }
  let title='Пауза',html='',back=action('menu','Назад в меню'),resume=action('close','Продолжить','','','cta');
  switch(id){
   case 'menu':
    html=resume+action('map','Карта города','map','M')+action('activities','Задания','flag',state.visited.length+' / 5')+
     (state.race?'':action('food',state.job?'Мой заказ Foodster':'Заказы Foodster','food','G'))+
     action('garage','Гараж и настройки','car')+action('controls','Управление','foot')+action('aerial',state.camera===3?'Камера за спиной':'Панорама города','hill','B')+action('photo','Сохранить открытку','camera','K')+
     action('recover',state.race?'Вернуться на трассу':'Вернуть машину','focus','R')+
     (state.race?action('free','Выйти из заезда','close'):'')+
     '<footer>Геоданные © <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL<br>Элиста 08 · <button data-action="info">Об игре и лицензии</button></footer>';break;
   case 'controls':
    title='Управление';
    html='<div class="controls">'+[
     ['W A S D','Ехать или идти. Стрелки тоже работают'],['F','Сесть в Приору или выйти после остановки'],['Shift','Ускорить бег'],['Пробел','Ручник или прыжок'],['Мышь','Зажми и тяни для обзора. Колесо меняет расстояние'],['C','Сменить камеру'],['B','Включить панораму города'],['K','Сохранить кадр без интерфейса в PNG'],['G','Выбрать заказ Foodster'],['E','Забрать или передать заказ, повернуть барабан у Пагоды'],['H / L','Клаксон и фары'],['M','Карта и выбор цели'],['R','Вернуть машину на дорогу'],['T / V','Время суток и звук'],['Esc','Меню и пауза']
    ].map(a=>'<kbd>'+a[0]+'</kbd><span>'+a[1]+'</span>').join('')+'</div>'+section('Сенсорный экран','<p>Удерживай стрелки для движения, веди пальцем по городу для обзора. Пешком персонаж бежит автоматически.</p>')+resume+back;break;
   case 'activities':
    title='Задания';
    html='<h2>Открыть Элисту · '+state.visited.length+' / 5</h2><p>Доберись до пяти достопримечательностей за рулём или пешком. Жёлтый флажок показывает следующую цель.</p>'+
      action('tour',state.visited.length===5?'Пройти заново':'Продолжить маршрут','flag')+
      section('Смена в Foodster',action('food',state.job?'Мой заказ':'Выбрать заказ','food',state.total+' выполнено','row green'))+
      section('Заезд по Ленина','<p>Проедь через все 12 ворот на время. Возврат на трассу добавляет 3 секунды.'+(state.best?' Личный рекорд — '+clock(state.best)+'.':'')+'</p>'+action('race','Начать заезд','watch','2,2 км','cta'))+
      section('Без задания',action('free','Свободный режим','map'))+back;break;
   case 'food':title=state.job?'Мой заказ':'Заказы';html=foodScreen()+(state.job?'':resume);break;
   case 'delivered':{
    title='Заказ доставлен!';
    let {id,stars,t,record}=result;
    html='<div class="foodKicker"><i>'+ico('food')+'</i><b>FOODSTER</b><em>'+('★'.repeat(stars)+'☆'.repeat(3-stars))+'</em></div>'+
     section(orders[id].name,'<p>'+orders[id].dish+' · '+clock(t)+(record?' · Новый рекорд!':' · Лучшее время — '+clock(state.deliveries[id]))+'</p><p>Для трёх звёзд доставь заказ за '+clock(orders[id].pace)+'. Всего доставок — '+state.total+'.</p>')+
     action('food','Ещё заказ','food','','row green')+resume;break
   }
   case 'garage':{
    title='Гараж и настройки';
    const seg=(names,a,n)=>'<div class="seg">'+names.map((l,i)=>'<button data-action="'+a+i+'" class="'+(n===i?'on':'')+'">'+l+'</button>').join('')+'</div>';
    html='<h2>Цвет Приоры · '+colors[state.color][0]+'</h2><div class="paints">'+colors.map(([name,color],i)=>'<button data-action="color'+i+'" title="'+name+'" aria-label="'+name+'" class="'+(state.color===i?'on':'')+'" style="background:'+color+'"></button>').join('')+'</div>'+
     section('Время суток',seg(['День','Закат','Ночь'],'time',state.time))+section('Графика',seg(['Лёгкая','Обычная','Высокая'],'quality',state.quality))+
     action('sound',state.sound?'Звук включён':'Звук выключен',state.sound?'sound':'mute','V')+action('lights',state.lights?'Фары включены':'Фары выключены','light','L')+
     resume+back;break
   }
   case 'info':title='Элиста 08';html='<p>Границы зданий и сеть дорог взяты из OpenStreetMap. Это художественная версия города. Этажность части домов оценочная. Фасады, деревья, курьеры Foodster и заказы стилизованы. Игровая карта не предназначена для навигации.</p>'+
    section('Рельеф','<p>Обработанные данные <a target="_blank" rel="noopener" href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">Copernicus DEM GLO-30</a> сглажены для дорог. Вокруг ключевых объектов сделаны ровные площадки. Все высоты приблизительны.</p><p lang="en">'+label(attribution)+'</p>')+
    section('Источники','<p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Участники OpenStreetMap</a>, данные доступны по <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>. <button data-action="data"><u>Скачать данные города</u></button></p><p>Three.js · MIT<br>Manrope и Oswald · SIL OFL 1.1</p>')+back;break;
   case 'completed':title='Элиста открыта!';html='<p>Ты посетил все пять мест. Продолжай исследовать город или проверь, за сколько сможешь проехать по улице Ленина.</p>'+resume+action('race','Заезд по Ленина','watch');break;
   case 'finish':title='Финиш!';html='<h2>12 ворот · '+clock(lap)+'</h2><p>Личный рекорд — '+clock(state.best)+'.</p>'+action('race','Повторить заезд','watch')+resume;break
  }
  $('pauseTitle').textContent=title;$('pauseContents').innerHTML=html;$('pause').scrollTop=0
 }
 function pick(i,point=null,focus=true){
  state.selected=i;selectedPoint=point;
  let wards=state.wards,pins=wards?districts:places;
  $('tabs').hidden=!!(state.job||state.race);$('tabs').children[0].classList.toggle('on',!wards);$('tabs').children[1].classList.toggle('on',wards);
  $('destinations').hidden=!!(state.job||state.race);
  $('destinations').innerHTML=pins.map((p,j)=>'<button data-action="pick'+j+'" class="dest '+(i===j?'on':'')+'"><i class="'+(!wards&&state.visited.includes(j)?'visited':'')+'">'+(!wards&&state.visited.includes(j)?ico('check'):j+1)+'</i>'+p.name+'</button>').join('');
  let p=pins[i];
  const order=state.job?orders[state.job.id]:null;
  $('routeActions').innerHTML=order?'<h2>Foodster · '+order.dish+'</h2><p>'+state.goal.name+' · '+meter(dist(state.player,state.goal))+'<br>'+(state.job.collected?order.detail:'Подойди к курьеру на площади Ленина.')+'</p>'+action('close','Продолжить заказ','food','','row green')+action('food','Детали заказа')+action('cancelJob','Отменить заказ'):state.race?'<p>Идёт заезд. На карте отмечены оставшиеся ворота.</p>'+action('close','Продолжить заезд','','','cta')+action('free','Выйти из заезда'):
   '<p>'+(p?p.desc+' Высота около '+elevation(p)+'.':point?'Выбранная точка · '+meter(dist(point,state.player))+'<br>Высота около '+elevation(point)+' над уровнем моря':'Выбери место из списка или нажми на карту. Масштаб меняется колесом мыши и кнопками.')+'</p>'+
   (wards&&p?action('travel','Переместиться','car','','cta')+action('navigate','Проложить маршрут','pin'):(p||point?action('navigate','Проложить маршрут','pin','','cta'):'')+(p?action('travel','Переместиться','car'):''))+
   (state.goal?action('free','Убрать маршрут'):'')+action('activities','Все задания','flag');
  if(focus&&p)map.focus(p,.95);else map.draw()
 }

 function run(a){
  if(!a)return;
  if(a!=='map')fx.unlock();
  if(/^(color|quality|time|pick)\d+$/.test(a)){
   let n=+a.at(-1);
   if(a.startsWith('pick')){pick(n);return}
   if(a.startsWith('color')){state.color=n;actor.paint()}
   if(a.startsWith('quality')){state.quality=n;pixelScale=1;world.level(n);resolution()}
   if(a.startsWith('time'))chooseTime(n);
   save();openPanel('garage');return
  }
  switch(a){
   case 'close':close();break;
   case 'food':if(state.race&&!stop){toast('Заверши заезд, чтобы принять заказ');return}openPanel('food');break;
   case 'order0':case 'order1':case 'order2':case 'order3':startJob(+a.at(-1));break;
   case 'cancelJob':endJob();close();toast('Заказ отменён','food');break;
   case 'relief':
    state.relief=modal==='map'?!state.relief:true;
    if(modal==='map')map.draw();else{openPanel('map');map.focus(state.player,Math.max(.052,Math.min(innerWidth,innerHeight)/7100))}
    break;
   case 'menu':case 'garage':case 'activities':case 'controls':case 'info':case 'map':openPanel(a);break;
   case 'free':free();close();toast('Свободный режим','map');break;
   case 'tour':
    if(state.visited.length===places.length){state.visited=[];save()}
    tour();close();break;
   case 'race':beginRace();break;
   case 'day':chooseTime((state.time+1)%3);break;
   case 'sound':state.sound=!state.sound;syncButtons();save();if(stop)openPanel('garage');break;
   case 'lights':state.lights=!state.lights;syncButtons();if(stop)openPanel('garage');break;
   case 'interact':if(state.race&&state.touch)recover();else actor.interact();routeTick=0;setHUD();break;
   case 'context':context();break;
   case 'camera':actor.changeCamera();break;
   case 'aerial':if(stop)close();actor.changeCamera(true);break;
   case 'horn':if(state.drive&&state.sound)fx.horn();break;
   case 'recover':if(stop)close();recover();break;
   case 'districts':case 'landmarks':
    state.wards=a==='districts';pick(-1,null,false);$('destinations').scrollLeft=0;
    map.focus({x:state.wards?1260:840,z:state.wards?340:500},Math.min((innerWidth-(innerWidth>720?395:42))/(state.wards?5200:3030),innerHeight*(innerWidth>720?.84:.46)/(state.wards?3340:1950)));break;
   case 'zoomIn':map.zoom(1.48);break;
   case 'zoomOut':map.zoom(1/1.48);break;
   case 'focus':map.focus();break;
   case 'navigate':{
    if(state.race||state.job)return;
    let i=state.selected;
    free();state.mode='waypoint';
    if(i>=0&&state.wards){
     let p=districts[i];state.goal={x:p.x,z:p.z,name:p.name,ward:i}
    }else if(i>=0)gotoSite(i);
    else{
     let p=selectedPoint;
     if(!p){close();return}
     if(penetration(p.x,p.z,.7)){
      let s=nearRoad(p.x,p.z,true,170);
      if(s)p={x:s.x,z:s.z}
     }
     state.goal={x:p.x,z:p.z,name:'Моя метка'}
    }
    close();break
   }
   case 'travel':{
    if(state.race||state.job)return;
    let i=state.selected;
    if(state.wards){
     let p=districts[i];actor.warp(p);free();world.stream(state.player,true);close();toast(p.name+' · '+elevation(p),'hill');return
    }
    let [x,z,yaw]=places[i].start;
    actor.warp({x,z,yaw},true,i);announce=0;state.mode='waypoint';gotoSite(i);world.stream(state.player,true);close();break
   }
   case 'photo':
    if(stop)close();
    postcard(renderer,scene,camera,state.player,[gate,target,guide.arrows]);toast('Открытка · PNG','camera');break;
   case 'data':{
    let url=URL.createObjectURL(new Blob([JSON.stringify(cityData)],{type:'application/json'})),link=document.createElement('a');
    link.href=url;link.download='elista-osm-odbl.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break
   }
  }
 }
 document.addEventListener('click',e=>{
  let b=e.target.closest('button[data-action]');
  if(b){run(b.dataset.action);b.blur()}
  else if(e.target===$('panel'))close()
 });
 const keyMap={KeyB:'aerial',KeyG:'food',KeyC:'camera',KeyK:'photo',KeyH:'horn',KeyV:'sound',KeyT:'day',KeyF:'interact',KeyE:'context',KeyL:'lights',KeyR:'recover',KeyM:'map',KeyP:'menu',Escape:'menu'};
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  let k=e.code;if(k==='Space'&&document.activeElement?.tagName==='BUTTON')return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k))e.preventDefault();
  if(e.repeat)return;
  if(stop){
   if(k==='Escape'||k==='KeyP'||(k==='KeyM'&&modal==='map')||(k==='KeyG'&&modal==='food'))close();
   else if(k==='KeyM')openPanel('map');return
  }
  if(k!=='KeyM')fx.unlock();held.add(k);
  if(k==='Space')actor.jump();
  if(keyMap[k])run(keyMap[k])
 });
 addEventListener('keyup',e=>held.delete(e.code));
 addEventListener('blur',()=>{release();fx.silence()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){release();fx.silence();if(state.race||state.job?.collected)openPanel('menu')}
  last=performance.now()
 });
 view.onpointerdown=e=>{fx.unlock();actor.pointerStart(e)};
 view.onpointermove=actor.pointerMove;view.onpointerup=view.onpointercancel=actor.pointerEnd;
 view.onwheel=e=>{e.preventDefault();actor.zoom(e.deltaY)};view.oncontextmenu=e=>e.preventDefault();
 for(let b of document.querySelectorAll('[data-hold]')){
  let k=b.dataset.hold;
  b.addEventListener('pointerdown',e=>{
   b.setPointerCapture(e.pointerId);pressing.set(e.pointerId,k);b.classList.add('pressed');held.add(k);fx.unlock();
   if(k==='Space')actor.jump()
  });
  b.addEventListener('lostpointercapture',e=>{
   pressing.delete(e.pointerId);if(![...pressing.values()].includes(k)){held.delete(k);b.classList.remove('pressed')}
  })
 }
 tour();setHUD();world.stream(state.player,true);updateRoute();advance(0);
 function tick(dt){
  elapsed+=dt;frame++;actor.update(dt,state.race&&state.race.t<0);advance(dt);
  if(stop)return;
  world.update(state.player,camera,elapsed);people.update(dt,state.player,state.race,state.quality);couriers(dt,state,elapsed);
  if((hudTick-=dt)<=0){hudTick=.059;updateHUD()}
  if((announce-=dt)<=0&&$('message').textContent)$('message').textContent='';
  updateMarker();renderer.render(scene,camera)
 }
 function loop(now){
  let t=(now-last)/1000;
  if(!stop && frame>3 && t<(held.size||state.race||Math.abs(state.player.speed)>.15?.009:.015)){requestAnimationFrame(loop);return}
  last=now;
  if(!stop&&!document.hidden){
   if(frame>50&&t>.043&&held.size>0)missingFrames++;else missingFrames=Math.max(0,missingFrames-.29);
   if(missingFrames>25&&pixelScale>.72){pixelScale-=.15;resolution();missingFrames=0}
   tick(clamp(t,.001,.083));
   if(fadeIn){fadeIn=false;$('load').style.opacity=0;setTimeout(()=>$('load').hidden=true,380)}
  }
  requestAnimationFrame(loop)
 }
 view.addEventListener('webglcontextlost',e=>{e.preventDefault();$('load').hidden=false;$('load').style.opacity=1;$('loadtext').textContent='Восстанавливаем графику…'});
 view.addEventListener('webglcontextrestored',()=>location.reload());
 if(__TEST__)window.qa={height,datum,penetration,nearRoad,state,run,actor,scene,renderer,world,camera,held,tick,openPanel,close,pick,advance,updateHUD};
 last=performance.now();requestAnimationFrame(loop)
}
import cityData from './elista.json';
try{boot()}catch(err){
 console.error(err);
 $('loadtext').textContent='Не удалось запустить 3D. Включи аппаратное ускорение и WebGL 2 в браузере или открой игру в последней версии Chrome, Edge или Firefox.'
}
