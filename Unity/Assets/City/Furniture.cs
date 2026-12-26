using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        // For collision, a parked car is a short capsule in the street plane.
        // No per-object rigidbodies or permanently resident city-wide props.
        readonly struct Obstacle
        {
            public readonly Vector2 p,dir;
            public readonly float radius,half;
            public readonly bool low;
            public Obstacle(Vector2 p,float r,Vector2 d,float length,bool low)
            {
                this.p=p;radius=r;dir=d;half=length;this.low=low;
            }
            public bool Resolve(ref Vector2 q,float r)
            {
                float width=r+radius;
                var diff=q-p;
                if(diff.sqrMagnitude>(width+half)*(width+half))return false;
                if(half>0)diff-=dir*Clamp(Vector2.Dot(dir,diff),-half,half);
                if(diff.sqrMagnitude>=width*width)return false;
                q+=(diff.sqrMagnitude<.000001f?Vector2.right:diff.normalized)*(width+.005f-diff.magnitude);return true;
            }
        }
        struct Item
        {
            public int index;
            public Matrix4x4 matrix;
            public Vector2 p;
        }
        sealed class Instances
        {
            public Mesh mesh;
            public RenderParams settings;
            public int count;
            public readonly Matrix4x4[] m=new Matrix4x4[128];
            public void Submit()
            {
                if(count==0)return;
                if(SystemInfo.supportsInstancing)Graphics.RenderMeshInstanced(settings,mesh,0,m,count);
                else for(int i=0;i<count;i++)Graphics.RenderMesh(settings,mesh,0,m[i]);
                count=0;
            }
        }
        readonly Instances[] furniture=new Instances[13];
        void InitFurniture()
        {
            var names=new[]{"seat","playground","patio","traffic0","traffic1","traffic3","traffic4","traffic5",
                "distant0","distant1","distant3","distant4","distant5"};
            for(int j=0;j<names.Length;j++){
                var a=art.parts[names[j]][0];
                furniture[j]=new Instances{mesh=a.mesh,settings=new RenderParams(a.material){
                    shadowCastingMode=ShadowCastingMode.On,receiveShadows=true,
                    lightProbeUsage=LightProbeUsage.Off,reflectionProbeUsage=ReflectionProbeUsage.Off
                }};
            }
        }
        void PlaceItem(int index,Vector2 p,Vector2 forward,float y,float radius,float half)
        {
            float yaw=Angle(forward);
            tile.decor.Add(new Item{index=index,p=p,matrix=Matrix4x4.TRS(city.Pos(p,y),city.Ground(p,yaw),Vector3.one)});
            tile.blocks.Add(new Obstacle(p,radius,index==0?forward.Right():forward,half,index==0));
            ao.Shadow(p,city.Y(p)+.003f,index==0?1.83f:index==1?3.7f:index==2?1.78f:1.55f,
                index==0?.97f:index==1?2.54f:index==2?1.42f:3.26f,forward.Right(),index>=3?.89f:.5f,14);
        }
        void CollectFurniture(Tile part,Vector2 eye,Vector2 dir)
        {
            foreach(var s in part.decor){
                var d=s.p-eye;
                float r=level==0?108:level==1?178:229;
                if(d.sqrMagnitude>r*r||d.sqrMagnitude>2240&&Vector2.Dot(dir,d)<-9)continue;
                float nearest=level==0?32f:level==1?61f:86f;
                var item=furniture[s.index+(s.index>=3&&d.sqrMagnitude>nearest*nearest?5:0)];
                item.m[item.count++]=s.matrix;
                if(item.count==item.m.Length)item.Submit();
            }
        }
        public bool ResolveObstacles(ref Vector2 p,float radius,bool jump=false)
        {
            int x=Survey.Grid(p.x),z=Survey.Grid(p.y);
            bool touched=false;
            for(int i=x-1;i<=x+1;i++)for(int j=z-1;j<=z+1;j++){
                if(!live.TryGetValue(Survey.Key(i,j),out var t))continue;
                foreach(var obj in t.blocks)if((!jump||!obj.low)&&obj.Resolve(ref p,radius))touched=true;
            }
            return touched;
        }
        bool Approach(Vector2 p,float radius)
        {
            // Reserve approaches on both sides of each pickup and destination.
            foreach(var s in city.stops)if((s.point-p).sqrMagnitude<radius*radius)return true;
            return false;
        }
        bool Available(Vector2 p,float r,float setback)
        {
            if(Reserved(p)||Approach(p,r+5.1f)||!city.Clear(p,r+.29f)||ResolveObstacles(ref p,r))return false;
            foreach(var road in city.At(p).streets)
                if((road.Closest(p)-p).sqrMagnitude<Pow(road.width*.5f+setback,2))return false;
            return true;
        }
        void Roadside(Road road,float pavement)
        {
            var random=new Rand(220471*RoundToInt(road.mid.y*8)+971*RoundToInt(road.mid.x*11));
            if(road.walk||road.length<13||road.type==7||road.type>6)return;
            var dir=road.dir;var side=road.side;
            int sign=random.Next()<.5f?-1:1;
            for(float k=7.1f;k<road.length-5;k+=random.Range(7.6f,12.41f)){
                if(random.Next()>.57f)continue;
                bool seat=pavement>1.3f&&random.Next()<.39f;
                Vector2 p=road.a.p+dir*k+side*(sign*(road.width*.5f+pavement+(seat?.49f:1.522f)));
                if(!Available(p,seat?1.69f:2.61f,seat?1.48f:1.36f))continue;
                if(seat){
                    Pave(p,dir,4.27f,1.98f,-.062f,0xe3d7c8,.168f);
                    PlaceItem(0,p,side*sign,-.04f,.41f,1.04f);
                }else{
                    if(random.Next()<.31f)continue;
                    float width=3.126f;
                    ground.Strip(asphalt,p,dir,6.127f,width,-.052f,0xb7bdca,.125f);
                    tile.paths.Add(new Walkway(p,dir,6.73f,width+.421f));
                    var curb=p+side*(sign*(width*.5f+.057f));
                    ground.Strip(paving,curb,dir,6.26f,.214f,-.044f,0xe2dbcd,.214f);
                    if(pavement>.5f){
                        var join=p-side*(sign*(width*.5f+.142f));
                        Pave(join,dir,6.071f,.461f,-.06f,0xddd4c6,.192f);
                    }
                    for(int e=-1;e<=1;e+=2)
                        ground.Strip(decals,p+dir*(e*2.942f),side,width-.151f,.112f,-.031f,0xeae3d5);
                    PlaceItem(3+random.Pick(5),p,dir*sign,-.039f,.963f,1.34f);
                }
                sign=-sign;
            }
        }
        void Courtyard(Outline building,Vector2 wall,Vector2 normal,Vector2 axis,float length)
        {
            if(length<16||building.levels<3||building.type!=2)return;
            var r=new Rand(17861*building.id+5769);
            var p=wall+normal*3.13f+axis*(r.Next()>.5f?5.3f:-5.3f);
            if(Available(p,1.89f,.718f)){
                Pave(p,axis,3.98f,1.623f,-.061f,0xf0eee7,.186f);
                PlaceItem(0,p,-normal,-.045f,.397f,.994f);
            }
            if(r.Next()>.37f)return;
            var yard=wall+normal*12.67f;
            if(Available(yard,5.4f,5.16f)){
                Pave(yard,axis,10.06f,7.88f,-.083f,0xf9d9a8,.177f);
                PlaceItem(1,yard,normal,-.062f,1.28f,0);
                tile.blocks.Add(new Obstacle(yard-axis*2.41f,.42f,axis,1.18f,true));
            }
        }
    }
}
