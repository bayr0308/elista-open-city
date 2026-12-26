using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        static readonly int[] roofs={0x8c5142,0x657173,0x426b64,0x875646,0x78504c,0x605a5c,0x70504b};
        static readonly int[] cladding={0x9caeac,0xe2ddd1,0x959b99,0xac6447,0xf0cd88,0x697e89,0xe6e1d3};
        static readonly int[] plaster={0xe7d1ad,0xeae3d5,0xdac6a7,0xb7b9b1,0xf3eeeb,0xe3c1a8,0xe0d4b8};
        static readonly int[] balconies={0xefebe0,0x95afb2,0xb7c7bd,0xebb96b,0x9ba5a9,0xc0ad8e,0xb27258};
        static Vector4 Banner(int i)
        {
            float u=(i%2)*.5f,v=1-(i/2+1)*.125f;
            return new Vector4(u+.001f,v+.001f,u+.499f,v+.124f);
        }
        static Vector4 Windows(int col,int row,int count=1)
        {
            float u=col/16f,v=1-(row+1)/16f+.0005f;
            return new Vector4(u,v,u+count/16f,v+.0615f);
        }
        // The last metres of a delivery need a clear path between the public
        // road network and the modelled door. Conform it to the same DEM as the road.
        void Footpath(Vector2 wall,Vector2 normal,float width,bool shop)
        {
            var start=wall+normal*1.35f;
            float depth=shop?4.6f:3.3f;
            Pave(wall+normal*(depth*.5f),normal,depth,width,-.062f,shop?0xf9ead9:0xe9e5e0,.218f);
            var apron=wall+normal*(depth-.6f);
            float best=67;
            Vector2 end=apron;
            foreach(var r in city.At(apron).streets){
                Vector2 c=r.Closest(apron),d=c-apron;
                float length=d.magnitude;
                if(length<.1f||Vector2.Dot(d,normal)<-.72f)continue;
                float cost=length+(r.walk?0:1.75f)+(1-Vector2.Dot(d.normalized,normal))*2.4f;
                if(cost>=best)continue;
                bool ok=true;
                for(float s=0;s<length;s+=1.36f)if(!city.Clear(apron+d*(s/length),.68f)){ok=false;break;}
                if(!ok)continue;
                best=cost;end=c;
            }
            if(best<67){
                var path=end-apron;
                Pave((apron+end)*.5f,path.normalized,path.magnitude+.37f,shop?2.176f:1.69f,-.069f,0xe2ddd1,.219f);
            }
            ao.Shadow(start,city.Y(start)-.022f,width*.61f,2.1f,-normal.Right(),.52f);
        }
        void BaseShadow(Vector2 a,Vector2 b,Vector2 normal)
        {
            var u=normal*.78f;
            Color32 black=RGB(0x211c1a,95),clear=RGB(0x211c1a,0);
            int k=ao.pos.Count;
            ao.Vertex(city.Pos(a,-.045f),Vector3.up,black);ao.Vertex(city.Pos(b,-.045f),Vector3.up,black);
            ao.Vertex(city.Pos(b+u,-.045f),Vector3.up,clear);ao.Vertex(city.Pos(a+u,-.045f),Vector3.up,clear);
            ao.faces.Add(k);ao.faces.Add(k+1);ao.faces.Add(k+2);
            ao.faces.Add(k);ao.faces.Add(k+2);ao.faces.Add(k+3);
        }
        void House(Outline o,bool close)
        {
            var p=o.points;var id=o.id;
            int levels=Max(1,o.levels);
            bool garage=o.type==3,home=levels<3&&!garage&&o.type!=4&&o.type!=5&&(Abs(o.area)<315||o.type==1);
            bool flatBlock=o.type==2||o.type==0&&levels>=3;
            var rnd=new Rand(id*54+127);
            bool newer=o.year>2001||o.year==0&&levels>=8&&rnd.Next()>.32f;
            bool panel=flatBlock&&!newer&&(levels>=6||rnd.Next()<.4f);
            int style=garage?0:o.type==5||o.type==4?4:home?7+rnd.Pick(2):panel?1:newer?14:flatBlock?2+rnd.Pick(2):4;
            int trim=cladding[rnd.Pick(cladding.Length)],roof=home?roofs[rnd.Pick(roofs.Length)]:newer?0x505454:0x88847e;
            Color32 accent=RGB(balconies[rnd.Pick(balconies.Length)]),cream=RGB(plaster[rnd.Pick(plaster.Length)]);
            Color32 tint=RGB(rnd.Next()<.75f?0xf9f7f2:0xe8dece);
            float foundation=city.Y(o.mid),baseY=foundation+.23f;
            float groundY=foundation-.8f;
            foreach(var pt in p){float y=city.Y(pt);groundY=Min(y-.33f,groundY);baseY=Max(baseY,y+.18f);}
            float storey=Max(2.53f,(o.top-.42f)/levels);
            float top=baseY+storey*levels;
            if(o.door>=0){
                // Local relief changes the doorstep height independently of the ridge.
                var point=city.stops[o.door].wall;
                if(levels<=2)top=Max(top,city.Y(point)+3.65f);
            }
            int front=-1;float best=-1e9f;
            for(int j=0,k=p.Length-1;j<p.Length;k=j++){
                Vector2 a=p[k],b=p[j],v=b-a;
                if(o.area>0)v=-v;
                float len=v.magnitude;if(len<2)continue;
                var n=v.Right()/len;var center=(a+b)*.5f;
                var r=city.Near(center+n*2.9f,out var street);
                float score=Min(len,28);
                if(r!=null&&Vector2.Dot(street-center,n)>0)score+=Max(0,39-(street-center).magnitude);
                if(score>best){best=score;front=j;}
            }
            for(int j=0,k=p.Length-1;j<p.Length;k=j++){
                Vector2 a=p[k],b=p[j];if(o.area>0)(a,b)=(b,a);
                Vector2 axis=b-a;float len=axis.magnitude;if(len<.02f)continue;
                axis/=len;var n=axis.Right();var center=(a+b)*.5f;
                int count=Max(1,RoundToInt(len/(home?3.57f:3.19f)));
                bool blank=len<1.88f||len<6&&levels>3&&j!=front;
                bool shop=o.door<0&&j==front&&(o.shop||o.type==4);
                bool hasDoor=o.door>=0;
                int first=rnd.Pick(16);
                bool porch=!hasDoor&&j==front&&len>4&&!shop&&!garage;
                float bay=len/count;
                int opening=porch?(count-1)/2:-1;
                Vector2 doorstep=center+axis*((opening+.5f)*bay-.5f*len);
                Color32 wallTone=style==2?RGB(0xd39671):style==8?RGB(0xd79c7a):style==14?RGB(0xf1dfbf):style==3?RGB(0xeee6d4):cream;
                if(close&&len>=2.1f){
                    float plinth=baseY-groundY;
                    int spans=Max(1,RoundToInt(len/3.18f));
                    float stride=len/spans;
                    for(int t=0;t<spans;t++)walls.Face(a+axis*((t+.5f)*stride),groundY,axis,stride,plinth,RGB(0xc9c2b9),Fitting(1));
                }
                else flat.Face(center,groundY,axis,len,baseY-groundY,RGB(0x877b72));
                if(blank||garage)flat.Face(center,baseY,axis,len,top-baseY,cream);
                else for(int f=0;f<levels;f++){
                    float y=baseY+storey*f;
                    int col=(first+3*f)%16;
                    if(opening>=0&&(f==0||flatBlock)){
                        // Reserve the entire bay. A painted window behind a
                        // real door would show through either side of it.
                        if(opening>0)walls.Face(a+axis*(bay*opening*.5f),y,axis,bay*opening,storey,tint,Windows(col,style,opening));
                        int right=count-opening-1;
                        if(right>0)walls.Face(b-axis*(bay*right*.5f),y,axis,bay*right,storey,tint,Windows(col+opening+1,style,right));
                        if(style==2||style==3||home||newer)
                            walls.Face(doorstep,y,axis,bay+.004f,storey+.001f,wallTone,Windows(col,9));
                        else flat.Face(doorstep,y,axis,bay+.004f,storey+.001f,wallTone);
                    }
                    else walls.Face(center,y,axis,len,storey+.001f,tint,Windows(col,f==0&&shop?5:style,count));
                }
                if(!close)continue;
                if(len>.81f)BaseShadow(a,b,n);
                if(len>2.1f&&!garage)Apron(center,axis,len,baseY,top,home,j==front);
                if(len>=3.9f&&!blank&&!garage){
                    WindowTrim(o,center,axis,len,baseY,storey,levels,count,style,first,shop,j==front,opening);
                    if(shop)ShopWindows(center,axis,baseY,len,storey,id);
                }
                if(!home&&len>5.5f)flat.Box(center,top+.074f,len+.24f,.18f,.31f,axis,RGB(0x817c76));
                if(len>10&&levels>2){
                    Vector2 pipe=a+axis*.46f+n*.094f;
                    flat.Tube(pipe.At(baseY),pipe.At(top+.11f),.075f,.075f,RGB(0x8e928e),5);
                }
                if(j==front)Courtyard(o,center,n,axis,len);
                if(!hasDoor&&j==front&&len>4){
                    if(shop||garage){
                        Vector2 c=center+n*.085f;
                        walls.Face(c,city.Y(c)-.11f,axis,garage?Min(len-.13f,3.8f):1.624f,2.52f,RGB(0x97aaa7),Windows(0,garage?15:10));
                        if(shop){
                            if(len>5.7f)Address(o,c+axis*(len*.5f-.71f)+n*.257f,axis,baseY+2.03f);
                            Footpath(center,n,Min(7.1f,len-.33f),false);
                            Pave(center+n*1.72f,axis,len+.72f,3.951f,-.065f,0xf6e2cd,.215f);
                            float span=Min(6.7f,len-.375f);
                            flat.Box(center+n*.245f,baseY+2.691f,span,.297f,.621f,axis,RGB(0x465b56),true);
                            Lantern((center+n*1.74f).At(baseY+2.72f),13,0);
                            if(o.shop)signs.Face(center+n*.573f,baseY+2.414f,axis,span,.771f,RGB(0xffffff),o.sign);
                            else brands.Face(center+n*.58f,baseY+2.422f,axis,span,.758f,RGB(0xffffff),Banner(11+rnd.Pick(5)));
                        }
                    }else{
                        if(flatBlock||!home)Footpath(doorstep,n,3.192f,false);
                        else if(level>0)Footpath(doorstep,n,1.956f,false);
                        else Pave(doorstep+n*1.67f,n,3.391f,1.963f,-.062f,0xe8dfce,.211f);
                        Porch(o,doorstep,axis,len,baseY,storey,home,wallTone);
                        if(flatBlock&&levels>1)Stairwell(o,doorstep,axis,bay,baseY,storey,levels,newer,first);
                    }
                }
                if(flatBlock&&levels>2&&len>=12&&count>=4){
                    var mix=new Rand(unchecked(id*227+197*j));
                    for(int h=1;h<count-1;h+=4){
                        if(h==opening)continue;
                        var c=center+axis*((h+.5f)*bay-len*.5f);
                        float w=Min(bay*.932f,3.172f);
                        if(hasDoor&&(city.stops[o.door].wall-c).sqrMagnitude<15)continue;
                        var common=RGB(boxFrames[mix.Pick(boxFrames.Length)]);
                        for(int f=1;f<levels;f++){
                            bool glass=newer||mix.Next()<.593f;
                            bool rail=!glass&&mix.Next()<.66f;
                            var panelColor=mix.Next()<.33f?accent:RGB(trim);
                            var frame=glass&&mix.Next()<.72f?RGB(0xeeeae0):common;
                            Loggia(c,axis,baseY+storey*f,storey,w,newer,panelColor,frame,glass,rail,
                                f==levels-1,(level>0&&f<(level>1?7:4)),ref mix);
                        }
                    }
                    if(level>0)for(int h=0;h<count;h+=3){
                        if(h==opening||h%4==1||mix.Next()<.43f)continue;
                        var pos=a+axis*(bay*(h+.895f));
                        float unitY=baseY+storey*(1+mix.Pick(Min(5,levels-1)))+.426f;
                        Condenser(pos,axis,unitY,level>1);
                    }
                }
            }
            var alignment=front<0?Vector2.right:(p[front]-p[(front+p.Length-1)%p.Length]).normalized;
            bool pitched=home&&PitchedRoof(o,top,roof,close,cream);
            if(!pitched&&home&&p.Length<=8&&o.Contains(o.mid)){
                Vector2 ridge=o.mid;
                var peak=ridge.At(top+Clamp(Sqrt(Abs(o.area))*.176f,1.06f,2.71f));
                for(int j=0,k=p.Length-1;j<p.Length;k=j++){
                    var a=Vector2.LerpUnclamped(ridge,p[j],1.054f).At(top);
                    var b=Vector2.LerpUnclamped(ridge,p[k],1.054f).At(top);
                    Vector3 n=Vector3.Cross(a-peak,b-peak).normalized;
                    Roof(peak,a,b,n.y<0?-n:n,roof,(p[j]-p[k]).normalized,true,close);
                }
                if(close)flat.Box(ridge+Vector2.right,peak.y-.119f,.72f,1.313f,.68f,Vector2.right,RGB(0x9b7664));
            }else if(!pitched){
                var indices=o.indices;
                for(int j=0;j<indices.Length;j+=3)
                    Roof(p[indices[j]].At(top),p[indices[j+1]].At(top),p[indices[j+2]].At(top),Vector3.up,roof,alignment,false,close);
                if(close)Ventilation(o,alignment,top,levels);
            }
            if(o.door>=0&&close){
                Stop s=city.stops[o.door];
                bool shop=s.index<city.cafes;
                var key=shop?"cafe"+s.style:"entrance";
                var t=art.Create(key,tile.root);var ax=-s.normal.Right();
                var at=s.wall+s.normal*.087f;
                float y=city.Y(at)-.042f;
                t.Move(at.At(y),Turn(s.yaw));
                Footpath(at,s.normal,shop?8.21f:3.5f,shop);
                var light=at+s.normal*.562f+ax*(shop?3.46f:1.36f);
                lit.Box(light,y+2.012f,.167f,.32f,.11f,ax,RGB(0xffedb5),true);
                Lantern(light.At(y+2.012f),shop?8:6,1.3f);
                if(shop)Lantern((at+s.normal*1.18f).At(y+2.684f),16,0);
                var center=at+s.normal*1.69f;
                var side=ax*(shop?5.8f:3.59f);
                var radius=s.normal*3.79f;
                pool.Quad(city.Pos(center-side-radius,.035f),city.Pos(center+side-radius,.035f),
                    city.Pos(center+side+radius,.035f),city.Pos(center-side+radius,.035f),Vector3.up,RGB(0xffbd63),new Vector4(0,0,1,1));
                if(shop){
                    CafeWindows(s,at,ax,y);
                    brands.Face(at+s.normal*.599f,y+2.91f,ax,6.51f,.592f,RGB(0xffffff),Banner(s.index));
                    ao.Shadow(at+s.normal*.58f,y+.025f,4,1.96f,ax,.39f);
                    for(int e=-1;e<=1;e+=2){
                        var table=at+ax*(e*4.68f)+s.normal*2.479f;
                        if(!city.Clear(table,1.68f)||ResolveObstacles(ref table,1.51f))continue;
                        var r=city.Near(table,out var corner,true);
                        if(r!=null&&(corner-table).magnitude<r.width*.5f+1.35f)continue;
                        Pave(table,ax,3.41f,4.244f,-.064f,0xf5e2c6,.179f);
                        PlaceItem(2,table,s.normal,-.053f,.51f,0);
                        tile.blocks.Add(new Obstacle(table,.44f,ax,.88f,true));
                    }
                }
                float u=s.index%8/8f,v=1-(s.index/8+1)*48f/2048;
                plates.Face(at+s.normal*.411f+ax*(shop?3.94f:1.923f),y+1.97f,ax,1.013f,.395f,RGB(0xffffff),new Vector4(u,v,u+.125f,v+48f/2048));
            }
        }
    }
}
