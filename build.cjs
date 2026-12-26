const {buildSync}=require('esbuild');
const path=require('node:path');
const fs=require('node:fs');
const qa=process.argv.includes('--test');
const output=path.resolve(__dirname,qa?'test-site':'docs/classic');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const lib=p=>path.dirname(require.resolve(p));
const fontPath=family=>lib('@fontsource/'+family);
const fonts=[['manrope',600],['manrope',800],['oswald',700]].flatMap(([family,w])=>
 ['cyrillic','latin'].map(locale=>{
  let dir=fontPath(family);
  return read(path.join(dir,locale+'-'+w+'.css')).replace(/url\(\.\/files\/([^)]*)\)/g,(_,file)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.join(dir,'files',file)).toString('base64')+')');
 })).join('\n');
const code=buildSync({entryPoints:[path.resolve(__dirname,'src/main.js')],target:'es2020',bundle:true,format:'iife',minify:!qa,legalComments:'inline',write:false,define:{__TEST__:qa?'true':'false'}}).outputFiles[0].text;
const licenses=JSON.parse(read('src/elevation.json')).license+'\nhttps://copernicus-dem-30m.s3.amazonaws.com/readme.html\n\nMap data © OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright\n\nUnity daylight sky · Kloofendal 48d Partly Cloudy (Pure Sky) · Greg Zaal, sky edits by Jarod Guest · Poly Haven · CC0 1.0\nhttps://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky\nhttps://polyhaven.com/license\n\n'+[
 ['Three.js',path.join(lib('three'),'../LICENSE')],['Manrope',path.join(fontPath('manrope'),'LICENSE')],['Oswald',path.join(fontPath('oswald'),'LICENSE')]].map(([name,f])=>name+'\n'+read(f)).join('\n\n');
const joined=read('src/page.html').replace('/*STYLE*/',()=>fonts+read('src/style.css')).replace('/*GAME*/',()=>code.replace(/<\/script/gi,'<\\/script')).replace('</body>',()=>'<!--\n'+licenses.replaceAll('-->','-- >')+'\n-->\n</body>');
const html=joined.replace(/[ \t]+$/gm,'');
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'index.html'),html);
fs.writeFileSync(path.resolve(__dirname,'NOTICE.txt'),licenses);
console.log('Elista Open City',Buffer.byteLength(html),'bytes');

module.exports={fonts,licenses};
