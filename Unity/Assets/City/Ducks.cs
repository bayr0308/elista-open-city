using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        const int DuckCount=7;
        static readonly Vector2 dock=new(-420.76f,-1551.2f);
        static readonly Vector2 alongDock=new Vector2(22.42f,10.54f).normalized;
        static readonly Vector2 intoLake=-alongDock.Right();
        readonly Matrix4x4[] flockBodies=new Matrix4x4[DuckCount],flockHeads=new Matrix4x4[DuckCount],
            waveTrail=new Matrix4x4[DuckCount],rings=new Matrix4x4[DuckCount];
        readonly Vector2[] afloat=new Vector2[DuckCount];
        readonly float[] bearings=new float[DuckCount];
        readonly Mesh[] ducks=new Mesh[3],bills=new Mesh[3];
        Mesh wake,ripple;
        RenderParams wetRing;
        float swimUntil,meeting;
        bool NearDucks{
            get{
                if(!Foot||totalTime<swimUntil)return false;
                Vector2 v=pos-dock;
                float back=Vector2.Dot(v,-intoLake);
                return back>=-.47f&&back<5.11f&&Abs(Vector2.Dot(v,alongDock))<11.24f;
            }
        }
        void CallDucks()
        {
            meeting=Clamp(Vector2.Dot(pos-dock,alongDock),-9.17f,9.17f);
            swimUntil=totalTime+18;
            Toast("Утки плывут к настилу","ducks");
        }
        void Waterfowl()
        {
            var m=new Batch(art.Mat("wild"));
            void Oval(Vector3 p,Vector3 r,int tint)=>BirdShape(m,p,r,tint,10,7);
            Mesh Keep(string name){var mesh=new Mesh{name=name};m.Make(mesh);m.Clear();return mesh;}
            for(int j=0;j<3;j++){
                bool drake=j==0,chick=j==2;
                int brown=drake?0x9aa1a5:chick?0xf9cf60:0xb58552;
                int back=drake?0x545450:chick?0x865131:0x67432a;
                int neckColor=drake?0x803e22:chick?0xffde74:0xab7548;
                int headColor=drake?0x075c4b:chick?0xffdf74:0xab8254;
                int beak=drake?0xf6c131:chick?0xb75c2f:0xd68130;
                Oval(new(0,.045f,-.013f),new(.124f,.113f,.261f),brown);
                Oval(new(0,.061f,.147f),new(.117f,.114f,.127f),neckColor);
                Oval(new(0,.108f,.136f),new(.092f,.113f,.081f),neckColor);
                Oval(new(0,.129f,-.054f),new(.108f,.052f,.22f),back);
                Oval(new(0,.108f,-.232f),new(.078f,.033f,.112f),drake?0x1d2126:back);
                for(int s=-1;s<2;s+=2){
                    Oval(new(s*.094f,.092f,-.055f),new(.039f,.059f,.188f),back);
                    if(chick)continue;
                    Oval(new(s*.122f,.089f,-.076f),new(.013f,.02f,.092f),0xeedbc0);
                    Oval(new(s*.126f,.091f,-.076f),new(.013f,.016f,.081f),0x3e539b);
                }
                if(drake)Oval(new(0,.183f,.134f),new(.069f,.026f,.061f),0xffffed);
                ducks[j]=Keep("Кряква");
                Oval(new(0,.035f,.002f),new(.065f,.104f,.064f),headColor);
                Oval(new(0,.094f,.034f),new(.083f,.079f,.092f),headColor);
                Oval(new(0,.073f,.134f),new(.051f,.021f,.081f),beak);
                for(int s=-1;s<2;s+=2){
                    if(!drake)Oval(new(s*.065f,.112f,.013f),new(.019f,.019f,.076f),back);
                    Oval(new(s*.077f,.108f,.059f),Vector3.one*.013f,0x101419);
                    Oval(new(s*.084f,.115f,.063f),Vector3.one*.0047f,0xffffff);
                }
                bills[j]=Keep("Голова утки");
            }
            var water=new Material(art.Mat("ao")){enableInstancing=true};
            wetRing=softShadow;wetRing.material=water;
            m=new Batch(water);
            for(int j=0;j<2;j++){
                float sign=j==0?-1:1;
                Vector3 Point(float u,float r)=>new(sign*(.094f+u*.318f+r),0,.077f-u*1.011f);
                for(int i=0;i<14;i++){
                    float a=i/14f,b=(i+1)/14f;
                    var foam=new Color32(194,222,230,(byte)(140*(1-a)));
                    m.Quad(Point(a,0),Point(b,0),Point(b,.033f),Point(a,.033f),Vector3.up,foam);
                }
            }
            wake=Keep("След на воде");
            for(int j=0;j<32;j++){
                Vector3 u=Forward(PI*j/16f).At(0),v=Forward(PI*(j+1)/16f).At(0);
                m.Quad(u,v,v*.957f,u*.957f,Vector3.up,new Color32(201,226,229,70));
            }
            ripple=Keep("Круги на воде");
            for(int j=0;j<DuckCount;j++){
                afloat[j]=Swimming(j,totalTime);bearings[j]=Angle(Swimming(j,totalTime+.4f)-afloat[j]);
            }
        }
        static Vector2 Swimming(int j,float t)
        {
            float a=t*.123f-(j>0?j-1:0)*.171f;
            float drift=Sin(a*.7f+1.681f*j);
            float across=Sin(a)*6.06f+drift*.68f;
            float inland=4.31f+Cos(a)*1.614f+drift*.35f;
            if(j==0){across+=1.322f;inland+=1.62f;}
            return dock+alongDock*across+intoLake*inland;
        }
        void Ducks(Vector2 focus)
        {
            if(!SystemInfo.supportsInstancing||(focus-dock).sqrMagnitude>88*88)return;
            if(!wake)Waterfowl();
            float t=totalTime;
            bool called=swimUntil>t;
            float surface=city.Y(dock)-.107f;
            for(int j=0;j<DuckCount;j++){
                float phase=j*2.39996f;
                Vector2 target=called?dock+alongDock*(meeting+Sin(phase+t*.393f)*(j==0?1.84f:1.161f))+
                    intoLake*(2.14f+Cos(phase+t*.393f)*(j==1?1.28f:.86f)):Swimming(j,t+.42f);
                Vector2 delta=target-afloat[j];float d=delta.magnitude;
                if(d>.03f)bearings[j]+=Atan2(Sin(Angle(delta)-bearings[j]),Cos(Angle(delta)-bearings[j]))*Min(1,dt*4.74f);
                var dir=Forward(bearings[j]);
                float pace=Min(d*2.3f,called?1.33f:.92f);
                var q=afloat[j]+=dir*dt*pace;
                float bob=Sin(4.642f*t+phase);
                float zoom=j==0?1.135f:j==1?1.036f:.48f+.023f*(j%3);
                float dip=Max(0,Cos(t*1.611f+phase)*7-6)*(1-pace*.6f);
                var yaw=Turn(bearings[j]);
                var rot=yaw*Quaternion.Euler(bob*2.18f+dip*8.46f,0,Sin(t*2.74f+phase)*4.34f);
                var body=flockBodies[j]=Matrix4x4.TRS(q.At(surface+bob*.006f),rot,Vector3.one*zoom);
                flockHeads[j]=body*Matrix4x4.TRS(new Vector3(0,.177f,.138f),
                    Quaternion.Euler(dip*56+bob*5,Sin(t*2.56f+phase)*23,0),Vector3.one);
                var water=q.At(surface+.012f);
                waveTrail[j]=Matrix4x4.TRS(water,yaw,new Vector3(zoom,1,zoom*Max(.154f,pace)));
                rings[j]=Matrix4x4.TRS(water,yaw,new Vector3(.184f+bob*.018f,1,.294f+bob*.028f)*zoom);
            }
            for(int j=0;j<3;j++){
                int count=j==2?DuckCount-2:1;
                Graphics.RenderMeshInstanced(plumage,ducks[j],0,flockBodies,count,j);
                Graphics.RenderMeshInstanced(plumage,bills[j],0,flockHeads,count,j);
            }
            Graphics.RenderMeshInstanced(wetRing,wake,0,waveTrail,DuckCount);
            Graphics.RenderMeshInstanced(wetRing,ripple,0,rings,DuckCount);
        }
    }
}
