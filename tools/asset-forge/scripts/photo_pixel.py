"""Photo-to-pixel conversion.

Resizes a source photo to the requested pixel grid, optionally composites it on
an opaque background, then quantises it to a fixed palette. Output keeps the
requested pixel dimensions; callers should write it at 1x and upscale with
nearest-neighbour for display.
"""
from __future__ import annotations

import os

from PIL import Image, ImageOps

__all__ = ['pixelize', 'save']


def pixelize(source, size, palette_size=24, dither=True, background=None,
             fit='cover'):
    """Return an RGBA PIL image of exactly ``size``."""
    im = Image.open(source).convert('RGBA')
    method = Image.LANCZOS
    if fit == 'cover':
        im = ImageOps.fit(im, tuple(size), method=method, centering=(0.5, 0.5))
    elif fit == 'contain':
        im.thumbnail(tuple(size), method)
        canvas = Image.new('RGBA', tuple(size), (0, 0, 0, 0))
        canvas.alpha_composite(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2))
        im = canvas
    else:
        im = im.resize(tuple(size), method)

    if background:
        bg = Image.new('RGBA', tuple(size), background)
        bg.alpha_composite(im)
        im = bg

    q = im.convert('RGB').quantize(
        colors=max(2, min(256, int(palette_size))),
        method=Image.MEDIANCUT,
        dither=Image.FLOYDSTEINBERG if dither else Image.NONE,
    ).convert('RGBA')

    if not background:
        alpha = im.split()[3]
        q.putalpha(alpha)
    return q


def save(source, path, size, palette_size=24, dither=True, background=None,
         fit='cover'):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = pixelize(source, size, palette_size, dither, background, fit)
    im.save(path)
    return path
