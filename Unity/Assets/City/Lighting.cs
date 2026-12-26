using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        readonly Vector4[] nearby=new Vector4[6];
        readonly float[] ranges=new float[7];
        float lampsAt;
        int previousTime=-1;
        public void Weather(int weather)
        {
            Shader.SetGlobalFloat("_Wet",weather==1?1:0);
            Shader.SetGlobalFloat("_Aurora",weather==2?1:0);
        }
        void Lantern(Vector3 point,float power,float radius)
        {
            tile.sources.Add(new Vector4(point.x,point.y,point.z,power));
            if(radius<.1f)return;
            var col=RGB(0xffcc79);
            halo.Quad(point,point,point,point,Vector3.forward*radius,col,new Vector4(-1,-1,1,1));
        }
        // The large, static models are stored relative to the survey origin.
        // Match the square's lamps, the lanterns and the landmark floodlights.
        void PlazaLights(Cell cell)
        {
            if(Abs(cell.x)<2&&Abs(cell.z)<2){
                void StreetLamp(float x,float z){
                    Vector2 p=new(x*Cos(.224f)+z*Sin(.224f),z*Cos(.224f)-x*Sin(.224f));
                    if(Survey.Grid(p.x)!=cell.x||Survey.Grid(p.y)!=cell.z)return;
                    foreach(var r in cell.streets)if(!r.walk&&(r.Closest(p)-p).magnitude<r.width*.5f+.35f)return;
                    Lantern(city.Pos(p,5.04f),30,2.92f);
                }
                StreetLamp(-15,-24);StreetLamp(-15,40);
                StreetLamp(21,-24);StreetLamp(21,15);StreetLamp(21,40);
                for(float j=-33;j<=50;j+=8.7f)if(Abs(j)>=3){
                    StreetLamp(-34,j+4.3f);StreetLamp(32,j+4.3f);
                }
            }
            if(cell.x==-1&&cell.z==0){
                Lantern(city.Pos(new Vector2(-6.07f,20.23f),2.16f),7,0);
            }
            if(cell.x==0&&cell.z==-1){
                var p=city.places[0].center;
                Lantern(city.Pos(p,3.8f),51,0);
                for(int j=0;j<4;j++)Lantern(city.Pos(p+Forward(.224f+PI*(.25f+j*.5f))*7.6f,2.31f),16,0);
            }
            for(int j=1;j<city.places.Length;j++){
                var site=city.places[j];
                if(Survey.Grid(site.center.x)!=cell.x||Survey.Grid(site.center.y)!=cell.z)continue;
                for(int k=0;k<4;k++){
                    var n=Forward(.224f+k*PI*.5f);
                    Lantern(city.Pos(site.center+n*(j==3?24:j==4?17:6.25f),3.7f),31,0);
                }
            }
        }
        // Only six sources are passed to WebGL. Use the seventh as a falloff
        // radius so two sources can trade places without a step in brightness.
        void UpdateLights(Vector3 eye,float dt)
        {
            if((time==0||level==0||elapsed<lampsAt)&&previousTime==time)return;
            previousTime=time;lampsAt=elapsed+.041f;
            for(int j=0;j<7;j++)ranges[j]=42*42;
            for(int j=0;j<6;j++)nearby[j]=Vector4.zero;
            if(time!=0&&level>0){
                foreach(var t in live.Values){
                    if(!t.detail||t.sources.Count==0||(t.cell.center-eye.South()).sqrMagnitude>150*150)continue;
                    foreach(var source in t.sources){
                        float d=(eye-(Vector3)source).sqrMagnitude;
                        if(d>=ranges[6])continue;
                        int k=6;
                        while(k>0&&d<ranges[k-1]){
                            ranges[k]=ranges[k-1];if(k<6)nearby[k]=nearby[k-1];k--;
                        }
                        ranges[k]=d;
                        if(k<6)nearby[k]=source;
                    }
                }
                for(int j=0;j<6;j++){
                    var v=nearby[j];
                    v.w*=SmoothStep(0,1,(ranges[6]-ranges[j])/Min(113,ranges[6]*.42f+.1f));
                    nearby[j]=v;
                }
            }
            Shader.SetGlobalVectorArray("_Lanterns",nearby);
        }
    }
}
