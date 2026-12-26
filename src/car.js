import * as T from 'three';

// Dimensions in metres. The car faces -Z. Pieces sharing a material are
// tessellated into a single buffer, including the lettering and lamp optics.
const PI = Math.PI, TAU = 2 * PI, { sin, cos, abs, min, max } = Math;
const mix = (a,b,t) => a+(b-a)*t;
const sat = x => Math.min(1,Math.max(0,x));
const V = (x,y,z) => new T.Vector3(x,y,z);
const axles = [-1.321, 1.171];
const signs = [-1,1];
const WHITE = 0xffffff, RUBBER = 0x141820, LINE = 0x30353b, SILVER = 0xc3cbd1;

function profile(p,k) {
  let i=2;
  while (i+2 < p.length && k>p[i]) i+=2;
  return mix(p[i-1],p[i+1],sat((k-p[i-2])/(p[i]-p[i-2])));
}

// A stylised sky/ground reflection keeps the glazing legible even without
// a reflection probe. Use view-relative normals so the highlight moves
// continuously when driving and orbiting the vehicle.
function finish(kind, specular, shininess) {
  const mat = new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular,shininess});
  if (!kind) return mat;
  mat.customProgramCacheKey = () => 'pri-' + kind;
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 priV = normalize(vViewPosition);
      vec3 priR = inverseTransformDirection(reflect(-priV,normal),viewMatrix);
      float priF = pow(1.0 - clamp(dot(priV,normal),0.0,1.0), 3.0);
      float priH = priR.y;
      float priL = dot(priR.xz, vec2(0.82,0.57));
      float priSky = smoothstep(-0.07,0.125,priH);
      vec3 priLight = mix(vec3(0.14,0.145,0.17),vec3(0.78,0.89,1.0),priSky);
      priLight = mix(priLight,vec3(0.095,0.235,0.37),smoothstep(0.12,0.87,priH));
      float priLane = dot(priR.xz,vec2(-0.57,0.82));
      float priStrata=priLane*0.67+priH*0.25+priL*0.19;
      float priCloud=smoothstep(.22,.26,priStrata)*(1.0-smoothstep(.26,.41,priStrata));
      float priStreak=smoothstep(.14,.153,priStrata)*(1.0-smoothstep(.153,.19,priStrata));
      priLight += (0.17 * priCloud + 0.049 * priStreak)*priSky;
      // Distant, muted skyline along the lower edge of the glass.
      float priBlock=fract((priL*2.7+priLane)*2.0);
      float priWall=smoothstep(.0,.046,priBlock)*(1.0-smoothstep(.79,.84,priBlock));
      priWall*=1.0-smoothstep(.199,.237,priH);
      priWall*=smoothstep(-.05,.05,priH);
      priLight*=1.0-priWall*(.27+.11*smoothstep(.19,.25,priBlock));
      #ifdef USE_FOG
        priLight*=vec3(.11,.15,.23)+fogColor*1.12;
      #endif
      ${kind==='glass' ? `
        outgoingLight = outgoingLight * 0.39 + priLight*(0.109+0.34*priF);
      ` : kind==='paint' ? `
        outgoingLight = outgoingLight * 0.925 + priLight*(0.04+0.19*priF);
      ` : `
        outgoingLight = outgoingLight * 0.77 + priLight*(0.35+0.21*priF)*diffuseColor.rgb;
      `}
      #include <opaque_fragment>
    `);
  };
  return mat;
}

function pack(mat) { return {mat, pos:[], col:[], idx:[]}; }
function solid(bucket, name, cast=true) {
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(bucket.pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(bucket.col,3));
  // Wheel arches and circular caps collapse part of their sampling grid
  // to a point. Only submit triangles that have area.
  const idx=bucket.idx, p=g.attributes.position.array;
  const same=(a,b)=>p[a]===p[b] && p[a+1]===p[b+1] && p[a+2]===p[b+2];
  let write=0;
  for(let i=0;i<idx.length;i+=3) {
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    if(same(a*3,b*3)||same(b*3,c*3)||same(a*3,c*3)) continue;
    idx[write++]=a; idx[write++]=b; idx[write++]=c;
  }
  idx.length=write;
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g,bucket.mat);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}
function patch(b, color, nx, ny, map) {
  const base=b.pos.length/3, c=new T.Color(color);
  for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const p = map(i/nx,j/ny,i,j);
    b.pos.push(p[0],p[1],p[2]);
    b.col.push(c.r,c.g,c.b);
    if (i<nx && j<ny) {
      const a=base+(nx+1)*j+i;
      b.idx.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);
    }
  }
}
function rect(b,c,f,u0,v0,u1,v1,d=0,nx=1,ny=1) {
  patch(b,c,nx,ny,(u,v)=>f(mix(u0,u1,u),mix(v0,v1,v),d));
}
function oval(b,c,f,x,y,w,h,d,r=0,n=16) {
  patch(b,c,n,1,(u,v)=>f(x+w*cos(u*TAU)*mix(r,1,v),y+h*sin(u*TAU)*mix(r,1,v),d));
}
function stripe(b,c,f,x0,y0,x1,y1,w,d,n=1) {
  const l = Math.hypot(x1-x0,y1-y0)||1, dx=(y0-y1)*w*0.5/l,dy=(x1-x0)*w*0.5/l;
  patch(b,c,n,1,(u,v)=>f(mix(x0,x1,u)+(2*v-1)*dx,mix(y0,y1,u)+(2*v-1)*dy,d));
}
function loop(b,c,f,p,w,d,n=1) {
  for (let i=2;i<p.length;i+=2) stripe(b,c,f,p[i-2],p[i-1],p[i],p[i+1],w,d,n);
}
function box(b,c,x,y,z,w,h,l) {
  for (let s of signs) {
    patch(b,c,1,1,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z+s*l*.5]);
    patch(b,c,1,1,(u,v)=>[x+w*(u-.5),y+s*h*.5,z+l*(v-.5)]);
    patch(b,c,1,1,(u,v)=>[x+s*w*.5,y+h*(u-.5),z+l*(v-.5)]);
  }
}
function bulb(b,c,x,y,z,w,h,l,n=12,m=6) {
  patch(b,c,n,m,(u,v)=>[x+w*cos(u*TAU)*sin(v*PI),y+h*cos(v*PI),z+l*sin(u*TAU)*sin(v*PI)]);
}
function rod(b,c,p,q,r,n=6) {
  let z=V(...q).sub(V(...p)).normalize();
  let x=V(0,1,0);
  if(abs(z.y)>.9) x=V(1,0,0);
  x.cross(z).normalize().multiplyScalar(r);
  let y=V(0,0,0).crossVectors(x,z);
  patch(b,c,n,1,(u,v)=>{
    const a=cos(u*TAU),h=sin(u*TAU),t=v?q:p;
    return [t[0]+x.x*a+y.x*h,t[1]+x.y*a+y.y*h,t[2]+x.z*a+y.z*h];
  });
}
function wire(b,c,f,p,r,d) {
  for(let i=2;i<p.length;i+=2) rod(b,c,f(p[i-2],p[i-1],d),f(p[i],p[i+1],d),r);
}

const L=2.175;
const waist = t => profile([-L,.733,-1.98,.792,-1.63,.843,-1.13,.888,-.66,.899,.15,.922,.8,.962,1.57,1.009,1.90,1.013,2.095,1.002,L,.974],t);
const low = t => profile([-L,.185,-1.9,.159,-1.6,.176,-1,.18,1.5,.181,1.82,.198,2.06,.231,L,.256],t);
const half = t => profile([-L,.8,-2.085,.816,-1.85,.832,-1.4,.84,-1,.835,-.1,.828,.7,.835,1.22,.84,1.9,.84,2.095,.827,L,.804],t);
function sideWidth(t,y) {
  const h=waist(t)-y;
  const dy=profile([.15,-.065,.205,-.036,.32,-.011,.437,-.005,.623,0,.756,-.005,.976,-.016],y);
  return half(t)+dy+profile([0,-.038,.036,-.018,.084,-.006,.126,0],h);
}
function shapeZ(t,y,q) {
  const a = sat((-t-1.715)/.46), b = sat((t-1.60)/.575);
  const nose = profile([.15,.056,.205,.026,.29,.01,.41,0,.50,.009,.578,.045,.737,.081],y);
  const tail = profile([.22,.069,.29,.021,.411,0,.495,.006,.570,.045,.634,.061,.936,.072,1,.098],y);
  return t+a*(nose+.145*q**4)-b*(tail+.131*q**4);
}
const sideMap = s => (t,y,d=0)=>[s*(sideWidth(t,y)+d),y,shapeZ(t,y,1)];
function crown(t) { return profile([-L,.017,-1.925,.035,-1,.049,.4,.053,1.53,.042,2,.028,L,.018],t); }
function deck(t,u,d=0) {
  const w = waist(t);
  return [u*sideWidth(t,w),w+crown(t)*(1-u*u)+d,shapeZ(t,w,u)];
}
// Horizontal coordinates on the nose and tail continue around each corner
// so lenses and bumper seams can wrap onto the fenders.
const endMap = (s,dir) => (u,y,d=0) => {
  const q = min(1,abs(u)), f= Math.sign(u)||1;
  const t = dir*(L-max(0,abs(u)-1));
  const k = sat((abs(u)-.69)*2.65);
  return [s*f*(q*sideWidth(t,y)+k*d),y,shapeZ(t,y,q)+dir*d*(1-k)];
};

function coachwork({paint,trim,metal}, open=false) {
  const rim=.342, axleY=.297;
  let columns = [-L,-2.14,-2.09,-2.02,-1.96,-1.86,-1.78,-1.72];
  for(let t of axles) {
    columns.push(t-rim-.0005);
    for(let i=0;i<=24;i++) columns.push(t-rim*cos(PI*i/24));
    columns.push(t+rim+.0005);
    if(t<0) columns.push(-.923,-.84,-.63,-.43,-.22,.05,.33,.51,.69,.79);
  }
  columns.push(1.562,1.60,1.68,1.78,1.90,1.984,2.045,2.10,2.145,L);
  function sliceY(t,v) {
    return [low(t),max(.212,low(t)+.031),.329,.437,.502,.574,.636,waist(t)-.084,waist(t)-.035,waist(t)][v];
  }
  function arch(t) {
    const d=min(abs(t-axles[0]),abs(t-axles[1]));
    return d<=rim+.000001?axleY+Math.sqrt(max(0,rim*rim-d*d)):low(t);
  }
  for(const s of signs) {
    const side=sideMap(s);
    patch(paint,WHITE,columns.length-1,9,(_,v,i,j)=>{
      const t=columns[i],floor=arch(t);
      const y=max(floor,sliceY(t,j));
      return side(t,y);
    });
    for(const z of axles) {
      // Rolled arch edge with an inset matte inner wheel liner.
      const contour=(u,r)=>{
        const a=u*PI;
        return [z-r*cos(a),axleY+r*sin(a)];
      };
      patch(paint,WHITE,24,2,(u,v)=>side(...contour(u,mix(rim,.364,v)),[.009,.013,.002][Math.round(2*v)]));
      patch(trim,RUBBER,24,1,(u,v)=>{
        const [t,y]=contour(u,rim);
        const p=side(t,y,.008);
        p[0]=mix(p[0],s*.580,v);
        return p;
      });
      patch(trim,RUBBER,24,1,(u,v)=>{
        const [t,y]=contour(u,rim);
        return [s*.584,mix(.192,y,v),t];
      });
      for(const h of signs) {
        const t=z+h*rim;
        patch(paint,WHITE,1,1,(u,v)=>side(t+h*.019*u,mix(low(t),axleY,v),.006));
        patch(trim,RUBBER,1,1,(u,v)=>{
          const p=side(t,mix(low(t),axleY,v),.002);
          p[0]=mix(p[0],s*.584,u);
          return p;
        });
      }
    }
    // Outer sill and the anti-scuff belt along the doors.
    rect(trim,0x21242a,side,-.953,.177,.802,.212,.009,5);
    rect(paint,WHITE,side,-.959,.214,.804,.234,.011,5);
    patch(paint,WHITE,9,3,(u,v)=>{
      const t=mix(-.961,.811,u);
      return side(t,.395+.012*t+v*.039,[.006,.018,.018,.005][Math.round(v*3)]);
    });
    stripe(trim,0x696b6b,side,-.958,.393,.808,.417,.004,.012,9);
    // Door shut lines, handle cups and pulls.
    const panels = [
      [-.836,waist(-.836),-.875,.772,-.865,.68,-.862,.574,-.847,.31,-.834,.257,-.798,.235,.142,.235,.68,.236,.743,.26,.778,.345,.848,.532,.952,.645,1.086,.735,1.107,.826,1.109,waist(1.109)],
      [.142,.235,.152,.39,.148,.716,.137,waist(.137)]
    ];
    for(const line of panels) loop(trim,LINE,side,line,.006,.003,4);
    for(const t of [.148,-.85,.768]) stripe(trim,LINE,side,t,.397+.012*t,t,.434+.012*t,.0065,.019);
    for(const t of [.013,.978]) {
      const y=waist(t)-.129;
      oval(trim,0x4e5053,side,t,y-.006,.072,.020,.005);
      const [x0,y0,z0] = side(t,y+.004,.014);
      bulb(paint,WHITE,x0,y0,z0,.018,.018,.088,12,5);
      rod(metal,SILVER,side(t-.051,y+.012,.023),side(t+.051,y+.012,.023),.0035);
      if(t<.5) oval(trim,0x5c6366,side,t+.063,y,.006,.008,.031);
    }
    if (s===1) {
      oval(trim,LINE,side,1.428,.775,.074,.072,.004,.935,24);
      oval(paint,WHITE,side,1.428,.775,.069,.067,.004,0,24);
    }
    oval(trim,LINE,side,-1.068,.679,.044,.014,.004,0,12);
    oval(metal,0xffdb94,side,-1.068,.679,.040,.011,.008,0,12);
    // Side mirror stalk, painted cap, black surround and silver plate.
    bulb(trim,RUBBER,s*.787,.926,-.711,.043,.057,.118);
    rod(trim,RUBBER,[s*.767,.924,-.716],[s*.916,.916,-.736],.027,8);
    bulb(trim,RUBBER,s*.919,.957,-.734,.106,.066,.070);
    bulb(paint,WHITE,s*.918,.968,-.759,.105,.058,.065);
    const mirror=(u,v,d)=>[s*(.92+u),.955+v,-.679-.175*u+d];
    oval(trim,0x15191e,mirror,0,0,.098,.057,.012,0,18);
    oval(metal,0x93afc1,mirror,0,0,.087,.048,.015,0,18);
    // Narrow seam above the bumper and the longitudinal hood creases.
    const top=(t,u,d)=>deck(t,s*u,d);
    stripe(trim,LINE,top,-L,.924,-.95,.919,.008,.003,17);
    stripe(trim,0x74757a,top,-2.15,.571,-1.065,.752,.006,.003,14);
    stripe(paint,WHITE,top,-2.15,.558,-1.065,.740,.016,.005,14);
    stripe(trim,LINE,top,1.505,.832,2.073,.805,.007,.003,10);
    stripe(trim,LINE,top,2.073,.805,L,.673,.008,.003,6);
  }
  box(trim,0x191c20,0,.222,-.084,1.27,.116,3.783);
  box(trim,0x212329,0,.276,1.866,1.27,.056,.32);
  const topRows=[-L,-2.14,-2.09,-2.02,-1.98,-1.89,-1.8,-1.715,-1.625,-1.424,-1.13,-1.06,-.982,-.84,-.63,-.43,-.22,.05,.33,.51,.69,.79,1,1.22,1.42,1.562,1.60,1.68,1.78,1.90,1.984,2.045,2.10,2.145,L];
  if(open){
    // Leave the passenger cell hollow. The scuttle and parcel shelf
    // terminate just inside the two windscreens.
    for(const rows of [topRows.filter(z=>z<=-.982),topRows.filter(z=>z>=1.60)])
      patch(paint,WHITE,24,rows.length-1,(u,v,i,j)=>deck(rows[j],2*u-1));
    for(const s of signs){
      patch(trim,0x292a30,18,1,(u,v)=>deck(mix(-.982,1.623,u),s*(1-v*.174),-.002));
      patch(trim,0x292730,18,1,(u,v)=>{
        const t=mix(-.982,1.623,u);
        return [s*(sideWidth(t,waist(t))*.829),mix(.29,waist(t)+.016,v),t];
      });
    }
  }else patch(paint,WHITE,24,topRows.length-1,(u,v,i,j)=>deck(topRows[j],2*u-1));
  for (const dir of signs) {
    const end=endMap(1,dir), t=dir*L;
    patch(paint,WHITE,40,9,(u,v,i,j)=>end(2*u-1,sliceY(t,j)));
    patch(paint,WHITE,40,1,(u,v)=>end(2*u-1,waist(t)+crown(t)*(1-(2*u-1)**2)*v));
    const height=dir===1 ? .575:.533;
    stripe(trim,LINE,end,-1,height,1,height,.007,.005,40);
    for (const s of signs) {
      const wrap=endMap(s,dir);
      stripe(trim,LINE,wrap,1,height,dir===1?1.77:1.565,height-.022,.008,.005,15);
    }
  }
  // Exhaust tucked under the left corner of the rear valance.
  rod(metal,0x71777e,[-.575,.214,1.795],[-.575,.197,2.107],.042,14);
  oval(trim,0x0d1019,(u,v,d)=>[u,v,d],-.575,.197,.035,.035,2.108,0,14);
}

function cabin({paint,trim,glass,metal,stops},open=false) {
  const edge=(u,v)=>{
    const a=sin(PI*v), b=sin(PI*u);
    const t=mix(mix(-.982,-.180,v)-.059*a,mix(1.621,.815,v)+.044*a,u);
    const foot=deck(t,1), crest=1.337+.042*b+.015*u;
    const x=mix(foot[0],.596+.021*b+.008*u,v)+.028*a;
    return [x,mix(foot[1]-.008,crest,v),t];
  };
  const top=(u,v,d=0)=>{
    const [x,y,t]=edge(v,1);
    const q=1-u*u;
    return [u*x,y+.042*q+d,t+q*mix(-.053,.058,v)];
  };
  patch(paint,WHITE,12,10,(u,v)=>top(2*u-1,v));
  for (const s of signs) {
    const side=(u,v,d=0)=>{
      const [x,y,t]=edge(u,v);
      return [s*(x+d),y,t];
    };
    if(!open)patch(paint,WHITE,16,10,(u,v)=>side(u,v));
    // The top of the B-pillar leans toward the rear.
    const pillar=v=>.444-.076*v;
    const perimeter=(u,v,d=0)=>{
      const corner = max(0,(v-.86)/.14)**2;
      const start=.031+.045*corner+.008*v;
      const end=.896-.039*corner-.008*v;
      return side(mix(start,end,u),.025+.909*v,d);
    };
    if(!open)patch(trim,0x101419,14,9,(u,v)=>perimeter(u,v,.009));
    const pane = (front,u,v,d)=>{
      const k=max(0,(v-.865)/.135)**2;
      const left = front ? .046+.048*k+.010*v : pillar(v)+.028;
      const right = front ? pillar(v)-.018 : .876-.046*k-.009*v;
      return side(mix(left,right,u),.077+.819*v,d);
    };
    if(open){
      const blend=(a,b,q)=>a.map((x,i)=>mix(x,b[i],q));
      // Both sashes share the exact outer contours of the glass.
      for(const front of [true,false]){
        const left=front?0:1;
        const end=(u,v)=>side(front?mix(0,pillar(v),u):mix(pillar(v),1,u),v,0);
        const frame=(u,v)=>blend(pane(front,u,v,.012),end(u,v),.29);
        for(let l of [0,1]){
          const edges=(u,v,q)=>q===0?pane(front,u,v,.016):q===1?frame(u,v):end(u,v);
          for(let q=0;q<2;q++){
            const mat=q===0||l!==left?trim:paint;
            const c=mat===paint?WHITE:0x15191f;
            patch(mat,c,13,1,(t,k)=>edges(l,t,q+k));
            patch(q?paint:trim,q?WHITE:0x10151c,16,1,(t,k)=>edges(t,l,q+k));
          }
        }
        patch(glass,front?0x79a0b2:0x406078,16,13,(u,v)=>pane(front,u,v,.016));
      }
    }else for(let front of [true,false]) {
      patch(glass,0x0d1b25,9,7,(u,v)=>pane(front,u,v,.017));
    }
    // Quarter glass, mirror triangle, roof channel and belt trim.
    patch(trim,RUBBER,1,7,(u,v)=>side(.808-.051*v+.009*u,.069+.84*v,.021));
    patch(trim,RUBBER,1,2,(u,v)=>side(.046+.078*u*(1-v),.047+.295*v,.024));
    rect(metal,0x919ca5,perimeter,.006,.016,.998,.032,.016,17);
    stripe(trim,0x25292f,top,s*.928,.007,s*.928,.997,.012,.003,13);
    patch(trim,LINE,1,4,(u,v)=>side(pillar(1)-.004+u*.008,.932+.068*v,.006));
    // White sash between roof and front windshield.
    patch(paint,WHITE,1,8,(u,v)=>side(u*.023,v,.0035));
  }
  for(const s of signs) {
    const rear=s===1;
    const shield=(u,v,d=0)=>{
      const [x,y,t]=edge(rear?1:0,v);
      const q=1-u*u, bow=sin(v*PI);
      const off=mix(rear?.091:.105,rear?.058:.053,v);
      return [u*x,y+mix(crown(t)+.008,.042,v)*q+.014*bow*q+d*.74,t+s*(q*(off+.021*bow)+d*.74)];
    };
    if(open){
      for(const side of signs){
        // Interior pillar lining joins the windscreen gasket to the door
        // frame. Keep the two baked exterior seals visible at the edges.
        patch(trim,0x41444b,5,14,(u,v)=>{
          const a=shield(side*.915,v,-.014),b=edge(rear?.962:.039,v);
          return [mix(a[0],side*(b[0]-.015),u)-side*.021*sin(PI*u),
            mix(a[1]-.006,b[1]-.014,u),mix(a[2],b[2],u)-s*.008];
        });
        rect(paint,WHITE,shield,side*.954,0,side,1,.003,2,12);
        rect(trim,0x192129,shield,side*.920,.013,side*.958,.966,.007,2,12);
      }
      if(!rear)rect(trim,0x202530,shield,-.986,-.113,.986,.052,-.015,23,3);
      for(const [a,b] of [[-.006,.03],[.956,1.]])
        rect(paint,WHITE,shield,-1,a,1,b,.001,26,1);
      for(const [a,b] of [[.016,.071],[.91,.96]])
        rect(trim,0x11151e,shield,-.962,a,.962,b,.005,26,1);
      rect(glass,rear?0x3a5369:0x99b9c9,shield,-.924,.063,.924,.918,.009,26,12);
    }else{
      rect(paint,WHITE,shield,-1,0,1,1,0,16,10);
      rect(trim,0x101319,shield,-.962,.011,.962,.952,.007,18,10);
      rect(glass,0x122431,shield,-.921,.066,.921,.915,.013,18,10);
    }
    if(rear) {
      // Rear screen heating traces and parcel-shelf brake repeater.
      for(let i=0;i<8;i++) {
        const v=.155+.082*i;
        stripe(trim,0x293340,shield,-.912,v,.912,v,.004,.0145,16);
      }
      rect(trim,RUBBER,shield,-.218,.031,.218,.120,.016,6);
      rect(stops,0x71000c,shield,-.175,.041,.175,.094,.018,6);
    } else if(!open) {
      wire(trim,0x12161a,shield,[-.54,.023,-.396,.078,.152,.117],.007,.019);
      wire(trim,0x0e1114,shield,[-.133,.101,.161,.112,.505,.111],.010,.020);
      wire(trim,0x12161a,shield,[.086,.027,.325,.094,.575,.114],.007,.019);
      wire(trim,0x0e1114,shield,[.343,.107,.590,.119,.875,.145],.010,.020);
    }
  }
  // Slim antenna above the rear of the roof.
  const a=top(0,.847);
  bulb(trim,RUBBER,...a,.025,.023,.041,8,4);
  rod(trim,RUBBER,a,[0,a[1]+.137,a[2]+.216],.0045,5);
}

// Compact single-stroke outlines keep the plates crisp without font or image downloads.
const glyphs = {
  'A':[[0,0,.40,1,.60,1,1,0],[.17,.40,.83,.40]],
  '0':[[.25,0,0,.11,0,.88,.25,1,.75,1,1,.88,1,.11,.75,0,.25,0]],
  '8':[[.25,.515,0,.61,0,.89,.24,1,.76,1,1,.89,1,.61,.75,.515,.25,.515,0,.405,0,.11,.24,0,.76,0,1,.11,1,.405,.75,.515]],
  'K':[[0,0,0,1],[0,.43,1,1],[.37,.64,1,0]],
  'M':[[0,0,0,1,.5,.38,1,1,1,0]],
  'P':[[0,0,0,1,.75,1,1,.83,1,.62,.75,.48,0,.48]],
  'R':[[0,0,0,1,.75,1,1,.83,1,.64,.78,.50,0,.50],[.46,.50,1,0]],
  'I':[[.5,0,.5,1]],
  'O':[[.26,0,0,.16,0,.82,.26,1,.74,1,1,.82,1,.16,.74,0,.26,0]],
  'U':[[0,1,0,.23,.27,0,.73,0,1,.23,1,1]],
  'S':[[1,.90,.76,1,.24,1,0,.87,0,.62,.22,.52,.78,.48,1,.36,1,.14,.75,0,.23,0,0,.13]],
  'L':[[0,1,0,0,1,0]],
  'D':[[0,0,0,1,.60,1,1,.79,1,.19,.60,0,0,0]]
};
function letter(b,c,f,g,x,y,w,h,t,d) {
  for(let l of glyphs[g]) loop(b,c,f,l.map((a,i)=>i%2?y+a*h:x+a*w),t,d);
}

function plate({trim,number},s) {
  const y=s===1?.718:.472,z=s===1?2.135:2.182;
  const f=(u,v,d)=>[s*u,y+v,s*(z+d)];
  const black=0x090b0f;
  box(trim,0x15181c,0,y,s*(z-.016),.55,.139,.032);
  rect(trim,0xe4e6e1,f,-.261,-.057,.261,.057,.001);
  rect(trim,black,f,-.258,-.054,.258,.054,.0018);
  rect(number,0xf5f6ef,f,-.254,-.050,.254,.050,.0023);
  rect(trim,black,f,.123,-.053,.126,.053,.0031);
  for(let h of signs) oval(trim,0x585a59,f,.243*h,0,.004,.004,.004,0,8);
  const mark=(g,x,w,h)=>letter(trim,black,f,g,x,-.036,w,h,.0084,.0042);
  mark('A',-.227,.035,.057);
  mark('0',-.176,.042,.076);
  mark('0',-.115,.042,.076);
  mark('8',-.054,.042,.076);
  mark('K',.009,.038,.057);
  mark('M',.065,.038,.057);
  letter(trim,black,f,'0',.149,-.009,.031,.051,.007,.0042);
  letter(trim,black,f,'8',.200,-.009,.031,.051,.007,.0042);
  for(let i=0;i<3;i++)letter(trim,black,f,'RUS'[i],.138+i*.018,-.040,.012,.017,.0028,.0042);
  rect(trim,black,f,.201,-.043,.238,-.018,.0037);
  for(let i=0;i<3;i++) rect(trim,[0xc92324,0x0842a0,WHITE][i],f,.202,-.042+.0075*i,.237,-.0345+.0075*i,.0042);
}
function badge({metal,trim},s,y,z) {
  const f=(u,v,d)=>[s*u,y+v,s*(z+d)];
  oval(trim,0x101419,f,0,0,.081,.039,.001,0,24);
  oval(metal,0xd7e3ed,f,0,0,.078,.036,.003,.84,24);
  loop(metal,0xdae2ee,f,[-.048,-.008,-.020,-.022,.025,-.015,.045,-.002,.018,-.008,-.048,-.008],.006,.005);
  loop(metal,0xc0cbd9,f,[-.020,-.008,-.016,.005,-.001,.013,.012,.029,.009,-.007],.005,.005);
  loop(metal,0xc0cbd9,f,[.009,.003,.021,.005,.03,.015,.022,.021,.013,.021],.004,.005);
}

function rearDetails(b) {
  const {paint,trim,metal,lenses,stops}=b;
  const e=endMap(1,1);
  // Number plate opening and the rounded lip below the boot lock.
  const recess=(u,v,d)=>e(u*(.348+.066*v),.598+.233*v,d);
  rect(trim,0x4c5051,recess,-1,0,1,1,.004,14,4);
  rect(paint,0xcacdd0,recess,-.981,.035,.981,.965,.006,14,4);
  rect(trim,0x25272a,e,-.378,.795,.378,.821,.009,14);
  patch(paint,WHITE,14,2,(u,v)=>e((u-.5)*.883,.812+v*.049,.008+.028*(1-v)));
  stripe(metal,SILVER,e,-.411,.818,.411,.818,.010,.038,14);
  badge(b,1,.920,2.112);
  plate(b,1);
  for(const s of signs) {
    const f=endMap(s,1);
    // Boot shut line and small badges either side of the recess.
    loop(trim,0x272c32,f,[0,.584,.418,.584,.558,.59,.62,.62,.663,.869,.673,.974],.006,.005,3);
    stripe(trim,0x272c32,f,.673,.973,.673,.986,.006,.007);
    const word=s===1?'PRIORA':'LADA';
    const letters=(u,v,d)=>e((u+s*.523),.704+v,d);
    for(let i=0;i<word.length;i++) {
      const t=(i-word.length*.5)*.034+.003;
      letter(trim,0x353942,letters,word[i],t,-.002,.025,.028,.007,.010);
      letter(metal,0xf0f0ef,letters,word[i],t,.001,.025,.028,.004,.012);
    }
    const lens=(u,v,d=0)=>{
      const corner = max(0,1-v*5)**2+max(0,(v-.77)/.23)**2;
      const lo=.632+.037*v+.03*corner;
      const hi=1.095+.072*v-.045*corner;
      const y=mix(.602+.01*u,.904+.055*sin(u*2.7)+.012*u,v);
      return f(mix(lo,hi,u),y,d+.012*sin(PI*u)*sin(PI*v));
    };
    rect(trim,0x25171a,lens,0,0,1,1,.007,18,8);
    rect(lenses,0x81091a,lens,.015,.020,.989,.984,.014,18,8);
    rect(stops,0xbd0317,lens,.065,.527,.969,.914,.021,16,5);
    rect(lenses,0x9c0617,lens,.068,.071,.96,.223,.022,16,3);
    rect(metal,0xdedede,lens,.056,.278,.953,.477,.022,16,2);
    rect(metal,0xffb665,lens,.619,.281,.949,.468,.026,8,2);
    rect(trim,0x531926,lens,.062,.243,.956,.263,.026,16);
    for(let i=0;i<3;i++) {
      const y=.302+i*.052;
      rect(trim,0x787579,lens,.071,y,.947,y+.008,.029,16);
    }
    for(let i=0;i<4;i++) {
      const y=.574+i*.084;
      rect(lenses,0x900014,lens,.060,y,.961,y+.013,.028,16);
    }
    for(let i=0;i<8;i++) {
      const u=.104+i*.108;
      rect(stops,0xea171b,lens,u,.591,u+.040,.876,.030,2,3);
    }
    rect(metal,0xe39191,lens,.082,.921,.749,.94,.023,12);
    rect(lenses,0xb7020e,f,.766,.320,.950,.356,.009,6);
    rect(stops,0xd60b0b,f,.793,.330,.927,.347,.013,6);
  }
  // Body-colour rub strip and the charcoal-coloured lower valance.
  patch(paint,WHITE,36,3,(u,v)=>e((2*u-1)*.988,.422+.076*v,[.002,.019,.019,.002][Math.round(v*3)]));
  rect(trim,0x181b1e,e,-.887,.251,.887,.288,.009,34,2);
}

function frontDetails(b) {
  const {trim,metal,lenses,head}=b;
  const front=endMap(1,-1);
  const grill=(u,v,d)=>front(u*(.342+.136*v),.519+.197*v-.013*(1-u*u),d);
  rect(trim,RUBBER,grill,-1,0,1,1,.008,20,5);
  for(let i=0;i<4;i++) {
    const y=.08+i*.195;
    rect(trim,0x34383d,grill,-.964,y,.964,y+.042,.011,18);
    rect(metal,0x71777d,grill,-.964,y+.037,.964,y+.045,.013,18);
  }
  for(let s of signs) {
    stripe(metal,0xc0c7ca,grill,s*.99,.02,s*.99,.894,.021,.014,8);
  }
  rect(metal,0xd4dce1,grill,-1,.851,1,.988,.015,18);
  rect(metal,0x8d959a,grill,-.99,.016,.99,.063,.016,16);
  badge(b,-1,.626,2.149);
  plate(b,-1);
  const lower=(u,v,d)=>front(u*(.514-.095*v),.225+.155*v,d);
  rect(trim,0x14191c,lower,-1,0,1,1,.006,16,4);
  for(let i=0;i<4;i++) rect(trim,0x36393e,lower,-1,.11+i*.224,1,.168+i*.224,.010,16);
  rect(trim,0x25282c,front,-.903,.165,.903,.190,.007,30);
  for(const s of signs) {
    const f=endMap(s,-1);
    const fog=(u,v,d)=>f(mix(.606-.033*v,.938+.034*v,u),.242+v*(.126+.018*u),d);
    rect(trim,0x21242a,fog,0,0,1,1,.008,10,3);
    oval(metal,SILVER,fog,.570,.495,.204,.38,.015,.80,16);
    oval(metal,0x687381,fog,.570,.495,.172,.31,.016,0,16);
    oval(head,0xc0cddb,fog,.570,.495,.109,.21,.019,0,16);
    oval(head,0xf5f9fc,fog,.540,.551,.059,.10,.021,0,12);
    const lens=(u,v,d)=>{
      const corner=max(0,1-5*v)**2+max(0,(v-.77)/.23)**2;
      const lo=.39+.103*v+.016*corner;
      const hi=1.105+.101*v-.112*(1-v)**3-.056*corner;
      const y=mix(.554+.019*u+.054*u**4,.693+.034*u+.037*u**3,v);
      return f(mix(lo,hi,u),y,d+.014*sin(PI*u)*sin(PI*v));
    };
    rect(trim,0x171f26,lens,0,0,1,1,.008,20,7);
    rect(metal,0xb4bfcd,lens,.024,.044,.978,.942,.014,20,7);
    rect(trim,0x525d67,lens,.052,.096,.921,.824,.021,19,6);
    for(let i=0;i<2;i++) {
      const x=i?.529:.219,w=i?.155:.120;
      const fDisc=(u,v,d)=>lens(u+.149*(.49-v),v,d);
      oval(metal,0xe6ecf1,fDisc,x,.468,w,.372,.03,.77,20);
      oval(metal,0x465564,fDisc,x,.468,w*.76,.286,.031,.58,20);
      oval(head,0xc7d7e8,fDisc,x,.468,w*.553,.214,.032,0,16);
      oval(metal,0x5d6e7c,fDisc,x,.529,w*.426,.148,.033,0,16);
      oval(head,WHITE,fDisc,x-.008,.485,w*.248,.097,.034,0,12);
      oval(head,WHITE,fDisc,x-.048,.316,w*.101,.039,.037,0,8);
    }
    rect(metal,0x74818e,lens,.033,.122,.708,.181,.036,10);
    rect(head,0xe4f0f4,lens,.05,.175,.660,.196,.037,10);
    rect(lenses,0xfba753,lens,.755,.212,.903,.733,.029,5,4);
    for(let i=0;i<4;i++) {
      const v=.240+i*.123;
      rect(metal,0xdecd9e,lens,.737,v,.946,v+.032,.031,5);
    }
    rect(head,0xdce9ee,lens,.055,.835,.907,.902,.032,18);
  }
}

function wheel() {
  const b=pack(finish(null,0x15181b,32));
  const spin=(u,r,x)=>[x,r*cos(u*TAU),r*sin(u*TAU)];
  const ring=(x0,r0,x1,r1,c,n=32)=>patch(b,c,n,1,(u,v)=>spin(u,mix(r0,r1,v),mix(x0,x1,v)));
  const tire=[
    [-.084,.178],[-.094,.216],[-.098,.246],[-.093,.272],[-.078,.292],[-.061,.297],
    [.061,.297],[.078,.292],[.093,.272],[.098,.246],[.094,.216],[.084,.178]
  ];
  for(let i=1;i<tire.length;i++) ring(...tire[i-1],...tire[i],i===6?0x171b1f:0x15171b);
  ring(.094,.265,.096,.261,0x272b2f);
  ring(.094,.225,.093,.216,0x25292e);
  ring(.092,.205,.090,.191,0x0e1013);
  ring(-.072,0,-.072,.191,0x11151a);
  ring(.070,.188,.064,.125,0x212933);
  ring(.068,.137,.068,.011,0x69717b);
  ring(.070,.109,.070,.117,0x555d68);
  ring(.066,.191,.087,.194,0x6a6e73);
  ring(.087,.194,.091,.186,0xe5e8e8);
  ring(.091,.186,.084,.173,0xb0b9c9);
  ring(.084,.173,.060,.16,0x495160);
  ring(.094,0,.094,.051,0x909aa6,16);
  ring(.097,.024,.097,.014,0xd1d6df,16);
  ring(.097,0,.097,.014,0x273446,16);
  for(let i=0;i<5;i++) {
    for(let s of signs) {
      const spoke=(u,v,d)=>{
        const a=i/5+s*(.021+.025*v),r=.037+.143*v;
        return spin(a+u*(.039-.027*v),r,.096-.008*v+d);
      };
      rect(b,0x4d5866,spoke,-1.15,0,1.15,1,-.005,1,2);
      rect(b,0xc0c7d0,spoke,-.76,0,.76,1,0,1,2);
      rect(b,0xf0f0ef,spoke,-1,0,-.76,1,-.002,1,2);
    }
  }
  for(let i=0;i<4;i++) {
    const [x,y,z]=spin(.125+.25*i,.034,.098);
    oval(b,0x202838,(u,v,d)=>[x+d,y+u,z+v],0,0,.0063,.0063,.001,0,6);
  }
  return solid(b,'Литой диск и шина');
}

function shadowPad() {
  const size=64, data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const u=abs(2*((i%size)+.5)/size-1), v=abs(2*(Math.floor(i/size)+.5)/size-1);
    const fade=sat((1-u)/.49)*sat((1-v)/.34);
    const contact=sat((.14-abs(u-.596))/.12)*sat((.114-abs(v-.491))/.112);
    data[4*i+3]=min(255,Math.round(155*fade+170*contact));
  }
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);
  map.needsUpdate=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearFilter;
  const mesh = new T.Mesh(new T.PlaneGeometry(2.40,5.04),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  }));
  mesh.name='Контактная тень';
  mesh.rotation.x=-PI/2;
  mesh.position.y=.018;
  return mesh;
}

// A small local halo on the light lenses. The scene handles road illumination.
function lamps() {
  const b=pack(new T.MeshBasicMaterial({
    side:T.FrontSide, vertexColors:true, depthWrite:false,
    transparent:true,blending:T.AdditiveBlending
  }));
  const uv=[];
  for (const dir of signs) for (const side of signs) {
    const tail=dir>0;
    patch(b,WHITE,1,1,(u,v)=>{
      uv.push(u,v);
      const w=side*dir*(u-.5);
      return [side*((tail?.665:.553)+.594*w),(tail?.84:.639)+.382*(v-.5),
        dir*((tail?2.085:2.133)-(tail?.276:.205)*w)];
    });
  }
  const n=48, data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
    const r=Math.hypot(x,y);
    const h=sat(1-r)**2*.56 + sat(1-r)**4*.3 + sat(1-abs(x))**2*sat(1-abs(14*y))*.14;
    data[4*i]=data[4*i+1]=data[4*i+2]=255;
    data[4*i+3]=Math.round(255*h);
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  b.mat.map=tex;
  const mesh=solid(b,'Свечение фонарей',false);
  mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  mesh.receiveShadow=false;
  const colors=mesh.geometry.attributes.color;
  let state=-1;
  function update(brake,lights) {
    const id=(brake?2:0)+(lights?1:0);
    if(id===state) return;
    state=id;
    mesh.visible=!!id;
    for(let i=0;i<8;i++){
      const f=lights?.70:0,r=brake?.56:lights?.31:0;
      colors.setXYZ(i,f,f*.88,f*.63);
      colors.setXYZ(i+8,r,r*.038,r*.012);
    }
    colors.needsUpdate=true;
  }
  return {mesh,update};
}

export function makeCar(color=0xf5f2e9, open=false) {
  const car = new T.Group();
  car.name='Приора · А008КМ 08';
  const b={
    paint:pack(finish('paint',0x444440,82)),
    metal:pack(finish('metal',0x777777,52)),
    trim:pack(finish(null,0x080808,22)),
    glass:pack(finish('glass',0x444444,96)),
    lenses:pack(finish(null,0x555555,76)),
    stops:pack(finish(null,0x595353,60)),
    head:pack(finish(null,0x7d7e81,60)),
    number:pack(finish(null,0x0b0b0b,10))
  };
  coachwork(b,open);
  cabin(b,open);
  rearDetails(b);
  frontDetails(b);
  for(const [key,p] of Object.entries(b)) car.add(solid(p,key,key==='paint'||key==='trim'));
  const tire=wheel(), rolling=[];
  for(const z of axles) for(const side of signs) {
    const m=tire.clone();
    m.position.set(side*.723,.297,z);
    m.scale.x=side;
    m.rotation.order='YXZ';
    rolling.push(m);
    car.add(m);
  }
  const halo=lamps();
  car.add(shadowPad(),halo.mesh);
  const body=b.paint.mat, stops=b.stops.mat, head=b.head.mat, number=b.number.mat;
  car.userData.paint = color => { body.color.set(color); };
  car.userData.drive = (spin=0,steer=0,brake=false,lights=false)=>{
    for(let i=0;i<rolling.length;i++){
      rolling[i].rotation.set(-spin,i<2?steer:0,0,'YXZ');
    }
    stops.emissive.setHex(brake?0xff351f:lights?0x940305:0x270306);
    head.emissive.setHex(lights?0xfff2d4:0x202327);
    halo.update(brake,lights);
    number.emissive.setHex(lights?0x665c42:0x0c0c0c);
  };
  car.userData.paint(color);
  car.userData.drive();
  return car;
}
