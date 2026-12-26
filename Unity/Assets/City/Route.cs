using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed class Route
    {
        readonly Survey city;
        readonly List<(Node node,float cost)> heap=new(256);
        int search;
        public readonly List<Vector2> points=new(120);
        public float Length {get;private set;}
        public Route(Survey s){city=s;}
        void Push(Node n,float cost)
        {
            int k=heap.Count;heap.Add(default);
            while(k>0){
                int parent=(k-1)/2;
                if(heap[parent].cost<=cost)break;
                heap[k]=heap[parent];k=parent;
            }
            heap[k]=(n,cost);
        }
        Node Pop()
        {
            int last=heap.Count-1;
            var top=heap[0].node;var tail=heap[last];heap.RemoveAt(last);
            if(last==0)return top;
            int k=0;
            while(k*2+1<last){
                int j=k*2+1;
                if(j+1<last&&heap[j+1].cost<heap[j].cost)j++;
                if(tail.cost<=heap[j].cost)break;
                heap[k]=heap[j];k=j;
            }
            heap[k]=tail;return top;
        }
        bool Clear(Vector2 a,Vector2 b)=>city.ClearSpan(a,b,.475f);
        Road Anchor(Vector2 p,bool drive,out Vector2 foot)
        {
            float best=175;Road road=null;foot=p;
            foreach(var r in city.At(p).streets){
                if(r.blocked||r.a.component!=city.mainland)continue;
                var q=r.Closest(p);
                float d=(q-p).magnitude;
                if(r.walk&&drive)d+=36;
                if(d>=best)continue;
                if(!Clear(p,q))d+=119;
                if(d<best){best=d;road=r;foot=q;}
            }
            return road;
        }
        public List<Vector2> Find(Vector2 start,Vector2 end,bool drive)
        {
            Length=0;points.Clear();heap.Clear();
            if((start-end).sqrMagnitude<68*68&&Clear(start,end))return Direct(start,end);
            var first=Anchor(start,drive,out var from);var last=Anchor(end,drive,out var to);
            if(first==null||last==null)return Direct(start,end);
            if(first!=last){
                search++;
                void Open(Node t,Node current,float g)
                {
                    if(t.search==search&&t.cost<=g)return;
                    t.search=search;t.cost=g;t.previous=current;
                    Push(t,g+Vector2.Distance(t.p,to));
                }
                Open(first.a,null,(first.a.p-from).magnitude);Open(first.b,null,(first.b.p-from).magnitude);
                while(heap.Count>0){
                    var n=Pop();
                    if(n==last.a||n==last.b){
                        for(var q=n;q!=null;q=q.previous)points.Add(q.p);
                        points.Reverse();break;
                    }
                    foreach(var rd in n.links){
                        if(rd.blocked)continue;
                        float scale=drive?(rd.walk?18:rd.type>=6?1.26f:1):(rd.walk?1:rd.type<=2?1.085f:1.027f);
                        Open(rd.Other(n),n,n.cost+rd.length*scale);
                    }
                }
            }
            if(points.Count==0||(points[0]-from).sqrMagnitude>.16f)points.Insert(0,from);
            if((points[points.Count-1]-to).sqrMagnitude>.16f)points.Add(to);
            points.Insert(0,start);points.Add(end);
            for(int j=1;j<points.Count;j++)Length+=Vector2.Distance(points[j],points[j-1]);
            return points;
        }
        List<Vector2> Direct(Vector2 a,Vector2 b){points.Add(a);points.Add(b);Length=(b-a).magnitude;return points;}
    }

    internal sealed class Guidance
    {
        readonly Survey city;
        readonly Batch paint;
        readonly Mesh mesh;
        readonly Transform root;
        readonly Material marker;
        readonly Mesh ring;
        readonly Transform pin;
        public Guidance(Survey survey,Catalog art,Transform parent)
        {
            city=survey;
            root=Parent("Навигатор",parent);
            marker=new Material(art.Mat("lit"));
            paint=new Batch(marker);
            mesh=new Mesh{name="Путь"};mesh.MarkDynamic();
            root.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=root.gameObject.AddComponent<MeshRenderer>();r.sharedMaterial=marker;r.shadowCastingMode=ShadowCastingMode.Off;
            pin=Parent("Цель",root);
            ring=new Mesh{name="Метка"};ring.MarkDynamic();
            pin.gameObject.AddComponent<MeshFilter>().sharedMesh=ring;
            var rr=pin.gameObject.AddComponent<MeshRenderer>();rr.sharedMaterial=marker;rr.shadowCastingMode=ShadowCastingMode.Off;
        }
        void Stripe(Vector2 a,Vector2 b,float width,Color32 col,float height=.058f)
        {
            var n=(b-a).normalized.Right()*width*.5f;
            paint.Quad(city.Pos(a-n,height),city.Pos(b-n,height),city.Pos(b+n,height),city.Pos(a+n,height),Vector3.up,col);
        }
        public void Update(List<Vector2> path,bool active,bool food,bool drive,bool race,bool visiblePath)
        {
            root.gameObject.SetActive(active);
            if(!active)return;
            marker.SetColor("_Tint",food?RGB(0x64ffab):RGB(0xffda46));
            Color32 tint=RGB(0xffffff);
            paint.Clear();
            if(visiblePath){
                float next=drive?6.7f:2.79f,reach=0;
                for(int j=1;j<path.Count&&reach<142;j++){
                    var a=path[j-1];var v=path[j]-a;var len=v.magnitude;
                    if(len<.01f)continue;
                    var dir=v/len;var n=dir.Right();
                    while(next<len&&reach+next<142){
                        float w=drive?.68f:.407f;
                        var p=a+dir*next;
                        Stripe(p-dir*w+n*w,p+dir*.054f,.158f,tint);
                        Stripe(p-dir*w-n*w,p+dir*.054f,.158f,tint);
                        next+=drive?7.3f:4.47f;
                    }
                    next-=len;reach+=len;
                }
            }
            paint.Make(mesh,true);
            paint.Clear();
            var center=path[path.Count-1];
            float radius=race?5.3f:food?1.94f:2.72f;
            Vector2 previous=center+new Vector2(radius,0);
            for(int j=1;j<=48;j++){
                var angle=j*PI/24;
                var p=center+new Vector2(Cos(angle),Sin(angle))*radius;
                Stripe(previous,p,race?.28f:.146f,tint,.097f);
                previous=p;
            }
            paint.Make(ring,true);
        }
    }
}
