using UnityEngine;
using UnityEngine.Rendering.Universal;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    internal sealed partial class World
    {
        const int WaterLayer=4;
        static readonly Vector2 lakeCenter=new(-385,-1642);
        RenderTexture mirror;
        Camera reflection;
        float nextReflection;
        int previousMode=-1;
        Material waterSurface;
        void Reflect(Camera main)
        {
            var tr=main.transform;
            var eye=tr.position;var pos=eye.South();
            var delta=lakeCenter-pos;
            float radius=delta.sqrMagnitude;
            float plane=city.Y(lakeCenter)-.107f;
            float h=eye.y-plane;
            if(level==0||radius>279*279||h<.159f||h>126||Vector2.Dot(delta,tr.forward.South())< -136){
                if(reflection&&reflection.enabled)reflection.enabled=false;
                if(previousMode>=0){waterSurface.SetFloat("_Reflection",0);previousMode=-1;}
                if(mirror&&(level==0||radius>416*416))ReleaseMirror();
                return;
            }
            // Only the water material can sample this texture. The secondary
            // camera excludes Unity's Water layer, preventing read/write loops.
            if(!reflection){
                var t=Parent("Отражение на пруду",root);
                reflection=t.gameObject.AddComponent<Camera>();
                reflection.enabled=false;
                reflection.depth=main.depth-1;
                reflection.clearFlags=CameraClearFlags.Skybox;
                reflection.cullingMask=main.cullingMask&~(1<<WaterLayer);
                reflection.allowHDR=false;reflection.allowMSAA=false;
                reflection.nearClipPlane=.065f;reflection.farClipPlane=635;
                var settings=reflection.GetUniversalAdditionalCameraData();
                settings.renderType=CameraRenderType.Base;
                settings.renderShadows=false;settings.renderPostProcessing=false;
                settings.requiresColorTexture=false;settings.requiresDepthTexture=false;
                waterSurface=art.Mat("water");
            }
            int size=level==2?832:576;
            bool vertical=main.aspect<1;
            int width=vertical?size*5/8:size,height=vertical?size:size*5/8;
            if(mirror&&(mirror.width!=width||mirror.height!=height))ReleaseMirror();
            if(!mirror){
                mirror=new RenderTexture(width,height,24,RenderTextureFormat.ARGB32){
                    name="Колонский пруд",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp,
                    useMipMap=false,autoGenerateMips=false,antiAliasing=1
                };
                if(!mirror.Create()){
                    Object.Destroy(mirror);mirror=null;
                    reflection.enabled=false;waterSurface.SetFloat("_Reflection",0);
                    return;
                }
                waterSurface.SetTexture("_Pond",mirror);
                reflection.targetTexture=mirror;
            }
            float strength=(1-SmoothStep(0,1,(h-70)/55))*(1-SmoothStep(0,1,(Sqrt(radius)-208)/69));
            waterSurface.SetFloat("_Reflection",strength);
            // Reproject through the saved camera between refreshes. The new
            // image never needs a second set of shadow maps or post-effects.
            bool update=previousMode!=time||elapsed>=nextReflection;
            reflection.enabled=update;
            if(!update)return;
            previousMode=time;
            nextReflection=elapsed+1f/(level==2?38:24);
            eye.y=plane-h;
            var f=tr.forward;f.y=-f.y;
            var up=-tr.up;up.y=-up.y;
            reflection.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(f,up));
            reflection.fieldOfView=Min(141,main.fieldOfView+6.6f);
            reflection.aspect=main.aspect;
            reflection.ResetProjectionMatrix();
            var toCamera=reflection.worldToCameraMatrix;
            var n=toCamera.MultiplyVector(Vector3.up).normalized;
            var at=toCamera.MultiplyPoint(new Vector3(eye.x,plane+.015f,eye.z));
            var cut=new Vector4(n.x,n.y,n.z,-Vector3.Dot(n,at));
            reflection.projectionMatrix=reflection.CalculateObliqueMatrix(cut);
            waterSurface.SetMatrix("_BankMatrix",reflection.projectionMatrix*toCamera);
        }
        void ReleaseMirror()
        {
            if(reflection){reflection.enabled=false;reflection.targetTexture=null;}
            if(mirror){
                waterSurface.SetFloat("_Reflection",0);
                waterSurface.SetTexture("_Pond",null);
                mirror.Release();Object.Destroy(mirror);mirror=null;
            }
            previousMode=-1;
        }
    }
}
