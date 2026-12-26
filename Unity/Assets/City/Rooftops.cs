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
        // Use the longest surveyed edge for the roof span. Rectangular
        // houses get a gable or hip with a physical ridge. Courtyards,
        // annexes and skewed lots keep the measured footprint instead.
        bool PitchedRoof(Outline o,float y,int tint,bool near,Color32 plaster)
        {
            Vector2 axis=Vector2.right;
            float best=0;
            var poly=o.points;
            for(int j=0,k=poly.Length-1;j<poly.Length;k=j++){
                var d=poly[j]-poly[k];
                if(d.sqrMagnitude<=best)continue;
                best=d.sqrMagnitude;axis=d.normalized;
            }
            if(best<7.84f)return false;
            var side=axis.Right();
            Vector2 lo=Vector2.one*1e8f,hi=-lo;
            foreach(var p in poly){
                var d=p-o.mid;
                var u=new Vector2(Vector2.Dot(d,axis),Vector2.Dot(d,side));
                lo=Vector2.Min(lo,u);hi=Vector2.Max(hi,u);
            }
            var extent=hi-lo;
            if(Abs(o.area)<extent.x*extent.y*.914f||Min(extent.x,extent.y)<2.88f)return false;
            var c=o.mid+axis*((lo.x+hi.x)*.5f)+side*((lo.y+hi.y)*.5f);
            if(extent.x<extent.y){axis=side;side=axis.Right();extent=new Vector2(extent.y,extent.x);}
            float half=extent.x*.5f+.31f,b=extent.y*.5f+.331f;
            float rise=Clamp(b*(.413f+(o.id&3)*.039f),1.061f,3.239f);
            bool gable=(o.id&3)==1||(o.id&3)==3;
            float end=gable?half:Max(.381f,half-b*.836f);
            var ridgeA=(c-axis*end).At(y+rise);
            var ridgeB=(c+axis*end).At(y+rise);
            void Pitch(Vector3 a,Vector3 b,Vector3 d,Vector2 grain)
            {
                var n=Vector3.Cross(b-a,d-a).normalized;
                Roof(a,b,d,n.y<0?-n:n,tint,grain,true,near);
            }
            var zinc=RGB(0x766f64);var pale=RGB(0xe4ddca);
            for(int s=-1;s<=1;s+=2){
                var edge=c+side*(s*b);
                var a=(edge-axis*half).At(y);var d=(edge+axis*half).At(y);
                Pitch(a,d,ridgeB,axis);
                Pitch(a,ridgeB,ridgeA,axis);
                Vector2 endWall=c+axis*(s*(half-.297f));
                var ridge=s<0?ridgeA:ridgeB;
                if(gable){
                    var e=endWall.At(y+rise-.02f);
                    var normal=(axis*s).At(0);
                    flat.Tri((endWall-side*b).At(y),(endWall+side*b).At(y),e,normal,plaster);
                    if(near){
                        var eave=c+axis*(half*s);
                        for(int t=-1;t<=1;t+=2)
                            flat.Tube((eave+side*(b*t)).At(y+.013f),ridge,.071f,.073f,pale,5);
                        var ax=-side*s;
                        if(rise>1.46f){
                            flat.Box(endWall+axis*(.033f*s),y+rise*.416f,.918f,.787f,.125f,ax,pale);
                            walls.Face(endWall+axis*(.112f*s),y+rise*.416f-.333f,ax,.817f,.687f,zinc,Fitting(7));
                        }
                    }
                }else {
                    var q=c+axis*(half*s);
                    Pitch((q-side*b).At(y),(q+side*b).At(y),ridge,side);
                    if(near)for(int t=-1;t<=1;t+=2)flat.Tube((q+side*(b*t)).At(y+.026f),ridge,.043f,.043f,RGB(tint),5);
                }
                if(!near)continue;
                flat.Box(edge,y-.012f,2*half,.173f,.17f,axis,pale,true);
                flat.Tube(a,d,.092f,.092f,zinc,6);
                if(level>0){
                    var pipe=c+axis*((half-.617f)*s)+side*((b-.235f)*s);
                    var q=pipe+side*(s*.244f);
                    flat.Tube(q.At(y),pipe.At(y-.319f),.069f,.069f,zinc,5);
                    float ground=city.Y(pipe)+.21f;
                    flat.Tube(pipe.At(y-.319f),pipe.At(ground),.068f,.068f,zinc,6);
                    flat.Tube(pipe.At(ground),q.At(ground-.121f),.068f,.077f,zinc,5);
                }
            }
            if(near){
                flat.Box(c,y-.041f,half*2,.128f,b*2,axis,RGB(0x948777),true);
                flat.Tube(ridgeA,ridgeB,.098f,.098f,RGB(tint),6);
                if(best>31){
                    var flue=c+axis*(end*.451f)+side*(b*.272f);
                    float high=y+rise+.508f;
                    flat.Box(flue,high-.926f,.674f,1.951f,.589f,axis,RGB(0x9b6552),true);
                    flat.Box(flue,high+.058f,.777f,.108f,.691f,axis,pale,true);
                    flat.Box(flue,high+.137f,.536f,.098f,.407f,axis,zinc);
                }
            }
            return true;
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
