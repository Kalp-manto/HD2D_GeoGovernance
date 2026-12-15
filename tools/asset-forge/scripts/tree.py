"""Structural tree renderer.

Trees are generated from a trunk/branch skeleton rather than stacked circles:
broadleaf species fork recursively, conifers use a central leader with whorled
laterals, dead trees keep bare recursive branches, shrubs use several stems
from one base. Canopy clusters are filled with fractal noise and the union is
outlined once, so the silhouette stays readable at small sizes.
"""
from __future__ import annotations

import math

import numpy as np

from pixlib import Pix, c, INK, GREEN, DARKGREEN
from primitives import organic_mask

__all__ = ['render']


def _limb(p, x0, y0, x1, y1, w0, w1, col):
    steps = max(2, int(math.hypot(x1 - x0, y1 - y0)))
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        r = (w0 + (w1 - w0) * t) * 0.5
        p.ellipse(x, y, max(0.5, r), max(0.5, r), c(col))


def _cluster(p, cx, cy, rx, ry, colors, seed, rough=0.32):
    mask = organic_mask(p.w, p.h, cx, cy, rx, ry, seed, rough)
    p.fill_noise(mask, colors, seed=seed, scale=max(2.0, rx))
    ys, xs = np.nonzero(mask)
    if len(xs):
        top, bot = ys.min(), ys.max()
        span = max(1, bot - top)
        for x, y in zip(xs, ys):
            t = (y - top) / span
            if t < 0.28:
                p.buf[y, x] = np.array(c(colors[0]), dtype=np.uint8)
            elif t > 0.84:
                p.buf[y, x] = np.array(c(colors[-1]), dtype=np.uint8)


def _broadleaf(p, base, palette, trunk, seed, depth=4, spread=26.0,
               length_ratio=0.72, branch_prob=2):
    rng = np.random.default_rng(seed)
    w, h = p.w, p.h

    def branch(x, y, ang, length, d, wdt):
        x1 = x + math.cos(ang) * length
        y1 = y + math.sin(ang) * length
        x1 = max(4, min(w - 5, x1))
        y1 = max(4, min(h - 3, y1))
        _limb(p, x, y, x1, y1, wdt, max(0.8, wdt * 0.66), trunk)
        if d <= 0:
            r = max(3.0, min(w, h) * 0.075) * rng.uniform(0.85, 1.15)
            _cluster(p, x1, y1, r * 1.15, r, palette, seed + d * 37 + int(x1))
            return
        kids = branch_prob if d > 1 else 2
        for k in range(kids):
            if kids == 1:
                off = 0.0
            else:
                off = (k / (kids - 1) - 0.5) * 2.0 * math.radians(spread)
            nang = ang + off + rng.uniform(-0.10, 0.10)
            branch(x1, y1, nang, length * length_ratio * rng.uniform(0.9, 1.1),
                   d - 1, max(0.9, wdt * 0.62))

    trunk_w = max(2.0, min(w, h) * 0.06)
    branch(base[0], base[1], math.radians(-90), h * 0.30, depth, trunk_w)
    # Fill the crown centre so the canopy reads as a mass, not a ring of tips.
    crown_y = base[1] - h * 0.62
    _cluster(p, base[0], crown_y, w * 0.21, h * 0.17, palette, seed + 91, 0.34)
    _cluster(p, base[0], crown_y - h * 0.09, w * 0.15, h * 0.12, palette, seed + 92, 0.32)


def _conifer(p, base, palette, trunk, seed):
    rng = np.random.default_rng(seed)
    w, h = p.w, p.h
    top = h * 0.10
    _limb(p, base[0], base[1], base[0], top, max(2.0, w * 0.055), 1.0, trunk)
    layers = 7
    for i in range(layers):
        t = i / (layers - 1)
        y = top + (base[1] - top) * (0.08 + 0.82 * t)
        half = w * (0.10 + 0.34 * t)
        cols = palette if i % 2 == 0 else [palette[1], palette[2], palette[3]]
        pts = [(base[0], y - h * 0.07), (base[0] - half, y), (base[0] + half, y)]
        p.poly(pts, c(cols[1]))
        p.poly([(base[0], y - h * 0.05), (base[0] - half * 0.86, y - 1),
                (base[0] + half * 0.86, y - 1)], c(cols[0]))
        for sx in (-1, 1):
            p.line(base[0], y, base[0] + sx * half, y, c(cols[2]))
    _cluster(p, base[0], top + h * 0.06, w * 0.06, h * 0.07, palette, seed + 3, 0.28)


def _shrub(p, base, palette, trunk, seed):
    rng = np.random.default_rng(seed)
    w, h = p.w, p.h
    for i in range(5):
        ang = math.radians(-90 + rng.uniform(-38, 38))
        ln = h * rng.uniform(0.28, 0.44)
        x1 = base[0] + math.cos(ang) * ln
        y1 = base[1] + math.sin(ang) * ln
        _limb(p, base[0], base[1], x1, y1, max(1.0, w * 0.02), 0.8, trunk)
        r = min(w, h) * rng.uniform(0.12, 0.18)
        _cluster(p, x1, y1, r, r * 0.9, palette, seed + i * 23)


def _dead(p, base, trunk, seed, depth=4):
    rng = np.random.default_rng(seed)
    w, h = p.w, p.h

    def branch(x, y, ang, length, d, wdt):
        x1 = x + math.cos(ang) * length
        y1 = y + math.sin(ang) * length
        x1 = max(3, min(w - 4, x1))
        y1 = max(3, min(h - 3, y1))
        _limb(p, x, y, x1, y1, wdt, max(0.6, wdt * 0.55), trunk)
        if d <= 0:
            return
        for k in range(2):
            off = (k - 0.5) * math.radians(50) + rng.uniform(-0.12, 0.12)
            branch(x1, y1, ang + off, length * 0.68, d - 1, max(0.7, wdt * 0.6))

    branch(base[0], base[1], math.radians(-94), h * 0.34, depth, max(2.0, min(w, h) * 0.05))


def render(spec):
    W, H = int(spec.get('size', [40, 56])[0]), int(spec.get('size', [40, 56])[1])
    p = Pix(W, H)
    habit = spec.get('habit', 'broadleaf')
    palette = spec.get('palette') or \
        (['#96b260', '#76984c', '#58803c', '#405c2c', '#2c482c'] if habit != 'dead'
         else GREEN)
    palette = [c(x) for x in palette]
    if len(palette) < 4:
        palette = palette + [palette[-1]] * (4 - len(palette))
    trunk = spec.get('trunk') or ['#8a6e50', '#a88463', '#6a5238']
    trunk = [c(x) for x in trunk]
    trunk_col = trunk[len(trunk) // 2]
    base = spec.get('base', [W / 2, H - 2])
    seed = int(spec.get('seed', 1))

    if habit == 'conifer':
        _conifer(p, base, palette, trunk_col, seed)
    elif habit == 'shrub':
        _shrub(p, base, palette, trunk_col, seed)
    elif habit == 'dead':
        _dead(p, base, trunk_col, seed)
    else:
        _broadleaf(p, base, palette, trunk_col, seed)

    if spec.get('outline', True):
        p.outline(c(spec.get('outline_color', '#1a1614')))
    return p
