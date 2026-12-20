"""第一关开场：中卫站站台组与蒸汽列车正式低模。

对应灰盒规范 handoff/l1/art/第一关_开场虎子精灵与火车站台灰盒规范.md §2。
只出资产，不改游戏代码；尺寸基准为现有轨距 3.8 单位（y=8.1 / 11.9），
轨顶 z=1.10、站台面 z=2.60、轨道走廊地面 z=-1.05，与 level1 的 terrainH 一致。

坐标约定（与 build.py 相同）：
  Blender (x, y, z)，z 向上；轨道沿 +x，横向 y，轨道中心 y=10。
  three.js 侧为 (x, z, -y)。
导出：export_yup=True，贴图内嵌。

运行：
  blender -b -P tools/blender/build_prologue.py

输出：
  public/models/prologue/prologue1.glb   站台 / 雨棚 / 站房 / 站牌 / 长椅 / 灯柱 / 轨道 / 积沙
  public/models/prologue/train_loco.glb  机车（wheel_loco_* 可转）
  public/models/prologue/train_car.glb   车厢（wheel_car_* 可转，door_car_* 可 95° 开合，step_car_* 可抽拉）

原点：
  prologue1 与 level1 一样是"场景级"资产，几何直接用世界坐标，原点 (0,0,0)，
  放进关卡时不需偏移；整车平移请移动 gltf.scene（组），不要逐个节点改。
  train_loco / train_car 的几何同样按灰盒停车位写成世界坐标，
  可动节点的节点原点分别落在轮心 / 门铰链 / 踏板内缘上，旋转不会甩飞。
"""
import math
import os
from math import sin, cos, pi, radians

import bmesh
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art', 'tex')
OUT = os.path.join(ROOT, 'public', 'models', 'prologue')

# ---------------------------------------------------------------- 尺寸基准
TRACK_Y = 10.0          # 轨道中心
GAUGE = 3.8             # 轨距（1435 mm）
RAIL_TOP = 1.10         # 轨顶
DECK_Z = 2.60           # 站台面
GROUND_Z = -1.05        # 轨道走廊地面

PLAT_X0, PLAT_X1 = -36.0, 16.0
PLAT_Y0, PLAT_Y1 = 15.0, 24.0
CAR_X0, CAR_X1 = -48.0, -8.0
CAR_Y0, CAR_Y1 = 5.9, 14.1
LOCO_X0, LOCO_X1 = -8.0, 26.0
TRACK_X0, TRACK_X1 = -44.0, 30.0


# ---------------------------------------------------------------- 基础函数
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for b in list(block):
            try:
                block.remove(b)
            except Exception:
                pass


def mat(name, tex=None, color=(0.6, 0.55, 0.45, 1), rough=0.85, uv_scale=0.12,
        emit=0.0, metallic=0.0):
    """与 build.py::mat 同构；贴图走 Closest + REPEAT，色值按仓库惯例直接写 sRGB/255。"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Base Color'].default_value = (*color[:3], 1)
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = (*color[:3], 1)
        bsdf.inputs['Emission Strength'].default_value = emit
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    if tex:
        path = os.path.join(ART, tex + '.png')
        img = bpy.data.images.load(path)
        img.colorspace_settings.name = 'sRGB'
        tx = nt.nodes.new('ShaderNodeTexImage')
        tx.image = img
        tx.interpolation = 'Closest'
        tx.extension = 'REPEAT'
        coord = nt.nodes.new('ShaderNodeTexCoord')
        mapping = nt.nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = (uv_scale, uv_scale, 1)
        nt.links.new(coord.outputs['UV'], mapping.inputs['Vector'])
        nt.links.new(mapping.outputs['Vector'], tx.inputs['Vector'])
        nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def _new_obj(name, verts, faces, material, uvs, origin, recalc=True):
    """verts 为世界坐标；origin 为节点原点（可动件的轴心 / 铰链）。"""
    local = [(v[0] - origin[0], v[1] - origin[1], v[2] - origin[2]) for v in verts]
    me = bpy.data.meshes.new(name)
    me.from_pydata(local, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if material:
        me.materials.append(material)
    if uvs is not None:
        uv = me.uv_layers.new(name='UVMap')
        if len(uvs) == len(verts):                     # 逐顶点 UV（地形贴合类）
            for poly in me.polygons:
                for li in poly.loop_indices:
                    uv.data[li].uv = uvs[me.loops[li].vertex_index]
        else:                                          # 逐面 UV（方块）
            for poly in me.polygons:
                for li, co in zip(poly.loop_indices, uvs[poly.index]):
                    uv.data[li].uv = co
    # 统一法线朝外，避免 glTF 单面材质出现整片黑洞（单面贴片不要重算，保持手写朝上）
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    ob.location = origin
    return ob


def add_box(name, lo, hi, material, origin=None, rot=None):
    x0, y0, z0 = [min(a, b) for a, b in zip(lo, hi)]
    x1, y1, z1 = [max(a, b) for a, b in zip(lo, hi)]
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
         (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
         (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    uvs = [
        [(x0, y0), (x0, y1), (x1, y1), (x1, y0)],
        [(x0, y0), (x1, y0), (x1, y1), (x0, y1)],
        [(x0, z0), (x1, z0), (x1, z1), (x0, z1)],
        [(y0, z0), (y1, z0), (y1, z1), (y0, z1)],
        [(x1, z0), (x0, z0), (x0, z1), (x1, z1)],
        [(y1, z0), (y0, z0), (y0, z1), (y1, z1)],
    ]
    if origin is None:
        origin = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    ob = _new_obj(name, v, f, material, uvs, origin)
    if rot:
        ob.rotation_euler = rot
    return ob


def add_cyl(name, center, r, h, material, seg=10, axis='Z', origin=None,
            r2=None, caps=True):
    cx, cy, cz = center
    r2 = r if r2 is None else r2
    verts, faces = [], []
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * r, sin(a) * r, -h / 2))
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * r2, sin(a) * r2, h / 2))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, j + seg, i + seg))
    if caps:
        faces.append(tuple(range(seg - 1, -1, -1)))
        faces.append(tuple(range(seg, seg * 2)))
    if axis == 'X':
        wv = [(cx + z, cy + x, cz + y) for x, y, z in verts]
    elif axis == 'Y':
        wv = [(cx + x, cy + z, cz + y) for x, y, z in verts]
    else:
        wv = [(cx + x, cy + y, cz + z) for x, y, z in verts]
    if origin is None:
        origin = center
    return _new_obj(name, wv, faces, material, None, origin)


def add_shell(name, verts, faces, material, origin=None, recalc=True):
    if origin is None:
        xs = [v[0] for v in verts]
        ys = [v[1] for v in verts]
        zs = [v[2] for v in verts]
        origin = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2,
                  (min(zs) + max(zs)) / 2)
    return _new_obj(name, verts, faces, material, None, origin, recalc=recalc)


def join_into(name, objs, origin=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    if origin is not None:
        bpy.context.scene.cursor.location = origin
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return ob


def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_materials='EXPORT',
        export_cameras=False, export_lights=False)
    print('EXPORTED', path, os.path.getsize(path))


# ---------------------------------------------------------------- 材质色板
class PlatformPalette:
    """站台组色板：灰盒规范给的中卫站色值 + 现有 concrete / sand / gravel 贴图。"""

    def __init__(self):
        self.deck = mat('plat_deck', 'concrete', (186 / 255, 176 / 255, 152 / 255), .95, uv_scale=.30)
        self.face = mat('plat_face', 'concrete', (158 / 255, 148 / 255, 128 / 255), .95, uv_scale=.30)
        self.base = mat('plat_base', None, (128 / 255, 120 / 255, 104 / 255), .97)
        self.coping = mat('plat_coping', None, (196 / 255, 186 / 255, 164 / 255), .90)
        self.line = mat('plat_line', None, (206 / 255, 176 / 255, 96 / 255), .90)
        self.joint = mat('plat_joint', None, (150 / 255, 140 / 255, 120 / 255), .95)
        self.col_iron = mat('canopy_column', None, (118 / 255, 104 / 255, 86 / 255), .78)
        self.col_base = mat('canopy_column_base', None, (140 / 255, 132 / 255, 116 / 255), .90)
        self.canvas = mat('canopy_canvas', None, (168 / 255, 160 / 255, 142 / 255), .96)
        self.rib = mat('canopy_rib', None, (122 / 255, 104 / 255, 84 / 255), .88)
        self.sign_face = mat('sign_face', None, (222 / 255, 216 / 255, 200 / 255), .92)
        self.sign_frame = mat('sign_frame', None, (110 / 255, 96 / 255, 80 / 255), .90)
        self.sign_ink = mat('sign_ink', None, (52 / 255, 46 / 255, 40 / 255), .95)
        self.bench_wood = mat('bench_wood', None, (140 / 255, 108 / 255, 74 / 255), .90)
        self.bench_iron = mat('bench_iron', None, (96 / 255, 88 / 255, 76 / 255), .80)
        self.lamp_iron = mat('lamp_iron', None, (88 / 255, 80 / 255, 70 / 255), .70)
        self.lamp_glow = mat('lamp_glow', None, (236 / 255, 214 / 255, 156 / 255), .50, emit=1.0)
        self.brick = mat('station_brick', None, (178 / 255, 158 / 255, 132 / 255), .95)
        self.roof = mat('station_roof', None, (120 / 255, 112 / 255, 98 / 255), .94)
        self.trim = mat('station_trim', None, (86 / 255, 74 / 255, 62 / 255), .92)
        self.glass = mat('station_glass', None, (38 / 255, 46 / 255, 52 / 255), .30)
        self.sand = mat('prologue_sand', 'sand', (238 / 255, 214 / 255, 160 / 255), .98, uv_scale=.28)
        self.ballast = mat('track_ballast', 'gravel', (150 / 255, 140 / 255, 124 / 255), .98, uv_scale=.45)
        self.rail = mat('track_rail', None, (118 / 255, 112 / 255, 104 / 255), .50, metallic=.7)
        self.sleeper = mat('track_sleeper', None, (86 / 255, 70 / 255, 52 / 255), .95)
        self.yard = mat('station_yard', 'gravel', (176 / 255, 162 / 255, 136 / 255), .98, uv_scale=.45)


class TrainPalette:
    """列车色板：灰盒规范的橄榄绿 + 米黄腰线，车轮铁红沿用治沙站铁锈色系。"""

    def __init__(self):
        self.body = mat('car_body', None, (58 / 255, 74 / 255, 60 / 255), .88)
        self.body_dark = mat('car_body_dark', None, (44 / 255, 56 / 255, 46 / 255), .90)
        self.roof = mat('car_roof', None, (168 / 255, 164 / 255, 152 / 255), .90)
        self.trim = mat('car_trim', None, (226 / 255, 190 / 255, 74 / 255), .80)
        self.glass = mat('car_glass', None, (38 / 255, 46 / 255, 52 / 255), .22)
        self.door = mat('car_door', None, (44 / 255, 57 / 255, 47 / 255), .88)
        self.interior = mat('car_interior', None, (24 / 255, 26 / 255, 24 / 255), .95)
        self.frame = mat('car_door_frame', None, (118 / 255, 120 / 255, 104 / 255), .90)
        self.iron = mat('wheel_iron', None, (70 / 255, 62 / 255, 54 / 255), .70)
        self.rim = mat('wheel_rim', None, (96 / 255, 88 / 255, 78 / 255), .65)
        self.bogie = mat('bogie_iron', None, (44 / 255, 40 / 255, 36 / 255), .80)
        self.black = mat('loco_black', None, (52 / 255, 46 / 255, 40 / 255), .80)
        self.dark = mat('loco_dark', None, (36 / 255, 30 / 255, 26 / 255), .85)
        self.driver = mat('loco_driver_red', None, (138 / 255, 58 / 255, 42 / 255), .75)
        self.driver_dark = mat('loco_driver_dark', None, (96 / 255, 40 / 255, 30 / 255), .80)
        self.brass = mat('loco_brass', None, (172 / 255, 124 / 255, 64 / 255), .45, metallic=.75)
        self.coupler = mat('coupler_iron', None, (60 / 255, 54 / 255, 48 / 255), .70)
        self.step = mat('step_iron', None, (96 / 255, 88 / 255, 74 / 255), .80)


# ---------------------------------------------------------------- 站台组
def build_platform():
    p = PlatformPalette()

    # 站台板：52 × 9 × 0.6，台面 2.60；前缘立面落到走廊地面 -1.05
    add_box('platform_slab', (PLAT_X0, PLAT_Y0, DECK_Z - .6), (PLAT_X1, PLAT_Y1, DECK_Z), p.deck)
    add_box('platform_face', (PLAT_X0, 14.70, GROUND_Z), (PLAT_X1, PLAT_Y0, DECK_Z - .6), p.face)
    add_box('platform_base', (PLAT_X0, 14.68, GROUND_Z), (PLAT_X1, 15.02, GROUND_Z + .6), p.base)
    add_box('platform_end_w', (PLAT_X0, PLAT_Y0, GROUND_Z), (PLAT_X0 + .32, PLAT_Y1, DECK_Z - .6), p.face)
    add_box('platform_end_e', (PLAT_X1 - .32, PLAT_Y0, GROUND_Z), (PLAT_X1, PLAT_Y1, DECK_Z - .6), p.face)
    add_box('platform_coping', (PLAT_X0, PLAT_Y0, DECK_Z), (PLAT_X1, 15.5, DECK_Z + .12), p.coping)
    add_box('platform_line', (PLAT_X0, 16.2, DECK_Z), (PLAT_X1, 16.55, DECK_Z + .015), p.line)

    # 水泥板缝：横向 3.0 模数 + 纵向两道，统一一个节点、抬 0.006 防闪面
    v, f = [], []
    for x in [PLAT_X0 + 3 * k for k in range(1, 17)]:
        b = len(v)
        v += [(x - .03, 15.5, DECK_Z + .006), (x + .03, 15.5, DECK_Z + .006),
              (x + .03, PLAT_Y1, DECK_Z + .006), (x - .03, PLAT_Y1, DECK_Z + .006)]
        f.append((b, b + 1, b + 2, b + 3))
    for y in (18.0, 21.0):
        b = len(v)
        v += [(PLAT_X0, y - .03, DECK_Z + .006), (PLAT_X1, y - .03, DECK_Z + .006),
              (PLAT_X1, y + .03, DECK_Z + .006), (PLAT_X0, y + .03, DECK_Z + .006)]
        f.append((b, b + 1, b + 2, b + 3))
    add_shell('platform_joints', v, f, p.joint, origin=(0, 0, 0), recalc=False)

    # 运行时修正（门洞横条）：雨棚前沿压到车门顶，整组随立柱抬升 1.9；
    # 立柱 + 柱础左移 1.5 对齐站台，立柱自柱础顶向上拉 1.9，吊杆底端锚定随棚拉伸
    LIFT = 1.9
    COL_DX = -1.5

    # 雨棚柱：6 根，x=-30+8k+COL_DX，y=20.5，柱础 0.9 见方
    for i, x in enumerate([-30 + 8 * k + COL_DX for k in range(6)]):
        add_box('canopy_column_%d' % (i + 1), (x - .275, 20.225, 2.72),
                (x + .275, 20.775, 10.16 + LIFT), p.col_iron)
        base = add_box('_cb_a', (x - .45, 20.05, 2.72), (x + .45, 20.95, 3.17), p.col_base)
        cap = add_box('_cb_b', (x - .36, 20.14, 10.00 + LIFT), (x + .36, 20.86, 10.16 + LIFT),
                      p.col_base)
        join_into('canopy_column_base_%d' % (i + 1), [base, cap], origin=(x, 20.5, 2.72))

    # 雨棚：44 × 6.4 × 0.25，向轨道侧下倾 4°；檐板同节点
    pivot = (-12.0, 20.4, 10.265 + LIFT)
    tilt = (radians(4.0), 0, 0)
    roof = add_box('_canopy_a', (-34, 17.2, 10.14 + LIFT), (10, 23.6, 10.39 + LIFT), p.canvas,
                   origin=pivot, rot=tilt)
    fascia = add_box('_canopy_b', (-34, 17.2, 9.86 + LIFT), (10, 17.32, 10.14 + LIFT), p.rib,
                     origin=pivot, rot=tilt)
    join_into('canopy_roof', [roof, fascia], origin=pivot).rotation_euler = tilt
    ribs = []
    for x in (-34, -30, -22, -14, -6, 2, 10):
        ribs.append(add_box('_rib', (x - .09, 17.2, 9.94 + LIFT), (x + .09, 23.6, 10.16 + LIFT),
                            p.rib, origin=pivot, rot=tilt))
    join_into('canopy_ribs', ribs, origin=pivot).rotation_euler = tilt

    # 站牌：牌面与吊杆底端位置不变，吊杆向上拉伸到新棚底
    for i, x in enumerate((-23.4, -21.4)):
        add_cyl('sign_hanger_%d' % (i + 1), (x, 20.5, (7.9 + 11.95) / 2), .045, 11.95 - 7.9,
                p.rib, seg=6)
    add_box('sign_frame', (-24, 20.36, 6.5), (-20.8, 20.64, 7.9), p.sign_frame)
    add_box('sign_face', (-23.85, 20.30, 6.62), (-20.95, 20.36, 7.78), p.sign_face)
    for i, w in enumerate((.52, .40, .66, .34)):
        x = -23.5 + i * .68
        add_box('sign_ink_%d' % i, (x, 20.28, 7.10), (x + w, 20.30, 7.36), p.sign_ink)

    # 长椅：x=-20 / +2，y=21.5，坐高 0.62、总高 1.0
    for tag, bx in (('a', -20.0), ('b', 2.0)):
        add_box('bench_%s_seat' % tag, (bx - 1.7, 21.08, 3.10), (bx + 1.7, 21.92, 3.22), p.bench_wood)
        add_box('bench_%s_back' % tag, (bx - 1.7, 21.90, 3.22), (bx + 1.7, 22.02, 3.60), p.bench_wood)
        for k, dx in ((1, -1.32), (2, 1.32)):
            add_box('bench_%s_leg_%d' % (tag, k), (bx + dx - .07, 21.10, 2.72),
                    (bx + dx + .07, 21.94, 3.10), p.bench_iron)

    # 灯柱：3 根，柱高 5.2，灯头朝轨道侧探出；2 号运行时左移 4.6（与站外杆位对齐）
    for i, x in enumerate((-32.0, -16.6, 8.0)):
        base = add_cyl('_lp_a', (x, 23.2, 2.72), .26, .35, p.lamp_iron, seg=8,
                       origin=(x, 23.2, 2.72))
        post = add_cyl('_lp_b', (x, 23.2, 5.30), .13, 5.16, p.lamp_iron, seg=8,
                       origin=(x, 23.2, 2.72))
        arm = add_box('_lp_c', (x - .08, 22.15, 7.50), (x + .08, 23.25, 7.70), p.lamp_iron,
                      origin=(x, 23.2, 2.72))
        join_into('lamp_post_%d' % (i + 1), [base, post, arm], origin=(x, 23.2, 2.72))
        add_box('lamp_head_%d' % (i + 1), (x - .25, 21.90, 7.20), (x + .25, 22.45, 7.62), p.lamp_iron)
        add_box('lamp_glass_%d' % (i + 1), (x - .20, 21.95, 7.24), (x + .20, 22.40, 7.56), p.lamp_glow)

    # 站房：12 × 7，基础 2.50 起，顶 10.60，正门朝轨道（-y）
    add_box('station_foundation', (7.7, 24.7, 2.50), (20.3, 32.3, 3.05), p.trim)
    add_box('station_body', (8, 25, 3.05), (20, 32, 9.90), p.brick)
    add_box('station_wainscot', (7.94, 24.94, 3.05), (20.06, 32.06, 4.35), p.trim)
    add_box('station_roof', (7.6, 24.6, 9.90), (20.4, 32.4, 10.24), p.roof)
    add_box('station_parapet_front', (7.92, 24.6, 10.24), (20.08, 24.92, 10.60), p.brick)
    add_box('station_parapet_back', (7.92, 32.08, 10.24), (20.08, 32.4, 10.60), p.brick)
    add_box('station_parapet_left', (7.6, 24.6, 10.24), (7.92, 32.4, 10.60), p.brick)
    add_box('station_parapet_right', (20.08, 24.6, 10.24), (20.4, 32.4, 10.60), p.brick)
    add_box('station_eave_roof', (7.4, 24.2, 9.78), (20.6, 25.05, 9.94), p.roof)
    add_box('station_door_frame', (10.9, 24.82, 3.05), (13.1, 25.06, 6.20), p.trim)
    add_box('station_door_leaf', (11.05, 24.80, 3.10), (12.95, 25.02, 6.05), p.bench_wood)
    add_box('station_door_panel', (11.25, 24.76, 3.55), (12.75, 24.80, 4.35), p.trim)
    add_box('station_step', (10.6, 24.20, 2.60), (13.4, 25.00, 2.86), p.coping)
    add_box('station_eave', (10.3, 24.20, 7.30), (13.7, 25.10, 7.46), p.roof)
    for tag, wx in (('a', 9.4), ('b', 16.6)):
        add_box('station_window_%s_frame' % tag, (wx - 1.15, 24.84, 4.95), (wx + 1.15, 25.06, 7.05), p.trim)
        add_box('station_window_%s_glass' % tag, (wx - 1.00, 24.80, 5.10), (wx + 1.00, 24.86, 6.90), p.glass)
        add_box('station_window_%s_bar' % tag, (wx - .04, 24.78, 5.10), (wx + .04, 24.84, 6.90), p.trim)
    add_box('station_sign', (10.6, 24.78, 6.55), (13.4, 25.02, 7.35), p.sign_frame)
    for i, w in enumerate((.52, .38, .62)):
        x = 11.05 + i * .68
        add_box('station_sign_ink_%d' % i, (x, 24.74, 6.80), (x + w, 24.76, 7.10), p.sign_ink)

    # 站前场院：与站台同高，东/北侧做挡土裙边，避免悬空
    add_box('yard_pad', (2, 24.0, 2.50), (32, 31.5, 2.58), p.yard)
    add_box('yard_wall_back', (2, 31.5, 2.50), (32, 31.9, 2.95), p.trim)
    add_box('yard_wall_east', (31.6, 24.0, 2.50), (32, 31.9, 2.95), p.trim)
    add_box('yard_skirt_back', (2, 31.5, GROUND_Z), (32, 31.9, 2.50), p.base)
    add_box('yard_skirt_east', (31.6, 24.0, GROUND_Z), (32, 31.9, 2.50), p.base)
    add_box('yard_skirt_south', (16, 24.0, GROUND_Z), (32, 24.35, 2.50), p.base)

    # 轨道：路基 / 轨枕 / 钢轨（尺寸与 level1 的 rail_l、rail_r、sleeper 完全一致）
    add_box('track_ballast', (TRACK_X0, 6.5, GROUND_Z), (TRACK_X1, 13.5, .50), p.ballast)
    sleepers = []
    for i, x in enumerate([TRACK_X0 + 1 + 2 * k for k in range(37)]):
        sleepers.append(add_box('_sl', (x - .275, TRACK_Y - 2.2, .445), (x + .275, TRACK_Y + 2.2, .795),
                                p.sleeper, origin=(0, 0, 0)))
    join_into('track_sleepers', sleepers, origin=(0, 0, 0))
    add_box('track_rail_l', (TRACK_X0, 8.1 - .14, .80), (TRACK_X1, 8.1 + .14, RAIL_TOP), p.rail)
    add_box('track_rail_r', (TRACK_X0, 11.9 - .14, .80), (TRACK_X1, 11.9 + .14, RAIL_TOP), p.rail)

    # 轨道旁积沙：沿轨枕起伏的长条 + 站台前缘两堆
    v, f, uvs = [], [], []
    nx, ny = 36, 3
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = TRACK_X0 + (TRACK_X1 - TRACK_X0) * i / nx
            y = 11.95 + (13.55 - 11.95) * j / ny
            taper = 1.0 - (j / ny) ** 1.6
            z = .50 + (.16 + .20 * (0.5 + 0.5 * sin(x * .45 + 1.2))) * taper
            v.append((x, y, z))
            uvs.append((x * .22, y * .22))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    _new_obj('sand_drift', v, f, p.sand, uvs, (0, 0, 0), recalc=False)
    for i, (x, y, r) in enumerate(((-18.0, 14.55, 1.5), (4.0, 14.60, 1.1))):
        add_cyl('sand_pile_%d' % (i + 1), (x, y, .50), r, .55, p.sand, seg=8, r2=.15,
                origin=(x, y, .50))


# ---------------------------------------------------------------- 车厢
def add_wheel(name, center, r, width=.5, seg=10, material=None, rim=None, origin=None):
    """车轮节点：几何以轮心为原点，轴向 +y（Blender），three.js 绕 -z 旋转。"""
    cx, cy, cz = center
    parts = [add_cyl('_w_disc', (cx, cy, cz), r, width, material, seg=seg, axis='Y',
                     origin=(cx, cy, cz))]
    for s in (-1, 1):
        parts.append(add_cyl('_w_rim', (cx, cy + s * (width / 2 + .04), cz), r + .10, .08,
                             rim or material, seg=seg, axis='Y', origin=(cx, cy, cz)))
    return join_into(name, parts, origin=(cx, cy, cz))


def add_axle(name, x, r, z, material, rim, width=4.2, seg=10):
    """整轴节点：两侧车轮 + 轴身合并成一个节点，轴心在 (x, 10, z)。"""
    parts = [add_cyl('_a_shaft', (x, TRACK_Y, z), .22, width - .5, material, seg=8, axis='Y',
                     origin=(x, TRACK_Y, z))]
    for s in (-1, 1):
        cy = TRACK_Y + s * GAUGE / 2
        parts.append(add_cyl('_a_disc', (x, cy, z), r, .5, material, seg=seg, axis='Y',
                             origin=(x, TRACK_Y, z)))
        parts.append(add_cyl('_a_rim', (x, cy + s * .28, z), r + .10, .10, rim, seg=seg,
                             axis='Y', origin=(x, TRACK_Y, z)))
    return join_into(name, parts, origin=(x, TRACK_Y, z))


def add_vault(name, x0, x1, y0, y1, z, rise, thick, material, seg=4):
    """沿 x 拉伸的筒形车顶（横断面抛物线起拱），带厚度与两端封口。"""
    ys = [y0 + (y1 - y0) * i / seg for i in range(seg + 1)]
    mid, half = (y0 + y1) / 2, (y1 - y0) / 2
    top = [z + rise * (1 - ((y - mid) / half) ** 2) for y in ys]
    v, f = [], []
    for i, y in enumerate(ys):                     # 0..seg*4 每组 4 点
        v += [(x0, y, top[i]), (x1, y, top[i]),
              (x0, y, top[i] - thick), (x1, y, top[i] - thick)]
    for i in range(seg):
        a, b = i * 4, (i + 1) * 4
        f.append((a, b, b + 1, a + 1))             # 顶面
        f.append((a + 2, a + 3, b + 3, b + 2))     # 底面
    for i in (0, seg):                             # 两侧檐口封边
        a = i * 4
        f.append((a, a + 2, a + 3, a + 1))
    for x in (0, 1):                               # 两端封口
        base = 0 if x == 0 else 1
        for i in range(seg):
            a, b = i * 4 + base, (i + 1) * 4 + base
            if x == 0:
                f.append((a, a + 2, b + 2, b))
            else:
                f.append((a, b, b + 2, a + 2))
    return add_shell(name, v, f, material)


def build_car():
    p = TrainPalette()
    z_bot, z_top = 1.60, 12.20

    # 车体底 2.80：轮径 2.4 的车轮露出下 2/3；灰盒写的 1.60 会把整只轮子包在车体里
    add_box('car_body', (CAR_X0, CAR_Y0, 2.80), (CAR_X1, CAR_Y1, z_top), p.body)
    # 窄中梁只在两根轮对之间，车轮因此不被挡
    add_box('car_underframe', (CAR_X0 + .3, 9.0, 1.95), (CAR_X1 - .3, 11.0, 2.85), p.body_dark)
    add_vault('car_roof', CAR_X0, CAR_X1, CAR_Y0, CAR_Y1, z_top, .30, .14, p.roof, seg=4)
    add_box('car_end_a', (CAR_X0, CAR_Y0 + .1, 2.80), (CAR_X0 + .18, CAR_Y1 - .1, z_top), p.body_dark)
    add_box('car_end_b', (CAR_X1 - .18, CAR_Y0 + .1, 2.80), (CAR_X1, CAR_Y1 - .1, z_top), p.body_dark)

    # 腰线：与虎子背心同色，两侧各一道
    trims = []
    for y in (CAR_Y1 + .02, CAR_Y0 - .02):
        trims.append(add_box('_trim', (CAR_X0 + .3, y - .03, 6.60), (CAR_X1 - .3, y + .03, 7.15), p.trim))
    join_into('car_trim', trims)

    # 车窗：每侧 7 扇（避开 x=-44 / -12 的车门），玻璃 + 深色窗套各合并成一个节点
    for side, (y, ys) in (('a', (CAR_Y1, 1)), ('b', (CAR_Y0, -1))):
        glass, frames = [], []
        for k in range(7):
            x = -39.5 + 4 * k
            frames.append(add_box('_wf', (x - 1.55, y + ys * .00, 7.54), (x + 1.55, y + ys * .018, 10.86),
                                  p.body_dark))
            glass.append(add_box('_wg', (x - 1.5, y + ys * .018, 7.60), (x + 1.5, y + ys * .034, 10.80),
                                 p.glass))
        join_into('car_window_frame_%s' % side, frames)
        join_into('car_window_%s' % side, glass)

    # 车门：铰链在门洞外侧竖边，绕 Z 向站台侧（+y）开 95°；
    # 门洞做"浅色门框 + 暗内衬"两层，开门后才读得出是个洞
    for tag, hinge, sign in (('l', -45.1, 1), ('r', -10.9, -1)):
        leaf = add_box('_d_leaf', (min(hinge, hinge + sign * 2.2), 14.16, 4.40),
                       (max(hinge, hinge + sign * 2.2), 14.34, 9.60), p.door,
                       origin=(hinge, 14.25, 6.9))
        win = add_box('_d_win', (min(hinge, hinge + sign * 2.2) + .4, 14.34, 6.70),
                      (max(hinge, hinge + sign * 2.2) - .4, 14.39, 8.70), p.glass,
                      origin=(hinge, 14.25, 6.9))
        panel = add_box('_d_panel', (min(hinge, hinge + sign * 2.2) + .25, 14.34, 4.75),
                        (max(hinge, hinge + sign * 2.2) - .25, 14.37, 6.20), p.body_dark,
                        origin=(hinge, 14.25, 6.9))
        join_into('door_car_%s' % tag, [leaf, win, panel])
    # 背侧（非站台侧）车门只做静态门板，省动画节点
    for tag, x in (('l', -44.0), ('r', -12.0)):
        add_box('door_car_%s_far' % tag, (x - 1.1, 5.78, 4.40), (x + 1.1, 5.92, 9.60), p.door)
    # 门洞内衬：车门打开后看到的是暗色门洞，不是车身平面
    for tag, x in (('l', -44.0), ('r', -12.0)):
        add_box('car_doorway_%s' % tag, (x - 1.26, 14.10, 4.30), (x + 1.26, 14.13, 9.70), p.frame)
        add_box('car_doorway_inner_%s' % tag, (x - 1.10, 14.13, 4.35), (x + 1.10, 14.16, 9.65), p.interior)

    # 车梯：3 级踏面 3.80 / 3.20 / 2.60，逐级向外错开成梯段；
    # 节点原点在踏面内缘，可沿 y 抽出；两侧立杆做成"车梯"而不是"搁板"
    for tag, hinge in (('l', -44.0), ('r', -12.0)):
        for k, (z, out) in enumerate(((3.80, 14.45), (3.20, 14.68), (2.60, 14.92))):
            add_box('step_car_%s%d' % (tag, k + 1), (hinge - 1.2, 14.10, z - .10),
                    (hinge + 1.2, out, z), p.step, origin=(hinge, 14.10, z))
        for side, dx in (('1', -1.16), ('2', 1.16)):
            add_box('car_step_post_%s%s' % (tag, side), (hinge + dx - .05, 14.72, 2.55),
                    (hinge + dx + .05, 14.82, 4.45), p.step)

    # 转向架：中心 x=-41 / -15，两轴、轴距 3.6
    for tag, bx in (('a', -41.0), ('b', -15.0)):
        add_box('bogie_car_%s' % tag, (bx - 3.5, 8.78, 1.45), (bx + 3.5, 11.22, 2.55), p.bogie)
        for k, ax in enumerate((bx - 1.8, bx + 1.8)):
            add_axle('wheel_car_%s%d' % (tag, k + 1), ax, 1.20, 2.30, p.iron, p.rim, seg=10)

    # 车钩与风管
    add_box('coupler_car_front', (CAR_X1 - .8, 9.6, 2.4), (CAR_X1 + .4, 10.4, 3.4), p.coupler)
    add_box('coupler_car_back', (CAR_X0 - .4, 9.6, 2.4), (CAR_X0 + .8, 10.4, 3.4), p.coupler)
    add_box('car_roof_vent_1', (-32, 9.4, 12.32), (-29.6, 10.6, 12.62), p.roof)
    add_box('car_roof_vent_2', (-22, 9.4, 12.32), (-19.6, 10.6, 12.62), p.roof)


# ---------------------------------------------------------------- 机车
def build_loco():
    p = TrainPalette()
    z_rail = RAIL_TOP

    # 车架与走台板（司机室与锅炉之间露出轮组）
    add_box('loco_frame', (LOCO_X0, 8.70, 2.20), (23.0, 11.30, 4.35), p.dark)
    add_box('loco_running_board', (LOCO_X0, 6.2, 4.35), (22.8, 13.8, 4.60), p.black)

    # 锅炉 / 烟箱 / 烟箱门
    add_cyl('loco_boiler', (9.5, TRACK_Y, 8.0), 3.0, 21.0, p.black, seg=12, axis='X')
    add_cyl('loco_smokebox', (21.0, TRACK_Y, 8.0), 3.15, 2.2, p.black, seg=12, axis='X')
    add_cyl('loco_smokebox_door', (22.28, TRACK_Y, 8.0), 2.55, .28, p.dark, seg=12, axis='X')
    add_cyl('loco_boiler_band_1', (4.0, TRACK_Y, 8.0), 3.06, .16, p.dark, seg=12, axis='X')
    add_cyl('loco_boiler_band_2', (15.0, TRACK_Y, 8.0), 3.06, .16, p.dark, seg=12, axis='X')

    # 烟囱（粒子挂点，节点名沿用灰盒 stack）
    add_cyl('stack', (20.2, TRACK_Y, 12.05), 1.15, 2.90, p.dark, seg=12, r2=.95)
    add_cyl('stack_base', (20.2, TRACK_Y, 11.10), 1.45, .36, p.black, seg=12)

    # 汽包 / 砂箱 / 汽笛 / 头灯
    dome = add_cyl('_dome', (7.5, TRACK_Y, 11.35), 1.20, 1.00, p.black, seg=10)
    dome_cap = add_cyl('_dome_cap', (7.5, TRACK_Y, 11.85), .80, .30, p.brass, seg=10)
    join_into('loco_dome_steam', [dome, dome_cap], origin=(7.5, TRACK_Y, 11.35))
    add_cyl('loco_dome_sand', (13.2, TRACK_Y, 11.30), .85, .90, p.black, seg=10)
    add_cyl('loco_whistle', (0.4, TRACK_Y, 11.55), .14, .90, p.brass, seg=6)
    add_box('loco_headlamp', (22.4, 9.3, 10.5), (24.0, 10.7, 11.4), p.dark)
    add_box('loco_headlamp_glass', (23.98, 9.5, 10.6), (24.06, 10.5, 11.3), p.glass)

    # 司机室：底板 4.60，顶 11.20，侧窗与侧门
    add_box('loco_cab', (LOCO_X0, 6.0, 4.60), (-1.0, 14.0, 11.20), p.black)
    add_box('loco_cab_roof', (LOCO_X0 - .35, 5.70, 11.20), (-.65, 14.30, 11.48), p.dark)
    add_box('loco_cab_roof_cap', (LOCO_X0 - .45, 5.60, 11.48), (-.55, 14.40, 11.60), p.black)
    add_box('loco_cab_window_l', (-7.2, 13.96, 7.00), (-1.8, 14.04, 9.10), p.glass)
    add_box('loco_cab_window_r', (-7.2, 5.96, 7.00), (-1.8, 6.04, 9.10), p.glass)
    add_box('loco_cab_door', (-7.6, 13.94, 4.80), (-6.2, 14.02, 6.60), p.dark)
    add_box('loco_step_l', (-7.5, 14.02, 3.20), (-6.3, 14.80, 3.40), p.step)
    add_box('loco_step_r', (-7.5, 5.20, 3.20), (-6.3, 5.98, 3.40), p.step)

    # 汽缸 / 排障器 / 车钩
    for tag, y in (('l', 6.0), ('r', 13.0)):
        add_box('loco_cylinder_%s' % tag, (16.6, y - .55, 2.90), (19.8, y + .55, 4.20), p.brass)
    add_box('loco_pilot', (22.6, 6.4, 1.55), (24.9, 13.6, 4.30), p.dark, rot=(0, radians(-14), 0))
    add_box('coupler_loco_front', (24.9, 9.6, 2.4), (26.0, 10.4, 3.4), p.coupler)
    add_box('coupler_loco_back', (LOCO_X0 - .8, 9.6, 2.4), (LOCO_X0 + .2, 10.4, 3.4), p.coupler)

    # 动轮 3 轴（r 1.6，轮心 2.70）+ 导轮 / 从轮
    for k, x in enumerate((3.0, 9.0, 15.0)):
        add_axle('wheel_loco_d%d' % (k + 1), x, 1.60, 2.70, p.driver, p.driver_dark, width=4.0, seg=12)
    add_axle('wheel_loco_l1', 18.6, .90, 2.00, p.iron, p.rim, width=4.0, seg=10)
    add_axle('wheel_loco_t1', -4.5, 1.10, 2.20, p.iron, p.rim, width=4.0, seg=10)

    # 连杆：节点独立，便于按 ω 叠加错位；静止时贴在动轮轴心略上方
    for tag, y in (('l', 8.1 + .33), ('r', 11.9 - .33)):
        add_box('loco_rod_%s' % tag, (2.4, y - .09, 3.42), (15.6, y + .09, 3.60), p.rim)


def main():
    os.makedirs(OUT, exist_ok=True)
    clear()
    build_platform()
    export(os.path.join(OUT, 'prologue1.glb'))
    clear()
    build_loco()
    export(os.path.join(OUT, 'train_loco.glb'))
    clear()
    build_car()
    export(os.path.join(OUT, 'train_car.glb'))


main()
