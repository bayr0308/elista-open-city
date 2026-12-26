using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    // Limbs that are narrower than a texel in the directional map disappear
    // at a grazing angle. Give nearby people one shared, feathered ground mesh.
    internal sealed class LongShadows
    {
        readonly Survey city;
        readonly Batch batch;
        readonly Mesh mesh;
        readonly MeshRenderer renderer;
        readonly Dictionary<Motion,Transform[]> rigs=new();
        static readonly string[] joints={"hip","head","arm-1","elbow-1","forearm-1","thigh-1","knee-1","foot-1",
            "arm1","elbow1","forearm1","thigh1","knee1","foot1"};
        Vector2 light,eye;
        float contact,weight,strength,reach;

        public LongShadows(Survey survey,Catalog art,Transform parent)
        {
            city=survey;batch=new Batch(art.Mat("ao"));
            var root=Parent("Тени горожан",parent).gameObject;
            mesh=new Mesh{name="Тени на мостовой"};
            mesh.MarkDynamic();
            root.AddComponent<MeshFilter>().sharedMesh=mesh;
            renderer=root.AddComponent<MeshRenderer>();renderer.sharedMaterial=batch.material;
            renderer.shadowCastingMode=ShadowCastingMode.Off;renderer.receiveShadows=false;
            renderer.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
            renderer.enabled=false;
        }
        public bool Begin(Camera camera,Light source,int quality,int time,bool rain)
        {
            var lens=camera.transform.position;eye=lens.South();
            if(time==2||lens.y-city.Y(eye)>37){renderer.enabled=false;return false;}
            Vector3 world=source.transform.forward;
            light=world.South()/Max(.135f,-world.y);
            strength=(time==1?.374f:.142f)*(quality==0?1.19f:1)*(rain?.68f:1);
            reach=quality==0?26:44;
            batch.Clear();return true;
        }
        Vector2 Project(Vector3 w)
        {
            return w.South()+light*Max(0,w.y-contact);
        }
        void Band(Vector2 a,Vector2 b,float start,float end,float density=1)
        {
            Vector2 v=b-a;
            if(v.sqrMagnitude<.0004f)return;
            var n=v.normalized.Right();
            // A darker core fades to zero on either side of the projected bone.
            var c=RGB(0x171124,(byte)(weight*density*255));
            var transparent=RGB(0x201c33,0);
            var u=Vector3.up;
            int k=batch.pos.Count;
            for(int j=0;j<4;j++){
                float f=j==0?-1.6f:j==1?-.61f:j==2?.61f:1.6f;
                var shade=j==0||j==3?transparent:c;
                batch.Vertex(city.Pos(a+n*(f*start),.012f),u,shade);
                batch.Vertex(city.Pos(b+n*(f*end),.012f),u,shade);
                if(j>0){
                    batch.faces.Add(k);batch.faces.Add(k+1);batch.faces.Add(k+3);
                    batch.faces.Add(k);batch.faces.Add(k+3);batch.faces.Add(k+2);
                    k+=2;
                }
            }
        }
        public void Add(Model model)
        {
            if(!model.root.gameObject.activeSelf||model.motion==null)return;
            var p=model.root.position.South();
            var d=(p-eye).sqrMagnitude;
            if(d>reach*reach)return;
            var m=model.motion;
            if(!rigs.TryGetValue(m,out var bones)){
                bones=new Transform[joints.Length];
                for(int j=0;j<joints.Length;j++)bones[j]=m.Bone(joints[j]);
                rigs.Add(m,bones);
            }
            contact=city.Y(p)-.038f;
            weight=strength*(1-SmoothStep(0,1,(d/(reach*reach)-.467f)*1.877f));
            var waist=Project(bones[0].position);
            var neck=Project(bones[1].position);
            var shoulder=Project((bones[2].position+bones[8].position)*.5f);
            var crown=Project(bones[1].position+Vector3.up*.252f);
            Band(waist,shoulder,.166f,.213f,.96f);
            Band(shoulder,neck,.163f,.096f,.869f);
            Band(neck,crown,.114f,.108f,.773f);
            for(int j=2;j<=8;j+=6){
                var elbow=Project(bones[j+1].position);
                Band(Project(bones[j].position),elbow,.072f,.051f,.63f);
                Band(elbow,Project(bones[j+2].position-bones[j+2].up*.374f),.049f,.041f,.65f);
                var knee=Project(bones[j+4].position);
                Band(Project(bones[j+3].position),knee,.099f,.074f,.78f);
                var foot=bones[j+5];
                var below=Project(foot.position);
                Band(knee,below,.072f,.054f,.794f);
                Band(below,Project(foot.position-foot.up*.085f+foot.forward*.125f),.063f,.068f,.8f);
            }
        }
        public void Finish()
        {
            renderer.enabled=batch.pos.Count>0;
            if(renderer.enabled)batch.Make(mesh,true);
        }
    }
}
