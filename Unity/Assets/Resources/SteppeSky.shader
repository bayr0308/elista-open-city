Shader "Elista/SteppeSky" {
 Properties { _Clouds ("Clouds",2D)="gray"{} }
 SubShader {
  Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" "RenderPipeline"="UniversalPipeline"}
  Cull Off ZWrite Off
  Pass {
   HLSLPROGRAM
   #pragma target 3.0
   #pragma vertex vert
   #pragma fragment frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   TEXTURE2D(_Clouds); SAMPLER(sampler_Clouds);
   TEXTURE2D(_SkyStrip); SAMPLER(sampler_SkyStrip);
   float4 _ElistaHaze, _SunPos;
   float _ElistaTime,_Night,_Sunset,_Wet,_Aurora;
   struct o {float4 position:SV_POSITION;float3 dir:TEXCOORD0;};
   o vert(float4 p:POSITION){
    o w;w.position=TransformObjectToHClip(p.xyz);w.dir=p.xyz;return w;
   }
   float hash(float2 p){
    float3 q=frac(p.xyx*float3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return frac((q.x+q.y)*q.z);
   }
   half4 frag(o p):SV_Target{
    float3 d=normalize(p.dir);
    float h=max(.0003,d.y);
    float a=atan2(d.x,d.z);
    float rel=a-atan2(_SunPos.x,_SunPos.z);
    float s=saturate(dot(d,_SunPos.xyz));
    float t=_ElistaTime*.041;
    float height=asin(min(1.,h))*.6366198;
    float v=height+sin(height*3.141593)*lerp(.071,0.,_Sunset);
    float2 uv=float2(lerp(.595,.5,_Sunset)+rel*.15915494+sin(t*.084)*.004,clamp(v,.001,.999));
    half3 photo=SAMPLE_TEXTURE2D(_SkyStrip,sampler_SkyStrip,uv).rgb;
    float lum=dot(photo,float3(.27,.58,.15));
    half3 col;
    if(_Night>.95){
      // A moonlit sky and an optional curtain of light over the steppe.
      float2 u=d.xz/(h+.54);
      float cloud=SAMPLE_TEXTURE2D(_Clouds,sampler_Clouds,u*.35+float2(t*.012,.57)).r;
      col=lerp(half3(.048,.064,.148),half3(.002,.005,.028),saturate(pow(h,.475)));
      col+=smoothstep(.59,.82,lum)*half3(.016,.023,.04)*(1.-h*.56);
      float2 st=u*225.;
      float bright=hash(floor(st));
      float size=saturate(1.-length(frac(st)-.5)*3.95);
      col+=smoothstep(.963,1.,bright)*size*size*.914*smoothstep(.02,.291,h);
      col+=half3(.37,.56,.81)*(.193*pow(s,15.)+.38*pow(s,117.)+1.52*smoothstep(.99962,.99979,s));
      if(_Aurora>.5){
       float2 run=d.xz/(h+.16);
       float l=run.x*.35+run.y*.52;
       float bend=sin(3.2*l+t*.47+cloud)*.081+sin(7.*l-t*.3)*.039;
       float edge=height-.249-bend;
       float ripple=SAMPLE_TEXTURE2D(_Clouds,sampler_Clouds,run*.055+float2(.151,t*.051)).r;
       float ribs=SAMPLE_TEXTURE2D(_Clouds,sampler_Clouds,float2(l*.398+t*.012,ripple*.48)).r;
       float curtain=smoothstep(-.052,.014,edge)*exp2(-max(edge,0.)*9.1);
       float intensity=(.28+smoothstep(.28,.679,ribs))*(.16+smoothstep(.26,.677,ripple));
       col+=lerp(half3(.018,.545,.27),half3(.18,.071,.42),saturate(edge*4.86))*curtain*intensity;
       col+=half3(.004,.053,.085)*ripple*smoothstep(.02,.27,h);
      }
    }else if(_Sunset>.5){
      // Baked with the very same 11.15 degree sun as the live shadow map.
      // Keep the moon/sun disc and the broad atmospheric glow separate.
      float tinge=pow(s,3.8)*.21+exp2(-height*4.)*.2;
      col=photo*half3(1.05,.921,.88)+half3(.563,.199,.021)*tinge;
      col+=half3(.081,.036,.009)*pow(s,28.);
      col+=half3(.137,.089,.057)*pow(s,386.);
    }else{
      col=photo*half3(.86,1.052,1.148);
      col=lerp(col,half3(.041,.248,.57),saturate((photo.b-photo.r)*1.58)*.79);
      col=lerp(col,half3(1.,.967,.887),smoothstep(.492,.771,lum)*.513);
      col+=half3(1.,.84,.598)*(.092*pow(s,12.)+.56*pow(s,398.));
    }
    if(_Night<.95)col+=half3(1.,.979,.71)*1.7*smoothstep(.999806,.999902,s);
    col=lerp(col,half3(.27,.298,.36)*lum+col*.54,_Wet*.589);
    col=lerp(_ElistaHaze.rgb,col,smoothstep(-.015,.113,d.y));
    return half4(col,1);
   }
   ENDHLSL
  }
 }
}
