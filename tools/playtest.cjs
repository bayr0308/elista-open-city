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
   const facts=window.seen={links:0};
   // Observe actual WebGL program links in this disposable browser only.
   // Fixed instancing buffers should prevent links when larger flocks,
   // distant trees and the pond camera first become visible.
   const gl=WebGL2RenderingContext.prototype,link=gl.linkProgram;
   gl.linkProgram=function(program){facts.links++;return link.call(this,program)};
   Object.defineProperty(window,'ElistaWeb',{configurable:true,get:()=>bridge,set(api){
    bridge=api;
    const event=api.event,frame=api.update;
    api.event=(key,s)=>{
     if(['board','save','route','accepted','venues'].includes(key))facts[key]=JSON.parse(s);
     if(key==='sound')facts.lastSound=s;
     if(key==='talk'&&s)facts.phrase=JSON.parse(s)[2];
     if(key==='flight')facts.flight=s;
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
  const startup=facts.links;
  const checkShaders=process.argv.includes('--check-shaders');
  if(checkShaders)assert(startup>0,'Missing WebGL link events');
  assert.equal(facts.frame[5],1);assert.equal(facts.venues.coords.length,18);
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===0);
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===1);
  // A seated view is part of the C cycle and remains independent from
  // overhead and flight. Exiting the car always clears the seated state.
  for(const cam of [1,2,5,0,1,2,5]){
   await p.keyboard.press('c');
   await p.waitForFunction(i=>seen.frame[21]===i,cam);
  }
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===0&&seen.frame[21]===0);
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===1&&seen.frame[21]===0);
  // Check that entering and leaving flight is reversible and that the
  // free camera responds to manual input without displacing the driver.
  await p.keyboard.press('o');
  await p.waitForFunction(()=>seen.frame[21]===4&&seen.flight==='orbit'&&seen.frame[16]>27);
  await p.keyboard.down('Space');
  await p.waitForFunction(()=>seen.flight==='fly'&&seen.frame[16]>35);
  await p.keyboard.up('Space');await p.keyboard.press('j');
  await p.waitForFunction(()=>seen.frame[21]===0&&seen.frame[5]===1);
  assert(Math.abs((await read()).frame[0]+19.7)<.1);
  await p.keyboard.press('y');await p.waitForFunction(()=>seen.save.weather===1);
  await p.keyboard.press('y');await p.waitForFunction(()=>seen.save.weather===2&&seen.save.day===2);
  await p.keyboard.press('t');await p.waitForFunction(()=>seen.save.weather===0&&seen.save.day===0);
  await p.keyboard.press('i');assert(await p.locator('#hud').evaluate(el=>el.classList.contains('clean')));
  await p.keyboard.press('i');
  await p.keyboard.press('/');
  await p.locator('#query').fill('1 мкр 20');await p.keyboard.press('Enter');
  await click('navigate');await p.waitForFunction(()=>seen.route.name==='1-й микрорайон, 20');
  assert((await read()).route.path.length>10);
  await p.keyboard.press('/');await p.locator('#query').fill('Колонский пруд');
  await p.keyboard.press('Enter');await click('travel');
  await p.waitForFunction(()=>seen.frame[5]===0&&seen.frame[1]<-1530);
  assert(Math.abs((await read()).frame[6]-135.94)<.1);
  await p.keyboard.down('w');
  try{await p.waitForFunction(()=>seen.frame[20]===10,undefined,{timeout:4900})}
  finally{await p.keyboard.up('w')}
  await p.keyboard.press('e');
  await p.waitForFunction(()=>seen.lastSound==='ducks',undefined,{timeout:2800});
  const newLinks=(await read()).links-startup;
  if(checkShaders)assert.equal(newLinks,0,'Unexpected shader link after entering flight or visiting the pond');
  await p.keyboard.press('m');await click('landmarks');await click('pick0');await click('travel');
  await p.waitForFunction(()=>seen.frame[5]===1&&Math.abs(seen.frame[0]+19.7)<.2);
  await p.keyboard.press('m');await click('venues');
  assert.equal(await p.locator('#destinations .dest').count(),9);
  await click('pick3');await click('ordersHere');
  facts=await read();
  assert(facts.board.offers.every(v=>v.name==='Coffee Garden'));
  assert.equal(new Set(facts.board.offers.map(v=>v.address)).size,3);
  await click('order0');await p.waitForFunction(()=>seen.frame[5]===2&&seen.route.kind==='pickup');
  await p.keyboard.press('j');await p.waitForTimeout(250);
  assert.notEqual((await read()).frame[21],4);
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
  await p.reload();await ready();
  const resuming=(await read()).links;
  await p.keyboard.press('f');await p.waitForFunction(()=>seen.frame[5]===0);
  await p.keyboard.down('w');
  try{await p.waitForFunction(()=>seen.frame[1]<15.3,undefined,{timeout:4600})}
  finally{await p.keyboard.up('w')}
  await p.waitForFunction(()=>seen.frame[20]===8,undefined,{timeout:4100});
  await p.keyboard.press('e');
  await p.waitForFunction(()=>seen.lastSound==='birds',undefined,{timeout:3100});
  await p.waitForTimeout(540);
  const feeding=(await read()).links-resuming;
  if(checkShaders)assert.equal(feeding,0,'Unexpected shader link on first feeding');
  console.log('WebGL links · startup',startup,'· flight and pond',newLinks,'· walk and feeding',feeding);
  assert.deepEqual(errors,[]);
  console.log('OK · Actual Unity player · walking · car · cafés · bicycle · map · pond · ducks · flight · weather · pigeons · saved order · cancellation')
 }finally{
  if(browser)await browser.close();
  server.close()
 }
}
test().catch(err=>{console.error(err);process.exitCode=1});
