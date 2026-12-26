using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        // The bronze bowls and nozzles are part of the pagoda. Keep the four
        // water surfaces and all forty sprays in two batches, animated on GPU.
        void Fountains(Cell cell)
        {
            if(cell.x!=0||cell.z!=-1)return;
            var center=city.places[0].center;
            float y=city.Y(center);
            var ponds=new Batch(art.Mat("basin"),true);
            var spray=new Batch(art.Mat("spray"),true);
            var rnd=new Rand(1437);
            var white=RGB(0xffffff);
            var uv=new Vector4(-1,-1,1,1);
            for(int j=0;j<4;j++){
                float angle=.224f+PI*(.25f+j*.5f);
                var p=center-Forward(angle)*8.04f;
                Vector3 c=p.At(y+.359f);
                for(int s=0;s<40;s++){
                    Vector2 a=Forward(PI*.05f*s),b=Forward(PI*.05f*(s+1));
                    int index=ponds.pos.Count;
                    ponds.Vertex(c,Vector3.up,white);
                    ponds.Vertex(c+a.At(0)*1.799f,Vector3.up,white,a.x,a.y);
                    ponds.Vertex(c+b.At(0)*1.799f,Vector3.up,white,b.x,b.y);
                    ponds.faces.Add(index);ponds.faces.Add(index+1);ponds.faces.Add(index+2);
                }
                for(int jet=0;jet<10;jet++){
                    Vector2 n=-Forward(angle+jet*PI*.2f);
                    int drops=level==0?7:level==1?14:19;
                    for(int i=0;i<drops;i++){
                        float phase=(i+rnd.Range(0,.5f))/drops;
                        // Pack the flow direction and time offset into the normal.
                        var channel=new Vector3(n.x,-n.y,phase);
                        var color=new Color32((byte)(jet%2==0?0:255),(byte)rnd.Range(24,240),
                            (byte)rnd.Range(110,255),255);
                        spray.Quad(c,c,c,c,channel,color,uv);
                    }
                }
            }
            tile.owned.Add(ponds.Spawn(tile.root,"Вода в фонтанах"));
            var mesh=spray.Spawn(tile.root,"Брызги");
            var bounds=mesh.bounds;bounds.Expand(new Vector3(3.9f,4.4f,3.9f));mesh.bounds=bounds;
            tile.owned.Add(mesh);
        }
    }
}
