using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        // A single strip of stone links the lamps on the opposite bank.
        // Generate the posts with the same tile as the beach, including their
        // collision circles. Their light and reflections use the existing batches.
        void ShorePath(Vector2 a,Vector2 b,Vector2 axis,Vector2 n,float length)
        {
            var c=(a+b)*.5f+n*3.93f;
            Pave(c,axis,length+.65f,3.04f,-.062f,0xe6cfb2,.254f);
            ground.Disc(paving,a+n*3.93f,1.666f,-.062f,0xe6cfb2,.254f,13);
            ground.Disc(paving,b+n*3.93f,1.666f,-.062f,0xe6cfb2,.254f,13);
            int steps=RoundToInt(length/14.81f);
            for(int j=0;j<steps;j++){
                var p=Vector2.Lerp(a,b,(j+.5f)/steps)+n*2.39f;
                if(!city.Clear(p,.66f))continue;
                var road=city.Near(p,out var near,true);
                if(road!=null&&!road.walk&&(p-near).magnitude<road.width*.5f+.31f)continue;
                float y=city.Y(p);
                var iron=RGB(0x263645);var gold=RGB(0xba8642);
                tile.blocks.Add(new Obstacle(p,.158f,Vector2.zero,0,false));
                flat.Tube(p.At(y-.17f),p.At(y+.52f),.204f,.149f,iron,8);
                flat.Tube(p.At(y+.48f),p.At(y+3.46f),.101f,.064f,iron,8);
                flat.Tube(p.At(y+3.31f),p.At(y+3.58f),.095f,.27f,gold,8);
                lit.Tube(p.At(y+3.549f),p.At(y+4.098f),.214f,.275f,RGB(0xffde97),8);
                flat.Tube(p.At(y+4.085f),p.At(y+4.357f),.431f,.081f,iron,8);
                flat.Tube(p.At(y+4.357f),p.At(y+4.583f),.089f,.01f,gold,8);
                Lantern(p.At(y+3.819f),22.9f,3.46f);
                var u=axis*4.38f;var v=n*4.22f;
                pool.Quad(city.Pos(p-u-v,.029f),city.Pos(p+u-v,.029f),city.Pos(p+u+v,.029f),city.Pos(p-u+v,.029f),
                    Vector3.up,RGB(0xf4af56),new Vector4(0,0,1,1));
            }
        }
        void Shore(Cell cell)
        {
            if(cell.x< -4||cell.x> -2||cell.z< -13||cell.z> -12)return;
            Outline pond=null;
            foreach(var shape in cell.ground)
                if(shape.type==1&&shape.Contains(lakeCenter)){pond=shape;break;}
            if(pond==null)return;
            var sand=new Batch(art.Mat("sand"),true);
            var leaves=new Batch(art.Mat("meadow"),true);
            var p=pond.points;
            float y=city.Y(lakeCenter);
            for(int j=0,k=p.Length-1;j<p.Length;k=j++){
                Vector2 a=p[k],b=p[j],c=(a+b)*.5f;
                if(Survey.Grid(c.x)!=cell.x||Survey.Grid(c.y)!=cell.z)continue;
                var r=new Rand(181813+j*781);
                float len=(b-a).magnitude;
                Vector2 axis=(b-a)/len,n=axis.Right()*(pond.area<0?1:-1);
                bool beach=c.x< -410&&c.y< -1560;
                float width=beach?8.41f:2.24f;
                ground.Strip(sand,c+n*(width*.5f-.167f),axis,len+.399f,width,-.087f,0xf5dfaa,.35f);
                ground.Disc(sand,a+n*(width*.46f),width*.531f,-.087f,0xf5dfaa,.35f,11);
                tile.paths.Add(new Walkway(c+n*width*.5f,axis,len,width));
                for(float s=1;s<len;s+=r.Range(3.14f,5.08f)){
                    Vector2 q=a+axis*s;
                    if((q-new Vector2(-421,-1550)).sqrMagnitude<10*10)continue;
                    if(r.Next()>(beach?.193f:.683f))continue;
                    int count=level==0?25:57;
                    for(int i=0;i<count;i++){
                        var stem=q+axis*r.Range(-1.3f,1.3f)+n*r.Range(-.819f,.417f);
                        var v=Forward(r.Range(0,2*PI));
                        Vector3 leaf=(stem+v*r.Range(.05f,.385f)).At(y+r.Range(.29f,1.18f));
                        var side=v.Right()*.035f;
                        var normal=v.At(.44f).normalized;
                        int index=leaves.pos.Count;
                        var col=RGB(i%2==0?0x797331:0x3f5827);
                        leaves.Vertex((stem-side).At(y-.147f),normal,col);
                        leaves.Vertex((stem+side).At(y-.147f),normal,col);
                        leaves.Vertex(leaf,normal,RGB(i%3==0?0xe2c577:0xb1b946),1,0);
                        leaves.faces.Add(index);leaves.faces.Add(index+1);leaves.faces.Add(index+2);
                        if(i%11==0){
                            flat.Tube(stem.At(y-.11f),stem.At(y+1.16f),.014f,.009f,RGB(0x75652b),4);
                            flat.Tube(stem.At(y+.996f),stem.At(y+1.217f),.026f,.024f,RGB(0x6a4628),5);
                        }
                    }
                }
                if(c.y< -1669||c.x> -347)ShorePath(a,b,axis,n,len);
                for(float s=4.4f;s<len-1.6f;s+=12.6f){
                    var q=a+axis*s+n*r.Range(6.88f,14.61f);
                    if(!city.Clear(q,2.1f)||Reserved(q))continue;
                    var road=city.Near(q,out var path,true);
                    if(road!=null&&(q-path).magnitude<road.width*.5f+2.18f)continue;
                    Plant(q,r.Range(6.09f,10.17f),r.Next()<.32f,true);
                }
            }
            if(sand.pos.Count>0)tile.owned.Add(sand.Spawn(tile.root,"Песчаный берег"));
            if(leaves.pos.Count>0)tile.owned.Add(leaves.Spawn(tile.root,"Камыши"));
            if(cell.x!=-3||cell.z!=-12)return;

            // A small public deck on the south bank. Leave the central view
            // unobstructed, with the path behind and access on both sides.
            var start=new Vector2(-431.97f,-1556.47f);
            var end=new Vector2(-409.55f,-1545.93f);
            var tangent=(end-start).normalized;var outward=tangent.Right();
            var center=(start+end)*.5f+outward*5.306f;
            float length=(end-start).magnitude;
            tile.paths.Add(new Walkway(center,tangent,length,10.868f));
            ground.Strip(flat,center,tangent,length,10.45f,-.076f,0x563925);
            for(int i=0;i<53;i++){
                var q=center+outward*((i-26)*.199f);
                int tint=i%5==1?0xad7854:i%3==0?0xaa7957:0xbb8964;
                ground.Strip(flat,q,tangent,length,.193f,-.048f,tint);
            }
            var back=center+outward*4.82f;
            Pave(back+Vector2.up*6.37f,Vector2.up,14.13f,2.86f,-.067f,0xe5d5ba,.241f);
            for(int dir=-1;dir<=1;dir+=2){
                var edge=center+tangent*(dir*10.36f);
                var light=edge+outward*3.54f;
                Lamp(light,-outward,tangent,4.823f);
                PlaceItem(0,edge-outward*.74f,outward,-.039f,.369f,.908f);
                Planter(edge-outward*3.62f,tangent,13+dir);
                Vector2 beach=new(-476.15f,-1630.69f+dir*6.9f);
                PlaceItem(2,beach,Vector2.right,-.15f,.56f,0);
                tile.blocks.Add(new Obstacle(beach,.384f,Vector2.up,.947f,true));
            }
        }
    }
}
