Shader "Elista/City" {
 Properties {
  _BaseMap ("Albedo", 2D) = "white" {}
  _NightMap ("Windows", 2D) = "black" {}
  _Tint ("Tint", Color) = (1,1,1,1)
  _Style ("Surface", Float) = 0
  _Floodlit ("Architectural lighting", Float) = 0
  [NoScaleOffset] _Pond ("Far shore", 2D) = "black" {}
  _Reflection ("Pond reflection", Float) = 0
  [PerRendererData] _Roll ("Wheel phase and brakes", Vector) = (0,0,0,0)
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
  TEXTURE2D(_Pond); SAMPLER(sampler_Pond);
  TEXTURE2D(_NightMap); SAMPLER(sampler_NightMap);
  TEXTURE2D(_SkyStrip); SAMPLER(sampler_SkyStrip);
  TEXTURE2D(_Noise); SAMPLER(sampler_Noise);
  TEXTURE2D(_StreetProfile); SAMPLER(sampler_StreetProfile);
  float4 _Lanterns[6];
  float4 _SunPos;
  float _Wet, _Aurora, _Flight, _Detail, _SunYaw;
  CBUFFER_START(UnityPerMaterial)
   float4 _Tint,_District,_Roll;
   float4x4 _BankMatrix;
   float _Reflection;
   float _Style, _Src, _Dst, _Depth, _Bias, _Floodlit;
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
  void moveAxles(inout app v){
    if(_Style==13 && v.uv.x>.01){
      float2 center=float2(v.uv.x,-v.uv.y);
      float2x2 turn=float2x2(1.+_Roll.y,-_Roll.x,_Roll.x,1.+_Roll.y);
      v.pos.yz=center+mul(turn,v.pos.yz-center);
      v.n.yz=mul(turn,v.n.yz);
    }
  }
  // Match the A-pillars and crown in src/car.js. Radius is in metres.
  // Both shadows and colour use this function to follow the same arc.
  float rainCycle(){
    return .5-.5*cos(6.283185*min(1.,frac(_ElistaTime*.64)*1.36));
  }
  float3 windshieldBlade(float2 encoded,float lift){
    bool left=encoded.x<0.;
    float r=abs(encoded.x)-.012;
    float h=encoded.y;
    float a=left?.127+rainCycle()*1.696:.184+rainCycle()*1.61;
    float cs=cos(a),sn=sin(a);
    float x=(left?-.387:.098)+r*cs-h*sn;
    float y=(.025+r*sn+h*cs)/.952;
    float arc=sin(3.141593*y);
    float width=lerp(.783,.596,y)+.028*arc;
    float crown=1.-x*x/(width*width);
    float3 pos;
    pos.x=x;
    pos.y=.883+.454*y+crown*(.057-.015*y+.014*arc)+.74*lift;
    pos.z=.982-.802*y+.059*arc+crown*(.105-.052*y+.021*arc)+.74*lift;
    return pos;
  }
  float3 worldPoint(app v) {
    if(_Style==37&&_Wet>.01)v.pos.xyz=windshieldBlade(v.uv,v.color.a*.1);
    float3 pos=TransformObjectToWorld(v.pos.xyz);
    if(_Style==4 && v.pos.y>.31) {
      float t=_ElistaTime*1.35+pos.x*.37-pos.z*.14;
      pos.xz+=float2(sin(t),cos(.81*t))*.033*v.pos.y;
    }
    if(_Style==19) {
      // Halo centres use the same depth test as the fixture. The quad always
      // faces the viewer, with a radius in metres stored in the spare normal.
      float2 r=v.uv*v.n.z;
      pos+=mul((float3x3)UNITY_MATRIX_I_V,float3(r,.411));
    }
    if(_Style==24){
      float time=frac(_ElistaTime*(1.145-.101*v.color.r)+v.n.z);
      float u=min(time*1.182,1.);
      float2 n=v.n.xy;
      float scatter=v.color.g-.5;
      float height=1.99+v.color.r*.24;
      // Track the fixed three sections of each bronze spout. The last part
      // of the cycle is a low fan of fine spray bouncing off the surface.
      float x=1.44*u;
      float h=lerp(1.87,height,saturate(x/.57));
      h-=.27*saturate((x-.57)/.41);
      h=lerp(h,.36,saturate((x-.98)/.46));
      float splat=saturate((time-.846)*6.49);
      h+=splat*(1.-splat)*(.38+v.color.g*.49);
      pos.y+=h-.359;
      pos.xz+=n*(x+splat*(scatter*.61+.05))+float2(n.y,-n.x)*scatter*(u*u*.14+splat*.47);
      float radius=(.014+.021*v.color.b)*(1.-splat*.81);
      float2 size=float2(radius,radius*(1.+u*1.09));
      pos+=mul((float3x3)UNITY_MATRIX_I_V,float3(v.uv*size,.023));
    }
    if(_Style==21){
      float t=_ElistaTime*2.9+pos.x*1.35+pos.z*.713;
      float breeze=(sin(t)*.24+sin(t*.337)*.56+.61)*v.uv.x;
      pos.xz+=float2(.073,.035)*breeze;
      pos.y-=v.uv.x*smoothstep(29.,47.,distance(pos.xz,GetCameraPositionWS().xz))*.61;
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
   // Keep one WebGL uniform layout for trees, birds and furniture.
   #pragma instancing_options forcemaxcount:128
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
     moveAxles(v);
     vary o;o.world=worldPoint(v);o.pos=TransformWorldToHClip(o.world);
     if(_Style==20 && distance(v.uv,_District.xy)<_District.z)o.pos=float4(-2.,-2.,-2.,1.);
     o.normal=TransformObjectToWorldNormal(v.n);o.uv=v.uv;
     o.color=half4(SRGBToLinear(v.color.rgb),v.color.a)*_Tint;
     return o;
   }
   half3 envLight(float3 r) {
     float h=asin(clamp(r.y,0.,.9999))*.6366198;
     float a=atan2(r.x,r.z)-_SunYaw;
     float2 uv=float2(lerp(.595,.5,_Sunset)+a*.15915494,clamp(h+.038,.003,.997));
     half3 sky=SAMPLE_TEXTURE2D_LOD(_SkyStrip,sampler_SkyStrip,uv,3.8).rgb;
     sky=lerp(sky*half3(.8,1.,1.16),sky*half3(1.07,.883,.804),_Sunset);
     float sun=saturate(dot(r,_SunPos.xyz));
     sky+=half3(.277,.118,.043)*pow(sun,16)*_Sunset;
     if(_Night>.95){
       sky=sky*half3(.046,.089,.239)*.53+half3(.002,.004,.03);
       sky+=_Aurora*half3(.011,.133,.085)*pow(saturate(1.-abs(h-.29)*2.22),3.);
     }
     return lerp(_ElistaHaze.rgb*.123,sky,smoothstep(-.074,.12,r.y));
   }
   #include "CarOptics.hlsl"
   #include "StreetFacades.hlsl"
   half3 streetLight(float3 p,half3 n,half3 view,half3 base,half gloss){
     float3 bounced=0;
     [unroll] for(int j=0;j<6;j++){
       float3 l=_Lanterns[j].xyz-p;
       float d=dot(l,l)+.19;
       float3 dir=l*rsqrt(d);
       float gain=_Lanterns[j].w*saturate(1.-d*.0035)/(d+4.);
       float diffuse=.09+.91*saturate(dot(n,dir));
       float3 h=dir+view;
       float spec=saturate(dot(h,n)*rsqrt(dot(h,h)+.0001));
       spec*=spec;spec*=spec;spec*=spec;spec*=spec;spec*=spec;
       bounced+=(base*diffuse+spec*spec*gloss)*gain;
     }
     return bounced*half3(1.,.559,.225)*_Night;
   }
   half4 frag(vary p):SV_Target {
     const float3 eye=GetCameraPositionWS();
     float3 toEye=eye-p.world;
     float d2=max(dot(toEye,toEye),.001);
     half3 view=toEye*rsqrt(d2);
     float mist=1.-exp2(-_ElistaFog*_ElistaFog*d2*lerp(1.38,.259,_Flight));
     if(_Style==35){
       if(_Reflection>.5){
         half3 rear=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,p.uv).rgb;
         return half4(rear*half3(.771,.851,.914)+half3(.013,.029,.037)*(1.-_Night*.74),1);
       }
       half3 cloud=envLight(reflect(-view,normalize(p.normal)));
       return half4(cloud*.51+half3(.041,.062,.083)*(.85-.76*_Night),1);
     }
     if(_Style==20){
       Light main=GetMainLight();
       half3 hemi=lerp(_ElistaFill.rgb,_ElistaSky.rgb,saturate(.49+.51*p.normal.y));
       half3 scene=p.color.rgb*(hemi*.91+main.color*saturate(dot(p.normal,main.direction))*.75);
       float sky=pow(saturate(dot(-view,main.direction)),7.);
       half3 horizon=lerp(_ElistaHaze.rgb,half3(.498,.391,.465),_Sunset*(1.-sky)*.62);
       half3 farColor=lerp(scene+half3(.085,.039,.013)*sky*_Sunset,horizon,mist);
       half3 shoulder=max(0.,farColor-.695);
       return half4(farColor-shoulder+shoulder/(1.+shoulder*3.275),1.);
     }
     if(_Style==24){
       float edge=saturate(1.-dot(p.uv,p.uv));
       float flicker=.31+.44*p.color.b+.47*pow(saturate(sin(_ElistaTime*11.+p.world.y*7.+p.color.g*24.)),3.);
       return half4(lerp(half3(.94,1.,1.),half3(.31,.77,.94),_Night),
         edge*flicker*(1.-smoothstep(41.,93.,sqrt(d2))));
     }
     if(_Style==23){
       float r=length(p.uv);
       float2 at=p.world.xz;
       float w=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,at*.827+_ElistaTime*float2(.026,.11)).r;
       float dist=abs(r-.795);
       float ring=sin(dist*89.-_ElistaTime*12.+w*3.);
       float ripples=sin((r+w*.03)*40.+_ElistaTime*6.);
       float3 up=normalize(float3(ring*.127+w*.2-.1,1.,ripples*.13));
       half3 reflected=envLight(reflect(-view,up));
       half3 water=lerp(half3(.021,.34,.456),half3(.016,.417,.542),_Night);
       half3 basin=water*(.66+.23*w+.078*ring+.15*ripples)+reflected*(.149+.418*pow(1.-saturate(view.y),4.));
       basin+=half3(.12,.399,.52)*(_Night*.69)*smoothstep(.82,.99,r);
       basin+=.36*exp2(-dist*36.)*(.54+ring*.45);
       return half4(lerp(basin,_ElistaHaze.rgb,mist),1.);
     }
     if(_Style==19){
       float2 q=abs(p.uv);
       float r=dot(q,q);
       float rim=saturate(1.-r);
       float crown=.29*exp2(-r*9.3)+.27*exp2(-r*37.)+1.15*exp2(-r*351.);
       float star=.412*exp2(-q.y*108.-q.x*6.8)+.235*exp2(-q.x*119.-q.y*10.);
       return half4(p.color.rgb+exp2(-r*276.)*.68,saturate(crown+star)*rim*rim*_Night*(1.-mist)*p.color.a);
     }
     float2 uv=p.uv;
     if(_Style==22){
       float edge=dot(view.xz,half2(-p.normal.z,p.normal.x));
       uv+=float2(-edge*.023,-view.y*.044);
     }
     half4 tex=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,uv);
     half4 albedo=tex*p.color;
     if(_Style==4)clip(tex.a-.405);
     half3 n=normalize(p.normal);
     // Body panels are generated on both sides of their centreline.
     // Use the exposed face for two-sided paint, upholstery and chrome.
     if((_Style==3||_Style==5||_Style==11||_Style==12||_Style==13||(_Style>=27&&_Style<=32)||_Style==34||_Style==36)&&dot(n,view)<0.)n=-n;
     Light key=GetMainLight(TransformWorldToShadowCoord(p.world));
     half k=saturate(dot(n,key.direction));
     half shade=lerp(key.shadowAttenuation,1,GetMainLightShadowFade(p.world));
     half3 hemi=lerp(_ElistaFill.rgb,_ElistaSky.rgb,saturate(.49+.51*n.y));
     float towards=saturate(dot(-view,key.direction));
     half3 sunColor=key.color*(1.-_Wet*.225);
     half3 lit=hemi*lerp(half3(.97,.98,1.),half3(.686,.792,1.112),_Sunset)+sunColor*shade*k;
     if(_Style==4||_Style==21){
       // Thin foliage transmits light to the side facing away from the sun.
       lit+=.049h-.035h*_Night+sunColor*(.139+.468*pow(towards,4.))*(.41+.59*shade)*(1.-k);
     }
     half3 col=albedo.rgb*lit;
     if(_Style==1){
       col=districtWalls(p.uv,p.world,albedo.rgb,lit,n,view,key.direction,key.color,shade,d2);
     }
     if(_Style==33){
       half2 sand=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*.812).rg;
       half grit=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*3.48).r;
       col*=(1.+(sand.y-.5)*.129+(grit-.5)*.119);
       col+=albedo.rgb*_Night*half3(.052,.031,.011);
     }
     if(_Style==22){
       half facing=saturate(abs(dot(n,view)));
       half3 r=reflect(-view,n);
       half3 env=envLight(r);
       col=albedo.rgb*(.497+_Night*.992+.224*lit)+env*(.15+.435*pow(1.-facing,3));
       col+=key.color*.85*shade*pow(saturate(dot(r,key.direction)),102);
     }
     if(_Style==14||_Style==15){
       float2 base=p.world.xz;
       float2 pattern=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,base*.021).rg;
       half cobble=_Style==14?1:0;
       float grit=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,p.uv*3.93+pattern.x*.037).g;
       col*=.89+pattern.g*.17+grit*.17;
       float wet=smoothstep(.31,.645,pattern.x+grit*.16+pattern.g*.12)*_Wet;
       half3 bump=normalize(n+half3(pattern.x-.5,0.,pattern.y-.5)*(.066+.087*grit));
       // Fine grit offsets the broad reflections across the seams in a tile.
       bump.xz+=(float2(grit,pattern.g)-float2(.45,.5))*float2(.04,.023);
       half3 r=reflect(-view,normalize(bump));
       float shine=saturate(dot(r,key.direction));
       float fresnel=pow(1.-saturate(view.y),4.);
       float glint=pow(shine,43.)*(.078+cobble*.154+wet*.71)+pow(shine,306.)*(.078+wet*1.17);
       col+=key.color*glint*shade*(.229+1.052*grit)*(.675+.567*pattern.r);
       col+=_ElistaHaze.rgb*fresnel*(.019+cobble*.045)*shade;
       if(_Wet>.01){
         col=col*(1.-wet*.35)+envLight(r)*wet*(.057+.389*fresnel)*(.23+.77*shade);
       }
     }
     if(_Style==26){
       half2 sand=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*.33).rg;
       half grit=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*4.86).r;
       col*=(.73+.24*sand.x+.159*sand.y+.17*grit);
     }
     if(_Style==25){
       half metal=p.color.a<.5?1.:0.;
       float2 tile=p.uv*lerp(float2(.98,.225),float2(2.07,.26),metal);
       float2 gap=abs(frac(tile+.5)-.5);
       float2 width=fwidth(tile);
       float2 edge=(1.-smoothstep(.017-width*.61,.032+width*.61,gap))*(1.-smoothstep(.086,.46,width));
       float stripe=sin(tile.x*6.2831853*6.)*metal*(1.-smoothstep(.027,.118,width.x));
       half noise=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*.184).r;
       col*=(.838+.274*noise+.088*stripe)*(1.-edge.x*.21-edge.y*.176);
       col+=key.color*(pow(saturate(dot(reflect(-view,n),key.direction)),42.)*(.172*metal+.028)*shade);
       albedo.a=1.;
     }
     if(_Style==16){
       half patch=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.world.xz*.011).g;
       half detail=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,p.uv*3.79).g;
       col*=lerp(half3(.446,.645,.534),half3(1.32,1.203,.79),saturate(patch*.82+.59*detail));
     }
     if(_Style==17){
       float2 w=p.world.xz;
       float2 z=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,w*float2(.024,.089)+float2(.007,-.021)*_ElistaTime).rg;
       z+=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,w*float2(.051,.173)+float2(-.017,.025)*_ElistaTime).gr;
       float wind=sin(w.x*1.33+w.y*5.415+_ElistaTime*2.33+z.x*3.1);
       float small=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,w*float2(.167,.751)+_ElistaTime*float2(.031,.158)).g-.5;
       half3 wave=normalize(half3((z.x-1.)*.142+small*.047,1.,(z.y-1.)*.182+wind*.012+small*.073));
       half3 r=reflect(-view,wave);
       float sparkle=pow(saturate(dot(r,key.direction)),317.);
       float horizon=pow(1.-saturate(dot(wave,view)),3.);
       half3 mirror=envLight(r);
       float d=sqrt(d2);
       if(_Reflection>.001){
         float4 clipPos=mul(_BankMatrix,float4(p.world,1.));
         float2 projected=clipPos.xy/max(.01,clipPos.w)*.5+.5;
         float2 bound=min(projected,1.-projected);
         float strength=smoothstep(.002,.064,min(bound.x,bound.y))*_Reflection*step(.01,clipPos.w);
         float2 shift=wave.xz*float2(.177,.367)*(.67+.34*sin(w.y*2.3+_ElistaTime));
         half3 shore=SAMPLE_TEXTURE2D(_Pond,sampler_Pond,saturate(projected+shift)).rgb;
         mirror=lerp(mirror,shore,strength);
       }
       half3 water=col*.51+half3(.009,.051,.041)*(1.-_Night);
       float glint=pow(saturate(dot(r,key.direction)),1517.);
       col=lerp(water,mirror,.251+.684*horizon)+key.color*(sparkle*.275+glint*3.82)*shade;
       col+=half3(.91,.97,.99)*pow(saturate(small*2.2+.22),15.)*(.081+.22*horizon)*(1.-_Night)*saturate(1.-d*.007);
     }
     if(_Style==2){
       half3 r=reflect(-view,n);
       col+=albedo.rgb*half3(.084,.035,0)+pow(saturate(dot(r,key.direction)),55.)*shade*half3(.95,.75,.22)+_Night*half3(.32,.102,.008);
     }
     if(_Style==3||_Style==5||_Style==11||_Style==12||_Style==27||_Style==28){
       half4 coating=vehicleFinish(p.world,albedo.rgb,lit,n,view,key.direction,key.color,shade);
       col=coating.rgb;albedo.a=coating.a;
     }
     if(_Style==6)col=civicGlass(p.uv,albedo.rgb,lit,n,view,key.direction,key.color,shade);
     if(_Style==13){
       col=passingCar(albedo.rgb,lit,n,view,key.direction,key.color*shade,p.color.a);
       albedo.a=1;
     }
     if(_Style==29){
       half rear=step(.73,albedo.r)*(1-step(.067,albedo.g))*(1-step(.063,albedo.b));
       half head=step(.965,albedo.r)*step(.805,albedo.g);
       col+=albedo.rgb*_Night*(rear*1.1+head*1.46);
     }
     if(_Style==30||_Style==34){
       half bright=1.-smoothstep(.2,.8,p.color.a);
       half nearCabin=.25+.22*_DriverView;
       col=albedo.rgb*(nearCabin*lit+nearCabin*(1.-.84*_Night));
       col+=albedo.rgb*(.61+_Night*.42)*bright;
       if(_DriverView>.5){
         float3 local=TransformWorldToObject(p.world);
         half grain=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,local.xy*7.7+local.z*5.7).r;
         col*=1.+(grain-.5)*.084*(1.-bright);
         col+=pow(saturate(dot(reflect(-view,n),key.direction)),26.)*shade*key.color*.061;
       }
       albedo.a=1;
     }
     if(_Style==37){
       col=albedo.rgb*(.43+.447*lit);
       albedo.a=1;
     }
     if(_Style==36){
       half skin=1.-step(.978,p.color.a);
       col=albedo.rgb*(lit*.49+half3(.246,.219,.213)*(1.-_Night*.88));
       col+=albedo.rgb*skin*half3(.124,.086,.051)*(1.-_Night*.65);
       col*=.854+.146*max(dot(view,n),0.);
       albedo.a=1;
     }
     if(_Style==31)col=albedo.rgb*(.583*lit+.363);
     if(_Style==32){
       // The skinning pass carries a rest-space UV and a material code.
       // Only use dye variations in bind space. World noise would swim
       // across the sleeves and face as people move.
       half tag=p.color.a;
       half skin=step(.57,tag)*(1.-step(.74,tag));
       half hair=step(.405,tag)*(1.-step(.57,tag));
       half wool=step(.74,tag)*(1.-step(.91,tag));
       half steel=1.-step(.21,tag);
       half grain=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*.861).r-.5;
       half nap=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,p.uv*half2(.071,.23)).g-.5;
       half rim=1.-saturate(dot(view,n));
       half velvet=rim*rim*(.032+.046*wool+.058*hair);
       half wrap=saturate(dot(n,key.direction)*.73+.27);
       half3 diffuse=lit+skin*(wrap-k)*shade*sunColor*half3(1.,.69,.55);
       diffuse+=half3(.083,.067,.053)*(.85+.62*skin)*(.42+.58*(1.-_Night));
       half3 c=albedo.rgb*(1.+grain*(wool*.137+.031)+nap*(wool*.091+hair*.184));
       half3 r=reflect(-view,n);
       half highlight=pow(saturate(dot(r,key.direction)),14.+60.*steel);
       half glint=(.014+.19*steel+.035*hair+.015*skin)*highlight;
       col=c*diffuse+sunColor*shade*glint+hemi*velvet;
       col+=sunColor*rim*rim*wrap*(.037+skin*.045+hair*.127)*shade;
       albedo.a=1;
     }
     if(_Floodlit>.5&&_Night>.04){
       // A warm wash up the columns, under the eaves and along the white
       // walls. It remains visible in flight beyond the six close lamp pools.
       float3 loc=TransformWorldToObject(p.world);
       float perimeter=abs(n.x)>.69?loc.z:loc.x;
       float pool=.5+.5*cos(perimeter*1.728);
       float glow=.29+.58*pool*pool+.137*saturate(-n.y*.88+.21);
       float fade=1./(1.+max(0.,loc.y-3.)*.063);
       half3 warm=lerp(half3(1.,.51,.205),half3(.99,.713,.461),saturate(loc.y*.073));
       col+=warm*albedo.rgb*(_Night*_Night)*fade*glow*(_Style==2?.505:.89);
     }
     if(_Style==7)col=albedo.rgb*(.96+_Night*.39);
     if(_Style==8)col=albedo.rgb*(.92+_Night*.35);
     if(_Style==9)col=albedo.rgb;
     if(_Style==10){albedo.a*=_Night*.72;col=albedo.rgb;}
     if(_Style==11)col+=albedo.rgb*.036;
     if(_Night>.02 && _Detail>.1 && d2<2916. && _Style!=7 && _Style!=8 && _Style!=9 && _Style!=10){
       half gloss=(_Style==3||_Style==5||_Style==13)?.57:(_Style==14||_Style==15)?.057+_Wet*.55:.012;
       col+=streetLight(p.world,n,view,albedo.rgb,gloss);
     }
     if(_HeadDir.w>.1 && d2<3200.) {
       float3 q=p.world-_HeadPos.xyz;
       float t=dot(q,_HeadDir.xyz);
       float side=abs(q.x*_HeadDir.z-q.z*_HeadDir.x);
       float spread=max(.42,t*.3);
       float intensity=(1-smoothstep(.22,1.,abs(side-.65)/spread))*(1-smoothstep(14.,38.,t))*smoothstep(.15,2.,t);
       col+=albedo.rgb*half3(1.,.94,.69)*intensity*(1-smoothstep(.84,3.8,abs(q.y)))*1.32;
     }
     if(_Style==9||_Style==10)albedo.a*=1.-mist;
     else {
       half3 haze=_ElistaHaze.rgb;
       float soft=pow(towards,7.);
       haze=lerp(haze,half3(.498,.391,.465),_Sunset*(1.-soft)*.62);
       float scatter=soft*_Sunset*(.022+.077*saturate(sqrt(d2)*.012));
       col+=half3(1.,.424,.132)*scatter;
       col=lerp(col,haze,mist);
       // Keep colour in the brightest highlights on a non-HDR Web canvas.
       half3 hot=max(0.,col-.695);
       col=col-hot+hot/(1.+hot*3.275);
     }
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
   // Keep one WebGL uniform layout for trees, birds and furniture.
   #pragma instancing_options forcemaxcount:128
   float3 _LightDirection;
   struct shadowVary {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;};
   shadowVary sv(app v){
     UNITY_SETUP_INSTANCE_ID(v);
     moveAxles(v);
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
