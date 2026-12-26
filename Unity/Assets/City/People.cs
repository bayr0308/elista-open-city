using UnityEngine;
using System.Collections.Generic;
using System.Globalization;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        sealed class Citizen
        {
            public Model person;
            public Transform head,upper,elbow,wrist;
            public Transform cup,shade;
            public Vector2 from,to,current,offset;
            public float initial,yaw,speed,along,wait,clock,nextPose,lastPose;
            public int id;
            public bool seated;
            public string greeting,answer;
        }
        readonly List<Citizen> locals=new(36);
        Citizen chatting,talkingTo;
        Transform playerHead;
        float glanceAside,glanceDown,restTime;
        // Approach from the side and the listener turns their head toward
        // the speaker. Leave footsteps and the camera direction independent.
        void Listen()
        {
            if(!Foot||active!=null||speed>.166f||airborne||Flying){
                restTime=glanceAside=glanceDown=0;
                return;
            }
            restTime+=dt;
            // Wait for the idle clip to finish blending with the running pose.
            if(restTime<.14f)return;
            playerHead??=walker.motion.Bone("head");
            float aside=0,down=0;
            if(talkingTo!=null){
                var delta=talkingTo.current+talkingTo.offset-pos;
                float angle=Diff(yaw,Angle(delta));
                float amount=Clamp01((1.83f-Abs(angle))/.73f);
                aside=Clamp(-angle*Rad2Deg*.836f,-46,46)*amount;
                down=(talkingTo.seated?13.5f:2f)*amount;
                if(chatting==talkingTo)down+=2.32f*Sin(totalTime*5.61f)*amount;
            }else if(zoom<-.43f){
                float angle=Diff(yaw,look+PI);
                float blend=Clamp01((.89f-Abs(angle))*2.2f)*Clamp01((-zoom-.43f)/.23f);
                aside=-angle*Rad2Deg*.61f*blend;
                down=Clamp((playerHead.position.y-view.transform.position.y)*22,-8,8)*blend;
            }
            glanceAside=Lerp(glanceAside,aside,Ease(5.1f,dt));
            glanceDown=Lerp(glanceDown,down,Ease(5.1f,dt));
            playerHead.localRotation*=Quaternion.Euler(glanceDown,glanceAside,glanceAside*.073f);
        }
        float talkUntil,nextLine,phraseAt;
        bool speechVisible;
        static Vector2 Square(float x,float z)=>new Vector2(x*Cos(.224f)+z*Sin(.224f),z*Cos(.224f)-x*Sin(.224f));
        void InitPeople()
        {
            var residents=Parent("На прогулке",transform);
            var rnd=new Rand(397);
            var mat=art.Mat("flat");
            void Add(int outfit,Vector2 p,Vector2 q,float yaw,string line,string answer="",bool sitting=false,bool drink=false,float pace=0)
            {
                var body=art.Create("ped"+outfit,residents);
                var a=new Citizen{person=body,from=p,to=q,current=p,initial=yaw,yaw=yaw,along=0,id=locals.Count,
                    speed=pace,clock=rnd.Next()*6,wait=pace==0?0:rnd.Next()*.48f,nextPose=0,
                    greeting=line,answer=string.IsNullOrEmpty(answer)?line:answer,seated=sitting,
                    head=body.motion.Bone("head"),upper=body.motion.Bone("arm1"),elbow=body.motion.Bone("elbow1"),
                    wrist=body.motion.Bone("forearm1")};
                if(drink){
                    var mug=new Batch(mat,false,true);
                    var ink=RGB(0x592e21);
                    var edge=RGB(0xfff0db);
                    var y=Vector3.up;
                    mug.Tube(-y*.061f,y*.072f,.033f,.047f,edge,10);
                    mug.Tube(-y*.028f,y*.044f,.039f,.046f,RGB(0xbe633e),10);
                    mug.Tube(y*.073f,y*.088f,.051f,.049f,ink,10);
                    mug.Tube(y*.088f,y*.091f,.049f,.002f,ink,10);
                    a.cup=Parent("Стакан",a.wrist);
                    mug.Spawn(a.cup,"Чай");
                    a.cup.localPosition=new Vector3(-.041f,-.381f,.021f);
                }
                var shadow=new Batch(art.Mat("ao"));
                shadow.Shadow(Vector2.zero,.012f,.619f,.516f,Vector2.right,.55f,12);
                a.shade=Parent("Тень",residents);shadow.Spawn(a.shade,"Тень");
                a.shade.gameObject.SetActive(false);
                body.motion.Step(a.clock,pace,false);
                body.root.localScale=Vector3.one*rnd.Range(.962f,1.044f);
                body.Show(false);
                locals.Add(a);
            }
            void Pair(int one,int two,Vector2 p,Vector2 facing,string line,string reply,bool tea=false)
            {
                var other=p+facing.normalized*1.41f;
                Add(one,p,p,Angle(facing),line,reply,false,tea);
                Add(two,other,other,Angle(-facing),reply,line);
            }
            void Stroll(int n,Vector2 p,Vector2 q,float speed,string line,string answer="")
            {
                Add(n,p,q,Angle(q-p),line,answer,false,false,speed);
            }
            Pair(4,3,Square(-15.53f,2.77f),Square(.83f,.49f),"Чай со мной будешь?","Попробуй джомбу с борцоками.",true);
            Pair(2,5,Square(-5.96f,9.17f),Square(-.41f,.84f),"Давай у фонтана!","Успеем до заката?",true);
            Stroll(1,Square(-9.45f,9.5f),Square(-9.45f,-24.4f),1.28f,"Менд!","К Золотым воротам? Через дорогу и по аллее.");
            Stroll(6,Square(-10.49f,9.5f),Square(-10.49f,-24.4f),1.28f,"Сегодня идём пешком.","Слева за площадью начинается парк.");
            Stroll(7,Square(3.21f,19),Square(-11.31f,13.43f),1.17f,"Голубей видишь?","Подойди потихоньку и угости их зерном.");
            Stroll(8,Square(-3.17f,9.42f),Square(-2.39f,42.33f),1.53f,"Красиво тут вечером.","Выше всего можно подняться в режиме полёта.");
            Pair(9,10,Square(11.62f,10.76f),Square(1,-.28f),"Встречаемся в семь?","Договорились. У Пагоды.");
            Pair(11,12,Square(4.87f,-18.54f),Square(.31f,1),"До хурула далеко?","Минут пятнадцать пешком.",true);
            Stroll(3,Square(16.79f,-19.7f),Square(16.79f,38),1.33f,"Куда торопишься?","Попробуй объехать всю площадь.");
            Stroll(9,Square(-8.1f,38.81f),Square(17.92f,38.81f),1.08f,"Поедем в Сити-Чесс?","Поищи его на карте.");
            Stroll(12,Square(-12.15f,-21.5f),Square(22.8f,-20.71f),1.39f,"Уже был у арки?","Южный вход вон в той стороне.");
            for(int j=0;j<2;j++){
                var p=Square(-5.55f+j*.97f,25.24f);
                Add(j==0?6:1,p,p,PI+.224f,j==0?"На лавочке так хорошо.":"Отдохнём немного?","У дома шахмат тоже есть где посидеть.",true,j==0);
            }
            Stroll(4,new Vector2(-14.35f,-95.31f),new Vector2(6.81f,-99.52f),1.09f,"Видел сувениры?","За углом ещё одна витрина.");
            Pair(6,1,new Vector2(-1.83f,-102.72f),new Vector2(.88f,-.21f),"Менд! Как дела?","Заходи на чай.",true);
            Stroll(2,new Vector2(42.4f,-108.04f),new Vector2(83.96f,-117.34f),1.22f,"Иду за пиццей.","Посмотри, как светятся витрины.");
            Pair(11,7,new Vector2(55.48f,-115.11f),new Vector2(.96f,-.44f),"Встретимся после работы?","Хорошо, я у кафе.",true);
            Pair(8,9,new Vector2(-414.06f,-1542.13f),new Vector2(1,.49f),"Видишь камыши?","Посмотри, как в воде отражаются дома.",true);
            Stroll(3,new Vector2(-445.21f,-1531.89f),new Vector2(-420.52f,-1519.08f),1.17f,"Менд!","Хорошо гулять у воды.");
            var arch=city.places[2].center;
            Pair(2,3,arch+Square(-9,6),Square(.49f,1),"Под аркой проедет машина?","Да, через центральный пролёт.");
            var gates=city.places[1].center;
            Pair(7,12,gates+Square(8,3),Square(1,.54f),"А это Алтн Босх!","За воротами парк «Дружба».",true);
            var shrine=city.places[3].center;
            Pair(4,5,shrine+Square(-4,39),Square(1,.11f),"Весь хурул в кадр вошёл?","Попробуй отойти к южному входу.");
            Stroll(10,shrine+Square(-17,32),shrine+Square(17,32),1.26f,"Вот это высота!","Хурул особенно красив на закате.");
            Stroll(1,shrine+Square(1.7f,68),shrine+Square(1.7f,32),.93f,"Менд!","Обойди храм по дорожке.");
            var chess=city.places[4].center;
            Pair(3,6,chess+new Vector2(9.81f,23.41f),Vector2.up,"Конём на эф-три?","А я бы пошёл пешкой.");
            Stroll(1,chess+new Vector2(-14,17),chess+new Vector2(14,17),1.18f,"Сыграем партию?","Тут даже площадь как доска.");
            for(int j=0;j<city.cafes;j++){
                var s=city.stops[j];var across=s.normal.Right();
                var p=s.wall+s.normal*1.97f+across*2.38f;
                if(!city.Clear(p,.58f))continue;
                Add((j+6)%12+1,p,p,Angle(-across+s.normal*.24f),j%2==0?"Вам с собой?":"Курьер уже едет?",
                    "Здесь можно взять заказ в Foodster.",false,true);
            }
        }
        void Gesture(Citizen a,float phase,float talk)
        {
            if(a.seated){
                var motion=a.person.motion;
                foreach(int dir in LegSides){
                    string suffix=dir<0?"-1":"1";
                    motion.Bone("thigh"+suffix).localRotation=Quaternion.Euler(-87,dir*8,0);
                    motion.Bone("knee"+suffix).localRotation=Quaternion.Euler(38,0,0);
                    motion.Bone("shin"+suffix).localRotation=Quaternion.Euler(43,0,0);
                    motion.Bone("foot"+suffix).localRotation=Quaternion.Euler(6,0,0);
                    if(dir==1&&a.cup)continue;
                    motion.Bone("arm"+suffix).localRotation=Quaternion.Euler(-18,0,dir*5);
                    motion.Bone("elbow"+suffix).localRotation=Quaternion.Euler(-24,0,0);
                    motion.Bone("forearm"+suffix).localRotation=Quaternion.Euler(-24,0,-12*dir);
                }
            }
            a.person.motion.Expression(phase,talk);
            float side=13*Sin(phase*.914f),tilt=4*Sin(phase*1.55f)+talk*5*Sin(phase*8);
            var toward=pos-a.current-a.offset;
            if(Foot&&!Flying&&toward.sqrMagnitude<15){
                float turn=Diff(a.yaw,Angle(toward));
                float engaged=Clamp01((1.83f-Abs(turn))/.67f)*Clamp01((15-toward.sqrMagnitude)/6);
                side=Lerp(side,Clamp(-turn*Rad2Deg,-48,48)+side*.23f,engaged);
                if(a.seated)tilt-=11*engaged;
            }
            a.head.localRotation=Quaternion.Euler(tilt,side,3.7f*Cos(phase*.71f));
            if(a.cup){
                float sip=Pow(Max(0,Sin(phase*.779f)),9);
                a.upper.localRotation=Quaternion.Euler(-17-sip*24,1,7);
                a.elbow.localRotation=Quaternion.Euler(-40-sip*20,-8,0);
                a.wrist.localRotation=Quaternion.Euler(-40-sip*20,0,-18);
                a.cup.rotation=Quaternion.Euler(0,-a.yaw*Rad2Deg,0)*Quaternion.Euler(-17*sip,0,0);
            }else if(!a.seated&&talk>0){
                a.upper.localRotation=Quaternion.Euler(-48*talk,2,34*talk);
                a.elbow.localRotation=Quaternion.Euler(-53*talk,7,0);
                a.wrist.localRotation=Quaternion.Euler(-53*talk,0,talk*(17+22*Sin(phase*9)));
            }
        }
        static readonly int[] LegSides={-1,1};
        void Say(Citizen speaker,bool answer)
        {
            chatting=speaker;talkUntil=totalTime+(answer?3.9f:3.12f);
            nextLine=totalTime+10.73f;phraseAt=0;
            phrase=answer?speaker.answer:speaker.greeting;
            if(phrase=="Успеем до заката?"&&stats.day==2)phrase="Посмотри, как светится Пагода!";
            if(answer)Send("sound","tip");
        }
        string phrase;
        void LocalLife(Vector2 focus)
        {
            talkingTo=null;
            bool quiet=Flying||camIndex==3||active!=null||race;
            float best=3.63f*3.63f,near=12*12;
            Citizen passing=null;
            bool loading=totalTime<.28f;
            for(int j=0;j<locals.Count;j++){
                var a=locals[j];
                var dist=(a.current-focus).sqrMagnitude;
                bool show=dist<(stats.quality==0?78*78:166*166)&&!(stats.quality==0&&j>=9&&j<17);
                bool hidden=!a.person.root.gameObject.activeSelf;
                if(show==hidden){a.person.Show(show);a.shade.gameObject.SetActive(show);}
                if(!show)continue;
                float speed=0;
                a.clock+=dt;
                if(a.speed>0&&(a.wait-=dt)<=0&&!(a==chatting&&Foot&&dist<13)){
                    var dir=a.to-a.from;
                    float len=dir.magnitude;
                    speed=a.speed; a.along+=speed*dt;
                    if(a.along>len){
                        (a.from,a.to)=(a.to,a.from);a.along=0;a.wait=1.99f+a.id%3*.53f;a.initial=Angle(a.to-a.from);
                    }
                    a.current=Vector2.MoveTowards(a.from,a.to,a.along);
                }
                // Yield to the player. A conversation partner turns towards them.
                Vector2 dodge=Vector2.zero;
                if(!Flying&&!a.seated&&dist<40){
                    float gap=Car?3.65f:Bike?1.69f:.925f;
                    Vector2 away=a.current-pos;
                    if(away.sqrMagnitude<gap*gap)dodge=away.normalized*(gap-away.magnitude);
                }
                a.offset=Vector2.Lerp(a.offset,dodge,Ease(dodge.sqrMagnitude>0?4.7f:2.55f,dt));
                var p=a.current+a.offset;
                if(!a.seated&&a.speed>0)city.Resolve(ref p,.265f,false);
                float y=a.seated?-.459f:-.052f;
                float heading=!a.seated&&Foot&&!quiet&&dist<8.71f&&speed<.1f?Angle(pos-p):a.initial;
                a.yaw+=Diff(a.yaw,heading)*Ease(4.52f,dt);
                a.person.Move(city.Pos(p,y),Turn(a.yaw));
                a.shade.SetPositionAndRotation(city.Pos(p,.003f),city.Ground(p,a.yaw));
                if(dist<35*35||a.nextPose<=totalTime||hidden){
                    float phase=a.clock+a.id*6.21f;
                    a.person.motion.Step(Min(.23f,a.clock-a.lastPose),speed,false);
                    a.lastPose=a.clock;
                    a.nextPose=totalTime+(dist>82*82?.203f:.071f);
                    float talk=chatting==a?Clamp01((talkUntil-totalTime)*3):0;
                    Gesture(a,phase,talk);
                }
                if(quiet||loading)continue;
                if(Foot&&dist<best){best=dist;talkingTo=a;}
                if(dist>=near||totalTime<nextLine||totalTime<3.68f||a==chatting||Abs(this.speed)>5.4f)continue;
                var screen=view.WorldToViewportPoint(city.Pos(p,1.96f));
                if(screen.z<1.6f||screen.x<.245f||screen.x>.83f||screen.y<.24f||screen.y>.72f)continue;
                if(!city.ClearSpan(pos,p,.02f))continue;
                near=dist;passing=a;
            }
            if(passing!=null&&!quiet&&Foot)Say(passing,false);
            if(chatting==null||totalTime>=talkUntil||quiet||(chatting.current-pos).sqrMagnitude>19*19){
                chatting=null;
                if(speechVisible){speechVisible=false;Send("talk");}
                return;
            }
            if(totalTime<phraseAt)return;
            phraseAt=totalTime+.036f;
            var point=view.WorldToViewportPoint(chatting.head.position+Vector3.up*.402f);
            if(point.z<.4f||point.x<.108f||point.x>.892f||point.y<.157f||point.y>.8f){
                if(speechVisible){Send("talk");speechVisible=false;}
                return;
            }
            speechVisible=true;
            Send("talk",string.Format(CultureInfo.InvariantCulture,"[{0:F2},{1:F2},\"{2}\"]",point.x*100,(1-point.y)*100,phrase));
        }
    }
}
