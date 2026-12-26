using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        static readonly int[] steelDoors={0x344c50,0x354a5c,0x4c5753,0x653c32,0x405e56,0x343d43};
        static readonly int[] boxFrames={0xf2eee2,0xd1d8da,0xe3e6dc,0xa18b72,0xb9c4c0};
        static readonly int[] flowerMoss={0x517237,0x516638,0x637438,0x42633d};
        static Vector4 Fitting(int tile)
        {
            float u=tile/16f;
            return new Vector4(u+.00065f,.93815f,u+.06185f,.99935f);
        }

        // Soft contact on the façade below a ledge. Using four vertices
        // per strip keeps this visible past the main light's shadow cascade.
        void WallShade(Vector2 center,Vector2 axis,float at,float width,float depth,byte strength=102)
        {
            if(level==0)return;
            var n=axis.Right();
            var pos=center+n*.029f;
            Vector3 normal=n.At(0);
            var dark=RGB(0x291e1a,strength);var edge=RGB(0x291e1a,0);
            float extent=width*.5f;
            int k=ao.pos.Count;
            ao.Vertex((pos-axis*(extent+.038f)).At(at-depth),normal,edge);
            ao.Vertex((pos+axis*(extent+.038f)).At(at-depth),normal,edge);
            ao.Vertex((pos+axis*extent).At(at),normal,dark);
            ao.Vertex((pos-axis*extent).At(at),normal,dark);
            ao.faces.Add(k);ao.faces.Add(k+2);ao.faces.Add(k+1);
            ao.faces.Add(k);ao.faces.Add(k+3);ao.faces.Add(k+2);
        }

        // A continuous stair enclosure between ordinary window columns.
        // Narrow landing windows sit lower than the adjoining apartments.
        void Stairwell(Outline o,Vector2 c,Vector2 axis,float bay,float ground,float h,int floors,bool modern,int first)
        {
            var n=axis.Right();
            float span=Min(bay*.91f,2.911f);
            float height=(floors-1)*h;
            var stucco=modern?RGB(0xc8ac8b):RGB((o.id&1)==0?0xc2bbb0:0xc2c5bd);
            var wall=c+n*.139f;
            var outer=c+n*.279f;
            var pale=RGB(0xe4ddca);var trim=RGB(modern?0x525b65:0xc8c5bd);
            flat.Box(wall,ground+h+height*.5f,span,height,.269f,axis,stucco,true);
            for(int t=-1;t<=1;t+=2)
                flat.Box(outer+axis*(t*(span*.5f-.056f)),ground+h+height*.5f,.103f,height,.094f,axis,pale);
            for(int f=1;f<floors;f++){
                float low=ground+h*f+.221f;
                float high=modern?h-.186f:h*.635f;
                float wide=Min(span-.221f,modern?1.86f:1.415f);
                flat.Face(outer+n*.022f,low-.056f,axis,wide+.154f,high+.111f,trim);
                walls.Face(outer+n*.031f,low,axis,wide,high,pale,Windows((f*5+first)%16,12));
                if(level>0){
                    Sill(outer,axis,wide+.189f,low,.17f,.076f,pale);
                    flat.Face(outer+n*.059f,low+high*.637f,axis,wide,.052f,pale);
                    if(!modern)flat.Face(outer+n*.022f,ground+f*h-.031f,axis,span,.044f,RGB(0x8c8a83));
                }
            }
            flat.Box(wall+n*.078f,ground+floors*h+.082f,span+.247f,.146f,.711f,axis,RGB(0x85817d),true);
        }

        // Do not infer a street or a house number. For a numbered outline
        // the lower half of the same sheet contains the exact survey string.
        void Address(Outline o,Vector2 at,Vector2 axis,float y,float width=.831f)
        {
            if(o.plate<0)return;
            var n=axis.Right();
            float u=o.plate%16/16f,v=1-(960+(o.plate/16+1)*24)/2048f;
            flat.Box(at,y,width+.036f,width*.387f,.064f,axis,RGB(0x424749),true);
            plates.Face(at+n*.034f,y-width*.186f,axis,width,width*.372f,RGB(0xffffff),
                new Vector4(u+.0002f,v+.0002f,u+.0623f,v+23.65f/2048));
        }

        // A low landing, steel canopy, recessed door and reveal. Geometry is
        // merged by the cell batcher. Delivery stops keep their own model.
        void Porch(Outline o,Vector2 wall,Vector2 axis,float len,float baseY,float storey,bool home,Color32 plaster)
        {
            Vector2 n=axis.Right();
            float ground=city.Y(wall+n*.84f), rise=Clamp(baseY-ground,.138f,home?.405f:.486f);
            float floor=ground+rise, roof=floor+(home?2.301f:2.55f);
            float w=Min(len-.461f,home?1.893f:2.878f);
            float deep=home?.256f:.456f,canopy=home?1.23f:1.75f;
            var edge=wall+n*deep;
            var shade=RGB(0x4c4a43);var pale=RGB(0xe4ddca);
            var steel=RGB(steelDoors[(int)((uint)o.id%steelDoors.Length)]);
            var coal=RGB(0x2c3336);var baseTint=RGB(home?0x978370:0xa4a09a);
            var door=home?RGB(0x92613f):steel;
            float clear=home?1.092f:1.404f;
            // Keep the doorway cut into the same window bay even on a slope.
            float hood=Max(roof+.091f,baseY+storey*.868f);
            flat.Face(wall+n*.045f,ground-.1f,axis,w,hood-ground+.1f,plaster);
            flat.Face(wall+n*.064f,floor,axis,clear+.43f,roof-floor,shade);
            for(int s=-1;s<=1;s+=2){
                float cheek=(w-clear-.183f)*.5f;
                var side=wall+axis*(s*(w*.5f-cheek*.5f));
                flat.Box(side+n*deep*.5f,(roof+ground)*.5f,cheek,roof-ground,deep,axis,plaster);
                flat.Box(side+n*(deep*.5f+.009f),ground+rise*.5f,cheek+.044f,rise+.103f,deep+.033f,axis,baseTint);
                flat.Face(side-axis*(s*cheek*.5f)+n*(deep*.49f),floor,n*s,deep,roof-floor,baseTint);
                flat.Box(edge+axis*(s*(clear*.5f+.092f)),floor+1.12f,.072f,2.24f,.064f,axis,pale);
            }
            var jamb=wall+n*.147f;
            flat.Box(jamb,floor+1.067f,clear+.11f,2.145f,.124f,axis,coal);
            var front=jamb+n*.069f;
            walls.Face(front,floor+.045f,axis,clear-.029f,2.049f,RGB(0xffffff),Fitting(home?5:6));
            if(!home){
                float gap=clear*.19f;
                flat.Face(front-axis*gap+n*.012f,floor+.023f,axis,.037f,2.1f,coal);
                flat.Face(front+n*.014f,floor+.084f,axis,clear-.031f,.143f,RGB(0x85847e));
                flat.Face(front+n*.014f,floor+2.128f,axis,clear,.3f,coal);
                for(int s=-1;s<=1;s+=2)walls.Face(front+n*.021f+axis*(s*.332f),floor+2.153f,axis,.621f,.225f,pale,Windows(11,10));
            }
            var handle=front-axis*(home?.379f:.159f)+n*.06f;
            flat.Box(handle,floor+1.026f,.039f,.46f,.074f,axis,RGB(0xbbbdb2),true);
            for(int s=-1;s<=1;s+=2)flat.Box(handle-n*.028f,floor+1.026f+s*.215f,.047f,.052f,.111f,axis,coal);
            if(!home){
                var label=edge-axis*(w*.5f-.301f)+n*.027f;
                flat.Box(label,floor+1.287f,.202f,.345f,.081f,axis,coal);
                walls.Face(label+n*.043f,floor+1.129f,axis,.187f,.311f,pale,Fitting(3));
                flat.Box(edge+axis*.026f,roof-.114f,1.083f,.249f,.104f,axis,steel);
                walls.Face(edge+axis*.026f+n*.055f,roof-.219f,axis,1.044f,.21f,RGB(0xffffff),Fitting(4));
                if(len>5.38f){
                    var board=edge-axis*(w*.5f-.332f)+n*.019f;
                    flat.Box(board,floor+1.818f,.462f,.531f,.064f,axis,door);
                    walls.Face(board+n*.034f,floor+1.57f,axis,.423f,.49f,pale,Fitting(2));
                }
            }
            Address(o,home?wall+axis*(w*.5f+.364f)+n*.119f:edge+axis*(w*.5f-.314f)+n*.074f,
                axis,floor+1.836f,home?.677f:.577f);
            var lid=wall+n*(canopy*.5f);
            flat.Box(lid,roof+.052f,w+.257f,.118f,canopy,axis,home?steel:baseTint,true);
            flat.Box(lid,roof+.137f,w+.28f,.055f,canopy+.043f,axis,steel,true);
            flat.Face(lid+n*(canopy*.5f+.026f),roof+.012f,axis,w+.28f,.125f,steel);
            var bulb=edge+n*.471f;
            flat.Box(bulb,roof-.057f,.332f,.082f,.186f,axis,coal,true);
            lit.Box(bulb,roof-.107f,.278f,.056f,.158f,axis,RGB(0xffedcb),true);
            Lantern(bulb.At(roof-.147f),home?6.7f:9.2f,.574f);
            if(level>0){
                var center=wall+n*(canopy+.42f);
                var left=axis*(w*.79f);
                var dist=n*(canopy+.76f);
                pool.Quad(city.Pos(center-left-dist,.018f),city.Pos(center+left-dist,.018f),
                    city.Pos(center+left+dist,.018f),city.Pos(center-left+dist,.018f),Vector3.up,
                    RGB(0xc99b6f),new Vector4(0,0,1,1));
                WallShade(edge,axis,roof-.04f,w,.871f,118);
            }
            float deck=home?.924f:1.275f, stair=w-.197f;
            int steps=Clamp(RoundToInt(rise/.155f),1,3);
            for(int j=0;j<steps;j++){
                float h=rise*(steps-j)/steps;
                float length=j==0?deck:.309f;
                var q=wall+n*(j==0?deck*.5f:deck+(j-.5f)*length);
                flat.Box(q,ground+h*.5f-.146f,stair,h+.292f,length,axis,baseTint);
                flat.Box(q+n*.014f,ground+h-.012f,stair+.041f,.035f,length+.03f,axis,pale);
            }
            if(level==0)return;
            var rail=RGB(home?0x453731:0x36474a);
            for(int s=-1;s<=1;s+=2){
                var u=wall+axis*(s*(w*.5f-.102f));
                flat.Tube((u+n*deep).At(roof-.651f),(u+n*(canopy-.15f)).At(roof),.032f,.032f,rail,5);
                if(home&&steps<=1)continue;
                var a=u+n*(deep+.122f);var b=u+n*(deck-.05f);
                var c=b+n*(.314f*(steps-1));
                flat.Box(a,floor+.388f,.039f,.791f,.039f,axis,rail);
                flat.Box(b,floor+.388f,.039f,.791f,.039f,axis,rail);
                flat.Box((a+b)*.5f,floor+.781f,.052f,.052f,(b-a).magnitude+.046f,axis,rail,true);
                if(steps>1){
                    float y=ground+rise/steps;
                    flat.Box(c,y+.388f,.039f,.791f,.039f,axis,rail);
                    flat.Tube(b.At(floor+.777f),c.At(y+.777f),.031f,.031f,rail,5);
                }
            }
        }

        void Condenser(Vector2 p,Vector2 axis,float y,bool detail)
        {
            var n=axis.Right();
            var q=p+n*.234f;
            flat.Box(q,y,.825f,.521f,.357f,axis,RGB(0xd2cfc1),true);
            WallShade(p,axis,y-.134f,.823f,.4f);
            walls.Face(q+n*.182f,y-.253f,axis,.82f,.509f,RGB(0xfafaf2),Fitting(0));
            if(!detail)return;
            var iron=RGB(0x595d5e);
            for(int s=-1;s<=1;s+=2){
                flat.Box(q+axis*(s*.292f),y-.285f,.042f,.052f,.458f,axis,iron,true);
            }
            flat.Tube((q+axis*.36f).At(y-.124f),(p+axis*.573f).At(y-.213f),.031f,.031f,RGB(0xbab5a8),5);
        }

        void Loggia(Vector2 wall,Vector2 axis,float y,float floorHeight,float width,bool modern,
            Color32 panel,Color32 frame,bool glass,bool rail,bool top,bool detail,ref Rand mix)
        {
            Vector2 n=axis.Right();
            float d=modern?1.124f:.856f;
            Vector2 span=wall+n*(d*.5f),edge=wall+n*d;
            var concrete=RGB(0x9a958e);var trim=RGB(0xe4ddcd);var steel=RGB(0x49545a);
            flat.Box(span,y+.041f,width+.124f,.146f,d+.106f,axis,concrete,true);
            WallShade(wall,axis,y+.01f,width+.062f,.713f,112);
            flat.Face(edge+n*.059f,y+.028f,axis,width+.124f,.084f,trim);
            // Face plates have open backs, leaving the real floor visible
            // from the street and a clear air gap behind the handrail.
            float high=rail?.769f:1.021f;
            if(rail&&detail){
                var iron=RGB(0x393e3d);
                flat.Face(edge,y+.173f,axis,width,.105f,iron);
                int bars=Max(7,RoundToInt(width/.203f));
                for(int k=0;k<=bars;k++){
                    var post=edge+axis*((k/(float)bars-.5f)*width);
                    flat.Face(post,y+.19f,axis,k==0||k==bars?.052f:.033f,.874f,iron);
                }
                flat.Face(edge+n*.009f,y+.826f,axis,width,.051f,steel);
                for(int s=-1;s<=1;s+=2){
                    Vector2 end=span+axis*(s*width*.5f);
                    flat.Face(end,y+.189f,-n*s,d,.088f,iron);
                    flat.Face(end,y+1.01f,-n*s,d,.063f,iron);
                    for(int j=1;j<=3;j++)flat.Face(end+n*((j-2)*d*.26f),y+.24f,-n*s,.036f,.823f,iron);
                }
            }else{
                walls.Face(edge,y+.122f,axis,width,high-.078f,panel,Windows(3,15,2));
                for(int s=-1;s<=1;s+=2){
                    flat.Face(span+axis*(s*width*.5f),y+.123f,-n*s,d,high-.078f,panel);
                    flat.Face(edge+axis*(s*(width*.5f-.031f))+n*.013f,y+.133f,axis,.061f,high-.068f,frame);
                }
                if(detail)flat.Face(edge+n*.013f,y+.133f,axis,.052f,high-.068f,frame);
            }
            if(detail)flat.Box(edge,y+1.076f,width+.047f,.066f,.108f,axis,glass?frame:steel,true);
            else flat.Face(edge+n*.022f,y+1.034f,axis,width+.03f,.055f,frame);
            if(glass){
                int column=mix.Pick(16);
                float h=floorHeight-1.129f;
                walls.Face(edge,y+1.093f,axis,width,h,RGB(0xfaf8f5),Windows(column,10));
                for(int s=-1;s<=1;s+=2){
                    var side=span+axis*(s*(width*.5f));
                    walls.Face(side,y+1.089f,-n*s,d,h,RGB(0xe4ebf3),Windows(column+1,10));
                    flat.Face(edge+axis*(s*(width*.5f-.027f))+n*.031f,y+1.08f,axis,.083f,h+.03f,frame);
                }
                if(detail){
                    int panes=4+(column%2);
                    for(int j=1;j<panes;j++)
                        flat.Face(edge+axis*((j/(float)panes-.5f)*width)+n*.023f,y+1.101f,axis,.044f,h,frame);
                    flat.Face(edge+n*.026f,y+floorHeight-.139f,axis,width,.106f,frame);
                    flat.Face(edge+n*.028f,y+1.097f,axis,width,.071f,frame);
                }
            }else if(detail&&mix.Next()<.32f){
                // Small balcony garden, with its own shadow on the return.
                var pos=edge+axis*(width*.162f)+n*.126f;
                var pot=RGB(0x8e573d);
                flat.Box(pos,y+.928f,width*.407f,.23f,.235f,axis,pot,true);
                flat.Box(pos,y+1.047f,width*.411f,.05f,.256f,axis,RGB(0xb4784f));
                for(int j=0;j<5;j++){
                    var p=pos+axis*((j-2)*width*.068f);
                    var highY=y+mix.Range(1.145f,1.281f);
                    flat.Tube(p.At(y+1.055f),p.At(highY),.13f,.069f,RGB(flowerMoss[mix.Pick(4)]),4);
                    flat.Box(p,highY,.108f,.088f,.1f,axis,RGB(j%2==0?0xc84531:0xf0af42));
                }
            }
            if(top){
                flat.Box(span,y+floorHeight,width+.142f,.123f,d+.15f,axis,concrete,true);
                flat.Face(edge+n*.082f,y+floorHeight+.019f,axis,width+.16f,.081f,RGB(0x6a6d69));
            }
        }

        // Windward drip lines, lower plinth and corner protection are shared
        // by the four sides of a block. Avoid adding paths to remote cells.
        void Apron(Vector2 center,Vector2 axis,float len,float low,float top,bool home,bool front)
        {
            var n=axis.Right();
            if(len<2.1f)return;
            float depth=home?.653f:.958f;
            if(front||level>0)Pave(center+n*(depth*.486f),axis,len+.039f,depth,-.069f,0xdbd6c9,.221f);
            WallShade(center,axis,top,len,home?.458f:.31f,home?(byte)111:(byte)79);
            if(!home&&top-low>7.5f&&len>8f){
                var c=RGB(0x95897b);
                Sill(center,axis,len+.061f,low+.111f,.112f,.118f,c);
            }
        }
    }
}
