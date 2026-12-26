using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed class Signals
    {
        internal sealed class Junction
        {
            public Vector2 p,along;
            public float primary,secondary;
            public int group;
            public int Axis(Vector2 heading)=>Abs(Vector2.Dot(heading,along))>.707f?0:1;
            public float Edge(int axis)=>axis==0?secondary:primary;
        }
        public readonly List<Junction> sites=new();
        const int Banks=4;
        readonly Material[] bulbs=new Material[Banks*6];
        readonly Batch[] lights=new Batch[Banks*6];
        readonly Batch body;
        readonly Survey city;
        public float clock;
        readonly int[] previous={-1,-1,-1,-1};
        readonly Drape ground;
        readonly Batch lines;
        public Signals(Survey city,Catalog art,Transform parent)
        {
            this.city=city;ground=new Drape(city);lines=new Batch(art.Mat("decal"));
            var root=Parent("Светофоры",parent);
            body=new Batch(art.Mat("flat"),false,true);
            for(int j=0;j<bulbs.Length;j++){
                bulbs[j]=new Material(art.Mat("lit")){name="Сигнал "+j};
                lights[j]=new Batch(bulbs[j]);
            }
            foreach(var p in city.signals){
                if(Nearest(p,13)!=null)continue;
                var road=city.Near(p,out var hit);
                if(road==null)continue;
                var loc=(p-hit).sqrMagnitude<225?hit:p;
                var site=new Junction{p=loc,along=road.dir,primary=road.width*.5f,secondary=3.9f};
                foreach(var other in city.At(p).streets){
                    if(!other.Motor||(p-other.Closest(p)).sqrMagnitude>13*13)continue;
                    if(site.Axis(other.dir)==0)site.primary=Max(site.primary,other.width*.5f);
                    else site.secondary=Max(site.secondary,other.width*.5f);
                }
                site.group=(Abs(RoundToInt(loc.x*.011f))+Abs(RoundToInt(loc.y*.006f)))%Banks;
                sites.Add(site);
                for(int axis=0;axis<2;axis++)for(int s=-1;s<=1;s+=2){
                    Vector2 dir=(axis==0?site.along:site.along.Right())*s;
                    float sw=axis==0?site.primary:site.secondary;
                    Vector2 q=site.p-dir*(site.Edge(axis)+2.36f)+dir.Right()*(sw+1.23f);
                    if(!city.Clear(q,.33f))continue;
                    Pole(q,dir,axis+site.group*2,sw);
                    var stop=site.p-dir*(site.Edge(axis)+4.07f)+dir.Right()*(sw*.5f);
                    var before=city.Near(stop,out var foot);
                    if(before!=null&&(foot-stop).sqrMagnitude<sw*sw&&site.Axis(before.dir)==axis)
                        ground.Strip(lines,stop,dir.Right(),Max(.54f,sw-.6f),.399f,.009f,0xf6f0dc);
                }
            }
            body.Spawn(root,"Опоры");
            lines.Spawn(root,"Стоп-линии");
            for(int j=0;j<lights.Length;j++)lights[j].Spawn(root,"Сигналы "+j);
            Tick(0);
        }
        void Pole(Vector2 basePos,Vector2 dir,int axis,float span)
        {
            float y=city.Y(basePos);
            var col=RGB(0x454e56);var right=dir.Right();
            var up=Vector3.up;
            body.Tube(basePos.At(y-.17f),basePos.At(y+6.46f),.138f,.079f,col,7);
            body.Tube(basePos.At(y-.18f),basePos.At(y+.8f),.212f,.167f,col,7);
            var tip=basePos-right*(span*.65f+1.16f);
            body.Tube(basePos.At(y+6.32f),tip.At(y+6.32f),.078f,.067f,col,6);
            body.Tube(basePos.At(y+5.33f),(basePos-right*1.52f).At(y+6.32f),.044f,.039f,col,5);
            Housing(tip,y+5.794f,dir,axis,1f);
            Housing(basePos-dir*.22f,y+3.031f,dir,axis,.84f);
            // A small pedestrian repeater faces people crossing to this side.
            var edge=basePos-right*.196f;
            body.Box(edge,y+2.16f,.357f,.594f,.19f,dir,RGB(0x151f28),true);
            var ped=edge-right*.109f;
            int opposing=axis^1;
            for(int j=0;j<2;j++){
                var bulb=lights[opposing*3+j*2];float py=y+2.026f+(1-j)*.261f;
                Color32 white=RGB(0xffffff);
                bulb.Box(ped,py+.079f,.059f,.055f,.015f,dir,white);
                bulb.Box(ped,py+.008f,.049f,.081f,.015f,dir,white);
                for(int s=-1;s<=1;s+=2){
                    bulb.Tube((ped+dir*(s*.012f)).At(py-.018f),(ped+dir*(s*(j==1?.061f:.023f))).At(py-.102f),.015f,.014f,white,4);
                    bulb.Tube(ped.At(py+.028f),(ped+dir*(s*(j==1?.082f:.042f))).At(py-.018f),.016f,.013f,white,4);
                }
            }
        }
        void Housing(Vector2 p,float y,Vector2 dir,int axis,float s)
        {
            var right=dir.Right();
            var front=p-dir*(s*.191f);
            body.Box(p,y,.598f*s,1.465f*s,.342f*s,right,RGB(0x111920),true);
            body.Box(p+dir*(.05f*s),y,.686f*s,1.533f*s,.117f*s,right,RGB(0xe4e1d4),true);
            for(int j=0;j<3;j++){
                float h=y+(1-j)*.446f*s;
                body.Box(front-dir*(.048f*s),h+.205f*s,.467f*s,.047f*s,.242f*s,right,RGB(0x202633),true);
                var b=lights[axis*3+j];var center=front.At(h);
                Vector3 former=center+Vector3.up*(s*.189f);
                for(int k=1;k<=12;k++){
                    float a=PI*k/6;
                    var pt=(front+right*(s*.189f*Sin(a))).At(h+Cos(a)*.189f*s);
                    b.Tri(center,former,pt,-dir.At(0),RGB(0xffffff));
                    former=pt;
                }
            }
        }
        public Junction Nearest(Vector2 p,float radius)
        {
            Junction hit=null;float best=radius*radius;
            foreach(var j in sites){
                var d=(p-j.p).sqrMagnitude;
                if(d<best){best=d;hit=j;}
            }
            return hit;
        }
        public float Phase(int axis)=>Repeat(clock+(axis&1)*12+(axis>>1)*4.65f,24);
        public int ColorAt(int axis){float t=Phase(axis);return t<9.5f?2:t<11.4f?1:0;}
        public bool Walk(Junction s,Vector2 across,float seconds)
        {
            if(s==null)return true;
            return Phase(s.group*2+s.Axis(across))+seconds<11.21f;
        }
        public void Tick(float dt)
        {
            clock=Repeat(clock+dt,24);
            for(int k=0;k<Banks;k++){
                int state=ColorAt(2*k)*3+ColorAt(2*k+1);
                if(state==previous[k])continue;
                previous[k]=state;
                for(int j=k*6;j<k*6+6;j++){
                    int lamp=j%3;
                    Color c=RGB(lamp==0?0xff1525:lamp==1?0xffb420:0x11ff79);
                    bool on=ColorAt(j/3)==lamp;
                    bulbs[j].SetColor("_Tint",on?c*1.47f:c*.218f);
                }
            }
        }
        // Positive distance to the stop line, or infinity if the lane is open.
        public float StopLine(Vector2 pos,Vector2 dir,float speed)
        {
            float closest=1000;
            foreach(var j in sites){
                var d=j.p-pos;
                if(d.sqrMagnitude>55*55)continue;
                int axis=j.Axis(dir),c=ColorAt(axis+j.group*2);
                if(c==2)continue;
                float t=Vector2.Dot(d,dir)-j.Edge(axis)-5.9f;
                if(t<-.8f||t>42||c==1&&t<speed*.46f)continue;
                if(Abs(Vector2.Dot(d,dir.Right()))>j.Edge(1-axis)+1.66f)continue;
                closest=Min(closest,Max(0,t));
            }
            return closest;
        }
    }
}
