using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        const float PatchSize=10;
        sealed class Bed
        {
            public Vector2 mid;
            public readonly List<Sprout> sprouts=new(136);
        }
        readonly Instances[] herbs=new Instances[5];
        readonly Dictionary<int,Bed> pasture=new();
        readonly Stack<Bed> spare=new();
        readonly List<int> cleared=new();
        readonly List<(int i,int j,float d)> waiting=new();
        Vector2 meadowCenter=new(99999,0);
        int density=-1;
        void SeedGrass()
        {
            var mat=art.Mat("meadow");
            var shape=new Batch(mat,true);
            var rng=new Rand(1327);
            for(int j=0;j<herbs.Length;j++){
                shape.Clear();
                Color32 baseColor=RGB(j==0?0x42552a:j==2?0x685626:0x314123);
                Color32 light=RGB(j==0?0xa9bf58:j==2?0xf9d376:j==1?0x769336:0x9cad44);
                for(int k=0;k<57;k++){
                    var w=Forward(rng.Next()*2*PI);
                    var p=w*Sqrt(rng.Next())*rng.Range(.39f,.755f);
                    var side=Forward(rng.Next()*2*PI)*rng.Range(.012f,.026f);
                    Vector3 a=(p-side).At(0),b=(p+side).At(0);
                    var tip=(p+w*rng.Range(.026f,.183f)).At(rng.Range(.129f,.334f)+.041f*j);
                    Vector3 up=(w+side*7).At(1).normalized;
                    Color32 end=Color.Lerp(baseColor,light,rng.Range(.64f,1));
                    int start=shape.pos.Count;
                    shape.Vertex(a,up,baseColor);
                    shape.Vertex(b,up,baseColor);
                    shape.Vertex(tip,up,end,1,1);
                    shape.faces.Add(start);shape.faces.Add(start+1);shape.faces.Add(start+2);
                }
                if(j>2){
                    for(int f=0;f<6;f++){
                        var a=Forward(PI*rng.Next()*2);
                        var p=a*rng.Range(.02f,.498f);
                        var tip=(p+a*.088f).At(rng.Range(.31f,.565f));
                        var stem=a.Right()*.009f;
                        int k=shape.pos.Count;
                        shape.Vertex((p-stem).At(0),Vector3.up,baseColor);
                        shape.Vertex((p+stem).At(0),Vector3.up,baseColor);
                        shape.Vertex(tip,Vector3.up,light,1,1);
                        shape.faces.Add(k);shape.faces.Add(k+1);shape.faces.Add(k+2);
                        var white=RGB(j==4?0xff5731:f%2==0?0xffc333:0xfff7ce);
                        for(int petal=0;petal<6;petal++){
                            var dir=Forward(PI*petal/3);
                            var root=tip+dir.At(.43f)*.048f;
                            var sideways=dir.Right().At(0)*.021f;
                            k=shape.pos.Count;
                            shape.Vertex(tip,Vector3.up,RGB(0xe88720),1,1);
                            shape.Vertex(root-sideways,Vector3.up,white,1,1);
                            shape.Vertex(root+sideways,Vector3.up,white,1,1);
                            shape.faces.Add(k);shape.faces.Add(k+1);shape.faces.Add(k+2);
                        }
                    }
                }
                var mesh=new Mesh{name="Степные травы"};shape.Make(mesh);
                herbs[j]=new Instances{mesh=mesh,settings=new RenderParams(mat){
                    receiveShadows=true,shadowCastingMode=ShadowCastingMode.Off,lightProbeUsage=LightProbeUsage.Off,
                    reflectionProbeUsage=ReflectionProbeUsage.Off
                }};
            }
        }
        bool Grassy(Vector2 p,out float h,out bool park)
        {
            h=-.19f;park=false;
            var test=p;
            if(Reserved(p)||city.Resolve(ref test,.71f,false))return false;
            var cell=city.At(p);
            foreach(var r in cell.streets){
                float reach=r.length*.5f+16;
                if((r.mid-p).sqrMagnitude>reach*reach)continue;
                float padding=r.walk?.55f:r.type<=3?3.04f:r.type<=5||r.width>7.5f?2.16f:.77f;
                float edge=r.width*.5f+padding;
                if((r.Closest(p)-p).sqrMagnitude<edge*edge)return false;
            }
            foreach(var shape in cell.ground){
                if(!shape.Contains(p))continue;
                if(shape.type!=2&&shape.type!=3)return false;
                h=-.145f;park=shape.type==2;
            }
            foreach(var path in patchPaths)if(path.Inside(p))return false;
            if(Approach(p,4.1f))return false;
            foreach(var o in cell.walls)if(o.door>=0){
                var door=city.stops[o.door];
                Vector2 v=p-door.wall;
                if(Abs(Vector2.Dot(v,door.normal.Right()))<3.19f&&Vector2.Dot(v,door.normal)>0&&v.sqrMagnitude<96)return false;
            }
            return true;
        }
        void PlantPatch(int i,int j)
        {
            Bed patch=spare.Count>0?spare.Pop():new Bed();
            patch.sprouts.Clear();
            patch.mid=new Vector2((i+.5f)*PatchSize,(j+.5f)*PatchSize);
            pasture.Add(Survey.Key(i,j),patch);
            patchPaths.Clear();
            foreach(var t in live.Values){
                if(!t.detail||t.paths.Count==0||(t.cell.center-patch.mid).sqrMagnitude>211*211)continue;
                foreach(var path in t.paths)if(path.Near(patch.mid))patchPaths.Add(path);
            }
            var rng=new Rand(349725*i+93815*j+719);
            int steps=level==1?10:13;
            for(int m=0;m<steps*steps;m++){
                var p=new Vector2(i+(m%steps+rng.Next())/steps,j+(m/steps+rng.Next())/steps)*PatchSize;
                if(!Grassy(p,out float bottom,out bool park))continue;
                float thicket=.42f+.26f*Sin(.486f*p.x+.195f*p.y)+.22f*Cos(.63f*p.y);
                if(thicket<.173f&&rng.Next()<.52f)continue;
                float scale=rng.Range(.61f,1.055f)+thicket*.38f;
                int type=rng.Next()<.073f?(rng.Next()<.34f?4:3):!park&&rng.Next()>.81f?2:rng.Pick(2);
                float yscale=(park?1.12f:.91f)*scale;
                var mtx=Matrix4x4.TRS(city.Pos(p,bottom),Turn(rng.Next()*2*PI),new Vector3(scale*1.19f,yscale,scale*1.19f));
                patch.sprouts.Add(new Sprout{pos=p,type=type,transform=mtx});
            }
        }
        void Meadow(Vector2 eye,Vector2 look,float high)
        {
            if(level==0||!SystemInfo.supportsInstancing||high>27)return;
            if(herbs[0]==null)SeedGrass();
            if((meadowCenter-eye).sqrMagnitude>5.85f*5.85f||level!=density){
                cleared.Clear();
                foreach(var set in pasture)if(density!=level||(set.Value.mid-eye).sqrMagnitude>63*63)cleared.Add(set.Key);
                foreach(var k in cleared){spare.Push(pasture[k]);pasture.Remove(k);}
                waiting.Clear();
                density=level;meadowCenter=eye;
                int u=FloorToInt(eye.x/PatchSize),v=FloorToInt(eye.y/PatchSize);
                for(int i=u-6;i<=u+6;i++)for(int j=v-6;j<=v+6;j++){
                    int key=Survey.Key(i,j);
                    if(pasture.ContainsKey(key))continue;
                    var off=new Vector2((i+.5f)*PatchSize,(j+.5f)*PatchSize)-eye;
                    if(off.sqrMagnitude>56*56)continue;
                    waiting.Add((i,j,off.sqrMagnitude-Max(0,Vector2.Dot(look,off))*8));
                }
                waiting.Sort((a,b)=>b.d.CompareTo(a.d));
            }
            float stop=Time.realtimeSinceStartup+.00155f;
            for(int k=0;k<5&&waiting.Count>0;k++){
                var w=waiting[^1];waiting.RemoveAt(waiting.Count-1);
                PlantPatch(w.i,w.j);
                if(Time.realtimeSinceStartup>stop)break;
            }
            foreach(var patch in pasture.Values){
                var offset=patch.mid-eye;
                if(offset.sqrMagnitude>54*54||Vector2.Dot(offset,look)<-9)continue;
                foreach(var plant in patch.sprouts){
                    var d=plant.pos-eye;
                    if(d.sqrMagnitude>47*47||Vector2.Dot(d,look)<-1.6f)continue;
                    var pool=herbs[plant.type];
                    pool.m[pool.count++]=plant.transform;
                    if(pool.count==pool.m.Length)pool.Submit();
                }
            }
            foreach(var batch in herbs)batch.Submit();
        }
    }
}
