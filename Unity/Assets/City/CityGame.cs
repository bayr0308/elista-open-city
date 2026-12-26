using System;
using System.Globalization;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Scripting;
using static UnityEngine.Mathf;
using static Elista.Geo;
#if !UNITY_WEBGL || UNITY_EDITOR
using UnityEngine.InputSystem;
#endif

namespace Elista
{
    [Preserve]
    public sealed partial class CityGame : MonoBehaviour
    {
        public Camera view;
        public Light sun;
        Catalog art;
        Survey city;
        World world;
        Traffic traffic;
        LongShadows peopleShade;
        Route route;
        Guidance guide;
        Model pilot,bike,car,walker,parkedBike;
        readonly Vector2 origin=new(-19.7f,22.3f);
        const float initialAngle=.226f;
        readonly int[] colors={0xf5f2e9,0x313844,0xb41621,0x1460a2,0x1b765c,0xa4abb8,0xe3a124};
        [Serializable] public sealed class Progress
        {
            public int quality=1,day=1,weather,paint,visited,delivered,cash,record;
            public int equipment,shift,earned,gratuity,shifts,topShift;
            public bool lights;
            public DeliverySave trip;
            public float best;
        }
        [Serializable] public sealed class ViewGoal
        {
            public string kind,name,address;
            public float x,z;
            public int site=-1,ward=-1,venue=-1,step,total;
            public float[] path;
        }
        readonly ViewGoal card=new();
        Progress stats=new();
        enum Ride{Walk,Car,Bike}
        Ride ride=Ride.Car;
        bool paused,ready,brake,skid;
        int keys,prevKeys;
        float dt,totalTime,hudTimer,navTimer,slowdown,remainingRoute;
        Vector2 lastPath;
        string lastAddress="";
        readonly float[] axis=new float[3],frame=new float[26];
        public bool DeliveryActive=>active!=null;
        public int DeliveryStage=>active==null?0:collected?2:1;
        public float Speed=>speed;
        public int Money=>stats.cash;
        public int TrafficSignals=>traffic.lights.sites.Count;
        public Vector2 Position=>pos;

        #if UNITY_WEBGL && !UNITY_EDITOR
        // The splash still covers the first two frames (totalTime <= .168 s).
        // Draw the same no-shadow pass as the lake on frame one so the driver
        // does not need to link a new program during the player's first visit.
        UnityEngine.Rendering.Universal.UniversalAdditionalCameraData firstFrame;
        void PrepareWaterPass()
        {
            if(firstFrame){
                firstFrame.renderShadows=true;
                firstFrame=null;
            }else if(totalTime==0&&view.TryGetComponent(out UnityEngine.Rendering.Universal.UniversalAdditionalCameraData data)&&data.renderShadows){
                data.renderShadows=false;firstFrame=data;
            }
        }
        [DllImport("__Internal")] static extern int Elista_Read([In,Out]float[] axis);
        [DllImport("__Internal")] static extern void Elista_Frame(float[] frame,int count);
        [DllImport("__Internal")] static extern void Elista_Message(string topic,string data);
        #endif

        void Start()
        {
            Application.targetFrameRate=-1;
            #if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput=false;
            #else
            var saved=PlayerPrefs.GetString("e08");if(saved.Length>1)stats=JsonUtility.FromJson<Progress>(saved);
            #endif
            city=new Survey();art=new Catalog();world=new World(city,art,transform,sun);
            traffic=new Traffic(city,art,transform);
            peopleShade=new LongShadows(city,art,transform);
            route=new Route(city);guide=new Guidance(city,art,transform);
            SpawnPlayer();InitPeople();InitFlock();
            Apply();
            world.Stream(pos,true);
            PlaceCamera(0);
            ResumeActivity();UpdatePath();
            ready=true;Send("ready","2");
        }
        void Apply()
        {
            stats.quality=Clamp(stats.quality,0,2);stats.day=Clamp(stats.day,0,2);
            stats.paint=Clamp(stats.paint,0,colors.Length-1);
            world.Quality(stats.quality);world.Day(stats.day);world.Weather(stats.weather);
            art.Tint("paint",RGB(colors[stats.paint]));
        }
        void Save()
        {
            stats.shift=board.shift;stats.earned=board.earned;
            stats.trip=DeliverySnapshot();
            string json=JsonUtility.ToJson(stats);
            #if !UNITY_WEBGL || UNITY_EDITOR
            PlayerPrefs.SetString("e08",json);PlayerPrefs.Save();
            #endif
            Send("save",json);
        }
        void Send(string key,string data="")
        {
            #if UNITY_WEBGL && !UNITY_EDITOR
            Elista_Message(key,data??"");
            #else
            EditorFeedback(key,data);
            #endif
        }
        void Toast(string message,string sound="tip"){Send("toast",message);Send("sound",sound);}
        void Pause(bool value)
        {
            if(value&&!paused&&active!=null)Save();
            if(value)StopRearView();
            paused=value;keys=prevKeys=0;axis[0]=axis[1]=axis[2]=0;
            #if UNITY_WEBGL && !UNITY_EDITOR
            OnDemandRendering.renderFrameInterval=value?30:1;
            #endif
        }
        void OnDestroy(){ReleaseRearView();OnDemandRendering.renderFrameInterval=1;world?.RestoreSettings();}
        static int Number(string[] args,int i=1)=>args.Length>i&&int.TryParse(args[i],out int v)?v:0;
        static float Real(string value)=>float.TryParse(value,NumberStyles.Float,CultureInfo.InvariantCulture,out float x)&&IsFiniteValue(x)?x:0;
        static bool IsFiniteValue(float x)=>!float.IsNaN(x)&&!float.IsInfinity(x);

        // A single command surface handles browser controls, touch and editor input.
        [Preserve] public void Do(string command)
        {
            if(!ready||string.IsNullOrEmpty(command))return;
            if(command.StartsWith("init ",StringComparison.Ordinal)){
                stats=JsonUtility.FromJson<Progress>(command.Substring(5));
                Apply();SendVenues();ResumeActivity();UpdatePath();Save();Sync();return;
            }
            var arg=command.Split(' ');int k=Number(arg);
            if(Flying&&arg[0] is "travel" or "district" or "shop" or "order" or "race" or "recover" or "aerial" or "camera" or "bike" or "interact" or "point" or "venue" or "place" or "ward")
                LeaveFlight(false);
            switch(arg[0]){
                case "fly":if(Flying)LeaveFlight(false);else TakeOff(false);break;
                case "orbit":TakeOff(true);break;
                case "pause":Pause(true);break;
                case "resume":Pause(false);break;
                case "quality":stats.quality=Clamp(k,0,2);world.Quality(stats.quality);Save();break;
                case "day":stats.day=arg.Length==1?(stats.day+1)%3:Clamp(k,0,2);world.Day(stats.day);
                    if(stats.day!=2&&stats.weather==2){stats.weather=0;world.Weather(0);}
                    Save();break;
                case "weather":
                    stats.weather=arg.Length==1?(stats.weather+1)%3:Clamp(k,0,2);
                    if(stats.weather==2){stats.day=2;world.Day(stats.day);}
                    world.Weather(stats.weather);
                    Save();break;
                case "paint":stats.paint=Clamp(k,0,colors.Length-1);art.Tint("paint",RGB(colors[stats.paint]));Save();break;
                case "lights":stats.lights=!stats.lights;Save();break;
                case "camera":ChangeCamera(false);break;
                case "aerial":ChangeCamera(true);break;
                case "cockpit":if(Car&&!Flying){camIndex=InSeat?DriverCamera:2;ChangeCamera(false);}break;
                case "horn":if(!Flying)disturbUntil=totalTime+.65f;Send("sound",ride==Ride.Car?"horn":"bell");break;
                case "interact":SwitchRide(false);break;
                case "bike":SwitchRide(true);break;
                case "action":if(Flying)LeaveFlight(true);else Act();break;
                case "recover":Recover();break;
                case "shop":ShowBoard(arg.Length==1?-1:k);break;
                case "venue":
                    if(!race&&active==null&&k>=0&&k<city.cafes){
                        var t=city.stops[k];Goal(t.point,"nav",t.name,-1,-1,t.address);card.venue=k;
                    }
                    break;
                case "order":Accept(k);break;
                case "upgrade":Buy(k);break;
                case "shift":EndShift();break;
                case "cancel":if(active!=null)Cancel();break;
                case "race":if(active==null)StartRace();break;
                case "free":if(active==null)Free();break;
                case "tour":if(active==null)Tour();break;
                case "travel":if(active==null&&!race)Travel(k,false);break;
                case "district":if(active==null&&!race)Travel(k,true);break;
                case "place":if(active==null&&!race)Choose(k,false);break;
                case "ward":if(active==null&&!race)Choose(k,true);break;
                case "overlook":
                    if(arg.Length==3)Overlook(new Vector2(Real(arg[1]),Real(arg[2])));
                    break;
                case "point":
                    if(arg.Length>=3&&active==null&&!race){
                        var q=new Vector2(Clamp(Real(arg[1]),city.min.x+8,city.max.x-8),Clamp(Real(arg[2]),city.min.y+8,city.max.y-8));
                        string loc=arg.Length>3&&command.Length<210?string.Join(" ",arg,3,arg.Length-3):city.Street(q);
                        Goal(q,"nav",loc);
                    }
                    break;
            }
            if(navDirty)UpdatePath();
            Sync();
        }
        void Update()
        {
            if(!ready)return;
            #if UNITY_WEBGL && !UNITY_EDITOR
            if(paused)return;
            if(totalTime==0||firstFrame)PrepareWaterPass();
            keys=Elista_Read(axis);
            #else
            EditorKeys();
            if(paused)return;
            #endif
            dt=Min(Time.unscaledDeltaTime,.084f);
            totalTime+=dt;
            if(Flying)MoveFlight();
            else {Drive();PlaceCamera(dt);}
            MirrorView();
            var focus=Flying?drone:pos;
            world.Stream(focus);
            var eye=view.transform.position;
            view.farClipPlane=world.SkyView(eye.South(),Forward(look),eye.y-city.Y(eye.South()),camIndex==3||Flying,dt);
            traffic.Step(dt,focus,Car&&!Flying?1.204f:.42f,carPos,Car&&!Flying,stats.quality,race);
            if(!Flying)Advance();
            LocalLife(focus);Listen();Flock(focus);Ducks(focus);
            if(peopleShade.Begin(view,sun,stats.quality,stats.day,stats.weather==1)){
                foreach(var local in locals)peopleShade.Add(local.person);
                traffic.Shadows(peopleShade);
                peopleShade.Add(walker);peopleShade.Add(pilot);
                peopleShade.Add(stand);peopleShade.Add(bike);
                peopleShade.Finish();
            }
            world.Draw(dt,view);
            navTimer-=dt;
            if(navDirty||hasGoal&&navTimer<=0&&(lastPath-pos).sqrMagnitude>3.2f)UpdatePath();
            if((hudTimer-=dt)<=0){hudTimer=.049f;Sync();}
            prevKeys=keys;
        }

        void Sync()
        {
            MirrorView();
            var focus=Flying?drone:pos;
            var street=city.Street(focus);
            if(lastAddress!=street){lastAddress=street;Send("street",street);}
            var pin=!Flying&&hasGoal?view.WorldToViewportPoint(city.Pos(goal,active!=null?2.36f:2.97f)):Vector3.zero;
            frame[0]=focus.x;frame[1]=focus.y;frame[2]=Flying?look:yaw;frame[3]=look;
            frame[4]=Flying?glide.magnitude:speed;frame[5]=(int)ride;frame[6]=city.Y(focus)+124+(Flying?altitude:0);
            frame[7]=carPos.x;frame[8]=carPos.y;frame[9]=bikePos.x;frame[10]=bikePos.y;
            frame[11]=pin.x;frame[12]=1-pin.y;frame[13]=pin.z;
            frame[14]=hasGoal?Vector2.Distance(focus,goal):0;frame[15]=remainingRoute;
            frame[16]=Flying?altitude:race?raceTime:active!=null?orderTime:0;
            frame[17]=brake?1:0;frame[18]=skid?1:0;frame[19]=airborne?1:0;
            frame[20]=Flying?0:Context();frame[21]=camIndex;frame[22]=world.Pending;
            frame[23]=(keys&1)>0?1:0;frame[24]=lamps?1:0;frame[25]=totalTime;
            #if UNITY_WEBGL && !UNITY_EDITOR
            Elista_Frame(frame,frame.Length);
            #endif
        }
    }
}
