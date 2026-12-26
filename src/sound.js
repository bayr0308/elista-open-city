export function soundFX(){
 let ac,master,engine,low,high,tire,wind,beat=0;
 function tone(hz,vol,type='sine',bus=master){
  let o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.value=hz;v.gain.value=vol;o.connect(v);v.connect(bus);o.start();return {o,v}
 }
 function unlock(){
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  if(!window.AudioContext)return;
  ac=new AudioContext();master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
  let filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=435;filter.Q.value=.7;
  engine=ac.createGain();engine.connect(filter);filter.connect(master);
  low=tone(40,.52,'sawtooth',engine);high=tone(80,.24,'triangle',engine);
  function hiss(freq){
   let source=ac.createBufferSource(),buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=buf.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   let f=ac.createBiquadFilter(),v=ac.createGain();v.gain.value=0;f.type='bandpass';f.frequency.value=freq;source.buffer=buf;source.loop=true;source.connect(f);f.connect(v);v.connect(master);source.start();return v
  }
  wind=hiss(430);tire=hiss(1950)
 }
 function ping(hz=730,vol=.09,d=.22,type='sine',end=hz){
  if(!ac)return;
  let {o,v}=tone(hz,vol,type);v.gain.setTargetAtTime(.0001,ac.currentTime+.012,d*.22);o.frequency.exponentialRampToValueAtTime(end,ac.currentTime+d);
  o.stop(ac.currentTime+d+.05);o.onended=()=>{o.disconnect();v.disconnect()}
 }
 function horn(){ping(367,.085,.38,'sawtooth',354);ping(448,.056,.38,'square',434)}
 function update(dt,on,drive,speed,throttle,skid,airborne,bike=false){
  if(!ac)return;let now=ac.currentTime,a=Math.abs(speed);
  master.gain.setTargetAtTime(on?.66:0,now,.038);
  let gear=Math.max(1,Math.min(5,Math.floor(a/9.6)+1)),hz=30+(a/gear)*10.15+(throttle?13:0)+Math.sin(now*18)*.9;
  low.o.frequency.setTargetAtTime(hz,now,.067);high.o.frequency.setTargetAtTime(hz*2.013,now,.056);
  engine.gain.setTargetAtTime(drive?(throttle?.32:.12):0,now,.079);
  tire.gain.setTargetAtTime(skid?.18:0,now,.04);
  wind.gain.setTargetAtTime(.018+(drive?a*.009:bike?a*.01:0),now,.16);
  if(bike&&a>2){beat-=dt;if(beat<=0){beat=.42/Math.max(1,a);ping(1091,.013,.028,"triangle",419)}}
  if(!bike&&!drive&&!airborne&&a>.6){
   beat-=dt;if(beat<=0){beat=.44-.033*a;ping(124,.11,.14,'triangle',56)}
  }
 }
 return {unlock,update,ping,horn,silence:()=>{if(ac)master.gain.setTargetAtTime(0,ac.currentTime,.03)}}
}
