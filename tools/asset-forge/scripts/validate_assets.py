"""Validate generated pixel-art assets against a manifest.

Usage:
  python validate_assets.py --manifest manifest.example.json --out out
  python validate_assets.py --manifest m.json --out out --strict --report r.json

Exit code is 1 when errors are found. Warnings do not fail unless --strict.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

NAME_RE = re.compile(r'^[a-z0-9_]+$')
INK_LIMIT = 110


def _p(name):
    return os.path.join


def expected_paths(manifest, out):
    items = []
    for s in manifest.get('textures', []):
        items.append((os.path.join(out, 'tex', s['name'] + '.png'), 'texture', s))
    for group in ('sprites', 'trees'):
        for s in manifest.get(group, []):
            items.append((os.path.join(out, 'sprite', s['name'] + '.png'), 'sprite', s))
            if s.get('kind') == 'creature' and s.get('idle'):
                n = int(s['idle'].get('frames', 6))
                for i in range(n):
                    items.append((os.path.join(out, 'sprite', 'idle',
                                               '%s_%02d.png' % (s['name'], i)),
                                  'idle_frame', s))
                items.append((os.path.join(out, 'sprite', 'idle',
                                           '%s_sheet.png' % s['name']), 'idle_sheet', s))
    for s in manifest.get('ui', []):
        nm = s['name'] if s.get('kind') != 'icon' else 'icon_' + s['name']
        items.append((os.path.join(out, 'ui', nm + '.png'), 'ui', s))
    for s in manifest.get('scenes', []):
        items.append((os.path.join(out, 'scene', s['name'] + '.png'), 'scene', s))
    for s in manifest.get('photos', []):
        items.append((os.path.join(out, 'scene', s['name'] + '.png'), 'photo', s))
    for s in manifest.get('observations', []):
        for i in range(len(s.get('pages', []))):
            items.append((os.path.join(out, 'observe', '%s_p%d.png' % (s['name'], i + 1)),
                          'observe', s))
        items.append((os.path.join(out, 'data', s['name'] + '.json'), 'data', s))
    return items


def _load(path):
    return np.array(Image.open(path).convert('RGBA'), dtype=np.uint8)


def _edge_mask(alpha):
    solid = alpha > 8
    er = solid.copy()
    er[1:, :] &= solid[:-1, :]
    er[:-1, :] &= solid[1:, :]
    er[:, 1:] &= solid[:, :-1]
    er[:, :-1] &= solid[:, 1:]
    return solid & ~er


def _check_png(path, category, spec, errors, warnings):
    im = Image.open(path)
    if im.mode != 'RGBA':
        errors.append('%s: expected RGBA, got %s' % (path, im.mode))
    arr = _load(path)
    h, w, _ = arr.shape
    declared = spec.get('size') if category in ('sprite', 'observe', 'scene', 'photo') else None
    if category == 'sprite' and isinstance(declared, list) and spec.get('kind') in ('creature', 'tree'):
        if [w, h] != [int(declared[0]), int(declared[1])]:
            errors.append('%s: size %dx%d != declared %s' % (path, w, h, declared))
    if category == 'observe' and isinstance(declared, list):
        if [w, h] != [int(declared[0]), int(declared[1])]:
            errors.append('%s: size %dx%d != declared %s' % (path, w, h, declared))

    alpha = arr[:, :, 3]
    if category == 'sprite':
        if not spec.get('opaque') and alpha.min() >= 250:
            errors.append('%s: sprite has no transparent pixels' % path)
        if spec.get('kind') in ('creature', 'tree'):
            if w < 16 or h < 16:
                errors.append('%s: creature/tree smaller than 16x16' % path)
            edge = _edge_mask(alpha)
            if edge.sum() == 0:
                errors.append('%s: empty silhouette' % path)
            else:
                lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2])
                dark = (lum[edge] < INK_LIMIT).mean()
                if dark < 0.45:
                    errors.append('%s: weak dark outline (%.2f dark edge pixels)' % (path, dark))
        limit = int(spec.get('max_colors', 40))
        colors = np.unique(arr[alpha > 8].reshape(-1, 4), axis=0).shape[0]
        if colors > limit:
            warnings.append('%s: %d colors > %d' % (path, colors, limit))
    if category == 'observe':
        if alpha.min() < 250:
            errors.append('%s: observation background must be opaque' % path)
    if category == 'photo':
        if alpha.min() < 250:
            errors.append('%s: photo-pixel image must include an opaque background' % path)
        if max(w, h) < 96:
            errors.append('%s: photo-pixel long edge %d < 96' % (path, max(w, h)))
        if int(spec.get('palette_size', 24)) < 16:
            errors.append('%s: photo palette_size < 16' % path)
    return arr


def _check_species(spec, label, errors, warnings):
    sp = spec.get('species')
    if not sp:
        errors.append('%s: missing species verification block' % label)
        return
    if not sp.get('scientific_name'):
        errors.append('%s: missing species.scientific_name' % label)
    refs = sp.get('references') or []
    if not isinstance(refs, list) or not refs:
        errors.append('%s: missing species.references' % label)
    if not sp.get('verified_by') or str(sp.get('verified_by')).upper() in ('TODO', 'TBD'):
        warnings.append('%s: species not signed off (verified_by)' % label)


def validate(manifest, out, strict=False):
    errors, warnings = [], []
    arrays = {}
    for path, category, spec in expected_paths(manifest, out):
        if not os.path.exists(path):
            errors.append('missing: %s' % path)
            continue
        if category == 'data':
            continue
        arrays[path] = _check_png(path, category, spec, errors, warnings)

    names = []
    for group in ('textures', 'sprites', 'trees', 'scenes'):
        for s in manifest.get(group, []):
            names.append(s.get('name', ''))
    for s in manifest.get('ui', []):
        names.append(s.get('name', ''))
    for s in manifest.get('observations', []):
        names.append(s.get('name', ''))
    for n in names:
        if not NAME_RE.match(n or ''):
            errors.append('asset name is not lower_snake_case: %r' % n)

    for group in ('sprites', 'trees'):
        for s in manifest.get(group, []):
            if s.get('kind') in ('creature', 'tree') or group == 'trees':
                _check_species(s, s.get('name', '?'), errors, warnings)

    # idle animation checks
    for s in manifest.get('sprites', []):
        if s.get('kind') != 'creature' or not s.get('idle'):
            continue
        n = int(s['idle'].get('frames', 6))
        frames = []
        for i in range(n):
            fp = os.path.join(out, 'sprite', 'idle', '%s_%02d.png' % (s['name'], i))
            if os.path.exists(fp):
                frames.append(_load(fp))
        if len(frames) != n:
            continue
        static_path = os.path.join(out, 'sprite', s['name'] + '.png')
        if os.path.exists(static_path):
            static = _load(static_path)
            if frames[0].shape != static.shape:
                errors.append('%s: idle frame size differs from static sprite' % s['name'])
        sheet_path = os.path.join(out, 'sprite', 'idle', '%s_sheet.png' % s['name'])
        if os.path.exists(sheet_path):
            sheet = _load(sheet_path)
            eh, ew = frames[0].shape[0], frames[0].shape[1] * n
            if sheet.shape[1] != ew or sheet.shape[0] != eh:
                errors.append('%s: idle sheet %dx%d != %dx%d'
                              % (s['name'], sheet.shape[1], sheet.shape[0], ew, eh))
        base = frames[0][:, :, 3] > 8
        changed = 0.0
        for f in frames[1:]:
            changed = max(changed, float(np.mean((f[:, :, 3] > 8) != base)))
        if changed < 0.002:
            errors.append('%s: idle frames do not change silhouette' % s['name'])
        seam = float(np.mean(np.abs(frames[0].astype(int) - frames[-1].astype(int))))
        if seam > 24:
            warnings.append('%s: idle loop seam is high (%.1f)' % (s['name'], seam))
        bottoms = []
        for f in frames:
            ys = np.nonzero((f[:, :, 3] > 8).any(axis=1))[0]
            bottoms.append(int(ys.max()) if len(ys) else -1)
        if len(set(bottoms)) > 1:
            warnings.append('%s: idle frames are not bottom-anchored (%s)' % (s['name'], bottoms))

    # observation checks
    sprite_names = {s['name'] for s in manifest.get('sprites', [])}
    sprite_names |= {s['name'] for s in manifest.get('trees', [])}
    for s in manifest.get('observations', []):
        feats = s.get('features', [])
        pages = s.get('pages', [])
        if not pages:
            errors.append('%s: observation has no pages' % s['name'])
        if len(feats) > 4 and len(pages) < 2:
            errors.append('%s: %d features need multiple pages' % (s['name'], len(feats)))
        mpath = os.path.join(out, 'data', s['name'] + '.json')
        if os.path.exists(mpath):
            with open(mpath, 'r', encoding='utf-8') as f:
                meta = json.load(f)
            for pg in meta.get('pages', []):
                for hs in pg.get('hotspots', []):
                    if hs.get('type') not in ('real', 'fake'):
                        errors.append('%s: hotspot %r type must be real/fake'
                                      % (s['name'], hs.get('id')))
                    x, y, w, h = hs.get('x', 0), hs.get('y', 0), hs.get('w', 0), hs.get('h', 0)
                    if x < 0 or y < 0 or x + w > meta['width'] or y + h > meta['height']:
                        errors.append('%s: hotspot %r out of bounds' % (s['name'], hs.get('id')))
                    if not hs.get('label') or not hs.get('note'):
                        warnings.append('%s: hotspot %r lacks label/note'
                                        % (s['name'], hs.get('id')))
        for page in pages:
            ref = page.get('sprite') or s.get('sprite')
            if ref not in sprite_names:
                errors.append('%s: unknown sprite ref %r' % (s['name'], ref))

    if strict and warnings:
        errors.extend(['strict: ' + w for w in warnings])
    return {'errors': errors, 'warnings': warnings,
            'checked': len(arrays), 'ok': not errors}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--manifest', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--strict', action='store_true')
    ap.add_argument('--report', default='')
    args = ap.parse_args()
    with open(args.manifest, 'r', encoding='utf-8') as f:
        manifest = json.load(f)
    result = validate(manifest, args.out, args.strict)
    text = json.dumps(result, ensure_ascii=False, indent=2)
    if args.report:
        os.makedirs(os.path.dirname(os.path.abspath(args.report)), exist_ok=True)
        with open(args.report, 'w', encoding='utf-8') as f:
            f.write(text)
    print(text)
    sys.exit(0 if result['ok'] else 1)


if __name__ == '__main__':
    main()
