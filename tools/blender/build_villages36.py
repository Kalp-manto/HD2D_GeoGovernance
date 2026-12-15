"""第三至六关的地域村庄。

复用 build_village2.py 的道路、院落、门窗与装饰函数（只执行 main 之前的定义），
再按关卡追加地貌与生产组件。所有尺寸为米，Blender z 向上。
"""
import math
import os

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MODELS = os.path.join(ROOT, 'public', 'models')
SRC = os.path.join(os.path.dirname(__file__), 'build_village2.py')
with open(SRC, 'r', encoding='utf-8') as f:
    _source = f.read().split('def main():')[0]
NS = {'__file__': SRC, '__name__': 'village2_defs'}
exec(compile(_source, SRC, 'exec'), NS)

clear = NS['clear']
build_village = NS['build_village']
merge_static_meshes = NS['merge_static_meshes']
box = NS['box']
cylinder = NS['cylinder']
beam = NS['beam']
def ico(name, loc, scale, material, sub=1):
    return NS['ico'](name, loc[0], loc[1], loc[2], scale[0], scale[1], scale[2], material, sub)
cone = NS['cone']
road_strip = NS['road_strip']
blob_patch = NS['blob_patch']
mat = NS['mat']
pi = math.pi


def h3(x, y):
    return -x * 0.018 - y * 0.012 + 0.30 * math.sin(x * 0.09) * math.cos(y * 0.07)


def h4(x, y):
    return 0.12 * math.sin(x * 0.08) * math.cos(y * 0.06) + 0.05 * math.sin((x + y) * 0.15)


def h5(x, y):
    return 0.10 * math.sin(x * 0.09) * math.cos(y * 0.08) + 0.04 * math.cos((x - y) * 0.16)


def h6(x, y):
    return 0.13 * math.sin(x * 0.07) * math.cos(y * 0.09) + 0.05 * math.sin((x - y) * 0.14)


def srgb_to_linear(v):
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4


def recolor(prefixes, color, strength=.88):
    """按目标 sRGB 色相重新着色，同时保留原像素的明暗颗粒。"""
    linear = tuple(srgb_to_linear(c) for c in color)
    for m in bpy.data.materials:
        if not any(m.name.startswith(p) for p in prefixes):
            continue
        m.diffuse_color = (*color, 1)
        if not m.use_nodes:
            continue
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        has_image = any(n.type == 'TEX_IMAGE' and n.image for n in m.node_tree.nodes)
        if bsdf:
            # 颜色已烘进图像；有贴图时系数保持白色，避免二次相乘。
            bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1) if has_image else (*linear, 1)
        for node in m.node_tree.nodes:
            if node.type != 'TEX_IMAGE' or not node.image:
                continue
            img = node.image
            key = (img.name, tuple(round(c, 4) for c in color))
            if key in _TINTED_IMAGES:
                node.image = _TINTED_IMAGES[key]
                continue
            w, hh = img.size
            pixels = np.empty(w * hh * 4, dtype=np.float32)
            img.pixels.foreach_get(pixels)
            arr = pixels.reshape(-1, 4)
            rgb = arr[:, :3]
            # Blender 5.x 的图像像素缓冲在这里就是显示值，直接按目标色混合。
            lum = rgb[:, 0] * .2126 + rgb[:, 1] * .7152 + rgb[:, 2] * .0722
            shade = np.clip(.86 + (lum - .60) * .45, .70, 1.10)
            target = np.asarray(color, dtype=np.float32)
            tinted_rgb = target[None, :] * shade[:, None]
            rgb[:] = rgb * (1.0 - strength) + tinted_rgb * strength
            np.clip(rgb, 0, 1, out=rgb)
            tinted = bpy.data.images.new(
                'RGN_%s_%s' % (img.name, ''.join(str(int(c * 255)) for c in color)),
                width=w, height=hh, alpha=True)
            tinted.pixels.foreach_set(arr.ravel())
            tinted.pack()
            node.interpolation = 'Closest'
            node.image = tinted
            _TINTED_IMAGES[key] = tinted


_TINTED_IMAGES = {}


def delete_prefix(prefixes):
    for ob in list(bpy.context.scene.objects):
        if ob.name.startswith(tuple(prefixes)):
            bpy.data.objects.remove(ob, do_unlink=True)


def regionalize_houses(region):
    """把村庄主房的统一平顶换成地域坡顶；墙体、院落和门保留。"""
    rise = {'karst': 2.05, 'river': 1.45, 'lake': 1.35, 'coast': 1.0}[region]
    roof_mat = bpy.data.materials.get('V_roof')
    wall_mat = bpy.data.materials.get('V_adobe')
    stone_mat = bpy.data.materials.get('V_stone')
    for key in ('elder_house', 'noodle_house', 'ma_house', 'zhou_house', 'station_house'):
        body = bpy.data.objects.get('V_%s_body' % key)
        if not body:
            continue
        delete_prefix(['V_%s_roof' % key, 'V_%s_parapet_' % key])
        x, y = body.location.x, body.location.y
        w, d = body.dimensions.x, body.dimensions.y
        z = body.location.z + body.dimensions.z / 2 + .16
        hw, hd = w / 2 + .38, d / 2 + .38
        slope = math.hypot(hd, rise)
        angle = math.atan2(rise, hd)
        NS['box']('R_%s_roof_front' % key, (w + .8, slope + .25, .18),
                  (x, y - hd / 2, z + rise / 2), roof_mat, rot=(angle, 0, 0))
        NS['box']('R_%s_roof_back' % key, (w + .8, slope + .25, .18),
                  (x, y + hd / 2, z + rise / 2), roof_mat, rot=(-angle, 0, 0))
        NS['beam']('R_%s_ridge' % key, (x - hw, y, z + rise + .06),
                   (x + hw, y, z + rise + .06), .11,
                   bpy.data.materials.get('V_wood_dark'), 6)
        for side in (-1, 1):
            xx = x + side * w / 2
            verts = [(xx, y - d / 2, z - .06), (xx, y + d / 2, z - .06),
                     (xx, y, z + rise - .10)]
            NS['mesh_obj']('R_%s_gable_%d' % (key, side), verts, [(0, 1, 2)], wall_mat)
        if region == 'karst':
            for j in range(1, 4):
                t = j / 4
                for sign in (-1, 1):
                    NS['box']('R_%s_slate_%d_%d' % (key, j, sign),
                              (w + .65, .09, .07),
                              (x, y + sign * hd * (1 - t), z + rise * t + .10),
                              stone_mat, rot=(sign * angle, 0, 0))


def tree(x, y, s=1.0, leaf=None, name='region_tree'):
    z = NS['h'](x, y)
    wood = bpy.data.materials.get('V_wood_dark')
    leaf = leaf or bpy.data.materials.get('V_leaf')
    cylinder(name + '_trunk', .22 * s, 3.2 * s, (x, y, z + 1.55 * s), wood, 7)
    for i, (dx, dy, dz, sx, sy, sz) in enumerate([
            (-.8, .1, 3.4, 1.35, 1.15, 1.0), (.8, .3, 3.7, 1.3, 1.1, 1.05),
            (.1, -.7, 3.3, 1.2, 1.0, .9), (.1, .6, 4.35, 1.25, 1.1, .95)]):
        ico(name + '_crown_%d' % i, (x + dx * s, y + dy * s, z + dz * s),
            (sx * s, sy * s, sz * s), leaf, 1)


def boat(x, y, s=1.0, rotation=0.0, name='boat'):
    z = NS['h'](x, y) + .18
    wood = bpy.data.materials.get('V_wood')
    dark = bpy.data.materials.get('V_wood_dark')
    hull = box(name + '_hull', (1.7 * s, 4.6 * s, .42 * s), (x, y, z), wood, rot=(0, 0, rotation))
    box(name + '_inner', (1.25 * s, 3.7 * s, .10 * s), (x, y, z + .24 * s), dark, rot=(0, 0, rotation))
    for i in range(3):
        box(name + '_seat_%d' % i, (1.35 * s, .22 * s, .12 * s),
            (x, y - 1.3 * s + i * 1.25 * s, z + .36 * s), wood, rot=(0, 0, rotation))
    beam(name + '_oar', (x - 1.5 * s, y, z + .45 * s),
         (x + 1.5 * s, y + .4 * s, z + .45 * s), .045 * s, wood, 5)
    return hull


def build_karst():
    regionalize_houses('karst')
    delete_prefix(['V2_main_canal', 'V2_canal_bank', 'V2_sluice', 'V2_sun_'])
    recolor(['V_sand', 'V_gravel'], (.39, .47, .38), .92)
    recolor(['V_earth'], (.34, .31, .24), .82)
    recolor(['V_adobe', 'V_plaster'], (.53, .55, .49), .82)
    recolor(['V_roof'], (.25, .30, .29), .90)
    recolor(['V_leaf'], (.22, .36, .23), .75)
    stone = mat('R3_limestone', None, (.43, .46, .43, 1), .96)
    # 村外喀斯特石峰：只放在边缘，不占道路与院子。
    for i, (x, y, sx, sy, sh) in enumerate([
            (-41, 24, 5.0, 4.2, 13), (-39, 8, 3.6, 3.2, 9), (39, 27, 4.6, 3.8, 11),
            (41, -4, 3.2, 3.0, 8), (-38, -30, 3.8, 3.4, 8.5)]):
        z = NS['h'](x, y)
        ico('R3_karst_%d' % i, (x, y, z + sh * .44), (sx, sy, sh * .58), stone, 2)
    # 西侧坡地梯田与石坎。
    for i in range(5):
        x = -34.0 - i * 1.25
        y = 10.0 + i * 1.4
        z = NS['h'](x, y) + .20 + i * .12
        box('R3_terrace_wall_%d' % i, (.55, 15 - i, .75 + i * .18), (x, y, z), stone)
        box('R3_terrace_soil_%d' % i, (2.4, 14 - i, .10), (x - 1.2, y, z + .42 + i * .08),
            bpy.data.materials.get('V2_field'))
    tree(-8, 15, .9, name='R3_banyan')


def build_xiang():
    regionalize_houses('river')
    delete_prefix(['V2_sun_'])
    recolor(['V_sand', 'V_gravel'], (.43, .53, .36), .88)
    recolor(['V_earth'], (.40, .34, .23), .78)
    recolor(['V_adobe', 'V_adobe_light', 'V_plaster'], (.73, .71, .60), .80)
    recolor(['V_roof'], (.25, .30, .32), .88)
    recolor(['V_leaf'], (.27, .43, .25), .72)
    water = bpy.data.materials.get('V_water')
    crop = bpy.data.materials.get('V2_crop')
    # 村南稻田：水面、田埂与成排稻秧。
    for fi, (fx, fy) in enumerate([(-25, -27), (-13, -28)]):
        blob_patch('R4_paddy_water_%d' % fi, fx, fy, 5.1, 3.1, water, NS['h'], .075, 16, fi, .03, .2)
        for r in range(4):
            yy = fy - 2.2 + r * 1.45
            road_strip('R4_paddy_ridge_%d_%d' % (fi, r), fx - 4.8, yy, fx + 4.8, yy, .24,
                       bpy.data.materials.get('V_earth'), .086, 1.2, 1)
            for c in range(6):
                xx = fx - 4.0 + c * 1.55
                z = NS['h'](xx, yy)
                cylinder('R4_rice_%d_%d_%d' % (fi, r, c), .035, .52, (xx, yy, z + .30), crop, 5)
    boat(34.0, -8.0, .85, .12, 'R4_boat')
    tree(-7, 16, 1.05, name='R4_camphor')
    tree(8, 20, .85, name='R4_willow')


def build_chao():
    regionalize_houses('lake')
    delete_prefix(['V2_sun_'])
    recolor(['V_sand', 'V_gravel'], (.43, .52, .45), .90)
    recolor(['V_earth'], (.36, .33, .25), .78)
    recolor(['V_adobe', 'V_plaster'], (.66, .68, .59), .74)
    recolor(['V_roof'], (.27, .34, .36), .88)
    recolor(['V_leaf'], (.25, .40, .29), .72)
    water = bpy.data.materials.get('V_water')
    wood = bpy.data.materials.get('V_wood')
    # 西侧湖湾与码头。
    blob_patch('R5_lake', -39, -2, 9.0, 25.0, water, NS['h'], .055, 28, 4, .04, .24)
    for i in range(7):
        box('R5_dock_plank_%d' % i, (5.8, .42, .16), (-31.5, 5 + i * .48, NS['h'](-31.5, 5) + .30), wood)
    for x in (-34.2, -28.8):
        for y in (5.0, 8.0):
            cylinder('R5_dock_post', .13, 2.1, (x, y, NS['h'](x, y) + .75),
                     bpy.data.materials.get('V_wood_dark'), 7)
    boat(-36.0, 13.0, 1.0, .10, 'R5_boat_a')
    boat(-37.0, -5.0, .9, -.18, 'R5_boat_b')
    # 养殖网箱与竹竿。
    for i in range(4):
        x, y = -40 + (i % 2) * 3.0, -14 + (i // 2) * 4.0
        box('R5_net_frame_%d' % i, (2.6, 3.2, .10), (x, y, .32), wood)
        for dx in (-1.2, 1.2):
            for dy in (-1.5, 1.5):
                cylinder('R5_net_post', .06, 1.5, (x + dx, y + dy, .60), wood, 5)
    tree(-7, 17, .95, name='R5_locust')


def build_beibu():
    regionalize_houses('coast')
    delete_prefix(['V2_main_canal', 'V2_canal_bank', 'V2_sluice', 'V2_sun_'])
    recolor(['V_sand', 'V_gravel'], (.56, .55, .40), .90)
    recolor(['V_earth'], (.43, .36, .25), .78)
    recolor(['V_adobe', 'V_plaster'], (.70, .69, .57), .76)
    recolor(['V_roof'], (.25, .37, .40), .88)
    recolor(['V_leaf'], (.25, .40, .28), .72)
    water = bpy.data.materials.get('V_water')
    wood = bpy.data.materials.get('V_wood')
    leaf = mat('R6_mangrove', None, (.25, .40, .29, 1), .95)
    # 东侧海潮沟与红树林。
    blob_patch('R6_tidal_creek', 38, -4, 5.4, 28, water, NS['h'], .052, 24, 8, .06, .22)
    for i in range(12):
        x = 34.0 + (i % 3) * 1.7
        y = -24 + (i // 3) * 10.5
        z = NS['h'](x, y)
        for k in range(3):
            beam('R6_mangrove_root', (x, y, z + .08),
                 (x + (k - 1) * .35, y + .2, z + .85), .045,
                 bpy.data.materials.get('V_wood_dark'), 5)
        ico('R6_mangrove_crown', (x, y, z + 1.25), (.85, .75, .65), leaf, 1)
    # 养殖筏架、牡蛎串与渔船。
    for i in range(6):
        x, y = 31.0, -20 + i * 6.0
        box('R6_raft_%d' % i, (4.2, .22, .12), (x, y, .28), wood)
        box('R6_raft_%d_b' % i, (4.2, .18, .12), (x, y + 1.4, .28), wood)
        for j in range(4):
            beam('R6_oyster_rope', (x - 1.5 + j, y + .7, .25),
                 (x - 1.5 + j, y + .7, -.35), .025, bpy.data.materials.get('V_straw'), 4)
    boat(29.0, 10.0, .9, .05, 'R6_boat')
    tree(-8, 16, .9, leaf=bpy.data.materials.get('V_leaf'), name='R6_banyan')


def export_region(key, hfn, decorate):
    NS['h'] = hfn
    clear()
    _TINTED_IMAGES.clear()
    build_village()
    decorate()
    merge_static_meshes()
    out = os.path.join(MODELS, 'village%s.glb' % key)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_materials='EXPORT')
    print('EXPORTED', out, os.path.getsize(out))


def main():
    os.makedirs(MODELS, exist_ok=True)
    export_region('3', h3, build_karst)
    export_region('4', h4, build_xiang)
    export_region('5', h5, build_chao)
    export_region('6', h6, build_beibu)


main()
