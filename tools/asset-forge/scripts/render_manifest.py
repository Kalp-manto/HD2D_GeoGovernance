"""Batch-render pixel art assets from a JSON manifest.

Usage:
  python render_manifest.py --manifest manifest.example.json --out out
  python render_manifest.py --manifest m.json --out out --only sheep,poplar
  python render_manifest.py --manifest m.json --out out --dry-run

Output layout:
  <out>/tex, sprite, sprite/idle, scene, ui, observe, data
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import creature  # noqa: E402
import primitives as P  # noqa: E402
import tree as T  # noqa: E402
from photo_pixel import pixelize  # noqa: E402
from pixlib import Pix, c, fbm, lerp  # noqa: E402
from paths import asset_path  # noqa: E402

PALETTES = {
    'sand': P.SAND, 'ochre': P.OCHRE, 'ash': P.ASH, 'green': P.GREEN,
    'darkgreen': P.DARKGREEN, 'redsoil': P.REDSOIL, 'white': P.WHITE,
    'blue': P.BLUE, 'deepblue': P.DEEPBLUE, 'warm': P.WARM,
}


def palette(value, default='green'):
    if value is None:
        value = default
    if isinstance(value, str):
        return [list(x) for x in PALETTES.get(value, PALETTES[default])]
    return value


def _size(spec, default):
    v = spec.get('size', default)
    return int(v[0]), int(v[1])


# --------------------------------------------------------------- sprite kinds
def build_sprite(spec):
    kind = spec.get('kind', 'shrub')
    seed = int(spec.get('seed', 1))
    if kind == 'creature':
        return creature.render(spec)
    if kind == 'tree':
        return T.render(spec)
    if kind == 'shrub':
        sz = spec.get('size', 32)
        sz = int(sz[0]) if isinstance(sz, list) else int(sz)
        return P.shrub(palette(spec.get('palette')), seed, sz, spec.get('flowers'))
    if kind == 'grass':
        return P.grass(seed, palette(spec.get('palette')))
    if kind == 'rock':
        w, h = _size(spec, [26, 18])
        return P.rock(palette(spec.get('palette'), 'ash'), seed, w, h)
    if kind == 'stone_pile':
        return P.stone_pile(seed)
    if kind == 'deadtree':
        return P.deadtree(seed)
    if kind == 'signpost':
        return P.signpost(seed)
    if kind == 'tree_blob':
        w, h = _size(spec, [26, 46])
        return P.tree_blob(palette(spec.get('palette')), seed, w, h)
    if kind == 'house':
        return P.house(seed)
    if kind == 'factory':
        return P.factory(seed)
    if kind == 'fence':
        return P.fence(seed)
    if kind == 'reed':
        return P.reed(seed)
    if kind == 'cloud':
        w, h = _size(spec, [54, 20])
        return P.cloud(w, h, seed)
    if kind == 'bird':
        return P.bird(seed)
    if kind == 'pump':
        return P.pump(seed)
    if kind == 'pipe':
        return P.pipe(seed)
    if kind == 'karst_rock':
        return P.karst_rock(seed)
    if kind == 'hyacinth':
        return P.hyacinth(seed)
    if kind == 'algae_bloom':
        return P.algae_bloom(seed)
    if kind == 'red_tide':
        return P.red_tide(seed)
    if kind == 'raft':
        return P.raft(seed)
    if kind == 'buoy':
        return P.buoy(seed)
    if kind == 'boat':
        return P.boat(seed)
    if kind == 'shadow':
        w, h = _size(spec, [32, 16])
        return P.shadow(w, h)
    raise ValueError('unknown sprite kind: %s' % kind)


def build_ui(spec):
    kind = spec.get('kind', 'nine_slice')
    if kind == 'nine_slice':
        return P.nine_slice(int(spec.get('size', 48)), int(spec.get('border', 12)),
                            tuple(spec.get('fill', [22, 27, 30, 255])),
                            tuple(spec.get('edge', [96, 116, 112, 255])))
    if kind == 'button':
        return P.button(tuple(spec.get('base', [52, 66, 68, 255])),
                        tuple(spec.get('top', [86, 104, 104, 255])),
                        tuple(spec.get('text_bar', [40, 50, 52, 255])))
    if kind == 'icon':
        return P.icon(spec.get('icon', spec.get('name')))
    raise ValueError('unknown ui kind: %s' % kind)


# ------------------------------------------------------------- observations
def _background(w, h, bg, seed=0):
    p = Pix(w, h)
    if not bg:
        p.rect(0, 0, w - 1, h - 1, c((210, 210, 210)))
        return p
    if bg.get('type') == 'color':
        p.rect(0, 0, w - 1, h - 1, c(bg.get('color', '#c8c8c8')))
        return p
    if bg.get('type') == 'image':
        from PIL import Image
        im = Image.open(bg['path']).convert('RGBA').resize((w, h), Image.NEAREST)
        p.buf[:, :] = np.array(im, dtype=np.uint8)
        return p
    horizon = int(round(h * float(bg.get('horizon', 0.66))))
    sky = bg.get('sky', ['#b7d3e0', '#efe6c8'])
    top, bottom = sky[0], sky[-1]
    top, bottom = c(top), c(bottom)
    for y in range(0, max(1, horizon)):
        t = y / max(1, horizon - 1)
        p.hline(0, w - 1, y, c(lerp(top[:3], bottom[:3], t)))
    ground = bg.get('ground', '#c9c2a8')
    gcols = bg.get('ground_colors') or [ground]
    mask = np.zeros((h, w), dtype=bool)
    mask[horizon:, :] = True
    if len(gcols) == 1:
        p.rect(0, horizon, w - 1, h - 1, c(ground))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(mask, [c(g)[:3] for g in gcols], seed, scale=4)
    else:
        p.fill_noise(mask, [c(g)[:3] for g in gcols], seed, scale=4)
    p.hline(0, w - 1, horizon, c(lerp(c(ground)[:3], (255, 255, 255), 0.22)))
    return p


def _crop(p, box):
    x, y, w, h = [int(v) for v in box]
    q = Pix(w, h)
    src = p.buf[max(0, y):max(0, y) + h, max(0, x):max(0, x) + w]
    q.buf[:src.shape[0], :src.shape[1]] = src
    return q


def _scale_nearest(p, k):
    if k == 1:
        return p
    q = Pix(p.w * k, p.h * k)
    q.buf[:, :] = p.buf.repeat(k, axis=0).repeat(k, axis=1)
    return q


def _alpha_bbox(p):
    alpha = p.buf[:, :, 3] > 8
    ys, xs = np.nonzero(alpha)
    if len(xs) == 0:
        return 0, 0, p.w - 1, p.h - 1
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def build_observation(spec, index, out, report):
    w, h = _size(spec, [128, 96])
    name = spec['name']
    pages_meta = []
    bg = spec.get('background')
    for i, page in enumerate(spec.get('pages', [])):
        bgp = _background(w, h, page.get('background', bg), seed=i + 1)
        ref = page.get('sprite') or spec.get('sprite')
        if not ref or ref not in index:
            raise ValueError('observation %s: unknown sprite ref %r' % (name, ref))
        base = build_sprite(index[ref])
        if page.get('crop'):
            base = _crop(base, page['crop'])
        if page.get('scale'):
            k = max(1, int(page['scale']))
        else:
            k = max(1, min((w * 0.86) // base.w, (h * 0.66) // base.h))
        big = _scale_nearest(base, k)
        ax, ay = page.get('at', [w / 2, h * 0.86])
        anchor = page.get('anchor', 'bottom')
        vx0, vy0, vx1, vy1 = _alpha_bbox(base)
        vw, vh = (vx1 - vx0 + 1), (vy1 - vy0 + 1)
        bx = int(round(ax - (vx0 + vw / 2) * k))
        if anchor == 'bottom':
            by = int(round(ay - (vy1 + 1) * k))
        else:
            by = int(round(ay - (vy0 + vh / 2) * k))
        bgp.blit(big, bx, by)
        path = asset_path(out, 'observe', '%s_p%d' % (name, i + 1))
        bgp.save(path)
        report['generated'].append({'path': path, 'category': 'observe',
                                    'name': '%s_p%d' % (name, i + 1),
                                    'bytes': os.path.getsize(path)})
        hotspots = []
        for hs in page.get('hotspots', []):
            hs = dict(hs)
            if hs.pop('space', 'page') == 'sprite':
                hs['x'] = int(round(bx + hs['x'] * k))
                hs['y'] = int(round(by + hs['y'] * k))
                hs['w'] = int(round(hs['w'] * k))
                hs['h'] = int(round(hs['h'] * k))
            hotspots.append(hs)
        pages_meta.append({
            'page': i + 1,
            'image': os.path.relpath(path, out).replace('\\', '/'),
            'scale': k,
            'hotspots': hotspots,
        })
    meta = {
        'name': name,
        'width': w,
        'height': h,
        'features': spec.get('features', []),
        'pages': pages_meta,
    }
    mpath = asset_path(out, 'data', name, 'json')
    os.makedirs(os.path.dirname(mpath), exist_ok=True)
    with open(mpath, 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    report['generated'].append({'path': mpath, 'category': 'data',
                                'name': name, 'bytes': os.path.getsize(mpath)})


# -------------------------------------------------------------------- main
def render(manifest, out, only=None, dry_run=False):
    defaults = manifest.get('defaults', {})
    seed0 = int(defaults.get('seed', 1))
    report = {'generated': [], 'warnings': []}
    os.makedirs(out, exist_ok=True)

    sprite_index = {}
    for s in manifest.get('sprites', []):
        sprite_index[s['name']] = s
    for s in manifest.get('trees', []):
        sprite_index[s['name']] = s
    for s in manifest.get('trees', []):
        s.setdefault('kind', 'tree')

    def wanted(name):
        return not only or name in only

    # textures
    for i, spec in enumerate(manifest.get('textures', [])):
        if not wanted(spec['name']):
            continue
        if dry_run:
            report['generated'].append({'path': asset_path(out, 'tex', spec['name']),
                                        'category': 'tex', 'name': spec['name'],
                                        'dry_run': True})
            continue
        p = P.texture(palette(spec.get('colors')),
                      int(spec.get('seed', seed0 + i)),
                      float(spec.get('freq', 6)),
                      tuple(spec['ripple']) if spec.get('ripple') else None,
                      int(spec.get('cracks', 0)),
                      int(spec.get('specks', 0)),
                      int(spec.get('size', 64)))
        path = asset_path(out, 'tex', spec['name'])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        p.save(path)
        report['generated'].append({'path': path, 'category': 'tex',
                                    'name': spec['name'], 'bytes': os.path.getsize(path)})

    # sprites and trees
    for group in ('sprites', 'trees'):
        for spec in manifest.get(group, []):
            if not wanted(spec['name']):
                continue
            if group == 'trees':
                spec.setdefault('kind', 'tree')
            if dry_run:
                report['generated'].append({'path': asset_path(out, 'sprite', spec['name']),
                                            'category': 'sprite', 'name': spec['name'],
                                            'dry_run': True})
                continue
            p = build_sprite(spec)
            path = asset_path(out, 'sprite', spec['name'])
            os.makedirs(os.path.dirname(path), exist_ok=True)
            p.save(path)
            report['generated'].append({'path': path, 'category': 'sprite',
                                        'name': spec['name'], 'bytes': os.path.getsize(path)})
            if spec.get('kind') == 'creature' and spec.get('idle'):
                idle_dir = os.path.join(out, 'sprite', 'idle')
                frames, sheet = creature.save_frames(spec, idle_dir, spec['name'])
                for fp in frames + [sheet]:
                    report['generated'].append({'path': fp, 'category': 'idle',
                                                'name': os.path.basename(fp),
                                                'bytes': os.path.getsize(fp)})

    # ui
    for spec in manifest.get('ui', []):
        if not wanted(spec['name']):
            continue
        if dry_run:
            report['generated'].append({'path': asset_path(out, 'ui', spec['name']),
                                        'category': 'ui', 'name': spec['name'],
                                        'dry_run': True})
            continue
        p = build_ui(spec)
        name = spec['name'] if spec.get('kind') != 'icon' else 'icon_' + spec['name']
        path = asset_path(out, 'ui', name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        p.save(path)
        report['generated'].append({'path': path, 'category': 'ui',
                                    'name': name, 'bytes': os.path.getsize(path)})

    # scenes
    for spec in manifest.get('scenes', []):
        if not wanted(spec['name']):
            continue
        if dry_run:
            report['generated'].append({'path': asset_path(out, 'scene', spec['name']),
                                        'category': 'scene', 'name': spec['name'],
                                        'dry_run': True})
            continue
        w, h = _size(spec, [160, 90])
        p = P.scene_thumb(spec.get('scene', 'desert'), w, h)
        path = asset_path(out, 'scene', spec['name'])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        p.save(path)
        report['generated'].append({'path': path, 'category': 'scene',
                                    'name': spec['name'], 'bytes': os.path.getsize(path)})

    # photos
    for spec in manifest.get('photos', []):
        if not wanted(spec['name']):
            continue
        if dry_run:
            report['generated'].append({'path': asset_path(out, 'scene', spec['name']),
                                        'category': 'scene', 'name': spec['name'],
                                        'dry_run': True})
            continue
        if not spec.get('source'):
            raise ValueError('photo %s: source is required' % spec['name'])
        w, h = _size(spec, [128, 128])
        path = asset_path(out, 'scene', spec['name'])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im = pixelize(spec['source'], (w, h), int(spec.get('palette_size', 24)),
                      bool(spec.get('dither', True)), spec.get('background'),
                      spec.get('fit', 'cover'))
        im.save(path)
        report['generated'].append({'path': path, 'category': 'scene',
                                    'name': spec['name'], 'bytes': os.path.getsize(path)})

    # observations
    for spec in manifest.get('observations', []):
        if not wanted(spec['name']):
            continue
        if dry_run:
            report['generated'].append({'path': asset_path(out, 'observe', spec['name'] + '_p1'),
                                        'category': 'observe', 'name': spec['name'],
                                        'dry_run': True})
            continue
        build_observation(spec, sprite_index, out, report)

    return report


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--manifest', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--only', default='', help='comma-separated asset names')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--report', default='', help='write JSON report here')
    args = ap.parse_args()

    with open(args.manifest, 'r', encoding='utf-8') as f:
        manifest = json.load(f)
    only = {x.strip() for x in args.only.split(',') if x.strip()}
    report = render(manifest, args.out, only or None, args.dry_run)
    text = json.dumps(report, ensure_ascii=False, indent=2)
    if args.report:
        os.makedirs(os.path.dirname(os.path.abspath(args.report)), exist_ok=True)
        with open(args.report, 'w', encoding='utf-8') as f:
            f.write(text)
    print(text)


if __name__ == '__main__':
    main()
