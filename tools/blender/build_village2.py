"""宁夏中卫沙漠村庄低模场景（Blender 无头运行）。

用法：
  D:\\Blender\\blender.exe -b -P tools/blender/build_village.py
  D:\\Blender\\blender.exe -b -P tools/blender/build_village.py -- --out /path/village1.glb

默认输出 public/models/village1.glb，贴图内嵌。
坐标约定：Blender (x, y, z)，z 为高度；导出 glTF 时转换为 Y-up。
"""
import math
import os
import sys

import bpy
import mathutils
from math import sin, cos, pi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art', 'tex')
MODELS = os.path.join(ROOT, 'public', 'models')


def h(x, y):
    return 0.16 * math.sin(x * 0.10) * math.cos(y * 0.08) + 0.08 * math.sin((x - y) * 0.15)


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
        per_loop = len(uvs) == sum(len(face) for face in faces)
        ui = 0
        for poly in me.polygons:
            for li in poly.loop_indices:
                if per_loop:
                    uv.data[li].uv = uvs[ui]
                    ui += 1
                else:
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
    # 每个面独立展开，避免墙面把 roof 顶点 UV 拉成竖向色带。
    face_sizes = [(size[0], size[1]), (size[0], size[1]),
                  (size[0], size[2]), (size[1], size[2]),
                  (size[1], size[2]), (size[0], size[2])]
    uv = []
    for fu, fv in face_sizes:
        uv.extend([(0, 0), (fu, 0), (fu, fv), (0, fv)])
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
    uvs = [(i / seg, 0.0) for i in range(seg)] + [(i / seg, 1.0) for i in range(seg)]
    ob = mesh_obj(name, verts, faces, material, uvs=uvs, loc=loc)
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


def ground_extension(name, y0, y1, material, nx=64, ny=8):
    """主地形南北两侧的同函数地表延伸，供村口和站院使用，互不重叠。"""
    verts, faces, uvs = [], [], []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny
        for i in range(nx + 1):
            x = -44.0 + 88.0 * i / nx
            verts.append((x, y, h(x, y)))
            uvs.append((x / 9.0, y / 9.0))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-9)))
    return t * t * (3 - 2 * t)


def blob_patch(name, cx, cy, rx, ry, material, height, lift=0.06, seg=20,
               seed=0, rough=0.12, uv_scale=0.22):
    verts, faces, uvs = [], [], []
    verts.append((cx, cy, height(cx, cy) + lift))
    uvs.append((0.0, 0.0))
    for i in range(seg):
        a = i / seg * 2 * pi
        rr = 1.0 + rough * (sin(a * 3 + seed * 1.7) * 0.6 + cos(a * 5 + seed * 2.3) * 0.4)
        px = cx + cos(a) * rx * rr
        py = cy + sin(a) * ry * rr
        verts.append((px, py, height(px, py) + lift))
        uvs.append((cos(a) * rx * uv_scale, sin(a) * ry * uv_scale))
    for i in range(seg):
        faces.append((0, i + 1, (i + 1) % seg + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def road_strip(name, x0, y0, x1, y1, width, material, lift=0.065, step=1.4, across=3):
    """沿中心线分段、横向也贴合 h 的土路；网格绕序保证法线朝上。"""
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy)
    nx, ny = -dy / length, dx / length
    n = max(1, int(math.ceil(length / step)))
    verts, faces, uvs = [], [], []
    for i in range(n + 1):
        t = i / n
        cx, cy = x0 + dx * t, y0 + dy * t
        for j in range(across + 1):
            v = j / across - .5
            px, py = cx + nx * width * v, cy + ny * width * v
            verts.append((px, py, h(px, py) + lift))
            uvs.append((i / n * length * .35, j / across * width * .35))
    row = across + 1
    for i in range(n):
        for j in range(across):
            a = i * row + j
            faces.append((a, a + row, a + row + 1, a + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def road_path(name, points, width, material, lift=.066, step=1.3, across=3):
    """连续折线道路：采样后按相邻切线计算左右边，转弯处不堆叠重叠矩形。"""
    centers = []
    for p0, p1 in zip(points[:-1], points[1:]):
        length = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        n = max(1, int(math.ceil(length / step)))
        for i in range(n):
            t = i / n
            centers.append((p0[0] + (p1[0] - p0[0]) * t,
                            p0[1] + (p1[1] - p0[1]) * t))
    centers.append(points[-1])
    left_right = []
    dist = [0.0]
    for i in range(1, len(centers)):
        dist.append(dist[-1] + math.hypot(centers[i][0] - centers[i - 1][0],
                                          centers[i][1] - centers[i - 1][1]))
    for i, (x, y) in enumerate(centers):
        a = centers[max(0, i - 1)]
        b = centers[min(len(centers) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / length, dx / length
        left_right.append((nx, ny))
    verts, faces, uvs = [], [], []
    row = across + 1
    for i, (x, y) in enumerate(centers):
        nx, ny = left_right[i]
        for j in range(row):
            v = j / across - .5
            px, py = x + nx * width * v, y + ny * width * v
            verts.append((px, py, h(px, py) + lift))
            uvs.append((dist[i] * .32, (v + .5) * width * .32))
    for i in range(len(centers) - 1):
        for j in range(across):
            a = i * row + j
            faces.append((a, a + row, a + row + 1, a + 1))
    return mesh_obj(name, verts, faces, material, uvs=uvs)


def beam(name, p0, p1, radius, material, seg=6):
    a, b = mathutils.Vector(p0), mathutils.Vector(p1)
    delta = b - a
    ob = cylinder(name, radius, delta.length, (0, 0, 0), material, seg=seg)
    ob.location = (a + b) * .5
    ob.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    return ob


def ico(name, x, y, z, sx, sy, sz, material, subdivisions=1):
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=subdivisions, radius=1.0, location=(x, y, z))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (sx, sy, sz)
    ob.data.materials.append(material)
    return ob


def cone(name, x, y, z, radius, height, material, seg=9, top=.12):
    verts, faces = [], []
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * radius, sin(a) * radius, -height / 2))
    for i in range(seg):
        a = i / seg * 2 * pi
        verts.append((cos(a) * top, sin(a) * top, height / 2))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, j + seg, i + seg))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple(range(seg, seg * 2)))
    return mesh_obj(name, verts, faces, material, loc=(x, y, z))


def boulder(name, x, y, sx, sy, sz, material, seed=0):
    seg, rings = 7, 3
    verts, faces = [], []
    zc = h(x, y)
    for ri in range(rings + 1):
        t = ri / rings
        rr = max(.04, 1.0 - t ** 1.5)
        for si in range(seg):
            a = si / seg * 2 * pi
            wob = 1.0 + .16 * sin(a * 3 + seed) + .08 * cos(a * 5 + seed * 1.7)
            verts.append((x + cos(a) * sx * .5 * rr * wob,
                          y + sin(a) * sy * .5 * rr * wob,
                          zc - sz * .16 + sz * t))
    for ri in range(rings):
        for si in range(seg):
            a = ri * seg + si
            b = ri * seg + (si + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    faces.append(tuple(rings * seg + i for i in range(seg)))
    return mesh_obj(name, verts, faces, material)


def grass_tuft(name, x, y, scale, material):
    z = h(x, y) + .035
    verts, faces = [], []
    for i in range(5):
        a = i * 2.399 + x * .17
        dx, dy = cos(a), sin(a)
        w = .055 * scale
        bx, by = x + dx * .08 * scale, y + dy * .08 * scale
        k = len(verts)
        verts.extend([(bx - dy * w, by + dx * w, z),
                      (bx + dy * w, by - dx * w, z),
                      (x + dx * .30 * scale, y + dy * .30 * scale, z + (.42 + .08 * (i % 3)) * scale)])
        faces.append((k, k + 1, k + 2))
    return mesh_obj(name, verts, faces, material)


def build_village():
    sand = mat('V_sand', 'sand', (0.85, 0.72, 0.50, 1), .96, uv_scale=.28)
    gravel = mat('V_gravel', 'sand', (0.82, 0.72, 0.55, 1), .98, uv_scale=.42)
    concrete = mat('V_concrete', 'concrete', (0.72, 0.68, 0.59, 1), .92, uv_scale=.24)
    adobe = mat('V_adobe', 'sand', (0.64, 0.55, 0.40, 1), .97, uv_scale=.20)
    adobe_light = mat('V_adobe_light', 'sand', (0.74, 0.68, 0.52, 1), .97, uv_scale=.20)
    plaster = mat('V_plaster', 'concrete', (0.76, 0.74, 0.64, 1), .95, uv_scale=.18)
    plaster_gray = mat('V_plaster_gray', 'concrete', (0.58, 0.64, 0.62, 1), .96, uv_scale=.18)
    roof = mat('V_roof', 'concrete', (0.38, 0.43, 0.44, 1), .94, uv_scale=.24)
    stone = mat('V_stone', None, (0.53, 0.51, 0.45, 1), .96)
    wood = mat('V_wood', None, (0.43, 0.30, 0.18, 1), .92)
    wood_dark = mat('V_wood_dark', None, (0.29, 0.21, 0.15, 1), .94)
    straw = mat('V_straw', None, (0.80, 0.65, 0.35, 1), .98)
    noodle = mat('V_noodle', None, (0.88, 0.78, 0.53, 1), .96)
    leaf = mat('V_leaf', None, (0.34, 0.39, 0.24, 1), .98)
    leaf_dry = mat('V_leaf_dry', None, (0.43, 0.43, 0.27, 1), .98)
    dark = mat('V_dark', None, (0.12, 0.13, 0.12, 1), .98)
    metal = mat('V_metal', None, (0.35, 0.38, 0.38, 1), .68)
    water = mat('V_water', 'water', (0.20, 0.29, 0.28, 1), .35, uv_scale=.35)
    earth = mat('V_earth', 'soil', (0.66, 0.55, 0.40, 1), .98, uv_scale=.35)
    rust = mat('V_rust', None, (0.43, 0.28, 0.18, 1), .92)

    terrain('village_ground', 170, 64, h, sand, uv_scale=9.0)

    # 十字主路：中央路口由南北向路面覆盖，四条支路止于边缘，避免重叠闪烁。
    road_path('V_road_ns_south', [(0, -32), (0, -26), (6, -23), (6, -13), (0, -10), (0, 2)], 7, gravel)
    road_path('V_road_ns_north', [(0, 2), (0, 11), (5.6, 14), (5.6, 20), (0, 24)], 7, gravel)
    road_strip('V_road_ew_west', -38, 2, -3.55, 2, 5, gravel)
    road_strip('V_road_ew_east', 3.55, 2, 38, 2, 5, gravel)

    FLOORS = {}

    def floor_height(cx, cy, w, d):
        vals = []
        for ix in (-1, 0, 1):
            for iy in (-1, 0, 1):
                vals.append(h(cx + ix * (w + .6) * .5, cy + iy * (d + .6) * .5))
        return max(vals) + .055

    def panel(name, cx, cy, w, d, front, u, z, size_u, size_z, material, out=.07):
        if front in ('south', 'north'):
            sign = -1 if front == 'south' else 1
            return box(name, (size_u, .13, size_z),
                       (cx + u, cy + sign * (d / 2 + out), z), material)
        sign = 1 if front == 'east' else -1
        return box(name, (.13, size_u, size_z),
                   (cx + sign * (w / 2 + out), cy + u, z), material)

    def window(name, cx, cy, w, d, front, u, floor_z):
        z = floor_z + 2.35
        panel(name + '_frame', cx, cy, w, d, front, u, z, 1.36, 1.16, wood_dark, .055)
        panel(name + '_dark', cx, cy, w, d, front, u, z, 1.10, .91, dark, .125)
        if front in ('south', 'north'):
            sign = -1 if front == 'south' else 1
            x, y = cx + u, cy + sign * (d / 2 + .205)
            box(name + '_bar_v', (.065, .10, .91), (x, y, z), wood)
            box(name + '_bar_h', (1.10, .10, .065), (x, y, z), wood)
        else:
            sign = 1 if front == 'east' else -1
            x, y = cx + sign * (w / 2 + .205), cy + u
            box(name + '_bar_v', (.10, .065, .91), (x, y, z), wood)
            box(name + '_bar_h', (.10, 1.10, .065), (x, y, z), wood)

    def house(key, cx, cy, w, d, height, wall, front='south', rafters=False, windows=True):
        z = floor_height(cx, cy, w, d)
        FLOORS[key] = (cx, cy, z)
        box('V_%s_foundation' % key, (w + .55, d + .55, .9),
            (cx, cy, z - .45), concrete)
        box('V_%s_body' % key, (w, d, height), (cx, cy, z + height / 2), wall)
        box('V_%s_roof' % key, (w + .5, d + .5, .28),
            (cx, cy, z + height + .14), roof)
        top = z + height + .28
        box('V_%s_parapet_s' % key, (w + .5, .22, .44), (cx, cy - d / 2, top + .22), wall)
        box('V_%s_parapet_n' % key, (w + .5, .22, .44), (cx, cy + d / 2, top + .22), wall)
        box('V_%s_parapet_w' % key, (.22, d + .5, .44), (cx - w / 2, cy, top + .22), wall)
        box('V_%s_parapet_e' % key, (.22, d + .5, .44), (cx + w / 2, cy, top + .22), wall)

        if height < 3.0:
            door_w, door_h, frame_w, frame_h = 1.12, 1.72, 1.40, 1.92
        else:
            door_w, door_h, frame_w, frame_h = 1.36, 2.28, 1.66, 2.50
        panel('V_%s_door_frame' % key, cx, cy, w, d, front, 0, z + frame_h / 2,
              frame_w, frame_h, wood_dark, .055)
        panel('V_%s_door' % key, cx, cy, w, d, front, 0, z + door_h / 2,
              door_w, door_h, wood, .13)
        if front in ('south', 'north'):
            sign = -1 if front == 'south' else 1
            sx, sy = cx, cy + sign * (d / 2 + .62)
            box('V_%s_step' % key, (2.1, 1.15, .18), (sx, sy, h(sx, sy) + .09), concrete)
        else:
            sign = 1 if front == 'east' else -1
            sx, sy = cx + sign * (w / 2 + .62), cy
            box('V_%s_step' % key, (1.15, 2.1, .18), (sx, sy, h(sx, sy) + .09), concrete)

        if windows:
            window('V_%s_win_a' % key, cx, cy, w, d, front, -w * .28 if front in ('south', 'north') else -d * .27, z)
            window('V_%s_win_b' % key, cx, cy, w, d, front, w * .28 if front in ('south', 'north') else d * .27, z)

        if rafters:
            for i in range(5):
                u = -w * .38 + i * w * .19
                if front == 'south':
                    box('V_%s_rafter_%d' % (key, i), (.16, .55, .18),
                        (cx + u, cy - d / 2 - .18, z + height - .16), wood_dark)
        return z

    def wall_run(name, x0, y0, x1, y1, material=adobe, thick=.34, high=1.34):
        length = math.hypot(x1 - x0, y1 - y0)
        n = max(1, int(math.ceil(length / 2.8)))
        ang = math.atan2(y1 - y0, x1 - x0)
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            mx = x0 + (x1 - x0) * (t0 + t1) * .5
            my = y0 + (y1 - y0) * (t0 + t1) * .5
            seg_len = length / n + .09
            box('%s_%02d' % (name, i), (seg_len, thick, high),
                (mx, my, h(mx, my) + high / 2 - .09), material, rot=(0, 0, ang))

    def subtract_gap(a, b, gap):
        if not gap:
            return [(a, b)]
        g0, g1 = gap
        out = []
        if a < min(g0, b):
            out.append((a, min(g0, b)))
        if b > max(g1, a):
            out.append((max(g1, a), b))
        return [(u, v) for u, v in out if v - u > .12]

    def gate(key, side, at, fixed, width):
        if side in ('south', 'north'):
            y = fixed
            ends = (at - width / 2, at + width / 2)
            gz = max(h(x, y) for x in ends) + .04
            for i, x in enumerate(ends):
                box('V_%s_gate_post_%d' % (key, i), (.34, .38, 2.35),
                    (x, y, gz + 1.02), wood_dark)
            box('V_%s_gate_lintel' % key, (width + .45, .32, .30),
                (at, y, gz + 2.12), wood)
        else:
            x = fixed
            ends = (at - width / 2, at + width / 2)
            gz = max(h(x, y) for y in ends) + .04
            for i, y in enumerate(ends):
                box('V_%s_gate_post_%d' % (key, i), (.38, .34, 2.35),
                    (x, y, gz + 1.02), wood_dark)
            box('V_%s_gate_lintel' % key, (.32, width + .45, .30),
                (x, at, gz + 2.12), wood)

    def compound(key, xmin, xmax, ymin, ymax, gate_side, gate_at, gate_width=3.1):
        sides = [('south', xmin, xmax, ymin, True), ('north', xmin, xmax, ymax, True),
                 ('west', ymin, ymax, xmin, False), ('east', ymin, ymax, xmax, False)]
        for side, a, b, fixed, horizontal in sides:
            gap = (gate_at - gate_width / 2, gate_at + gate_width / 2) if side == gate_side else None
            for k, (u0, u1) in enumerate(subtract_gap(a, b, gap)):
                if horizontal:
                    wall_run('V_%s_wall_%s_%d' % (key, side, k), u0, fixed, u1, fixed)
                else:
                    wall_run('V_%s_wall_%s_%d' % (key, side, k), fixed, u0, fixed, u1)
        gate(key, gate_side, gate_at,
             {'south': ymin, 'north': ymax, 'west': xmin, 'east': xmax}[gate_side], gate_width)

    # 老村长家：正房在北，院门朝南，经短巷接东西主街。
    house('elder_house', -23, 15, 12, 8, 4.6, adobe, 'south', True)
    compound('elder_yard', -30.5, -14.5, 6.3, 21.0, 'south', -19.0, 3.2)
    road_strip('V_elder_path', -23, 10.7, -19, 6.2, 2.1, earth, .078, 1.0)
    road_strip('V_elder_lane', -19, 6.35, -19, 4.45, 2.4, earth, .071, 1.0)

    # 蒿子面作坊：前廊、灶台、蒸笼和门外晾面架。
    noodle_z = house('noodle_house', 21, 14, 11, 8, 4.2, adobe_light, 'south', True)
    compound('noodle_yard', 14.0, 30.0, 6.0, 20.5, 'south', 21.0, 3.2)
    road_strip('V_noodle_path', 21, 10.7, 21, 4.45, 2.3, earth, .078, 1.0)
    for i, x in enumerate((16.35, 25.65)):
        beam('V_noodle_porch_post_%d' % i, (x, 8.0, h(x, 8.0)),
             (x, 8.0, noodle_z + 3.0), .12, wood, 6)
    box('V_noodle_porch_beam', (9.7, .20, .22),
        (21, 8.0, noodle_z + 2.93), wood_dark)
    box('V_noodle_awning', (10.1, 2.55, .13),
        (21, 8.95, noodle_z + 3.18), straw, rot=(.10, 0, 0))
    box('V_noodle_stove', (1.55, 1.25, .92), (16.7, 8.8, h(16.7, 8.8) + .46), adobe)
    box('V_noodle_stove_mouth', (.62, .08, .43),
        (16.7, 8.14, h(16.7, 8.8) + .38), dark)
    cylinder('V_noodle_steamer_a', .57, .34, (16.7, 8.8, h(16.7, 8.8) + 1.08), wood, 10)
    cylinder('V_noodle_steamer_b', .53, .32, (16.7, 8.8, h(16.7, 8.8) + 1.40), wood, 10)
    cone('V_noodle_steamer_lid', 16.7, 8.8, h(16.7, 8.8) + 1.65, .55, .20, straw, 10, .08)
    rack_z = max(h(25.4, 8.4), h(29.6, 8.4)) + 2.30
    for i, x in enumerate((25.4, 29.6)):
        beam('V_noodle_rack_post_%d' % i, (x, 8.4, h(x, 8.4)),
             (x, 8.4, rack_z), .10, wood, 5)
    box('V_noodle_rack_beam', (4.6, .13, .15), (27.5, 8.4, rack_z), wood)
    for i in range(9):
        x = 25.8 + i * .42
        box('V_noodle_strand_%02d' % i, (.035, .045, .72 + .08 * (i % 3)),
            (x, 8.4, rack_z - .43), noodle)

    # 老马牧户家与南侧独立羊圈。
    house('ma_house', -24, -12, 10, 7, 3.8, adobe_light, 'east')
    compound('ma_yard', -31.0, -17.0, -17.0, -6.0, 'east', -11.8, 3.0)
    road_strip('V_ma_yard_path', -19, -12, -16.95, -11.8, 2.6, earth, .078, 1.0)
    road_strip('V_ma_lane', -17.0, -11.8, 2.35, -11.8, 3.0, gravel, .066, 1.4)

    def fence_run(name, x0, y0, x1, y1):
        length = math.hypot(x1 - x0, y1 - y0)
        n = max(1, int(math.ceil(length / 2.5)))
        pts = []
        for i in range(n + 1):
            t = i / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            z = h(x, y)
            pts.append((x, y, z))
            box('%s_post_%02d' % (name, i), (.15, .15, 1.55), (x, y, z + .70), wood_dark)
        for i in range(n):
            x0_, y0_, z0 = pts[i]
            x1_, y1_, z1 = pts[i + 1]
            for level in (.55, 1.08):
                beam('%s_rail_%02d_%s' % (name, i, str(level).replace('.', '_')),
                     (x0_, y0_, z0 + level), (x1_, y1_, z1 + level), .055, wood, 4)

    fence_run('V_sheep_fence_s', -35, -27.5, -23, -27.5)
    fence_run('V_sheep_fence_w', -35, -27.5, -35, -19.5)
    fence_run('V_sheep_fence_n', -35, -19.5, -23, -19.5)
    fence_run('V_sheep_fence_e_south', -23, -27.5, -23, -24.0)
    fence_run('V_sheep_fence_e_north', -23, -21.0, -23, -19.5)
    # 羊圈棚子朝东向圈内开口。
    sx, sy = -32.5, -24.4
    sz = h(sx, sy)
    box('V_sheep_shelter_back', (.22, 3.2, 1.85), (-34.55, sy, sz + .85), adobe)
    box('V_sheep_shelter_side', (4.1, .20, 1.55), (sx, sy - 1.5, sz + .72), adobe_light)
    box('V_sheep_shelter_roof', (4.5, 3.6, .18), (sx, sy, sz + 1.82), roof, rot=(0, .06, 0))
    for i, y in enumerate((sy - 1.45, sy + 1.45)):
        beam('V_sheep_shelter_post_%d' % i, (-30.45, y, h(-30.45, y)),
             (-30.45, y, sz + 1.75), .09, wood, 5)
    box('V_sheep_trough', (2.5, .62, .42), (-26.2, -20.8, h(-26.2, -20.8) + .25), wood)
    box('V_sheep_trough_inner', (2.15, .40, .08), (-26.2, -20.8, h(-26.2, -20.8) + .48), dark)

    # 老周家：西向门对主路，工具棚、柴火与水桶放在东侧和南侧。
    house('zhou_house', 21, -12, 9, 7, 3.6, plaster_gray, 'west')
    compound('zhou_yard', 14.5, 28.5, -17.0, -6.0, 'west', -12.0, 3.0)
    road_strip('V_zhou_yard_path', 16.6, -12, 14.45, -12, 2.5, earth, .078, 1.0)
    road_strip('V_zhou_lane', 14.5, -12, 3.5, -12, 3.0, gravel, .068, 1.4)
    house('zhou_toolshed', 26.6, -7.35, 2.6, 2.2, 2.25, wood_dark, 'south', windows=False)
    for i in range(5):
        cylinder('V_zhou_firewood_%d' % i, .15, 2.2,
                 (26.5, -10.0 + (i % 3) * .31, h(26.5, -10.0) + .18 + (i // 3) * .27),
                 wood, 7, axis='X')
    cylinder('V_zhou_barrel', .43, .88, (15.8, -15.2, h(15.8, -15.2) + .44), wood, 10)
    cylinder('V_zhou_barrel_top', .39, .05, (15.8, -15.2, h(15.8, -15.2) + .90), dark, 10)
    beam('V_zhou_tool_handle', (18.0, -6.8, h(18.0, -6.8) + .08),
         (18.5, -6.9, h(18.0, -6.8) + 1.55), .045, wood, 5)
    box('V_zhou_tool_head', (.48, .10, .22), (18.5, -6.9, h(18.0, -6.8) + 1.55), metal)

    # 治沙站：正房朝南，东侧院门绕开面食作坊，气象观测区位于房东。
    house('station_house', 27, 27, 9, 7, 3.8, plaster, 'south')
    compound('station_yard', 20.0, 35.5, 21.5, 34.5, 'south', 32.5, 2.8)
    road_strip('V_station_path', 32.5, 21.6, 32.5, 4.45, 2.4, gravel, .069, 1.4)
    road_strip('V_station_yard_path', 27, 23.2, 32.5, 21.5, 1.9, earth, .078, 1.0)
    wx, wy = 33.4, 28.3
    wz = h(wx, wy)
    cylinder('V_station_mast', .085, 4.4, (wx, wy, wz + 2.2), metal, 6)
    box('V_station_anemo_arm_a', (1.55, .07, .07), (wx, wy, wz + 4.25), metal)
    box('V_station_anemo_arm_b', (.07, 1.55, .07), (wx, wy, wz + 4.25), metal)
    for i, (dx, dy) in enumerate(((.78, 0), (-.78, 0), (0, .78), (0, -.78))):
        ico('V_station_anemo_cup_%d' % i, wx + dx, wy + dy, wz + 4.25,
            .14, .14, .12, metal, 1)
    sx, sy = 33.1, 24.7
    sz = h(sx, sy)
    for i, (dx, dy) in enumerate(((-.48, -.38), (.48, -.38), (-.48, .38), (.48, .38))):
        box('V_station_screen_leg_%d' % i, (.08, .08, 1.25),
            (sx + dx, sy + dy, sz + .62), wood)
    box('V_station_screen', (1.25, 1.0, .92), (sx, sy, sz + 1.42), plaster)
    for i in range(3):
        box('V_station_screen_louver_%d' % i, (1.32, .08, .055),
            (sx, sy - .53, sz + 1.16 + i * .23), wood_dark)
    rx, ry = 22.2, 32.5
    rz = h(rx, ry)
    box('V_station_sample_top', (2.7, .85, .12), (rx, ry, rz + .88), wood)
    for i, dx in enumerate((-1.15, 1.15)):
        for j, dy in enumerate((-.30, .30)):
            box('V_station_sample_leg_%d_%d' % (i, j), (.09, .09, .84),
                (rx + dx, ry + dy, rz + .42), wood)
    for i in range(4):
        cylinder('V_station_sample_%d' % i, .13, .32,
                 (rx - .85 + i * .55, ry, rz + 1.10), concrete, 7)

    # 中央石井、低模老槐树与石磨。
    blob_patch('V_well_apron', 0, 17, 6.0, 5.2, gravel, h, .079, 22, 3, .10)
    wx, wy = 0, 17
    wz = max(h(wx + dx, wy + dy) for dx in (-1.3, 0, 1.3) for dy in (-1.3, 0, 1.3)) + .04
    seg = 12
    verts, faces = [], []
    for zoff, radius in ((-.18, 1.42), (.78, 1.42), (.78, .98), (.12, .98)):
        for i in range(seg):
            a = i / seg * 2 * pi
            verts.append((wx + cos(a) * radius, wy + sin(a) * radius, wz + zoff))
    for i in range(seg):
        j = (i + 1) % seg
        faces.extend([(i, j, seg + j, seg + i),
                      (seg + i, seg + j, 2 * seg + j, 2 * seg + i),
                      (2 * seg + i, 2 * seg + j, 3 * seg + j, 3 * seg + i)])
    mesh_obj('V_well_stone_ring', verts, faces, stone)
    cylinder('V_well_water', .96, .04, (wx, wy, wz + .16), water, 12)
    for i, x in enumerate((-1.72, 1.72)):
        beam('V_well_post_%d' % i, (x, wy, h(x, wy)), (x, wy, wz + 3.25), .16, wood_dark, 6)
    box('V_well_crossbeam', (3.85, .24, .26), (0, wy, wz + 3.15), wood)
    cylinder('V_well_crank', .07, 2.2, (0, wy, wz + 2.55), wood_dark, 6, axis='X')
    beam('V_well_rope', (0, wy, wz + 2.52), (0, wy, wz + .72), .025, straw, 4)
    cylinder('V_well_bucket', .24, .34, (0, wy, wz + .66), wood, 8)

    tx, ty = -7.0, 17.0
    tz = h(tx, ty)
    cylinder('V_locust_trunk', .43, 4.1, (tx, ty, tz + 1.95), wood_dark, 7)
    branch_ends = [(-8.7, 17.4, tz + 4.6), (-5.4, 17.8, tz + 4.9),
                   (-6.4, 15.5, tz + 4.3), (-7.5, 18.5, tz + 5.2)]
    for i, end in enumerate(branch_ends):
        beam('V_locust_branch_%d' % i, (tx, ty, tz + 3.1), end, .16 - i * .018, wood_dark, 6)
    for i, (dx, dy, dz, sx, sy, sz) in enumerate([
            (-1.8, .3, 4.8, 1.8, 1.45, 1.15), (1.6, .6, 5.0, 1.75, 1.35, 1.10),
            (.3, -1.3, 4.55, 1.55, 1.25, .95), (-.4, 1.4, 5.55, 1.55, 1.35, 1.0)]):
        ico('V_locust_crown_%d' % i, tx + dx, ty + dy, tz + dz, sx, sy, sz,
            leaf if i % 2 == 0 else leaf_dry, 1)

    blob_patch('V_mill_apron', 7, 7, 3.2, 2.7, gravel, h, .078, 18, 7, .08)
    mz = max(h(7 + dx, 7 + dy) for dx in (-1.3, 0, 1.3) for dy in (-1.3, 0, 1.3)) + .04
    cylinder('V_mill_base', 1.48, .62, (7, 7, mz + .18), stone, 12)
    cylinder('V_mill_upper', 1.13, .34, (7, 7, mz + .65), concrete, 12)
    cylinder('V_mill_eye', .18, .04, (7, 7, mz + .84), dark, 8)
    beam('V_mill_handle', (7.7, 7, mz + .78), (9.2, 7, mz + 1.55), .075, wood, 5)

    # 南侧打谷场：压实圆面、草垛、谷席与木叉。
    blob_patch('V_threshing_floor', -6, -19, 7.4, 6.0, earth, h, .076, 28, 11, .025, .28)
    for i, (x, y, s) in enumerate(((-11.0, -21.0, 1.25), (-1.5, -22.0, 1.10), (-1.3, -16.2, .92))):
        hz = h(x, y)
        cylinder('V_haystack_base_%d' % i, s * 1.02, .22, (x, y, hz + .10), straw, 9)
        cone('V_haystack_%d' % i, x, y, hz + .90, s, 1.65, straw, 9, .16)
    box('V_grain_mat', (2.8, 1.9, .07), (-5.0, -17.7, h(-5.0, -17.7) + .12), straw, rot=(0, 0, .10))
    for i in range(4):
        box('V_grain_lines_%d' % i, (2.45, .045, .035),
            (-5.0, -18.35 + i * .40, h(-5.0, -17.7) + .17), noodle, rot=(0, 0, .10))
    fx, fy = -2.8, -18.4
    fz = h(fx, fy)
    beam('V_pitchfork_handle', (fx, fy, fz + .05), (fx + .35, fy, fz + 1.75), .045, wood, 5)
    box('V_pitchfork_head', (.62, .08, .08), (fx + .38, fy, fz + 1.77), wood_dark)
    for i in range(3):
        beam('V_pitchfork_tine_%d' % i,
             (fx + .12 + i * .24, fy, fz + 1.76),
             (fx + .14 + i * .24, fy, fz + 2.12), .025, wood_dark, 4)

    # 河套灌区：村东的渠沟、畦田与向日葵田。
    canal_x = 35.5
    road_strip('V2_main_canal_water', canal_x, -31, canal_x, 34, 2.5, water, .052, 1.6, 3)
    for dx in (-1.55, 1.55):
        road_strip('V2_canal_bank_%s' % str(dx).replace('-', 'm'),
                   canal_x + dx, -31, canal_x + dx, 34, .65, earth, .095, 1.6, 2)
    for j, y in enumerate(range(-27, 33, 7)):
        box('V2_sluice_%d' % j, (3.9, .42, .22), (canal_x, y, h(canal_x, y) + .34), wood_dark)
        box('V2_sluice_gate_%d' % j, (2.25, .12, .62), (canal_x, y, h(canal_x, y) + .50), metal)

    field_mat = mat('V2_field', 'soil', (0.47, 0.40, 0.25, 1), .98, uv_scale=.30)
    crop_mat = mat('V2_crop', None, (0.40, 0.48, 0.24, 1), .98)
    sun_mat = mat('V2_sunflower', None, (0.88, 0.65, 0.16, 1), .92)
    for fi, (fx, fy, fw, fd) in enumerate([]):
        blob_patch('V2_field_soil_%d' % fi, fx, fy, fw / 2, fd / 2, field_mat, h, .071, 18, fi, .03, .20)
        for r in range(6):
            yy = fy - fd / 2 + .8 + r * (fd - 1.6) / 5
            road_strip('V2_field_ridge_%d_%d' % (fi, r), fx - fw / 2 + .6, yy,
                       fx + fw / 2 - .6, yy, .34, earth, .083, 1.4, 1)
            for c in range(7):
                xx = fx - fw / 2 + 1.2 + c * (fw - 2.4) / 6
                zz = h(xx, yy)
                cylinder('V2_crop_stem_%d_%d_%d' % (fi, r, c), .035, .65,
                         (xx, yy, zz + .34), crop_mat, 5)
                ico('V2_crop_top_%d_%d_%d' % (fi, r, c), xx, yy, zz + .72,
                    .22, .18, .18, crop_mat, 1)

    # 葵花种植户的田头：低模花盘与茎，不使用 sprite。
    for i in range(22):
        fx = 20.0 + (i % 6) * 1.55
        fy = -29.0 + (i // 6) * 1.55
        fz = h(fx, fy)
        cylinder('V2_sun_stem_%02d' % i, .045, 1.55, (fx, fy, fz + .78), crop_mat, 5)
        head = cylinder('V2_sun_head_%02d' % i, .34, .12, (fx, fy - .05, fz + 1.60), sun_mat, 10)
        head.rotation_euler[0] = math.pi / 2.6
        ico('V2_sun_center_%02d' % i, fx, fy - .16, fz + 1.62, .20, .09, .20, wood_dark, 1)

    # 机井小院：井口、水泵、配电箱与输水管。
    jx, jy = -15.2, -14.5
    jz = h(jx, jy)
    cylinder('V2_well_collar', 1.05, .42, (jx, jy, jz + .20), concrete, 12)
    cylinder('V2_well_dark', .82, .05, (jx, jy, jz + .43), dark, 12)
    box('V2_pump_base', (1.25, .85, .24), (jx + 1.5, jy, jz + .14), concrete)
    cylinder('V2_pump_body', .28, 1.05, (jx + 1.5, jy, jz + .76), metal, 8)
    beam('V2_pump_handle', (jx + 1.5, jy, jz + 1.25),
         (jx + 2.35, jy, jz + 1.65), .055, metal, 6)
    beam('V2_outlet_pipe', (jx + 1.5, jy - .25, jz + .75),
         (jx + 1.5, jy - 2.2, jz + .55), .10, metal, 8)

    # 村口简易门柱与横木，不做华丽牌楼。
    ex, ey = 0, -31
    ez = max(h(-4.25, ey), h(4.25, ey)) + .04
    for i, x in enumerate((-4.25, 4.25)):
        box('V_entrance_post_%d' % i, (.48, .48, 3.25), (x, ey, ez + 1.38), wood_dark)
        box('V_entrance_foot_%d' % i, (.78, .78, .52), (x, ey, h(x, ey) + .22), concrete)
    box('V_entrance_beam', (9.2, .38, .42), (ex, ey, ez + 2.82), wood)
    box('V_entrance_sign', (3.6, .18, .82), (ex, ey - .24, ez + 2.30), wood_dark)

    # 路边、院墙与村口的零散石块。
    rock_specs = [(-4.15, -27.5, .8), (4.2, -25.0, .65), (-4.05, -14.0, .55),
                  (4.25, -7.0, .7), (-4.1, 6.7, .55), (4.1, 11.5, .7),
                  (-4.2, 21.2, .6), (-31.5, 4.9, .65), (-12.0, 5.0, .5),
                  (12.2, 5.1, .6), (30.8, 5.0, .55), (-35.8, -17.8, .7),
                  (35.8, -15.8, .55), (36.8, 23.0, .65)]
    for i, (x, y, s) in enumerate(rock_specs):
        boulder('V_road_rock_%02d' % i, x, y, s * 1.7, s * 1.25, s * .72, stone, i)

    # 耐旱灌木与枯草，全部位于院墙和道路之外。
    shrub_specs = [(-38.5, 18, .9), (-37.5, 8.0, .7), (-35.5, -4.0, .85),
                   (-38.0, -14.5, .9), (-37.0, -30.0, .75), (-12.2, 19.2, .65),
                   (-11.8, 10.0, .7), (-12.0, -3.8, .65), (-10.8, -22.0, .8),
                   (12.0, 19.0, .7), (12.2, 10.8, .6), (11.5, -4.2, .75),
                   (12.0, -23.0, .8), (37.2, 17.5, .85), (37.5, 7.0, .65),
                   (36.8, -7.5, .8), (36.0, -25.0, .75), (38.0, 31.0, .8)]
    for i, (x, y, s) in enumerate(shrub_specs):
        z = h(x, y)
        cylinder('V_shrub_stem_%02d' % i, .07 * s, .65 * s,
                 (x, y, z + .32 * s), wood_dark, 5)
        ico('V_shrub_crown_%02d' % i, x, y, z + .78 * s,
            .72 * s, .66 * s, .55 * s, leaf_dry if i % 3 else leaf, 1)

    grass_specs = [(-39, -2), (-33, 5.2), (-13, 4.8), (-6.8, 5.4), (8.8, 4.9),
                   (34.5, 4.8), (-39, -22), (-15, -20), (-11, -15), (12, -20),
                   (16, -23), (35, -20), (-9, 23), (10, 22), (36, 33), (-35, 25)]
    for i, (x, y) in enumerate(grass_specs):
        grass_tuft('V_dry_grass_%02d' % i, x, y, .75 + .18 * (i % 3), straw)

    # JS 放置 NPC 时可直接使用这些 x,y，高度仍由同一个 h 计算。
    markers = [
        ('npc_canal', -19.0, 7.6),
        ('npc_farmer', 21.5, 7.4),
        ('npc_wellman', -15.5, -11.8),
        ('npc_dough', 13.2, -11.7),
        ('npc_sunflower', 21.0, -21.5),
        ('npc_huzi', 4.8, -28.6),
        ('entrance', 0.0, -31.0),
    ]
    for key, x, y in markers:
        ob = bpy.data.objects.new('V_' + key, None)
        bpy.context.collection.objects.link(ob)
        ob.empty_display_type = 'PLAIN_AXES'
        ob.empty_display_size = .55
        ob.location = (x, y, h(x, y) + .05)
        print('V_POINT %s x=%.2f y=%.2f h=%.4f' % (key, x, y, h(x, y)))
    for key, (x, y, z) in FLOORS.items():
        print('V_FLOOR %s x=%.2f y=%.2f z=%.4f' % (key, x, y, z))


def merge_static_meshes():
    """合并同材质、同贴图参数的静态构件；保留地形与 NPC 标记对象。"""
    groups = {}
    for ob in list(bpy.context.scene.objects):
        if ob.type != 'MESH' or ob.name == 'village_ground':
            continue
        key = tuple(ma.name if ma else '' for ma in ob.data.materials)
        groups.setdefault(key, []).append(ob)
    merged = 0
    for obs in groups.values():
        if len(obs) < 2:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for ob in obs:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.join()
        ob = bpy.context.object
        ob.name = 'V_merged_%02d' % merged
        ob.data.name = ob.name
        merged += 1
    bpy.ops.object.select_all(action='DESELECT')
    return merged


def main():
    args = argv()
    out = os.path.join(MODELS, 'village2.glb')
    if '--out' in args:
        out = os.path.abspath(args[args.index('--out') + 1])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    clear()
    build_village()
    print('V_MERGED_GROUPS', merge_static_meshes())
    mesh_count = sum(1 for ob in bpy.context.scene.objects if ob.type == 'MESH')
    print('V_MESH_COUNT', mesh_count)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )
    print('EXPORTED', out, os.path.getsize(out))


main()
