using UnityEngine;
using System.Collections.Generic;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed class Traffic
    {
        static readonly int Roll=Shader.PropertyToID("_Roll");
        static readonly float[] radiusByCar={.298f,.308f,.384f,.354f,.302f,.307f};
        sealed class Agent
        {
            public Model model;
            public MeshRenderer coach;
            public MeshFilter chassis;
            public Part parked,proxy;
            public MaterialPropertyBlock motion;
            public float wheel,invRadius;
            public bool distant;
            public bool motor,cycle,active,crossing,bus;
            public Road road;
            public Vector2 point,dir,entry,exit;
            public float remaining,speed,cruise,yaw,t,retry,stopped,anim;
            public int sign;
            public Signals.Junction junction;
            public float Width=>motor?(bus?1.14f:.936f):.32f;
            public float Radius=>motor?(bus?3.23f:2.08f):cycle?.89f:.34f;
        }
        readonly Agent[] agents;
        readonly Survey city;
        public readonly Signals lights;
        readonly List<Road> streets=new(200),foot=new(200);
        readonly List<Vector2> cross=new(40);
        Rand rng=new(3701);
        Vector2 center=new(-9999,-9999);
        float elapsed;
        public Traffic(Survey survey,Catalog art,Transform parent)
        {
            city=survey;lights=new Signals(city,art,parent);
            var cars=Parent("Транспорт",parent);var people=Parent("Пешеходы",parent);
            agents=new Agent[48];
            for(int j=0;j<agents.Length;j++){
                bool motor=(j&1)==0;
                int k=j/2;
                bool bus=motor&&(k==4||k==14);
                // One delivery rider in the active neighbourhood, including the low quality tier.
                bool cycle=!motor&&k==9;
                string name=motor?"traffic"+(bus?2:k%5==2?5:k%5==4?4:k%5):cycle?"rider":"ped"+(k%12+1);
                var a=agents[j]=new Agent{motor=motor,cycle=cycle,bus=bus,model=art.Create(name,motor?cars:people),
                    crossing=!motor&&!cycle&&(k==0||k==3||k==6||k==11||k==15),cruise=motor?rng.Range(8.7f,13.4f):cycle?rng.Range(3.21f,5.75f):rng.Range(1.11f,1.63f)};
                if(cycle)a.model.root.localScale=Vector3.one*.968f;
                if(motor){
                    var item=a.model.root.GetChild(0);
                    a.coach=item.GetComponent<MeshRenderer>();
                    a.chassis=item.GetComponent<MeshFilter>();
                    int variant=name[name.Length-1]-'0';
                    a.parked=art.parts[name][0];
                    a.proxy=art.parts["distant"+variant][0];
                    a.invRadius=1/radiusByCar[variant];
                    a.motion=new MaterialPropertyBlock();
                }
                var shade=new Batch(art.Mat("ao"));
                shade.Shadow(Vector2.zero,.012f,a.Width*1.67f,a.Radius*1.48f,Vector2.right,motor?.76f:.54f,12);
                shade.Spawn(a.model.root,"Тень");
                a.model.Show(false);
            }
        }
        void Nearby(Vector2 p)
        {
            streets.Clear();foot.Clear();cross.Clear();center=p;
            for(int x=Survey.Grid(p.x-267);x<=Survey.Grid(p.x+267);x++)
            for(int z=Survey.Grid(p.y-267);z<=Survey.Grid(p.y+267);z++){
                var cell=city.At(x,z);
                foreach(var r in cell.roads){
                    if(r.blocked)continue;
                    float d=(r.mid-p).sqrMagnitude;
                    if(r.Motor&&d<245*245&&r.length>5&&(r.type<=5||r.name>0))streets.Add(r);
                    if(d<156*156&&(r.walk||r.Motor&&r.width>6.8f)&&r.length>4)foot.Add(r);
                }
                foreach(var t in cell.fixtures)if(t.type==0&&(t.pos-p).sqrMagnitude<152*152)cross.Add(t.pos);
            }
            if(streets.Count==0){
                foreach(var r in city.At(p).streets)if(r.Motor&&r.length>8)streets.Add(r);
            }
            if(foot.Count==0)foot.AddRange(streets);
            foreach(var l in lights.sites)if((l.p-p).sqrMagnitude<155*155)cross.Add(l.p+l.along*(l.secondary+3.37f));
        }
        Vector2 Lane(Agent a)
        {
            var r=a.road;var dir=r.dir*a.sign;
            float offset=a.motor?Min(r.width*.25f,3.54f):r.walk?.31f:r.width*.5f+1.24f;
            return r.a.p+r.dir*a.t+dir.Right()*offset;
        }
        bool Space(Vector2 p,Agent a,float range)
        {
            foreach(var b in agents)if(a!=b&&b.active&&(b.point-p).sqrMagnitude<range*range)return false;
            return true;
        }
        void Reset(Agent a,Vector2 p,bool fresh)
        {
            a.active=false;a.model.Show(false);a.road=null;a.stopped=0;a.retry=rng.Range(.37f,1.03f);
            var list=a.motor?streets:foot;
            for(int k=0;k<23;k++){
                if(a.crossing&&cross.Count>0){
                    var q=cross[rng.Pick(cross.Count)];
                    var lane=city.Near(q,out var hit);
                    if(lane==null||lane.width>18)continue;
                    float distance=lane.width*.5f+1.02f;
                    Vector2 dir=lane.side*(rng.Next()>.5f?1:-1);
                    a.entry=hit-dir*distance;a.exit=hit+dir*distance;
                    a.point=a.entry;a.dir=dir;a.t=0;a.remaining=rng.Next()*2.2f;
                    if(!city.Clear(a.exit,.35f)||!Space(a.point,a,3.9f))continue;
                    a.junction=lights.Nearest(hit,23);
                    a.speed=0;a.cruise=Max(a.cruise,2*distance/9.53f);
                }else{
                    if(list.Count==0)break;
                    var r=list[rng.Pick(list.Count)];
                    if(a.motor&&r.type>4&&k<12||a.bus&&r.width<6.45f||a.cycle&&r.type==11)continue;
                    a.road=r;a.sign=rng.Next()>.5f?1:-1;a.t=rng.Next()*r.length;
                    a.dir=r.dir*a.sign;a.point=Lane(a);a.speed=a.cruise*.54f;
                    if(!Space(a.point,a,a.motor?13:3.74f))continue;
                    if(a.motor&&lights.StopLine(a.point,a.dir,0)<4)continue;
                }
                float d=(p-a.point).magnitude;
                if(d<(fresh?a.motor?24:11:a.motor?53:32)||d>(a.motor?241:155))continue;
                if(k<11&&d>(a.motor?132:94))continue;
                if(!city.Clear(a.point,a.Width))continue;
                a.active=true;a.yaw=Angle(a.dir);a.model.Show(true);
                return;
            }
        }
        void Next(Agent a)
        {
            Road r=a.road;
            Node n=a.sign==1?r.b:r.a;
            Road best=null;float score=-2;
            foreach(var other in n.links){
                if(other.blocked||other==r||a.motor&&!other.Motor||!a.motor&&!other.walk&&(!other.Motor||other.width<6.3f))continue;
                if(a.motor&&r.type<4&&other.type>4||a.cycle&&other.type==11)continue;
                Vector2 dir=other.dir*(other.a==n?1:-1);
                float s=Vector2.Dot(a.dir,dir)+rng.Range(0,.66f);
                if(other.walk&&r.walk)s+=.19f;
                if(other.name==r.name&&r.name>0)s+=.11f;
                if(s>score){best=other;score=s;}
            }
            if(best==null)best=r;
            float residue=a.sign>0?a.t-r.length:-a.t;
            a.road=best;a.sign=best.a==n?1:-1;a.t=Clamp(a.sign==1?residue:best.length-residue,0,best.length);
            a.dir=best.dir*a.sign;
        }
        static float DistanceAhead(Agent a,Vector2 p,float width)
        {
            var d=p-a.point;
            float along=Vector2.Dot(d,a.dir);
            if(along<=.01f||along>33||Abs(Vector2.Dot(d,a.dir.Right()))>width+a.Width+.245f)return 1000;
            return along-a.Radius;
        }
        void Advance(Agent a,float dt,Vector2 player,float radius,Vector2 parked,bool inCar)
        {
            if(a.crossing&&a.road==null){
                float left=Vector2.Distance(a.entry,a.exit);
                if(a.t==0){
                    a.speed=0;
                    if((a.remaining-=dt)>0||!lights.Walk(a.junction,a.dir,left/a.cruise))return;
                    foreach(var x in agents)if(x.motor&&x.active&&x.speed>1.3f){
                        var d=(a.exit+a.entry)*.5f-x.point;
                        float t=Vector2.Dot(d,x.dir);
                        if(t>0&&t<12&&Abs(Vector2.Dot(d,x.dir.Right()))<left*.5f)return;
                    }
                }
                a.speed=(a.point-player).sqrMagnitude<.96f?0:a.cruise;
                a.t+=a.speed*dt;a.point=Vector2.Lerp(a.entry,a.exit,a.t/left);
                if(a.t>=left){(a.entry,a.exit)=(a.exit,a.entry);a.t=0;a.dir=-a.dir;a.remaining=rng.Range(1.6f,4.33f);}
                return;
            }
            if(a.road==null){a.active=false;a.model.Show(false);return;}
            float target=a.cruise;
            if(a.motor){
                float line=lights.StopLine(a.point,a.dir,a.speed);
                float gap=Min(line,DistanceAhead(a,player,radius)-radius-1.42f);
                if(!inCar)gap=Min(gap,DistanceAhead(a,parked,1.09f)-2.36f);
                foreach(var b in agents){
                    if(!b.active||b==a)continue;
                    float dist=DistanceAhead(a,b.point,b.Width);
                    if(dist>38)continue;
                    float separation=b.motor?b.Radius+1.614f:1.161f;
                    gap=Min(gap,dist-separation);
                }
                if(gap<22)target=Min(target,Sqrt(Max(0,7.85f*gap)));
                if(gap<.46f)target=0;
                a.speed=MoveTowards(a.speed,target,dt*(target>a.speed?2.36f:gap<2?14:5.86f));
                if(gap<.01f)a.speed=0;
                if(a.speed<.085f)a.stopped+=dt;else a.stopped=0;
                if(a.stopped>25&&(a.point-player).sqrMagnitude>41*41){a.active=false;a.model.Show(false);return;}
            }else{
                float gap=DistanceAhead(a,player,radius);
                if(gap<radius+.66f){
                    target=0;a.stopped+=dt;
                    if(a.stopped>1.53f){a.sign*=-1;a.dir=-a.dir;a.stopped=0;}
                }else a.stopped=0;
                a.speed=MoveTowards(a.speed,target,dt*4);
            }
            a.t+=a.sign*a.speed*dt;
            if(a.t<0||a.t>a.road.length)Next(a);
            var p=Lane(a);
            if(!a.motor){
                if(city.Resolve(ref p,.265f,false)&&(p-Lane(a)).sqrMagnitude>.84f){
                    a.sign=-a.sign;a.dir=-a.dir;return;
                }
            }
            a.point=Vector2.MoveTowards(a.point,p,Max(.5f,a.speed*1.28f)*dt);
        }
        // One mesh per car. Only the vertices tagged with a hub position
        // rotate. Parked instances use the default identity rotation.
        static void RollWheels(Agent a,int quality,float dt,float d2,float before)
        {
            float change=quality==0?38:quality==1?66:92;
            if(!a.distant)change+=7;
            bool far=d2>change*change;
            if(far!=a.distant){
                var p=far?a.proxy:a.parked;
                a.chassis.sharedMesh=p.mesh;
                a.coach.sharedMaterial=p.material;
                a.distant=far;
                if(far)a.coach.SetPropertyBlock(null);
            }
            if(far)return;
            a.wheel=Repeat(a.wheel+dt*a.speed*a.invRadius,2*PI);
            float brake=a.speed<before-.02f||a.speed<.56f?1:0;
            a.motion.SetVector(Roll,new Vector4(Sin(a.wheel),Cos(a.wheel)-1,brake,0));
            a.coach.SetPropertyBlock(a.motion);
        }
        public void Shadows(LongShadows cast)
        {
            foreach(var a in agents)if(a.active&&!a.motor)cast.Add(a.model);
        }
        public void Step(float dt,Vector2 player,float radius,Vector2 parked,bool inCar,int level,bool race)
        {
            elapsed+=dt;lights.Tick(dt);
            if((player-center).sqrMagnitude>35*35)Nearby(player);
            int count=level==0?24:level==1?38:48;
            for(int j=0;j<agents.Length;j++){
                var a=agents[j];
                if(j>=count||a.motor&&race){if(a.active){a.active=false;a.model.Show(false);}continue;}
                float d2=(a.point-player).sqrMagnitude;
                if(!a.active||d2>(a.motor?295*295:183*183)){
                    if((a.retry-=dt)>0)continue;
                    Reset(a,player,elapsed<.5f);if(!a.active)continue;
                }
                float before=a.speed;
                Advance(a,dt,player,radius,parked,inCar);
                if(a.motor)RollWheels(a,level,dt,(a.point-player).sqrMagnitude,before);
                a.yaw+=Diff(a.yaw,Angle(a.dir))*Ease(a.motor?6.7f:9,dt);
                a.model.Move(city.Pos(a.point,-.012f),a.motor||a.cycle?city.Ground(a.point,a.yaw):Turn(a.yaw));
                if(!a.motor){
                    a.anim+=dt;
                    if(d2<40*40||a.anim>.071f){a.model.motion.Step(a.anim,a.speed,false);a.anim=0;}
                }
            }
        }
        public bool Resolve(ref Vector2 p,float radius,bool motor)
        {
            bool collision=false;
            foreach(var a in agents){
                if(!a.active||(a.point-p).sqrMagnitude>36||!a.motor&&!motor)continue;
                float r=a.Width+radius;
                var d=p-(a.point+a.dir*Clamp(Vector2.Dot(p-a.point,a.dir),-a.Radius+a.Width,a.Radius-a.Width));
                if(d.sqrMagnitude>=r*r)continue;
                p+=d.normalized*(r-d.magnitude+.016f);collision=true;
            }
            return collision;
        }
    }
}
