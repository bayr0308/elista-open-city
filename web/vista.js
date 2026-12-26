import {$,ico,label} from '../src/maps.js';

export const weatherNames=['Ясно','После дождя','Сияние'];
const dial=(a,icon,name,hint,on=false)=>'<button data-action="'+a+'" class="'+(on?'selected':'')+'" title="'+name+' · '+hint+'">'+ico(icon)+'<span>'+name+'</span><kbd>'+hint+'</kbd></button>';
const hint=(key,name,a='controls')=>'<button data-action="'+a+'"><kbd>'+key+'</kbd>'+name+'</button>';
const mark=$('bystander');
let lastLine='',orbit=false,clean=false;
export function talk(line){
 if(!line){mark.hidden=true;return}
 const [x,y,words]=JSON.parse(line);
 if(words!==lastLine){mark.textContent=words;lastLine=words}
 mark.style.left=x+'%';mark.style.top=y+'%';mark.hidden=false
}
export function cameraState(s){
 orbit=s==='orbit';
 if(!s){mark.hidden=true;setClean(false)}
}
export function setClean(value=!clean){
 clean=value;
 $('hud').classList.toggle('clean',clean);
 $('recoverHud').hidden=!clean
}
export function daylight(profile){
 const q=profile.weather||0;
 $('weather').innerHTML=ico(q===2?'aurora':q===1?'rain':'cloud')+'<span>'+weatherNames[q]+'</span>';
 $('weather').title=weatherNames[q]+' · Сменить погоду · Y';
}
export function sceneUI(ride,flying,locked,race,job){
 const hud=$('hud'),bar=$('modes');
 hud.classList.toggle('flight',flying);
 hud.classList.toggle('walking',!flying&&ride===0);
 hud.classList.toggle('driving',!flying&&ride===1);
 hud.classList.toggle('racing',!!race);
 const atMap=dial('map','map','Карта','M');
 const orbitButton=dial('orbit','orbit',orbit?'Стоп':'Облёт','O',orbit);
 let view=dial('camera','focus','Камера','C');
 if(flying){
  bar.innerHTML=dial('fly','back','Назад','J')+dial('context','foot','Приземлиться','E')+orbitButton+atMap;
  $('actions').innerHTML=hint('WASD','Движение')+hint('Пробел','Выше')+hint('Q','Ниже')+hint('Shift','Быстрее')+hint('I','Скрыть интерфейс','clean');
 }else{
  bar.innerHTML=(race?dial('recover','flag','На трассу','R'):dial('interact',ride===0?job?'bike':'car':'foot',ride===0?job?'В седло':'Сесть':'Пешком','F'))+
   (ride!==2&&!race?dial('bike','bike','Велосипед','B'):'')+(!locked?dial('fly','flight','Полёт','J')+orbitButton:view)+atMap;
  $('actions').innerHTML=hint('WASD',ride?'Ехать':'Идти')+hint('Пробел',ride===1?'Ручник':ride===2?'Тормоз':'Прыжок')+
    (ride!==1?hint('Shift','Быстрее'):'')+hint('C','Камера','camera')+hint('I','Скрыть интерфейс','clean')+hint('Esc','Меню','menu');
 }
 $('touchF').hidden=flying;
 $('touchJump').textContent=flying?'Выше':ride===1?'Ручник':ride===2?'Тормоз':'Прыжок';
 $('down').hidden=!flying;
 $('land').hidden=!flying;
 $('cycle').hidden=flying||race;
 $('food').hidden=flying||race;
 $('cluster').hidden=flying||ride!==1;
 $('footmode').hidden=!flying&&ride===1;
 $('flightToggle').hidden=locked;
 $('flightToggle').title=flying?'Вернуться':'Свободный полёт';
 $('flightToggle').innerHTML=ico(flying?'back':'flight');
 $('shot').title='Сохранить кадр без интерфейса · K';
}
export function caption(name){
 const plate=$('street');
 plate.innerHTML=label(name);
 plate.title=name;
 const note=name==='Площадь Ленина'?'Элиста · Центр':name==='Элиста'?'Республика Калмыкия':'Элиста · Калмыкия';
 $('districtName').textContent=note
}
