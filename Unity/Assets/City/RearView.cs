using UnityEngine;
using UnityEngine.Rendering.Universal;
using static UnityEngine.Mathf;
using static Elista.Geo;

namespace Elista
{
    public sealed partial class CityGame
    {
        // Only the three mirror faces use this layer or sample this texture.
        // Leave the rest of the car on its original layer for the lake pass.
        const int GlassLayer=2;
        Camera rearView;
        RenderTexture rearImage;
        Material mirrorSurface;
        float refreshAfter;
        bool rearUnavailable;
        int previousSky=-1;

        void PrepareMirrors()
        {
            var pane=car.root.Find("mirrors");
            pane.gameObject.layer=GlassLayer;
            var renderer=pane.GetComponent<MeshRenderer>();
            renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
            mirrorSurface=renderer.sharedMaterial;
            mirrorSurface.SetFloat("_Reflection",0);
        }

        void StopRearView()
        {
            if(rearView&&rearView.enabled)rearView.enabled=false;
            if(previousSky!=-1){
                previousSky=-1;
                mirrorSurface.SetFloat("_Reflection",0);
            }
        }

        void ReleaseRearView()
        {
            StopRearView();
            if(rearImage){
                mirrorSurface.SetTexture("_BaseMap",Texture2D.whiteTexture);
                rearView.targetTexture=null;
                rearImage.Release();Destroy(rearImage);rearImage=null;
            }
        }

        void MirrorView()
        {
            if(!InSeat||rearUnavailable){StopRearView();return;}
            if(!rearView){
                var tr=Parent("Зеркала Приоры",transform);
                rearView=tr.gameObject.AddComponent<Camera>();
                rearView.enabled=false;
                rearView.depth=view.depth-2;
                rearView.clearFlags=CameraClearFlags.Skybox;
                rearView.cullingMask=view.cullingMask&~(1<<GlassLayer);
                rearView.allowHDR=false;rearView.allowMSAA=false;
                rearView.nearClipPlane=1.2f;
                rearView.fieldOfView=47;
                rearView.aspect=3;
                var settings=rearView.GetUniversalAdditionalCameraData();
                settings.renderType=CameraRenderType.Base;
                settings.renderShadows=false;settings.renderPostProcessing=false;
                settings.requiresColorTexture=false;settings.requiresDepthTexture=false;
            }
            int q=stats.quality;
            int h=q==2?144:q==1?100:64;
            if(rearImage&&rearImage.height!=h)ReleaseRearView();
            if(!rearImage){
                rearImage=new RenderTexture(h*3,h,24,RenderTextureFormat.ARGB32){
                    name="Улица сзади",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp,
                    useMipMap=false,autoGenerateMips=false,antiAliasing=1
                };
                if(!rearImage.Create()){
                    Destroy(rearImage);rearImage=null;rearUnavailable=true;
                    StopRearView();return;
                }
                mirrorSurface.SetTexture("_BaseMap",rearImage);
                rearView.targetTexture=rearImage;
                rearView.farClipPlane=q==2?246:q==1?165:114;
            }
            int sky=stats.weather*3+stats.day;
            rearView.enabled=previousSky!=sky||totalTime>=refreshAfter;
            if(!rearView.enabled)return;
            previousSky=sky;mirrorSurface.SetFloat("_Reflection",1);
            // Lower cadence at rest. The game loop keeps the main view fluid.
            float hz=Abs(speed)<.52f?(q==0?4:8):(q==2?20:q==1?14:8);
            refreshAfter=totalTime+1/hz;
            rearView.transform.SetPositionAndRotation(car.root.TransformPoint(new Vector3(0,1.215f,-1.27f)),
                car.root.rotation*Quaternion.Euler(2.4f,180,0));
        }
    }
}
