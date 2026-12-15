"""Minimal HD2D low-poly scene template for headless Blender.

Run:
  blender -b -P blender_scene_template.py -- --out out/models/scene.glb --name scene --seed 1

The template writes one GLB with embedded textures. Meshes that belong to a
runtime variant use the A_ / B_ / C_ / D_ name prefix; the runtime switches
their visibility by that prefix.
"""
from __future__ import annotations

import math
import os
import sys

import bpy
from math import sin, cos, pi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ART = os.path.join(ROOT, 'art', 'tex')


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


def patch(name, cx, cy, w, d, material, height, lift=0.0, nx=4, ny=3, uv_scale=0.25, rot=0.0):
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


def ridge(name, x0, y0, x1, y1, width, rise, material, height, lift=0.0, seg=8, uv_scale=0.3):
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


def build(out, name, seed=1):
    sand = mat('sand', 'sand', (0.85, 0.72, 0.5, 1), 0.95, uv_scale=0.28)
    gravel = mat('gravel', 'gravel', (0.66, 0.61, 0.52, 1), 0.98, uv_scale=0.5)
    concrete = mat('concrete', 'concrete', (0.65, 0.63, 0.58, 1), 0.9, uv_scale=0.3)
    metal = mat('metal', None, (0.42, 0.44, 0.46, 1), 0.55)
    wood = mat('wood', None, (0.45, 0.32, 0.2, 1), 0.9)

    def h(x, y):
        d1 = 3.4 * sin(x * 0.043 + 0.7) * cos(y * 0.031)
        d2 = 1.7 * sin((x * 0.7 + y * 0.55) * 0.052 + 1.4)
        d3 = 0.8 * sin(x * 0.19 + y * 0.13)
        far = 2.6 * smoothstep(24, 62, y) * (0.7 + 0.3 * cos(x * 0.05))
        return -1.2 + d1 + d2 + d3 + far

    terrain('terrain_main', 170, 74, h, sand, uv_scale=9.0)
    blob_patch('patch_a', 24, -18, 8.0, 5.0, gravel, h, lift=0.06, seed=seed, rough=0.3)
    ridge('ridge_a', -40, 8, 40, 8, 2.0, 0.5, gravel, h, lift=0.03)

    # Variant groups: the runtime shows one prefix at a time.
    for i, x in enumerate((-34, -14, 8, 28)):
        box('A_marker_%d' % i, (1.2, 1.2, 2.2), (x, 18, h(x, 18) + 1.1), metal)
    for i, x in enumerate((-30, -10, 12, 30)):
        box('B_block_%d' % i, (3.0, 2.0, 0.8), (x, 4, h(x, 4) + 0.4), concrete)
    for i, x in enumerate((-26, -6, 16)):
        cylinder('C_post_%d' % i, 0.15, 2.0, (x, 28, h(x, 28) + 1.0), wood, seg=5)

    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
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


def main():
    args = argv()
    out = 'out/models/scene.glb'
    name = 'scene'
    seed = 1
    if '--out' in args:
        out = args[args.index('--out') + 1]
    if '--name' in args:
        name = args[args.index('--name') + 1]
    if '--seed' in args:
        seed = int(args[args.index('--seed') + 1])
    clear()
    build(out, name, seed)


if __name__ == '__main__':
    main()
