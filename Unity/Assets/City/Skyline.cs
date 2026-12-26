using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    // At altitude keep the survey's actual footprints and roads to the horizon.
    // Each distant mesh covers nine ordinary cells and occupies one draw call.
    internal sealed partial class World
    {
        const int Sector=Survey.Size*3;
        sealed class HorizonBlock
        {
            public Transform root;
            public Mesh mesh;
            public Vector2 mid;
            public void Release(){Object.Destroy(root.gameObject);Object.Destroy(mesh);}
        }
        struct Distant
        {
            public int u,z;
            public Vector2 center;
            public float order;
        }
        readonly Dictionary<int,HorizonBlock> outskirts=new();
        readonly List<Distant> distant=new();
        readonly List<int> unload=new();
        Material skylineMaterial;
        Batch scenery;
        float air,fade,rest,secondary,prepared;
        Vector2 farCenter=new(99999,0);
        bool inSky;
        void RefreshLandmarks(Vector2 p)
        {
            float reach=inSky?2640:level==0?513:level==1?696:840;
            foreach(var item in fixedModels)item.obj.gameObject.SetActive((item.loc-p).sqrMagnitude<reach*reach);
        }
        public float SkyView(Vector2 eye,Vector2 heading,float height,bool wide,float dt)
        {
            if(wide!=inSky){
                inSky=wide;RefreshLandmarks(eye);
                farCenter.x=99999;
                if(wide){rest=0;fade=prepared=0;}
                foreach(var block in outskirts.Values)block.root.gameObject.SetActive(wide);
            }
            if(!wide){
                Shader.SetGlobalFloat("_Flight",0);
                if(outskirts.Count>0&&(rest+=dt)>9){
                    int key=0;
                    foreach(var item in outskirts){key=item.Key;item.Value.Release();break;}
                    outskirts.Remove(key);
                }
                return 780;
            }
            if(scenery==null){
                skylineMaterial=art.Mat("panorama");
                scenery=new Batch(skylineMaterial,true);
            }
            float radius=level==0?1460:level==1?2040:2470;
            float radius2=radius+Sector*.71f;
            float near=(level==0?423:level==1?606:750)-68;
            skylineMaterial.SetVector("_District",new Vector4(last.x,last.y,near,0));
            if((eye-farCenter).sqrMagnitude>107*107||secondary!=radius){
                farCenter=eye;secondary=radius;
                distant.Clear();unload.Clear();
                foreach(var entry in outskirts)if((entry.Value.mid-eye).sqrMagnitude>(radius2+190)*(radius2+190))unload.Add(entry.Key);
                foreach(var k in unload){outskirts[k].Release();outskirts.Remove(k);}
                for(int u=FloorToInt((eye.x-radius2)/Sector);u<=FloorToInt((eye.x+radius2)/Sector);u++)
                for(int z=FloorToInt((eye.y-radius2)/Sector);z<=FloorToInt((eye.y+radius2)/Sector);z++){
                    if(outskirts.ContainsKey(Survey.Key(u,z)))continue;
                    var m=new Vector2((u+.5f)*Sector,(z+.5f)*Sector);
                    float d=(eye-m).magnitude;
                    if(d>radius2||d<near-334)continue;
                    float bias=Max(0,-Vector2.Dot(m-eye,heading))*.69f;
                    distant.Add(new Distant{u=u,z=z,center=m,order=d+bias});
                }
                distant.Sort((a,b)=>b.order.CompareTo(a.order));
            }
            int steps=level==0?2:4;
            float stop=Time.realtimeSinceStartup+.0028f;
            while(distant.Count>0&&steps-->0){
                int j=distant.Count-1;
                MakeBlock(distant[j]);
                distant.RemoveAt(j);
                if(Time.realtimeSinceStartup>stop)break;
            }
            fade=Min(1,fade+dt*.85f);
            float progress=distant.Count>0?Clamp01((distant[^1].order-446)/(radius*.73f)):1;
            prepared=Max(prepared,SmoothStep(.15f,1,progress));
            air=SmoothStep(0,1,(height-6)/43f)*Min(fade,prepared);
            Shader.SetGlobalFloat("_Flight",air);
            return radius+203;
        }
        void MakeBlock(Distant d)
        {
            scenery.Clear();
            for(int i=d.u*3;i<d.u*3+3;i++)for(int j=d.z*3;j<d.z*3+3;j++){
                var cell=city.At(i,j);
                int first=scenery.pos.Count;
                var rnd=new Rand(i*317+479*j+9717);
                float left=Survey.Size*i,top=Survey.Size*j;
                for(int x=0;x<7;x++)for(int z=0;z<7;z++){
                    var a=new Vector2(left+20*x,top+20*z);
                    var b=a+Vector2.right*20;
                    var c=a+Vector2.one*20;
                    var e=a+Vector2.up*20;
                    int tint=0x969851;
                    if(cell.ground.Count>0)foreach(var g in cell.ground){
                        if(!g.Contains((a+c)*.5f))continue;
                        tint=g.type==1?0x59909b:g.type==2||g.type==3?0x7d9952:0xbdb9a4;break;
                    }
                    var color=(Color32)((Color)RGB(tint)*rnd.Range(.88f,1.05f));
                    scenery.Quad(city.Pos(a,-.52f),city.Pos(b,-.52f),city.Pos(c,-.52f),city.Pos(e,-.52f),Vector3.up,color);
                }
                foreach(var r in cell.roads){
                    if(r.walk||r.width<3)continue;
                    var n=r.side*(r.width*.54f);
                    int sections=Max(1,CeilToInt(r.length/18));
                    for(int s=0;s<sections;s++){
                        var a=r.a.p+r.dir*(r.length*s/sections);
                        var b=r.a.p+r.dir*(r.length*(s+1)/sections);
                        if(r.type<5&&r.width>4.5f){
                            var rim=n+r.side*1.45f;
                            scenery.Quad(city.Pos(a-rim,-.39f),city.Pos(a+rim,-.39f),city.Pos(b+rim,-.39f),city.Pos(b-rim,-.39f),
                                Vector3.up,RGB(0xafa08b));
                        }
                        scenery.Quad(city.Pos(a-n,-.285f),city.Pos(a+n,-.285f),city.Pos(b+n,-.285f),city.Pos(b-n,-.285f),
                            Vector3.up,RGB(r.type<4?0x55555a:0x797470));
                    }
                }
                foreach(var block in cell.buildings){
                    if(block.fixedModel||Abs(block.area)<14)continue;
                    var p=block.points;var ids=block.indices;
                    float y=city.Y(block.mid)+block.top-.587f;
                    float bottom=y-block.top-1.6f;
                    var color=RGB(block.levels>2?0xb7aba0:plaster[rnd.Pick(plaster.Length)]);
                    var roof=RGB(block.levels>2?0x77716b:roofs[rnd.Pick(roofs.Length)]);
                    for(int b=0,a=p.Length-1;b<p.Length;a=b++){
                        var line=(p[b]-p[a])*(block.area>0?-1:1);
                        var dir=line.normalized;
                        scenery.Face((p[a]+p[b])*.5f-dir.Right()*.06f,bottom,dir,line.magnitude,y-bottom,color);
                        if(line.sqrMagnitude>4){
                            var shade=dir.Right()*1.97f;
                            scenery.Quad(city.Pos(p[a],-.424f),city.Pos(p[b],-.424f),
                                city.Pos(p[b]+shade,-.424f),city.Pos(p[a]+shade,-.424f),Vector3.up,RGB(0x535540));
                        }
                    }
                    for(int n=0;n<ids.Length;n+=3)
                        scenery.Tri(p[ids[n]].At(y),p[ids[n+1]].At(y),p[ids[n+2]].At(y),Vector3.up,roof);
                }
                // Small faceted silhouettes at this scale break up blocks of greenery
                // without the cost of hundreds of distant alpha-tested leaf cards.
                for(int k=0;k<(cell.ground.Count==0?22:47);k++){
                    var p=new Vector2(left+rnd.Next()*140,top+rnd.Next()*140);
                    if(!city.Clear(p,1.8f))continue;
                    if(k>21){
                        bool park=false;
                        foreach(var g in cell.ground)if(g.type==2&&g.Contains(p)){park=true;break;}
                        if(!park)continue;
                    }
                    var r=city.Near(p,out var foot,false,false,false,13);
                    if(r!=null&&(p-foot).sqrMagnitude<Pow(r.width*.5f+2,2))continue;
                    float width=rnd.Range(2.1f,4.45f);
                    var shade=city.Pos(p,-.441f);var east=Vector3.right*width*.87f;var north=Vector3.forward*width;
                    scenery.Quad(shade+north,shade+east,shade-north,shade-east,Vector3.up,RGB(0x546036));
                    var low=city.Pos(p,1.66f);var peak=low+Vector3.up*rnd.Range(3.43f,7.16f);
                    var color=RGB(k%2==0?0x52632e:0x667835);
                    for(int s=0;s<4;s++){
                        var v=Forward(s*PI*.5f);
                        scenery.Tri(low+v.At(0)*width,low+v.Right().At(0)*width,peak,(v+v.Right()).At(.84f).normalized,color);
                    }
                }
                // Store the cell, rather than a distance per vertex. A whole roof
                // or road segment disappears atomically under its detailed copy.
                for(int k=first;k<scenery.uv.Count;k++)scenery.uv[k]=cell.center;
            }
            var blockRoot=Parent("Дальние кварталы",root);
            var mesh=scenery.Spawn(blockRoot,"Горизонт");
            outskirts[Survey.Key(d.u,d.z)]=new HorizonBlock{root=blockRoot,mesh=mesh,mid=d.center};
        }
    }
}
