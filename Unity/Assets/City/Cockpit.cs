using UnityEngine;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        const int DriverCamera=5;
        const float SeatedPitch=.154f;
        bool InSeat=>Car&&camIndex==DriverCamera;
        Transform steering,speedNeedle,revNeedle,grip;
        readonly Transform[] sleeves=new Transform[2];
        readonly Vector3[] handholds=new Vector3[2];
        Quaternion rimAxis,dialAxis;
        float outsideNear,glance,tachometer;
        bool seated;

        void PrepareCockpit()
        {
            steering=car.root.Find("steering");
            speedNeedle=car.root.Find("speedNeedle");
            revNeedle=car.root.Find("revNeedle");
            rimAxis=steering.localRotation;dialAxis=speedNeedle.localRotation;
            grip=car.root.Find("grip");grip.gameObject.SetActive(false);
            for(int j=0;j<2;j++){
                sleeves[j]=car.root.Find(j==0?"sleeveL":"sleeveR");
                handholds[j]=sleeves[j].localPosition;
                sleeves[j].gameObject.SetActive(false);
            }
            PrepareMirrors();
            outsideNear=view.nearClipPlane;
            Shader.SetGlobalFloat("_DriverView",0);
        }

        void ReachWheel()
        {
            grip.localRotation=steering.localRotation;
            for(int j=0;j<2;j++){
                var arm=sleeves[j];
                var wrist=steering.localPosition+steering.localRotation*handholds[j];
                var elbow=new Vector3(-.342f+(j==0?-.239f:.231f),.663f,.102f);
                var axis=wrist-elbow;
                arm.localPosition=elbow;
                arm.localScale=new Vector3(1,axis.magnitude,1);
                arm.localRotation=Quaternion.FromToRotation(Vector3.up,axis);
            }
        }

        // Gear intervals follow the speedometer in the browser HUD.
        void Dashboard()
        {
            bool visible=Car&&!InSeat;
            if(driver.gameObject.activeSelf!=visible)driver.gameObject.SetActive(visible);
            if(seated!=InSeat){
                seated=InSeat;
                grip.gameObject.SetActive(seated);
                foreach(var arm in sleeves)arm.gameObject.SetActive(seated);
                view.nearClipPlane=seated?.064f:outsideNear;
                Shader.SetGlobalFloat("_DriverView",seated?1:0);
            }
            float kmh=Car?Abs(speed)*3.6f:0;
            float gear=speed<0?0:Min(4,Floor(kmh/34.56f));
            float revs=Car?Clamp(.825f+kmh/(8.7f+gear*6.86f),.82f,7.44f):0;
            tachometer=Lerp(tachometer,revs,Ease(10,dt));
            steering.localRotation=rimAxis*Quaternion.AngleAxis(Car?steer*74f:0,Vector3.forward);
            if(seated)ReachWheel();
            speedNeedle.localRotation=dialAxis*Quaternion.AngleAxis(135-1.35f*Min(kmh,200),Vector3.forward);
            revNeedle.localRotation=dialAxis*Quaternion.AngleAxis(135-33.75f*tachometer,Vector3.forward);
        }

        void DriverView(bool portrait,float vel,float delta)
        {
            if(hold<=0){
                glance=Lerp(glance,0,Ease(6,delta));
                pitch=Lerp(pitch,SeatedPitch,Ease(6,delta));
            }
            look=yaw+glance;
            var seat=new Vector3(-.342f,1.158f+impact*Sin(totalTime*100)*.108f,.064f);
            var tilt=Quaternion.Euler(pitch*Rad2Deg,-glance*Rad2Deg,-lean*Rad2Deg*.41f);
            view.fieldOfView=(portrait?83:72)+4*vel+Clamp(zoom*23,-6,9);
            view.transform.SetPositionAndRotation(car.root.TransformPoint(seat),car.root.rotation*tilt);
        }
    }
}
