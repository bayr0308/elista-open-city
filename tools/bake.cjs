// Offline conversion of the original procedural meshes. No Three.js runs in
// the Unity player. Chromium rasterizes the original CanvasTexture sources.
const fs=require('node:fs'),path=require('node:path');
const esbuild=require('esbuild'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'Unity/Assets/Resources');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const result=await esbuild.build({
    entryPoints:[path.join(__dirname,'bake-scene.mjs')],write:false,bundle:true,
    platform:'browser',format:'iife',target:'es2021',
    plugins:[{name:'offline-exports', setup(api) {
      api.onLoad({filter:/[\\/]src[\\/](world|art|street|geo)\.js$/},args=>{
        const extra={
          'world.js':'export {centerSquare};',
          'art.js':'export {litWindows};',
          'geo.js':'export {props};',
          'street.js':''
        };
        return {contents:fs.readFileSync(args.path,'utf8')+'\n'+extra[path.basename(args.path)],loader:'js'}
      })
    }}]
 });
 let browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
   const page=await browser.newPage(),resultBytes={};
   page.on('console',m=>console.log(m.text().slice(0,250)));
   page.on('pageerror',m=>console.log(m.message));
   await page.exposeFunction('acceptBytes',(tag,bytes)=>{
     if(!['Models','Survey'].includes(tag))throw Error('Unknown file');
     (resultBytes[tag]??=[]).push(Buffer.from(bytes,'base64'));
   });
   await page.addScriptTag({content:result.outputFiles[0].text});
   await page.evaluate(()=>window.bakeCity());
   for(const f of ['Models','Survey']){
     const data=Buffer.concat(resultBytes[f]);
     console.log(f,data.length,'bytes');
     fs.writeFileSync(path.join(out,f+'.bytes'),data);
   }
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,1200));process.exitCode=1});
