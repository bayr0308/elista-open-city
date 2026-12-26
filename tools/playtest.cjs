// Run the actual published player with real keyboard events. The WebGL bridge
// is observed at the page boundary. There is no debug API in the player.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../docs');
const types={'.html':'text/html;charset=utf-8','.jpg':'image/jpeg','.js':'text/javascript','.wasm':'application/wasm'};
async function test(){
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+(p.endsWith('/')?p+'index.html':p));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
   res.writeHead(404);res.end();return
  }
  res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');
  res.setHeader('content-length',fs.statSync(file).size);
  fs.createReadStream(file).pipe(res)
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss()});
  await p.addInitScript(()=>{
   let bridge;
   const facts=window.seen={};
   Object.defineProperty(window,'ElistaWeb',{configurable:true,get:()=>bridge,set(api){
    bridge=api;
    const event=api.event,frame=api.update;
    api.event=(key,s)=>{
     if(['board','save','route','accepted','venues'].includes(key))facts[key]=JSON.parse(s);
     event(key,s)
    };
    api.update=a=>{facts.frame=Array.from(a);frame(a)}
   }})
  });
  const click=name=>p.locator('[data-action="'+name+'"]:visible').first().click({timeout:5000});
  const ready=()=>p.waitForFunction(()=>document.querySelector('#load').hidden&&seen.frame?.length===26,undefined,{timeout:85000});
  const read=()=>p.evaluate(()=>window.seen);
  await p.goto('http://127.0.0.1:'+server.address().port+'/');await ready();
  let facts=await read();
  assert.equal(facts.frame[5],1);assert.equal(facts.venues.coords.length,18);
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===0);
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===1);
  await p.keyboard.press('m');await click('venues');
  assert.equal(await p.locator('#destinations .dest').count(),9);
  await click('pick3');await click('ordersHere');
  facts=await read();
  assert(facts.board.offers.every(v=>v.name==='Coffee Garden'));
  assert.equal(new Set(facts.board.offers.map(v=>v.address)).size,3);
  await click('order0');await p.waitForFunction(()=>seen.frame[5]===2&&seen.route.kind==='pickup');
  await p.keyboard.down('w');
  await p.waitForFunction(()=>seen.frame[4]>2);
  await p.keyboard.up('w');await p.keyboard.press('m');
  await p.locator('#atlas').waitFor({state:'visible'});
  const before=(await read()).save.trip;
  await p.reload();await ready();
  facts=await read();
  assert.equal(facts.route.kind,'pickup');assert.equal(facts.accepted.number,before.order.number);
  assert(Math.hypot(facts.frame[0]-before.x,facts.frame[1]-before.z)<1);
  await p.keyboard.press('g');await click('cancelJob');
  await p.waitForFunction(()=>seen.route.kind==='free');
  assert.equal((await read()).save.cash,0);
  assert.deepEqual(errors,[]);
  console.log('OK · Actual Unity player · walking · car · cafés · bicycle · map · saved order · cancellation')
 }finally{
  if(browser)await browser.close();
  server.close()
 }
}
test().catch(err=>{console.error(err);process.exitCode=1});
