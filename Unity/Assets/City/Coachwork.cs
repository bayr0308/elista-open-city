using UnityEngine;
using static UnityEngine.Mathf;

namespace Elista
{
    internal sealed partial class World
    {
        // A 2 KiB horizon probe for the player's paint and laminated glass.
        // Project surveyed wall segments into azimuth bins. This captures
        // changes at intersections without rendering the town six more times.
        const int Samples=512;
        readonly Color32[] profile=new Color32[Samples];
        readonly Vector2[] rays=new Vector2[Samples];
        readonly float[] rangesByRay=new float[Samples];
        Texture2D horizonMap;
        float nextHorizon;
        Vector2 probePosition=new(99999,0);
        static float Area2(Vector2 a,Vector2 b)=>a.x*b.y-a.y*b.x;

        void ScanEdge(Vector2 a,Vector2 b,float h,byte type)
        {
            const float units=Samples/(2*PI);
            if(h<.27f)return;
            var edge=b-a;
            float len=edge.magnitude,area=Area2(a,edge);
            if(len<.28f||Abs(area)<.07f)return;
            float x=Atan2(a.x,-a.y)*units,y=Atan2(b.x,-b.y)*units;
            float delta=y-x;
            if(delta>Samples*.5f)y-=Samples;
            if(delta<-Samples*.5f)y+=Samples;
            int lo=CeilToInt(Min(x,y)-.5f),hi=FloorToInt(Max(x,y)-.5f);
            for(int j=lo;j<=hi;j++){
                int k=j&(Samples-1);
                var dir=rays[k];float det=Area2(dir,edge);
                if(Abs(det)<.001f)continue;
                float distance=area/det;
                if(distance<.85f||distance>rangesByRay[k])continue;
                rangesByRay[k]=distance;
                float column=Vector2.Dot(dir*distance-a,edge)/len;
                float window=.5f+.5f*Cos(column*2.013f);
                profile[k]=new Color32((byte)Clamp(RoundToInt(h*255/Sqrt(h*h+distance*distance)),1,255),
                    (byte)Clamp(RoundToInt(distance*1.41f),1,255),(byte)(window*255),type);
            }
        }
        public void Coachwork(Vector2 point)
        {
            if(!horizonMap){
                horizonMap=new Texture2D(Samples,1,TextureFormat.RGBA32,false,true){
                    name="Блики улицы",wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Bilinear
                };
                Shader.SetGlobalTexture("_StreetProfile",horizonMap);
                for(int j=0;j<Samples;j++){
                    float a=2*PI*(j+.5f)/Samples;
                    rays[j]=new Vector2(Sin(a),-Cos(a));
                }
            }
            float move=(probePosition-point).sqrMagnitude;
            if(move<.21f||elapsed<nextHorizon&&move<6.25f)return;
            probePosition=point;nextHorizon=elapsed+(level==0?.21f:.081f);
            for(int j=0;j<Samples;j++){rangesByRay[j]=176;profile[j]=default;}
            float baseY=city.Y(point)+1.08f;
            for(int x=Survey.Grid(point.x-225);x<=Survey.Grid(point.x+225);x++)
            for(int z=Survey.Grid(point.y-225);z<=Survey.Grid(point.y+225);z++){
                if(!city.cells.TryGetValue(Survey.Key(x,z),out var cell))continue;
                foreach(var house in cell.buildings){
                    if((point-house.mid).sqrMagnitude>211*211)continue;
                    float h=city.Y(house.mid)+house.top-baseY;
                    var ring=house.points;
                    byte kind=(byte)(57+(house.id&127));
                    for(int i=0,k=ring.Length-1;i<ring.Length;k=i++)
                        ScanEdge(ring[k]-point,ring[i]-point,h,kind);
                }
            }
            // Small skyline accents for the two landmarks with layered roofs.
            for(int j=0;j<2;j++){
                var site=city.places[j*3].center;
                var p=site-point;
                if(p.sqrMagnitude>174*174||p.sqrMagnitude<9)continue;
                var side=Geo.Right(p.normalized)*(j==0?6.8f:19.7f);
                ScanEdge(p-side,p+side,city.Y(site)-baseY+(j==0?17.9f:48.6f),248);
            }
            horizonMap.SetPixels32(profile);
            horizonMap.Apply(false,false);
        }
    }
}
