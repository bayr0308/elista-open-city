// Coordinates use metres east/south. Positive rotation on screen is to the right.
// Ignore the short connector that joins the centre of the road from a sidewalk.
export function instruction(path,p,heading){
 if(!path||path.length<2)return '';
 const distance=q=>Math.hypot(q.x-p.x,q.z-p.z);
 let k=1;
 while(k<path.length-1&&distance(path[k])<4.2)k++;
 let end=path[k],travel=distance(end);
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const course=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
 const turn=(d,at)=>{
  const side=Math.abs(d)>2.47?'Разворот':d>0?'Направо':'Налево';
  const arrow=Math.abs(d)>2.47?'↶':d>0?'↱':'↰';
  const suffix=at>7?' через '+(at<20?Math.round(at):5*Math.round(at/5))+' м':'';
  return arrow+'  '+side+suffix;
 };
 let angle=course(p,end);
 const deviation=wrap(angle+heading);
 if(Math.abs(deviation)>.74&&travel>3.1)return turn(deviation,0);
 for(let j=k+1;j<path.length;j++){
  const q=path[j],segment=Math.hypot(q.x-end.x,q.z-end.z);
  if(segment<2.8)continue;
  const next=course(end,q),change=wrap(next-angle);
  if(Math.abs(change)>.53)return turn(change,travel);
  travel+=segment;angle=next;end=q;
 }
 return travel<19?'У входа · '+Math.round(travel)+' м':'↑  Прямо '+5*Math.round(travel/5)+' м';
}
