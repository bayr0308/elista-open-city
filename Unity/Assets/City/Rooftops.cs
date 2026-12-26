using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        void Roof(Vector3 a,Vector3 b,Vector3 c,Vector3 n,int tint,Vector2 axis,bool slope,bool detail)
        {
            if(!detail){flat.Tri(a,b,c,n,RGB(tint));return;}
            int k=cover.pos.Count;
            var col=RGB(tint,slope?(byte)65:(byte)224);
            void Vertex(Vector3 p){
                var q=p.South();
                cover.Vertex(p,n,col,Vector2.Dot(q,axis),Vector2.Dot(q,axis.Right()));
            }
            Vertex(a);Vertex(b);Vertex(c);
            cover.faces.Add(k);cover.faces.Add(k+1);cover.faces.Add(k+2);
        }
        // Dimensions and orientation follow the longest visible side.
        // Set the stacks back from the parapet and reject concave gaps.
        void Ventilation(Outline o,Vector2 axis,float top,int levels)
        {
            if(levels<=1||Abs(o.area)<168)return;
            var n=axis.Right();
            var center=o.mid;
            bool Fit(Vector2 q,float w,float h){
                var u=axis*w;var v=n*h;
                return o.Contains(q+u+v)&&o.Contains(q+u-v)&&o.Contains(q-u+v)&&o.Contains(q-u-v);
            }
            var cement=RGB(0xbbb2a1);var zinc=RGB(0xa6a39c);var dark=RGB(0x4d5152);
            if(levels>=4&&Fit(center,2.52f,1.43f)){
                flat.Box(center,top+.668f,4.6f,1.356f,2.47f,axis,cement);
                flat.Box(center,top+1.395f,4.97f,.18f,2.78f,axis,dark);
                flat.Face(center+n*1.252f,top+.061f,axis,1.015f,1.183f,dark);
                if(levels>4){
                    var basePos=center-axis*1.73f;
                    flat.Tube(basePos.At(top+1),basePos.At(top+5.25f),.047f,.023f,dark);
                    for(int i=0;i<3;i++){
                        float w=.583f-.136f*i;
                        float h=top+4.31f+i*.29f;
                        flat.Tube((basePos+axis*w).At(h),(basePos-axis*w).At(h),.022f,.022f,zinc,4);
                    }
                }
            }
            var rnd=new Rand(o.id*233-997);
            int steps=Min(5,FloorToInt((o.hi-o.lo).magnitude/14));
            for(int j=-steps;j<=steps;j++){
                if(j==0)continue;
                var p=center+axis*(j*6.86f)+n*(j%2==0?2.16f:-2.14f);
                if(!Fit(p,1.07f,.621f))continue;
                float h=rnd.Range(.53f,1.14f);
                var color=rnd.Pick(2)==0?cement:RGB(0x996453);
                flat.Box(p,top+h*.5f,1.7f,h,.738f,axis,color);
                flat.Box(p,top+h+.062f,1.51f,.125f,.636f,axis,dark);
                flat.Box(p,top+h+.172f,1.86f,.101f,.872f,axis,zinc);
                if(j%2==1){
                    var a=p+axis*1.38f;
                    if(!Fit(a,.3f,.3f))continue;
                    flat.Tube(a.At(top),a.At(top+1.26f),.135f,.135f,dark,7);
                    flat.Tube(a.At(top+1.26f),a.At(top+1.47f),.266f,.025f,zinc,8);
                }
            }
        }
    }
}
