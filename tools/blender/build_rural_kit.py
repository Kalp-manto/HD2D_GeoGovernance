"""原场景升级用的地域房屋、树木与渔船组件。

每个 GLB 原点在底面中心，正门朝 -Y（镜头方向），1 单位 = 1 米。
只导出小模块，运行时按原 sprite 的位置替换；不改变地形与取证点。
"""
import bpy
import math
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'models', 'kit')
os.makedirs(OUT, exist_ok=True)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=.92):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    return m


P = {}


def palette(region):
    P.clear()
    wall = {
        'desert': (.66, .53, .37), 'karst': (.55, .57, .52),
        'river': (.76, .73, .63), 'lake': (.68, .67, .58), 'coast': (.75, .72, .60),
    }[region]
    roof = {
        'desert': (.43, .45, .42), 'karst': (.31, .35, .34),
        'river': (.30, .35, .37), 'lake': (.34, .39, .40), 'coast': (.32, .43, .46),
    }[region]
    P['wall'] = mat('wall', wall)
    P['skirt'] = mat('skirt', (.38, .46, .43))
    P['roof'] = mat('roof', roof)
    P['stone'] = mat('stone', (.50, .48, .42))
    P['wood'] = mat('wood', (.43, .30, .18))
    P['dark'] = mat('dark', (.25, .18, .13))
    P['glass'] = mat('glass', (.20, .30, .32), .4)
    P['metal'] = mat('metal', (.40, .43, .42), .65)
    P['leaf'] = mat('leaf', (.32, .41, .25))
    P['leaf2'] = mat('leaf2', (.42, .46, .27))
    P['bark'] = mat('bark', (.34, .27, .20))
    P['straw'] = mat('straw', (.73, .59, .33))
    P['cloth'] = mat('cloth', (.68, .63, .50))
    P['red'] = mat('red', (.48, .19, .14))


def box(name, size, loc, key='wall', rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    o.rotation_euler = rot
    o.data.materials.append(P[key])
    return o


def cyl(name, r, depth, loc, key='wood', seg=8, rot=(0, 0, 0), r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2,
                                    depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(P[key])
    return o


def beam(name, a, b, r=.08, key='wood', seg=6):
    import mathutils
    va, vb = mathutils.Vector(a), mathutils.Vector(b)
    d = vb - va
    o = cyl(name, r, d.length, (va + vb) * .5, key, seg)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return o


def ico(name, loc, scale, key='leaf', sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.data.materials.append(P[key])
    return o


def window(x, y, z=2.25, w=1.25, h=1.1):
    box('win_frame', (w + .18, .12, h + .18), (x, y, z), 'dark')
    box('win_glass', (w, .14, h), (x, y - .04, z), 'glass')
    box('win_v', (.055, .17, h), (x, y - .12, z), 'wood')
    box('win_h', (w, .17, .055), (x, y - .12, z), 'wood')
    box('win_sill', (w + .35, .30, .12), (x, y - .12, z - h / 2 - .10), 'stone')


def door(x=0, y=-4.05, w=1.45, h=2.45):
    box('door_frame', (w + .22, .16, h + .18), (x, y, h / 2 + .18), 'dark')
    box('door_leaf', (w, .12, h), (x, y - .07, h / 2 + .15), 'wood')
    for z in (.85, 1.75):
        box('door_panel', (w * .72, .045, .55), (x, y - .15, z), 'dark')
    ico('door_handle', (x + w * .32, y - .19, 1.25), (.06, .05, .06), 'metal')
    box('door_step', (w + .65, .85, .18), (x, y - .48, .09), 'stone')


def gable_roof(w, d, z, rise, region):
    """前后两坡 + 山墙 + 瓦垄；原点仍在房屋底面中心。"""
    import mathutils
    hw, hd = w / 2 + .55, d / 2 + .55
    verts = [
        (-hw, -hd, z), (hw, -hd, z), (-hw, 0, z + rise), (hw, 0, z + rise),
        (-hw, hd, z), (hw, hd, z),
    ]
    faces = [(0, 1, 3, 2), (2, 3, 5, 4)]
    mesh = bpy.data.meshes.new('gable_roof_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    ob = bpy.data.objects.new('gable_roof', mesh)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(P['roof'])
    # 两端山墙封板。
    for x in (-w / 2, w / 2):
        me = bpy.data.meshes.new('gable_wall_mesh')
        me.from_pydata([(x, -d / 2, z - .05), (x, d / 2, z - .05), (x, 0, z + rise - .12)], [], [(0, 1, 2)])
        me.update()
        g = bpy.data.objects.new('gable_wall', me)
        bpy.context.collection.objects.link(g)
        g.data.materials.append(P['wall'])
    angle = math.atan2(rise, hd)
    slope = math.hypot(hd, rise)
    n = max(8, int(w / .85))
    for i in range(n + 1):
        x = -hw + .18 + i * (w + .74) / n
        box('tile_seam_front_%02d' % i, (.055, slope, .045),
            (x, -hd / 2, z + rise / 2 + .055), 'dark', rot=(angle, 0, 0))
        box('tile_seam_back_%02d' % i, (.055, slope, .045),
            (x, hd / 2, z + rise / 2 + .055), 'dark', rot=(-angle, 0, 0))
    cyl('roof_ridge', .12, w + 1.25, (0, 0, z + rise + .05), 'dark', 7,
        rot=(0, math.pi / 2, 0))
    if region == 'karst':
        # 石板顶用较大的横向压条，强调薄层灰岩。
        for j in range(1, 5):
            t = j / 5
            for sign in (-1, 1):
                y = sign * hd * (1 - t)
                zz = z + rise * t + .075
                box('slate_row_%d_%d' % (j, sign), (w + 1.0, .09, .07),
                    (0, y, zz), 'stone', rot=(sign * angle, 0, 0))


def house(region):
    palette(region)
    w, d, h = 9.6, 7.2, 3.9
    box('foundation', (w + .5, d + .5, .55), (0, 0, .275), 'stone')
    box('body', (w, d, h), (0, 0, h / 2 + .35), 'wall')
    box('skirt', (w + .04, d + .04, .90), (0, 0, .78), 'skirt')
    if region == 'desert':
        box('roof', (w + .55, d + .55, .24), (0, 0, h + .47), 'roof')
        box('parapet_n', (w + .55, .20, .43), (0, d / 2 + .12, h + .73), 'wall')
        box('parapet_s', (w + .55, .20, .32), (0, -d / 2 - .12, h + .67), 'wall')
        for x in (-w / 2 - .12, w / 2 + .12):
            box('parapet_side', (.20, d + .4, .43), (x, 0, h + .73), 'wall')
    else:
        rise = {'karst': 2.15, 'river': 1.55, 'lake': 1.45, 'coast': 1.05}[region]
        gable_roof(w, d, h + .42, rise, region)
    door(y=-d / 2 - .04)
    window(-3.1, -d / 2 - .06)
    window(3.1, -d / 2 - .06)
    # 门楣、门牌、檐下木梁与椽子。
    box('lintel', (2.3, .28, .24), (0, -d / 2 - .16, 2.98), 'wood')
    box('sign', (2.7, .12, .58), (0, -d / 2 - .23, 3.48), 'dark')
    for i in range(8):
        box('rafter_%d' % i, (.10, .65, .12), (-4.2 + i * 1.2, -d / 2 - .28, h + .28), 'wood')
    # 烟囱、柴火和水缸：增加生活痕迹。
    chimney_z = h + (1.95 if region == 'desert' else 2.35)
    box('chimney', (.58, .58, 1.35), (3.3, 1.8, chimney_z), 'stone')
    box('chimney_cap', (.76, .76, .14), (3.3, 1.8, chimney_z + .70), 'dark')
    for i in range(5):
        cyl('firewood_%d' % i, .13, 1.6, (-3.7, -3.9 + (i % 2) * .28, .30 + (i // 2) * .23),
            'wood', 7, rot=(0, math.pi / 2, 0))
    cyl('water_jar', .43, .82, (4.1, -3.7, .43), 'dark', 10, r2=.34)
    # 地域细节。
    if region == 'karst':
        for i in range(4):
            box('stone_base_%d' % i, (1.1, .35, .55 + i * .1), (-3.6 + i * 2.3, -3.72, .42), 'stone')
    if region in ('river', 'lake'):
        box('porch_awning', (4.4, 1.5, .12), (0, -4.25, 3.15), 'straw', rot=(.10, 0, 0))
        for x in (-1.9, 1.9):
            beam('porch_post', (x, -4.8, 0), (x, -4.8, 3.1), .09, 'wood')
    if region == 'coast':
        box('fish_rack', (2.8, .12, .12), (-3.2, -4.3, 2.7), 'wood')
        for i in range(5):
            beam('hanging_fish', (-4.2 + i * .48, -4.38, 2.65),
                 (-4.2 + i * .48, -4.40, 2.15), .035, 'metal', 4)
    export('house_' + region)


def tree(kind):
    region = {'poplar': 'river', 'locust': 'desert', 'banyan': 'coast', 'deadtree': 'desert'}[kind]
    palette(region)
    if kind == 'poplar':
        cyl('trunk', .20, 5.4, (0, 0, 2.7), 'bark', 7)
        for i, (z, sx, sy, sz) in enumerate([(4.1, .85, .8, 2.1), (5.5, .70, .65, 1.9), (6.7, .48, .45, 1.45)]):
            ico('crown_%d' % i, (0, 0, z), (sx, sy, sz), 'leaf' if i % 2 == 0 else 'leaf2', 1)
    elif kind == 'deadtree':
        cyl('trunk', .34, 4.4, (0, 0, 2.2), 'bark', 7, r2=.18)
        ends = [(-2.2, .2, 5.7), (1.8, .5, 6.2), (-1.2, -1.3, 5.1), (1.1, -1.0, 4.8), (.2, .3, 7.0)]
        for i, e in enumerate(ends):
            beam('branch_%d' % i, (0, 0, 3.3 + i * .25), e, .13 - i * .012, 'bark', 6)
            beam('twig_%d' % i, e, (e[0] * 1.25, e[1] * 1.3, e[2] + .8), .045, 'bark', 5)
        for i in range(4):
            a = i * math.pi / 2
            beam('root_%d' % i, (0, 0, .25), (math.cos(a) * 1.1, math.sin(a) * 1.1, .16), .12, 'bark', 6)
    else:
        cyl('trunk', .40, 3.3, (0, 0, 1.65), 'bark', 7, r2=.24)
        ends = [(-1.8, .2, 4.4), (1.7, .4, 4.7), (-.8, -1.4, 4.1), (.9, -1.1, 4.0), (.2, 1.2, 4.9)]
        for i, e in enumerate(ends):
            beam('branch_%d' % i, (0, 0, 2.7), e, .17, 'bark', 6)
            ico('crown_%d' % i, e, (1.65, 1.4, 1.15), 'leaf' if i % 2 else 'leaf2', 1)
        if kind == 'banyan':
            for i in range(5):
                x = -1.4 + i * .7
                beam('aerial_root_%d' % i, (x, .5, 3.8), (x + .1, .4, .1), .035, 'bark', 5)
    export('tree_' + kind)


def boat(region='lake'):
    palette(region)
    # 尖头木船：多层船体、舷缘、坐板、桨与小篷。
    verts = [
        (-.85, -2.4, 0), (.85, -2.4, 0), (1.05, -1.5, .55), (1.0, 1.6, .55),
        (.55, 2.5, .55), (0, 2.95, .62), (-.55, 2.5, .55), (-1.0, 1.6, .55),
        (-1.05, -1.5, .55), (0, -2.75, .18),
    ]
    faces = [(0, 2, 1, 8), (1, 2, 3), (3, 4, 5, 6, 7), (7, 0, 8), (0, 1, 9),
             (1, 3, 9), (3, 7, 9), (7, 8, 9), (8, 0, 9)]
    mesh = bpy.data.meshes.new('hull_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    hull = bpy.data.objects.new('hull', mesh)
    bpy.context.collection.objects.link(hull)
    hull.data.materials.append(P['wood'])
    for x in (-1.02, 1.02):
        beam('gunwale', (x, -1.5, .58), (x * .88, 1.6, .58), .07, 'dark')
    for i, y in enumerate((-1.2, 0.0, 1.15)):
        box('seat_%d' % i, (1.65, .34, .12), (0, y, .58), 'dark')
    beam('oar', (-1.8, -.2, .75), (1.8, .55, .75), .05, 'wood', 6)
    box('oar_blade', (.48, .20, .08), (1.85, .58, .75), 'wood')
    if region == 'coast':
        cyl('mast', .07, 3.2, (0, 1.1, 2.0), 'wood', 6)
        box('sail_folded', (.18, .18, 2.1), (.12, 1.1, 2.2), 'cloth')
    export('boat_' + region)


def rock(kind='small'):
    palette('karst' if kind != 'desert' else 'desert')
    if kind == 'karst':
        ico('main', (0, 0, .90), (1.20, .92, .90), 'stone', 1)
        ico('shoulder', (-.72, .25, .72), (.72, .66, .72), 'stone', 1)
        ico('shard', (.82, -.35, .82), (.48, .52, .82), 'stone', 1)
        for i in range(3):
            box(' fissure_%d' % i, (.08, .035, .62 + i * .34),
                (.055, .05, .48), 'dark', rot=(0, .18, -.25))
    else:
        ico('main', (0, 0, .38), (.92, .66, .38), 'stone', 1)
        ico('small', (.72, .28, .24), (.40, .34, .24), 'stone', 1)
        ico('chip', (-.70, -.25, .15), (.28, .23, .15), 'stone', 0)
    export('rock_' + kind)


def stone_pile():
    palette('karst')
    for i in range(9):
        row = i // 4
        col = i % 4
        x = -1.25 + col * .78 + (row % 2) * .25
        y = -.35 + row * .55
        z = .28 + (2 - row) * .08
        ico('stone_%02d' % i, (x, y, z), (.46, .34, .28),
            'stone' if i % 3 else 'dark', 0)
    export('stone_pile')


def fruit_tree():
    palette('karst')
    cyl('trunk', .22, 2.8, (0, 0, 1.4), 'bark', 7, r2=.14)
    ends = [(-1.25, .15, 3.5), (1.15, .25, 3.7), (-.45, -.85, 3.35), (.55, -.65, 3.4)]
    for i, e in enumerate(ends):
        beam('branch_%d' % i, (0, 0, 2.35), e, .10, 'bark', 6)
        ico('crown_%d' % i, e, (1.35, 1.12, 1.05), 'leaf' if i % 2 else 'leaf2', 1)
        for j in range(5):
            a = j * 1.256 + i
            ico('fruit_%d_%d' % (i, j),
                (e[0] + math.cos(a) * .85, e[1] + math.sin(a) * .68, e[2] + .15 + (j % 3) * .28),
                (.105, .105, .12), 'red', 0)
    export('tree_fruit')


def factory():
    palette('river')
    w, d, h = 12.0, 7.5, 5.0
    box('foundation', (12.7, 8.2, .35), (0, 0, .18), 'stone')
    # 厂房与烟囱整体以底面中心为锚点。
    box('workshop', (w, d, h), (0, 0, h / 2 + .35), 'wall')
    for i in range(3):
        x = -4.0 + i * 4.0
        box('roof_%d' % i, (3.8, d + .45, .22), (x, 0, h + .62), 'metal', rot=(0, .16, 0))
        for j in range(2):
            box('window_%d_%d' % (i, j), (2.25, .12, 1.25),
                (x, -d / 2 - .07, 2.65 + j * .0), 'glass')
            box('window_bar_%d_%d' % (i, j), (.08, .16, 1.25),
                (x, -d / 2 - .15, 2.65), 'dark')
    box('door', (2.6, .16, 3.1), (0, -d / 2 - .09, 1.85), 'dark')
    box('door_lintel', (3.1, .30, .22), (0, -d / 2 - .18, 3.5), 'metal')
    cyl('chimney', .62, 10.5, (4.3, 2.0, 5.5), 'red', 10, r2=.48)
    cyl('chimney_ring', .68, .35, (4.3, 2.0, 10.65), 'dark', 10)
    for z in (4.3, 4.8):
        cyl('chimney_band_' + str(z), .64, .12, (4.3, 2.0, z), 'stone', 10)
    beam('pipe_a', (-5.8, 1.8, 1.0), (-7.6, 1.8, 1.0), .28, 'metal', 8)
    beam('pipe_b', (-7.6, 1.8, 1.0), (-7.6, 1.8, 3.4), .28, 'metal', 8)
    box('crate_a', (1.5, 1.2, 1.1), (-4.3, -4.5, .65), 'wood')
    box('crate_b', (1.2, 1.0, .9), (-2.7, -4.4, .55), 'wood')
    export('factory')


def outfall():
    palette('river')
    box('headwall', (2.8, .65, 2.1), (0, 1.45, 1.05), 'stone')
    cyl('pipe_outer', .66, 3.5, (0, -.35, .66), 'metal',
        12, rot=(math.pi / 2, 0, 0))
    cyl('pipe_dark', .48, .06, (0, -2.13, .66), 'dark', 12, rot=(math.pi / 2, 0, 0))
    cyl('pipe_lip', .73, .22, (0, -2.02, .66), 'stone', 12, rot=(math.pi / 2, 0, 0))
    box('foam', (1.8, 2.3, .035), (0, -2.8, .035), 'cloth')
    export('outfall')


def weather_station():
    palette('river')
    for i in range(3):
        a = i * math.tau / 3
        beam('leg_%d' % i, (math.cos(a) * .75, math.sin(a) * .75, .05),
             (0, 0, 3.6), .055, 'metal', 6)
    cyl('mast', .055, 4.4, (0, 0, 2.4), 'metal', 6)
    box('instrument', (.62, .48, .42), (0, 0, 2.65), 'glass')
    for i in range(4):
        a = i * math.pi / 2
        ico('cup_%d' % i, (math.cos(a) * .48, math.sin(a) * .48, 4.65),
            (.13, .13, .10), 'metal', 0)
    beam('anemo_arm_a', (-.55, 0, 4.55), (.55, 0, 4.55), .035, 'metal', 5)
    beam('anemo_arm_b', (0, -.55, 4.55), (0, .55, 4.55), .035, 'metal', 5)
    panel = box('solar', (1.25, .82, .08), (.65, -.25, 2.05), 'glass', rot=(.42, 0, -.25))
    export('weather_station')


def buoy():
    palette('coast')
    P['buoy_yellow'] = mat('buoy_yellow', (.86, .61, .16))
    cyl('float', .72, .48, (0, 0, .30), 'buoy_yellow', 10, r2=.58)
    cyl('float_dark', .74, .12, (0, 0, .10), 'dark', 10)
    cyl('mast', .065, 2.0, (0, 0, 1.45), 'metal', 6)
    box('solar', (.82, .52, .07), (.20, 0, 1.62), 'glass', rot=(.30, 0, 0))
    cyl('lamp', .18, .30, (0, 0, 2.52), 'red', 8)
    beam('antenna', (0, 0, 2.65), (0, 0, 3.25), .025, 'dark', 5)
    for i in range(3):
        a = i * math.tau / 3
        beam('rail_%d' % i, (math.cos(a) * .52, math.sin(a) * .52, .48),
             (math.cos(a) * .52, math.sin(a) * .52, .92), .035, 'metal', 5)
    export('buoy')


def aqua_raft():
    palette('coast')
    for i in range(6):
        x = -1.85 + i * .74
        cyl('bamboo_%d' % i, .09, 4.6, (x, 0, .16), 'wood', 7, rot=(math.pi / 2, 0, 0))
    for y in (-1.75, 0, 1.75):
        box('crossbar_' + str(y), (4.6, .16, .16), (0, y, .31), 'wood')
    for x in (-2.1, 2.1):
        for y in (-1.8, 1.8):
            cyl('post', .055, 1.35, (x, y, .85), 'dark', 6)
    for i in range(4):
        box('net_%d' % i, (.86, .05, .72), (-1.35 + i * .9, .35, -.18), 'cloth')
    box('feed_box', (.85, .70, .55), (.8, -1.15, .66), 'red')
    export('aqua_raft')


def floating_patch(kind='algae'):
    region = 'lake' if kind == 'algae' else 'coast'
    palette(region)
    key = 'algae_mat' if kind == 'algae' else 'tide_mat'
    P[key] = mat(key, (.25, .43, .16) if kind == 'algae' else (.48, .19, .12))
    for i in range(18):
        a = i * 2.39996
        r = .30 + (i % 6) * .22
        x = math.cos(a) * r * 1.25
        y = math.sin(a) * r * .65
        ico('patch_%02d' % i, (x, y, .035),
            (.50 + (i % 3) * .16, .34 + (i % 4) * .10, .045), key, 0)
    export(kind)


def hyacinth():
    palette('river')
    P['flower'] = mat('hyacinth_flower', (.54, .40, .65))
    for i in range(7):
        a = i * 2.39996
        x, y = math.cos(a) * .55, math.sin(a) * .40
        ico('leaf_%d' % i, (x, y, .09), (.42, .32, .08), 'leaf', 0)
        if i % 2 == 0:
            cyl('stem_%d' % i, .035, .42, (x, y, .30), 'leaf2', 5)
            ico('flower_%d' % i, (x, y, .55), (.15, .15, .22), 'flower', 0)
    export('hyacinth')


def reed_clump():
    palette('river')
    for i in range(9):
        a = i * 2.1
        x, y = math.cos(a) * .38, math.sin(a) * .32
        h = 1.9 + (i % 4) * .28
        beam('stem_%d' % i, (x, y, 0), (x + .12, y + .06, h), .025, 'leaf2', 5)
        beam('leaf_a_%d' % i, (x, y, h * .42), (x + .42, y + .12, h * .68), .035, 'leaf', 4)
        if i % 3 == 0:
            cyl('head_%d' % i, .075, .38, (x + .12, y + .06, h + .12), 'straw', 6)
    export('reed_clump')


def shrub(kind='dry'):
    palette('desert')
    leaf_key = 'leaf_dry' if 'leaf_dry' in P else 'leaf2'
    P['leaf_dry'] = mat('leaf_dry', (.47, .43, .25))
    for i in range(7):
        a = i * 2.39996
        end = (math.cos(a) * .65, math.sin(a) * .55, .75 + (i % 3) * .30)
        beam('stem_%d' % i, (0, 0, .04), end, .045, 'bark', 5)
        if kind != 'dead':
            ico('crown_%d' % i, end, (.48, .40, .38), 'leaf_dry' if i % 2 else 'leaf', 0)
    export('shrub_' + kind)


def signpost():
    palette('desert')
    cyl('post', .10, 2.7, (0, 0, 1.35), 'dark', 6)
    box('board_a', (1.85, .14, .52), (.18, -.04, 2.25), 'wood', rot=(0, 0, -.06))
    box('board_b', (1.45, .14, .44), (-.12, .02, 1.65), 'wood', rot=(0, 0, .08))
    box('cap', (2.0, .22, .12), (.12, 0, 2.57), 'dark')
    export('signpost')


def fence_module():
    palette('river')
    for x in (-2.0, 0, 2.0):
        box('post_' + str(x), (.16, .16, 1.45), (x, 0, .725), 'dark')
        cyl('post_cap_' + str(x), .13, .18, (x, 0, 1.50), 'wood', 4, r2=.02)
    for z in (.58, 1.08):
        box('rail_' + str(z), (4.2, .10, .12), (0, 0, z), 'wood')
    export('fence_module')


def tripod():
    palette('river')
    for i in range(3):
        a = i * math.tau / 3
        beam('leg_%d' % i, (math.cos(a) * .62, math.sin(a) * .62, .04),
             (0, 0, 1.55), .045, 'wood', 5)
    box('head', (.42, .34, .28), (0, 0, 1.66), 'metal')
    cyl('lens', .11, .24, (0, -.23, 1.68), 'glass', 8, rot=(math.pi / 2, 0, 0))
    export('instrument_tripod')


def pipe_module():
    palette('desert')
    cyl('pipe', .24, 3.2, (0, 0, .34), 'metal', 8, rot=(0, math.pi / 2, 0))
    for x in (-1.1, 1.1):
        box('support_' + str(x), (.18, .55, .30), (x, 0, .15), 'stone')
        cyl('ring_' + str(x), .29, .12, (x, 0, .34), 'dark', 8, rot=(0, math.pi / 2, 0))
    export('pipe_module')


def livestock(kind='sheep'):
    palette('desert')
    P['wool'] = mat('wool', (.72, .68, .55))
    if kind == 'camel':
        P['camel_hide'] = mat('camel_hide', (.55, .39, .23))
        ico('body', (0, 0, 1.65), (1.55, .62, .72), 'camel_hide', 1)
        for x in (-.55, .45):
            ico('hump', (x, 0, 2.28), (.55, .48, .62), 'camel_hide', 1)
        for x in (-1.0, 1.0):
            for y in (-.34, .34):
                cyl('leg', .10, 1.45, (x, y, .82), 'camel_hide', 6, r2=.075)
        beam('neck', (1.25, 0, 1.95), (1.62, 0, 2.85), .19, 'camel_hide', 7)
        ico('head', (1.72, -.02, 2.92), (.42, .30, .30), 'camel_hide', 1)
        for y in (-.18, .18):
            ico('ear', (1.60, y, 3.18), (.10, .08, .16), 'camel_hide', 0)
        export('animal_camel')
        return
    hide = 'wool' if kind == 'sheep' else 'cloth'
    ico('body', (0, 0, 1.02), (1.12, .55, .60), hide, 1)
    if kind == 'sheep':
        for i in range(5):
            ico('wool_%d' % i, (-.72 + i * .34, .02, 1.42 + (i % 2) * .10),
                (.42, .52, .36), 'wool', 0)
    ico('head', (1.12, -.03, 1.12), (.40, .30, .36), 'dark' if kind == 'sheep' else hide, 1)
    for x in (-.72, .72):
        for y in (-.30, .30):
            cyl('leg', .065, .78, (x, y, .39), 'dark', 5, r2=.045)
    for y in (-.22, .22):
        beam('ear', (1.10, y, 1.35), (1.02, y * 1.55, 1.48), .055, 'dark', 5)
        if kind == 'goat':
            beam('horn', (1.08, y * .65, 1.42), (.92, y, 1.78), .045, 'stone', 5)
    export('animal_' + kind)


def grass_tuft(kind='dry'):
    palette('desert' if kind == 'dry' else 'river')
    key = 'leaf_dry' if kind == 'dry' else 'leaf2'
    if kind == 'dry':
        P[key] = mat(key, (.53, .45, .25))
    for i in range(11):
        a = i * 2.39996
        r = .12 + (i % 4) * .10
        x, y = math.cos(a) * r, math.sin(a) * r
        h = .42 + (i % 5) * .14
        beam('blade_%02d' % i, (x, y, .02),
             (x + math.cos(a) * .24, y + math.sin(a) * .24, h), .025, key, 4)
    export('grass_' + kind)


def seedling():
    palette('river')
    cyl('stem', .035, .62, (0, 0, .31), 'leaf2', 5)
    for side in (-1, 1):
        ico('leaf_%d' % side, (side * .20, 0, .42 + side * .10),
            (.28, .12, .09), 'leaf', 0)
    export('seedling')


def shrub_band(dead=False):
    palette('desert')
    P['leaf_dry'] = mat('leaf_dry', (.47, .43, .25))
    for i in range(9):
        cx = -3.2 + i * .8
        cy = (i % 3 - 1) * .55
        s = .75 + (i % 4) * .12
        for j in range(4):
            a = j * 1.7 + i
            end = (cx + math.cos(a) * .42 * s, cy + math.sin(a) * .36 * s,
                   .55 * s + (j % 2) * .25)
            beam('stem_%d_%d' % (i, j), (cx, cy, .02), end, .035, 'bark', 4)
            if not dead:
                ico('crown_%d_%d' % (i, j), end, (.38 * s, .32 * s, .30 * s),
                    'leaf_dry' if j % 2 else 'leaf', 0)
    export('shrub_deadband' if dead else 'shrub_band')


def pump():
    palette('desert')
    cyl('well_collar', .82, .34, (0, 0, .17), 'stone', 12)
    cyl('well_dark', .64, .04, (0, 0, .35), 'dark', 12)
    cyl('pipe', .12, 1.65, (.30, 0, 1.05), 'metal', 8)
    box('motor', (.82, .58, .58), (.30, 0, 1.92), 'red')
    beam('handle', (.72, 0, 1.72), (1.35, 0, 2.30), .055, 'metal', 6)
    beam('outlet', (.30, 0, .72), (1.25, 0, .72), .10, 'metal', 7)
    export('pump')


def well_cluster():
    pump()
    # pump() 已导出单机；把另外两台并入同一场景后另存井群。
    for i, (x, y) in enumerate(((-2.2, .8), (2.1, -.7))):
        cyl('cluster_collar_%d' % i, .72, .30, (x, y, .15), 'stone', 10)
        cyl('cluster_pipe_%d' % i, .10, 1.4, (x, y, .92), 'metal', 7)
        box('cluster_motor_%d' % i, (.72, .52, .50), (x, y, 1.68), 'red')
    export('well_cluster')


def tumbleweed():
    palette('desert')
    for i in range(14):
        a = i * 2.39996
        r = .42 + (i % 3) * .06
        p0 = (math.cos(a) * r * .35, math.sin(a) * r * .35, .45 + (i % 4) * .10)
        p1 = (math.cos(a + 2.1) * r, math.sin(a + 2.1) * r, .48 + (i % 3) * .22)
        beam('twig_%02d' % i, p0, p1, .018, 'straw', 4)
        p2 = (math.cos(a + 4.2) * r * .85, math.sin(a + 4.2) * r * .85, .30 + (i % 2) * .35)
        beam('twig_cross_%02d' % i, p1, p2, .014, 'wood', 4)
    export('tumbleweed')


def export(name):
    # 静态小件合并为一个网格对象，保留材质槽，降低运行时节点和绘制提交。
    bpy.ops.object.select_all(action='DESELECT')
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if meshes:
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.join()
        joined = bpy.context.object
        joined.name = name
        if name != 'aqua_raft':
            # 复用组件统一以最低零件底面为 z=0；网箱的网衣则允许低于水面原点。
            zmin = min(v.co.z for v in joined.data.vertices)
            if abs(zmin) > .004:
                for v in joined.data.vertices:
                    v.co.z -= zmin
                joined.data.update()
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True,
                              export_yup=True, export_texcoords=True, export_normals=True,
                              export_materials='EXPORT')
    print('EXPORTED', name, os.path.getsize(path))


for region in ('desert', 'karst', 'river', 'lake', 'coast'):
    clear()
    house(region)
for kind in ('poplar', 'locust', 'banyan', 'deadtree'):
    clear()
    tree(kind)
for region in ('lake', 'coast'):
    clear()
    boat(region)

for kind in ('small', 'karst', 'desert'):
    clear()
    rock(kind)
for builder in (
    stone_pile, fruit_tree, factory, outfall, weather_station, buoy, aqua_raft,
    hyacinth, reed_clump, signpost, fence_module, tripod, pipe_module,
):
    clear()
    builder()
for kind in ('algae', 'red_tide'):
    clear()
    floating_patch(kind)
for kind in ('dry', 'dead'):
    clear()
    shrub(kind)
for kind in ('sheep', 'goat', 'camel'):
    clear()
    livestock(kind)
for kind in ('dry', 'recover'):
    clear()
    grass_tuft(kind)
for dead in (False, True):
    clear()
    shrub_band(dead)
for builder in (seedling, pump, well_cluster, tumbleweed):
    clear()
    builder()
