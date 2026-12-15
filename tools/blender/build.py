"""HD2D 场景低模生成器（Blender 无头运行）。

用法：
  blender -b -P tools/blender/build.py -- --level 1
输出：public/models/levelN.glb （贴图内嵌）
"""
import math
import os
import sys

import bpy  # noqa: F401
import mathutils
from math import sin, cos, pi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art', 'tex')
MODELS = os.path.join(ROOT, 'public', 'models')


def argv():
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else []


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for b in list(block):
            try:
                block.remove(b)
            except Exception:
                pass


def mat(name, tex=None, color=(0.6, 0.55, 0.45, 1), rough=0.85, uv_scale=0.12, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Base Color'].default_value = color
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = color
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


def mesh_obj(name, verts, faces, material, uvs=None, smooth=False, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if material:
        me.materials.append(material)
    if uvs is not None:
        uv = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                uv.data[li].uv = uvs[vi]
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    ob.location = loc
    return ob


def box(name, size, loc, material, rot=(0, 0, 0)):
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
    v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
         (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)]
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    uv = [(0, 0), (size[0], 0), (size[0], size[1]), (0, size[1])] * 2
    ob = mesh_obj(name, v, f, material, uvs=uv, loc=loc)
    ob.rotation_euler = rot
    return ob


def cylinder(name, r, h, loc, material, seg=10, axis='Z'):
    verts, faces = [], []
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * r, sin(a) * r, -h / 2))
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * r, sin(a) * r, h / 2))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, j + seg, i + seg))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple(range(seg, seg * 2)))
    ob = mesh_obj(name, verts, faces, material, loc=loc)
    if axis == 'X':
        ob.rotation_euler = (0, pi / 2, 0)
    elif axis == 'Y':
        ob.rotation_euler = (pi / 2, 0, 0)
    return ob


def terrain(name, size=170, seg=72, height=None, material=None, uv_scale=10.0):
    verts, faces, uvs = [], [], []
    for j in range(seg + 1):
        for i in range(seg + 1):
            x = (i / seg - .5) * size
            y = (j / seg - .5) * size
            z = height(x, y) if height else 0.0
            verts.append((x, y, z))
            uvs.append((x / uv_scale, y / uv_scale))
    for j in range(seg):
        for i in range(seg):
            a = j * (seg + 1) + i
            faces.append((a, a + 1, a + seg + 2, a + seg + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-9)))
    return t * t * (3 - 2 * t)


def seg_dist(x, y, x0, y0, x1, y1):
    """点到线段的距离，用来在岸上刻河道。"""
    dx, dy = x1 - x0, y1 - y0
    t = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy or 1e-9)))
    return math.hypot(x - (x0 + dx * t), y - (y0 + dy * t))


def patch(name, cx, cy, w, d, material, height, lift=0.0, nx=4, ny=3, uv_scale=0.25, rot=0.0):
    """贴合地形的薄片（裸地、盐壳、岩面、草斑）。"""
    verts, faces, uvs = [], [], []
    ca, sa = cos(rot), sin(rot)
    for j in range(ny + 1):
        for i in range(nx + 1):
            lx = (i / nx - .5) * w
            ly = (j / ny - .5) * d
            px = cx + lx * ca - ly * sa
            py = cy + lx * sa + ly * ca
            verts.append((px, py, height(px, py) + lift))
            uvs.append((lx * uv_scale, ly * uv_scale))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def blob_patch(name, cx, cy, rx, ry, material, height, lift=0.05, seg=14,
               seed=0, rough=0.24, uv_scale=0.22):
    """不规则地表贴片（裸土、岩面露头、草斑）：有机边缘，贴合地形，避免矩形贴片感。"""
    verts, faces, uvs = [], [], []
    verts.append((cx, cy, height(cx, cy) + lift))
    uvs.append((0.0, 0.0))
    for i in range(seg):
        a = i / seg * 2 * pi
        rr = 1.0 + rough * (sin(a * 3 + seed * 1.7) * 0.6 + cos(a * 5 + seed * 2.3) * 0.45)
        px = cx + cos(a) * rx * rr
        py = cy + sin(a) * ry * rr
        verts.append((px, py, height(px, py) + lift))
        uvs.append((cos(a) * rx * uv_scale, sin(a) * ry * uv_scale))
    for i in range(seg):
        faces.append((0, i + 1, (i + 1) % seg + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def flat_blob(name, cx, cy, rx, ry, material, z, seed=0, seg=18, rough=0.3, uv_scale=0.14):
    """固定高度的不规则水面贴片（藻斑、赤潮带），避免矩形色块。"""
    verts = [(cx, cy, z)]
    uvs = [(0.5, 0.5)]
    for i in range(seg):
        a = i / seg * 2 * pi
        rr = 1.0 + rough * (sin(a * 3 + seed) * 0.55 + cos(a * 5 + seed * 1.7) * 0.4)
        px = cx + cos(a) * rx * rr
        py = cy + sin(a) * ry * rr
        verts.append((px, py, z))
        uvs.append((0.5 + cos(a) * rx * uv_scale, 0.5 + sin(a) * ry * uv_scale))
    faces = [(0, (i + 1) % seg + 1, i + 1) for i in range(seg)]
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def boulder(name, cx, cy, sx, sy, sz, material, height, seed=0, seg=9, rings=4):
    """低多边形露头岩：椭圆形分层 + 起伏，底边压到地形下，避免方块感。"""
    verts, faces, uvs = [], [], []
    zc = height(cx, cy)
    for ri in range(rings + 1):
        t = ri / rings
        rr = (1.0 - t ** 1.6)
        z = sz * t
        for si in range(seg):
            a = si / seg * 2 * pi
            wob = 1.0 + 0.16 * sin(a * 3 + seed) + 0.10 * cos(a * 5 + seed * 1.7)
            px = cx + cos(a) * sx * 0.5 * rr * wob
            py = cy + sin(a) * sy * 0.5 * rr * wob
            verts.append((px, py, zc - sz * 0.18 + z))
            uvs.append((cos(a) * 0.5 + 0.5, z / max(sz, 0.001)))
    for ri in range(rings):
        for si in range(seg):
            a = ri * seg + si
            b = ri * seg + (si + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    top = rings * seg
    faces.append(tuple(top - seg + i for i in range(seg - 1, -1, -1)))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def ridge(name, x0, y0, x1, y1, width, rise, material, height, lift=0.0, seg=8, uv_scale=0.3):
    """贴合地形的长条土垄 / 沟岸 / 铁丝。"""
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy) or 1e-6
    nxv, nyv = -dy / length, dx / length
    verts, faces, uvs = [], [], []
    for i in range(seg + 1):
        t = i / seg
        cx, cy = x0 + dx * t, y0 + dy * t
        for s in (-1.0, 1.0):
            px = cx + nxv * s * width * .5
            py = cy + nyv * s * width * .5
            base = height(px, py) + lift
            verts.append((px, py, base - .06))
            verts.append((px, py, base + rise))
            uvs.append((t * length * uv_scale, 0.0))
            uvs.append((t * length * uv_scale, width * uv_scale))
    for i in range(seg):
        a, b = i * 4, (i + 1) * 4
        faces.append((a + 1, b + 1, b + 3, a + 3))
        faces.append((a, b, b + 1, a + 1))
        faces.append((a + 2, a + 3, b + 3, b + 2))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


# ---------------------------------------------------------------- 第一关：荒漠
def build_level1():
    sand = mat('sand', 'sand', (0.85, 0.72, 0.5, 1), 0.95, uv_scale=0.28)
    sand2 = mat('sand_ripple', 'sand_ripple', (0.8, 0.68, 0.46, 1), 0.98, uv_scale=0.55)
    gravel = mat('gravel', 'gravel', (0.66, 0.61, 0.52, 1), 0.98, uv_scale=0.5)
    concrete = mat('concrete', 'concrete', (0.65, 0.63, 0.58, 1), 0.9, uv_scale=0.3)
    metal = mat('metal', None, (0.42, 0.44, 0.46, 1), 0.55)
    wood = mat('wood', None, (0.45, 0.32, 0.2, 1), 0.9)
    straw = mat('straw', None, (0.86, 0.72, 0.42, 1), 0.95)
    rust = mat('rust', None, (0.5, 0.3, 0.18, 1), 0.9)

    def h(x, y):
        d1 = 3.4 * sin(x * 0.043 + 0.7) * cos(y * 0.031)
        d2 = 1.7 * sin((x * 0.7 + y * 0.55) * 0.052 + 1.4)
        d3 = 0.8 * sin(x * 0.19 + y * 0.13)
        base = d1 + d2 + d3
        # 近景微起伏
        crest = 0.9 * smoothstep(-14, -40, y) * (0.6 + 0.4 * sin(x * 0.07 + 2.0))
        # 远景缓丘
        far = 2.6 * smoothstep(24, 62, y) * (0.7 + 0.3 * cos(x * 0.05))
        # 铁路走廊压平
        band = smoothstep(4.0, 9.0, abs(y - 10))
        return -1.2 + base * band + 0.15 + crest + far

    terrain('terrain_main', 170, 74, h, sand, uv_scale=9.0)

    # 盐霜洼地：地表盐结皮（可疑点对应的美术素材）
    saltm1 = mat('salt1', 'salt', (0.94, 0.92, 0.88, 1), 0.9, uv_scale=0.6)
    blob_patch('saltflat', 30, -22, 5.6, 3.9, saltm1, h, lift=0.07, seed=6, rough=0.3)
    blob_patch('saltflat_b', 34.5, -18.5, 2.8, 2.0, saltm1, h, lift=0.08, seed=9, rough=0.34)

    # 铁路路基
    box('embank', (120, 7.0, 2.2), (0, 10, -0.6), gravel)
    # 枕木与钢轨
    for i in range(-58, 59, 2):
        box('sleeper_%d' % i, (0.55, 4.4, 0.35), (i, 10, 0.62), wood)
    box('rail_l', (120, 0.28, 0.3), (0, 8.1, 0.95), metal)
    box('rail_r', (120, 0.28, 0.3), (0, 11.9, 0.95), metal)

    # 草方格沙障（示范格，放在铁路北侧远处，避免遮挡镜头）——属于 B 方案组
    for gx in range(-40, -18, 2):
        box('B_cz_h_%d' % gx, (0.14, 16, 0.45), (gx, 30, h(gx, 30) + 0.22), straw)
    for gy in range(22, 38, 2):
        box('B_cz_v_%d' % gy, (22, 0.14, 0.45), (-29, gy, h(-29, gy) + 0.22), straw)

    # 提水泵房
    px, py = 26, -18
    pz = h(px, py)
    box('pump_base', (7, 7, 0.6), (px, py, pz + 0.3), concrete)
    box('pump_house', (5.6, 5.6, 3.6), (px, py, pz + 2.1), concrete)
    box('pump_roof', (6.4, 6.4, 0.5), (px, py, pz + 4.1), metal)
    box('pump_door', (1.6, 0.25, 2.2), (px, py - 2.82, pz + 1.4), wood)
    cylinder('well_pipe', 0.35, 6.0, (px + 3.6, py + 2.4, pz + 2.2), rust)

    # 井口与压水井
    wx, wy = -8, -26
    wz = h(wx, wy)
    cylinder('well_ring', 1.5, 0.9, (wx, wy, wz + 0.45), concrete, seg=12)
    cylinder('well_pole', 0.16, 3.2, (wx, wy, wz + 2.1), wood, seg=6)

    # 零散风蚀砾石（基础地貌）
    for i, (gx, gy, s) in enumerate([(-16, 6, 1.2), (4, -8, 0.9), (-28, -4, 1.5),
                                    (14, 22, 1.1), (32, 4, 1.3), (-24, 26, 0.8)]):
        box('gravel_%d' % i, (s * 1.8, s * 1.4, s * 0.7), (gx, gy, h(gx, gy) + s * 0.3), gravel,
            rot=(0, 0, i * 0.7))

    # ---------------------------------------------------------- 分支场景物件组
    bush_m = mat('bushg', None, (0.26, 0.42, 0.24, 1), 0.95)
    dead_m = mat('deadw', None, (0.36, 0.29, 0.21, 1), 0.95)
    grass_m = mat('grassm', 'grass', (0.34, 0.44, 0.26, 1), 0.95, uv_scale=0.5)
    pipe_m = mat('dpipe', None, (0.14, 0.16, 0.17, 1), 0.6)
    sail_m = mat('sail', None, (0.72, 0.62, 0.44, 1), 0.95)

    def bush(name, x, y, s=1.0):
        z = h(x, y)
        cylinder(name + '_stem', 0.16 * s, 0.8 * s, (x, y, z + 0.4 * s), dead_m, seg=5)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.95 * s,
                                             location=(x, y, z + 1.15 * s))
        ob = bpy.context.object
        ob.name = name
        ob.scale = (1.15, 1.05, 0.8)
        ob.data.materials.append(bush_m)
        return ob

    def deadbush(name, x, y, s=1.0):
        z = h(x, y)
        for k in range(5):
            a = k / 5 * 2 * pi + x * 0.3
            ob = cylinder('%s_b%d' % (name, k), 0.055 * s, 1.5 * s,
                          (x, y, z + 0.7 * s), dead_m, seg=4)
            ob.rotation_euler = (0.5 * sin(a), 0.5 * cos(a), 0)
        return None

    # ---- A 基线：气象观测塔、样方框、观测桩
    tx, ty = -44, 26
    tz = h(tx, ty)
    cylinder('A_tower_leg', 0.22, 9.0, (tx, ty, tz + 4.5), metal, seg=6)
    for k in range(4):
        box('A_tower_ring_%d' % k, (1.8, 1.8, 0.08), (tx, ty, tz + 1.6 + k * 2.2), metal)
    box('A_tower_box', (1.2, 1.2, 0.9), (tx, ty, tz + 9.4), concrete)
    cylinder('A_tower_cup', 0.06, 1.1, (tx + 0.9, ty, tz + 9.4), metal, seg=4, axis='X')
    cylinder('A_tower_cup2', 0.06, 1.1, (tx, ty + 0.9, tz + 9.4), metal, seg=4, axis='Y')
    for i, (qx, qy) in enumerate([(-30, 22), (-27, 26), (-24, 21)]):
        qz = h(qx, qy)
        box('A_quadrat_%d_a' % i, (3.0, 0.1, 0.12), (qx, qy, qz + 0.1), wood)
        box('A_quadrat_%d_b' % i, (0.1, 3.0, 0.12), (qx, qy, qz + 0.1), wood)
    for i, (sx, sy) in enumerate([(-30, 16), (-6, 20), (18, 14)]):
        sz = h(sx, sy)
        cylinder('A_stake_%d' % i, 0.13, 2.4, (sx, sy, sz + 1.2), wood, seg=5)
        box('A_stake_flag_%d' % i, (0.9, 0.05, 0.5), (sx + 0.5, sy, sz + 2.1), rust)

    # ---- B 工程固沙：草方格阵 + 立式沙障排 + 灌木带 + 滴灌主管
    for gx in range(-34, 35, 3):
        box('B_grid_v_%d' % gx, (0.12, 46, 0.42), (gx, 12, h(gx, 12) + 0.2), straw)
    for gy in range(-10, 35, 3):
        box('B_grid_h_%d' % gy, (70, 0.12, 0.42), (0, gy, h(0, gy) + 0.2), straw)
    for i, fy in enumerate((2, -6, 20, 28)):
        fx = -30 + i * 14
        for k in range(9):
            box('B_fence_v_%d_%d' % (i, k), (0.1, 0.1, 1.9),
                (fx - 8 + k * 2, fy, h(fx - 8 + k * 2, fy) + 0.95), sail_m)
        box('B_fence_rail_%d' % i, (16, 0.08, 0.14), (fx, fy, h(fx, fy) + 1.55), straw)
        box('B_fence_rail2_%d' % i, (16, 0.08, 0.14), (fx, fy, h(fx, fy) + 0.9), straw)
    for i, gy in enumerate((-8, 0, 8, 16, 24)):
        for k in range(8):
            gx = -36 + k * 10 + (i % 2) * 3
            bush('B_bush_%d_%d' % (i, k), gx, gy, 0.85 + 0.1 * ((i + k) % 3))
    box('B_drip_main', (72, 0.5, 0.14), (0, 17, h(0, 17) + 0.35), pipe_m)
    for i in range(6):
        box('B_drip_branch_%d' % i, (0.22, 26, 0.1), (-32 + i * 12, 4, h(-32 + i * 12, 4) + 0.3), pipe_m)
    box('B_rail_clean', (118, 7.0, 0.1), (0, 10, 0.5), gravel)

    # ---- C 封育恢复：围栏 + 轮牧牌 + 返青草斑 + 幼苗 + 灌木
    for k in range(11):
        x = -52 + k * 4.2
        cylinder('C_fence_post_n_%d' % k, 0.12, 1.9, (x, 36, h(x, 36) + 0.95), wood, seg=4)
        cylinder('C_fence_post_s_%d' % k, 0.12, 1.9, (x, 4, h(x, 4) + 0.95), wood, seg=4)
    for k in range(8):
        y = 4 + k * 4.0
        cylinder('C_fence_post_w_%d' % k, 0.12, 1.9, (-52, y, h(-52, y) + 0.95), wood, seg=4)
    box('C_fence_wire_n', (42, 0.06, 0.06), (-31, 36, h(-31, 36) + 1.5), metal)
    box('C_fence_wire_n2', (42, 0.06, 0.06), (-31, 36, h(-31, 36) + 0.95), metal)
    box('C_fence_wire_s', (42, 0.06, 0.06), (-31, 4, h(-31, 4) + 1.5), metal)
    box('C_fence_wire_w', (0.06, 32, 0.06), (-52, 20, h(-52, 20) + 1.5), metal)
    sx2, sy2 = -47, 8
    cylinder('C_sign_post', 0.14, 2.6, (sx2, sy2, h(sx2, sy2) + 1.3), wood, seg=4)
    box('C_sign_board', (2.6, 0.16, 1.5), (sx2, sy2, h(sx2, sy2) + 2.4), sail_m)
    for i in range(26):
        gx = -50 + (i % 7) * 6.5
        gy = 7 + (i // 7) * 8
        box('C_grass_%d' % i, (4.6, 3.2, 0.1), (gx, gy, h(gx, gy) + 0.08), grass_m)
    for i in range(9):
        bush('C_shrub_%d' % i, -46 + i * 4.4, 30, 1.05)
    for i in range(8):
        box('C_seedling_%d' % i, (0.3, 0.3, 0.9), (-40 + i * 4, 12, h(-40 + i * 4, 12) + 0.45), bush_m)

    # ---- D 退化：井群抽水 + 枯死灌木带 + 沙丘舌掩埋铁路 + 裸地
    for i, (dx, dy) in enumerate([(-16, -30), (-6, -32), (4, -30)]):
        dz = h(dx, dy)
        cylinder('D_well_head_%d' % i, 0.5, 1.2, (dx, dy, dz + 0.6), concrete, seg=8)
        cylinder('D_well_pipe_%d' % i, 0.18, 4.2, (dx, dy, dz + 2.6), rust, seg=5)
        box('D_well_motor_%d' % i, (1.4, 1.0, 0.9), (dx + 1.1, dy, dz + 0.9), metal)
    for i in range(10):
        deadbush('D_dead_%d' % i, -34 + (i % 5) * 9, 2 + (i // 5) * 12, 1.0)
    # 舌状积沙覆盖铁路
    def tongue(name, cx, cy, w, d, hh):
        verts, faces, uvs = [], [], []
        nx, ny = 12, 8
        for j in range(ny + 1):
            for i in range(nx + 1):
                u = i / nx * 2 - 1
                v = j / ny * 2 - 1
                px_, py_ = cx + u * w / 2, cy + v * d / 2
                t = max(0.0, 1.0 - u * u * 0.62 - v * v * 0.92)
                z = h(px_, py_) + hh * (t ** 0.6)
                verts.append((px_, py_, z))
                uvs.append((u * 2.2, v * 2.2))
        for j in range(ny):
            for i in range(nx):
                a = j * (nx + 1) + i
                faces.append((a, a + 1, a + nx + 2, a + nx + 1))
        return mesh_obj(name, verts, faces, sand, uvs=uvs)

    tongue('D_dune_tongue', -12, 10, 46, 34, 6.4)
    for i in range(3):
        box('D_sandridge_%d' % i, (10.0, 3.0, 1.1), (-30 + i * 10, 6 + i * 5,
                                                      h(-30 + i * 10, 6 + i * 5) + 0.5), sand2,
            rot=(0, 0, i * 0.5))


# ---------------------------------------------------------------- 第二关：灌区盐碱地
def build_level2():
    soil = mat('soil2', 'soil', (0.6, 0.5, 0.38, 1), 0.95, uv_scale=0.25)
    saltm = mat('saltm', 'salt', (0.9, 0.89, 0.85, 1), 0.9, uv_scale=0.4)
    crop = mat('crop', 'crop', (0.45, 0.55, 0.3, 1), 0.95, uv_scale=0.5)
    water = mat('water', 'water', (0.3, 0.5, 0.6, 1), 0.25, uv_scale=0.4)
    concrete = mat('concrete2', 'concrete', (0.65, 0.63, 0.58, 1), 0.9, uv_scale=0.3)
    wood = mat('wood2', None, (0.45, 0.34, 0.22, 1), 0.92)
    brick = mat('brick', None, (0.62, 0.36, 0.28, 1), 0.95)

    def h(x, y):
        return -0.4 + 0.5 * sin(x * 0.03) * cos(y * 0.025)

    terrain('terrain_main', 170, 60, h, soil, uv_scale=10.0)

    def field_patch(name, cx, cy, rx, ry, material, z=0.255, seed=0):
        """田面盐斑：贴在耕作面上的不规则结皮，避免方形贴片感。"""
        return blob_patch(name, cx, cy, rx, ry, material, lambda px, py: z, lift=0.0,
                          seg=16, seed=seed, rough=0.32)

    # 田块（抬高 0.3 的耕作面 + 田埂）
    for j in range(-3, 4):
        for i in range(-3, 4):
            cx, cy = i * 20 + 4, j * 20 + 2
            w, d = 16.5, 16.5
            box('field_%d_%d' % (i, j), (w, d, 0.35), (cx, cy, 0.05), crop)
            box('ridge_x_%d_%d' % (i, j), (w + 1.0, 0.9, 0.6), (cx, cy + d / 2 + 0.3, 0.2), soil)
            box('ridge_y_%d_%d' % (i, j), (0.9, d + 1.0, 0.6), (cx + w / 2 + 0.3, cy, 0.2), soil)
            # 盐斑
            if (i + j) % 3 == 0:
                field_patch('saltpat_%d_%d' % (i, j), cx - 2, cy + 2, 2.9, 2.6, saltm,
                            seed=i * 3 + j)

    # 田面盐颗粒：大量很小的白色碎晶，整片田分散（合并成一个网格，避免绘制开销）
    def rnd(a, b):
        return (math.sin(a * 12.9898 + b * 78.233 + 7.7) * 43758.5453) % 1.0

    verts, faces, uvs = [], [], []
    grainm = mat('saltgrain', None, (0.95, 0.94, 0.90, 1), 0.7)
    for j in range(-3, 4):
        for i in range(-3, 4):
            cx, cy = i * 20 + 4, j * 20 + 2
            for k in range(30):
                u, v = rnd(i * 9 + j, k + 1), rnd(i * 5 + k, j * 13 + 2)
                sw = 0.14 + rnd(i + k, j + k) * 0.34
                sd = 0.12 + rnd(k + 3, i + j) * 0.28
                px = cx + (u - 0.5) * 14.6
                py = cy + (v - 0.5) * 14.6
                ang = rnd(i + j, k) * pi
                ca, sa = cos(ang), sin(ang)
                n = len(verts)
                for sx, sy in ((-sw / 2, -sd / 2), (sw / 2, -sd / 2),
                               (sw / 2, sd / 2), (-sw / 2, sd / 2)):
                    verts.append((px + sx * ca - sy * sa, py + sx * sa + sy * ca, 0.238))
                    uvs.append(((sx / sw + 0.5), (sy / sd + 0.5)))
                faces.append((n, n + 1, n + 2, n + 3))
    mesh_obj('salt_grains', verts, faces, grainm, uvs=uvs)

    # 引黄灌溉渠（东西向）
    box('canal_bed', (170, 7, 0.4), (0, -44, -1.2), water)
    box('canal_wall_n', (170, 1.2, 1.6), (0, -40.2, -0.2), concrete)
    box('canal_wall_s', (170, 1.2, 1.6), (0, -47.8, -0.2), concrete)

    # 排水沟（南北向，深 2 m 的槽）
    box('drain_bed', (6, 170, 0.4), (52, 0, -2.0), water)
    box('drain_edge_w', (1.0, 170, 1.8), (48.6, 0, -1.0), soil)
    box('drain_edge_e', (1.0, 170, 1.8), (55.4, 0, -1.0), soil)

    # 泵站
    px, py = -58, -46
    box('pump_base2', (9, 9, 0.7), (px, py, 0.0), concrete)
    box('pump_body2', (7, 7, 4.2), (px, py, 2.4), concrete)
    box('pump_roof2', (8, 8, 0.5), (px, py, 4.7), mat('roof2', None, (0.4, 0.42, 0.44, 1), 0.7))
    cylinder('pump_pipe2', 0.5, 12, (px + 5.2, py, 1.2), concrete, seg=8, axis='Z')

    # 村舍
    for i, (hx, hy) in enumerate([(70, 34), (80, 28), (72, 22)]):
        box('house2_%d' % i, (7, 6, 3.4), (hx, hy, 1.6), brick)
        box('roof2_%d' % i, (7.8, 6.8, 0.4), (hx, hy, 3.5), mat('roofc', None, (0.35, 0.35, 0.36, 1), 0.8))

    # 防护林带（杨树，用低模树干 + 球冠）
    tree = mat('treeg', None, (0.28, 0.42, 0.26, 1), 0.9)
    trunk = mat('trunk', None, (0.34, 0.26, 0.18, 1), 0.95)
    for i in range(-5, 6):
        x = i * 12 + 3
        cylinder('pop_trunk_%d' % i, 0.28, 7.0, (x, 26, 3.4), trunk, seg=5)
        cylinder('pop_crown_%d' % i, 2.1, 9.0, (x, 26, 7.0), tree, seg=7)

    # ---------------------------------------------------------- 场景变体组
    crop_dark = mat('crop_dark', 'crop', (0.30, 0.42, 0.22, 1), 0.95, uv_scale=0.5)
    straw2 = mat('straw2', None, (0.85, 0.75, 0.46, 1), 0.95)
    crop_row = mat('crop_row', None, (0.26, 0.44, 0.22, 1), 0.9)
    film = mat('film', None, (0.86, 0.90, 0.92, 1), 0.3)
    rust2 = mat('rust2', None, (0.46, 0.28, 0.16, 1), 0.9)

    def fctr(fi, fj):
        return (fi * 20 + 4, fj * 20 + 2)

    # ---- A 基线：田面重度盐结皮 + 两条浅排水土沟（无工程措施）
    for k, (fi, fj) in enumerate([(-2, -2), (0, -1), (1, 0), (2, 1),
                                  (-1, 2), (-3, 0), (3, -1), (0, 3)]):
        fx, fy = fctr(fi, fj)
        field_patch('A_crust_%d' % k, fx + 3.0, fy - 3.0, 2.9, 2.7, saltm, seed=k + 4)
    for i, gy in enumerate((-28, 12)):
        ridge('A_ditch_bed_%d' % i, -62, gy, 70, gy, 1.5, 0.03, soil, h, seg=18, uv_scale=0.2)
        ridge('A_ditch_bank_n_%d' % i, -62, gy + 1.2, 70, gy + 1.2, 0.6, 0.55, soil, h, seg=18,
              uv_scale=0.2)
        ridge('A_ditch_bank_s_%d' % i, -62, gy - 1.2, 70, gy - 1.2, 0.6, 0.55, soil, h, seg=18,
              uv_scale=0.2)

    # ---- B 排水洗盐：U 型混凝土排水沟网 + 沟内水面 + 排水口 + 洗盐后深色田面
    for i, gy in enumerate((-28, -8, 12, 32)):
        ridge('B_dr_h%d_slab' % i, -65, gy, 73, gy, 1.8, 0.10, concrete, h, seg=22)
        ridge('B_dr_h%d_wall_n' % i, -65, gy + 1.1, 73, gy + 1.1, 0.6, 0.85, concrete, h, seg=22)
        ridge('B_dr_h%d_wall_s' % i, -65, gy - 1.1, 73, gy - 1.1, 0.6, 0.85, concrete, h, seg=22)
        ridge('B_dr_h%d_water' % i, -64, gy, 72, gy, 1.2, 0.17, water, h, seg=22)
    for i, gx in enumerate((-26, -6, 14, 34)):
        ridge('B_dr_v%d_slab' % i, gx, -56, gx, 60, 1.8, 0.10, concrete, h, seg=22)
        ridge('B_dr_v%d_wall_e' % i, gx + 1.1, -56, gx + 1.1, 60, 0.6, 0.85, concrete, h, seg=22)
        ridge('B_dr_v%d_wall_w' % i, gx - 1.1, -56, gx - 1.1, 60, 0.6, 0.85, concrete, h, seg=22)
        ridge('B_dr_v%d_water' % i, gx, -55, gx, 59, 1.2, 0.17, water, h, seg=22)
    box('B_outlet_box', (3.2, 3.2, 1.6), (58, -28, 0.0), concrete)
    cylinder('B_outlet_pipe', 0.55, 4.0, (60.6, -28, -0.2), concrete, seg=8, axis='X')
    for k, (fi, fj) in enumerate([(-2, 1), (0, 0), (2, -2), (-1, -1), (1, 2), (3, 0)]):
        fx, fy = fctr(fi, fj)
        box('B_field_dark_%d' % k, (15.5, 15.5, 0.04), (fx, fy, 0.245), crop_dark)

    # ---- C 节水控盐：秸秆覆盖条带 + 耐盐作物行 + 覆膜浅沟
    for k, (fi, fj) in enumerate([(-1, 0), (1, -2), (-3, 1)]):
        fx, fy = fctr(fi, fj)
        for r in range(4):
            box('C_straw_%d_%d' % (k, r), (13.0, 1.2, 0.08),
                (fx, fy - 5.4 + r * 3.6, 0.27), straw2)
    for k, (fi, fj) in enumerate([(0, 1), (2, 0), (-2, -1)]):
        fx, fy = fctr(fi, fj)
        for r in range(4):
            box('C_row_%d_%d' % (k, r), (13.0, 0.4, 0.18),
                (fx, fy - 5.0 + r * 3.4, 0.30), crop_row)
    ridge('C_film_bed', -62, -28, 70, -28, 1.6, 0.03, soil, h, seg=18, uv_scale=0.2)
    ridge('C_film_bank_n', -62, -26.8, 70, -26.8, 0.6, 0.55, soil, h, seg=18, uv_scale=0.2)
    ridge('C_film_bank_s', -62, -29.2, 70, -29.2, 0.6, 0.55, soil, h, seg=18, uv_scale=0.2)
    ridge('C_film_sheet', -63, -28, 71, -28, 1.5, 0.12, film, h, seg=18, uv_scale=0.2)

    # ---- D 退化：蒸发池 + 返盐白斑扩大 + 废弃抽水泵
    ex, ey = 34, -30
    box('D_evap_rim_n', (7.2, 0.8, 1.0), (ex, ey + 3.0, 0.15), soil)
    box('D_evap_rim_s', (7.2, 0.8, 1.0), (ex, ey - 3.0, 0.15), soil)
    box('D_evap_rim_w', (0.8, 6.0, 1.0), (ex - 3.2, ey, 0.15), concrete)
    box('D_evap_rim_e', (0.8, 6.0, 1.0), (ex + 3.2, ey, 0.15), concrete)
    box('D_evap_salt', (6.2, 5.4, 0.12), (ex, ey, -0.02), saltm)
    box('D_evap_water', (3.6, 2.8, 0.06), (ex - 0.6, ey + 0.8, 0.06), water)
    for k, (fi, fj) in enumerate([(-3, -1), (-1, 1), (1, -1), (3, 1),
                                  (0, -3), (2, 2), (-2, 0), (1, 3)]):
        fx, fy = fctr(fi, fj)
        field_patch('D_crust_%d' % k, fx - 1.2, fy + 1.6, 3.7, 3.2, saltm, seed=k + 11)
    box('D_pump_base', (2.6, 2.6, 1.1), (44, -34, -0.35), concrete, rot=(0.10, 0.06, 0.4))
    box('D_pump_body', (1.7, 1.3, 1.0), (44, -34, 0.35), rust2, rot=(0.12, 0.05, 0.4))
    cylinder('D_pump_pipe', 0.28, 5.0, (44.2, -34.6, 1.9), rust2, seg=6)
    cylinder('D_pump_pipe2', 0.22, 3.6, (43.6, -33.2, 0.6), concrete, seg=6, axis='Y')


# ---------------------------------------------------------------- 第三关：喀斯特
def build_level3():
    soil = mat('soil3', 'soil', (0.55, 0.46, 0.36, 1), 0.95, uv_scale=0.25)
    grass = mat('grass3', 'grass', (0.45, 0.5, 0.3, 1), 0.95, uv_scale=0.3)
    rock = mat('karst3', 'karst', (0.78, 0.78, 0.72, 1), 0.9, uv_scale=0.35)
    concrete = mat('conc3', 'concrete', (0.66, 0.64, 0.6, 1), 0.9, uv_scale=0.3)
    tile = mat('tile3', None, (0.36, 0.36, 0.38, 1), 0.85)
    redsoil = mat('redsoil3', 'redsoil', (0.55, 0.34, 0.25, 1), 0.95, uv_scale=0.3)

    def h(x, y):
        # 由西北向东南下降的喀斯特坡面
        base = -x * 0.09 - y * 0.05
        rough = 1.2 * sin(x * 0.09) * cos(y * 0.07) + 0.7 * sin((x + y) * 0.13)
        return base + rough

    terrain('terrain_main', 180, 80, h, grass, uv_scale=9.0)

    # 峰丛：锥状喀斯特山体
    def peak(name, cx, cy, r, hh, seg=16, rings=6):
        verts, faces, uvs = [], [], []
        for ri in range(rings + 1):
            t = ri / rings
            rr = r * (1 - t) ** 1.35
            z = hh * t
            for si in range(seg):
                a = si / seg * 2 * pi
                wob = 1.0 + 0.12 * sin(a * 3 + cx) + 0.08 * cos(a * 5 + cy)
                verts.append((cx + cos(a) * rr * wob, cy + sin(a) * rr * wob, z + h(cx, cy) - 1.0))
                uvs.append((a / (2 * pi) * r * 0.7, z * 0.35))
        for ri in range(rings):
            for si in range(seg):
                a = ri * seg + si
                b = ri * seg + (si + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        return mesh_obj(name, verts, faces, rock, uvs=uvs)

    for i, (cx, cy, r, hh) in enumerate([
        (-52, 58, 20, 40), (-22, 70, 16, 34), (14, 62, 22, 46),
        (46, 74, 15, 30), (-70, 34, 14, 28), (58, 46, 13, 24),
    ]):
        peak('peak_%d' % i, cx, cy, r, hh)

    # 坡改梯：沿等高线的窄台阶（B 方案：坡改梯 + 经果林）
    for i, yy in enumerate(range(-60, 30, 7)):
        z = h(-30, yy)
        box('B_terrace_%d' % i, (52, 6.2, 1.4), (-30, yy, z - 0.2), soil)
        box('B_terrace_edge_%d' % i, (52, 0.7, 1.9), (-30, yy - 3.0, z + 0.1), rock)

    # 山脚蓄水池
    px, py = 30, -54
    box('B_pool_base', (26, 18, 0.5), (px, py, h(px, py) - 1.4), concrete)
    box('B_pool_water', (23, 15, 0.4), (px, py, h(px, py) - 0.9),
        mat('w3', 'water', (0.3, 0.5, 0.6, 1), 0.2, uv_scale=0.5))

    # 村舍（石板房）：台基 + 石墙 + 转角石 + 双坡瓦顶 + 门窗 + 烟囱
    wallm = mat('wall3a', 'concrete', (0.82, 0.78, 0.70, 1), 0.95, uv_scale=0.32)
    quoinm = mat('quoin3', 'karst', (0.74, 0.72, 0.66, 1), 0.9, uv_scale=0.5)
    slatem = mat('slate3', 'concrete', (0.52, 0.50, 0.47, 1), 0.9, uv_scale=0.45)
    ridgem = mat('ridge3', None, (0.30, 0.28, 0.26, 1), 0.9)
    woodb = mat('wood3b', None, (0.36, 0.26, 0.18, 1), 0.95)
    glassm = mat('glass3', None, (0.18, 0.25, 0.28, 1), 0.3)
    slabm = mat('slab3', 'rock', (0.66, 0.64, 0.60, 1), 0.95, uv_scale=0.7)
    wallm2 = mat('wall3b', 'karst', (0.70, 0.68, 0.62, 1), 0.92, uv_scale=0.55)
    slatem2 = mat('slate3b', 'concrete', (0.40, 0.39, 0.37, 1), 0.9, uv_scale=0.32)
    thatch = mat('thatch3', 'gravel', (0.78, 0.66, 0.44, 1), 0.95, uv_scale=1.2)

    def stone_house(pre, hx, hy, w=9.0, d=7.0, wall_h=4.2, rot=0.0, rise=2.3,
                    wall_mat=None, roof_mat=None, chimney=True, porch=False):
        wall_mat = wall_mat if wall_mat is not None else wallm
        roof_mat = roof_mat if roof_mat is not None else slatem
        # 台基压到四角最低地形，避免一侧悬空、一侧埋墙
        z0 = min(h(hx + dx, hy + dy) for dx in (-w * .5, 0.0, w * .5)
                 for dy in (-d * .5, 0.0, d * .5)) - 0.45
        cr, sr = cos(rot), sin(rot)

        def P(lx, ly, lz):
            return (hx + lx * cr - ly * sr, hy + lx * sr + ly * cr, z0 + lz)

        base_z = 0.9
        # 台基
        box(pre + '_plinth', (w + 1.1, d + 1.1, base_z), P(0, 0, base_z * .5), slabm, rot=(0, 0, rot))
        # 墙体
        box(pre + '_wall', (w, d, wall_h), P(0, 0, base_z + wall_h * .5), wall_mat, rot=(0, 0, rot))
        # 转角石与檐下木腰线
        for i, (qx, qy) in enumerate([(-w * .5, -d * .5), (w * .5, -d * .5),
                                      (-w * .5, d * .5), (w * .5, d * .5)]):
            box(pre + '_quoin_%d' % i, (0.9, 0.9, wall_h), P(qx, qy, base_z + wall_h * .5),
                quoinm, rot=(0, 0, rot))
        box(pre + '_band', (w + 0.14, d + 0.14, 0.22), P(0, 0, base_z + wall_h - 0.42),
            woodb, rot=(0, 0, rot))
        # 山墙三角
        gv = [(-w * .5, -d * .5, 0), (w * .5, -d * .5, 0), (0, -d * .5, rise),
              (-w * .5, d * .5, 0), (w * .5, d * .5, 0), (0, d * .5, rise)]
        gf = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
        mesh_obj(pre + '_gable', [P(vx, vy, base_z + wall_h + vz) for vx, vy, vz in gv],
                 [tuple(f) for f in gf], quoinm)
        # 双坡瓦顶（带出檐）
        over, half = 0.95, w * .5 + 0.95
        slab_len = math.hypot(half, rise)
        ang = math.atan2(rise, half)
        for sgn in (-1, 1):
            box(pre + '_roof_%d' % (1 if sgn > 0 else 0), (slab_len, d + over * 2, 0.26),
                P(sgn * half * .5, 0, base_z + wall_h + rise * .5 - 0.08),
                roof_mat, rot=(0, sgn * ang, rot))
        # 屋脊
        box(pre + '_ridge', (0.46, d + over * 2 + 0.2, 0.34),
            P(0, 0, base_z + wall_h + rise + 0.04), ridgem, rot=(0, 0, rot))
        # 烟囱
        if chimney:
            box(pre + '_chimney', (0.9, 0.9, 1.9),
                P(w * .26, -d * .18, base_z + wall_h + rise * .55), quoinm, rot=(0, 0, rot))
            box(pre + '_chimcap', (1.15, 1.15, 0.22),
                P(w * .26, -d * .18, base_z + wall_h + rise * .55 + 1.02), ridgem, rot=(0, 0, rot))
        # 门窗开在朝向镜头的一面（Blender -y 面）
        door_y = -d * .5 - 0.06
        box(pre + '_door', (1.7, 0.26, 2.6), P(0, door_y, base_z + 1.3), woodb, rot=(0, 0, rot))
        box(pre + '_lintel', (2.4, 0.34, 0.3), P(0, door_y, base_z + 2.72), quoinm, rot=(0, 0, rot))
        box(pre + '_step', (2.8, 1.1, 0.22), P(0, -d * .5 - 0.72, 0.12), slabm, rot=(0, 0, rot))
        for wi, wx in enumerate((-w * .3, w * .3)):
            box(pre + '_winf_%d' % wi, (1.9, 0.3, 1.7), P(wx, door_y, base_z + 2.45),
                quoinm, rot=(0, 0, rot))
            box(pre + '_wing_%d' % wi, (1.5, 0.34, 1.3), P(wx, door_y - 0.02, base_z + 2.45),
                glassm, rot=(0, 0, rot))
            box(pre + '_wins_%d' % wi, (2.2, 0.42, 0.18), P(wx, door_y, base_z + 1.55),
                quoinm, rot=(0, 0, rot))
        # 主屋带前廊：石台 + 木柱 + 挑檐
        if porch:
            box(pre + '_porch', (w * .8, 2.0, 0.3), P(0, -d * .5 - 1.05, 0.55), slabm, rot=(0, 0, rot))
            for pi, px_ in enumerate((-w * .34, 0, w * .34)):
                cylinder(pre + '_post_%d' % pi, 0.15, 2.7,
                         P(px_, -d * .5 - 1.7, base_z + 1.05), woodb, seg=6)
            box(pre + '_eave', (w * .86, 0.26, 0.2), P(0, -d * .5 - 1.7, base_z + 2.55),
                woodb, rot=(0, 0, rot))

    # 村舍沿两条缓坡台地错落布置，房前留巷道，避免挤在一起
    stone_house('h3_0', -14, -64, 10.4, 7.4, 4.4, 0.03, 2.5,
                wall_mat=wallm, roof_mat=slatem, chimney=True, porch=True)
    stone_house('h3_1', 6, -66, 8.4, 6.2, 3.9, -0.16, 2.1,
                wall_mat=wallm2, roof_mat=slatem2, chimney=False)
    stone_house('h3_2', -30, -72, 8.8, 6.4, 4.0, 0.20, 2.2,
                wall_mat=wallm, roof_mat=thatch, chimney=True)
    stone_house('h3_3', -6, -77.5, 7.4, 5.6, 3.7, 0.04, 1.9,
                wall_mat=wallm2, roof_mat=slatem2, chimney=False)
    stone_house('h3_4', 20, -71, 7.8, 6.0, 3.8, -0.10, 2.0,
                wall_mat=wallm, roof_mat=slatem, chimney=True)

    # 侧屋 / 牛棚：单坡石板顶
    bx0, by0 = 15, -57.5
    bz = min(h(bx0 + dx, by0 + dy) for dx in (-3, 3) for dy in (-2.4, 2.4)) - 0.35
    box('barn_wall', (6.0, 4.6, 2.8), (bx0, by0, bz + 1.4), wallm2)
    box('barn_roof', (6.6, 5.4, 0.22), (bx0, by0 - 0.4, bz + 3.1), slatem,
        rot=(-0.16, 0, 0))
    box('barn_door', (2.2, 0.2, 2.2), (bx0, by0 - 2.36, bz + 1.1), woodb)

    # 院墙（沿屋前一线，留两处院门）
    for k, (x0, y0, x1, y1) in enumerate([(-40, -57, -8, -57), (2, -57, 26, -57),
                                          (-40, -57, -40, -74), (26, -57, 26, -74)]):
        length = math.hypot(x1 - x0, y1 - y0)
        steps = max(2, int(length / 3.2))
        for s in range(steps):
            t = (s + .5) / steps
            wx, wy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            box('cwall_%d_%d' % (k, s), (3.2, 0.55, 1.0), (wx, wy, h(wx, wy) + 0.42), slabm,
                rot=(0, 0, math.atan2(y1 - y0, x1 - x0)))
    for i, (gx, gy) in enumerate(((-8, -57), (2, -57), (-40, -57), (26, -57))):
        box('gate_%d' % i, (1.2, 1.2, 2.0), (gx, gy, h(gx, gy) + 0.9), quoinm)

    # 柴垛：横着码起来的圆木，分放两处屋侧
    for i, (wx, wy) in enumerate([(-20, -59.5), (12, -63.5)]):
        for r in range(3):
            for c in range(3 - r):
                cylinder('firewood_%d_%d_%d' % (i, r, c), 0.24, 2.4,
                         (wx + c * 0.55 + r * 0.27, wy, h(wx, wy) + 0.35 + r * 0.48),
                         woodb, seg=6, axis='X')

    # 巷道石板路：从院门分别通到主屋、右屋、后屋
    for pidx, (ax, ay, bx1, by1) in enumerate([(-5, -57, -14, -60.5), (-5, -57, 6, -62.5),
                                               (-5, -57, -6, -74)]):
        steps = 9
        for i in range(steps):
            t = (i + .5) / steps
            px = ax + (bx1 - ax) * t + sin(t * 5 + pidx) * 0.5
            py = ay + (by1 - ay) * t
            box('slabpath_%d_%d' % (pidx, i), (1.6, 1.2, 0.16), (px, py, h(px, py) + 0.07),
                slabm, rot=(0, 0, 0.25 * i + pidx))

    # 封育区围栏（木桩 + 铁丝），作为「封育对比样地」的落点素材
    wfm = mat('wiref', None, (0.46, 0.48, 0.5, 1), 0.6)
    for i in range(7):
        fx = -58 + i * 2.2
        fy = 12 + i * 1.25
        box('fu_post_%d' % i, (0.2, 0.2, 1.5), (fx, fy, h(fx, fy) + 0.55), woodb)
        if i < 6:
            box('fu_wire_%d' % i, (2.3, 0.06, 0.05),
                (fx + 1.1, fy + 0.62, h(fx, fy) + 1.15), wfm, rot=(0, 0, -0.52))
            box('fu_wire_b_%d' % i, (2.3, 0.06, 0.05),
                (fx + 1.1, fy + 0.62, h(fx, fy) + 0.7), wfm, rot=(0, 0, -0.52))

    # 裸露石芽
    for i, (sx, sy, s) in enumerate([(-40, -10, 1.6), (-18, 0, 1.2), (-34, 16, 2.0),
                                    (-52, -24, 1.4), (2, 12, 1.7), (-24, -28, 1.1)]):
        boulder('stone_%d' % i, sx, sy, s * 2.6, s * 2.1, s * 1.5, rock, h, seed=i + 2)

    # ---------------------------------------------------------- 场景变体组
    fruit = mat('fruitg', None, (0.20, 0.36, 0.20, 1), 0.9)
    ftrunk = mat('trunk3', None, (0.30, 0.24, 0.17, 1), 0.95)
    wood3 = mat('wood3', None, (0.42, 0.32, 0.2, 1), 0.95)
    wire3 = mat('wire3', None, (0.46, 0.48, 0.5, 1), 0.6)
    shrubg3 = mat('shrubg3', None, (0.24, 0.40, 0.24, 1), 0.95)
    wall3 = mat('wall3c', None, (0.66, 0.64, 0.60, 1), 0.95)
    gully = mat('gully3', 'soil', (0.38, 0.31, 0.24, 1), 0.98, uv_scale=0.3)

    # ---- A 基线：坡耕地（顺坡垄沟 + 玉米行）+ 村寨前裸地（不规则裸土，边上有碎石）
    tilled = mat('tilled3', 'soil', (0.66, 0.53, 0.40, 1), 0.98, uv_scale=0.5)
    cornm = mat('corn3', 'crop', (0.52, 0.60, 0.34, 1), 0.95, uv_scale=1.4)
    blob_patch('A_field_base', -28, -16, 27, 23, tilled, h, lift=0.03, seg=18, seed=7, rough=0.14)
    for i in range(-6, 7):
        fx = -6 - 2.5 * i
        ridge('A_furrow_%d' % i, fx, -38, fx - 1.6, 6, 0.8, 0.18, soil, h, seg=10, uv_scale=0.3)
        if i % 2 == 0:
            ridge('A_cornrow_%d' % i, fx + 1.15, -36, fx - 0.45, 4, 1.15, 0.34, cornm,
                  h, seg=10, uv_scale=0.5)
    bare = mat('bare3', 'soil', (0.55, 0.46, 0.36, 1), 0.98, uv_scale=0.45)
    for k, (gx, gy, rx, ry) in enumerate([(0, -52, 5.2, 3.8), (-11, -50, 4.2, 3.2),
                                          (-21, -56, 4.6, 3.4), (11, -54, 4.4, 3.0),
                                          (-27, -50, 3.8, 2.8), (6, -45, 3.6, 2.6)]):
        blob_patch('A_bare_%d' % k, gx, gy, rx, ry, bare, h, lift=0.05, seed=k + 1, rough=0.3)
        for si in range(3):
            sxp = gx + math.cos(k + si * 2.1) * rx * 0.8
            syp = gy + math.sin(k + si * 2.1) * ry * 0.8
            box('A_barescatter_%d_%d' % (k, si), (0.7, 0.55, 0.45),
                (sxp, syp, h(sxp, syp) + 0.16), rock, rot=(0, 0, k + si))

    # ---- B 坡改梯 + 经果林：石坎加高 + 梯面果树行
    for i, yy in enumerate(range(-60, 30, 7)):
        z = h(-30, yy)
        box('B_riser_%d' % i, (52, 1.0, 1.9), (-30, yy - 3.45, z + 0.1), rock)
    for r, yy in enumerate((-46, -25, -4)):
        deck = h(-30, yy) + 0.5
        for k in range(5):
            tx = -52 + k * 10.5
            z = max(deck, h(tx, yy) + 0.35)
            cylinder('B_fruit_trunk_%d_%d' % (r, k), 0.16, 1.8, (tx, yy, z + 0.9), ftrunk, seg=5)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.15,
                                                 location=(tx, yy, z + 2.2))
            ob = bpy.context.object
            ob.name = 'B_fruit_crown_%d_%d' % (r, k)
            ob.scale = (1.1, 1.0, 0.9)
            ob.data.materials.append(fruit)

    # ---- C 封育 + 生态移民：围栏 + 灌草恢复斑块 + 无顶空屋
    fx0, fx1, fy0, fy1 = -44, 4, -36, 8
    for k in range(7):
        pxw = fx0 + k * 8
        cylinder('C_post_n_%d' % k, 0.13, 2.0, (pxw, fy1, h(pxw, fy1) + 1.0), wood3, seg=4)
        cylinder('C_post_s_%d' % k, 0.13, 2.0, (pxw, fy0, h(pxw, fy0) + 1.0), wood3, seg=4)
    for k in range(4):
        pyw = fy0 + 8 + k * 8
        cylinder('C_post_w_%d' % k, 0.13, 2.0, (fx0, pyw, h(fx0, pyw) + 1.0), wood3, seg=4)
        cylinder('C_post_e_%d' % k, 0.13, 2.0, (fx1, pyw, h(fx1, pyw) + 1.0), wood3, seg=4)
    for nm, x0, y0, x1, y1 in (('n', fx0, fy1, fx1, fy1), ('s', fx0, fy0, fx1, fy0),
                               ('w', fx0, fy0, fx0, fy1), ('e', fx1, fy0, fx1, fy1)):
        ridge('C_wire_%s_a' % nm, x0, y0, x1, y1, 0.09, 0.09, wire3, h, lift=1.55, seg=12)
        ridge('C_wire_%s_b' % nm, x0, y0, x1, y1, 0.09, 0.09, wire3, h, lift=0.95, seg=12)
    for k, (gx, gy, sw, sd) in enumerate([(-38, 2, 11, 8), (-24, -8, 9, 7), (-10, 4, 8, 6),
                                          (-36, -22, 10, 7), (-18, -28, 9, 6), (-4, -14, 7, 5),
                                          (-30, 6, 6, 5), (-42, -12, 7, 6), (-14, 0, 6, 5)]):
        blob_patch('C_grass_%d' % k, gx, gy, sw * .5, sd * .5, shrubg3 if k % 2 else grass, h,
                   lift=0.06, seed=k + 3, rough=0.26)
    for k, (hx, hy) in enumerate([(14, -62), (-24, -66), (10, -73)]):
        # 断墙残屋：按最低角落地，避免一半埋进坡面
        hz = min(h(hx + dx, hy + dy) for dx in (-2.7, 2.7) for dy in (-2.2, 2.2)) - 0.2
        box('C_empty_n_%d' % k, (5.4, 0.4, 2.6), (hx, hy + 2.3, hz + 1.3), wall3)
        box('C_empty_s_%d' % k, (5.4, 0.4, 2.6), (hx, hy - 2.3, hz + 1.3), wall3)
        box('C_empty_w_%d' % k, (0.4, 4.2, 2.6), (hx - 2.5, hy, hz + 1.3), wall3)
        box('C_empty_e_%d' % k, (0.4, 4.2, 2.6), (hx + 2.5, hy, hz + 1.3), wall3)
        box('C_empty_roofpiece_%d' % k, (3.0, 2.4, 0.3), (hx + 0.4, hy - 0.4, hz + 0.25),
            tile, rot=(0.08, 0.1, 0.3))

    # ---- D 退化：梯田溃坎 + 裸岩扩大 + 坡面冲沟
    for k, ti in enumerate((1, 3, 6, 9, 11)):
        yy = -60 + ti * 7
        bx = -24 + k * 5
        z = h(bx, yy)
        box('D_breach_%d' % k, (9.0, 5.4, 1.5), (bx, yy, z - 0.1), soil)
        blob_patch('D_slump_%d' % k, bx, yy - 4.5, 4.0, 2.6, soil, h, lift=0.06, seed=k + 5, rough=0.3)
    for k, (rx, ry, rw, rd) in enumerate([(-46, 14, 16, 12), (-22, 32, 13, 10), (-58, -16, 14, 10),
                                          (-12, -14, 12, 9), (8, 20, 14, 11), (-34, 40, 12, 9),
                                          (22, 2, 13, 10)]):
        blob_patch('D_rock_%d' % k, rx, ry, rw * .5, rd * .5, rock, h,
                   lift=0.07, seed=k + 9, rough=0.28)
        for si in range(2):
            sx2 = rx + math.cos(k * 1.7 + si * 2.6) * rw * 0.34
            sy2 = ry + math.sin(k * 1.7 + si * 2.6) * rd * 0.34
            boulder('D_rockstone_%d_%d' % (k, si), sx2, sy2, 1.6, 1.2, 0.85, rock, h, seed=k + si * 3)
    for k, gy in enumerate((-24, -6, 8, -40)):
        ridge('D_gully_bed_%d' % k, -60, gy, -12, gy, 1.8, 0.04, gully, h, seg=12, uv_scale=0.25)
        ridge('D_gully_bank_n_%d' % k, -60, gy + 1.6, -12, gy + 1.6, 1.4, 0.6, soil, h, seg=12)
        ridge('D_gully_bank_s_%d' % k, -60, gy - 1.6, -12, gy - 1.6, 1.4, 0.6, soil, h, seg=12)


# ---------------------------------------------------------------- 第四关：河谷
def build_level4():
    grass = mat('g4', 'grass', (0.42, 0.5, 0.3, 1), 0.95, uv_scale=0.3)
    soil = mat('s4', 'soil', (0.55, 0.46, 0.36, 1), 0.95, uv_scale=0.3)
    water = mat('w4', 'water', (0.28, 0.48, 0.58, 1), 0.2, uv_scale=0.4)
    concrete = mat('c4', 'concrete', (0.66, 0.64, 0.6, 1), 0.9, uv_scale=0.3)
    metal = mat('m4', None, (0.5, 0.52, 0.54, 1), 0.5)
    brick = mat('b4', None, (0.6, 0.34, 0.26, 1), 0.95)
    crop = mat('cr4', 'crop', (0.44, 0.55, 0.3, 1), 0.95, uv_scale=0.5)
    rust_d = mat('rustd', None, (0.46, 0.3, 0.2, 1), 0.95)

    def river_y(x):
        return 6 * sin(x * 0.022) - 4

    def h(x, y):
        d = abs(y - river_y(x))
        bank = smoothstep(8, 30, d)
        base = -3.2 + bank * 3.4
        return base + 0.7 * sin(x * 0.05) * cos(y * 0.04) * bank

    terrain('terrain_main', 190, 88, h, grass, uv_scale=9.0)

    # 河道水面
    verts, faces, uvs = [], [], []
    seg = 40
    for i in range(seg + 1):
        x = (i / seg - .5) * 190
        ry = river_y(x)
        verts.append((x, ry - 8, -2.6))
        verts.append((x, ry + 8, -2.6))
        uvs.append((x * 0.1, 0))
        uvs.append((x * 0.1, 1))
    for i in range(seg):
        a = i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    mesh_obj('river', verts, faces, water, uvs=uvs)

    # 工业园（上游）
    for i, (fx, fy) in enumerate([(-62, 26), (-50, 32), (-70, 34)]):
        box('factory_%d' % i, (16, 12, 8), (fx, fy, 6.0), concrete)
        box('froof_%d' % i, (16.6, 12.6, 0.6), (fx, fy, 10.2), metal)
    for i, (cx, cy) in enumerate([(-74, 24), (-56, 22)]):
        cylinder('chimney_%d' % i, 1.3, 20, (cx, cy, 11.0), brick, seg=10)

    # 排污口
    box('outfall', (5, 3, 3), (-40, 18, 0.4), concrete)
    cylinder('outpipe', 0.8, 8, (-40, 16, 0.1), metal, seg=8, axis='Y')

    # 农田
    for j in range(4):
        for i in range(4):
            cx, cy = -14 + i * 18, 30 + j * 14
            box('f4_%d_%d' % (i, j), (15, 11, 0.4), (cx, cy, h(cx, cy) + 0.3), crop)

    # 村庄与取水口
    wood4 = mat('wood4', None, (0.34, 0.24, 0.17, 1), 0.95)
    glass4 = mat('glass4', None, (0.20, 0.27, 0.31, 1), 0.35)
    for i, (hx, hy) in enumerate([(36, 30), (46, 24), (32, 20)]):
        z = h(hx, hy)
        box('h4_%d' % i, (8, 7, 5), (hx, hy, z + 2.6), brick)
        box('hr4_%d' % i, (8.8, 7.8, 0.5), (hx, hy, z + 5.3), metal)
        # 门窗与雨篷，避免一栋栋纯方盒
        box('h4_door_%d' % i, (1.9, 0.22, 2.7), (hx, hy - 3.56, z + 1.4), wood4)
        box('h4_doorstep_%d' % i, (2.6, 0.8, 0.2), (hx, hy - 3.9, z + 0.15), concrete)
        for wi, wx in enumerate((-2.4, 2.4)):
            box('h4_win_%d_%d' % (i, wi), (1.7, 0.22, 1.5), (hx + wx, hy - 3.56, z + 3.5), glass4)
            box('h4_winframe_%d_%d' % (i, wi), (2.1, 0.16, 1.9), (hx + wx, hy - 3.5, z + 3.5),
                concrete)
        box('h4_eave_%d' % i, (9.2, 1.0, 0.22), (hx, hy - 3.7, z + 5.05), metal)

    # 桥
    bx = 44
    box('bridge_deck', (6, 26, 1.2), (bx, river_y(bx), 1.2), concrete)
    for i, oy in enumerate([-9, 0, 9]):
        cylinder('pier_%d' % i, 1.1, 8, (bx, river_y(bx) + oy, -0.8), concrete, seg=8)
    # 桥栏与栏杆立柱
    for k, ox in enumerate((-2.7, 2.7)):
        box('bridge_rail_%d' % k, (0.22, 26, 0.16), (bx + ox, river_y(bx), 2.95), metal)
        box('bridge_rail_mid_%d' % k, (0.18, 26, 0.12), (bx + ox, river_y(bx), 2.35), metal)
        for j in range(-5, 6):
            box('bridge_post_%d_%d' % (k, j), (0.3, 0.3, 1.2),
                (bx + ox, river_y(bx) + j * 2.4, 2.4), concrete)

    # 人工湿地（下游左岸）
    for j in range(3):
        for i in range(4):
            wx, wy = 58 + i * 9, 12 + j * 8
            box('wet_%d_%d' % (i, j), (7.5, 6.5, 0.5), (wx, wy, h(wx, wy) + 0.2), mat('wetm', 'water', (0.3, 0.46, 0.42, 1), 0.3, uv_scale=0.6))

    # ---------------------------------------------------------- 分支场景物件组
    alga = mat('alga', None, (0.34, 0.5, 0.24, 1), 0.9)
    foam = mat('foam', None, (0.86, 0.88, 0.84, 1), 0.9)
    clean = mat('water_clean', 'water', (0.42, 0.64, 0.7, 1), 0.18, uv_scale=0.4)
    foul = mat('water_foul', None, (0.19, 0.29, 0.2, 1), 0.6)
    wetm2 = mat('wetm2', 'water', (0.32, 0.48, 0.44, 1), 0.3, uv_scale=0.6)

    def river_tint(name, material, z):
        verts, faces, uvs = [], [], []
        seg = 40
        for i in range(seg + 1):
            x = (i / seg - .5) * 186
            ry = river_y(x)
            verts.append((x, ry - 7.2, z))
            verts.append((x, ry + 7.2, z))
            uvs.append((x * 0.1, 0))
            uvs.append((x * 0.1, 1))
        for i in range(seg):
            a = i * 2
            faces.append((a, a + 1, a + 3, a + 2))
        return mesh_obj(name, verts, faces, material, uvs=uvs)

    # ---- A 基线：暗管偷排、水华初现、岸边垃圾
    for i, px in enumerate((-30, -10, 24)):
        ry = river_y(px)
        cylinder('A_darkpipe_%d' % i, 0.42, 6.0, (px, ry - 6.4, -1.5), concrete, seg=8, axis='Y')
        box('A_pipehead_%d' % i, (1.6, 1.2, 1.0), (px, ry - 8.6, h(px, ry - 8.6) + 0.4), concrete)
    for i, (ax, ay) in enumerate([(-38, -1.6), (-20, 0.4), (6, -1.0), (22, 1.6)]):
        box('A_alga_%d' % i, (3.2, 1.6, 0.06), (ax, river_y(ax) + ay, -2.52), alga)
    for i, (tx, ty) in enumerate([(-52, 12), (12, 20)]):
        box('A_trash_%d' % i, (2.6, 1.8, 0.7), (tx, ty, h(tx, ty) + 0.3), foam)

    # ---- B 点源管控：在线监测站、中水回用管、封堵排口、清水河面
    mx, my = -42, 22
    mz = h(mx, my)
    box('B_mon_base', (4.4, 4.0, 0.5), (mx, my, mz + 0.25), concrete)
    box('B_mon_house', (3.4, 3.0, 2.8), (mx, my, mz + 1.9), concrete)
    box('B_mon_roof', (4.0, 3.6, 0.3), (mx, my, mz + 3.4), metal)
    cylinder('B_mon_pole', 0.12, 3.0, (mx + 1.8, my, mz + 4.4), metal, seg=6)
    box('B_mon_sensor', (1.2, 0.8, 0.5), (mx + 1.8, my, mz + 5.8), metal)
    for i, px in enumerate((-40, -10, 24)):
        ry = river_y(px)
        cylinder('B_seal_%d' % i, 0.5, 0.5, (px, ry - 6.0, -1.4), concrete, seg=8, axis='Y')
    cylinder('B_reuse_pipe', 0.5, 68, (-8, 24, h(-8, 24) + 0.6), metal, seg=8, axis='X')
    for i in range(4):
        box('B_reuse_stand_%d' % i, (0.4, 0.4, 1.2), (-38 + i * 22, 24, h(-38 + i * 22, 24) + 0.6), concrete)
    river_tint('B_clean_water', clean, -2.5)

    # ---- C 面源拦截：生态沟渠、河岸缓冲带、湿地扩容
    for i, gy in enumerate((38, 46, 54)):
        ridge('C_ditch_bed_%d' % i, -34, gy, 40, gy, 3.0, 0.35, soil, h, lift=-0.25)
        ridge('C_ditch_bank_%d_a' % i, -34, gy - 1.6, 40, gy - 1.6, 0.7, 0.5, grass, h)
        ridge('C_ditch_bank_%d_b' % i, -34, gy + 1.6, 40, gy + 1.6, 0.7, 0.5, grass, h)
    for i in range(6):
        bx = -44 + i * 17
        patch('C_buffer_%d' % i, bx, river_y(bx) + 11.5, 15, 5.5, grass, h, lift=0.05)
    for j in range(2):
        for i in range(5):
            wx, wy = 54 + i * 9, 44 + j * 8
            box('C_wet_%d_%d' % (i, j), (7.4, 6.4, 0.5), (wx, wy, h(wx, wy) + 0.2), wetm2)
    for i in range(3):
        box('C_revet_%d' % i, (9.0, 0.5, 0.9), (-24 + i * 20, river_y(-24 + i * 20) + 9.4,
                                                h(-24 + i * 20, river_y(-24 + i * 20) + 9.4) + 0.4), grass)

    # ---- D 水质恶化：更多暗管、水华连片、泡沫带、死水
    for i, px in enumerate((-34, -22, -6, 10, 22, 34)):
        ry = river_y(px)
        cylinder('D_pipe_%d' % i, 0.45, 7.0, (px, ry - 6.2, -1.6), rust_d, seg=8, axis='Y')
    for i in range(14):
        ax = -44 + i * 6.4
        off = ((i * 7) % 5 - 2) * 1.0
        box('D_alga_%d' % i, (3.0, 1.7, 0.06), (ax, river_y(ax) + off, -2.5), alga)
    for i, bx in enumerate((-30, -12, 8, 26)):
        box('D_foam_%d' % i, (6.0, 1.2, 0.05), (bx, river_y(bx) - 4.2, -2.48), foam)
    river_tint('D_foul_water', foul, -2.52)


BUILDERS = {1: build_level1, 2: build_level2, 3: build_level3, 4: build_level4}


# ---------------------------------------------------------------- 第五关：湖泊水华
def build_level5():
    grass = mat('g5', 'grass', (0.40, 0.50, 0.31, 1), 0.95, uv_scale=0.3)
    soil = mat('s5', 'soil', (0.55, 0.46, 0.36, 1), 0.95, uv_scale=0.3)
    water = mat('w5', 'water', (0.30, 0.50, 0.54, 1), 0.18, uv_scale=0.05)
    concrete = mat('c5', 'concrete', (0.68, 0.66, 0.62, 1), 0.9, uv_scale=0.3)
    metal = mat('m5', None, (0.50, 0.52, 0.54, 1), 0.5)
    brick = mat('b5', None, (0.60, 0.38, 0.30, 1), 0.95)
    wood = mat('wood5', None, (0.36, 0.25, 0.17, 1), 0.95)
    glass5 = mat('glass5', None, (0.22, 0.30, 0.34, 1), 0.35)
    crop = mat('cr5', 'crop', (0.46, 0.56, 0.30, 1), 0.95, uv_scale=0.5)
    pond = mat('pond5', 'water', (0.34, 0.50, 0.50, 1), 0.25, uv_scale=0.6)
    alga = mat('alga5', 'algae', (1, 1, 1, 1), 0.9, uv_scale=0.35)
    fish = mat('fish5', None, (0.82, 0.82, 0.74, 1), 0.9)

    def h(x, y):
        d = math.hypot(x / 64.0, y / 34.0)
        base = -4.6 + smoothstep(0.84, 1.16, d) * 7.2
        base += 0.35 * sin(x * 0.09) * cos(y * 0.08) * smoothstep(0.95, 1.2, d)
        rd = min(seg_dist(x, y, -104, -54, -58, -26), seg_dist(x, y, 46, 4, 104, 4))
        if rd < 9:
            base = min(base, -2.3 + smoothstep(3.5, 9, rd) * 4.3)
        return base

    terrain('terrain_main', 210, 96, h, grass, uv_scale=9.0)

    # 湖面（整块水面，高处的岸线地形自然把它遮住）
    v = [(-102, -60, -1.62), (102, -60, -1.62), (102, 52, -1.62), (-102, 52, -1.62)]
    mesh_obj('lake_water', v, [(0, 1, 2, 3)], water,
             uvs=[(0, 0), (70, 0), (70, 50), (0, 50)])

    # 出湖闸：闸墩与桥面共用，闸门板按变体切换（C 抬起）
    for i, gy in enumerate((-6, 14)):
        box('gate_pier_%d' % i, (6, 4, 7.2), (50, gy, h(50, gy) + 2.2), concrete)
        box('gate_cap_%d' % i, (7, 5, 0.7), (50, gy, h(50, gy) + 5.9), metal)
    box('gate_deck', (5, 22, 0.8), (50, 4, 5.3), concrete)
    box('gate_house', (7, 6, 5), (59, 12, h(59, 12) + 2.6), concrete)
    box('gate_roof', (7.8, 6.8, 0.5), (59, 12, h(59, 12) + 5.3), metal)
    for tag, pz in (('A', -0.2), ('B', -0.2), ('C', 7.2), ('D', -0.2)):
        box('%s_gate' % tag, (1.8, 17, 4.6), (50, 4, pz + 1.2), metal)

    # 环湖村庄
    for i, (hx, hy) in enumerate([(22, 42), (33, 38), (14, 38)]):
        z = h(hx, hy)
        box('h5_%d' % i, (8, 7, 5), (hx, hy, z + 2.6), brick)
        box('h5r_%d' % i, (8.8, 7.8, 0.5), (hx, hy, z + 5.3), metal)
        box('h5_door_%d' % i, (1.9, 0.22, 2.7), (hx, hy - 3.56, z + 1.4), wood)
        for wi, wx in enumerate((-2.4, 2.4)):
            box('h5_win_%d_%d' % (i, wi), (1.7, 0.22, 1.5), (hx + wx, hy - 3.56, z + 3.5), glass5)
            box('h5_wf_%d_%d' % (i, wi), (2.1, 0.16, 1.9), (hx + wx, hy - 3.5, z + 3.5), concrete)
        box('h5_eave_%d' % i, (9.2, 1.0, 0.22), (hx, hy - 3.7, z + 5.05), metal)

    # 南岸农田与西岸鱼塘
    for j in range(3):
        for i in range(4):
            cx, cy = -18 + i * 15, -46 - j * 9
            box('farm5_%d_%d' % (i, j), (13, 7, 0.4), (cx, cy, h(cx, cy) + 0.3), crop)
    for j in range(2):
        for i in range(2):
            px, py = -56 + i * 11, 34 + j * 10
            box('pond5_bank_%d_%d' % (i, j), (10, 9, 0.25), (px, py, h(px, py) - 0.1), soil)
            box('pond5_%d_%d' % (i, j), (9, 8, 0.5), (px, py, h(px, py) + 0.25), pond)

    # 取水口
    ix, iy = 10, 36
    iz = h(ix, iy)
    box('intake_base', (9, 7, 1.2), (ix, iy, iz + 0.4), concrete)
    box('intake_house', (5, 4, 3.4), (ix, iy, iz + 2.6), concrete)
    box('intake_roof', (5.6, 4.6, 0.35), (ix, iy, iz + 4.4), metal)
    cylinder('intake_pipe', 0.7, 12, (ix, iy - 8, -1.2), metal, seg=8, axis='Y')

    # 村庄排口（生活污水直排）
    cylinder('village_pipe', 0.9, 9, (24, 30, -0.6), concrete, seg=8, axis='Y')

    def algae(tag, spots, size=(7.0, 3.6)):
        for i, (ax, ay) in enumerate(spots):
            flat_blob('%s_alga_%d' % (tag, i), ax, ay, size[0] * 0.5, size[1] * 0.5,
                      alga, -1.40, seed=i * 5 + len(tag), rough=0.34)
    def tint(name, color, z=-1.58):
        m = mat(name, 'water', color, 0.2, uv_scale=0.05)
        mesh_obj(name + '_mesh', [(-92, -46, z), (92, -46, z), (92, 46, z), (-92, 46, z)],
                 [(0, 1, 2, 3)], m, uvs=[(0, 0), (62, 0), (62, 30), (0, 30)])

    # ---- A 基线：闸门关、藻带压在西岸、村庄直排
    algae('A', [(-52, 12), (-44, 18), (-36, 24), (-48, 2), (-30, 8), (-22, 14)])
    for i, (tx, ty) in enumerate([(26, 34), (12, 30)]):
        box('A_trash_%d' % i, (2.2, 1.4, 0.5), (tx, ty, h(tx, ty) + 0.3), fish)

    # ---- B 控源：生态沟渠、湿地、村镇污水站、清水
    for i, gy in enumerate((-40, -50)):
        ridge('B_ditch_%d' % i, -34, gy, 42, gy, 2.2, 0.3, soil, h, lift=-0.15)
    for j in range(2):
        for i in range(3):
            wx, wy = -58 + i * 9, -24 + j * 7
            box('B_wet_%d_%d' % (i, j), (7.4, 5.6, 0.4), (wx, wy, -1.45), pond)
    for i, (px, py) in enumerate([(12, 46), (20, 48)]):
        box('B_plant_%d' % i, (8, 6, 4), (px, py, h(px, py) + 2.2), concrete)
        box('B_plant_roof_%d' % i, (8.6, 6.6, 0.4), (px, py, h(px, py) + 4.4), metal)
    algae('B', [(-50, 10), (-42, 16)], (4.4, 2.2))
    tint('B_tint', (0.36, 0.60, 0.62, 1))

    # ---- C 清水：开闸放水、清淤船、沉水植物围栏
    dx0, dy0 = -6, -6
    box('C_dredge_hull', (11, 5, 1.6), (dx0, dy0, -0.9), metal)
    box('C_dredge_cabin', (5, 4, 3.2), (dx0 + 2, dy0, 1.0), concrete)
    cylinder('C_dredge_pipe', 0.55, 8, (dx0 - 5, dy0, -1.3), concrete, seg=8, axis='X')
    for i in range(5):
        box('C_plant_buoy_%d' % i, (0.8, 0.8, 0.8), (2 + i * 4, -20, -1.2), metal)
    for i in range(4):
        box('C_weed_%d' % i, (1.2, 1.2, 0.5), (4 + i * 4, -22, -1.5), mat('weed5', None, (0.28, 0.46, 0.26, 1), 0.9))
    tint('C_tint', (0.40, 0.64, 0.66, 1))

    # ---- D 恶化：藻华连片、死鱼、水色发暗
    algae('D', [(-54, 6), (-46, 12), (-38, 18), (-30, 24), (-22, 30), (-14, 18),
                (-6, 10), (2, 20), (10, 26), (18, 14), (-42, -6), (-24, -2),
                (-10, -8), (6, 2), (20, 4), (28, 18), (-52, 28), (34, 8)], (11.0, 5.5))
    for i, (fx, fy) in enumerate([(-46, 16), (-40, 22), (-28, 20), (-34, 26), (2, 16)]):
        box('D_fish_%d' % i, (0.7, 0.28, 0.12), (fx, fy, -1.5), fish)
    tint('D_tint', (0.22, 0.30, 0.22, 1), -1.56)


# ---------------------------------------------------------------- 第六关：近海赤潮
def build_level6():
    grass = mat('g6', 'grass', (0.42, 0.48, 0.32, 1), 0.95, uv_scale=0.3)
    sand = mat('s6', 'sand', (0.80, 0.74, 0.56, 1), 0.98, uv_scale=0.4)
    water = mat('w6', 'water', (0.26, 0.48, 0.58, 1), 0.16, uv_scale=0.05)
    concrete = mat('c6', 'concrete', (0.68, 0.66, 0.62, 1), 0.9, uv_scale=0.3)
    metal = mat('m6', None, (0.50, 0.52, 0.54, 1), 0.5)
    brick = mat('b6', None, (0.62, 0.40, 0.30, 1), 0.95)
    wood = mat('wood6', None, (0.36, 0.25, 0.17, 1), 0.95)
    glass6 = mat('glass6', None, (0.22, 0.30, 0.36, 1), 0.35)
    red = mat('red6', 'redtide', (1, 1, 1, 1), 0.85, uv_scale=0.3)
    fish6 = mat('fish6', None, (0.80, 0.80, 0.72, 1), 0.9)
    pond6 = mat('pond6', 'water', (0.34, 0.50, 0.50, 1), 0.25, uv_scale=0.6)

    def h(x, y):
        base = -4.4 + smoothstep(4, 26, y) * 7.6
        base += 2.6 * math.exp(-(((x - 62) / 36.0) ** 2 + ((y - 32) / 22.0) ** 2))
        base += 0.4 * sin(x * 0.055) * cos(y * 0.06) * smoothstep(0, 12, y)
        rd = seg_dist(x, y, -58, 70, -58, 0)
        if rd < 10:
            base = min(base, -3.4 + smoothstep(4, 10, rd) * 3.6)
        return base

    terrain('terrain_main', 230, 96, h, grass, uv_scale=10.0)

    # 海面
    v = [(-112, -70, -1.35), (112, -70, -1.35), (112, 56, -1.35), (-112, 56, -1.35)]
    mesh_obj('sea_water', v, [(0, 1, 2, 3)], water,
             uvs=[(0, 0), (76, 0), (76, 54), (0, 54)])

    # 沙滩与岬角
    blob_patch('beach', 26, 16, 26, 9, sand, h, lift=0.08, seg=16, seed=7, rough=0.2)
    blob_patch('beach2', 48, 13, 14, 6, sand, h, lift=0.08, seg=14, seed=9, rough=0.22)

    # 渔村（岬角上）
    for i, (hx, hy) in enumerate([(48, 36), (60, 40), (68, 30)]):
        z = h(hx, hy)
        box('h6_%d' % i, (8, 7, 5), (hx, hy, z + 2.6), brick)
        box('h6r_%d' % i, (8.8, 7.8, 0.5), (hx, hy, z + 5.3), metal)
        box('h6_door_%d' % i, (1.9, 0.22, 2.7), (hx, hy - 3.56, z + 1.4), wood)
        for wi, wx in enumerate((-2.4, 2.4)):
            box('h6_win_%d_%d' % (i, wi), (1.7, 0.22, 1.5), (hx + wx, hy - 3.56, z + 3.5), glass6)
        box('h6_eave_%d' % i, (9.2, 1.0, 0.22), (hx, hy - 3.7, z + 5.05), metal)

    # 取水口（海水养殖与电厂共用）
    ix, iy = 52, 18
    iz = h(ix, iy)
    box('intake6_base', (10, 8, 1.4), (ix, iy, iz + 0.4), concrete)
    box('intake6_house', (5, 4, 3.6), (ix, iy, iz + 2.8), concrete)
    box('intake6_roof', (5.6, 4.6, 0.35), (ix, iy, iz + 4.7), metal)
    cylinder('intake6_pipe', 0.8, 14, (ix, iy - 9, -1.2), metal, seg=8, axis='Y')
    box('intake6_screen', (8, 0.5, 4), (ix, iy - 12, -1.0), metal)

    # 沿岸排口
    cylinder('outfall6_pipe', 0.9, 9, (-34, 18, -0.5), concrete, seg=8, axis='Y')
    box('outfall6_head', (3, 2, 2), (-34, 22, h(-34, 22) + 0.8), concrete)

    def redtide(tag, spots, size=(11.0, 5.4)):
        for i, (ax, ay) in enumerate(spots):
            flat_blob('%s_red_%d' % (tag, i), ax, ay, size[0] * 0.5, size[1] * 0.5,
                      red, -1.10, seed=i * 7 + len(tag), rough=0.36)

    def tint(name, color, z=-1.32):
        m = mat(name, 'water', color, 0.2, uv_scale=0.05)
        mesh_obj(name + '_mesh', [(-104, -60, z), (104, -60, z), (104, 50, z), (-104, 50, z)],
                 [(0, 1, 2, 3)], m, uvs=[(0, 0), (70, 0), (70, 36), (0, 36)])

    # ---- A 基线：湾内赤潮成带、岸边死鱼
    redtide('A', [(-24, -10), (-8, -18), (6, -8), (22, -16), (-40, -22)])
    for i, (fx, fy) in enumerate([(18, 12), (24, 10), (32, 13), (38, 10)]):
        box('A_fish_%d' % i, (0.8, 0.3, 0.12), (fx, fy, h(fx, fy) + 0.1), fish6)

    # ---- B 控源：河口湿地、污水提标厂、缓冲区
    for j in range(2):
        for i in range(3):
            wx, wy = -64 + i * 8, 20 + j * 7
            box('B_wet6_%d_%d' % (i, j), (6.6, 5.4, 0.4), (wx, wy, h(wx, wy) + 0.25), pond6)
    for i, (px, py) in enumerate([(-44, 38), (-32, 40)]):
        box('B_plant6_%d' % i, (9, 7, 4.4), (px, py, h(px, py) + 2.3), concrete)
        box('B_plant6_roof_%d' % i, (9.6, 7.6, 0.4), (px, py, h(px, py) + 4.6), metal)
    for i in range(3):
        bx = -18 + i * 16
        patch('B_buffer6_%d' % i, bx, 12, 14, 5, grass, h, lift=0.06)
    redtide('B', [(-26, -12), (-12, -20)], (7.0, 3.6))
    tint('B_tint6', (0.32, 0.58, 0.64, 1))

    # ---- C 养殖调整：生态筏架、监测站、清水
    for i, (rx, ry) in enumerate([(0, -14), (16, -20)]):
        box('C_raft6_%d' % i, (12, 5, 0.4), (rx, ry, -1.15), wood)
        for k in range(4):
            box('C_raft6_pole_%d_%d' % (i, k), (0.3, 0.3, 1.6), (rx - 5 + k * 3.3, ry, -0.4), wood)
        for k in range(3):
            cylinder('C_raft6_float_%d_%d' % (i, k), 0.5, 1.0, (rx - 4 + k * 4, ry + 2, -1.1), metal, seg=6, axis='X')
    box('C_mon6_base', (4.4, 4.0, 0.5), (34, 20, h(34, 20) + 0.3), concrete)
    box('C_mon6_house', (3.4, 3.0, 2.8), (34, 20, h(34, 20) + 1.9), concrete)
    box('C_mon6_roof', (4.0, 3.6, 0.3), (34, 20, h(34, 20) + 3.4), metal)
    tint('C_tint6', (0.36, 0.62, 0.68, 1))

    # ---- D 恶化：赤潮连片、死鱼、取水口关闭
    redtide('D', [(-52, -6), (-38, -12), (-24, -8), (-10, -16), (2, -6), (14, -12),
                  (26, -20), (-44, -24), (-18, -26), (8, -28), (30, -6), (-64, -18)], (13.0, 6.2))
    for i, (fx, fy) in enumerate([(16, 11), (22, 9), (28, 12), (34, 10), (40, 12), (46, 9)]):
        box('D_fish6_%d' % i, (0.8, 0.3, 0.12), (fx, fy, h(fx, fy) + 0.1), fish6)
    box('D_close6', (6, 0.4, 3), (52, 13, h(52, 14) + 2.2), red)
    tint('D_tint6', (0.30, 0.26, 0.22, 1), -1.33)


# ---------------------------------------------------------------- 研习场景：太湖示范段
def build_teach5():
    grass = mat('tg5', 'grass', (0.44, 0.52, 0.34, 1), 0.95, uv_scale=0.3)
    soil = mat('ts5', 'soil', (0.55, 0.46, 0.36, 1), 0.95, uv_scale=0.3)
    water = mat('tw5', 'water', (0.34, 0.56, 0.58, 1), 0.18, uv_scale=0.05)
    concrete = mat('tc5', 'concrete', (0.70, 0.68, 0.62, 1), 0.9, uv_scale=0.3)
    metal = mat('tm5', None, (0.52, 0.54, 0.56, 1), 0.5)
    wood = mat('two5', None, (0.38, 0.27, 0.18, 1), 0.95)
    weed = mat('tweed5', None, (0.28, 0.48, 0.28, 1), 0.9)
    floatm = mat('tfloat5', None, (0.86, 0.86, 0.80, 1), 0.8)

    def h(x, y):
        return -4.4 + smoothstep(-10, 8, y) * 6.6

    terrain('terrain_main', 130, 72, h, grass, uv_scale=7.0)
    v = [(-64, -56, -1.2), (64, -56, -1.2), (64, 44, -1.2), (-64, 44, -1.2)]
    mesh_obj('teach_lake', v, [(0, 1, 2, 3)], water,
             uvs=[(0, 0), (42, 0), (42, 28), (0, 28)])

    # 岸上：污水处理厂
    for i, (px, py) in enumerate([(-30, 18), (-20, 22)]):
        box('t5_plant_%d' % i, (10, 8, 5), (px, py, h(px, py) + 2.6), concrete)
        box('t5_plant_roof_%d' % i, (10.6, 8.6, 0.5), (px, py, h(px, py) + 5.3), metal)
    cylinder('t5_tank', 3.2, 4.0, (-14, 26, h(-14, 26) + 2.0), metal, seg=12)
    cylinder('t5_tank2', 2.4, 3.4, (-6, 30, h(-6, 30) + 1.7), metal, seg=12)
    # 生态沟渠
    ridge('t5_ditch', -38, 8, -6, 8, 2.6, 0.4, soil, h, lift=-0.2)
    for i in range(4):
        box('t5_ditch_water_%d' % i, (7, 1.6, 0.1), (-34 + i * 9, 8, h(-34 + i * 9, 8) + 0.06), water)
    for i, px in enumerate((-36, -26, -16, -8)):
        for k in range(3):
            box('t5_reed_%d_%d' % (i, k), (0.3, 0.3, 1.4), (px + k * 1.2 - 1.2, 6, h(px, 6) + 0.7), weed)

    # 湖底：清淤船
    dx0, dy0 = -2, -10
    box('t5_dredge_hull', (13, 6, 1.8), (dx0, dy0, -0.8), metal)
    box('t5_dredge_cabin', (6, 5, 3.6), (dx0 + 3, dy0, 1.3), concrete)
    box('t5_dredge_roof', (6.6, 5.6, 0.4), (dx0 + 3, dy0, 3.3), metal)
    cylinder('t5_dredge_pipe', 0.6, 10, (dx0 - 6, dy0, -1.5), concrete, seg=8, axis='X')
    cylinder('t5_dredge_stack', 0.5, 4, (dx0 + 5, dy0 + 1, 3.2), metal, seg=8)

    # 水面：挡藻围隔 + 打捞船
    for i in range(9):
        box('t5_boom_%d' % i, (2.0, 0.7, 0.5), (2 + i * 4, -4, -0.9), floatm)
    for i in range(8):
        box('t5_boom_line_%d' % i, (2.2, 0.16, 0.16), (4 + i * 4, -4, -0.9), wood)
    box('t5_harvest_hull', (10, 4.5, 1.5), (16, -14, -0.7), wood)
    box('t5_harvest_cabin', (4, 3.6, 2.6), (18, -14, 1.1), concrete)
    box('t5_harvest_belt', (5, 1.2, 0.4), (11, -13, 0.2), metal)

    # 水下：沉水植物区（浮标围出的水面）
    for i in range(6):
        box('t5_plant_buoy_%d' % i, (0.7, 0.7, 0.7), (-4 + i * 4, -26, -0.95), floatm)
    for i in range(9):
        box('t5_weed_%d' % i, (1.6, 1.6, 0.7), (-8 + (i % 5) * 4, -30 + (i // 5) * 4, -1.1), weed)
    box('t5_watch_deck', (6, 6, 0.5), (8, -22, -0.55), wood)
    for i, (px, py) in enumerate([(5.5, -19.5), (10.5, -19.5), (5.5, -24.5), (10.5, -24.5)]):
        cylinder('t5_deck_post_%d' % i, 0.25, 2.4, (px, py, -1.4), wood, seg=6)


# ---------------------------------------------------------------- 研习场景：近海赤潮应急
def build_teach6():
    sand = mat('ts6', 'sand', (0.80, 0.74, 0.56, 1), 0.98, uv_scale=0.4)
    grass = mat('tg6', 'grass', (0.42, 0.48, 0.32, 1), 0.95, uv_scale=0.3)
    water = mat('tw6', 'water', (0.28, 0.52, 0.62, 1), 0.16, uv_scale=0.05)
    concrete = mat('tc6', 'concrete', (0.70, 0.68, 0.62, 1), 0.9, uv_scale=0.3)
    metal = mat('tm6', None, (0.52, 0.54, 0.56, 1), 0.5)
    wood = mat('two6', None, (0.38, 0.27, 0.18, 1), 0.95)
    tank = mat('ttank6', None, (0.68, 0.56, 0.34, 1), 0.7)
    red = mat('tred6', None, (0.56, 0.22, 0.16, 1), 0.85)

    def h(x, y):
        return -4.4 + smoothstep(0, 18, y) * 7.0

    terrain('terrain_main', 140, 72, h, grass, uv_scale=7.0)
    v = [(-68, -58, -1.2), (68, -58, -1.2), (68, 34, -1.2), (-68, 34, -1.2)]
    mesh_obj('teach_sea', v, [(0, 1, 2, 3)], water,
             uvs=[(0, 0), (44, 0), (44, 30), (0, 30)])
    blob_patch('t6_beach', 40, 12, 24, 8, sand, h, lift=0.08, seg=14, seed=5, rough=0.2)

    # 监测浮标
    bx, by = 0, -16
    cylinder('t6_buoy_body', 1.4, 1.6, (bx, by, -0.6), tank, seg=10)
    cylinder('t6_buoy_mast', 0.16, 4.0, (bx, by, 1.6), metal, seg=6)
    box('t6_buoy_panel', (2.2, 0.2, 1.2), (bx, by, 3.2), metal)
    box('t6_buoy_light', (0.5, 0.5, 0.5), (bx, by, 3.9), red)

    # 喷洒船（改性黏土）
    sx, sy = -18, -8
    box('t6_spray_hull', (13, 5, 1.6), (sx, sy, -0.7), wood)
    box('t6_spray_cabin', (5, 4, 3), (sx + 3, sy, 1.3), concrete)
    box('t6_spray_tank', (7, 3.4, 2.2), (sx - 3, sy, 1.2), tank)
    for i in range(2):
        box('t6_spray_arm_%d' % i, (1.0, 9, 0.4), (sx - 6, sy - 3 + i * 6, -0.2), metal)
    for i in range(5):
        box('t6_spray_nozzle_%d' % i, (0.3, 0.3, 0.7), (sx - 6 + (i - 2) * 1.6, sy - 7, -0.6), metal)

    # 养殖筏
    rx, ry = 16, -18
    box('t6_raft_deck', (14, 6, 0.4), (rx, ry, -1.0), wood)
    for k in range(5):
        box('t6_raft_pole_%d' % k, (0.35, 0.35, 2.0), (rx - 6 + k * 3, ry, -0.1), wood)
    for k in range(4):
        cylinder('t6_raft_float_%d' % k, 0.55, 1.2, (rx - 5 + k * 3.4, ry + 2.4, -0.9), metal, seg=6, axis='X')
    for k in range(6):
        box('t6_raft_net_%d' % k, (0.12, 2.2, 1.4), (rx - 6 + k * 2.6, ry + 2.4, 0), metal)

    # 取水口
    ix, iy = 18, 12
    iz = h(ix, iy)
    box('t6_intake_base', (9, 7, 1.2), (ix, iy, iz + 0.4), concrete)
    box('t6_intake_house', (5, 4, 3.4), (ix, iy, iz + 2.6), concrete)
    cylinder('t6_intake_pipe', 0.8, 12, (ix, iy - 8, -1.0), metal, seg=8, axis='Y')
    box('t6_intake_screen', (7, 0.4, 3.4), (ix, iy - 11, -0.9), metal)

    # 赤潮演示带
    for i, (ax, ay) in enumerate([(-30, -24), (-16, -28), (2, -30)]):
        box('t6_red_%d' % i, (9, 3.6, 0.05), (ax, ay, -1.14), red)

    # 监测小艇（浮标旁，供研习时落脚）
    box('t6_skiff_hull', (6.5, 3.2, 1.2), (7, -12, -0.65), wood)
    box('t6_skiff_cabin', (2.6, 2.4, 1.8), (8.5, -12, 0.4), concrete)


BUILDERS = {1: build_level1, 2: build_level2, 3: build_level3, 4: build_level4,
            5: build_level5, 6: build_level6, 'teach5': build_teach5, 'teach6': build_teach6}



def main():
    args = argv()
    key = 1
    if '--level' in args:
        raw = args[args.index('--level') + 1]
        try:
            key = int(raw)
        except ValueError:
            key = raw
    os.makedirs(MODELS, exist_ok=True)
    clear()
    BUILDERS[key]()
    name = 'level%s.glb' % key if isinstance(key, int) else '%s.glb' % key
    path = os.path.join(MODELS, name)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )
    print('EXPORTED', path, os.path.getsize(path))


main()
