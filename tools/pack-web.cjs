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
  streamingAssetsUrl:'StreamingAssets',companyName:'Elista Open City',productName:'Элиста 08',productVersion:'2.0.0',loader:asset('.loader.js','Elista')};
const code=esbuild.buildSync({entryPoints:[path.join(root,'web/main.js')],target:'es2020',bundle:true,format:'iife',minify:!dev,
  define:{__PLAYER__:JSON.stringify(config)},legalComments:'inline',write:false}).outputFiles[0].text;
const html=get('src/page.html').replace('/*STYLE*/',()=>fonts+get('src/style.css')+get('web/city.css'))
 .replace('</defs>','<symbol id="i-bike" viewBox="0 0 24 24"><circle cx="5" cy="16" r="4"/><circle cx="19" cy="16" r="4"/><path d="M5 16l4-8 5 8H5m9 0 3-8H9m-2-2h4m8 10-3-12h-3"/></symbol></defs>')
 .replace('<canvas id="view"', '<canvas tabindex="0" id="view"')
 .replace('<section id="hud">','<section id="hud" hidden>')
 .replace('<div id="actions">','<button id="cycle" data-action="bike" title="Велосипед  ·  B"><svg><use href="#i-bike"/></svg></button><div id="actions">')
 .replace('<span id="progress">','<span id="address"></span><span id="progress">')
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
