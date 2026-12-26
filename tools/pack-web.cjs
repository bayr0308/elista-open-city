// Keep a self-contained, GPU-light version under /classic/ and publish the
// Web player at the original GitHub Pages URL. Only relative URLs are used.
const esbuild=require('esbuild'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {fonts,licenses}=require('../build.cjs');
const root=path.resolve(__dirname,'..'),dev=process.argv.includes('--preview');
const build=path.join(root,'Unity/Builds/'+(dev?'Preview':'Web')+'/Build');
const out=path.resolve(root,dev?'../web-preview':'docs');
if(!fs.existsSync(build))throw Error('Build the player from the Elista menu in Unity first.');
const list=fs.readdirSync(build);
const get=s=>fs.readFileSync(path.join(root,s),'utf8');
fs.mkdirSync(path.join(out,'Build'),{recursive:true});
const asset=(needle,key)=>{
 const file=list.find(n=>n.includes(needle));
 if(!file)throw Error('Missing built file '+needle);
 const bytes=fs.readFileSync(path.join(build,file));
 const leaf=key+file.slice(file.indexOf(needle));
 const stamp=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,12);
 fs.writeFileSync(path.join(out,'Build',leaf),bytes);
 console.log(leaf,bytes.length);
 return 'Build/'+leaf+'?v='+stamp;
};
const config={dataUrl:asset('.data','Elista'),frameworkUrl:asset('.framework.js','Elista'),codeUrl:asset('.wasm','Elista'),
  streamingAssetsUrl:'StreamingAssets',companyName:'Elista Open City',productName:'Элиста 08',productVersion:'2.1.0',loader:asset('.loader.js','Elista')};
const code=esbuild.buildSync({entryPoints:[path.join(root,'web/main.js')],target:'es2020',bundle:true,format:'iife',minify:!dev,
  define:{__PLAYER__:JSON.stringify(config)},legalComments:'inline',write:false}).outputFiles[0].text;
const html=get('src/page.html').replace('/*STYLE*/',()=>fonts+get('src/style.css')+get('web/city.css')+get('web/vista.css'))
 .replace('</defs>','<symbol id="i-bike" viewBox="0 0 24 24"><circle cx="5" cy="16" r="4"/><circle cx="19" cy="16" r="4"/><path d="M5 16l4-8 5 8H5m9 0 3-8H9m-2-2h4m8 10-3-12h-3"/></symbol></defs>')
 .replace('</defs>','<symbol id="i-flight" viewBox="0 0 24 24"><path d="M2.5 9.7 21 3l-6.8 18.3-3.1-7.9-8.6-3.7Zm9 3.2L20 4"/></symbol>'+
 '<symbol id="i-orbit" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="11" ry="5.9" transform="rotate(-32 12 12)"/><circle cx="9.5" cy="6.8" r="1.6" fill="currentColor"/></symbol>'+
 '<symbol id="i-back" viewBox="0 0 24 24"><path d="M4 10h10a6 6 0 1 1 0 12h-2M9.5 4 3 10l6.5 6"/></symbol>'+
 '<symbol id="i-cloud" viewBox="0 0 24 24"><path d="M6 20a4 4 0 1 1 0-8 6 6 0 1 1 12 0 4 4 0 1 1 0 8Z"/><path d="M2 5h1M6 2v1M6 9a3 3 0 1 1 4-3"/></symbol>'+
 '<symbol id="i-rain" viewBox="0 0 24 24"><path d="M4 15a4 4 0 1 1 1-8 6 6 0 1 1 12-1 5 5 0 0 1 3 9M9 13l-2 4m7-4-4 8m7-3-1 3"/></symbol>'+
 '<symbol id="i-aurora" viewBox="0 0 24 24"><path d="M2 16q3-10 7-5t7-3l1-5m-9 5V4m7 9-1 5m5-7-2 10M5 18l1-4"/></symbol></defs>')
 .replace('<canvas id="view"', '<canvas tabindex="0" id="view"')
 .replace('<section id="hud">','<section id="hud" hidden>')
 .replace('<div id="actions">','<button id="cycle" data-action="bike" title="Велосипед  ·  B"><svg><use href="#i-bike"/></svg></button><div id="actions">')
 .replace('<nav id="tools">','<nav id="modes" aria-label="По городу"></nav><nav id="tools"><button id="flightToggle" data-action="fly" aria-label="Полёт"></button>')
 .replace('<button class="round" data-action="sound"','<button id="weather" data-action="weather" aria-label="Сменить погоду"></button><button class="round" data-action="sound"')
 .replace('<button class="round" data-action="camera"','<button class="round" id="shot" data-action="photo" aria-label="Сохранить открытку"')
 .replace('<span id="street"></span>','<div id="locale"><span id="districtName"></span><span id="street"></span></div><div hidden id="bystander"></div><button hidden id="recoverHud" data-action="clean" aria-label="Показать интерфейс"><svg><use href="#i-focus"/></svg></button>')
 .replace('<button id="touchF"', '<button id="down" data-hold="KeyQ" hidden>Ниже</button><button id="land" data-action="context" hidden>Посадка</button><button id="touchF"')
 .replace('<span id="progress">','<span id="address"></span><span id="progress">')
 .replace('<div id="tabs"', '<div id="addressBox"><div class="lookup"><svg><use href="#i-search"/></svg><input id="query" type="search" autocomplete="off" maxlength="96" spellcheck="false" aria-label="Поиск по Элисте" placeholder="Улица, дом или кафе" aria-controls="matches"><button id="emptyQuery" data-action="emptyQuery" hidden aria-label="Очистить поиск"><svg><use href="#i-close"/></svg></button></div><div id="matches" hidden></div></div><div id="tabs"')
 .replace('</defs>','<symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/></symbol></defs>')
 .replace('Кварталы</button></div>','Кварталы</button><button data-action="venues">Кафе</button></div>')
 .replace('<div id="countdown">','<div id="turn" hidden></div><div id="countdown">')
 .replace('<div id="load">','<div id="load"><div class="splash"></div>')
 .replace('Загружаем город…</span></div>','Загружаем город…</span><div class="track"><i id="loading"></i></div><a id="lite" href="classic/">Открыть лёгкую версию</a></div>')
 .replace('/*GAME*/',()=>code.replace(/<\/script/gi,'<\\/script'))
 .replace('</body>',()=>'<!--\n'+licenses.replaceAll('-->','-- >')+'\n-->\n</body>');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'.nojekyll'),'');
const cover=path.join(root,'web/cover.jpg');
fs.copyFileSync(fs.existsSync(cover)?cover:path.join(root,'preview.jpg'),path.join(out,'splash.jpg'));
if(dev)fs.cpSync(path.join(root,'docs/classic'),path.join(out,'classic'),{recursive:true});
console.log('Unity shell',Buffer.byteLength(html));
