import assert from 'node:assert/strict';

// Mirror the packed Unity reader so the tests catch incomplete batches,
// bad indices or the wrong skeleton before a new WebGL build is uploaded.
export function checkCatalogue(data){
  let at=0;
  const byte=()=>data[at++],u=()=>data.readUInt16LE((at+=2)-2),i=()=>data.readInt32LE((at+=4)-4);
  const f=()=>{const v=data.readFloatLE((at+=4)-4);assert(Number.isFinite(v),'non-finite coordinate');return v};
  function str(){const n=u(),s=data.toString('utf8',at,at+n);at+=n;return s}
  const objects=new Map(),sampled=new Set(),textures=new Map();
  function part(id){
    const type=str(),texture=str(),name=str();
    if(texture)sampled.add(texture);
    for(let k=0;k<10;k++)f();
    const vertices=i(),count=i();
    const mapped=byte(),animated=byte();
    assert(vertices>0&&count>0&&count%3===0,id+' missing triangles');
    const codes=new Set(),wheels=new Set(),bones=[];
    let maxJoint=0,halfDepth=0;
    for(let k=0;k<vertices;k++){
      const x=f(),y=f(),z=f();
      halfDepth=Math.max(halfDepth,Math.abs(z));
      at+=6;
      codes.add(byte());
      if(mapped){
        const r=f(),hub=f();
        if(type==='vehicle'&&r>0){
          assert(r>.19&&r<.6&&Math.abs(hub)>r&&Math.abs(y-r)<r*1.1,id+' wheel joint');
          wheels.add(Math.sign(x)+'/'+hub);
        }
      }
      if(animated){
        maxJoint=Math.max(maxJoint,byte(),byte(),byte(),byte());
        assert(Math.abs(byte()+byte()+byte()+byte()-255)<=1,id+' joint weights');
      }
    }
    const index=vertices<65536?u:i;
    for(let k=0;k<count;k++){const a=index();assert(a>=0&&a<vertices,id+' bad vertex '+a)}
    if(animated){
      const size=byte();
      assert(maxJoint<size,id+' invalid joint');
      for(let j=0;j<size;j++){
        bones.push(str());
        assert(byte()-1<j,id+' bone hierarchy');
        for(let k=0;k<16;k++)f();
      }
      assert.equal(new Set(bones).size,bones.length,id+' duplicate joint name');
      const clips=byte();
      assert.equal(clips,bones.includes('bike frame')?1:5);
      for(let j=0;j<clips;j++){
        const frames=byte(),period=f();
        assert(frames>1&&period>0);
        for(let k=0;k<frames*size;k++){
          f();f();f();
          const len=f()**2+f()**2+f()**2+f()**2;
          assert(Math.abs(len-1)<.0002,id+' rotation');
        }
      }
    }
    return {name,type,mapped,triangles:count/3,codes,wheels,bones,halfDepth};
  }
  assert.equal(i(),803);
  for(let n=u();n>0;n--){
    const id=str(),models=[];
    assert(!objects.has(id),'duplicate model '+id);
    for(let m=u();m>0;m--)models.push(part(id));
    objects.set(id,models);
  }
  for(let n=u();n>0;n--){
    const name=str(),length=i();
    assert(length>10&&length<=data.length-at);
    const png=data[at]===137;
    assert(png||data.readUInt16BE(at)===0xffd8,name);
    if(png)textures.set(name,[data.readUInt32BE(at+16),data.readUInt32BE(at+20),data[at+25]]);
    else textures.set(name,true);
    at+=length;
  }
  assert.equal(at,data.length,'catalogue length');
  for(const name of sampled)assert(textures.has(name),'missing map '+name);
  for(const name of ['facade','civicNight','night','numbers','sky','leaves'])assert(textures.has(name),name);
  assert.deepEqual(textures.get('night'),[2048,2048,6],'mask must be RGBA');
  assert.deepEqual(textures.get('numbers').slice(0,2),[1024,2048]);
  const car=objects.get('car').map(p=>p.name);
  for(const label of ['glass','cabin','driver','gauges','speedNeedle','revNeedle','steering','mirrors','wipers','grip','sleeveL','sleeveR','wheel0','wheel1','wheel2','wheel3'])assert(car.includes(label),label);
  for(let k=0;k<6;k++){
    const [close]=objects.get('traffic'+k);
    const [proxy]=objects.get('distant'+k);
    assert.equal(close.type,'vehicle');
    assert.equal(close.wheels.size,4);
    assert.equal(close.codes.size,6);
    assert.equal(proxy.type,'vehicleFar');
    assert(proxy.triangles<close.triangles);
    assert(Math.abs(proxy.halfDepth-close.halfDepth)<1.17);
  }
  const people=Array.from({length:12},(_,i)=>'ped'+(i+1));
  for(const id of ['walk','bag','post','bike','rider',...people]){
    const [p]=objects.get(id);
    assert.equal(p.type,'tailored');
    assert(p.mapped&&p.codes.size>=4);
    for(const bone of ['arm1','shin-1','head','lid1','lid-1','lip'])assert(p.bones.includes(bone),id+' '+bone);
    if(id==='bike'||id==='rider'){
      const j=p.bones.indexOf('bike frame');
      assert(j>p.bones.indexOf('lip')&&j<p.bones.indexOf('front wheel'));
    }
  }
  console.log('OK · '+objects.size+' models · '+textures.size+' texture sheets · '+people.length+' residents · driving, walking and cycling rigs');
}
