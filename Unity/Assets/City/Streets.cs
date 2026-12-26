using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        void Street(Road r,bool detail,ref Rand random)
        {
            var a=r.a.p;var b=r.b.p;var center=r.mid;
            bool major=r.type<=3,med=major||r.type<=5||!r.walk&&r.width>7.5f;
            float w=r.width,sw=major?2.54f:med?1.66f:0;
            Vector2 dir=r.dir,n=r.side;
            float len=r.length;
            if(sw>0){
                float wide=w+sw*2;
                ground.Strip(paving,center,dir,len+.09f,wide,-.057f,0xe7eaec,.1786f);
                ground.Disc(paving,a,wide*.5f,-.057f,0xe7eaec,.1786f);
                if(r.b.ways!=2)ground.Disc(paving,b,wide*.5f,-.057f,0xe7eaec,.1786f);
            }
            var surface=r.walk?paving:asphalt;float level=r.walk?-.039f:-.018f,scale=r.walk?.185f:.125f;
            int color=r.walk?0xfff9f2:r.type==7?0xf9dfaa:0xe3e6ee;
            ground.Strip(surface,center,dir,len+.061f,w,level,color,scale);
            ground.Disc(surface,a,w*.5f,level,color,scale);
            if(r.b.ways!=2||r.walk)ground.Disc(surface,b,w*.5f,level,color,scale);
            if(r.walk||!detail)return;
            float left=r.a.ways>=3?r.a.width*.5f+1:0,right=r.b.ways>=3?r.b.width*.5f+1:0;
            float clear=len-left-right;
            if(med&&clear>.3f){
                var middle=center+dir*((left-right)*.5f);
                for(int s=-1;s<=1;s+=2){
                    ground.Strip(decals,middle+n*(s*(w*.5f-.345f)),dir,clear,.131f,-.008f,0xf8f2d9);
                    ground.Strip(decals,middle+n*(s*(w*.5f-.073f)),dir,clear,.14f,-.006f,0x939393);
                    if(r.lanes>=4)ground.Strip(decals,middle+n*(s*.132f),dir,clear,.106f,-.007f,0xf7f0d7);
                }
                for(float step=-(r.offset%7.5f);step<len;step+=7.5f){
                    float start=Max(left,step),stop=Min(len-right,step+3.45f);
                    if(stop-start<.16f)continue;
                    var c=a+dir*((start+stop)*.5f);
                    if(r.lanes<4)ground.Strip(decals,c,dir,stop-start,.149f,-.004f,0xf3efe7);
                    else for(int s=-1;s<=1;s+=2)ground.Strip(decals,c+n*(w*.25f*s),dir,stop-start,.143f,-.004f,0xf3efe7);
                }
                // Low cast stone curb, kept clear of junctions and pedestrian crossings.
                if(sw>0&&clear>7&&major){
                    for(int side=-1;side<=1;side+=2)
                    for(float k=left+.71f;k<len-right-1.6f;k+=5){
                        float d=Min(5,len-right-k-.62f);
                        Vector2 c=a+dir*(k+.5f*d)+n*(side*(w*.5f+.109f));
                        var x=c-dir*(d*.5f);var z=c+dir*(d*.5f);
                        var u=city.Pos(x,.034f);var v=city.Pos(z,.034f);
                        Vector3 sideway=n.At(0)*.112f;
                        flat.Quad(u-sideway,v-sideway,v+sideway,u+sideway,Vector3.up,RGB(0xbbb5af));
                        var f=sideway*side;
                        var y=Vector3.up*.086f;
                        flat.Quad(u-f-y,v-f-y,v-f,u-f,-n.At(0)*side,RGB(0x868485));
                    }
                }
            }
            if(r.type==7)return;
            var rnd=new Rand(FloorToInt(center.x*4421+center.y*6037));
            for(int s=-1;s<=1;s+=2){
                for(float k=6+rnd.Next()*5;k<len-3;k+=10+rnd.Next()*6){
                    Vector2 q=a+dir*k+n*(s*(w*.5f+sw+.88f));
                    if(Reserved(q)||!city.Clear(q,2.52f))continue;
                    var check=city.Near(q,out Vector2 street,true);
                    if(check!=null&&check!=r&&(street-q).magnitude<check.width*.5f+1.59f)continue;
                    if(major||rnd.Next()>.24f)Plant(q,random.Range(5.5f,10.45f),random.Next()<.32f,true);
                }
                if(major||w>=8){
                    for(float k=11;k<len-5;k+=32){
                        var q=a+dir*k+n*(s*(w*.5f+1.4f));
                        if(Reserved(q)||!city.Clear(q,.65f))continue;
                        city.Near(q,out Vector2 foot);
                        if((foot-q).sqrMagnitude<(w*.5f+.26f)*(w*.5f+.26f))continue;
                        Lamp(q,-n*s,dir,major?8.7f:5.7f);
                    }
                }
            }
        }
        void Lamp(Vector2 p,Vector2 ahead,Vector2 tangent,float h)
        {
            float y=city.Y(p);
            tile.blocks.Add(new Obstacle(p,.118f,Vector2.zero,0,false));
            var col=RGB(0x536069);
            var top=p.At(y+h);
            flat.Tube(p.At(y-.18f),top,.132f,.069f,col,7);
            flat.Tube(p.At(y-.16f),p.At(y+.52f),.199f,.169f,RGB(0x454e58));
            var light=p+ahead*1.941f;
            flat.Tube(p.At(y+h-.674f),light.At(y+h+.115f),.074f,.052f,col);
            flat.Box(light,y+h+.125f,1.035f,.138f,.45f,ahead,col);
            lit.Box(light,y+h+.036f,.78f,.059f,.35f,ahead,RGB(0xffedb5),true);
            Lantern(light.At(y+h-.036f),h*4.75f,h*.39f);
            var q=p+ahead*2.7f;
            var a=tangent*4.45f;var b=ahead*5.44f;
            pool.Quad(city.Pos(q-a-b,.068f),city.Pos(q+a-b,.068f),city.Pos(q+a+b,.068f),city.Pos(q-a+b,.068f),Vector3.up,RGB(0xffce73),new Vector4(0,0,1,1));
            ao.Shadow(p,y-.027f,.74f,.74f,tangent,.55f,8);
        }
        void Details(Cell c)
        {
            foreach(var f in c.fixtures){
                Vector2 p=f.pos;
                if(f.type==3){if(!Reserved(p)&&city.Clear(p,.6f))Plant(p,7.88f,false,true);continue;}
                var road=city.Near(p,out var hit);
                if(road==null)continue;
                var dir=road.dir;var side=road.side;
                float w=road.width;
                if(f.type==0){
                    for(float a=-w*.5f+.49f;a<w*.5f-.27f;a+=.93f)
                        ground.Strip(decals,hit+side*a,dir,3.8f,.461f,.001f,0xfcf7e9);
                    for(int s=-1;s<=1;s+=2){
                        Vector2 pos=hit+side*(s*(w*.5f+.841f))+dir*(s*1.92f);
                        float y=city.Y(pos);
                        flat.Tube(pos.At(y-.12f),pos.At(y+3.12f),.046f,.041f,RGB(0x929396),5);
                        var ax=side*s;
                        tile.blocks.Add(new Obstacle(pos,.073f,Vector2.zero,0,false));
                        flat.Box(pos,y+2.797f,.832f,.835f,.064f,ax,RGB(0xd0ee19));
                        flat.Box(pos,y+2.797f,.69f,.69f,.081f,ax,RGB(0x165ca2));
                        for(int k=-1;k<=1;k+=2){
                            var u=pos+dir*(k*.048f);
                            flat.Tri((u-ax*.284f).At(y+2.55f),(u+ax*.284f).At(y+2.55f),u.At(y+3.039f),dir.At(0)*k,RGB(0xffffff));
                            var body=u+dir*(k*.007f);
                            flat.Box(body,y+2.756f,.081f,.163f,.025f,ax,RGB(0x152532));
                        }
                    }
                }
                if(f.type==2){
                    var normal=Vector2.Dot(p-hit,side)>0?-side:side;
                    var pos=hit-normal*(w*.5f+2.54f);
                    if(!city.Clear(pos,1.77f))continue;
                    art.Create("busstop",tile.root).Move(city.Pos(pos,-.076f),Turn(Atan2(normal.x,normal.y)));
                    ao.Shadow(pos,city.Y(pos)+.003f,3.6f,1.78f,dir,.44f);
                    tile.blocks.Add(new Obstacle(pos-normal*.46f,.291f,dir,2.38f,false));
                }
            }
            foreach(var f in c.fences){
                if(Reserved((f.a+f.b)*.5f))continue;
                Vector2 axis=f.b-f.a;
                float len=axis.magnitude;if(len<.39f||len>92)continue;axis/=len;
                float height=f.material==1?1.54f:.882f;
                int n=CeilToInt(len/3.5f);
                Color32 col=RGB(f.material==1?0x9b8a78:0x474e51);
                for(int j=0;j<n;j++){
                    var a=Vector2.Lerp(f.a,f.b,j/(float)n);var b=Vector2.Lerp(f.a,f.b,(j+1f)/n);
                    Vector3 u=city.Pos(a),v=city.Pos(b),y=Vector3.up;
                    flat.Tube(u-y*.17f,u+y*(height+.111f),.063f,.056f,col,4);
                    if(f.material==1){
                        flat.Quad(u-y*.17f,v-y*.17f,v+y*height,u+y*height,axis.Right().At(0),col);
                    }else{
                        flat.Tube(u+y*height,v+y*height,.034f,.034f,col,4);
                        flat.Tube(u+y*.25f,v+y*.25f,.022f,.022f,col,4);
                    }
                }
            }
        }
    }
}
