"""Upscale generated assets with nearest-neighbour for inspection.

Usage:
  python preview.py --src out/sprite --out out_preview --scale 4
  python preview.py --src out/sprite/sheep.png --out out_preview --scale 6
"""
from __future__ import annotations

import argparse
import os

from PIL import Image

EXTS = ('.png', '.gif')


def _iter_files(src):
    if os.path.isfile(src):
        yield src
        return
    for root, _dirs, files in os.walk(src):
        for f in sorted(files):
            if f.lower().endswith(EXTS):
                yield os.path.join(root, f)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--src', required=True, help='PNG file or directory')
    ap.add_argument('--out', required=True, help='output directory')
    ap.add_argument('--scale', type=int, default=4)
    ap.add_argument('--keep-tree', action='store_true',
                    help='mirror the source directory tree under --out')
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    count = 0
    for path in _iter_files(args.src):
        im = Image.open(path)
        w, h = im.width * args.scale, im.height * args.scale
        im = im.resize((w, h), Image.NEAREST)
        if args.keep_tree and os.path.isdir(args.src):
            rel = os.path.relpath(path, args.src)
        else:
            rel = os.path.basename(path)
        dst = os.path.join(args.out, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im.save(dst)
        print(dst, im.size)
        count += 1
    print('previewed %d file(s)' % count)


if __name__ == '__main__':
    main()
