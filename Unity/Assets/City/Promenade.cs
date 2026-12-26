using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        // Keep the grass clear of the actual strips used for entrances, patios
        // and paving. The short list is selected once per 10 m meadow patch.
        readonly struct Walkway
        {
            readonly Vector2 p,along;
            readonly float w,h;
            public readonly float reach;
            public Walkway(Vector2 center,Vector2 axis,float width,float depth)
            {
                p=center;along=axis;w=width*.5f+.22f;h=depth*.5f+.22f;
                reach=Max(w,h)*1.42f+8;
            }
            public bool Near(Vector2 test)=>(p-test).sqrMagnitude<reach*reach;
            public bool Inside(Vector2 test){
                var v=test-p;
                return Abs(Vector2.Dot(v,along))<w&&Abs(Vector2.Dot(v,along.Right()))<h;
            }
        }
        readonly List<Walkway> patchPaths=new();
        void Pave(Vector2 center,Vector2 axis,float width,float depth,float y,int tint,float uv)
        {
            ground.Strip(paving,center,axis,width,depth,y,tint,uv);
            tile.paths.Add(new Walkway(center,axis,width,depth));
        }
        void Planter(Vector2 p,Vector2 axis,int seed)
        {
            if(!city.Clear(p,.66f)||ResolveObstacles(ref p,.78f))return;
            float y=city.Y(p)-.045f;
            var ox=RGB(0x71412f);var clay=RGB(0xb46747);var n=axis.Right();
            flat.Box(p,y+.197f,1.581f,.41f,.572f,axis,ox);
            flat.Box(p,y+.446f,1.719f,.11f,.694f,axis,clay);
            flat.Box(p,y+.504f,1.617f,.02f,.582f,axis,RGB(0x302d22));
            for(int j=0;j<4;j++)flat.Box(p,y+.053f+j*.094f,1.607f,.074f,.602f,axis,clay);
            var rng=new Rand(seed*407+8126);
            for(int j=0;j<29;j++){
                var a=(p+axis*rng.Range(-.711f,.711f)+n*rng.Range(-.24f,.24f)).At(y+.5f);
                var b=a+new Vector3(rng.Range(-.154f,.145f),rng.Range(.101f,.366f),rng.Range(-.214f,.211f));
                var side=axis.At(0)*.112f;
                var mid=(a+b)*.5f;
                var leaf=RGB((j&1)==0?0x69902d:0x416927);
                flat.Tri(a,mid-side,b,Vector3.up,leaf);
                flat.Tri(a,mid+side,b,Vector3.up,leaf);
                if(j%2==1){
                    int red=(j+seed)%3;
                    var hue=RGB(red==0?0xef5242:red==1?0xffbe27:0xfff0a2);
                    flat.Tube(b,b+Vector3.up*.067f,.037f,.084f,hue,5);
                    flat.Tube(b+Vector3.up*.067f,b+Vector3.up*.101f,.084f,.018f,hue,5);
                }
            }
            ao.Shadow(p,y+.016f,1.25f,.598f,axis,.67f,13);
            tile.blocks.Add(new Obstacle(p,.316f,axis,.735f,true));
        }
        void Sidewalk(Cell cell)
        {
            void Walk(Vector2 p,Vector2 dir,float span,float depth)
            {
                var n=dir.Right();
                if(Survey.Grid(p.x)!=cell.x||Survey.Grid(p.y)!=cell.z)return;
                Pave(p+n*(depth*.5f-.198f),dir,span,depth,-.054f,0xf5dfc0,.201f);
                // Double course of darker brick along the window side and kerb.
                foreach(float d in new[]{.57f,depth-1.11f}){
                    ground.Strip(paving,p+n*d,dir,span,.22f,-.049f,0xc48163,.233f);
                    ground.Strip(paving,p+n*(d+.198f),dir,span,.088f,-.048f,0xf3ebd2,.222f);
                }
                BaseShadow(p-dir*(span*.5f),p+dir*(span*.5f),n);
            }
            void Patio(Vector2 p,Vector2 n)
            {
                if(Survey.Grid(p.x)!=cell.x||Survey.Grid(p.y)!=cell.z)return;
                if(!city.Clear(p,1.181f)||ResolveObstacles(ref p,1.52f))return;
                foreach(var road in city.At(p).streets)
                    if(!road.walk&&(road.Closest(p)-p).sqrMagnitude<Pow(road.width*.5f+2.146f,2))return;
                PlaceItem(2,p,n,-.052f,.546f,0);
                tile.blocks.Add(new Obstacle(p,.411f,n.Right(),.92f,true));
            }
            if(cell.z< -2||cell.z> -1||cell.x< -1||cell.x>1)return;
            var shop=new Vector2(-5.95f,-120.63f);
            var front=-Forward(.197f);var right=-front.Right();
            var corner=shop+front*15.815f;
            Walk(corner+right*.35f,right,30.41f,9.578f);
            Walk(shop+right*8.6f+front*.82f,-front,35.765f,6.31f);
            var gallery=new Vector2(85.35f,-133.94f);
            var n=-Forward(.221f);var ax=-n.Right();
            var window=gallery+n*7.942f;
            Walk(window-ax*30.21f,ax,50.48f,15.37f);
            Walk(window+ax*24.24f,ax,58.4f,15.37f);
            Walk(gallery-ax*52.91f, n,30.52f,6.44f);
            Patio(corner-right*10.36f+front*3.143f,front);
            Patio(corner-right*5.89f+front*3.143f,front);
            Patio(window-ax*39.36f+n*3.252f,n);
            Patio(window-ax*23.116f+n*3.252f,n);
            Patio(window+ax*14.15f+n*3.21f,n);
            Patio(window+ax*30.36f+n*3.21f,n);
            if(cell.x==0&&cell.z==-1){
                Planter(corner+right*4.29f+front*1.481f,right,4);
                Planter(corner+right*7.84f+front*1.821f,right,3);
                Planter(window-ax*34.74f+n*1.38f,ax,7);
                Planter(window-ax*28.62f+n*1.38f,ax,9);
                Planter(window+ax*18.57f+n*1.532f,ax,6);
                Planter(window+ax*24.61f+n*1.532f,ax,12);
            }
        }
    }
}
