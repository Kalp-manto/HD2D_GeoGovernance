"""第一关开场正式模型：风格对照与节点检查渲染。

与 build_prologue.py 配套，只做审图，不进运行时。
所有镜次共用同一套光（暖白主光 + 冷灰环境）与同一台相机语言，
以便把新资产和 public/models 里现有模型直接并排看材质、面密度与轮廓。

运行：
  blender -b -P tools/blender/preview_prologue.py

输出（默认 tools/blender/_preview/，不进 public/）：
  cmp_station_style.png   左：现有 station.glb；右：新 prologue1 站房 + 雨棚段
  cmp_train_kit.png       新列车 + 新站台 + 现有 kit 组件（按轨距尺度换算）
  cmp_train_detail.png    车门 95° / 车梯 / 车轮 + 轴心标记
  hero_prologue.png       按分镜 B3–B4 机位的开场成片预览
"""
import math
import os

import bpy
import numpy as np
from math import radians

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MODELS = os.path.join(ROOT, 'public', 'models')
PRO = os.path.join(MODELS, 'prologue')
KIT = os.path.join(MODELS, 'kit')
OUT = os.path.join(ROOT, 'tools', 'blender', '_preview')


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=.9, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color[:3], 1)
    bsdf.inputs['Roughness'].default_value = rough
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*color[:3], 1)
        bsdf.inputs['Emission Strength'].default_value = emit
    return m


def studio(ground_z=-1.05, ground_color=(.62, .55, .42)):
    """统一环境：地面、太阳、天空；与关卡里的沙黄基调一致。"""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 4
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_depth = '8'
    scene.view_settings.view_transform = 'Standard'

    world = bpy.data.worlds.new('W')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.52, .58, .64, 1)
    bg.inputs['Strength'].default_value = .45

    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, ground_z))
    g = bpy.context.object
    g.name = 'ground'
    g.data.materials.append(mat('preview_ground', ground_color, .95))

    bpy.ops.object.light_add(type='SUN', location=(-40, -60, 80))
    sun = bpy.context.object
    sun.data.energy = 2.6
    sun.data.angle = radians(4)
    sun.rotation_euler = (radians(48), radians(6), radians(38))
    return scene


def camera(loc, target, ortho=None, lens=42):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.data.lens = lens
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = ortho
    bpy.ops.object.empty_add(location=target)
    tgt = bpy.context.object
    c = cam.constraints.new('TRACK_TO')
    c.target = tgt
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    bpy.context.scene.camera = cam
    return cam, tgt


def label(cam, text, px, py, size_px=22, color=(.10, .09, .08)):
    """挂在相机上的说明文字：px/py 为画布像素坐标（左上原点）。"""
    scene = bpy.context.scene
    img_w, img_h = scene.render.resolution_x, scene.render.resolution_y
    if cam.data.type == 'ORTHO':
        d = 6.0
        cover = cam.data.ortho_scale
        wpp = cover / (img_w if img_w >= img_h else img_h)
    else:
        tgt = cam.constraints[0].target
        dist = (cam.matrix_world.translation - tgt.matrix_world.translation).length
        d = max(2.0, dist * .32)
        hfov = 2 * math.atan(cam.data.sensor_width / (2 * cam.data.lens))
        wpp = (2 * d * math.tan(hfov / 2)) / img_w
    bpy.ops.object.text_add(location=(0, 0, 0))
    ob = bpy.context.object
    ob.data.body = text
    ob.data.align_x = 'LEFT'
    ob.data.align_y = 'TOP'
    ob.data.size = size_px * wpp * 1.35
    ob.parent = cam
    ob.location = ((px - img_w / 2) * wpp, (img_h / 2 - py) * wpp, -d)
    ob.rotation_euler = (0, 0, 0)
    ob.data.materials.append(mat('label_%d' % len(bpy.data.objects), color, .9, emit=1.6))
    return ob


def import_glb(path, loc=(0, 0, 0), scale=1.0, rz=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before]
    bpy.ops.object.empty_add(location=loc)
    root = bpy.context.object
    root.name = os.path.basename(path) + '_root'
    root.scale = (scale, scale, scale)
    root.rotation_euler = (0, 0, rz)
    for o in objs:
        if o.parent is None:
            o.parent = root
    return root, objs


def find(objs, name):
    for o in objs:
        if o.name == name or o.name.split('.')[0] == name:
            return o
    raise KeyError(name)


def view(w, h):
    scene = bpy.context.scene
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100


def render(path, w=None, h=None):
    scene = bpy.context.scene
    if w and h:
        view(w, h)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def stitch(paths, out, gap=6):
    imgs = [bpy.data.images.load(p) for p in paths]
    w = sum(i.size[0] for i in imgs) + gap * (len(imgs) - 1)
    h = max(i.size[1] for i in imgs)
    canvas = np.zeros((h, w, 4), dtype=np.float32)
    canvas[:, :, :3] = .09
    canvas[:, :, 3] = 1
    x = 0
    for i in imgs:
        iw, ih = i.size
        px = np.array(i.pixels[:], dtype=np.float32).reshape(ih, iw, 4)
        canvas[0:ih, x:x + iw] = px
        x += iw + gap
    img = bpy.data.images.new(os.path.basename(out), width=w, height=h, alpha=True)
    img.pixels = canvas.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    print('STITCHED', out)


# ---------------------------------------------------------------- 镜次 1：站房对照
def shot_station_pair():
    os.makedirs(OUT, exist_ok=True)
    panel_a = os.path.join(OUT, '_panel_a.png')
    panel_b = os.path.join(OUT, '_panel_b.png')

    clear()
    studio()
    view(700, 600)
    import_glb(os.path.join(MODELS, 'station.glb'), loc=(0, 0, -0.02), scale=1.75)
    cam, _ = camera((-17, -21, 9.5), (0.5, 1.5, 2.6), ortho=15.5)
    label(cam, 'existing  station.glb  (1.75x normalized)', 26, 26, 20)
    render(panel_a)

    clear()
    studio()
    view(700, 600)
    import_glb(os.path.join(PRO, 'prologue1.glb'))
    cam, _ = camera((25, 1, 12.0), (10.0, 24.0, 5.6), ortho=21.0)
    label(cam, 'new  prologue1.glb  (final low-poly)', 26, 26, 20)
    render(panel_b)
    stitch([panel_a, panel_b], os.path.join(OUT, 'cmp_station_style.png'))


# ---------------------------------------------------------------- 镜次 2：列车 + kit
def shot_train_kit():
    clear()
    studio()
    view(1200, 620)
    import_glb(os.path.join(PRO, 'prologue1.glb'))
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and not o.name.startswith(('track_', 'sand_')):
            o.hide_render = True
    import_glb(os.path.join(PRO, 'train_loco.glb'))
    import_glb(os.path.join(PRO, 'train_car.glb'))
    # 现有 kit 组件按 1 单位≈1 m → 2.63 倍换算到"以轨距为锚"的尺度（0.38 m/单位）
    k = 2.63
    import_glb(os.path.join(KIT, 'fence_module.glb'), loc=(-40, 2.0, -1.05), scale=k)
    import_glb(os.path.join(KIT, 'weather_station.glb'), loc=(-27, 3.0, -1.05), scale=k)
    cam, _ = camera((26, -48, 18.5), (-10, 11, 5.5), lens=21)
    label(cam, 'new train_loco + train_car   /   existing kit props 2.63x to rail gauge',
          22, 22, 17)
    render(os.path.join(OUT, 'cmp_train_kit.png'))


# ---------------------------------------------------------------- 镜次 3：门 / 梯 / 轮
def shot_train_detail():
    clear()
    studio(ground_z=0.0)
    view(1200, 660)
    root, objs = import_glb(os.path.join(PRO, 'train_car.glb'), loc=(0, 0, -1.10))
    door_l = find(objs, 'door_car_l')
    door_r = find(objs, 'door_car_r')
    for d, ang in ((door_l, 95), (door_r, -95)):
        d.rotation_mode = 'XYZ'
        d.rotation_euler = (0, radians(ang), 0)
    for n in ('wheel_car_a1', 'wheel_car_a2', 'wheel_car_b1', 'wheel_car_b2'):
        w = find(objs, n)
        w.rotation_mode = 'XYZ'
        w.rotation_euler = (0, 0, radians(34))
    # 轴心标记：红＝轮轴，绿＝门铰链，蓝＝踏板内缘
    for n, color in (('wheel_car_a1', (.9, .15, .1)), ('wheel_car_a2', (.9, .15, .1)),
                     ('door_car_l', (.15, .8, .25)), ('step_car_l1', (.15, .35, .95))):
        o = find(objs, n)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.22,
                                              location=o.matrix_world.translation)
        bpy.context.object.data.materials.append(mat('pivot_mark', color, .5, emit=2.0))
    cam, _ = camera((-36.0, 30.0, 9.5), (-43.5, 12.5, 3.6), lens=30)
    label(cam, 'door 95deg / steps / wheels 34deg   pivots marked', 20, 20, 16)
    render(os.path.join(OUT, 'cmp_train_detail.png'))


# ---------------------------------------------------------------- 镜次 4：成片机位
def shot_hero():
    clear()
    studio()
    view(1280, 720)
    import_glb(os.path.join(PRO, 'prologue1.glb'))
    import_glb(os.path.join(PRO, 'train_loco.glb'))
    root, objs = import_glb(os.path.join(PRO, 'train_car.glb'))
    d = find(objs, 'door_car_r')
    d.rotation_mode = 'XYZ'
    d.rotation_euler = (0, radians(-95), 0)
    # 分镜 B3–B4：站台低机位，压到车厢腰线以下，车门与站台同框
    cam, _ = camera((-34.0, 16.6, 4.4), (-13.0, 14.2, 5.2), lens=30)
    render(os.path.join(OUT, 'hero_prologue.png'))


def main():
    os.makedirs(OUT, exist_ok=True)
    import sys
    want = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '1234'
    if '1' in want:
        shot_station_pair()
    if '2' in want:
        shot_train_kit()
    if '3' in want:
        shot_train_detail()
    if '4' in want:
        shot_hero()


main()
