const fs=require('fs');
const data=fs.readFileSync(__dirname+'/../Unity/Assets/Resources/Models.bytes');
let j=0;
function b(){return data[j++]}
function u(){j+=2;return data.readUInt16LE(j-2)}
function i(){j+=4;return data.readInt32LE(j-4)}
function f(){j+=4;return data.readFloatLE(j-4)}
function str(){let n=u();j+=n;return data.toString('utf8',j-n,j)}
const version=i(),groups=u();let models=[];
for(let q=0;q<groups;q++){
 let tag=str(),n=u(),parts=[];
 for(let h=0;h<n;h++){
  let t=str(),tex=str(),label=str(),x=f(),y=f(),z=f();
  j+=28;
  let points=i(),idx=i(),uv=b(),bone=b();
  j+=(19+8*uv+8*bone)*points+idx*(points<65536?2:4);
  if(bone){
    let count=b(),names=[];
    for(let k=0;k<count;k++){names.push(str());j+=65}
    let clips=b();for(let c=0;c<clips;c++){let steps=b();j+=4+steps*count*28}
    if(tag==='bike')console.log(names.join(','))
  }
  parts.push(t+(tex?'('+tex+')':'')+':'+Math.round(idx/3)+(tag==='car'?'/'+label+'@'+[x,y,z].map(a=>a.toFixed(2)).join(','):''))
 }
 models.push(tag+' '+parts.join(' '))
}
console.log(models.join('\n'));
