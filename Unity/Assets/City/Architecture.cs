using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        // Match the frames of the surveyed shops on the north side of Lenin
        // Square. The arcade's walls and doors already belong to square.js.
        void Arcade(Cell cell)
        {
            void Bays(Vector2 center,float yaw,float at,float bottom,float wall,float span,int count,
                      float width,float height,int seed,bool right=false)
            {
                var ax=new Vector2(Cos(yaw),-Sin(yaw));
                var n=ax.Right();
                var origin=center+n*(wall+.057f)+ax*at;
                if(right){origin=center+ax*8.741f+n*(.072f-at);ax=-n;n=ax.Right();}
                float y=city.Y(center)+bottom;
                var frame=RGB(0x51392a);
                for(int j=0;j<count;j++){
                    var p=origin+ax*((j+.5f-count*.5f)*span/count);
                    if(Survey.Grid(p.x)!=cell.x||Survey.Grid(p.y)!=cell.z)continue;
                    float w=Min(width,span/count-.014f);
                    flat.Face(p,y,ax,w,height,frame);
                    interiors.Face(p+n*.013f,y+.088f,ax,w-.164f,height-.16f,RGB(0xfffff9),Room(seed+j));
                    flat.Box(p+n*.05f,y+height*.764f,w,.069f,.096f,ax,frame);
                    flat.Box(p+n*.042f,y+height*.389f,.057f,height*.76f,.089f,ax,frame);
                    flat.Box(p+n*.067f,y+.017f,w+.108f,.109f,.207f,ax,RGB(0xdbc2a0));
                    if(j%3!=1)continue;
                    var bulb=(p+n*.37f).At(y+height+.046f);
                    Lantern(bulb,9.43f,.481f);
                    lit.Tube(bulb,bulb+Vector3.up*.053f,.105f,.122f,RGB(0xffe6b7),6);
                }
            }
            if(cell.z< -2||cell.z> -1||cell.x< -1||cell.x>1)return;
            var shop=new Vector2(-5.95f,-120.63f);
            Bays(shop,.197f,-6.951f,1.27f,15.846f,11.94f,5,2.172f,2.19f,1);
            Bays(shop,.197f,6.102f,1.27f,15.846f,4.186f,2,1.93f,2.19f,5);
            Bays(shop,.197f,-9.929f,1.25f,0,9.3f,4,2.08f,2.208f,3,true);
            Bays(shop,.197f,3.84f,1.25f,0,9.52f,4,2.09f,2.208f,0,true);
            Bays(shop,.197f,14.5f,1.25f,0,3.36f,2,1.53f,2.208f,5,true);
            var gallery=new Vector2(85.35f,-133.94f);
            Bays(gallery,.221f,-31.444f,.6665f,7.956f,21.5f,10,1.773f,3.165f,3);
            // The doors at -3.428 and 21.29 break up the strip of windows.
            for(int j=0;j<21;j++){
                float x=18.081f+(j-10)*2.92f;
                if(Abs(x+3.428f)<2.47f||Abs(x-21.29f)<2.27f)continue;
                Bays(gallery,.221f,x,1.3355f,8.179f,2,1,1.783f,1.283f,j);
            }
        }
        static Vector4 Room(int k)
        {
            k&=7;
            float u=(k%4)*.25f,v=.5f-(k/4)*.5f;
            // Keep an inset for horizontal and vertical parallax at an oblique angle.
            return new Vector4(u+.026f,v+.049f,u+.224f,v+.451f);
        }
        void CafeWindows(Stop stop,Vector2 at,Vector2 axis,float y)
        {
            var n=stop.normal;
            for(int j=-1;j<2;j++){
                var p=at+axis*(j*1.85f)+n*.283f;
                int variant=j==0?2:(j<0?stop.index*3:stop.index*3+1);
                interiors.Face(p,y+.191f,axis,j==0?1.248f:2.085f,1.882f,RGB(0xffffff),Room(variant));
                if(j==0)continue;
                // Thin hanging bulbs over the planters and a warm reflection at the sill.
                for(int k=-1;k<=1;k+=2){
                    Vector3 pin=(p+axis*(k*.53f)+n*.13f).At(y+1.754f);
                    lit.Tube(pin-Vector3.up*.067f,pin,.086f,.111f,RGB(0xffcb74),8);
                    halo.Quad(pin,pin,pin,pin,Vector3.forward*.58f,RGB(0xffc369,143),new Vector4(-1,-1,1,1));
                }
            }
        }
        void ShopWindows(Vector2 center,Vector2 axis,float y,float len,float height,int id)
        {
            if(len<5||len>123)return;
            var n=axis.Right();
            var frame=RGB((id&1)==0?0x453636:0x32403e);
            var border=RGB(0xdbc2a0);
            float wing=len*.5f-1.11f;
            int units=Max(1,RoundToInt(wing/2.39f));
            float bay=wing/units;
            float h=Min(2.025f,height-.68f);
            // The projected sill, framing, canopy and door have genuine depth.
            for(int k=-1;k<=1;k+=2){
                for(int j=0;j<units;j++){
                    var p=center+axis*((1+(j+.5f)*bay)*k);
                    float w=bay-.159f;
                    flat.Face(p+n*.068f,y+.191f,axis,w+.14f,h+.176f,frame);
                    interiors.Face(p+n*.077f,y+.27f,axis,w,h,RGB(0xfff8ec),Room(id+2*j+(k==1?1:0)));
                    flat.Box(p+n*.131f,y+.18f,w+.168f,.146f,.32f,axis,border);
                    flat.Box(p+n*.103f,y+.27f+h*.73f,w+.03f,.056f,.083f,axis,frame);
                    flat.Box(p+n*.096f,y+.27f+h*.5f,.054f,h,.063f,axis,frame);
                }
            }
            float d=city.Y(center);
            flat.Face(center+n*.103f,d,axis,1.757f,2.428f,frame);
            interiors.Face(center+n*.119f,d+.156f,axis,1.587f,2.139f,RGB(0xd0d5da),Room(2));
            flat.Box(center+n*.142f,d+1.142f,.072f,2.383f,.068f,axis,frame);
            flat.Box(center+n*.142f,d+2.076f,1.595f,.055f,.069f,axis,frame);
            for(int s=-1;s<2;s+=2)flat.Box(center+n*.204f+axis*(.14f*s),d+1.07f,.033f,.495f,.065f,axis,border);
            flat.Box(center+n*.421f,d+.009f,2.047f,.147f,.775f,axis,RGB(0xad9a84));
            flat.Box(center+n*.141f,y+2.428f,len+.049f,.141f,.388f,axis,border,true);
            float size=Min(3.35f,len*.38f);
            for(int i=-1;i<2;i+=2){
                var p=center+n*.354f+axis*(size*i);
                flat.Box(p,y+2.344f,.399f,.072f,.184f,axis,frame,true);
                lit.Box(p,y+2.298f,.307f,.044f,.137f,axis,RGB(0xffe6b7),true);
                Lantern(p.At(y+2.24f),5.4f,.78f);
            }
        }
        // A three-sided ledge. Omit the face inside the wall and the small caps
        // for the hundreds of upper storeys. All ledges share the solid batch.
        void Sill(Vector2 p,Vector2 axis,float w,float y,float depth,float h,Color32 tone)
        {
            var n=axis.Right();
            var a=p-axis*(w*.5f);
            var b=p+axis*(w*.5f);
            var c=a+n*depth;
            var d=b+n*depth;
            flat.Face(p+n*depth,y-h,axis,w,h,tone);
            flat.Quad(a.At(y),b.At(y),d.At(y),c.At(y),Vector3.up,tone);
            flat.Quad(a.At(y-h),c.At(y-h),d.At(y-h),b.At(y-h),Vector3.down,RGB(0x9a8b7b));
        }
        void WindowTrim(Outline o,Vector2 center,Vector2 axis,float len,float y,float h,int levels,int count,int style,int first,bool shop,bool front,int opening)
        {
            var n=axis.Right();
            var stone=RGB(style==1?0xc2bdb2:style==4?0xffeed6:0xebe6d9);
            bool formal=style==4||style==5;
            bool cottage=style==7||style==8;
            float bay=len/count;
            if(formal&&len>4){
                Sill(center,axis,len+.21f,y+levels*h-.087f,.343f,.221f,stone);
                Sill(center,axis,len+.15f,y+levels*h-.375f,.21f,.136f,stone);
            }
            if(formal&&levels>1||shop)Sill(center,axis,len+.092f,y+h,.247f,.131f,stone);
            if(!front&&!formal&&level==0)return;
            if(len>5.47f&&(cottage||style==14||style==2||style==3)){
                var accent=RGB(style==14?0xbc8563:cottage?0xf0dfbb:style==3?0xb6856c:0xeddbc1);
                Sill(center,axis,len+.11f,y+h*levels-.166f,.18f,.128f,accent);
                if(cottage||style==14)for(int k=-1;k<=1;k+=2){
                    var corner=center+axis*(k*(len*.5f-.171f));
                    flat.Box(corner+n*.049f,y+h*levels*.5f,.316f,h*levels,.127f,axis,accent);
                }
                if(level>0&&cottage&&levels>1)Sill(center,axis,len+.092f,y+h,.141f,.126f,accent);
            }
            int limit=level==0?1:level==1?(front?4:2):8;
            for(int b=0;b<count;b++){
                var c=center+axis*((b+.5f)*bay-.5f*len);
                bool doorway=opening==b;
                bool blocked=o.door>=0&&(city.stops[o.door].wall-c).sqrMagnitude<(o.door<city.cafes?26:9);
                bool balcony=!formal&&!cottage&&len>=12&&b%4==1&&b<count-1;
                if(formal&&levels>=2&&b>0&&level>0&&b%2==1){
                    var rib=c-axis*(bay*.5f);
                    flat.Box(rib+n*.046f,y+(levels+.9f)*h*.5f,.276f,(levels-.9f)*h,.183f,axis,stone);
                    flat.Box(rib+n*.064f,y+levels*h-.547f,.433f,.21f,.293f,axis,stone);
                }
                for(int f=0;f<Min(levels,limit);f++){
                    if(f==0&&(shop||doorway||blocked)||f>0&&(balcony||doorway&&!cottage&&!formal))continue;
                    float baseY=y+h*f;
                    int col=((first+3*f)%16+b)%16;
                    // Identical proportions to the 128 px cells in src/facades.js.
                    float width=style==4?71:cottage?53:col%3==0?78:60;
                    float top=style==4?19:cottage?36:31;
                    float glass=style==4?77:60;
                    float w=bay*(width+9)/128;
                    float lower=baseY+h*(1-(top+glass+2)/128);
                    float upper=baseY+h*(1-(top-3)/128);
                    Sill(c,axis,w+.07f,lower,.172f,.084f,stone);
                    if(!(formal||cottage||front&&f<3||level>1&&f<2))continue;
                    Sill(c,axis,w+.139f,upper+.101f,.154f,.113f,stone);
                    if(!formal&&!cottage&&level==0)continue;
                    float rise=upper-lower;
                    var frame=RGB(cottage?0xf9eed6:0xfcfaf3);
                    int panes=width>=70?3:2;
                    if(level>0&&(front||cottage||f<3)){
                        for(int m=1;m<panes;m++){
                            var mullion=c+axis*((m/(float)panes-.5f)*bay*width/128);
                            flat.Face(mullion+n*.042f,lower+.033f,axis,.044f,rise-.079f,frame);
                        }
                        if(col%5==1||style==4||style==8)
                            flat.Face(c+n*.044f,upper-rise*.33f,axis,bay*width/128,.044f,frame);
                    }
                    if(level>0&&cottage&&front&&(o.id&3)==2){
                        var wood=RGB(style==8?0x516f6a:0x567475);
                        for(int t=-1;t<=1;t+=2){
                            var board=c+axis*(t*(w*.5f+.213f))+n*.066f;
                            flat.Box(board,lower+rise*.5f,.353f,rise,.093f,axis,wood);
                            walls.Face(board+n*.051f,lower+.079f,axis,.298f,rise-.154f,wood,Fitting(7));
                        }
                    }
                    for(int j=-1;j<=1;j+=2){
                        var u=c+axis*(j*(w*.5f-.035f));
                        var tint=RGB(0xb7a58d);
                        flat.Face(u+n*.094f,lower,axis,.087f,upper-lower,stone);
                        flat.Face(u-axis*(j*.041f)+n*.047f,lower,n*j,.094f,upper-lower,tint);
                    }
                }
            }
        }
    }
}
