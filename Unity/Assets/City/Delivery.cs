using System;
using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        [Serializable] public sealed class Offer
        {
            public int restaurant,client,meters,approach,fee,bonus,seconds,number;
            public string name,origin,address,dish;
        }
        [Serializable] public sealed class Board
        {
            public Offer[] offers;
            public int shift,earned,restaurant=-1;
        }
        [Serializable] public sealed class Receipt
        {
            public int fare,tip,sum,balance,shift,earned;
            public string address,name;
            public float duration;
        }
        readonly Board board=new();
        Offer active;
        // Cosmetic menus are HTML, but the economy and riding behaviour
        // live with the same C# state in both Web and Editor.
        readonly int[] prices={160,320,480};
        bool Equipped(int id)=>(stats.equipment&(1<<id))!=0;
        void Buy(int id)
        {
            if(active!=null||race||id<0||id>=prices.Length||Equipped(id)||stats.cash<prices[id])return;
            stats.equipment|=1<<id;stats.cash-=prices[id];
            Save();Send("sound","success");
        }
        void EndShift()
        {
            if(active!=null||race||board.shift<=0)return;
            stats.topShift=Max(stats.topShift,board.earned);
            stats.shifts++;board.earned=board.shift=0;stats.gratuity=0;
            board.offers=null;Save();Send("sound","success");
        }
        void LoadShift()
        {
            board.shift=stats.shift;board.earned=stats.earned;
        }
        [Serializable] public sealed class DeliverySave
        {
            public Offer order;
            public bool riding,collected;
            public float x,z,yaw,carX,carZ,heading,elapsed;
            public int count,earned;
        }
        float nextSave;
        DeliverySave DeliverySnapshot()
        {
            if(active==null)return null;
            nextSave=totalTime+5;
            return new DeliverySave{
                riding=Bike,collected=collected,order=active,x=pos.x,z=pos.y,yaw=yaw,
                carX=carPos.x,carZ=carPos.y,heading=carYaw,elapsed=orderTime,count=board.shift,earned=board.earned
            };
        }
        bool RestoreOrder()
        {
            var s=stats.trip;
            if(s==null||s.order==null)return false;
            var order=s.order;
            if(order.number<1||order.restaurant<0||order.restaurant>=city.cafes||order.client<city.cafes||order.client>=city.stops.Length)return false;
            bool Inside(float x,float z)=>x>=city.min.x&&z>=city.min.y&&x<=city.max.x&&z<=city.max.y;
            if(!Inside(s.x,s.z)||!Inside(s.carX,s.carZ)||!IsFiniteValue(s.yaw)||!IsFiniteValue(s.heading)||!IsFiniteValue(s.elapsed))return false;
            var cafe=city.stops[order.restaurant];var home=city.stops[order.client];
            order.name=cafe.name;order.origin=cafe.address;order.address=home.address;order.dish=cafe.dish;
            active=order;collected=s.collected;orderTime=Max(0,s.elapsed);
            board.shift=s.count;board.earned=s.earned;
            ride=s.riding?Ride.Bike:Ride.Walk;pos=new Vector2(s.x,s.z);
            carPos=new Vector2(s.carX,s.carZ);carYaw=s.heading;bikeYaw=yaw=s.yaw;
            bikePos=Bike?pos:Door(pos,yaw,1.21f);ResetMotion();
            if(collected)ToCustomer(home);else Goal(cafe.point,"pickup",cafe.name,-1,-1,cafe.address);
            world.Stream(pos,true);PositionModels();PlaceCamera(0);
            Send("accepted",JsonUtility.ToJson(active));
            Send("toast",collected?"Заказ в сумке. Продолжай доставку":"Заказ восстановлен. Едем в "+cafe.name);
            nextSave=totalTime+5;
            return true;
        }
        void ToCustomer(Stop client)
        {
            Goal(client.point,"dropoff",client.address,-1,-1,"Передай заказ у подъезда");
            if(receiver==null)receiver=art.Create("ped5",transform);
            receiver.Show(true);
            receiver.Move(city.Pos(client.wall+client.normal*2.35f),Turn(client.yaw+PI));
        }
        int previousCafe=-1,previousClient=-1;
        float orderTime;
        bool collected;
        Model receiver;
        public int CurrentOrder=>active==null?0:active.number;
        [Serializable] public sealed class Venues
        {
            public float[] coords;
            public int[] prices;
        }
        void SendVenues()
        {
            var list=new Venues{prices=prices,coords=new float[city.cafes*2]};
            for(int j=0;j<city.cafes;j++){
                list.coords[j*2]=city.stops[j].point.x;
                list.coords[j*2+1]=city.stops[j].point.y;
            }
            Send("venues",JsonUtility.ToJson(list));
        }
        void ShowBoard(int selected=-1)
        {
            if(race){Toast("Заверши заезд, чтобы принять заказ");return;}
            if(active!=null){Send("job",JsonUtility.ToJson(active));return;}
            board.restaurant=selected>=0&&selected<city.cafes?selected:-1;
            var nearby=new int[city.cafes];
            for(int j=0;j<nearby.Length;j++)nearby[j]=j;
            float Distance(int id)=>Vector2.Distance(city.stops[id].point,pos)+(id==previousCafe?450:0);
            Array.Sort(nearby,(a,b)=>Distance(a).CompareTo(Distance(b)));
            board.offers=new Offer[3];
            for(int n=0;n<3;n++){
                int pick=n==2?Min(nearby.Length-1,2+(stats.delivered*3+board.shift)%Max(1,nearby.Length-2)):n;
                var cafe=city.stops[board.restaurant<0?nearby[pick]:board.restaurant];
                float best=float.MaxValue;int choice=city.cafes;
                float requested=(n==0?218:n==1?496:950)+(stats.delivered*31+cafe.index*53)%114;
                for(int j=city.cafes;j<city.stops.Length;j++){
                    var t=city.stops[j];
                    float d=Vector2.Distance(t.point,cafe.point);
                    if(d<115||d>2330||j==previousClient)continue;
                    float score=Abs(requested-d);
                    for(int k=0;k<n;k++)if(board.offers[k].client==j)score+=500;
                    if(score<best){best=score;choice=j;}
                }
                var home=city.stops[choice];
                route.Find(pos,cafe.point,false);
                int approach=CeilToInt(route.Length);
                var path=route.Find(cafe.point,home.point,false);
                int meters=CeilToInt(route.Length);
                // Keep a short first delivery even when a nearby cul-de-sac has a long detour.
                if(n==0&&(meters>602||path.Count<3)){
                    int shortest=meters;
                    for(int j=city.cafes;j<city.stops.Length;j++){
                        var t=city.stops[j];
                        float gap=(t.point-cafe.point).magnitude;
                        if(gap<124||gap>356||j==previousClient)continue;
                        var via=route.Find(cafe.point,t.point,false);
                        if(via.Count>=3&&route.Length<shortest){shortest=CeilToInt(route.Length);home=t;}
                    }
                    meters=shortest;
                }
                board.offers[n]=new Offer{
                    number=108+(stats.delivered*3+n)%880,restaurant=cafe.index,client=home.index,
                    name=cafe.name,origin=cafe.address,address=home.address,dish=cafe.dish,
                    meters=meters,approach=approach,seconds=RoundToInt(Max(92,RoundToInt(meters/4.44f+49))*(Equipped(2)?1.2f:1f)),
                    fee=RoundToInt(82+Min(4500,approach)*.038f+meters*.157f),
                    bonus=25+10*n+Min(30,meters/43)
                };
            }
            Send("board",JsonUtility.ToJson(board));
        }
        void Accept(int id)
        {
            if(active!=null||race||board.offers==null||id<0||id>=board.offers.Length)return;
            if(Abs(speed)>3.54f){Toast("Остановись, прежде чем начинать доставку");return;}
            active=board.offers[id];orderTime=0;collected=false;
            if(!Bike)TakeBike();
            var cafe=city.stops[active.restaurant];
            Goal(cafe.point,"pickup",cafe.name,-1,-1,cafe.address);
            AimForStreet();Save();
            Send("accepted",JsonUtility.ToJson(active));
            Toast("Забери заказ в "+cafe.name,"bell");
        }
        void AimForStreet()
        {
            if(!Bike)return;
            var way=route.Find(pos,goal,false);var target=goal;
            for(int j=1;j<way.Count;j++)if((way[j]-pos).sqrMagnitude>13){target=way[j];break;}
            if((target-pos).sqrMagnitude>1){yaw=look=bikeYaw=Angle(target-pos);hold=0;}
        }
        void Cancel()
        {
            active=null;collected=false;orderTime=0;
            receiver?.Show(false);Free();Save();Send("canceled");
            Toast("Заказ отменён. Баланс сохранился");
        }
        void Exchange()
        {
            if(active==null)return;
            if((goal-pos).magnitude>5.85f){Toast(collected?"Подъедь к получателю":"Подъедь ко входу в кафе");return;}
            if(Abs(speed)>2.43f){Toast("Притормози и нажми E ещё раз");return;}
            if(!collected){
                collected=true;orderTime=0;
                ToCustomer(city.stops[active.client]);Save();
                Send("pickup",JsonUtility.ToJson(active));
                Toast("Заказ в сумке. Вези по адресу "+active.address,"pickup");
            }else{
                int tip=orderTime<=active.seconds?active.bonus:0;
                int sum=active.fee+tip;
                stats.cash+=sum;stats.delivered++;board.shift++;board.earned+=sum;stats.gratuity+=tip;
                stats.record=Max(stats.record,sum);
                previousCafe=active.restaurant;previousClient=active.client;
                var receipt=new Receipt{fare=active.fee,tip=tip,sum=sum,balance=stats.cash,duration=orderTime,name=active.name,
                    address=active.address,shift=board.shift,earned=board.earned};
                active=null;collected=false;orderTime=0;board.offers=null;
                receiver.Show(false);Free();Save();Pause(true);
                Send("sound","success");Send("paid",JsonUtility.ToJson(receipt));
            }
        }
        void AdvanceDelivery()
        {
            if(totalTime>=nextSave)Save();
            if(!collected)return;
            orderTime+=dt;
            if(orderTime>active.seconds&&orderTime-dt<=active.seconds)Toast("Без чаевых. Основная оплата сохранится");
            if(receiver!=null)receiver.motion.Step(dt,0,false);
        }
    }
}
