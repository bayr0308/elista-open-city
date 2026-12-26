#if !UNITY_WEBGL || UNITY_EDITOR
using UnityEngine;
using UnityEngine.InputSystem;
using static UnityEngine.Mathf;
namespace Elista
{
    // Native controls for designers playing the scene in the Unity Editor.
    public sealed partial class CityGame
    {
        string overlay="",notice="";
        float until;
        void EditorFeedback(string topic,string data)
        {
            if(topic=="toast"){notice=data;until=Time.unscaledTime+3;}
            if(topic=="board"||topic=="paid"||topic=="result"||topic=="tourDone"){
                overlay=topic;Pause(true);
            }
            if(topic=="job"){notice=active.name+"  "+active.address;until=Time.unscaledTime+3;}
        }
        void ResumeEditor(){overlay="";Pause(false);}
        void EditorKeys()
        {
            var k=Keyboard.current;if(k==null)return;
            if(k.escapeKey.wasPressedThisFrame){if(paused)ResumeEditor();else{overlay="pause";Pause(true);}return;}
            if(k.gKey.wasPressedThisFrame){if(paused)ResumeEditor();else Do("shop");return;}
            if(k.mKey.wasPressedThisFrame){
                if(paused)ResumeEditor();else{overlay="map";Pause(true);}return;
            }
            if(paused)return;
            keys=0;
            if(k.wKey.isPressed||k.upArrowKey.isPressed)keys|=1;
            if(k.sKey.isPressed||k.downArrowKey.isPressed)keys|=2;
            if(k.aKey.isPressed||k.leftArrowKey.isPressed)keys|=4;
            if(k.dKey.isPressed||k.rightArrowKey.isPressed)keys|=8;
            if(k.shiftKey.isPressed)keys|=16;
            if(k.spaceKey.isPressed)keys|=32;
            if(k.qKey.isPressed||k.ctrlKey.isPressed)keys|=64;
            if(k.jKey.wasPressedThisFrame)Do("fly");
            if(k.oKey.wasPressedThisFrame)Do("orbit");
            if(k.yKey.wasPressedThisFrame)Do("weather");
            if(k.bKey.wasPressedThisFrame)Do("bike");
            if(k.fKey.wasPressedThisFrame)Do("interact");
            if(k.eKey.wasPressedThisFrame)Do("action");
            if(k.tKey.wasPressedThisFrame)Do("day");
            if(k.lKey.wasPressedThisFrame)Do("lights");
            if(k.cKey.wasPressedThisFrame)Do("camera");
            if(k.rKey.wasPressedThisFrame)Do("recover");
            var mouse=Mouse.current;if(mouse==null)return;
            if(mouse.leftButton.isPressed){axis[0]=mouse.delta.x.ReadValue();axis[1]=-mouse.delta.y.ReadValue();}
            axis[2]=-mouse.scroll.y.ReadValue();
        }
        void OnGUI()
        {
            if(!ready)return;
            GUI.Box(new Rect(15,15,373,117),"ЭЛИСТА    08   •   "+lastAddress);
            if(Flying){
                GUI.Label(new Rect(28,38,355,25),"Высота над улицей   "+RoundToInt(altitude)+" м");
                GUI.Label(new Rect(28,61,355,25),"Пробел / Q   Высота     Shift   Быстрее");
                GUI.Label(new Rect(28,86,355,25),"O   Облёт      J   Назад     E   Приземлиться");
                return;
            }
            GUI.Label(new Rect(28,38,355,25),(Bike?"Велосипед":Car?"Приора":"Пешком")+"    "+RoundToInt(Abs(speed)*3.6f)+" км/ч     Foodster  "+stats.cash+" ₽");
            GUI.Label(new Rect(28,61,355,25),card.name+(hasGoal?"    "+CeilToInt((pos-goal).magnitude)+" м":""));
            GUI.Label(new Rect(28,86,355,31),active!=null?(collected?"Доставить  •  "+CeilToInt(active.seconds-orderTime)+" с":"Забрать заказ")+"   E":"G  Заказы     B  Велосипед     F  Смена транспорта");
            if(Time.unscaledTime<until)GUI.Box(new Rect(Screen.width*.5f-240,Screen.height-60,480,34),notice);
            if(hasGoal&&frame[13]>0){
                float x=Screen.width*frame[11],y=Screen.height*frame[12];
                GUI.Box(new Rect(x-63,y-22,126,29),Context() is 2 or 3?"E   Передача":CeilToInt(frame[14])+" м");
            }
            if(!paused)return;
            GUILayout.BeginArea(new Rect(Screen.width*.5f-225,Screen.height*.5f-158,450,316),GUI.skin.box);
            GUILayout.Label(overlay=="board"?"FOODSTER   •   Выбери заказ":overlay=="map"?"Элиста   •   Быстрое перемещение":"ЭЛИСТА 08  •   "+stats.cash+" ₽");
            if(overlay=="board"){
                for(int j=0;j<board.offers.Length;j++){
                    var a=board.offers[j];
                    if(GUILayout.Button(a.name+"    "+a.fee+" ₽   +   "+a.bonus+" ₽\n"+a.origin+"   →   "+a.address,GUILayout.Height(60))){
                        ResumeEditor();Do("order "+j);
                    }
                }
            }else if(active!=null){
                GUILayout.Label(active.name+"\n"+active.origin+"\n"+active.address);
                if(GUILayout.Button("Отменить заказ")){ResumeEditor();Do("cancel");}
            }else if(overlay=="map"){
                for(int j=0;j<city.places.Length;j++)if(GUILayout.Button(city.places[j].name)){ResumeEditor();Do("travel "+j);}
            }else{
                if(GUILayout.Button("Заказы Foodster")){ResumeEditor();Do("shop");}
                if(GUILayout.Button("Заезд по Ленина")){ResumeEditor();Do("race");}
                if(GUILayout.Button("Свободный режим")){ResumeEditor();Do("free");}
                if(GUILayout.Button("Панорама")){ResumeEditor();Do("aerial");}
            }
            if(GUILayout.Button("Продолжить"))ResumeEditor();
            GUILayout.EndArea();
        }
    }
}
#endif
