// The sky is the same panorama as the one seen through the windscreen.
// The short street profile is drawn from the OSM outlines in Coachwork.cs.
half3 carEnvironment(float3 r, float3 sky) {
    float azimuth=atan2(r.x,r.z)*.15915494;
    float4 arc=SAMPLE_TEXTURE2D_LOD(_StreetProfile,sampler_StreetProfile,float2(azimuth,.5),0.);
    half3 asphalt=lerp(half3(.083,.093,.117),half3(.011,.013,.025),_Night);
    asphalt+=_Sunset*half3(.029,.012,.008);
    half3 env=lerp(asphalt,sky,smoothstep(-.075,.028,r.y));
    float face=smoothstep(.002,.047,arc.x)*(1.-smoothstep(arc.x-.037,arc.x+.018,r.y))*smoothstep(-.08,.015,r.y);
    float h=arc.y*180.85*r.y*rsqrt(max(.075,1.-r.y*r.y));
    float row=cos(h*2.013);
    float windowMask=smoothstep(-.33,.36,row)*smoothstep(.19,.62,arc.z);
    float pat=sin(arc.w*39.3);
    float night=smoothstep(.54,.91,_Night);
    half3 block=lerp(half3(.216,.192,.183),half3(.421,.342,.266),arc.w);
    half3 pane=lerp(sky*.414+half3(.067,.093,.122),half3(.848,.453,.119),night*step(.29,pat));
    block=lerp(block,half3(.024,.022,.035),_Night);
    block=lerp(block,pane,windowMask*.8);
    if(arc.w>.86)block=lerp(half3(.31,.049,.022),half3(.86,.442,.075),smoothstep(.32,.68,row));
    return lerp(env,block*(.81+.13*pat),face);
}
// Droplets are attached to the window. Dry arcs follow the two blades.
half rainBeads(float2 uv,float density,float phase){
    float2 g=uv*density;
    float2 id=floor(g);
    float3 h=frac(float3(id.xyx)*float3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    float2 n=frac((h.xx+h.yz)*h.zy);
    float pulse=frac(phase*(.33+.403*n.x)+n.y);
    float2 pt=frac(g)-.18-n*.54;
    pt.y=(pt.y-.08+pulse*pulse*.31)*.81;
    float drop=(1.-smoothstep(.72,1.04,pulse))*smoothstep(.02,.38,pulse);
    float r=(.044+.149*n.x*n.x)*drop;
    float dist=length(pt);
    float rim=saturate(1.-abs(dist-r*.72)*21.);
    return (smoothstep(.032,.096,r)*rim)*(.53+.47*saturate(-pt.y*18.));
}
half4 wetPane(float3 world,half4 base,half3 sky){
    float3 p=TransformWorldToObject(world);
    float t=.83*(1.094-p.z)+.49*(p.y-.937);
    float2 at=float2(p.x,t);
    float2 left=at-float2(-.387,.025),right=at-float2(.098,.025);
    float sweep=rainCycle();
    float2 a=float2(.127+sweep*1.696,.184+sweep*1.61);
    float2 r=float2(length(left),length(right));
    float2 contact=cos(a)*left.yy-sin(a)*float2(left.x,right.x);
    float2 arc=smoothstep(.094,.161,r)*(1.-smoothstep(float2(.647,.566),float2(.699,.614),r));
    arc*=smoothstep(.024,.121,t)*(smoothstep(-.063,.01,float2(left.x,right.x)+.178*t));
    float wipe=max(arc.x,arc.y);
    float clear=max(arc.x*(1.-smoothstep(.03,.192,abs(contact.x))),arc.y*(1.-smoothstep(.03,.192,abs(contact.y))));
    float side=smoothstep(.595,.718,abs(p.x));
    float2 uv=lerp(at,p.zy,side);
    half dew=rainBeads(uv,36.,_ElistaTime*.83)+rainBeads(uv.yx+.17,66.,_ElistaTime*.78)*.61;
    dew*=lerp((1.-.77*wipe)*(1.-clear),.81,side);
    base.a=saturate(base.a+dew*.74);
    base.rgb+=dew*(half3(.28,.337,.421)*(.84-.47*_Night)+sky*.62);
    return base;
}
float _DriverView;
half4 vehicleFinish(float3 world, half3 base,half3 lit, half3 normal,half3 view,
                     half3 keyDir,half3 lightColor,half shade) {
    half facing=saturate(abs(dot(normal,view)));
    half edge=pow(1.-facing,4.);
    float3 r=reflect(-view,normal);
    half3 sky=envLight(r);
    half3 env=carEnvironment(r,sky);
    half shine=saturate(dot(r,keyDir));
    half3 sun=lightColor*shade;
    half3 glint=sun*(pow(shine,55.)*.337+pow(shine,453.)*1.734);
    half3 diffuse=base*lit;
    half4 finish=half4(diffuse,1.);
    if(_Style==5){
        if(_DriverView>.5){
            half alpha=.035+.071*edge+.08*pow(shine,120.);
            finish=half4(half3(.012,.022,.03)+sky*.16+glint*.11,alpha);
            if(_Wet>.01)finish=wetPane(world,finish,sky);
        }else{
        // Tinted rear glass, clearer front glass. Composited over a real
        // cabin including the driver, without a second opaque shell.
        half tint=1.-smoothstep(.092,.216,base.r);
        half alpha=saturate(.345+.218*tint+.48*edge+.37*pow(shine,80.)+.095*_Night);
        finish=half4((half3(.016,.038,.057)*(.98-.684*_Night)+env*(.573-.214*tint+.414*edge)+glint*.79),alpha);
        }
    }
    else if(_Style==3){
        half lower=1.-smoothstep(-.81,.16,normal.y);
        half3 coated=diffuse*(.865-.185*lower);
        // Wide reflected band at the shoulder crease, narrower at the sill.
        coated+=env*(.064+.316*edge+.034*_Wet)*(.76+.24*shade);
        coated+=sky*base*(.076+.037*edge)*saturate(normal.y+.681);
        finish=half4(coated+glint,1.);
    }
    else if(_Style==28){
        half3 metal=base*(.18*lit+.019);
        finish=half4(metal+env*(.184+.631*saturate(base.g*1.7)+.143*edge)+glint*1.14,1.);
    }
    else if(_Style==27){
        half alloy=smoothstep(.064,.221,base.g);
        finish=half4(diffuse*(.863-.362*alloy)+(.026+alloy*.49)*env+glint*(.053+alloy*.74),1.);
    }
    else if(_Style==12)finish=half4(diffuse*.7+env*(.074+.128*edge)+sun*pow(shine,89.)*.856+base*.082,1.);
    else if(_Style==11){
        half red=1.-smoothstep(.04,.21,base.b);
        half on=red?saturate(_Night*.78+(base.r-.77)*2.8):max(_Night,_HeadDir.w);
        finish=half4(base*(lit*.631+.263+on*(1.09-red*.128))+env*.069+glint*.672,1.);
    }
    return finish;
}
half3 passingCar(half3 base,half3 lit,half3 normal,half3 view,half3 lightDir,half3 sun,float key){
    float3 r=reflect(-view,normal);
    half edge=pow(1.-saturate(abs(dot(normal,view))),4.);
    half3 env=lerp(half3(.061,.076,.113)*(1.-_Night*.77),_ElistaHaze.rgb*.93,smoothstep(-.135,.19,r.y));
    half spark=saturate(dot(r,lightDir));
    half3 hot=sun*(pow(spark,72.)*.61+pow(spark,238.)*.425);
    half3 body=lit*base;
    if(key>.92)return body*.909+env*(.074+.268*edge)+hot;
    if(key>.7){
        half3 sky=envLight(r);
        float lane=sin((r.x*.538+r.z*.84)*36.);
        float shade=smoothstep(-.026,.018,r.y)*(1.-smoothstep(.12,.22,r.y))*smoothstep(-.67,-.51,lane);
        return body*.552+sky*(.168+.45*edge)*(1.-shade*.63)+hot*.81;
    }
    if(key>.54)return body*.53+env*.327+hot*.8;
    if(key>.33)return body*.872+env*.015+hot*.04;
    if(key>.1)return base*(lit*.42+.35+_Night*1.79)+hot*.63;
    return base*(lit*.46+.29+_Night*.72+_Roll.z*1.472)+env*.03+hot*.19;
}
