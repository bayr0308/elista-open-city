// Glass, stucco and brick are evaluated on a single batch per cell.
// The diffuse and night sheets share a layout. Night alpha carries the
// glass mask even for an apartment whose lights are switched off.
half3 windowLight(half3 base,half3 lit,half3 n,half3 view,half3 L,half3 sun,half shade,
                  half3 rooms,half mask,half incidence){
    half3 r=reflect(-view,n);
    half graze=1.-saturate(dot(view,n));
    half fresnel=.14+graze*graze*.42;
    half3 sky=envLight(r);
    half haze=smoothstep(-.17,.126,r.y);
    // Reveal the roof line of the opposite block at grazing angles. The
    // tint stays coherent across adjacent sashes facing the same street.
    half horizon=.029+.088*frac(sin(floor(r.x*6.+r.z*8.))*71.3);
    half upper=smoothstep(horizon-.025,horizon+.013,r.y);
    half3 mirror=lerp(_ElistaHaze.rgb*.135+half3(.019,.017,.016)*(1.-_Night),sky,upper);
    half gleam=pow(saturate(dot(r,L)),113.)*shade*.89;
    half3 daylight=base*(.276+.47*lit)+mirror*fresnel+sun*gleam;
    daylight+=half3(.016,.022,.03)*haze*(1.-_Night);
    half3 inside=base*.128+mirror*fresnel*.71+rooms*incidence;
    half3 both=lerp(daylight,inside,_Night);
    both+=rooms*_Sunset*.111;
    return lerp(base*lit,both,mask);
}

half3 districtWalls(float2 uv,float3 world,half3 base,half3 lit,half3 n,half3 view,
                   half3 L,half3 sun,half shade,float dist2) {
    half4 glow=SAMPLE_TEXTURE2D(_NightMap,sampler_NightMap,uv);
    half pane=saturate((1.-glow.a)*1.69);
    float2 bay=float2(uv.x,1.-uv.y)*16.;
    float row=floor(bay.y);
    half3 col=base*lit;
    if(dist2>16200.||_Detail<.1) {
        return col+glow.rgb*(.111*_Sunset+_Night*.95)*pane;
    }
    float2 side=float2(-n.z,n.x);
    float2 along=float2(dot(world.xz,side),world.y);
    half2 speck=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,along*.166).rg;
    half2 worn=SAMPLE_TEXTURE2D(_Noise,sampler_Noise,along*float2(.048,.019)).gr;
    half detail=1.-smoothstep(4225.,16200.,dist2);
    half age=(speck.x-.5)*.136+(worn.x-.5)*.09;
    if(row==2.||row==3.||row==7.||row==8.||row==9.||row==14.){
        // Running bond at metric scale. Fade the joints before they can
        // shimmer, especially when looking down the length of a street.
        float2 metric=float2(along.x*3.93,bay.y*36.);
        float2 footprint=fwidth(metric);
        metric.x+=.5*frac(.5*floor(metric.y))*2.;
        float2 tile=frac(metric);
        float2 cc=min(tile,1.-tile);
        half fade=1.-smoothstep(.24,1.26,max(footprint.x,footprint.y));
        float nick=smoothstep(.011,.043,cc.x)*smoothstep(.036,.105,cc.y);
        float2 bond=floor(metric);
        half variance=frac(17.887*frac(dot(bond,float2(.06711056,.00583715))))-.5;
        half brick=.946+.166*variance;
        half glaze=1.-smoothstep(.05,.17,tile.y);
        half3 ceramic=base*(brick+glaze*.105);
        half3 lime=lerp(base,half3(.616,.534,.417),row==3.||row==7.?.29:.46);
        float2 q=frac(bay);
        half w=frac(floor(bay.x)/3.)<.1?.314:.247;
        if(row==7.||row==8.)w=.214;
        half wall=max(step(w,abs(q.x-.5)),step(.291,abs(q.y-.49)));
        base=lerp(base,lerp(lime,ceramic,nick),wall*fade*(1.-pane)*detail);
    }else if(row==1.){
        float2 d=min(frac(bay),1.-frac(bay));
        half seam=smoothstep(.0,.017,min(d.x,d.y));
        age-=(1.-seam)*.265;
        age-=.065*(1.-smoothstep(.01,.12,d.x));
    }
    base*=1.+age*detail*(1.-pane);
    // A small lateral displacement of the lit interior is clipped by the
    // fixed glazing mask. Frames remain on the outer plane.
    if(_Night>.03 && dist2<2116. && _Detail>.4) {
        float2 offset=float2(dot(view.xz,side),view.y)*.0024;
        half4 behind=SAMPLE_TEXTURE2D(_NightMap,sampler_NightMap,uv+offset);
        glow.rgb=lerp(glow.rgb,behind.rgb,.49*saturate((1.-behind.a)*1.7));
    }
    half3 result=windowLight(base,lit,n,view,L,sun,shade,glow.rgb,pane,1.067);
    return lerp(col+glow.rgb*_Night*pane,result,detail);
}

half3 civicGlass(float2 uv,half3 base,half3 lit,half3 n,half3 view,half3 L,half3 sun,half shade){
    float2 px=float2(uv.x,1.-uv.y)*float2(2048.,1024.);
    if(px.x>=1536.||px.y>=512.){
        // This part of the sheet also carries street signs and condensers.
        half luminous=step(512.,px.y);
        return base*(lit+_Night*(.068+.614*luminous));
    }
    float2 q=frac(px/float2(192.,128.));
    float2 edge=min(q,1.-q);
    half mask=smoothstep(.057,.071,edge.x)*smoothstep(.078,.113,edge.y);
    mask*=saturate(1.34-max(base.r,max(base.g,base.b))*1.13);
    half3 glow=SAMPLE_TEXTURE2D(_NightMap,sampler_NightMap,uv).rgb;
    // White sash bars are not emitters.
    mask*=1.-smoothstep(.565,.812,min(base.r,base.b));
    return windowLight(base,lit,n,view,L,sun,shade,glow,mask,.84);
}
