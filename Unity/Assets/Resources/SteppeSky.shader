Shader "Elista/SteppeSky" {
 Properties { _Clouds ("Clouds",2D)="gray"{} }
 SubShader {
  Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" "RenderPipeline"="UniversalPipeline"}
  Cull Off ZWrite Off
  Pass {
   HLSLPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   TEXTURE2D(_Clouds); SAMPLER(sampler_Clouds);
   float4 _ElistaHaze, _Zenith, _SunPos, _CloudColor;
   float _ElistaTime,_Night;
   struct o {float4 position:SV_POSITION;float3 dir:TEXCOORD0;};
   o vert(float4 p:POSITION){
    o w;w.position=TransformObjectToHClip(p.xyz);w.dir=p.xyz;return w;
   }
   half4 frag(o p):SV_Target{
    float3 d=normalize(p.dir);
    float h=max(d.y,0.);
    float3 c=lerp(_ElistaHaze.rgb,_Zenith.rgb,pow(smoothstep(0,.56,h),.36));
    float2 uv=d.xz*float2(.06,-.06)/(h+.055)+float2(.65+_ElistaTime*.00024,.18);
    float m=SAMPLE_TEXTURE2D(_Clouds,sampler_Clouds,uv).r*.8+SAMPLE_TEXTURE2D(_Clouds,sampler_Clouds,uv*3.1).r*.2;
    float layer=smoothstep(.554,.712,m)*smoothstep(.02,.17,h);
    c=lerp(c,lerp(_ElistaHaze.rgb,_CloudColor.rgb,smoothstep(.54,.65,m)),layer*.92);
    float s=saturate(dot(d,_SunPos.xyz));
    c+=_CloudColor.rgb*(.34*pow(s,9.)+.36*pow(s,90.)+.57*pow(s,1050.)+1.6*smoothstep(.99964,.99978,s));
    float2 q=floor(d.xz/(h+.1)*450.);
    c+=_Night*smoothstep(.997,1.,frac(sin(dot(q,float2(67.1,13.2)))*4500.))*smoothstep(.1,.45,h)*.6;
    return half4(c,1);
   }
   ENDHLSL
  }
 }
}
