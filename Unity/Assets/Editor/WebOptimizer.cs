using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using System.IO;
using System;

namespace ElistaEditor
{
    public static class WebOptimizer
    {
        const string Scene="Assets/Scenes/Elista.unity";
        [MenuItem("Elista/Web release settings")]
        public static void Settings()=>Configure(true);
        static void Configure(bool release)
        {
            var target=NamedBuildTarget.WebGL;
            PlayerSettings.productName="Элиста 08";
            PlayerSettings.companyName="Elista Open City";
            PlayerSettings.bundleVersion="2.0.0";
            PlayerSettings.colorSpace=ColorSpace.Linear;
            PlayerSettings.runInBackground=false;
            PlayerSettings.SetIl2CppCodeGeneration(target,Il2CppCodeGeneration.OptimizeSize);
            PlayerSettings.SetManagedStrippingLevel(target,ManagedStrippingLevel.High);
            PlayerSettings.stripEngineCode=true;
            PlayerSettings.stripUnusedMeshComponents=true;
            PlayerSettings.WebGL.dataCaching=true;
            PlayerSettings.WebGL.compressionFormat=release?WebGLCompressionFormat.Gzip:WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback=release;
            PlayerSettings.WebGL.initialMemorySize=128;
            PlayerSettings.WebGL.exceptionSupport=WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
            PlayerSettings.WebGL.debugSymbolMode=WebGLDebugSymbolMode.Off;
            PlayerSettings.WebGL.wasm2023=false;
            UnityEditor.WebGL.UserBuildSettings.codeOptimization=release?
                UnityEditor.WebGL.WasmCodeOptimization.DiskSizeLTO:UnityEditor.WebGL.WasmCodeOptimization.BuildTimes;
            var rp=AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/Settings/Mobile_RPAsset.asset");
            if(!rp)throw new BuildFailedException("Missing Universal Render Pipeline");
            rp.supportsHDR=false;rp.supportsCameraOpaqueTexture=false;rp.supportsCameraDepthTexture=false;
            var assetData=new SerializedObject(rp);
            assetData.FindProperty("m_AdditionalLightsRenderingMode").intValue=(int)LightRenderingMode.Disabled;
            rp.mainLightShadowmapResolution=2048;
            rp.shadowDistance=87;rp.shadowCascadeCount=1;
            rp.shadowDepthBias=.42f;rp.shadowNormalBias=.32f;rp.msaaSampleCount=2;
            assetData.FindProperty("m_SoftShadowsSupported").boolValue=true;
            assetData.ApplyModifiedPropertiesWithoutUndo();
            rp.useSRPBatcher=true;
            EditorUtility.SetDirty(rp);
            GraphicsSettings.defaultRenderPipeline=rp;
            for(int j=0;j<QualitySettings.names.Length;j++){
                QualitySettings.SetQualityLevel(j,false);
                QualitySettings.renderPipeline=rp;QualitySettings.vSyncCount=0;
            }
            const string asset="Assets/Resources/InstancedForest.mat";
            if(!AssetDatabase.LoadAssetAtPath<Material>(asset)){
                var g=new Material(Resources.Load<Shader>("City")){name="InstancedForest",enableInstancing=true};
                g.SetFloat("_Style",4);
                AssetDatabase.CreateAsset(g,asset);
            }
            AssetDatabase.SaveAssets();
        }
        [MenuItem("Elista/Prepare city")]
        public static void Prepare()
        {
            if(!File.Exists(Scene)){
                var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
                var cam=new GameObject("Камера",typeof(Camera),typeof(UniversalAdditionalCameraData));
                cam.tag="MainCamera";
                var camera=cam.GetComponent<Camera>();
                camera.clearFlags=CameraClearFlags.Skybox;camera.nearClipPlane=.124f;camera.farClipPlane=780;
                camera.allowHDR=false;camera.allowMSAA=true;
                var extra=cam.GetComponent<UniversalAdditionalCameraData>();
                extra.renderShadows=true;extra.renderPostProcessing=false;
                cam.transform.SetPositionAndRotation(new Vector3(-22.8f,2.1f,-28.5f),Quaternion.Euler(4.7f,26.35f,0));
                var key=new GameObject("Солнце",typeof(Light));
                var sun=key.GetComponent<Light>();sun.type=LightType.Directional;sun.intensity=.855f;
                sun.shadows=LightShadows.Hard;sun.transform.rotation=Quaternion.LookRotation(new Vector3(79,-95,34));
                var game=new GameObject("Elista",typeof(Elista.CityGame)).GetComponent<Elista.CityGame>();
                game.view=camera;game.sun=sun;
                if(!EditorSceneManager.SaveScene(scene,Scene))throw new BuildFailedException("Unable to save scene");
            }else if(EditorSceneManager.GetActiveScene().path!=Scene)EditorSceneManager.OpenScene(Scene);
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Scene,true)};
            AssetDatabase.SaveAssets();
        }
        [MenuItem("Elista/Build test player")]
        public static void Preview()=>Build(false);
        [MenuItem("Elista/Build web player")]
        public static void Release()=>Build(true);
        static void Build(bool release)
        {
            AssetDatabase.Refresh();
            Configure(release);Prepare();
            var folder=Path.GetFullPath("Builds/"+(release?"Web":"Preview"));
            Directory.CreateDirectory(folder);
            var build=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
                scenes=new[]{Scene},target=BuildTarget.WebGL,
                locationPathName=folder,options=BuildOptions.None
            });
            if(build.summary.result!=BuildResult.Succeeded)
                throw new BuildFailedException("Web build "+build.summary.result+" with "+build.summary.totalErrors+" errors");
        }
    }
}
