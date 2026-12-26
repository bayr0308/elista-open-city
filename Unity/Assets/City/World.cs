using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        sealed class Tile
        {
            public Transform root;
            public Cell cell;
            public bool detail;
            public readonly List<Mesh> owned=new();
            public readonly List<Sprout> plants=new();
            public readonly List<Walkway> paths=new();
            public readonly List<Obstacle> blocks=new();
            public readonly List<Item> decor=new();
            public readonly List<Vector4> sources=new();
            public void Release(){
                Object.Destroy(root.gameObject);
                foreach(var m in owned)Object.Destroy(m);
            }
        }
        struct Sprout
        {
            public Matrix4x4 transform;
            public Vector2 pos;
            public int type;
        }
        struct Request
        {
            public Cell cell;
            public bool detail;
            public float dist;
        }
        readonly Transform root;
        readonly Survey city;
        readonly Catalog art;
        readonly Drape ground;
        readonly Light sun;
        #if UNITY_EDITOR
        readonly float projectShadows,projectScale;
        readonly int projectMsaa;
        #endif
        readonly Dictionary<int,Tile> live=new();
        readonly List<Request> jobs=new();
        readonly List<int> expired=new();
        readonly Batch grass,paving,asphalt,flat,walls,brands,plates,decals,ao,lit,signs,water,pool,halo,interiors,cover;
        readonly Batch[] all;
        readonly Matrix4x4[][] trees=new Matrix4x4[9][];
        readonly int[] treeCounts=new int[9];
        readonly RenderParams[] modes=new RenderParams[9];
        readonly List<(Transform obj,Vector2 loc)> fixedModels=new();
        Tile tile;
        Vector2 last=new(99999,0);
        int level=1,time=-1;
        float elapsed,drumSpeed;
        readonly Transform drum;
        public int Pending=>jobs.Count;
        public int Active=>live.Count;
        public World(Survey survey,Catalog catalog,Transform scene,Light key)
        {
            #if UNITY_EDITOR
            if(GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset rp){
                projectShadows=rp.shadowDistance;projectScale=rp.renderScale;
                projectMsaa=rp.msaaSampleCount;
            }
            #endif
            city=survey;art=catalog;sun=key;root=Parent("Элиста",scene);ground=new Drape(city);
            grass=new Batch(art.Mat("grass"),true);
            paving=new Batch(art.Mat("tile"),true);
            asphalt=new Batch(art.Mat("street"),true);
            flat=new Batch(art.Mat("flat"),false,true);
            walls=new Batch(art.Mat("facade"),true,true);
            decals=new Batch(art.Mat("decal"));
            brands=new Batch(art.Mat("brands"),true);
            plates=new Batch(art.Mat("numbers"),true);
            signs=new Batch(art.Mat("sign"),true);
            lit=new Batch(art.Mat("lit"));
            water=new Batch(art.Mat("water"));
            ao=new Batch(art.Mat("ao"));
            pool=new Batch(art.Mat("pool"),true);
            halo=new Batch(art.Mat("halo"),true);
            interiors=new Batch(art.Mat("interior","Shop"),true);
            cover=new Batch(art.Mat("roof"),true,true);
            all=new[]{grass,paving,asphalt,water,flat,walls,decals,brands,plates,lit,ao,signs,pool,halo,interiors,cover};
            for(int j=0;j<9;j++){
                trees[j]=new Matrix4x4[128];
                modes[j]=new RenderParams(art.parts["tree"+j][0].material){
                    receiveShadows=j<6,shadowCastingMode=j<3?ShadowCastingMode.On:ShadowCastingMode.Off,
                    layer=0,lightProbeUsage=LightProbeUsage.Off,reflectionProbeUsage=ReflectionProbeUsage.Off
                };
            }
            InitFurniture();
            foreach(var o in city.custom){
                var obj=art.Create(o.key,root);
                var absolute=o.key=="plaza"||o.key=="fence";
                obj.Move(absolute?Vector3.zero:city.Pos(o.p),Turn(o.yaw));
                if(o.key=="pagoda")drum=art.Create("drum",obj.root).root;
                if(!absolute)fixedModels.Add((obj.root,o.p));
                if(o.key=="fence")fixedModels.Add((obj.root,new Vector2(1100,-176)));
            }
            RenderSettings.skybox=art.sky;
            RenderSettings.sun=sun;
            RenderSettings.fog=false;
            RenderSettings.ambientMode=AmbientMode.Trilight;
            sun.type=LightType.Directional;
            sun.shadowBias=.36f;sun.shadowNormalBias=.335f;
            sun.shadowStrength=.915f;
        }
        public void Spin(){drumSpeed=690;}
        public void RestoreSettings()
        {
            ReleaseMirror();
            if(horizonMap)Object.Destroy(horizonMap);
            #if UNITY_EDITOR
            if(GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset rp && projectMsaa>0){
                rp.renderScale=projectScale;rp.shadowDistance=projectShadows;rp.msaaSampleCount=projectMsaa;
            }
            #endif
        }
        public void Quality(int q)
        {
            level=Clamp(q,0,2);
            sun.shadows=q==0?LightShadows.None:LightShadows.Soft;
            Shader.SetGlobalFloat("_Detail",q);
            Shader.SetGlobalFloat("_ElistaFog",q==0?.00347f:q==1?.00213f:.00179f);
            if(GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset rp){
                rp.shadowDistance=q==0?0:q==1?83:117;
                rp.renderScale=q==0?.8f:q==1?.92f:1f;
                rp.msaaSampleCount=q==0?1:4;
            }
            last=new Vector2(99999,0);
        }
        public void Day(int t)
        {
            if(time==t)return;
            time=t;
            bool night=t==2,evening=t==1;
            // The camera looks north-east on Lenin Square. The evening sun is
            // low and to the left of the pagoda, leaving relief in the shadow.
            var dir=(night?new Vector3(-37,51,76):evening?new Vector3(9,19,96):new Vector3(43,72,-68)).normalized;
            sun.transform.rotation=Quaternion.LookRotation(-dir);
            sun.useColorTemperature=!night;
            sun.colorTemperature=night?6900:evening?3270:5530;
            sun.color=night?(Color)RGB(0x9abaff):Color.white;
            sun.intensity=night?.165f:evening?1.19f:1.04f;
            var sky=Linear(night?0x749af5:evening?0xffddda:0xacceff);
            var ambient=Linear(night?0x735c94:evening?0xfba074:0xf1d1b3);
            var horizon=Linear(night?0x393e60:evening?0xffc893:0xcadff1);
            float strength=night?.158f:evening?.386f:.441f;
            RenderSettings.ambientSkyColor=sky;RenderSettings.ambientGroundColor=ambient;
            RenderSettings.ambientEquatorColor=horizon;
            sun.shadowStrength=night?.57f:evening?.95f:.91f;
            Shader.SetGlobalVector("_SunPos",dir);
            Shader.SetGlobalFloat("_SunYaw",Atan2(dir.x,dir.z));
            Shader.SetGlobalVector("_ElistaHaze",horizon);
            Shader.SetGlobalVector("_ElistaFill",ambient*strength);
            Shader.SetGlobalVector("_ElistaSky",sky*strength);
            Shader.SetGlobalTexture("_SkyStrip",art.Atmosphere(!evening));
            Shader.SetGlobalFloat("_Night",night?1:evening?.315f:0);
            Shader.SetGlobalFloat("_Sunset",evening?1:0);
        }
        public void Stream(Vector2 p,bool instant=false)
        {
            if(instant||(p-last).sqrMagnitude>24*24){
                last=p;jobs.Clear();expired.Clear();
                float radius=level==0?423:level==1?606:750;
                float high=level==0?159:level==1?233:296;
                foreach(var entry in live)if((entry.Value.cell.center-p).sqrMagnitude>(radius+98)*(radius+98))expired.Add(entry.Key);
                foreach(int key in expired){live[key].Release();live.Remove(key);}
                RefreshLandmarks(p);
                for(int i=Survey.Grid(p.x-radius);i<=Survey.Grid(p.x+radius);i++)
                for(int j=Survey.Grid(p.y-radius);j<=Survey.Grid(p.y+radius);j++){
                    var cell=city.At(i,j);float d=(cell.center-p).magnitude;
                    if(d>radius)continue;
                    bool detail=d<high;
                    if(live.TryGetValue(Survey.Key(i,j),out var old)&&(old.detail==detail||old.detail&&d<high+65))continue;
                    jobs.Add(new Request{cell=cell,detail=detail,dist=d+(old!=null?84:0)});
                }
                jobs.Sort((a,b)=>b.dist.CompareTo(a.dist));
            }
            float stop=Time.realtimeSinceStartup+(instant?.48f:.0038f);
            int steps=instant?24:3;
            while(jobs.Count>0&&steps-->0){
                int j=jobs.Count-1;
                var entry=jobs[j];jobs.RemoveAt(j);
                Build(entry.cell,entry.detail);
                if(Time.realtimeSinceStartup>stop&&(!instant||entry.dist>207))break;
            }
        }
        void Build(Cell cell,bool detail)
        {
            int key=Survey.Key(cell.x,cell.z);
            if(live.TryGetValue(key,out var old))old.Release();
            live[key]=tile=new Tile{cell=cell,detail=detail,root=Parent("Квартал "+cell.x+" "+cell.z,root)};
            foreach(var m in all)m.Clear();
            float x=cell.x*Survey.Size,z=cell.z*Survey.Size;
            for(float q=z;q<z+Survey.Size;q+=20)for(float u=x;u<x+Survey.Size;u+=20){
                var a=city.Pos(new Vector2(u,q),-.17f);
                var b=city.Pos(new Vector2(u+20,q),-.17f);
                var c=city.Pos(new Vector2(u+20,q+20),-.17f);
                var d=city.Pos(new Vector2(u,q+20),-.17f);
                float factor=.93f+.062f*Cos(u*.022f+q*.007f)*Sin(q*.028f)+.04f*Sin(u*.045f+q*.071f);
                var tint=new Color32((byte)Min(255,253*factor),(byte)Min(255,249*factor),(byte)(229*factor),255);
                grass.Tri(a,b,c,Vector3.Cross(b-a,c-a).normalized,tint,.08333f);
                grass.Tri(a,c,d,Vector3.Cross(c-a,d-a).normalized,tint,.08333f);
            }
            foreach(var o in cell.ground){
                if(o.type==1)ground.Area(water,o,x,z,-.107f,0x5696a4,0);
                else if(o.type==2||o.type==3)ground.Area(grass,o,x,z,-.121f,o.type==2?0xb3e69c:0xa2e38c,.08333f);
                else ground.Area(paving,o,x,z,-.088f,0xf2eee3,.178f);
            }
            var rnd=new Rand(7853*cell.x+2371*cell.z+1263);
            foreach(var r in cell.roads)Street(r,detail,ref rnd);
            foreach(var o in cell.buildings)if(!o.fixedModel)House(o,detail);
            if(detail){
                PlazaLights(cell);
                Arcade(cell);Sidewalk(cell);
                Fountains(cell);Shore(cell);
                Details(cell);
                foreach(var r in cell.roads)Roadside(r,r.type<=3?2.54f:r.type<=5||r.width>7.5f?1.66f:0);
            }
            foreach(var t in cell.trees)Plant(t.pos,t.height,t.poplar,true);
            for(int k=0;k<(cell.ground.Count>0?146:21);k++){
                var a=new Vector2(x+rnd.Next()*Survey.Size,z+rnd.Next()*Survey.Size);
                if(Reserved(a)||!city.Clear(a,2.1f))continue;
                if(city.Near(a,out var lane,true)!=null&&Vector2.Distance(lane,a)<4.4f)continue;
                bool park=false;foreach(var o in cell.ground)if(o.type==2&&o.Contains(a)){park=true;break;}
                if(!park&&k>13)continue;
                Plant(a,rnd.Range(5.1f,10.6f),rnd.Next()<.19f,detail);
            }
            if(cell.x==-1&&cell.z==0){
                Vector2 rack=new(-6.23f,19.37f);
                tile.blocks.Add(new Obstacle(rack,.47f,new Vector2(.974f,-.223f),1.27f,true));
                tile.blocks.Add(new Obstacle(rack+new Vector2(2.42f,-.5f),.586f,Vector2.zero,0,false));
                var racks=art.Create("racks",tile.root);
                racks.Move(city.Pos(rack,-.045f),Turn(.225f));
                var locker=art.Create("kiosk",tile.root);
                locker.Move(city.Pos(rack+new Vector2(2.42f,-.5f)),Turn(.225f));
                Vector2 ax=new(Cos(.225f),-Sin(.225f));
                brands.Face(rack+ax.Right()*-.468f,city.Y(rack)+2.17f,ax,2.94f,.49f,RGB(0xffffff),Banner(9));
                brands.Face(rack+new Vector2(2.42f,-.5f)+ax.Right()*.385f,city.Y(rack)+1.481f,ax,.968f,.183f,RGB(0xffffff),Banner(9));
            }
            foreach(var m in all)if(m.pos.Count>0)tile.owned.Add(m.Spawn(tile.root,m.material.name,m==water?WaterLayer:0));
            tile=null;
        }
        static bool Reserved(Vector2 a)
        {
            if(Abs(a.x+426)<33&&Abs(a.y+1541)<24)return true;
            if(Abs(.975f*a.x-.222f*a.y)<42&&Abs(.222f*a.x+.975f*a.y-10)<54)return true;
            return (a-new Vector2(1098,-182)).sqrMagnitude<77*77||(a-new Vector2(2191,1186)).sqrMagnitude<43*43||
                 (a-new Vector2(-139,29)).sqrMagnitude<18*18||(a-new Vector2(65,82)).sqrMagnitude<18*18;
        }
        void Plant(Vector2 p,float h,bool pop,bool detail)
        {
            if(Abs(p.x-1128)<9.2f&&Abs(p.y+62)<16)return;
            if(detail){
                if(Approach(p,5.03f)||ResolveObstacles(ref p,.93f))return;
                tile.blocks.Add(new Obstacle(p,Clamp(h*.018f,.099f,.206f),Vector2.zero,0,false));
            }
            int seed=FloorToInt(p.x*47)*1847+FloorToInt(p.y*203)*2209;
            var r=new Rand(seed);float w=h*r.Range(.87f,1.12f);
            tile.plants.Add(new Sprout{pos=p,type=pop?2:r.Pick(2),transform=Matrix4x4.TRS(city.Pos(p,-.155f),
                Quaternion.Euler(0,r.Next()*360,0),new Vector3(w,h,w))});
            if(detail){
                float s=h*(pop?.22f:.39f);
                ao.Shadow(p,city.Y(p)-.08f,s,s,Vector2.right,.32f,9);
            }
        }
        void SendTrees(int k)
        {
            var part=art.parts["tree"+k][0];
            int n=treeCounts[k];
            if(n<=0)return;
            if(SystemInfo.supportsInstancing)Graphics.RenderMeshInstanced(modes[k],part.mesh,0,trees[k],n);
            else for(int j=0;j<n;j++)Graphics.RenderMesh(modes[k],part.mesh,0,trees[k][j]);
            treeCounts[k]=0;
        }
        public void Draw(float dt,Camera cam)
        {
            elapsed+=dt;Shader.SetGlobalFloat("_ElistaTime",elapsed);
            if(drumSpeed>1){drum.Rotate(0,drumSpeed*dt,0);drumSpeed*=Exp(-1.28f*dt);}
            var eye=cam.transform.position.South();
            UpdateLights(cam.transform.position,dt);
            Reflect(cam);
            var dir=cam.transform.forward.South().normalized;
            float limit=level==0?292:level==1?462:583;
            float close=level==0?16:level==1?42:60,mid=level==0?64:level==1?123:175;
            foreach(var item in live.Values){
                if((item.cell.center-eye).sqrMagnitude>(limit+103)*(limit+103))continue;
                if(item.detail)CollectFurniture(item,eye,dir);
                foreach(var t in item.plants){
                    var d=t.pos-eye;float d2=d.sqrMagnitude;
                    if(d2>limit*limit||d2>3000&&Vector2.Dot(dir,d)<-9)continue;
                    int idx=t.type+(d2<close*close?0:d2<mid*mid?3:6);
                    trees[idx][treeCounts[idx]++]=t.transform;
                    if(treeCounts[idx]==trees[idx].Length)SendTrees(idx);
                }
            }
            for(int k=0;k<9;k++)SendTrees(k);
            foreach(var batch in furniture)batch.Submit();
            Meadow(eye,dir,cam.transform.position.y-city.Y(eye));
        }
    }
}
