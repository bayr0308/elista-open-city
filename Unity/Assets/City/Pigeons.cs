using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    // One instanced draw per body part for the entire flock. The independent
    // neck and shoulder joints keep pecking and flight on different rhythms.
    public sealed partial class CityGame
    {
        sealed class Pigeon
        {
            public Vector2 p,home,from,to;
            public float remaining,angle,anim,zoom,flight,period,height;
        }
        const int FlockSize=17;
        readonly Pigeon[] pigeons=new Pigeon[FlockSize];
        readonly Matrix4x4[] bodies=new Matrix4x4[FlockSize],necks=new Matrix4x4[FlockSize],
            wings=new Matrix4x4[FlockSize*2],birdShadows=new Matrix4x4[FlockSize],grains=new Matrix4x4[36];
        RenderParams plumage,softShadow;
        Mesh pigeon,neck,wing,contact,grain;
        Vector2 flockCenter,crumbs;
        readonly Vector3[] landing=new Vector3[36];
        Vector3 palm;
        float scatterAt,disturbUntil,feedUntil,soundAt,castTime;
        Rand birds=new(71356);
        bool NearFlock=>totalTime>feedUntil+1.5f&&(pos-flockCenter).sqrMagnitude<7.51f*7.51f&&Foot;
        bool CanFeed=>NearFlock&&Abs(speed)<3.05f;
        static void BirdShape(Batch m,Vector3 p,Vector3 r,int tint,int seg=8,int stacks=5)
        {
            var shade=RGB(tint);
            int start=m.pos.Count;
            for(int k=0;k<=stacks;k++){
                float a=PI*(k/(float)stacks-.5f);
                for(int j=0;j<seg;j++){
                    float b=j*2*PI/seg;
                    var n=new Vector3(Cos(b)*Cos(a),Sin(a),Sin(b)*Cos(a));
                    m.Vertex(p+Vector3.Scale(r,n),new Vector3(n.x/r.x,n.y/r.y,n.z/r.z).normalized,shade);
                    if(k==0)continue;
                    int t=start+k*seg+j,u=start+k*seg+(j+1)%seg;
                    m.faces.Add(t-seg);m.faces.Add(t);m.faces.Add(u);
                    m.faces.Add(t-seg);m.faces.Add(u);m.faces.Add(u-seg);
                }
            }
        }
        void InitFlock()
        {
            flockCenter=Square(-14.59f,7.23f);
            var feathers=art.Mat("wild");
            plumage=new RenderParams(feathers){
                shadowCastingMode=ShadowCastingMode.On,receiveShadows=true,
                lightProbeUsage=LightProbeUsage.Off,reflectionProbeUsage=ReflectionProbeUsage.Off
            };
            softShadow=new RenderParams(new Material(art.Mat("ao")){enableInstancing=true}){
                shadowCastingMode=ShadowCastingMode.Off,receiveShadows=false,
                lightProbeUsage=LightProbeUsage.Off,reflectionProbeUsage=ReflectionProbeUsage.Off
            };
            var m=new Batch(feathers);
            Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
            void Oval(Vector3 p,Vector3 r,int tint,int seg=8,int stacks=5)=>BirdShape(m,p,r,tint,seg,stacks);
            Mesh Keep(string name){var mesh=new Mesh{name=name};m.Make(mesh);m.Clear();return mesh;}
            Oval(V(0,.134f,-.015f),V(.074f,.082f,.141f),0x778696,10,7);
            Oval(V(0,.14f,.069f),V(.069f,.08f,.082f),0x435366);
            Oval(V(0,.15f,-.143f),V(.061f,.023f,.096f),0x374458);
            for(int j=-1;j<2;j+=2){
                var ankle=V(j*.031f,.013f,.009f);
                m.Tube(V(.038f*j,.102f,-.013f),ankle,.012f,.008f,RGB(0x9c4845),5);
                for(int e=-1;e<2;e++)m.Tube(ankle,ankle+V(.021f*e,-.005f,.036f),.006f,.002f,RGB(0xc66741),4);
            }
            pigeon=Keep("Голубь");
            Oval(V(0,.039f,.013f),V(.052f,.079f,.057f),0x355858);
            Oval(V(0,.066f,.024f),V(.046f,.059f,.05f),0x3e495d);
            Oval(V(0,.105f,.041f),V(.045f,.048f,.047f),0x3a4855,9,6);
            for(int j=-1;j<2;j+=2){
                Oval(V(.041f*j,.111f,.052f),V(.007f,.009f,.009f),0xe58c42,6,4);
                Oval(V(.046f*j,.11f,.053f),V(.006f,.005f,.005f),0x141521,5,3);
            }
            m.Tube(V(0,.104f,.072f),V(0,.092f,.132f),.022f,.003f,RGB(0x2d2526),6);
            Oval(V(0,.112f,.085f),V(.02f,.012f,.021f),0xddd4cb,6,3);
            neck=Keep("Зоб и голова");
            Oval(V(.075f,.007f,0),V(.128f,.029f,.066f),0x91a1ac,9,5);
            for(int j=0;j<7;j++){
                float s=j/6f;
                var a=V(.093f,.004f,.055f-.102f*s);
                var b=V(.213f+.134f*(1-s*s),-.009f,.053f-.187f*s);
                m.Tube(a,b,.021f,.005f,RGB(j%2==0?0x455665:0x536273),5);
            }
            for(int k=0;k<2;k++){
                float x=.102f+.046f*k;
                m.Tube(V(x,.031f,-.053f),V(x+.022f,.031f,.041f),.011f,.006f,RGB(0x384556),5);
            }
            wing=Keep("Маховые перья");
            m.Shadow(Vector2.zero,0,.137f,.237f,Vector2.right,.58f,10);contact=Keep("Тень птицы");
            Oval(Vector3.up*.016f,Vector3.one*.019f,0xedc683,4,3);
            grain=Keep("Зерно");
            for(int j=0;j<pigeons.Length;j++){
                var origin=flockCenter+Forward(j*2.39996f)*(.58f+Sqrt(j)*.81f);
                pigeons[j]=new Pigeon{p=origin,home=origin,to=origin,anim=birds.Range(0,6.27f),
                    zoom=birds.Range(.817f,1.203f),angle=j*1.721f,remaining=birds.Next()*3};
            }
        }
        void Feed()
        {
            if(!CanFeed)return;
            var near=flockCenter-pos;
            crumbs=near.sqrMagnitude>4?pos+near.normalized*2.07f:pos+Forward(look)*1.78f;
            feedUntil=totalTime+11;castTime=totalTime;
            palm=city.Pos(pos+Forward(look)*.415f,1.072f);
            for(int j=0;j<grains.Length;j++){
                var q=crumbs+Forward(2.39996f*j)*birds.Range(.07f,.827f);
                landing[j]=city.Pos(q,.009f);
                grains[j]=Matrix4x4.TRS(palm,Quaternion.identity,Vector3.one);
            }
            Toast("Голуби слетаются на зерно","birds");
        }
        void Toss()
        {
            float t=totalTime-castTime;
            if(t>1.49f)return;
            if(Foot&&!Flying&&t<.98f&&Abs(speed)<3.2f){
                var rig=(active!=null?pilot:walker).motion;
                var wrist=rig.Bone("forearm1");
                float cast=SmoothStep(0,1,(t-.067f)/.374f)*(1-SmoothStep(0,1,(t-.54f)/.441f));
                float curl=SmoothStep(0,1,t/.186f)*(1-SmoothStep(0,1,(t-.181f)/.362f));
                var shoulder=rig.Bone("arm1");
                var elbow=rig.Bone("elbow1");
                var neck=rig.Bone("head");
                shoulder.localRotation*=Quaternion.Euler(22*curl-73*cast,2*cast,19*cast);
                wrist.localRotation*=Quaternion.Euler(-54*curl,-10*cast,0);
                elbow.localRotation*=Quaternion.Euler(-43*curl,0,0);
                neck.localRotation*=Quaternion.Euler(18*cast,-14*cast,0);
                if(t<.36f)palm=wrist.position-wrist.up*.368f;
            }
            for(int j=0;j<grains.Length;j++){
                float u=Clamp01((t-.36f-(j%11)*.011f)/(.651f+(j%7)*.036f));
                var path=Vector3.Lerp(palm,landing[j],u)+Vector3.up*(u*(1-u)*(.92f+(j%5)*.291f));
                grains[j]=Matrix4x4.TRS(path,Quaternion.identity,Vector3.one*(u==0?0:1.04f));
            }
        }
        void Flock(Vector2 focus)
        {
            if(!SystemInfo.supportsInstancing||(focus-flockCenter).sqrMagnitude>83*83)return;
            int count=stats.quality==0?7:stats.quality==1?13:FlockSize;
            bool snack=totalTime<feedUntil;
            if(!Flying&&((pos-flockCenter).sqrMagnitude<6.7f*6.7f&&Abs(speed)>4.78f||
                (pos-flockCenter).sqrMagnitude<24*24&&disturbUntil>totalTime)){
                scatterAt=totalTime+.63f;
                if(snack){feedUntil=totalTime;snack=false;}
                if(soundAt<totalTime){Send("sound","flap");soundAt=totalTime+5;}
            }
            if(snack)Toss();
            for(int j=0;j<count;j++){
                Pigeon a=pigeons[j];a.anim+=dt;
                float dist=Vector2.Distance(pos,a.p);
                if(a.flight<=0&&a.remaining<1.6f&&!Flying&&(dist<(Car?4.71f:Bike?3.18f:snack?.64f:1.55f)||scatterAt>totalTime)){
                    a.from=a.p;
                    Vector2 goal=flockCenter+new Vector2(4,0)+Forward(birds.Next()*PI*2)*birds.Range(2.4f,6.82f);
                    a.to=goal;
                    if(Vector2.Distance(a.to,a.p)<4.2f)a.to=flockCenter+new Vector2(6.11f,-6.8f);
                    a.period=birds.Range(2.08f,3.54f);a.flight=a.period;
                    a.height=birds.Range(1.22f,3.67f);a.remaining=birds.Range(1.6f,3.45f);
                }
                float above=0,flap=0,bank=0,nod=0;
                if(a.flight>0){
                    a.flight=Max(0,a.flight-dt);
                    float u=1f-a.flight/a.period;
                    var curve=Forward(Angle(a.to-a.from)).Right()*(Sin(u*PI)*((j%2==0?1:-1)*2.12f));
                    var at=Vector2.Lerp(a.from,a.to,u)+curve;
                    a.angle+=Diff(a.angle,Angle(at-a.p))*Ease(11,dt);
                    a.p=at;
                    above=4*u*(1-u)*a.height;
                    flap=Min(1,above*4.8f);
                    bank=Sin(u*PI)*((j%2==0?-1:1)*11.5f);
                }else{
                    if((a.remaining-=dt)<0||snack&&(a.to-crumbs).sqrMagnitude>3){
                        a.to=(snack?crumbs:a.home)+Forward(j*2.39996f+a.anim*.15f)*birds.Range(.21f,snack?1.14f:1.51f);
                        a.remaining=birds.Range(1.37f,4.52f);
                    }
                    var dir=a.to-a.p;
                    if(dir.sqrMagnitude>.04f){
                        a.angle+=Diff(a.angle,Angle(dir))*Ease(8.7f,dt);
                        a.p=Vector2.MoveTowards(a.p,a.to,dt*(snack?1.27f:.513f));
                        above=Abs(Sin(a.anim*10f))*.022f;
                        nod=13+Sin(a.anim*21)*11;
                    }else nod=Max(0,Sin(a.anim*5.14f))*88;
                }
                var rotation=Turn(a.angle)*Quaternion.Euler(0,0,bank);
                var height=city.Pos(a.p,-.043f+above);
                var body=Matrix4x4.TRS(height,rotation,Vector3.one*a.zoom);
                bodies[j]=body;
                necks[j]=body*Matrix4x4.TRS(new Vector3(0,.179f,.073f),Quaternion.Euler(nod+flap*22,0,0),Vector3.one);
                var hinge=Quaternion.Euler(14*flap,82*(1-flap),flap*(6+Sin(a.anim*35)*59));
                for(int k=0;k<2;k++){
                    float x=k==0?1:-1;
                    wings[j*2+k]=body*Matrix4x4.TRS(new Vector3(x*.054f,.165f,.04f),
                        Quaternion.identity,new Vector3(x,1,1))*Matrix4x4.TRS(Vector3.zero,hinge,new Vector3(.632f+.368f*flap,1,.84f+.16f*flap));
                }
                birdShadows[j]=Matrix4x4.TRS(city.Pos(a.p,.004f),Turn(a.angle),Vector3.one*(a.zoom/(1+above*.69f)));
            }
            Graphics.RenderMeshInstanced(plumage,pigeon,0,bodies,count);
            Graphics.RenderMeshInstanced(plumage,neck,0,necks,count);
            Graphics.RenderMeshInstanced(plumage,wing,0,wings,count*2);
            Graphics.RenderMeshInstanced(softShadow,contact,0,birdShadows,count);
            if(snack)Graphics.RenderMeshInstanced(plumage,grain,0,grains,Min(grains.Length,CeilToInt((feedUntil-totalTime)*5)));
        }
    }
}
