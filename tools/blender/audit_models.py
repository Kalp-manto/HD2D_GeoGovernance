"""轻量 GLB 验收：三角面预算、节点底面与尺寸；仅用 Python 标准库。"""
import json
import math
import os
import struct
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KIT = os.path.join(ROOT, 'public', 'models', 'kit')


def matrices(node):
    if 'matrix' in node:
        m = node['matrix']
        return [m[i * 4:(i + 1) * 4] for i in range(4)]
    t = node.get('translation', [0, 0, 0])
    q = node.get('rotation', [0, 0, 0, 1])
    s = node.get('scale', [1, 1, 1])
    x, y, z, w = q
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    return [
        [(1 - 2 * (yy + zz)) * s[0], (2 * (xy + wz)) * s[1], (2 * (xz - wy)) * s[2], t[0]],
        [(2 * (xy - wz)) * s[0], (1 - 2 * (xx + zz)) * s[1], (2 * (yz + wx)) * s[2], t[1]],
        [(2 * (xz + wy)) * s[0], (2 * (yz - wx)) * s[1], (1 - 2 * (xx + yy)) * s[2], t[2]],
        [0, 0, 0, 1],
    ]


def mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def point(m, p):
    return [sum(m[i][k] * p[k] for k in range(3)) + m[i][3] for i in range(3)]


def audit(path):
    data = open(path, 'rb').read()
    length = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + length])
    triangles = 0
    mesh_bounds = {}
    for i, mesh in enumerate(gltf.get('meshes', [])):
        lo = [1e9] * 3
        hi = [-1e9] * 3
        for prim in mesh['primitives']:
            pos = gltf['accessors'][prim['attributes']['POSITION']]
            for k in range(3):
                lo[k] = min(lo[k], pos['min'][k])
                hi[k] = max(hi[k], pos['max'][k])
            count = gltf['accessors'][prim['indices']]['count'] if 'indices' in prim else pos['count']
            triangles += count // 3
        mesh_bounds[i] = (lo, hi)
    roots = gltf.get('scenes', [gltf.get('scene', 0)])[gltf.get('scene', 0)]['nodes']
    min_y, max_y = 1e9, -1e9
    min_node = ''

    def visit(idx, parent):
        nonlocal min_y, max_y, min_node
        node = gltf['nodes'][idx]
        m = mul(parent, matrices(node))
        if 'mesh' in node:
            lo, hi = mesh_bounds[node['mesh']]
            for x in (lo[0], hi[0]):
                for y in (lo[1], hi[1]):
                    for z in (lo[2], hi[2]):
                        p = point(m, [x, y, z])
                        if p[1] < min_y:
                            min_y, min_node = p[1], node.get('name', str(idx))
                        max_y = max(max_y, p[1])
        for child in node.get('children', []):
            visit(child, m)

    for root in roots:
        visit(root, [[1 if i == j else 0 for j in range(4)] for i in range(4)])
    return triangles, min_y, max_y, min_node


def main():
    paths = []
    if len(sys.argv) > 1:
        paths.extend(os.path.abspath(p) for p in sys.argv[1:])
    else:
        paths.extend(os.path.join(KIT, n) for n in sorted(os.listdir(KIT)) if n.endswith('.glb'))
        paths.extend(os.path.join(ROOT, 'public', 'models', n) for n in
                     ('village3.glb', 'village4.glb', 'village5.glb', 'village6.glb', 'interior_station.glb'))
    bad = 0
    for path in paths:
        tris, min_y, max_y, node = audit(path)
        limit = 60000 if 'interior' in path else 120000
        issues = []
        if tris > limit:
            issues.append('FACES>%d' % limit)
        is_aqua_raft = os.path.basename(path) == 'aqua_raft.glb'
        if '/kit/' in path.replace('\\', '/') and min_y < -0.06 and not is_aqua_raft:
            issues.append('BELOW_GROUND %.3f %s' % (min_y, node))
        bad += bool(issues)
        print('%-24s tris=%6d y=[%6.2f,%6.2f] %s' %
              (os.path.basename(path), tris, min_y, max_y, '; '.join(issues)))
    print('AUDIT_FAIL', bad)
    return 1 if bad else 0


if __name__ == '__main__':
    raise SystemExit(main())
