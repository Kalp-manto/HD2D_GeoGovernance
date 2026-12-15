"""第一关治沙站：专门外观 + 可复用室内场景。

坐标约定：Blender (x, y, z)，z 向上；正门朝南（-y）。
外观原点在正门前方地面；室内原点在南门地面。
运行：
  D:\\Blender\\blender.exe -b -P tools/blender/build_station.py
"""
import bpy
import math
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art', 'tex')
MODELS = os.path.join(ROOT, 'public', 'models')


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for b in list(block):
            try:
                block.remove(b)
            except Exception:
                pass


def mat(name, color, rough=.9, texture=None):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    if texture:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        img = bpy.data.images.load(os.path.join(ART, texture), check_existing=True)
        tex.interpolation = 'Closest'
        tex.image = img
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        coord = m.node_tree.nodes.new('ShaderNodeTexCoord')
        mapping = m.node_tree.nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = (2.2, 2.2, 2.2)
        m.node_tree.links.new(coord.outputs['Generated'], mapping.inputs['Vector'])
        m.node_tree.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
    return m


def box(name, size, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    ob.rotation_euler = rot
    ob.data.materials.append(material)
    return ob


def cyl(name, radius, depth, loc, material, seg=10, rot=(0, 0, 0), r2=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=radius if r2 is None else r2,
                                        depth=depth, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(material)
    return ob


def beam(name, a, b, r, material, seg=6):
    import mathutils
    va, vb = mathutils.Vector(a), mathutils.Vector(b)
    d = vb - va
    ob = cyl(name, r, d.length, (va + vb) * .5, material, seg)
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return ob


def ico(name, loc, scale, material, sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=loc)
    ob = bpy.context.object
    ob.scale = scale
    ob.data.materials.append(material)
    return ob


class Palette:
    def __init__(self):
        self.adobe = mat('S_adobe', (.63, .55, .42), .97, 'sand.png')
        self.plaster = mat('S_plaster', (.74, .71, .61), .95, 'concrete.png')
        self.wainscot = mat('S_wainscot', (.38, .49, .48), .93)
        self.roof = mat('S_roof', (.39, .43, .42), .94, 'concrete.png')
        self.wood = mat('S_wood', (.43, .30, .18), .92)
        self.wood_dark = mat('S_wood_dark', (.27, .19, .13), .94)
        self.metal = mat('S_metal', (.43, .47, .46), .62)
        self.dark = mat('S_dark', (.10, .12, .11), .98)
        self.glass = mat('S_glass', (.25, .36, .38), .35)
        self.stone = mat('S_stone', (.52, .49, .42), .96)
        self.sand = mat('S_sand', (.78, .66, .46), .98, 'sand.png')
        self.paper = mat('S_paper', (.82, .77, .63), .92)
        self.map_green = mat('S_map_green', (.38, .49, .35), .95)
        self.map_ochre = mat('S_map_ochre', (.67, .53, .31), .95)
        self.red = mat('S_red', (.52, .20, .15), .9)
        self.ceramic = mat('S_ceramic', (.76, .75, .66), .82)
        self.stove = mat('S_stove', (.20, .22, .21), .72)


def window(p, name, x, y, z, w=1.35, h=1.15):
    box(name + '_frame', (w + .18, .12, h + .18), (x, y, z), p.wood_dark)
    box(name + '_glass', (w, .14, h), (x, y - .04, z), p.glass)
    box(name + '_barv', (.06, .17, h), (x, y - .12, z), p.wood)
    box(name + '_barh', (w, .17, .06), (x, y - .12, z), p.wood)


def door(p, name, x, y, z=1.25, w=1.45, h=2.5):
    box(name + '_frame', (w + .22, .18, h + .18), (x, y, z), p.wood_dark)
    box(name + '_leaf', (w, .14, h), (x, y - .06, z), p.wood)
    box(name + '_panel1', (w * .72, .04, h * .32), (x, y - .15, z + .48), p.wood_dark)
    box(name + '_panel2', (w * .72, .04, h * .32), (x, y - .15, z - .48), p.wood_dark)
    ico(name + '_handle', (x + w * .32, y - .18, z), (.07, .05, .07), p.metal, 1)


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_materials='EXPORT')
    print('EXPORTED', path, os.path.getsize(path))


def build_exterior():
    p = Palette()
    # 房屋：正门在 y=0，北墙到 y=7.2。
    box('foundation', (11.6, 7.8, .55), (0, 3.5, -.18), p.stone)
    box('body', (11, 7.2, 4.1), (0, 3.6, 2.15), p.plaster)
    box('wainscot', (11.06, 7.26, 1.05), (0, 3.6, .63), p.wainscot)
    box('roof', (11.6, 7.8, .28), (0, 3.6, 4.34), p.roof)
    for x in (-5.65, 5.65):
        box('parapet_side', (.24, 7.8, .48), (x, 3.6, 4.66), p.plaster)
    box('parapet_back', (11.6, .24, .48), (0, 7.35, 4.66), p.plaster)
    box('parapet_front', (11.6, .24, .36), (0, -.15, 4.58), p.plaster)
    door(p, 'front_door', 0, -.08, 1.30)
    window(p, 'window_left', -3.35, -.10, 2.55)
    window(p, 'window_right', 3.35, -.10, 2.55)
    box('sign_board', (3.9, .16, .72), (0, -.24, 3.55), p.wood_dark)
    for i, w in enumerate((.55, .42, .68, .36)):
        box('sign_mark_%d' % i, (w, .035, .10), (-1.25 + i * .72, -.34, 3.57), p.paper)
    box('step', (2.5, 1.0, .20), (0, -.62, .02), p.stone)

    # 东侧工具棚与样品箱。
    box('toolshed', (3.0, 2.5, 2.3), (7.0, 4.7, 1.15), p.wood_dark)
    box('toolshed_roof', (3.35, 2.85, .18), (7.0, 4.7, 2.38), p.roof)
    door(p, 'shed_door', 7.0, 3.40, 1.05, 1.25, 2.0)
    for i in range(3):
        box('sample_crate_%d' % i, (.85, .65, .55), (5.9 + i * .95, 1.0, .28 + (i == 2) * .55), p.wood)

    # 门前小院、围栏与入口。
    for x in (-6.4, 6.4):
        box('yard_wall_side', (.30, 8.8, 1.25), (x, -3.0, .55), p.adobe)
    box('yard_wall_front_l', (4.1, .30, 1.25), (-4.35, -7.2, .55), p.adobe)
    box('yard_wall_front_r', (4.1, .30, 1.25), (4.35, -7.2, .55), p.adobe)
    for x in (-2.25, 2.25):
        box('gate_post', (.38, .38, 2.2), (x, -7.2, 1.0), p.wood_dark)
    box('gate_lintel', (4.9, .34, .30), (0, -7.2, 2.0), p.wood)

    # 气象观测场：围栏、风速杆、百叶箱。
    wx, wy = -8.7, 3.8
    cyl('anemo_mast', .07, 4.2, (wx, wy, 2.1), p.metal, 6)
    box('anemo_arm_a', (1.45, .06, .06), (wx, wy, 4.05), p.metal)
    box('anemo_arm_b', (.06, 1.45, .06), (wx, wy, 4.05), p.metal)
    for dx, dy in ((.72, 0), (-.72, 0), (0, .72), (0, -.72)):
        ico('anemo_cup', (wx + dx, wy + dy, 4.05), (.13, .13, .11), p.metal)
    for dx, dy in ((-1.1, -.9), (1.1, -.9), (-1.1, .9), (1.1, .9)):
        box('screen_leg', (.08, .08, 1.1), (wx + dx, wy + dy, .55), p.wood)
    box('screen_box', (1.65, 1.35, .85), (wx, wy, 1.35), p.paper)
    for i in range(3):
        box('screen_louver', (1.72, .06, .055), (wx, wy - .70, 1.10 + i * .23), p.wood_dark)

    # 土路与少量耐旱灌木。
    box('path', (3.0, 8.0, .06), (0, -3.7, -.02), p.sand)
    for i, (x, y, s) in enumerate([(-7, -5.8, .7), (8.8, -4.0, .8), (-9.5, 7.2, .9), (9.2, 8.0, .65)]):
        cyl('shrub_stem', .06, .55 * s, (x, y, .28 * s), p.wood_dark, 5)
        ico('shrub_crown', (x, y, .68 * s), (.65 * s, .58 * s, .48 * s), p.map_green)

    export(os.path.join(MODELS, 'station.glb'))


def build_interior():
    p = Palette()
    # 12×9m，南门敞开；相机在南门附近，北墙挂图。
    box('floor', (12, 9, .18), (0, 0, -.10), p.wood_dark)
    for i in range(14):
        box('floor_board', (.035, 8.9, .025), (-5.7 + i * .88, 0, .01), p.wood)
    box('north_wall', (12.2, .22, 4.2), (0, 4.5, 2.1), p.plaster)
    box('west_wall', (.22, 9, 4.2), (-6, 0, 2.1), p.plaster)
    box('east_wall', (.22, 9, 4.2), (6, 0, 2.1), p.plaster)
    box('ceiling', (12.2, 9.2, .16), (0, 0, 4.25), p.wood_dark)
    box('north_wainscot', (12.05, .26, 1.05), (0, 4.34, .55), p.wainscot)
    box('west_wainscot', (.26, 8.9, 1.05), (-5.86, 0, .55), p.wainscot)
    box('east_wainscot', (.26, 8.9, 1.05), (5.86, 0, .55), p.wainscot)
    # 南墙只做门洞两侧，避免挡住镜头。
    box('south_wall_l', (4.6, .22, 4.2), (-3.7, -4.5, 2.1), p.plaster)
    box('south_wall_r', (4.6, .22, 4.2), (3.7, -4.5, 2.1), p.plaster)
    box('door_lintel', (3.0, .24, .55), (0, -4.5, 3.92), p.wood_dark)

    # 北墙治沙地图板：木框、黄绿区块、路线。
    box('map_frame', (4.8, .14, 2.35), (-1.2, 4.28, 2.55), p.wood_dark)
    box('map_paper', (4.45, .16, 2.02), (-1.2, 4.18, 2.55), p.paper)
    for i, (x, z, sx, sz, m) in enumerate([
            (-2.4, 2.7, 1.3, .8, p.map_ochre), (-.6, 2.3, 1.7, 1.0, p.map_green),
            (-1.4, 3.1, 2.4, .35, p.map_ochre)]):
        box('map_region_%d' % i, (sx, .03, sz), (x, 4.08, z), m)
    for i in range(4):
        box('map_route_%d' % i, (.055, .035, 1.6), (-2.8 + i * .85, 4.04, 2.45), p.red,
            rot=(0, 0, .42))

    # 办公桌、椅子、图纸、搪瓷杯、暖水瓶。
    box('desk_top', (3.4, 1.55, .16), (2.1, 1.55, .92), p.wood)
    for x in (.65, 3.55):
        for y in (.95, 2.15):
            box('desk_leg', (.12, .12, .88), (x, y, .45), p.wood_dark)
    box('desk_drawer', (1.2, 1.30, .34), (2.85, 1.55, .70), p.wood_dark)
    box('desk_paper', (1.15, .78, .025), (1.65, 1.45, 1.02), p.paper, rot=(0, 0, .12))
    cyl('thermos', .13, .52, (3.35, 1.95, 1.28), p.red, 10)
    cyl('cup', .11, .18, (2.85, 1.15, 1.12), p.ceramic, 10)
    box('chair_seat', (1.0, .95, .14), (2.1, 2.85, .55), p.wood_dark)
    box('chair_back', (1.0, .14, 1.0), (2.1, 3.25, 1.02), p.wood)
    for x in (1.72, 2.48):
        for y in (2.55, 3.12):
            box('chair_leg', (.09, .09, .52), (x, y, .27), p.wood_dark)

    # 西墙资料柜与标本架。
    for i in range(2):
        box('cabinet_%d' % i, (1.65, .62, 2.25), (-4.85, -.8 + i * 1.75, 1.15), p.wood_dark)
        for j in range(3):
            box('cabinet_drawer', (1.45, .06, .52), (-4.85, -.47 + i * 1.75, .55 + j * .65), p.wood)
            box('cabinet_handle', (.34, .06, .045), (-4.85, -.42 + i * 1.75, .55 + j * .65), p.metal)
    box('sample_shelf', (.65, 2.7, .12), (-5.45, 2.4, 1.15), p.wood)
    box('sample_shelf2', (.65, 2.7, .12), (-5.45, 2.4, 2.05), p.wood)
    for row, z in enumerate((1.38, 2.28)):
        for i in range(5):
            cyl('sand_sample_%d_%d' % (row, i), .11, .34,
                (-5.42, 1.35 + i * .48, z), p.stone if i % 2 else p.map_ochre, 7)

    # 东墙长椅、炉子与烟囱。
    box('bench', (.85, 2.6, .16), (5.15, 1.5, .52), p.wood)
    for y in (.55, 2.45):
        box('bench_leg', (.65, .12, .50), (5.15, y, .25), p.wood_dark)
    cyl('stove', .48, .85, (4.5, -2.3, .55), p.stove, 10)
    cyl('stove_pipe', .10, 3.2, (4.5, -2.3, 2.35), p.metal, 8)
    cyl('stove_kettle', .30, .30, (4.5, -2.3, 1.12), p.metal, 10)
    for i in range(5):
        cyl('coal_%d' % i, .12, .10, (4.25 + (i % 3) * .2, -2.65, .08), p.dark, 6)

    # 门口防滑垫与暖光顶灯。
    box('entrance_mat', (2.6, 1.4, .035), (0, -3.75, .03), p.map_red if hasattr(p, 'map_red') else p.red)
    cyl('lamp_shade', .38, .20, (0, .2, 3.85), p.metal, 12)
    ico('lamp_bulb', (0, .2, 3.68), (.16, .16, .18), p.paper, 1)

    export(os.path.join(MODELS, 'interior_station.glb'))


def main():
    os.makedirs(MODELS, exist_ok=True)
    clear()
    build_exterior()
    clear()
    build_interior()


main()
