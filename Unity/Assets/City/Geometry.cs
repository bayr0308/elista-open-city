using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed class Batch
    {
        public readonly List<Vector3> pos=new(512),norm=new(512);
        public readonly List<Color32> colors=new(512);
        public readonly List<Vector2> uv=new(512);
        public readonly List<int> faces=new(768);
        public readonly bool mapped;
        public readonly Material material;
        public readonly bool shadow;
        public Batch(Material mat,bool texture=false,bool cast=false){material=mat;mapped=texture;shadow=cast;}
        public void Clear(){pos.Clear();norm.Clear();colors.Clear();uv.Clear();faces.Clear();}
        public void Make(Mesh m,bool keep=false)
        {
            m.Clear(false);
            if(pos.Count>=65536)m.indexFormat=IndexFormat.UInt32;
            m.SetVertices(pos);m.SetNormals(norm);m.SetColors(colors);
            if(mapped)m.SetUVs(0,uv);
            m.SetTriangles(faces,0,true);
            m.UploadMeshData(!keep);
        }
        public Mesh Spawn(Transform root,string label,int layer=0)
        {
            if(pos.Count==0)return null;
            var t=Parent(label,root);t.gameObject.layer=layer;
            var mesh=new Mesh{name=label};
            Make(mesh);
            t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            var r=t.gameObject.AddComponent<MeshRenderer>();
            r.sharedMaterial=material;r.shadowCastingMode=shadow?ShadowCastingMode.On:ShadowCastingMode.Off;
            r.lightProbeUsage=LightProbeUsage.Off;r.reflectionProbeUsage=ReflectionProbeUsage.Off;
            r.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
            return mesh;
        }
        public void Vertex(Vector3 p,Vector3 n,Color32 c,float x=0,float y=0)
        {
            pos.Add(p);norm.Add(n);colors.Add(c);
            if(mapped)uv.Add(new Vector2(x,y));
        }
        public void Tri(Vector3 a,Vector3 b,Vector3 c,Vector3 n,Color32 color,float scale=0)
        {
            int k=pos.Count;
            Vertex(a,n,color,a.x*scale,-a.z*scale);Vertex(b,n,color,b.x*scale,-b.z*scale);
            Vertex(c,n,color,c.x*scale,-c.z*scale);
            faces.Add(k);faces.Add(k+1);faces.Add(k+2);
        }
        public void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Vector3 n,Color32 color,Vector4 uvRect=default)
        {
            int k=pos.Count;
            Vertex(a,n,color,uvRect.x,uvRect.y);Vertex(b,n,color,uvRect.z,uvRect.y);
            Vertex(c,n,color,uvRect.z,uvRect.w);Vertex(d,n,color,uvRect.x,uvRect.w);
            faces.Add(k);faces.Add(k+2);faces.Add(k+1);faces.Add(k);faces.Add(k+3);faces.Add(k+2);
        }
        public void Face(Vector2 center,float bottom,Vector2 axis,float width,float height,Color32 col,Vector4 atlas=default)
        {
            var a=(center-axis*(width*.5f)).At(bottom);var b=(center+axis*(width*.5f)).At(bottom);
            var up=Vector3.up*height;
            Quad(a,b,b+up,a+up,axis.Right().At(0),col,atlas);
        }
        public void Box(Vector2 p,float y,float width,float height,float depth,Vector2 axis,Color32 color,bool bottom=false)
        {
            var normal=axis.Right();var l=axis*(width*.5f);var n=normal*(depth*.5f);
            float a=y-height*.5f,h=y+height*.5f;
            Face(p+n,a,axis,width,height,color);Face(p-n,a,-axis,width,height,color);
            Face(p+l,a,-normal,depth,height,color);Face(p-l,a,normal,depth,height,color);
            Quad((p-l-n).At(h),(p+l-n).At(h),(p+l+n).At(h),(p-l+n).At(h),Vector3.up,color);
            if(bottom)Quad((p-l+n).At(a),(p+l+n).At(a),(p+l-n).At(a),(p-l-n).At(a),Vector3.down,color);
        }
        public void Tube(Vector3 a,Vector3 b,float radius,float end,Color32 color,int sides=6)
        {
            var d=(b-a).normalized;
            var right=Vector3.Cross(d,Abs(d.y)>.9f?Vector3.right:Vector3.up).normalized;
            var up=Vector3.Cross(d,right);
            var old=right;
            for(int j=1;j<=sides;j++){
                float angle=2*PI*j/sides;var t=right*Cos(angle)+up*Sin(angle);
                Quad(a+old*radius,b+old*end,b+t*end,a+t*radius,(old+t).normalized,color);
                old=t;
            }
        }
        public void Shadow(Vector2 p,float y,float width,float length,Vector2 axis,float alpha=.54f,int count=14)
        {
            int first=pos.Count;
            var c=new Color32(16,21,35,(byte)(alpha*255));
            Vertex(p.At(y),Vector3.up,c);
            c.a=0;
            for(int j=0;j<=count;j++){
                float a=j*PI*2/count;
                var point=p+axis*(Cos(a)*width)+axis.Right()*(Sin(a)*length);
                Vertex(point.At(y),Vector3.up,c);
                if(j>0){faces.Add(first);faces.Add(first+j);faces.Add(first+j+1);}
            }
        }
    }

    // Clip every road and paving polygon against the 20 m height field, including
    // the diagonal shared by each pair of terrain triangles. No floating roads.
    internal sealed class Drape
    {
        readonly Survey city;
        readonly Vector2[] src=new Vector2[12],tmpA=new Vector2[20],tmpB=new Vector2[20];
        public Drape(Survey s){city=s;}
        static int Cut(Vector2[] src,int count,Vector2[] dst,float a,float b,float c)
        {
            if(count<3)return 0;
            int k=0;
            Vector2 old=src[count-1];float prev=old.x*a+old.y*b-c;
            for(int j=0;j<count;j++){
                Vector2 cur=src[j];float d=cur.x*a+cur.y*b-c;
                if((prev<0)!=(d<0))dst[k++]=old+(cur-old)*(prev/(prev-d));
                if(d>=0)dst[k++]=cur;
                old=cur;prev=d;
            }
            return k;
        }
        void Fan(Batch dest,int count,float level,Color32 color,float scale)
        {
            if(count<3)return;
            var a=city.Pos(tmpA[0],level);var prev=city.Pos(tmpA[1],level);
            for(int j=2;j<count;j++){
                var v=city.Pos(tmpA[j],level);
                var n=Vector3.Cross(prev-a,v-a);
                if(Abs(n.y)>1e-6f)dest.Tri(a,prev,v,n.y>0?n.normalized:-n.normalized,color,scale);
                prev=v;
            }
        }
        void Write(Batch dest,int count,float y,Color32 color,float uv,float l=-12000,float t=-12000,float r=12000,float d=12000)
        {
            Vector2 min=src[0],max=min;
            for(int j=1;j<count;j++){min=Vector2.Min(min,src[j]);max=Vector2.Max(max,src[j]);}
            float left=Floor(Max(l,min.x)/20)*20,right=Min(r,max.x);
            float top=Floor(Max(t,min.y)/20)*20,end=Min(d,max.y);
            if(max.x<=l||min.x>=r||max.y<=t||min.y>=d)return;
            for(float q=top;q<end;q+=20)for(float x=left;x<right;x+=20){
                int n=Cut(src,count,tmpA,1,0,x);
                n=Cut(tmpA,n,tmpB,-1,0,-x-20);
                n=Cut(tmpB,n,tmpA,0,1,q);
                n=Cut(tmpA,n,tmpB,0,-1,-q-20);
                if(n<3)continue;
                Fan(dest,Cut(tmpB,n,tmpA,1,-1,x-q),y,color,uv);
                Fan(dest,Cut(tmpB,n,tmpA,-1,1,q-x),y,color,uv);
            }
        }
        public void Strip(Batch dest,Vector2 p,Vector2 dir,float length,float width,float y,int tint,float uv=0)
        {
            if(length<.015f)return;
            Vector2 a=dir*(length*.5f),b=dir.Right()*(width*.5f);
            src[0]=p-a-b;src[1]=p+a-b;src[2]=p+a+b;src[3]=p-a+b;
            Write(dest,4,y,RGB(tint),uv);
        }
        public void Disc(Batch dest,Vector2 p,float radius,float y,int tint,float uv=0,int sides=9)
        {
            for(int j=0;j<sides;j++){
                float a=PI*2*j/sides;
                src[j]=p+new Vector2(Cos(a),Sin(a))*radius;
            }
            Write(dest,sides,y,RGB(tint),uv);
        }
        public void Area(Batch dest,Outline area,float x,float z,float level,int tint,float uv)
        {
            var idx=area.indices;
            for(int j=0;j<idx.Length;j+=3){
                src[0]=area.points[idx[j]];src[1]=area.points[idx[j+1]];src[2]=area.points[idx[j+2]];
                Write(dest,3,level,RGB(tint),uv,x,z,x+Survey.Size,z+Survey.Size);
            }
        }
    }
    internal struct Rand
    {
        uint state;
        public Rand(int seed){state=(uint)seed;}
        public float Next(){state=unchecked(state*1664525u+1013904223u);return (state>>8)/16777216f;}
        public float Range(float a,float b)=>a+(b-a)*Next();
        public int Pick(int n)=>(int)(Next()*n);
    }
}
