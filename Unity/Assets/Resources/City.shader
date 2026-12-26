Shader "Elista/City" {
 Properties {
  _BaseMap ("Albedo", 2D) = "white" {}
  _NightMap ("Windows", 2D) = "black" {}
  _Tint ("Tint", Color) = (1,1,1,1)
  _Style ("Surface", Float) = 0
  [Enum(UnityEngine.Rendering.BlendMode)] _Src ("Source", Float) = 1
  [Enum(UnityEngine.Rendering.BlendMode)] _Dst ("Destination", Float) = 0
  [Toggle] _Depth ("Write depth", Float) = 1
  _Bias ("Depth offset", Float) = 0
 }
 SubShader {
  Tags { "Queue"="Geometry" "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" }
  HLSLINCLUDE
  #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
  #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
  TEXTURE2D(_BaseMap); SAMPLER(sampler_BaseMap);
  TEXTURE2D(_NightMap); SAMPLER(sampler_NightMap);
  CBUFFER_START(UnityPerMaterial)
   float4 _Tint;
   float _Style, _Src, _Dst, _Depth, _Bias;
  CBUFFER_END
  float4 _ElistaFill,_ElistaSky,_ElistaHaze,_HeadPos,_HeadDir;
  float _ElistaFog, _Night, _Sunset, _ElistaTime;
  struct app {
   float4 pos:POSITION;
   float3 n:NORMAL;
   float4 color:COLOR;
   float2 uv:TEXCOORD0;
   UNITY_VERTEX_INPUT_INSTANCE_ID
  };
  float3 worldPoint(app v) {
    float3 pos=TransformObjectToWorld(v.pos.xyz);
    if(_Style==4 && v.pos.y>.31) {
      float t=_ElistaTime*1.35+pos.x*.37-pos.z*.14;
      pos.xz+=float2(sin(t),cos(.81*t))*.033*v.pos.y;
    }
    return pos;
  }
  ENDHLSL
  Pass {
   Name "Street"
   Tags {"LightMode"="UniversalForwardOnly"}
   Cull Off
   Blend [_Src] [_Dst]
   ZWrite [_Depth]
   Offset 0, [_Bias]
   HLSLPROGRAM
   #pragma target 3.0
   #pragma vertex vert
   #pragma fragment frag
   #pragma multi_compile_instancing
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   struct vary {
     float4 pos:SV_POSITION;
     float3 world:TEXCOORD0;
     float2 uv:TEXCOORD1;
     half3 normal:TEXCOORD2;
     half4 color:COLOR;
   };
   vary vert(app v) {
     UNITY_SETUP_INSTANCE_ID(v);
     vary o;o.world=worldPoint(v);o.pos=TransformWorldToHClip(o.world);
     o.normal=TransformObjectToWorldNormal(v.n);o.uv=v.uv;
     o.color=half4(SRGBToLinear(v.color.rgb),v.color.a)*_Tint;
     return o;
   }
   half4 frag(vary p):SV_Target {
     const float3 eye=GetCameraPositionWS();
     float3 toEye=eye-p.world;
     float d2=max(dot(toEye,toEye),.001);
     half3 view=toEye*rsqrt(d2);
     half4 tex=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,p.uv);
     half4 albedo=tex*p.color;
     if(_Style==4)clip(tex.a-.405);
     half3 n=normalize(p.normal);
     Light key=GetMainLight(TransformWorldToShadowCoord(p.world));
     half k=saturate(dot(n,key.direction));
     half shade=lerp(key.shadowAttenuation,1,GetMainLightShadowFade(p.world));
     half3 hemi=lerp(_ElistaFill.rgb,_ElistaSky.rgb,saturate(.49+.51*n.y));
     half3 lit=hemi+key.color*(shade*k);
     if(_Style==4)lit+=.098h-.071h*_Night;
     half3 col=albedo.rgb*lit;
     if(_Style==1)col+=_Night*SAMPLE_TEXTURE2D(_NightMap,sampler_NightMap,p.uv).rgb*1.32;
     if(_Style==2 || _Style==3 || _Style==5 || _Style==6 || _Style==12) {
       half facing=saturate(abs(dot(n,view)));
       half edge=pow(1-facing,4);
       half3 r=reflect(-view,n);
       half3 env=lerp(half3(.074,.10,.138),_ElistaHaze.rgb*.79,smoothstep(-.12,.15,r.y));
       half s=pow(saturate(dot(r,key.direction)),55)*shade;
       if(_Style==2) col+=albedo.rgb*half3(.084,.035,0)+s*half3(.95,.75,.22)+_Night*half3(.32,.102,.008);
       if(_Style==3 || _Style==5) {
         // Analytic reflections cost no camera pass. Use the same light,
         // sky colours and horizon as the moving camera and time of day.
         half sky=smoothstep(-.075,.099,r.y);
         half3 zenith=lerp(half3(.048,.21,.45),_ElistaHaze.rgb*.22,saturate(_Night+_Sunset*.44));
         half3 horizon=lerp(_ElistaHaze.rgb*1.1,zenith,smoothstep(.04,.89,r.y));
         half horiz=dot(r.xz,half2(.82,-.57));
         half side=dot(r.xz,half2(.57,.82));
         half band=side*.71+horiz*.14+r.y*.29;
         half cloud=smoothstep(.183,.205,band)*(1-smoothstep(.216,.4,band));
         half streak=smoothstep(.131,.148,band)*(1-smoothstep(.148,.166,band));
         half window=frac((horiz*3.1+side)*2.12);
         half tower=smoothstep(.07,.105,window)*(1-smoothstep(.76,.79,window));
         tower*=1-smoothstep(.182,.227,r.y);
         horizon+=_ElistaHaze.rgb*(.28*cloud+.13*streak);
         horizon*=1-tower*(.47+.099*step(.23,window));
         env=lerp(_ElistaHaze.rgb*half3(.11,.108,.122),horizon,sky);
         half fresnel=pow(1-facing,3);
         if(_Style==3)col=col*(.83+.09*saturate(n.y))+env*(.056+.264*fresnel)+key.color*s*.65;
         else col=col*.39+env*(.181+.37*fresnel)+key.color*s*.65;
       }
       if(_Style==12) col+=env*(.018+.066*edge)+key.color*s*.79;
       if(_Style==6) col+=env*.08+s*.11+_Night*albedo.rgb*half3(.94,.69,.32);
     }
     if(_Style==13){
       half3 r=reflect(-view,n);
       half3 vehicleEnv=lerp(half3(.028,.039,.079),_ElistaHaze.rgb*.86,smoothstep(-.097,.16,r.y));
       half gloss=pow(1-saturate(abs(dot(n,view))),4);
       col+=vehicleEnv*(.025+.102*gloss)+key.color*pow(saturate(dot(r,key.direction)),55)*shade*.35;
       half rear=step(.73,albedo.r)*(1-step(.067,albedo.g))*(1-step(.063,albedo.b));
       half head=step(.965,albedo.r)*step(.805,albedo.g);
       col+=albedo.rgb*_Night*(rear*1.1+head*1.46);
     }
     if(_Style==7)col=albedo.rgb*(.96+_Night*.39);
     if(_Style==8)col=albedo.rgb*(.92+_Night*.35);
     if(_Style==9)col=albedo.rgb;
     if(_Style==10){albedo.a*=_Night;col=albedo.rgb;}
     if(_Style==11)col+=albedo.rgb*(.14+_Night*.53);
     if(_HeadDir.w>.1 && d2<3200.) {
       float3 q=p.world-_HeadPos.xyz;
       float t=dot(q,_HeadDir.xyz);
       float side=abs(q.x*_HeadDir.z-q.z*_HeadDir.x);
       float spread=max(.42,t*.3);
       float intensity=(1-smoothstep(.22,1.,abs(side-.65)/spread))*(1-smoothstep(14.,38.,t))*smoothstep(.15,2.,t);
       col+=albedo.rgb*half3(1.,.94,.69)*intensity*(1-smoothstep(.84,3.8,abs(q.y)))*1.32;
     }
     half haze=1-exp2(-_ElistaFog*_ElistaFog*d2*1.43);
     if(_Style==9||_Style==10)albedo.a*=1-haze;
     else col=lerp(col,_ElistaHaze.rgb,haze);
     return half4(col,albedo.a);
   }
   ENDHLSL
  }
  Pass {
   Name "ShadowCaster"
   Tags {"LightMode"="ShadowCaster"}
   Cull Off ZWrite On ZTest LEqual ColorMask 0
   HLSLPROGRAM
   #pragma vertex sv
   #pragma fragment sf
   #pragma multi_compile_instancing
   float3 _LightDirection;
   struct shadowVary {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;};
   shadowVary sv(app v){
     UNITY_SETUP_INSTANCE_ID(v);
     shadowVary o;o.uv=v.uv;
     float3 n=TransformObjectToWorldNormal(v.n);
     o.pos=ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(worldPoint(v),n,_LightDirection)));
     return o;
   }
   half4 sf(shadowVary p):SV_Target{
     if(_Style==4)clip(SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,p.uv).a-.45);
     return 0;
   }
   ENDHLSL
  }
 }
}
