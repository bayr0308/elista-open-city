using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        const int FreeCamera=4;
        bool Flying=>camIndex==FreeCamera;
        Vector2 drone,glide,launchFrom,launchTo,orbitCenter;
        float rise,altitude,desiredAltitude,zoomLens,orbitRadius,orbitAngle;
        float beforeYaw,beforePitch,startHeight,startPitch,startAngle,endAngle,targetPitch;
        int previousCamera;
        bool beforeHero,orbit;

        void TakeOff(bool cinematic)
        {
            if(race||active!=null){Toast("Полёт доступен после заезда или доставки");return;}
            if(Flying){SetOrbit(!orbit);return;}
            previousCamera=camIndex;beforeYaw=look;beforePitch=pitch;beforeHero=hero;
            camIndex=FreeCamera;
            speed=lean=slip=steer=h=v=0;
            brake=skid=airborne=hero=false;walking=Vector2.zero;
            PositionModels();
            startAngle=look;
            startPitch=view.transform.eulerAngles.x*Mathf.Deg2Rad;
            if(startPitch>PI)startPitch-=2*PI;
            drone=launchFrom=view.transform.position.South();
            startHeight=altitude=view.transform.position.y-city.Y(drone);
            float best=172*172;
            int id=-1;
            for(int j=0;j<city.places.Length;j++){
                float sq=(city.places[j].center-pos).sqrMagnitude;
                if(sq<best){best=sq;id=j;}
            }
            if(id<0&&(pos-new Vector2(-386,-1644)).sqrMagnitude<191*191){
                orbitCenter=new Vector2(-386,-1644);orbitRadius=132;
                desiredAltitude=39;endAngle=-.298f;targetPitch=.206f;
                launchTo=orbitCenter-Forward(endAngle)*orbitRadius;
            }else if(id>=0){
                orbitCenter=city.places[id].center;
                endAngle=id==0?-.498f:Angle((orbitCenter-pos).normalized);
                orbitRadius=id==3?138:id==4?97:id==1?57:68;
                desiredAltitude=id==3?59:id==4?47:id==1?28:34;
                targetPitch=id==3?.285f:id==1?.281f:.312f;
                launchTo=orbitCenter-Forward(endAngle)*orbitRadius;
            }else{
                endAngle=look;desiredAltitude=49;
                targetPitch=.326f;
                launchTo=pos-Forward(look)*8;
                orbitCenter=launchTo+Forward(look)*85;orbitRadius=85;
            }
            rise=0;glide=Vector2.zero;zoomLens=1;
            orbitAngle=endAngle;orbit=cinematic;
            guide.Update(route.points,false,false,false,false,false);
            keys=prevKeys=0;axis[0]=axis[1]=axis[2]=0;
            Send("flight",cinematic?"orbit":"fly");
        }
        void SetOrbit(bool enabled)
        {
            if(!Flying)return;
            if(enabled&&rise>=1){
                orbitRadius=Clamp(altitude*1.93f,41,330);
                orbitCenter=drone+Forward(look)*orbitRadius;
                float best=Min(orbitRadius*orbitRadius,89*89);
                foreach(var site in city.places){
                    var d=(site.center-orbitCenter).sqrMagnitude;
                    if(d>=best||(site.center-drone).sqrMagnitude<29*29)continue;
                    best=d;orbitCenter=site.center;
                }
                orbitAngle=Angle((orbitCenter-drone).normalized);
                orbitRadius=Vector2.Distance(orbitCenter,drone);
            }
            glide=Vector2.zero;orbit=enabled;
            Send("flight",orbit?"orbit":"fly");
        }
        void Overlook(Vector2 target)
        {
            if(race||active!=null)return;
            if(!Flying)TakeOff(false);else SetOrbit(false);
            if(!Flying)return;
            target=Vector2.Max(city.min+Vector2.one*12,Vector2.Min(city.max-Vector2.one*12,target));
            rise=1;zoomLens=1;glide=Vector2.zero;
            look=-.484f;pitch=.587f;
            drone=target-Forward(look)*58.2f;
            drone=Vector2.Max(city.min+Vector2.one*7,Vector2.Min(city.max-Vector2.one*7,drone));
            altitude=desiredAltitude=Max(46,Clearance(drone));
            orbitCenter=target;orbitRadius=(drone-target).magnitude;
            world.Stream(drone,true);MoveFlight();
        }
        void LeaveFlight(bool land)
        {
            if(!Flying)return;
            if(land){
                var road=city.Near(drone,out var center,true,false,false,125);
                bool ok=false;
                for(int j=0;j<56&&!ok;j++){
                    var p=j==0?drone:j==1&&road!=null?center:drone+Forward(j*2.39996f)*(.66f*j);
                    if(!city.Clear(p,.6f)||world.ResolveObstacles(ref p,.573f)||traffic.Resolve(ref p,.533f,false))continue;
                    if((p-carPos).sqrMagnitude<8.4f||(p-bikePos).sqrMagnitude<1.6f)continue;
                    pos=p;ok=true;
                }
                if(!ok){Toast("Здесь тесно. Перелети поближе к улице");return;}
                ride=Ride.Walk;yaw=look;ResetMotion();
            }else{
                camIndex=previousCamera;look=beforeYaw;pitch=beforePitch;hero=beforeHero;
            }
            keys=prevKeys=0;axis[0]=axis[1]=axis[2]=0;orbit=false;
            navDirty=true;navTimer=0;
            view.farClipPlane=world.SkyView(pos,Forward(look),0,false,0);
            if((pos-drone).sqrMagnitude>80*80)world.Stream(pos,true);
            PositionModels();PlaceCamera(0);
            Send("flight","");
            if(land)Toast(city.Street(pos));
        }
        // Keep the oblique camera above actual rooftops, including landmarks
        // whose custom silhouettes are taller than their collision footprints.
        float Clearance(Vector2 p)
        {
            float floor=5.1f;
            foreach(var wall in city.At(p).walls){
                if(wall.top<2||p.x<wall.lo.x-7||p.x>wall.hi.x+7||p.y<wall.lo.y-7||p.y>wall.hi.y+7)continue;
                var q=p;
                if(wall.Push(ref q,5.75f))floor=Max(floor,wall.top+4.25f);
            }
            for(int j=0;j<city.places.Length;j++){
                float radius=j==0?14:j==3?43:j==4?28:12;
                float h=j==0?26:j==3?69:j==4?33:17;
                float range=Vector2.Distance(city.places[j].center,p);
                floor=Max(floor,h*SmoothStep(0,1,(radius+11-range)/12));
            }
            return floor;
        }
        void MoveFlight()
        {
            float along=(keys&1)-((keys>>1)&1);
            float strafe=((keys>>3)&1)-((keys>>2)&1);
            float elevate=((keys>>5)&1)-((keys>>6)&1);
            bool boost=(keys&16)!=0;
            bool manual=along!=0||strafe!=0||elevate!=0||Abs(axis[0])+Abs(axis[1])>.02f;
            if(manual){
                if(orbit)SetOrbit(false);
                if(rise<1){rise=1;desiredAltitude=Max(7.5f,altitude);}
            }
            zoomLens=Clamp(zoomLens+axis[2]*.00067f,.46f,1.35f);
            if(rise<1){
                rise=Min(1,rise+dt/2.42f);
                float t=SmoothStep(0,1,rise);
                drone=Vector2.Lerp(launchFrom,launchTo,t);
                altitude=Lerp(startHeight,desiredAltitude,SmoothStep(0,1,Min(1,rise*1.19f)));
                look=startAngle+Diff(startAngle,endAngle)*t;
                pitch=Lerp(startPitch,targetPitch,t);
                if(rise>.22f)altitude=Max(altitude,Clearance(drone));
            }else if(orbit){
                orbitAngle+=dt*(boost?.28f:.086f);
                drone=orbitCenter-Forward(orbitAngle)*orbitRadius;
                look+=Diff(look,orbitAngle)*Ease(7.3f,dt);
                pitch=Lerp(pitch,Atan2(altitude*.722f,orbitRadius),Ease(1.39f,dt));
            }else{
                look-=axis[0]*.0045f;
                pitch=Clamp(pitch+axis[1]*.00335f,-.58f,1.542f);
                var dir=Forward(look);
                float speed=boost?94:Clamp(11.04f+altitude*.39f,12,41);
                glide=Vector2.Lerp(glide,(dir*along+dir.Right()*strafe).normalized*speed,Ease(6.7f,dt));
                drone+=glide*dt;
                desiredAltitude=Clamp(desiredAltitude+elevate*dt*(boost?58:19),5.5f,286);
            }
            axis[0]=axis[1]=axis[2]=0;
            drone=Vector2.Max(city.min+Vector2.one*6,Vector2.Min(city.max-Vector2.one*6,drone));
            if(rise>=1){
                float ahead=Clearance(drone+glide*.376f);
                float target=Max(desiredAltitude,ahead);
                altitude=Max(Clearance(drone),Lerp(altitude,target,Ease(altitude<target?7.2f:3.71f,dt)));
            }
            view.fieldOfView=(Screen.width<Screen.height?68:54)*zoomLens;
            view.transform.SetPositionAndRotation(city.Pos(drone,altitude),Quaternion.Euler(pitch*Rad2Deg,-look*Rad2Deg,0));
            stand.Show((origin-drone).sqrMagnitude<76*76);
        }
    }
}
