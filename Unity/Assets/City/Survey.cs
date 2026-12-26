using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Elista
{
    internal sealed class Node
    {
        public readonly Vector2 p;
        public readonly List<Road> links=new(4);
        public int ways,component;
        public float width;
        public Node previous;
        public int search;
        public float cost;
        public Node(BinaryReader r){p=r.V2();}
    }
    internal sealed class Road
    {
        public readonly Node a,b;
        public readonly Vector2 dir,side,mid;
        public readonly int type,lanes,name;
        public readonly float width,offset,length;
        public readonly bool walk;
        public bool blocked;
        public bool Motor=>!blocked&&!walk&&type<=6&&width>3.1f;
        public Road(BinaryReader r,Node[] nodes)
        {
            a=nodes[r.ReadInt32()];b=nodes[r.ReadInt32()];
            type=r.ReadByte();lanes=r.ReadByte();name=r.ReadUInt16();width=r.ReadSingle();offset=r.ReadSingle();
            walk=type>=8&&type<12;
            mid=(a.p+b.p)*.5f;dir=b.p-a.p;length=dir.magnitude;dir/=Max(.01f,length);side=dir.Right();
            a.links.Add(this);b.links.Add(this);
            if(!walk){a.ways++;b.ways++;a.width=Max(a.width,width);b.width=Max(b.width,width);}
        }
        public Node Other(Node a0)=>a0==a?b:a;
        public Vector2 Closest(Vector2 p)=>a.p+dir*Clamp(Vector2.Dot(p-a.p,dir),0,length);
    }

    internal sealed class Outline
    {
        public Vector2[] points;
        public int[] indices;
        public Vector2 lo,hi,mid;
        public float radius,area,top;
        public bool fixedModel,shop;
        public int id,levels,type,year,plate,door=-1;
        public Vector4 sign;
        public Outline(BinaryReader reader,bool polygon,bool house=false)
        {
            if(polygon)type=reader.ReadByte();
            int len=reader.ReadUInt16();
            if(len==0){mid=reader.V2();radius=reader.ReadSingle();lo=mid-Vector2.one*radius;hi=mid+Vector2.one*radius;return;}
            points=new Vector2[len];
            lo=Vector2.one*1e7f;hi=-lo;
            for(int j=0;j<len;j++){
                var p=points[j]=reader.V2();
                lo=Vector2.Min(lo,p);hi=Vector2.Max(hi,p);
            }
            mid=(lo+hi)*.5f;
            for(int j=0,h=len-1;j<len;h=j++){
                var u=points[h]-mid;var v=points[j]-mid;
                area+=u.x*v.y-v.x*u.y;
            }
            area*=.5f;
            if(polygon){
                indices=new int[reader.ReadUInt16()];
                for(int j=0;j<indices.Length;j++)indices[j]=reader.ReadUInt16();
            }
            if(house){
                id=reader.ReadInt32();levels=reader.ReadByte();year=reader.ReadUInt16();
                fixedModel=reader.ReadByte()>0;plate=reader.ReadUInt16()-1;shop=reader.ReadByte()>0;
                if(shop)sign=new Vector4(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
                top=.42f+Max(1,levels)*(type==4?3.9f:type==3?2.54f:3.03f);
            }
        }
        public bool Contains(Vector2 pos)
        {
            if(pos.x<lo.x||pos.x>hi.x||pos.y<lo.y||pos.y>hi.y)return false;
            if(points==null)return (pos-mid).sqrMagnitude<radius*radius;
            bool hit=false;
            for(int j=0,h=points.Length-1;j<points.Length;h=j++){
                Vector2 a=points[h],b=points[j];
                if((a.y>pos.y)!=(b.y>pos.y)&&pos.x<(b.x-a.x)*(pos.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
            }
            return hit;
        }
        static float DistanceSquared(Vector2 q,Vector2 p,Vector2 axis)
        {
            float t=Clamp01(Vector2.Dot(q-p,axis)/Max(1e-8f,axis.sqrMagnitude));
            return (q-p-axis*t).sqrMagnitude;
        }
        static float Cross(Vector2 u,Vector2 v)=>u.x*v.y-u.y*v.x;
        public bool Touches(Vector2 a,Vector2 b,Vector2 lower,Vector2 upper,float width)
        {
            if(upper.x<lo.x||lower.x>hi.x||upper.y<lo.y||lower.y>hi.y)return false;
            Vector2 ab=b-a;
            if(points==null)return DistanceSquared(mid,a,ab)<(width+radius)*(width+radius);
            if(Contains(a))return true;
            float w2=width*width;
            for(int j=0,k=points.Length-1;j<points.Length;k=j++){
                Vector2 c=points[k],d=points[j];
                if(Min(c.x,d.x)>upper.x||Max(c.x,d.x)<lower.x||Min(c.y,d.y)>upper.y||Max(c.y,d.y)<lower.y)continue;
                Vector2 cd=d-c;
                if(Cross(ab,c-a)*Cross(ab,d-a)<0&&Cross(cd,a-c)*Cross(cd,b-c)<0)return true;
                if(DistanceSquared(a,c,cd)<w2||DistanceSquared(b,c,cd)<w2||
                    DistanceSquared(c,a,ab)<w2||DistanceSquared(d,a,ab)<w2)return true;
            }
            return false;
        }
        public bool Push(ref Vector2 pos,float size)
        {
            if(pos.x<lo.x-size||pos.x>hi.x+size||pos.y<lo.y-size||pos.y>hi.y+size)return false;
            if(points==null){
                float s=size+radius;
                var d=pos-mid;
                if(d.sqrMagnitude>=s*s)return false;
                pos=mid+(d.sqrMagnitude<1e-8f?Vector2.right:d.normalized)*(s+.006f);return true;
            }
            bool hit=false;float nearest=float.MaxValue;Vector2 q=pos;
            for(int j=0,h=points.Length-1;j<points.Length;h=j++){
                Vector2 a=points[h],b=points[j],line=b-a;
                if((a.y>pos.y)!=(b.y>pos.y)&&pos.x<line.x*(pos.y-a.y)/line.y+a.x)hit=!hit;
                float t=Clamp01(Vector2.Dot(pos-a,line)/Max(line.sqrMagnitude,.0001f));
                var p=a+line*t;
                float d=(pos-p).sqrMagnitude;
                if(d<nearest){nearest=d;q=p;}
            }
            if(!hit&&nearest>=size*size)return false;
            var normal=nearest<1e-9f?(pos-mid).normalized:(pos-q).normalized*(hit?-1:1);
            pos=q+normal*(size+.004f);return true;
        }
    }

    internal struct Tree
    {
        public Vector2 pos;
        public float height;
        public bool poplar;
        public Tree(Vector2 p,float h,bool pop){pos=p;height=h;poplar=pop;}
    }
    internal struct Fixture
    {
        public int type;
        public Vector2 pos;
        public string name;
    }
    internal struct Fence
    {
        public Vector2 a,b;
        public int material;
    }
    internal sealed class Stop
    {
        public readonly string name,address,dish;
        public readonly int style,building,index;
        public readonly Vector2 wall,normal,point;
        public readonly float yaw;
        public Stop(BinaryReader r,int key)
        {
            name=r.Str();address=r.Str();dish=r.Str();style=r.ReadByte();building=r.ReadInt32();index=key;
            wall=r.V2();normal=r.V2();
            point=wall+normal*3.43f;
            yaw=Atan2(normal.x,normal.y);
        }
    }
    internal sealed class Site
    {
        public readonly string name;
        public readonly Vector2 center,start,goal;
        public readonly float range,yaw;
        public Site(BinaryReader r){name=r.Str();center=r.V2();range=r.ReadSingle();start=r.V2();yaw=r.ReadSingle();goal=r.V2();}
    }
    internal struct FixedObject
    {
        internal string key;
        internal Vector2 p;
        internal float yaw;
    }
    internal sealed class Cell
    {
        public readonly int x,z;
        public readonly Vector2 center;
        public readonly List<Outline> ground=new(),buildings=new(),walls=new();
        public readonly List<Road> roads=new(),streets=new();
        public readonly List<Tree> trees=new();
        public readonly List<Fixture> fixtures=new();
        public readonly List<Fence> fences=new();
        public Cell(int a,int b){x=a;z=b;center=new Vector2((a+.5f)*Survey.Size,(b+.5f)*Survey.Size);}
    }
    internal sealed class Survey
    {
        internal const int Size=140;
        public readonly Vector2 min,max;
        readonly int w,h;
        readonly short[] relief;
        public readonly string[] names;
        public readonly Site[] places,districts;
        public readonly Stop[] stops;
        public readonly int cafes;
        public readonly FixedObject[] custom;
        public readonly List<Vector2> signals=new();
        public readonly List<Vector2> crossings=new();
        public readonly Dictionary<int,Cell> cells=new();
        public readonly Road[] roads;
        public readonly int mainland;
        public static int Grid(float x)=>FloorToInt(x/Size);
        public static int Key(int x,int z)=>x*4096+z;
        public static int Key(Vector2 pt)=>Key(Grid(pt.x),Grid(pt.y));
        public Cell At(int x,int z)
        {
            int k=Key(x,z);
            if(!cells.TryGetValue(k,out var c))cells[k]=c=new Cell(x,z);
            return c;
        }
        public Cell At(Vector2 p)=>At(Grid(p.x),Grid(p.y));
        public Survey()
        {
            using var r=Geo.Open("Survey",810);
            min=r.V2();max=r.V2();w=r.ReadUInt16();h=r.ReadUInt16();
            relief=new short[w*h];
            Buffer.BlockCopy(r.ReadBytes(w*h*2),0,relief,0,w*h*2);
            names=new string[r.ReadUInt16()];
            for(int j=0;j<names.Length;j++)names[j]=r.Str();
            var nodes=new Node[r.ReadInt32()];
            for(int j=0;j<nodes.Length;j++)nodes[j]=new Node(r);
            roads=new Road[r.ReadInt32()];
            for(int j=0;j<roads.Length;j++){
                var road=roads[j]=new Road(r,nodes);
                At(road.mid).roads.Add(road);
                var a=Vector2.Min(road.a.p,road.b.p)-Vector2.one*60;
                var b=Vector2.Max(road.a.p,road.b.p)+Vector2.one*60;
                for(int x=Grid(a.x);x<=Grid(b.x);x++)for(int z=Grid(a.y);z<=Grid(b.y);z++)At(x,z).streets.Add(road);
            }
            int count=r.ReadInt32();var ids=new Dictionary<int,Outline>(count);
            for(int j=0;j<count;j++){
                var o=new Outline(r,true,true);At(o.mid).buildings.Add(o);AddWall(o);ids[o.id]=o;
            }
            count=r.ReadInt32();
            for(int j=0;j<count;j++){
                var o=new Outline(r,true);
                for(int x=Grid(o.lo.x);x<=Grid(o.hi.x);x++)for(int z=Grid(o.lo.y);z<=Grid(o.hi.y);z++)At(x,z).ground.Add(o);
                if(o.type==1&&Abs(o.area)>100)AddWall(o);
            }
            for(int k=0;k<2;k++){
                count=r.ReadUInt16();
                for(int j=0;j<count;j++)AddWall(new Outline(r,false));
            }
            count=r.ReadInt32();
            for(int j=0;j<count;j++){
                var a=new Fixture{type=r.ReadByte(),pos=r.V2(),name=r.Str()};
                At(a.pos).fixtures.Add(a);
                if(a.type==1)signals.Add(a.pos);else if(a.type==0)crossings.Add(a.pos);
            }
            count=r.ReadInt32();
            for(int j=0;j<count;j++){
                var f=new Fence{material=r.ReadByte(),a=r.V2(),b=r.V2()};At((f.a+f.b)*.5f).fences.Add(f);
            }
            count=r.ReadUInt16();
            for(int j=0;j<count;j++){
                Vector2 q=r.V2();At(q).trees.Add(new Tree(q,r.ReadSingle(),r.ReadByte()>0));
            }
            custom=new FixedObject[r.ReadUInt16()];
            for(int j=0;j<custom.Length;j++)custom[j]=new FixedObject{key=r.Str(),p=r.V2(),yaw=r.ReadSingle()};
            cafes=r.ReadByte();stops=new Stop[r.ReadUInt16()];
            for(int j=0;j<stops.Length;j++){
                var s=stops[j]=new Stop(r,j);
                ids[s.building].door=j;
            }
            places=new Site[r.ReadByte()];for(int j=0;j<places.Length;j++)places[j]=new Site(r);
            districts=new Site[r.ReadByte()];for(int j=0;j<districts.Length;j++)districts[j]=new Site(r);
            r.CheckEnd();
            // The OSM network also contains passages through gates or buildings.
            // Keep the road mesh but never direct a bicycle through a solid wall.
            foreach(var rd in roads)rd.blocked=!ClearSpan(rd.a.p,rd.b.p,.533f);
            int component=0,largest=0;
            var open=new List<Node>(nodes.Length);
            foreach(var n in nodes)if(n.component==0){
                n.component=++component;open.Clear();open.Add(n);
                for(int j=0;j<open.Count;j++){
                    var a=open[j];
                    foreach(var rd in a.links){
                        if(rd.blocked)continue;
                        var t=rd.Other(a);
                        if(t.component==0){t.component=component;open.Add(t);}
                    }
                }
                if(open.Count>largest){largest=open.Count;mainland=component;}
            }
        }

        void AddWall(Outline w)
        {
            for(int x=Grid(w.lo.x-6);x<=Grid(w.hi.x+6);x++)for(int z=Grid(w.lo.y-6);z<=Grid(w.hi.y+6);z++)At(x,z).walls.Add(w);
        }
        public float Y(Vector2 p)=>Y(p.x,p.y);
        public float Y(float x,float z)
        {
            float u=x*.05f,v=z*.05f;
            int ix=FloorToInt(u),iz=FloorToInt(v);
            int k=Clamp(ix+430,0,w-2)+Clamp(iz+340,0,h-2)*w;
            u-=ix;v-=iz;
            float a=relief[k],b=relief[k+w+1];
            return (u>=v?(1-u)*a+(u-v)*relief[k+1]+v*b:(1-v)*a+(v-u)*relief[k+w]+u*b)*.01f;
        }
        public Vector3 Pos(Vector2 p,float offset=0)=>p.At(Y(p)+offset);
        public Quaternion Ground(Vector2 p,float yaw,float range=1.5f)
        {
            var a=Geo.Forward(yaw)*range;var b=a.Right()*.76f;
            Vector3 t=Pos(p+a)-Pos(p-a),s=Pos(p+b)-Pos(p-b);
            return Quaternion.LookRotation(t,Vector3.Cross(t,s).normalized);
        }
        public bool Resolve(ref Vector2 p,float radius,bool decor=true)
        {
            p.x=Clamp(p.x,min.x+5,max.x-5);p.y=Clamp(p.y,min.y+5,max.y-5);
            bool touched=false;
            foreach(var o in At(p).walls)if((decor||o.radius==0||o.radius>1)&&o.Push(ref p,radius))touched=true;
            return touched;
        }
        public bool ClearSpan(Vector2 a,Vector2 b,float radius)
        {
            var low=Vector2.Min(a,b)-Vector2.one*radius;var high=Vector2.Max(a,b)+Vector2.one*radius;
            int x1=Grid(high.x),z1=Grid(high.y);
            for(int x=Grid(low.x);x<=x1;x++)for(int z=Grid(low.y);z<=z1;z++)
                foreach(var wall in At(x,z).walls)if(wall.Touches(a,b,low,high,radius))return false;
            return true;
        }
        public bool Clear(Vector2 p,float radius)=>!Resolve(ref p,radius);
        public Road Near(Vector2 p,out Vector2 hit,bool all=false,bool named=false,bool network=false,float limit=62)
        {
            float d=limit*limit;hit=p;Road found=null;
            foreach(var r in At(p).streets){
                if(!all&&r.walk||named&&r.name==0||network&&(r.blocked||r.a.component!=mainland))continue;
                var q=r.Closest(p);float n=(p-q).sqrMagnitude;
                if(n<d){d=n;hit=q;found=r;}
            }
            return found;
        }
        public string Street(Vector2 p)
        {
            if(Abs(p.x)<55&&Abs(p.y)<79)return "Площадь Ленина";
            foreach(var a in places)if((a.center-p).sqrMagnitude<a.range*a.range)return a.name;
            foreach(var d in districts)if((d.center-p).sqrMagnitude<153*153)return d.name;
            var road=Near(p,out _,true,true);
            if(road!=null)return names[road.name].Replace("улица ","ул. ").Replace("проспект ","пр-т ");
            return "Элиста";
        }
    }
}
