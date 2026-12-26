using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        bool race,hasGoal,navDirty;
        Vector2 goal;
        float raceTime;
        int gate;
        readonly Vector2[] course={new(-715,101),new(-543,64),new(-330,16),new(-160,-22),new(0,-58),new(190,-100),new(384,-145),
            new(558,-182),new(755,-226),new(940,-267),new(1105,-303),new(1340,-354)};
        void Goal(Vector2 p,string type,string title,int site=-1,int ward=-1,string note="")
        {
            goal=p;hasGoal=true;race=type=="race";
            card.kind=type;card.name=title;card.address=note;card.x=p.x;card.z=p.y;card.site=site;card.ward=ward;
            card.venue=-1;card.step=race?gate:0;card.total=race?course.Length:0;
            navDirty=true;navTimer=0;
        }
        void Free()
        {
            hasGoal=race=false;card.kind="free";card.name="Свободная поездка";card.site=card.ward=card.venue=-1;
            card.x=card.z=0;card.step=card.total=0;card.address="";
            navDirty=true;navTimer=0;
        }
        void ResumeActivity()
        {
            LoadShift();
            if(RestoreOrder())return;
            if((stats.visited&31)==31)Free();else Tour();
        }
        void Tour()
        {
            if((stats.visited&31)==31){stats.visited=0;Save();}
            for(int j=0;j<city.places.Length;j++){
                if((stats.visited&(1<<j))!=0)continue;
                var t=city.places[j];
                Goal(t.goal,"tour",t.name,j);
                return;
            }
        }
        void Choose(int j,bool district)
        {
            var list=district?city.districts:city.places;
            if(j<0||j>=list.Length)return;
            var t=list[j];Goal(t.goal,"nav",t.name,district?-1:j,district?j:-1);
        }
        void Travel(int j,bool district)
        {
            var list=district?city.districts:city.places;
            if(j<0||j>=list.Length)return;
            var t=list[j];Warp(t.start,t.yaw,district?0:j);
            if(district&&j==5){
                // The footpath by the water is car-free. Leave the car in
                // the street on the west bank and start beside the pond.
                ride=Ride.Walk;pos=t.center;yaw=-.308f;
                ResetMotion();pitch=.041f;world.Stream(pos,true);PositionModels();PlaceCamera(0);
            }
            Choose(j,district);Toast(t.name);
        }
        void ReturnToGate()
        {
            if(raceTime<0){StartRace();return;}
            var home=gate>0?course[gate-1]:new Vector2(-819,119.4f);
            Warp(home,Angle(course[gate]-home));raceTime+=3f;Toast("Возвращение на трассу  ·  +3 с");
        }
        void StartRace()
        {
            gate=0;raceTime=-3;
            var start=new Vector2(-819,119.4f);
            Warp(start,Angle(course[0]-start));
            Goal(course[0],"race","Ворота 1");
            Send("sound","start");
        }
        void UpdatePath()
        {
            lastPath=pos;navTimer=active==null?.57f:.425f;navDirty=false;
            var path=route.points;
            if(hasGoal){
                if(race){path.Clear();path.Add(pos);path.Add(goal);}
                else route.Find(pos,goal,Car);
            }else path.Clear();
            remainingRoute=race?Vector2.Distance(pos,goal):hasGoal?route.Length:0;
            int extra=race?Max(0,course.Length-gate-1):0;
            card.path=new float[(path.Count+extra)*2];int k=0;
            foreach(var p in path){card.path[k++]=p.x;card.path[k++]=p.y;}
            if(race)for(int j=gate+1;j<course.Length;j++){card.path[k++]=course[j].x;card.path[k++]=course[j].y;}
            guide.Update(path,hasGoal&&!Flying,active!=null,Car,race,active!=null||card.kind=="nav"||race);
            Send("route",JsonUtility.ToJson(card));
        }
        int NearbyCafe()
        {
            for(int j=0;j<city.cafes;j++)if((pos-city.stops[j].point).sqrMagnitude<7.7f*7.7f)return j;
            return -1;
        }
        int Context()
        {
            if(active!=null)return (goal-pos).sqrMagnitude<5.85f*5.85f?collected?3:2:0;
            if(race)return 0;
            if(NearDucks)return 10;
            if(CanFeed)return 8;
            if(NearFlock)return 9;
            if(Foot&&talkingTo!=null&&(talkingTo.current-pos).sqrMagnitude<14)return 7;
            if(Foot&&(city.places[0].center-pos).sqrMagnitude<15*15)return 1;
            if((pos-new Vector2(-7.2f,20.56f)).sqrMagnitude<5*5||NearbyCafe()>=0)return 4;
            if(Foot&&CarDistance<4.2f)return 5;
            if(Foot&&BikeDistance<3.52f)return 6;
            return 0;
        }
        void Act()
        {
            if(active!=null){Exchange();return;}
            if(race)return;
            switch(Context()){
                case 1:
                    if(totalTime-ringTime>.71f||ringTime<=0){world.Spin();ringTime=totalTime;Toast("Молитвенный барабан","wheel");}
                    break;
                case 4:ShowBoard(NearbyCafe());break;
                case 5:SwitchRide(false);break;
                case 6:SwitchRide(true);break;
                case 7:Say(talkingTo,true);break;
                case 8:Feed();break;
                case 10:CallDucks();break;
                case 9:Toast("Остановись рядом со стаей, чтобы насыпать зерно");break;
                default:Toast("Подойди к метке на карте");break;
            }
        }
        void Advance()
        {
            if(active!=null){AdvanceDelivery();return;}
            if(race){
                raceTime+=dt;
                if(raceTime<0)return;
                if(raceTime-dt<=0)Send("sound","bell");
                if((goal-pos).sqrMagnitude<11*11){
                    gate++;
                    if(gate>=course.Length){
                        if(stats.best<=0||raceTime<stats.best)stats.best=raceTime;
                        Save();Free();Pause(true);Send("sound","success");
                        Send("result",raceTime.ToString("F2",System.Globalization.CultureInfo.InvariantCulture));return;
                    }
                    Goal(course[gate],"race","Ворота "+(gate+1));Send("sound","pass");
                }
                return;
            }
            if(!hasGoal)return;
            if(card.site>=0){
                int j=card.site;Site p=city.places[j];
                if((pos-p.center).sqrMagnitude<=p.range*p.range){
                    bool wasTour=card.kind=="tour";
                    bool fresh=(stats.visited&(1<<j))==0;
                    stats.visited|=1<<j;Save();
                    if(fresh)Toast(p.name+"  ·  Открыто","pass");
                    if((stats.visited&31)==31&&fresh){
                        Free();Pause(true);Send("sound","success");Send("tourDone");return;
                    }
                    if(wasTour)Tour();else Free();
                }
            }else if((pos-goal).sqrMagnitude<81){Toast("Ты на месте","pass");Free();}
        }
    }
}
