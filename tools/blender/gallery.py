"""Create an editable Blender gallery from the actual Unity catalogue.

Run in a separate factory-startup background process. The input file is
read-only and all facade textures are packed into the resulting blend.
"""
from pathlib import Path
import math
import struct
import sys
import tempfile

import bpy
import mathutils as mu

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Run with --background --factory-startup in a new Blender process")

root = Path(__file__).resolve().parents[2]
target = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if target.suffix.lower() != ".blend":
    raise ValueError("An output .blend path is required")

civic = {
    "center88875714": "КалмГУ",
    "center1147703891": "Мэрия",
    "center958131774": "Угловая галерея",
    "center1324034556": "Ленина, 255 и 255А",
    "center20170924": "Правительство",
}
fleet = ["Хетчбэк", "Седан", "Маршрутка", "Кроссовер", "Такси", "Седан 2"]
couriers = {"walk": "Главный герой", "bag": "С сумкой", "bike": "На велосипеде",
            "post": "Курьер у стойки", "rider": "Велокурьер"}
select = set(civic) | set(couriers) | {"car", "entrance", "cafe0", "cafe1", "cafe2"}
select.update("traffic" + str(i) for i in range(6))
select.update("ped" + str(i) for i in range(1, 13))
parts, sheets = {}, {}
gamma = [(x/255/12.92 if x <= 10 else ((x/255+.055)/1.055)**2.4) for x in range(256)]

# Unity (east, up, north) to Blender with the cars facing the front view.
def vec(v):
    return mu.Vector((-v[0], -v[2], v[1]))

def quat(v):
    return mu.Quaternion((v[3], v[0], v[2], -v[1]))

def read(fmt):
    return struct.unpack("<" + fmt, src.read(struct.calcsize("<" + fmt)))

def n(fmt):
    return read(fmt)[0]

def string():
    return src.read(n("H")).decode("utf-8")

def pose():
    return vec(read("3f")), quat(read("4f"))

def part(include):
    style, tex, label = string(), string(), string()
    loc, rot = pose()
    x, y, z = read("3f")
    count, indices, mapped, animated = read("iiBB")
    stride = 19 + 8*mapped + 8*animated
    data = src.read(count*stride)
    vertices, uv, color, weights, normals, triangles, bones, clips = ([] for _ in range(8))
    if include:
        for i in range(count):
            at = stride*i
            vertices.append(vec(struct.unpack_from("<3f", data, at)))
            normals.append(vec(struct.unpack_from("<3b", data, at+12)).normalized())
            color.append(tuple(gamma[c] for c in data[at+15:at+18]) + (1.,))
            if mapped:
                uv.append(struct.unpack_from("<2f", data, at+19))
            if animated:
                k = at + stride - 8
                weights.append([(data[k+j], data[k+j+4]) for j in range(4) if data[k+j+4]])
    kind = "H" if count < 65536 else "I"
    idx = read(str(indices)+kind)
    if include:
        triangles = [(a, d, b) for a, b, d in zip(idx[::3], idx[1::3], idx[2::3])]
    if animated:
        for _ in range(n("B")):
            name, parent, bind = string(), n("B")-1, read("16f")
            p = mu.Matrix([bind[j:j+4] for j in range(0, 16, 4)]).transposed().inverted()
            bones.append((name, parent, vec(p.translation)))
        for _ in range(n("B")):
            frames, period = read("Bf")
            clips.append((period, [[pose() for _ in bones] for _ in range(frames)]))
    return dict(style=style, texture=tex, label=label, loc=loc, rot=rot, scale=(x,z,y),
                vertices=vertices, triangles=triangles, normals=normals, uv=uv, color=color,
                weights=weights, bones=bones, clips=clips)

with (root / "Unity/Assets/Resources/Models.bytes").open("rb") as src:
    assert n("i") == 803
    for _ in range(n("H")):
        name, count = string(), n("H")
        piece = [part(name in select) for j in range(count)]
        if name in select:
            parts[name] = piece
    images = set(p["texture"] for group in parts.values() for p in group if p["texture"])
    with tempfile.TemporaryDirectory(prefix="elista_atlas_") as folder:
        for _ in range(n("H")):
            name, data = string(), src.read(n("i"))
            if name in images:
                file = Path(folder)/(name+(".png" if data[0] == 137 else ".jpg"))
                file.write_bytes(data)
                pic = bpy.data.images.load(str(file))
                pic.pack()
                pic.filepath = "//Textures/" + file.name
                sheets[name] = pic
    assert not src.read(1)
assert set(parts) == select and images == set(sheets)

scene = bpy.context.scene
scene.name = "Элиста 08 · Модели"
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene.unit_settings.system = "METRIC"
scene.render.fps = 30
scene.frame_start, scene.frame_end = 1, 168
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.render.resolution_percentage = 100
scene.world.color = (.145, .18, .24)

def layer(title, parent=None):
    group = bpy.data.collections.new(title)
    (parent or scene.collection).children.link(group)
    return group

actors = layer("01 · Герой и Foodster")
crowd = layer("02 · Жители")
traffic = layer("03 · Транспорт")
houses = layer("04 · Архитектура")
stage = layer("05 · Камеры и свет")
cache = {}

def material(p):
    key = p["style"], p["texture"]
    if key in cache:
        return cache[key]
    style, tex = key
    m = bpy.data.materials.new(style+(" · "+tex if tex else ""))
    if not m.use_nodes:
        m.use_nodes = True
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    rgb = nodes.new("ShaderNodeVertexColor")
    rgb.layer_name = "Albedo"
    rgb.location = (-570, 190)
    out = rgb.outputs["Color"]
    if tex:
        bmp = nodes.new("ShaderNodeTexImage")
        bmp.image = sheets[tex]
        bmp.location = (-592, -23)
        tint = nodes.new("ShaderNodeMixRGB")
        tint.blend_type = "MULTIPLY"
        tint.inputs[0].default_value = 1
        tint.location = (-211, 206)
        link(out, tint.inputs[1])
        link(bmp.outputs[0], tint.inputs[2])
        out = tint.outputs[0]
    link(out, shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = {"paint": .24, "vehicle": .31, "metal": .18,
        "glass": .11, "window": .29, "lenses": .22, "wheel": .36}.get(style, .72)
    if style == "glass":
        shader.inputs["Alpha"].default_value = .38
        if hasattr(m, "surface_render_method"):
            m.surface_render_method = "DITHERED"
    if style in {"metal","paint","vehicle"}:
        shader.inputs["Metallic"].default_value = .83 if style=="metal" else .23
    cache[key] = m
    return m

starts = [1,40,74,108,142]
for i, title in enumerate(["Ожидание","Шаг","Бег","Спринт","Прыжок"]):
    scene.timeline_markers.new(title, frame=starts[i])

def rigging(name, group, obj, p):
    data = bpy.data.armatures.new(name+" · Скелет")
    arm = bpy.data.objects.new(name+" · Движение", data)
    group.objects.link(arm)
    arm.matrix_basis = obj.matrix_basis.copy()
    obj.parent = arm
    obj.matrix_basis = mu.Matrix.Identity(4)
    data.display_type = "STICK"
    arm.show_in_front = False
    arm.hide_render = True
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    chain = []
    rest = []
    for label, parent, pos in p["bones"]:
        b = data.edit_bones.new(label)
        b.head = pos
        b.tail = pos + mu.Vector((0, .068, 0))
        if parent >= 0:
            b.parent = chain[parent]
        chain.append(b)
        rest.append(pos-(p["bones"][parent][2] if parent>=0 else mu.Vector((0,0,0))))
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.select_set(False)
    groups = [obj.vertex_groups.new(name=n) for n,_,_ in p["bones"]]
    groups_by_weight = {}
    for i, joints in enumerate(p["weights"]):
        for j,weight in joints:
            groups_by_weight.setdefault((j,weight), []).append(i)
    for (j,w), ids in groups_by_weight.items():
        groups[j].add(ids, w/255, "REPLACE")
    obj.modifiers.new("Поза", "ARMATURE").object = arm
    controls = [arm.pose.bones[n] for n,_,_ in p["bones"]]
    prior = [None] * len(controls)
    for clip_index,(period,frames) in enumerate(p["clips"]):
        single = len(p["clips"]) == 1
        start = starts[clip_index]
        limit = (scene.frame_end if single else min(start+len(frames),scene.frame_end))
        for t in range(start, limit+1):
            values = frames[(t-start) % len(frames)]
            for j,(pt,rot) in enumerate(values):
                b = controls[j]
                b.rotation_mode = "QUATERNION"
                b.location = pt-rest[j]
                if prior[j] is not None and prior[j].dot(rot) < 0:
                    rot = -rot
                b.rotation_quaternion = rot
                prior[j] = rot
                if max(abs(x) for x in b.location)>.00001 or t in (start,limit):
                    b.keyframe_insert("location", frame=t)
                b.keyframe_insert("rotation_quaternion", frame=t)
    if arm.animation_data and arm.animation_data.action:
        arm.animation_data.action.name = name + " · Игровые позы"

def show(key,title,location,parent):
    group = layer(title,parent)
    root = bpy.data.objects.new(title, None)
    root.empty_display_size = .118
    root.location = location
    root["id"] = key
    group.objects.link(root)
    for p in parts[key]:
        # The vehicle has a seated figure. The three first-person meshes
        # are rigged by Cockpit.cs and have no useful standalone pose.
        if p["label"] in {"sleeveL","sleeveR","grip"}:
            continue
        name=title+" · "+p["label"]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(p["vertices"], [], p["triangles"])
        mesh.validate(verbose=False)
        mesh.update()
        mesh.shade_smooth()
        col=mesh.color_attributes.new(name="Albedo",type="FLOAT_COLOR",domain="POINT")
        col.data.foreach_set("color",[x for c in p["color"] for x in c])
        if p["texture"]:
            uv=mesh.uv_layers.new(name="UV")
            uv.data.foreach_set("uv",[x for loop in mesh.loops for x in p["uv"][loop.vertex_index]])
        mesh.materials.append(material(p))
        if p["normals"]:
            mesh.normals_split_custom_set_from_vertices(p["normals"])
        item=bpy.data.objects.new(name,mesh)
        item["part"]=p["label"]
        group.objects.link(item)
        item.location=p["loc"]
        item.rotation_mode="QUATERNION"
        item.rotation_quaternion=p["rot"]
        item.scale=p["scale"]
        if p["bones"]:
            rigging(title,group,item,p)
            item.parent.parent=root
        else:
            item.parent=root
    return root

show("car","Приора",(-2.976,.105,0),traffic).rotation_euler.z=-.49
for i,name in enumerate(fleet):
    show("traffic"+str(i),name,(3.046*(i-2.5),25,0),traffic).rotation_euler.z=-.25
for i,(key,name) in enumerate(couriers.items()):
    x,y,a=[(-.714,-.918,-.13),(.251,-.284,2.833),(1.766,.019,-1.233),
           (3.296,-.189,-.16),(4.909,.714,-1.4)][i]
    show(key,name,(x,y,0),actors).rotation_euler.z=a
for i in range(12):
    show("ped"+str(i+1),"Житель %02d"%(i+1),((i-5.5)*.946,8.084,0),crowd)
for i,(key,title) in enumerate(civic.items()):
    show(key,title,((i-2)*127,154,0),houses).rotation_euler.z = math.pi
for i,key in enumerate(["entrance","cafe0","cafe1","cafe2"]):
    show(key,"Подъезд" if not i else "Кафе %d"%i,((i-1.5)*10.13,58,0),houses).rotation_euler.z = math.pi

def aim(o,xyz):
    o.rotation_euler=(mu.Vector(xyz)-o.location).to_track_quat("-Z","Y").to_euler()
def camera(name,eye,focus,size):
    cam=bpy.data.cameras.new(name)
    cam.type="ORTHO"
    cam.ortho_scale=size
    cam.clip_end=1600
    obj=bpy.data.objects.new(name,cam)
    stage.objects.link(obj)
    obj.location=eye
    aim(obj,focus)
    return obj

scene.camera=camera("01 · Герой и машина",(.25,-17,10.512),(.25,2.62,.92),13.1)
scene.camera.data.clip_end=36
camera("02 · Жители",(0,3.8,1.81),(0,8.084,.931),12.69).data.clip_end=9
camera("03 · Транспорт",(2,12,8.5),(0,25,.97),20.86).data.clip_end=24
camera("04 · Галерея",(2,39,6.6),(0,58,2.3),42.411).data.clip_end=36
for k,title in enumerate(civic.values()):
    x=(k-2)*127
    camera("0%d · "%(5+k)+title,(x+32,77,43),(x,154,9),119)
sun=bpy.data.lights.new("Солнце","SUN")
sun.energy=3.1
sun.angle=.116
key=bpy.data.objects.new("Солнце",sun)
stage.objects.link(key)
key.location=(-5,-5,9)
aim(key,(0,0,0))
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.shading.type="SOLID"
        view.shading.color_type="VERTEX"
        view.shading.light="STUDIO"
        view.shading.show_cavity=True
        view.shading.cavity_type="WORLD"
        view.shading.show_specular_highlight=False
        view.shading.show_shadows=True
        view.region_3d.view_distance=9
        view.region_3d.view_perspective="CAMERA"
        view.region_3d.view_camera_zoom=19
# A separate display stage is excluded from gameplay data.
def dais(name,x,y,width,depth,z,rgb):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x-width/2,y-depth/2,z),(x+width/2,y-depth/2,z),
                      (x+width/2,y+depth/2,z),(x-width/2,y+depth/2,z)],[],[(0,1,2,3)])
    mesh.update()
    col=mesh.color_attributes.new(name="Albedo",type="FLOAT_COLOR",domain="POINT")
    col.data.foreach_set("color",list(rgb+(1.,))*4)
    mesh.materials.append(material({"style":"studio","texture":""}))
    stage.objects.link(bpy.data.objects.new(name,mesh))

dais("Основа",0,65,880,372,-.029,(.091,.108,.13))
for j,(x,y,w,d) in enumerate([(0,8,12.369,2.134),(.15,.303,11.67,5.755),(0,25,19.5,8.35),(0,58,42,8)]):
    dais("Площадка "+str(j),x,y,w,d,-.019,(.26,.305,.341))
    dais("Полоса "+str(j),x,y-d*.5+.086,w,.063,-.008,(.973,.541,.067))
scene.frame_set(1)
bpy.context.view_layer.objects.active=None
note=bpy.data.texts.new("Элиста · Как смотреть")
note.write("""Элиста 08 · Игровые модели 2.2
Откройте вид камеры (Num 0) или выберите коллекцию в правой панели.
В коллекциях 01 и 02 есть скелеты персонажей с записанными позами.
На шкале времени отмечены ожидание, шаг, бег, спринт и прыжок.
Для деталей фасадов и прозрачных стёкол включите просмотр материалов.
В сцену перенесены пять зданий площади, три витрины и подъезд.
Обычные жилые кварталы генерируются уже в Unity по контурам карты.
Для каждой группы игровой ключ записан в свойстве id корневого объекта.
Геометрия и анимация из игрового каталога. Освещение и отражения в Unity
создают игровые шейдеры. Изменения в этом файле не переносятся автоматически.
Карта © OpenStreetMap contributors, ODbL 1.0.
""")
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
print("GALLERY",len(parts),sum(o.type=="MESH" for o in scene.objects),
      "RIGS",sum(o.type=="ARMATURE" for o in scene.objects),"TEXTURES",len(sheets))
