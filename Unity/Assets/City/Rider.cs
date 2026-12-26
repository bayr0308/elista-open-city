using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        Vector2 pos,carPos,bikePos,walking;
        float speed,yaw,carYaw,bikeYaw,look,pitch,hold,zoom;
        float lean,steer,slip,wheel,h,v,impact,ringTime;
        bool airborne,hero,lamps;
        int camIndex,showcase;
        Transform[] tyres;
        Transform driver;
        Model stand;
        Transform carAO,bikeAO,footAO;
        bool Car=>ride==Ride.Car;
        bool Bike=>ride==Ride.Bike;
        bool Foot=>ride==Ride.Walk;
        float CarDistance=>(pos-carPos).magnitude;
        float BikeDistance=>(pos-bikePos).magnitude;

        Transform Shadow(float w,float l,float strength)
        {
            var a=new Batch(art.Mat("ao"));
            a.Shadow(Vector2.zero,0,w,l,Vector2.right,strength,22);
            a.Shadow(Vector2.zero,.003f,w*.74f,l*.81f,Vector2.right,strength*.91f,18);
            if(l>2){
                for(int s=-1;s<=1;s+=2)for(int e=-1;e<=1;e+=2)
                    a.Shadow(new Vector2(s*.726f,e==1?1.171f:-1.321f),.006f,.462f,.573f,Vector2.right,.89f,12);
            }
            var t=Parent("Контактная тень",transform);a.Spawn(t,"Тень");
            return t;
        }
        void SpawnPlayer()
        {
            car=art.Create("car",transform);bike=art.Create("bike",transform);
            walker=art.Create("walk",transform);pilot=art.Create("bag",transform);
            stand=art.Create("post",transform);
            stand.root.localScale=Vector3.one*.954f;
            var point=new Vector2(-10.2f,20.56f);
            stand.Move(city.Pos(point),Turn(.61f));
            var part=art.parts["bike"][0];var frame=part.mesh;
            var surface=new Mesh{name="Велосипед"};
            var weights=frame.boneWeights;var tri=frame.triangles;
            var kept=new System.Collections.Generic.List<int>();
            int start=System.Array.IndexOf(part.names,"bike frame");
            for(int j=0;j<tri.Length;j+=3)if(weights[tri[j]].boneIndex0>=start&&weights[tri[j+1]].boneIndex0>=start&&weights[tri[j+2]].boneIndex0>=start){
                kept.Add(tri[j]);kept.Add(tri[j+1]);kept.Add(tri[j+2]);
            }
            surface.vertices=frame.vertices;surface.normals=frame.normals;surface.colors32=frame.colors32;surface.uv=frame.uv;
            surface.SetTriangles(kept,0);
            parkedBike=new Model("Велосипед",transform,System.Array.Empty<Part>());
            parkedBike.root.gameObject.AddComponent<MeshFilter>().sharedMesh=surface;
            parkedBike.root.gameObject.AddComponent<MeshRenderer>().sharedMaterial=part.material;
            driver=car.root.Find("driver");PrepareCockpit();
            carAO=Shadow(1.91f,4.17f,.968f);
            bikeAO=Shadow(.686f,1.62f,.72f);
            footAO=Shadow(.63f,.504f,.62f);
            tyres=new Transform[4];for(int j=0;j<4;j++)tyres[j]=car.root.Find("wheel"+j);
            pos=carPos=origin;yaw=carYaw=initialAngle;
            bikePos=new Vector2(-10.41f,17.92f);bikeYaw=1.84f;
            hero=true;pitch=.082f;look=-.46f;
            PositionModels();
        }
        void ResetMotion()
        {
            h=v=steer=slip=lean=speed=0;airborne=false;walking=Vector2.zero;
            camIndex=showcase=0;zoom=hold=0;hero=false;look=yaw;pitch=Bike?.136f:Foot?.16f:.184f;
            navDirty=true;navTimer=0;
        }
        Vector2 Door(Vector2 center,float heading,float gap)
        {
            var right=Forward(heading).Right();var forward=Forward(heading);
            for(int n=0;n<6;n++)for(int s=-1;s<=1;s+=2){
                var q=center+right*(s*gap)+forward*(n%2==0?1:-1)*n*.58f;
                if(city.Clear(q,.58f)&&!world.ResolveObstacles(ref q,.56f))return q;
            }
            return center-forward*(gap+1.66f);
        }
        void TakeBike()
        {
            if(Car)pos=Door(carPos,carYaw,2.52f);
            else if(Foot&&BikeDistance<3.36f)pos=bikePos;
            bikePos=pos;ride=Ride.Bike;bikeYaw=yaw;
            ResetMotion();PositionModels();
        }
        void SwitchRide(bool bicycle)
        {
            if(race){Toast("Сначала заверши заезд");return;}
            if(!Foot&&Abs(speed)>2.17f){Toast("Сначала притормози");return;}
            if(bicycle&&!Bike){
                TakeBike();Toast("Велосипед Foodster  ·  Shift для ускорения","bell");return;
            }
            if(Car||Bike){
                bool wasCar=Car;
                bool firstStep=hero&&Car&&(pos-origin).sqrMagnitude<2.1f;
                pos=Door(pos,yaw,Car?1.99f:1.04f);
                if(firstStep){
                    var curb=carPos+Forward(yaw).Right()*3.43f;
                    if(city.Clear(curb,.56f)&&!world.ResolveObstacles(ref curb,.58f))pos=curb;
                    yaw=Angle(city.places[0].center-pos);
                }
                ride=Ride.Walk;
                ResetMotion();PositionModels();
                if(firstStep){pitch=.045f;return;}
                Toast(wasCar?"Ты пешком  ·  B для велосипеда":"Велосипед припаркован  ·  B снова в седло");
            }else if(active!=null||BikeDistance<CarDistance&&BikeDistance<3.52f){
                TakeBike();Toast("Ты на велосипеде","bell");
            }else if(CarDistance<4.2f){
                ride=Ride.Car;pos=carPos;yaw=carYaw;ResetMotion();PositionModels();Toast("За рулём");
            }else Toast("Подойди к машине или нажми B для велосипеда");
        }
        void Recover()
        {
            if(race){ReturnToGate();return;}
            if(active!=null){TakeBike();Toast("Велосипед рядом","bell");return;}
            var r=city.Near(pos,out var point);
            if(r!=null&&city.Clear(point,1.17f)){pos=point;yaw=Angle(r.dir);}
            else{pos=origin;yaw=initialAngle;}
            ride=Ride.Car;carPos=pos;carYaw=yaw;ResetMotion();PositionModels();world.Stream(pos,true);Toast("Машина на дороге");
        }
        void Warp(Vector2 point,float angle,int index=0)
        {
            ride=Ride.Car;pos=carPos=point;yaw=carYaw=angle;
            ResetMotion();
            if(index>0){hero=true;showcase=index;}
            world.Stream(pos,true);PositionModels();PlaceCamera(0);
        }
        void ChangeCamera(bool above)
        {
            hero=false;
            if(above)camIndex=camIndex==3?0:3;
            else camIndex=camIndex switch {0=>1,1 when Car=>2,2 when Car=>DriverCamera,_=>0};
            look=yaw;pitch=InSeat?SeatedPitch:camIndex==3?.88f:camIndex==1?.258f:.165f;
            hold=zoom=glance=0;
        }
        float Slope(Vector2 p,float angle,float span)
        {
            var dir=Forward(angle)*span;
            return (city.Y(p+dir)-city.Y(p-dir))/(2*span);
        }
        bool Collide(Vector2 forward)
        {
            bool crash=false;
            int samples=Car?3:Bike?2:1;
            float radius=Car?.927f:Bike?.366f:.327f;
            for(int j=0;j<samples;j++){
                float d=Car?(j-1)*1.233f:Bike?(j-.5f)*.924f:0;
                var point=pos+forward*d;var test=point;
                bool hit=city.Resolve(ref test,radius,!airborne);
                if(world.ResolveObstacles(ref test,radius,h>.57f))hit=true;
                if(traffic.Resolve(ref test,radius,!Foot))hit=true;
                if(!Car){
                    var dir=Forward(carYaw);
                    var diff=test-carPos-dir*Clamp(Vector2.Dot(test-carPos,dir),-1.265f,1.265f);
                    if(diff.sqrMagnitude<(radius+.906f)*(radius+.906f)){
                        test+=diff.normalized*(radius+.919f-diff.magnitude);hit=true;
                    }
                }
                if(!hit)continue;
                pos+=test-point;
                if(Foot)continue;
                var normal=(test-point).normalized;
                float angular=Vector2.Dot(forward,normal);
                if(angular*speed>=0)continue;
                if(Abs(angular*speed)>3.92f&&slowdown<=0){
                    impact=.113f;slowdown=.49f;Send("sound","bump");
                }
                speed*=1-Min(1.028f,1.24f*angular*angular+.023f);slip*=.12f;
                crash=true;
            }
            return crash;
        }
        void Drive()
        {
            int gas=(keys&1)-((keys>>1)&1);
            int steerInput=((keys>>2)&1)-((keys>>3)&1);
            bool boost=(keys&16)!=0,space=(keys&32)!=0;
            if(keys!=0||Abs(axis[0])+Abs(axis[1])>.03f)hero=false;
            hold-=dt;impact=Max(0,impact-dt);slowdown-=dt;
            if(InSeat&&(axis[0]!=0||axis[1]!=0)){
                glance=Clamp(glance-axis[0]*.004f,-1.34f,1.34f);
                pitch=Clamp(pitch+axis[1]*.0031f,-.21f,.528f);hold=1.38f;
            }else if(camIndex!=2&&(axis[0]!=0||axis[1]!=0)){
                look-=axis[0]*.0055f;
                pitch=Clamp(pitch+axis[1]*.0036f,camIndex==3?.28f:-.071f,camIndex==3?1.38f:.627f);
                hold=2.28f;
            }
            // Close views of a parked car or a face keep the everyday
            // framing at normal zoom and the subject inside the near plane.
            zoom=Clamp(zoom+axis[2]*.00074f,Foot?-.702f:Car&&camIndex<2?-.492f:-.21f,.81f);
            axis[0]=axis[1]=axis[2]=0;
            if(race&&raceTime<0){gas=steerInput=0;space=false;}
            int steps=Max(1,CeilToInt(dt*91));float step=dt/steps;
            brake=skid=false;
            if(Foot){
                if(space&&(prevKeys&32)==0&&!airborne){airborne=true;v=5.21f;Send("sound","jump");}
                Vector2 forward=Forward(look);
                var desired=(forward*gas-forward.Right()*steerInput).normalized*(boost?8.18f:4.63f);
                for(int j=0;j<steps;j++){
                    walking=Vector2.Lerp(walking,desired,Ease(airborne?3.5f:13.6f,step));
                    speed=walking.magnitude;
                    if(speed>.16f)yaw+=Diff(yaw,Angle(walking))*Ease(16.7f,step);
                    pos+=walking*step;
                    Collide(Forward(yaw));
                    if(airborne){v-=14.46f*step;h+=v*step;if(h<=0){h=v=0;airborne=false;}}
                }
            }else{
                float grade=Slope(pos,yaw,Bike?.73f:2);
                var road=city.Near(pos,out var point,true);
                bool off=(road==null||(point-pos).magnitude>road.width*.5f+1.7f)&&(Abs(pos.x)>56||Abs(pos.y)>89);
                for(int j=0;j<steps;j++){
                    float a=Abs(speed);
                    brake=space||gas*speed<-.09f;
                    steer=Lerp(steer,steerInput,Ease(steerInput==0?11:7.6f,step));
                    float accel,drag,rate;
                    if(Bike){
                        float top=boost?13.19f:9.94f;
                        accel=gas*(gas*speed<0?7.34f:4.07f*Max(.074f,1-Pow(a/top,2)));
                        if(Equipped(1)&&gas>0&&speed>=0)accel*=1.17f;
                        drag=space?(Equipped(0)?12.22f:9.4f):(gas==0?.875f:.12f)+a*a*.0045f+(off?.628f:0);
                        rate=Clamp(Tan(steer*.625f/(1+.092f*a))*speed/1.17f,-2.16f,2.16f);
                        if(a<1.78f)rate+=steer*(1.145f-a*.5f);
                        lean=Lerp(lean,Clamp(rate*a*.0235f,-.314f,.314f),Ease(8,step));
                    }else{
                        accel=gas*(gas*speed<0?13.9f:gas>0?7.49f*Max(.084f,1-Pow(a/49f,1.5f)):5.61f);
                        drag=(space?11.8f:gas==0?1.85f:.32f)+a*a*.00092f+(off?.195f*a+.42f:0);
                        rate=Clamp(Tan(.538f/(1+.073f*a+.00285f*a*a)*steer)*speed/2.5f,-1.47f,1.47f)*(space?1.48f:1);
                        skid=space&&a>6.49f||a>18&&Abs(rate)>.793f;
                        slip=Lerp(slip,-rate*a*(skid?.175f:.022f),Ease(skid?4:9.6f,step));
                        lean=Lerp(lean,-rate*a*.00226f,Ease(7.5f,step));
                    }
                    if(space)accel=0;else if(a>.6f||gas!=0)accel-=9.81f*grade;
                    speed=MoveTowards(speed+accel*step,0,drag*step);
                    speed=Clamp(speed,Bike?-2.8f:-12.5f,Bike?14.8f:49f);
                    yaw+=step*rate;
                    var forward=Forward(yaw);
                    pos+=(forward*speed-forward.Right()*slip)*step;
                    Collide(forward);
                    if(Car)wheel+=step*speed/.297f;
                }
                if(Car){carPos=pos;carYaw=yaw;}else{bikePos=pos;bikeYaw=yaw;}
            }
            PositionModels();
        }
        void PositionModels()
        {
            pilot.Show(Foot&&active!=null);walker.Show(Foot&&active==null);bike.Show(Bike);parkedBike.Show(!Bike);
            stand.Show(active==null&&(origin-pos).sqrMagnitude<76*76);
            if(stand.root.gameObject.activeSelf){stand.motion.Step(dt,0,false);stand.motion.Expression(totalTime+2.18f);}
            Dashboard();
            world.Coachwork(carPos);
            var rot=city.Ground(carPos,carYaw);
            car.Move(city.Pos(carPos,-.018f),rot*Quaternion.Euler(0,0,Car?lean*Rad2Deg:0));
            carAO.SetPositionAndRotation(city.Pos(carPos,.016f),rot);
            for(int j=0;j<4;j++)tyres[j].localRotation=Quaternion.Euler(wheel*Rad2Deg,Car&&j<2?-steer*21:0,0);
            bool beam=stats.lights||stats.day==2;lamps=beam;
            art.Tint("stops",Car&&brake?new Color(2.2f,1.31f,1.21f):Color.white);
            art.Tint("head",beam?new Color(1.719f,1.66f,1.39f):Color.white);
            var dir=rot*Vector3.forward;dir.y=0;dir.Normalize();
            Shader.SetGlobalVector("_HeadPos",city.Pos(carPos,.68f)+dir*1.83f);
            Shader.SetGlobalVector("_HeadDir",new Vector4(dir.x,0,dir.z,beam?1:0));
            var r=city.Ground(bikePos,bikeYaw,.73f);
            bikeAO.SetPositionAndRotation(city.Pos(bikePos,.021f),r);
            if(Bike){
                bike.Move(city.Pos(pos,-.009f),r*Quaternion.Euler(0,0,lean*Rad2Deg));
                bike.motion.Step(dt,speed,false);bike.motion.Expression(totalTime);
            }else parkedBike.Move(city.Pos(bikePos,-.021f),r*Quaternion.Euler(0,0,-8));
            footAO.gameObject.SetActive(Foot);
            if(Foot){
                var body=active==null?walker:pilot;
                body.Move(city.Pos(pos,h-.014f),Turn(yaw));body.motion.Step(dt,speed,airborne);body.motion.Expression(totalTime);
                footAO.SetPositionAndRotation(city.Pos(pos,.023f),city.Ground(pos,yaw));
            }
        }
        void PlaceCamera(float delta)
        {
            bool portrait=Screen.width<Screen.height;
            bool high=camIndex==3,hood=camIndex==2&&Car;
            float vel=Clamp01(Abs(speed)/(Bike?13:40));
            if(InSeat){DriverView(portrait,vel,delta);return;}
            float follow=Car?(camIndex==1?.258f:.184f):Bike?.143f:.158f;
            if(hero){
                look=showcase switch {1=>1.68f,2=>.13f,3=>.112f,4=>-.11f,_=>portrait?-.71f:-.46f};
                pitch=showcase switch {1=>.037f,2=>.082f,3=>.012f,4=>.035f,_=>portrait?.045f:.026f};
            }else if(!high&&!Foot&&(hold<=0||hood)){
                look+=Diff(look,yaw)*(hood?1:Ease(Bike?6.24f:4.84f,delta));
                pitch=Lerp(pitch,follow,Ease(4.6f,delta));
            }
            float d=Car?hero?(portrait?11.2f:6.9f):camIndex==1?10.3f:7.45f+vel*.82f:camIndex==1?7.51f:Bike?4.942f:4.24f;
            float y=Car?hero?(portrait?2.94f:2.16f):camIndex==1?4.9f:3.21f+vel*.42f:camIndex==1?3.792f:Bike?2.476f:2.23f;
            if(hero&&showcase>0){d=portrait?9:7.7f;y=2.68f;}
            float off=hero?0:pitch-follow;
            y=Max(.62f,y+d*Sin(off)*.89f);d*=Cos(off);
            d*=1+zoom;y=1.12f+(y-1.12f)*(1+zoom)+h*.65f;
            if(Foot&&!high&&zoom<-.21f){
                float portraitWeight=SmoothStep(0,1,(-zoom-.21f)/.492f);
                y+=portraitWeight*.485f;
            }
            float fov=Car?hero?(showcase>0?58:52):58+vel*9:Bike?58+vel*6:59;
            if(hood){d=-.838f;y=1.31f;pitch=.057f;look=yaw;fov=74;}
            if(high){d=96*(1+zoom)*Cos(pitch);y=96*(1+zoom)*Sin(pitch)+1;fov=59;}
            if(portrait)fov+=11;
            var dir=Forward(look);
            float slope=high?0:Slope(pos,look,hood?1.4f:4.28f);
            if(!high&&!hood){
                for(float step=1.12f;step<d;step+=.41f){
                    var q=pos-dir*step;
                    if(city.Resolve(ref q,.211f,false)){
                        float clipped=Max(1.06f,step-.422f);
                        y=1.46f+(y-1.46f)*clipped/d;d=clipped;break;
                    }
                }
            }
            var eye=pos-dir*d;
            float altitude=Max(city.Y(pos)+y-slope*d,city.Y(eye)+.432f);
            view.fieldOfView=fov;
            view.transform.SetPositionAndRotation(eye.At(altitude+impact*Sin(totalTime*100)),Quaternion.Euler((pitch-Atan(slope))*Rad2Deg,-look*Rad2Deg,high?0:lean*Rad2Deg*.135f));
        }
    }
}
