"""Build the street furniture and vehicles used by Elista 08.
Run as a Blender script. It only creates and removes its own temporary data.
Axes in this file: Blender right, forward, up. One metre per unit.
"""
from pathlib import Path
import math, json, bpy
from mathutils import Vector

def build_elista(target):
    target = Path(target)
    target.mkdir(parents=True, exist_ok=True)
    steel, ink, rubber, chrome, trim = '425364','172635','202329','c0c6c6','7993a1'
    cream, brass, warm, aqua, green = 'f7edd6','b99349','c67b43','2f6165','008d3a'
    glass, sky, light, red, yellow = '355169','62829a','fff1c1','e84233','ffd35a'
    leaves, pale = '44773e','92b551'
    parts, objects, meshes, materials = {}, [], [], {}
    scene = bpy.data.scenes.new('Элиста 08 · улицы')
    def mat(col):
        if col not in materials:
            m = bpy.data.materials.new('E08_' + col)
            rgb = [int(col[i:i+2],16)/255 for i in [0,2,4]]
            rgba = [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]+[1.0]
            m.diffuse_color = rgba
            if not m.use_nodes:
                m.use_nodes = True
            node = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            node.inputs['Base Color'].default_value = rgba
            node.inputs['Roughness'].default_value = .23 if col in (glass,sky,chrome) else .71
            if col in (steel,chrome,brass):
                node.inputs['Metallic'].default_value = .64
            materials[col] = m
        return materials[col]
    def make(name,x,y):
        nonlocal verts, faces, colors, key, offset
        verts, faces, colors = [], [], []
        key = name
        offset = (x,y,0)
    def face(c,*points):
        start=len(verts)
        verts.extend(points)
        faces.append(tuple(range(start,len(verts))))
        colors.append(c)
    def box(c,x,y,z,w,d,h,tilt=0,turn=0):
        s,t=math.sin(tilt),math.cos(tilt)
        u,v=math.sin(turn),math.cos(turn)
        vs=[]
        for a,b,k in ((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)):
            ax=a*w/2
            ay=b*d*t/2-k*h*s/2
            vs.append((x+ax*v-ay*u,y+ax*u+ay*v,z+b*d*s/2+k*h*t/2))
        for f in ((0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)):
            face(c,*(vs[i] for i in f))
    def bar(c,a,b,r,R=None,n=9):
        aa,bb=Vector(a),Vector(b)
        N=(bb-aa).normalized()
        U=N.orthogonal().normalized()
        V=N.cross(U)
        ring=[U*math.cos(i*math.tau/n)+V*math.sin(i*math.tau/n) for i in range(n)]
        p=[tuple(aa+v*r) for v in ring]
        q=[tuple(bb+v*(R if R is not None else r)) for v in ring]
        for j in range(n):
            face(c,p[j-1],p[j],q[j],q[j-1])
        face(c,*reversed(p))
        face(c,*q)
    def pole(c,x,y,z,r,h,R=None,n=9):
        bar(c,(x,y,z),(x,y,z+h),r,R,n)
    def plant(x,y,h):
        pole('7e4f35',x,y,0,.19,h*.37,.27,8)
        pole('bb7c51',x,y,h*.36,.285,.065,.285,8)
        pole('443633',x,y,h*.36,.235,.08)
        for k in range(9):
            a=math.tau*k/9
            p=(x+math.sin(a)*.26,y+math.cos(a)*.26,h*(.78+.14*math.sin(a*5)))
            bar([leaves,pale,'639045'][k%3],(x,y,h*.39),p,.136,.015,5)
        pole('6c963e',x,y,h*.51,.19,h*.63,.023,6)
    def done():
        mesh=bpy.data.meshes.new(key + ' mesh')
        meshes.append(mesh)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        assert not mesh.validate(), key
        slots=list(dict.fromkeys(colors))
        for s in slots:
            mesh.materials.append(mat(s))
        for i,p in enumerate(mesh.polygons):
            p.material_index=slots.index(colors[i])
        obj=bpy.data.objects.new(key,mesh)
        objects.append(obj)
        scene.collection.objects.link(obj)
        obj.location=offset
        mesh.calc_loop_triangles()
        parts[key]={'v':[[round(t,5) for t in (p.co.x,p.co.z,-p.co.y)] for p in mesh.vertices],
                    'i':[i for tri in mesh.loop_triangles for i in tri.vertices],
                    'c':[int(c,16) for c,f in zip(colors,faces) for _ in f]}
    verts,faces,colors,key,offset=[],[],[],None,None
    try:
        # Shop windows and an awning. The game places the name on the fascia.
        for index,(accent,wall) in enumerate([(aqua,'dfc8a9'),('942536','ae7a55'),('2c3941','cab894')]):
            make('cafe'+str(index),(index-1)*8,0)
            box(wall,0,.05,1.67,6.45,.29,3.8)
            box(steel,0,-.52,.025,6.66,1.2,.19)
            box('c8b7a0',0,-.73,.14,6.45,1.02,.08)
            for x,w in [(-1.85,2.1),(0,1.26),(1.85,2.1)]:
                box(ink,x,-.145,1.41,w+.135,.195,2.63)
                box(glass,x,-.256,1.38,w,.04,2.39)
                box(sky,x,-.281,2.32,w,.02,.43)
                box(steel,x,-.302,2.08,w,.047,.061)
                if x:
                    box(brass,x,-.308,1.39,.049,.03,2.36)
                    box(cream,x,-.29,.34,w,.16,.29)
                    box(warm,x,-.41,.84,w,.255,.079)
                    for dx in [-.58,0,.58]:
                        pole('e7d4b8',x+dx,-.441,.88,.066,.19,.076)
                        pole(leaves,x+dx,-.441,1.04,.123,.22,.022,6)
                    for dx in [-.53,.53]:
                        pole(brass,x+dx,-.413,1.82,.012,.25)
                        pole(light,x+dx,-.413,1.73,.11,.118,.053)
                else:
                    box(cream,.43,-.34,1.28,.05,.077,.49)
                    box(chrome,0,-.32,.314,w,.069,.23)
                    box(light,-.23,-.33,1.71,.42,.02,.25)
                    for k in range(3):
                        box(aqua,-.23,-.349,1.76-.05*k,.32-k*.034,.012,.021)
            for x in [-3.11,3.11]:
                box(accent,x,-.19,1.61,.24,.317,2.99)
                box(brass,x,-.373,1.61,.062,.025,2.99)
                plant(x*.84,-.832,.98)
            box(accent,0,-.256,3.203,6.63,.65,.747)
            for h in (2.863,3.56):
                box(brass,0,-.586,h,6.7,.074,.054)
            for j in range(19):
                x=(j-9)*.34
                c=accent if (j%2 or index==2) else cream
                box(c,x,-.85,2.615,.342,1.2,.068,.299)
                box(c,x,-1.414,2.392,.341,.068,.157)
            for x in [-2.9,-1.15,1.15,2.9]:
                bar(ink,(x,-.3,1.93),(x,-1.26,2.43),.022,n=6)
            done()
        make('entrance',-8,5.6)
        box('b5a997',0,-.12,1.46,2.75,.43,3.46)
        for j in range(3):
            box('9c9990',0,-.73-j*.272,.19-j*.118,2.84,.951,.235)
        box(ink,-.22,-.358,1.55,1.47,.15,2.48)
        box(aqua,-.22,-.461,1.5,1.33,.08,2.26)
        box(sky,-.22,-.52,2.32,1.15,.036,.44)
        box(steel,.146,-.513,1.48,.036,.055,2.17)
        box(chrome,.055,-.573,1.37,.047,.071,.32)
        box(ink,.699,-.447,1.545,.19,.16,.38)
        for n in range(3):
            box(chrome,.7,-.537,1.45+n*.059,.137,.05,.021)
        box(steel,0,-.856,2.99,3.07,1.737,.17)
        box(cream,0,-.877,3.09,3.12,1.79,.084)
        box(light,0,-1.14,2.88,.5,.195,.057)
        for x in [-1.26,1.26]:
            for y in [-.63,-1.63]:
                pole(steel,x,y,.08,.033,.96)
            bar(steel,(x,-.55,1.12),(x,-1.72,.996),.047)
        done()
        make('racks',-2,5.6)
        box(steel,0,0,.066,3.03,1,.115)
        for i in range(5):
            x=(i-2)*.61
            for y in [-.37,.37]:
                pole(chrome,x,y,.1,.036,.65)
            bar(chrome,(x,-.37,.75),(x,.37,.75),.035)
        for x in [-1.4,1.4]:
            pole(steel,x,.56,0,.042,2.75)
        box(green,0,.56,2.441,3.24,.146,.708)
        box('87d563',0,.56,2.847,3.38,.363,.092)
        done()
        make('kiosk',3,5.6)
        box(ink,0,0,.86,1.018,.698,1.74)
        box(green,0,0,1.59,1.07,.728,.272)
        for x in [-.24,.24]:
            for j in range(4):
                z=.25+j*.332
                box('137141',x,-.37,z,.437,.066,.308)
                box(cream,x+.144,-.406,z,.084,.013,.028)
        box('a1ec79',0,0,1.779,1.23,.9,.09)
        done()
        make('busstop',9,5.6)
        box('b0aba0',0,0,-.03,5.34,1.875,.27)
        for x in [-2.32,2.32]:
            for y in [-.638,.638]:
                box(steel,x,y,1.36,.108,.108,2.72)
            box('678999',x,0,1.47,.045,1.24,2.29)
            for z in [1.01,1.17]:
                box(yellow,x,0,z,.07,1.25,.071)
        box('678999',0,.63,1.43,4.63,.066,2.29)
        for x in [-1.12,1.12]:
            box(steel,x,.64,1.36,.1,.12,2.72)
        for z in [1.01,1.17]:
            box(yellow,0,.63,z,4.617,.089,.073)
        for x in [-.8,.8]:
            box(ink,x,.115,.35,.125,.51,.51)
        for j in range(4):
            box(warm,0,.096+(j-1.5)*.136,.627,2.97,.115,.071)
        box(cream,1.773,.53,1.638,.78,.073,1.34)
        for i in range(11):
            box(steel,1.773,.49,2.16-i*.102,.648,.024,.021)
        box(steel,0,0,2.763,5.34,1.963,.139,.054)
        box('2c5e87',0,-.892,2.574,5.253,.143,.31)
        done()

        # A compact hatchback, a saloon, a small passenger bus and a crossover.
        for i,(l,w,h,body) in enumerate([(3.86,1.66,1.47,'8d2734'),(4.5,1.788,1.452,'e7e2d6'),
                                        (6.6,2.24,2.83,'f6c151'),(4.78,1.967,1.785,'4a5e79'),
                                        (4.39,1.744,1.424,'e5e9e9'),(4.47,1.79,1.51,'447265')]):
            make('traffic'+str(i),-9+6*i,13)
            bus=i==2
            r=.401 if bus else .334
            hood=1.19 if bus else h*.603
            base=.26 if bus else .215
            half=l*.5
            back=-half+(.13 if bus else .31 if i!=1 else .982)
            front=half-(.38 if bus else .947 if i==0 else 1.18)
            # Nested eight-sided sections allow a curved shoulder and a sloped windshield.
            def cross(y0,y1,W,z,f):
                return [(-W/2+f,y0,z),(W/2-f,y0,z),(W/2,y0+f,z),(W/2,y1-f,z),
                        (W/2-f,y1,z),(-W/2+f,y1,z),(-W/2,y1-f,z),(-W/2,y0+f,z)]
            rows=[cross(-half+.071,half-.1,w-.07,base,.12),
                  cross(-half,half,w,base+.223,.148),
                  cross(-half+.04,half-.046,w-.011,hood-.074,.132),
                  cross(back,front,w-.09,hood,.086),
                  cross(back+(.076 if bus else .283),front-(.316 if bus else .591),w-(.12 if bus else .386),h-.118,.105),
                  cross(back+(.113 if bus else .39),front-(.392 if bus else .71),w-(.172 if bus else .436),h,.158)]
            face(rubber,*reversed(rows[0]))
            for k,(a,b) in enumerate(zip(rows,rows[1:])):
                for j in range(8):
                    c=([glass,steel,sky,steel,glass,steel,sky,steel][j] if k==3 else (trim if k==0 else body))
                    face(c,a[j],a[(j+1)%8],b[(j+1)%8],b[j])
            face(body,*rows[-1])
            for side in (-1,1):
                for f in ([.16,.33,.5,.67,.84] if bus else [.46]):
                    a,b=rows[3],rows[4]
                    def along(row,frac):
                        pos=Vector(row[2]).lerp(Vector(row[3]),frac)
                        pos.x=side*(pos.x+.006)
                        return tuple(pos)
                    face(ink,along(a,f-.02),along(a,f+.02),along(b,f+.02),along(b,f-.02))
                box(ink,side*(w*.5+.072),front-.34,hood+.021,.182,.106,.088)
                box(body,side*(w*.5+.141),front-.341,hood+.091,.207,.142,.139)
                for end in (-1,1):
                    y=end*half
                    box(red if end<0 else light,side*w*.334,y,hood-.192,.35,.135,.157)
                    box('ff9339',side*w*.429,y,hood-.199,.054,.15,.117)
                    box(ink,side*w*.504,end*.461,hood-.177,.034,.187,.041)
                    a=half*.628*end
                    bar(rubber,(side*(w/2-.186),a,r),(side*(w/2+.033),a,r),r,n=14)
                    bar(chrome,(side*(w/2+.031),a,r),(side*(w/2+.052),a,r),r*.62,n=14)
                    bar(steel,(side*(w/2+.05),a,r),(side*(w/2+.064),a,r),r*.439,n=10)
                    bar(chrome,(side*(w/2+.061),a,r),(side*(w/2+.073),a,r),r*.24,n=10)
                box(ink,side*w*.494,0,.395,.035,l-.4,.068)
                if bus:
                    box(cream,side*w*.497,0,1.36,.036,l-.35,.142)
                    for y in [-.477,1.38]:
                        box(ink,side*w*.501,y,1.43,.04,.68,2.12)
                        box(glass,side*w*.516,y,1.58,.034,.506,1.62)
            box(ink,0,half-.025,hood-.227,w*.432,.116,.248)
            for s in (-1,1):
                box(cream,0,s*(half+.037),hood-.378,.511,.047,.138)
                for j in range(6):
                    box(ink,.061*j-.169,s*(half+.064),hood-.377,.033,.01,.063)
            if i==4:
                # A municipal-style taxi with a roof light and staggered checks.
                box(yellow,0,.08,h+.093,.61,.233,.181)
                for side in (-1,1):
                    box(yellow,side*w*.499,0,.654,.034,l-.5,.223)
                    for j in range(10):
                        box(ink,side*(w*.5+.023),.104*j-.586,.604+(j%2)*.103,.024,.104,.104)
                for j in range(5):
                    box(ink,(j-2)*.078,.201,h+.065+(j%2)*.049,.055,.021,.051)
            if bus:
                box(cream,0,0,h+.062,1.441,1.18,.164)
                box(ink,0,half-.74,h-.231,1.388,.108,.27)
                box(yellow,0,half-.67,h-.231,1.063,.041,.067)
            done()
        make('seat',-6,20)
        for side in (-.81,.81):
            box(ink,side,0,.258,.092,.51,.432)
            box(ink,side,0,.089,.161,.617,.131)
            box(ink,side,.261,.681,.083,.086,.687,-.14)
            bar(ink,(side,.241,.668),(side,-.242,.653),.038,n=6)
            bar(ink,(side,-.21,.44),(side,-.222,.65),.027,n=6)
        for j in range(4):
            box(['a35229',warm,'a95b2a',warm][j],0,.125*j-.202,.486,1.957,.109,.066)
        for j in range(3):
            box(warm,0,.219+j*.018,.624+j*.135,1.954,.067,.111,-.14)
        pole(ink,1.58,0,.05,.22,.728,.25)
        pole(brass,1.58,0,.726,.27,.078)
        pole(ink,1.58,0,.793,.226,.025)
        for j in range(9):
            a=math.tau*j/9
            box('825537',1.58+.237*math.cos(a),.237*math.sin(a),.407,.041,.092,.563,turn=a)
        done()

        make('playground',1,21)
        blue='2279ac'
        for x in (-.76,.76):
            for y in (-.69,.69):
                pole(blue,x,y,0,.067,2.895)
                pole(yellow,x,y,2.88,.123,.21,.03)
        box(warm,0,0,1.349,1.612,1.434,.128)
        for side in (-1,1):
            box(red,0,side*.73,2.18,1.56,.083,.096)
            for k in range(-3,4):
                pole(yellow,k*.192,side*.73,1.39,.025,.79,n=6)
            box(blue,side*1.243,.671,1.705,1.05,.094,.1,turn=side*.09)
        for j in range(6):
            box(warm,-.846-(5-j)*.236,0,.207+j*.196,.253,.789,.07)
        for side in (-1,1):
            bar(blue,(-2.086,side*.43,.762),(-.744,side*.43,1.942),.047,n=6)
            bar(red,(-2.057,side*.43,.016),(-.744,side*.43,1.311),.058,n=6)
        def slide(x0,z0,x1,z1):
            for y,c in [(-.42,red),(0,yellow),(.42,red)]:
                w=.066 if y else .845
                h=.212 if y else .065
                d=.09 if y else 0
                face(c,(x0,y-w/2,z0+d),(x1,y-w/2,z1+d),(x1,y+w/2,z1+d),(x0,y+w/2,z0+d))
                if y:
                    bar(red,(x0,y,z0),(x1,y,z1),.1,n=7)
        slide(.76,1.398,1.138,1.375)
        slide(1.138,1.375,3.025,.341)
        slide(3.025,.341,3.588,.293)
        for x in [1.05,3.214]:
            pole(blue,x,0,0,.069,1.31 if x<2 else .3)
        for j in range(4):
            def corner(k):
                q=math.pi*(.25+.5*k)
                return (1.43*math.cos(q),1.38*math.sin(q),2.849)
            face([red,'b73a23'][j%2],corner(j),corner(j+1),(0,0,3.623))
        pole(yellow,0,0,3.586,.097,.238,.012)
        done()

        make('patio',8,20)
        pole(steel,0,0,0,.068,2.25)
        pole(steel,0,0,.07,.316,.065,.285)
        pole(warm,0,0,.788,.613,.086,n=12)
        for j in range(12):
            def umbrella(n,z,rad):
                a=math.tau*n/12
                return (math.sin(a)*rad,math.cos(a)*rad,z)
            c=aqua if j%2 else cream
            u,v=umbrella(j,2.004,1.477),umbrella(j+1,2.004,1.477)
            face(c,(0,0,2.553),v,u)
            face(c,u,v,umbrella(j+1,1.882,1.477),umbrella(j,1.882,1.477))
        pole(brass,0,0,2.497,.065,.203,.033)
        for s in (-1,1):
            for dx in (-.17,.17):
                for dy in (-.166,.166):
                    pole(ink,.978*s+dx,dy,.03,.021,.44,n=5)
            box(warm,.978*s,0,.469,.443,.449,.076)
            box(aqua,1.191*s,0,.669,.064,.437,.48)
            pole(cream,.298*s,0,.827,.07,.139)
        done()
        bpy.data.libraries.write(str(target/'Elista-street.blend'), {scene}, fake_user=True, compress=True)
        (target/'street.json').write_text(json.dumps(parts,separators=(',',':')),encoding='utf-8')
        print('Elista:', len(parts), 'objects,',sum(len(p['i'])//3 for p in parts.values()),'triangles')
    finally:
        # Never change the active scene, selection, screen, mode, or save path.
        bpy.data.scenes.remove(scene)
        for obj in objects:
            bpy.data.objects.remove(obj,do_unlink=True)
        for m in meshes:
            if not m.users:
                bpy.data.meshes.remove(m)
        for mat_item in materials.values():
            if not mat_item.users:
                bpy.data.materials.remove(mat_item)

if __name__ == '__main__':
    build_elista(Path(__file__).parent)
