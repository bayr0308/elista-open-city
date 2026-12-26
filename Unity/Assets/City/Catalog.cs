using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Elista
{
    // One convention at the GIS boundary: Vector2 = east, south. Unity = east, up, north.
    internal static class Geo
    {
        public static Vector3 At(this Vector2 p,float y) => new Vector3(p.x,y,-p.y);
        public static Vector2 South(this Vector3 p) => new Vector2(p.x,-p.z);
        public static Vector2 Right(this Vector2 p) => new Vector2(-p.y,p.x);
        public static Vector2 Forward(float yaw) => new Vector2(-Sin(yaw),-Cos(yaw));
        public static float Angle(Vector2 dir) => Atan2(-dir.x,-dir.y);
        public static Quaternion Turn(float yaw) => Quaternion.Euler(0,-yaw*Rad2Deg,0);
        public static float Diff(float a,float b) => Atan2(Sin(b-a),Cos(b-a));
        public static float Ease(float rate,float dt) => 1f-Exp(-rate*dt);
        public static Vector3 V3(this BinaryReader r) => new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
        public static Vector2 V2(this BinaryReader r) => new Vector2(r.ReadSingle(),r.ReadSingle());
        public static Quaternion Q(this BinaryReader r) => new Quaternion(r.ReadSingle(),r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
        public static string Str(this BinaryReader r) => Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
        public static Color32 RGB(int hex,byte alpha=255) => new Color32((byte)(hex>>16),(byte)(hex>>8),(byte)hex,alpha);
        public static Color Linear(int hex) => ((Color)RGB(hex)).linear;
        public static Transform Parent(string name,Transform parent=null)
        {
            var tr=new GameObject(name).transform;
            if(parent)tr.SetParent(parent,false);
            return tr;
        }
        public static BinaryReader Open(string name,int header)
        {
            var a=Resources.Load<TextAsset>(name);
            var rd=new BinaryReader(new MemoryStream(a.bytes,false));
            Resources.UnloadAsset(a);
            if(rd.ReadInt32()!=header)throw new InvalidDataException("Rebuild "+name+" with tools/bake.cjs");
            return rd;
        }
        public static void CheckEnd(this BinaryReader reader)
        {
            if(reader.BaseStream.Position!=reader.BaseStream.Length)throw new InvalidDataException("Incomplete city data");
        }
    }

    internal sealed class Clip
    {
        internal readonly Vector3[] points;
        internal readonly Quaternion[] rotations;
        public readonly int count;
        public readonly float period;
        public Clip(BinaryReader r,int length)
        {
            count=r.ReadByte();period=r.ReadSingle();
            points=new Vector3[length*count];rotations=new Quaternion[points.Length];
            for(int j=0;j<points.Length;j++){points[j]=r.V3();rotations[j]=r.Q();}
        }
    }

    internal sealed class Motion
    {
        readonly Transform[] bones;
        readonly string[] labels;
        public Transform Bone(string name)=>bones[System.Array.IndexOf(labels,name)];
        readonly Clip[] clips;
        readonly bool cyclist;
        readonly float factor;
        readonly Transform wheelF,wheelB,eyeL,eyeR,lowerLip;
        float phase,spin,blend;
        int previous;
        public Motion(Transform parent,Part m,SkinnedMeshRenderer smr)
        {
            labels=m.names;
            clips=m.clips;cyclist=clips.Length==1;factor=1/m.scale.y;
            bones=new Transform[m.names.Length];
            for(int j=0;j<bones.Length;j++){
                var t=bones[j]=Geo.Parent(m.names[j],m.parents[j]<0?parent:bones[m.parents[j]]);
                if(m.names[j]=="front wheel")wheelF=t;
                if(m.names[j]=="back wheel")wheelB=t;
                if(m.names[j]=="lid-1")eyeL=t;
                if(m.names[j]=="lid1")eyeR=t;
                if(m.names[j]=="lip")lowerLip=t;
            }
            smr.bones=bones;
            smr.rootBone=parent;
            smr.localBounds=new Bounds(Vector3.up, new Vector3(2.4f,2.7f,3.2f));
            Step(0,0,false);
        }

        // Apply after the baked body pose. The small blinks and speech
        // motion use existing bone weights and never allocate a new mesh.
        public void Expression(float phase,float talking=0)
        {
            if(!eyeL||!eyeR)return;
            float pulse=Repeat(phase+Sin(phase*.47f)*.398f,3.825f);
            float eye=1-.96f*SmoothStep(0,1,1-Abs(pulse-.887f)/.089f);
            eyeL.localScale=eyeR.localScale=new Vector3(1,eye,1);
            if(talking>.001f&&lowerLip){
                float syllable=Clamp01(.44f+.32f*Sin(phase*23)+.28f*Cos(phase*14));
                lowerLip.localPosition+=Vector3.down*(talking*.0067f*syllable);
            }
        }

        public void Step(float dt,float speed,bool airborne)
        {
            float s=Abs(speed)*factor;
            int k=cyclist?0:airborne?4:s<.24f?0:s<2.8f?1:s<6?2:3;
            var clip=clips[k];
            if(cyclist){
                phase+=dt*Min(9.1f,s*1.1f)*(airborne?.24f:1f)/(PI*2);
                spin+=dt*speed*factor/.342f;
            }else{
                float step=k==0||k==4?1:Clamp(s/(k==1?1.5f:k==2?4:8),.64f,1.38f);
                phase+=dt*step/clip.period;
            }
            phase-=Floor(phase);
            int a=(int)(phase*clip.count)%clip.count;
            int b=((a+1)%clip.count)*bones.Length;
            float w=phase*clip.count-a;
            a*=bones.Length;
            if(previous!=k){blend=0;previous=k;}
            blend=dt==0?1:Min(1,blend+dt*9.5f);
            for(int j=0;j<bones.Length;j++){
                var t=bones[j];
                var p=Vector3.LerpUnclamped(clip.points[a+j],clip.points[b+j],w);
                var q=Quaternion.SlerpUnclamped(clip.rotations[a+j],clip.rotations[b+j],w);
                if(blend<1){p=Vector3.Lerp(t.localPosition,p,blend);q=Quaternion.Slerp(t.localRotation,q,blend);}
                t.SetLocalPositionAndRotation(p,q);
            }
            if(cyclist)wheelF.localRotation=wheelB.localRotation=Quaternion.AngleAxis(spin*Rad2Deg,Vector3.right);
        }
    }

    internal sealed class Part
    {
        public string style,texture,label;
        public Vector3 pos,scale;
        public Quaternion rot;
        public Mesh mesh;
        public string[] names;
        public int[] parents;
        public Clip[] clips;
        public Material material;
        public Part(BinaryReader r)
        {
            style=r.Str();texture=r.Str();label=r.Str();
            pos=r.V3();rot=r.Q();scale=r.V3();
            int nv=r.ReadInt32(),ni=r.ReadInt32();
            bool mapped=r.ReadByte()>0,skinned=r.ReadByte()>0;
            var p=new Vector3[nv];var col=new Color32[nv];var n=new Vector3[nv];
            var tex=mapped?new Vector2[nv]:null;
            var weights=skinned?new BoneWeight[nv]:null;
            for(int j=0;j<nv;j++){
                p[j]=r.V3();
                n[j]=new Vector3(r.ReadSByte()/127f,r.ReadSByte()/127f,r.ReadSByte()/127f);
                col[j]=new Color32(r.ReadByte(),r.ReadByte(),r.ReadByte(),r.ReadByte());
                if(mapped)tex[j]=r.V2();
                if(skinned){
                    weights[j]=new BoneWeight{
                        boneIndex0=r.ReadByte(),boneIndex1=r.ReadByte(),boneIndex2=r.ReadByte(),boneIndex3=r.ReadByte(),
                        weight0=r.ReadByte()/255f,weight1=r.ReadByte()/255f,weight2=r.ReadByte()/255f,weight3=r.ReadByte()/255f
                    };
                }
            }
            var triangles=new int[ni];for(int j=0;j<ni;j++)triangles[j]=nv<65536?r.ReadUInt16():r.ReadInt32();
            mesh=new Mesh{name=label,indexFormat=nv>=65536?IndexFormat.UInt32:IndexFormat.UInt16};
            mesh.vertices=p;mesh.normals=n;mesh.colors32=col;
            if(mapped)mesh.uv=tex;
            mesh.triangles=triangles;
            if(skinned) {
                int length=r.ReadByte();
                names=new string[length];parents=new int[length];
                var bind=new Matrix4x4[length];
                for(int j=0;j<length;j++){
                    names[j]=r.Str();parents[j]=r.ReadByte()-1;
                    for(int h=0;h<16;h++)bind[j][h]=r.ReadSingle();
                }
                mesh.bindposes=bind;mesh.boneWeights=weights;
                clips=new Clip[r.ReadByte()];
                for(int h=0;h<clips.Length;h++)clips[h]=new Clip(r,length);
            }
            mesh.RecalculateBounds();
            if(label=="wipers")mesh.bounds=new Bounds(new Vector3(0,1.14f,.72f),new Vector3(1.63f,.61f,.94f));
            if(!skinned)mesh.UploadMeshData(true);
        }
    }

    internal sealed class Model
    {
        public readonly Transform root;
        public Motion motion;
        public Model(string name,Transform parent,Part[] parts)
        {
            root=Geo.Parent(name,parent);
            foreach(var p in parts){
                var item=Geo.Parent(p.label,root);
                item.SetLocalPositionAndRotation(p.pos,p.rot);item.localScale=p.scale;
                Renderer renderer;
                if(p.clips!=null){
                    var skin=item.gameObject.AddComponent<SkinnedMeshRenderer>();
                    renderer=skin;
                    skin.sharedMesh=p.mesh;
                    motion=new Motion(item,p,skin);
                }else{
                    item.gameObject.AddComponent<MeshFilter>().sharedMesh=p.mesh;
                    renderer=item.gameObject.AddComponent<MeshRenderer>();
                }
                renderer.sharedMaterial=p.material;
                renderer.lightProbeUsage=LightProbeUsage.Off;
                renderer.reflectionProbeUsage=ReflectionProbeUsage.Off;
                if(p.style=="ao"||p.style=="pool"||p.style=="lit"||p.style=="tile"||p.style=="glass")
                    renderer.shadowCastingMode=ShadowCastingMode.Off;
                renderer.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
            }
        }
        public void Show(bool on){if(root.gameObject.activeSelf!=on)root.gameObject.SetActive(on);}
        public void Move(Vector3 p,Quaternion rot)=>root.SetPositionAndRotation(p,rot);
    }

    internal sealed class Catalog
    {
        public readonly Dictionary<string,Part[]> parts=new();
        public readonly Dictionary<string,Texture2D> maps=new();
        readonly Dictionary<string,Material> materials=new();
        readonly Shader shader=Resources.Load<Shader>("City");
        public readonly Material sky;
        public Texture2D Atmosphere(bool afternoon)
        {
            return LoadJpeg(afternoon?"SkyDay":"SkyDusk");
        }
        public Texture2D LoadJpeg(string key)
        {
            if(maps.TryGetValue(key,out var tex))return tex;
            var data=Resources.Load<TextAsset>(key);
            tex=new Texture2D(2,2,TextureFormat.RGB24,true){name=key};
            if(!tex.LoadImage(data.bytes,true))throw new InvalidDataException(key);
            Resources.UnloadAsset(data);
            tex.wrapModeU=TextureWrapMode.Repeat;
            tex.wrapModeV=TextureWrapMode.Clamp;
            tex.filterMode=FilterMode.Trilinear;
            maps.Add(key,tex);
            return tex;
        }
        public Catalog()
        {
            using var r=Geo.Open("Models",803);
            int groups=r.ReadUInt16();
            for(int k=0;k<groups;k++){
                var key=r.Str();var g=new Part[r.ReadUInt16()];
                for(int h=0;h<g.Length;h++)g[h]=new Part(r);
                parts[key]=g;
            }
            int nt=r.ReadUInt16();
            for(int j=0;j<nt;j++){
                string name=r.Str();var bytes=r.ReadBytes(r.ReadInt32());
                var image=new Texture2D(2,2,TextureFormat.RGBA32,true,name=="sky"){name=name};
                if(!image.LoadImage(bytes,true))throw new InvalidDataException(name);
                image.anisoLevel=name=="street"||name=="tile"?4:2;
                image.filterMode=FilterMode.Trilinear;image.wrapMode=TextureWrapMode.Repeat;
                maps[name]=image;
            }
            r.CheckEnd();
            foreach(var group in parts){
                bool accent=group.Key is "pagoda" or "drum" or "temple" or "gates" or "arch" or "chess" or "fence";
                foreach(var p in group.Value)p.material=Mat(p.style,p.texture,accent);
            }
            sky=new Material(Resources.Load<Shader>("SteppeSky"));
            sky.SetTexture("_Clouds",maps["sky"]);
            Shader.SetGlobalTexture("_Noise",maps["sky"]);
            LoadJpeg("Shop");
        }
        public Model Create(string id,Transform parent=null)=>new Model(id,parent,parts[id]);
        public Material Mat(string surface,string map=null,bool accent=false)
        {
            map??=maps.ContainsKey(surface)?surface:"";
            var key=string.IsNullOrEmpty(map)?surface:surface+"@"+map;
            if(accent)key+="/illuminated";
            if(materials.TryGetValue(key,out var mat))return mat;
            mat=new Material(shader){name=key,enableInstancing=surface=="leaves"||surface=="vehicle"||surface=="vehicleFar"||surface=="streetprop"||surface=="wild"||surface=="meadow"};
            int code=surface switch{
                "vehicle"=>13,"facade"=>1,"gold"=>2,"paint"=>3,"leaves" or "hedges"=>4,
                "wheel"=>27,"metal"=>28,"vehicleFar"=>29,"cabin" or "driver"=>30,"number"=>31,"tailored"=>32,"masonry"=>33,
                "gauges" or "speedNeedle" or "revNeedle" or "steering"=>34,"mirrors"=>35,
                "grip" or "sleeveL" or "sleeveR"=>36,"wipers"=>37,
                "glass"=>5,"lenses"=>12,"window"=>6,"lit" or "lamp"=>7,
                "sign" or "brands" or "numbers"=>8,"ao"=>9,"pool"=>10,"stops" or "head"=>11,
                "tile"=>14,"street"=>15,"grass"=>16,"water"=>17,"halo"=>19,"panorama"=>20,
                "meadow"=>21,"interior"=>22,"basin"=>23,"spray"=>24,"roof"=>25,"sand"=>26,_=>0
            };
            mat.SetFloat("_Style",code);
            mat.SetFloat("_Floodlit",accent?1:0);
            if(!string.IsNullOrEmpty(map))mat.SetTexture("_BaseMap",maps[map]);
            if(code==1)mat.SetTexture("_NightMap",maps["night"]);
            if(code==6)mat.SetTexture("_NightMap",maps["civicNight"]);
            if(code==9||code==10||code==19||code==24){
                mat.renderQueue=code==9?3000:3010;
                mat.SetInt("_Src",(int)BlendMode.SrcAlpha);
                mat.SetInt("_Dst",(int)(code==9?BlendMode.OneMinusSrcAlpha:BlendMode.One));
                mat.SetInt("_Depth",0);
                mat.SetFloat("_Bias",-2);
            }
            if(code==5){
                mat.renderQueue=2990;
                mat.SetInt("_Src",(int)BlendMode.SrcAlpha);
                mat.SetInt("_Dst",(int)BlendMode.OneMinusSrcAlpha);
                mat.SetInt("_Depth",0);
            }
            if(surface=="decal")mat.SetFloat("_Bias",-2);
            materials.Add(key,mat);
            return mat;
        }
        public void Tint(string surface,Color c)=>Mat(surface).SetColor("_Tint",c);
    }
}
