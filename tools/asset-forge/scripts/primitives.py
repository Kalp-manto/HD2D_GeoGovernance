"""Neutral pixel-art primitives.

Adapted from a bitmap-only asset pipeline (Pillow + NumPy, one pixel at a
time, no vector shapes). Every function returns a ``Pix`` bitmap so callers can
compose, outline, mirror or save it without touching project-specific paths.
"""
from __future__ import annotations

import math

import numpy as np

from pixlib import (
    Pix, c, lerp, fbm, quantize, BAYER4, INK, INK2,
    SAND, OCHRE, ASH, GREEN, DARKGREEN, REDSOIL, WHITE, BLUE, DEEPBLUE, WARM,
    UI_GOLD, UI_GOLD2, UI_PANEL, UI_LINE, UI_TEXT, UI_BAD, UI_GOOD,
)

__all__ = [
    'texture', 'organic_mask', 'blob', 'shrub', 'grass', 'rock', 'stone_pile',
    'deadtree', 'signpost', 'tree_blob', 'house', 'factory', 'fence', 'reed',
    'cloud', 'bird', 'pump', 'pipe', 'karst_rock', 'hyacinth', 'algae_bloom',
    'red_tide', 'raft', 'buoy', 'boat', 'shadow', 'nine_slice', 'button',
    'icon', 'ICONS', 'sky_gradient', 'mountain_band', 'ground_band',
    'scene_thumb',
]


# ------------------------------------------------------------------ textures
def texture(colors, seed, base_freq=6, ripple=None, cracks=0, specks=0, size=64):
    """Tileable ground texture filled with fractal noise and ordered dither."""
    w = h = size
    f = fbm(w, h, seed, base=base_freq, octaves=4)
    if ripple:
        amp, period, tilt = ripple
        yy, xx = np.mgrid[0:h, 0:w]
        band = np.sin((yy * (1.0 / period) + xx * tilt) * math.tau) * 0.5 + 0.5
        f = np.clip(f * (1 - amp) + band * amp, 0, 1)
    rgb = quantize(f, colors)
    p = Pix(w, h)
    p.buf[:, :] = rgb
    if specks:
        rng = np.random.default_rng(seed + 77)
        for _ in range(specks):
            x, y = rng.integers(0, w), rng.integers(0, h)
            p.px(x, y, c(colors[0] if rng.random() > .5 else colors[-1]))
            p.px((x + 1) % w, y, c(colors[-2]))
    if cracks:
        rng = np.random.default_rng(seed + 13)
        for _ in range(cracks):
            x, y = int(rng.integers(0, w)), int(rng.integers(0, h))
            for _ in range(int(rng.integers(6, 14))):
                p.px(x % w, y % h, c(INK2))
                x += int(rng.integers(-2, 3))
                y += int(rng.integers(0, 2))
    return p


# ------------------------------------------------------------------- organic
def organic_mask(w, h, cx, cy, rx, ry, seed, rough=0.28):
    """Ellipse modulated by fractal noise, used for natural silhouettes."""
    yy, xx = np.mgrid[0:h, 0:w]
    d = ((xx - cx) / max(rx, .1)) ** 2 + ((yy - cy) / max(ry, .1)) ** 2
    n = fbm(w, h, seed, base=3, octaves=3)
    return d < (1.0 + (n - 0.5) * rough * 2.0)


def blob(colors, w, h, cx, cy, rx, ry, seed, rough=0.28):
    """Irregular filled blob with top highlight and bottom shadow."""
    p = Pix(w, h)
    mask = organic_mask(w, h, cx, cy, rx, ry, seed, rough)
    p.fill_noise(mask, colors, seed=seed, scale=max(2.0, rx))
    ys, xs = np.nonzero(mask)
    if len(xs):
        top = ys.min()
        span = max(1, ys.max() - top)
        for x, y in zip(xs, ys):
            t = (y - top) / span
            if t < 0.35:
                p.buf[y, x] = np.array(c(colors[0]), dtype=np.uint8)
            elif t > 0.82:
                p.buf[y, x] = np.array(c(colors[-1]), dtype=np.uint8)
    p.outline(INK)
    return p


def shrub(cols, seed, size=32, flowers=None):
    """Multi-stem shrub: four stems, clustered foliage, optional flowers."""
    p = Pix(size, size)
    cx = size / 2
    base_y = size - 3
    rng = np.random.default_rng(seed)
    stems = []
    for _ in range(4):
        ang = -math.pi / 2 + rng.uniform(-0.7, 0.7)
        ln = size * rng.uniform(0.34, 0.5)
        ex = cx + math.cos(ang) * ln * 0.8
        ey = base_y + math.sin(ang) * ln
        stems.append((ex, ey))
        p.line(cx, base_y, ex, ey, c(cols[-2]))
    for i, (ex, ey) in enumerate(stems):
        r = size * rng.uniform(0.16, 0.23)
        b = blob(cols, size, size, ex, ey, r, r * 0.85, seed + i * 31, 0.3)
        p.blit(b, 0, 0)
    if flowers:
        for _ in range(7):
            x = int(cx + rng.uniform(-size * .28, size * .28))
            y = int(size * .38 + rng.uniform(-size * .2, size * .18))
            p.px(x, y, c(flowers))
            p.px(x + 1, y, c(flowers))
    p.outline(INK)
    return p


def grass(seed, cols=GREEN):
    p = Pix(16, 12)
    rng = np.random.default_rng(seed)
    for i in range(7):
        x = 2 + i * 1.8 + rng.uniform(-.6, .6)
        hgt = rng.uniform(5, 10)
        p.line(x, 11, x + rng.uniform(-2.5, 2.5), 11 - hgt, c(cols[1 + (i % 2)]))
    p.outline(INK)
    return p


def rock(cols, seed, w=26, h=18):
    p = Pix(w, h)
    mask = organic_mask(w, h, w / 2, h * 0.62, w * 0.44, h * 0.34, seed, 0.36)
    p.fill_noise(mask, cols, seed=seed, scale=3)
    ys, xs = np.nonzero(mask)
    if len(xs):
        top, bot = ys.min(), ys.max()
        span = max(1, bot - top)
        for x, y in zip(xs, ys):
            t = (y - top) / span
            if t < 0.24:
                p.buf[y, x] = np.array(c(cols[0]), dtype=np.uint8)
            elif t > 0.76:
                p.buf[y, x] = np.array(c(cols[-1]), dtype=np.uint8)
    p.line(w * 0.34, h * 0.45, w * 0.4, h * 0.9, c(cols[-1]))
    p.line(w * 0.62, h * 0.36, w * 0.58, h * 0.72, c(cols[-2]))
    p.outline(INK)
    return p


def stone_pile(seed=107):
    w, h = 40, 28
    p = Pix(w, h)
    stones = [(8, 20, 5.4, 3.4), (15, 21, 5.0, 3.2), (23, 21, 5.6, 3.4), (31, 20, 4.8, 3.0),
              (11, 15, 4.8, 3.0), (19, 15, 5.2, 3.2), (27, 15, 4.6, 2.9),
              (15, 10, 4.4, 2.8), (23, 10, 4.2, 2.6), (19, 6, 4.0, 2.4)]
    body = (172, 168, 158)
    light = (206, 202, 190)
    dark = (118, 114, 106)
    for i, (cx, cy, rx, ry) in enumerate(stones):
        p.ellipse(cx, cy, rx, ry, c(dark if i % 3 == 2 else body))
        p.ellipse(cx - 0.5, cy - 0.6, rx * 0.72, ry * 0.66, c(body if i % 3 != 2 else (146, 142, 134)))
        p.hline(cx - rx * 0.55, cx + rx * 0.3, cy - ry * 0.45, c(light))
        p.px(cx + rx * 0.5, cy, c(dark))
    p.hline(6, 35, 24, c((96, 92, 84)))
    p.outline(INK)
    return p


# --------------------------------------------------------------- bare plants
def deadtree(seed=4):
    p = Pix(30, 36)
    p.line(15, 34, 15, 12, c((120, 100, 82)))
    p.line(15, 22, 6, 12, c((120, 100, 82)))
    p.line(15, 18, 24, 8, c((138, 116, 96)))
    p.line(9, 15, 4, 8, c((138, 116, 96)))
    p.line(20, 13, 25, 5, c((138, 116, 96)))
    p.line(15, 12, 15, 6, c((138, 116, 96)))
    p.outline(INK)
    return p


def signpost(seed=5):
    p = Pix(24, 32)
    p.rect(10, 6, 12, 31, c((116, 92, 64)))
    p.vline(10, 6, 31, c((146, 118, 84)))
    p.rect(2, 4, 21, 16, c((150, 120, 76)))
    p.rect(3, 5, 20, 15, c((206, 176, 122)))
    p.hline(3, 20, 5, c((226, 198, 146)))
    p.hline(3, 20, 15, c((166, 136, 92)))
    p.hline(6, 17, 8, c((96, 74, 52)))
    p.hline(6, 16, 10, c((96, 74, 52)))
    p.hline(6, 14, 12, c((112, 88, 60)))
    p.px(4, 6, c((120, 118, 112)))
    p.px(19, 13, c((120, 118, 112)))
    p.outline(INK)
    return p


def tree_blob(cols, seed, w=26, h=46):
    """Simple canopy stack; use ``tree.render`` for structural trees."""
    p = Pix(w, h)
    p.rect(w // 2 - 1, h - 12, w // 2, h - 2, c((104, 82, 60)))
    for i, (y, r) in enumerate([(30, 8), (22, 7), (14, 6), (7, 4.5)]):
        b = blob(cols, w, h, w / 2 + (i % 2) * 1.2 - .6, y, r, r * 0.95, seed + i, 0.35)
        p.blit(b, 0, 0)
    p.outline(INK)
    return p


# ------------------------------------------------------------------- props
def house(seed=6):
    p = Pix(56, 46)
    p.rect(7, 38, 48, 45, c((150, 144, 132)))
    p.hline(7, 48, 38, c((178, 172, 158)))
    for x in range(9, 48, 7):
        p.vline(x, 39, 44, c((120, 114, 104)))
    p.hline(7, 48, 45, c((104, 98, 90)))
    p.rect(10, 20, 45, 39, c((226, 214, 190)))
    p.rect(38, 20, 45, 39, c((196, 184, 160)))
    p.hline(10, 45, 20, c((240, 230, 208)))
    p.vline(37, 20, 38, c((210, 198, 174)))
    for y in (35, 38):
        p.hline(10, 45, y, c((182, 172, 154)))
    for x in range(13, 44, 6):
        p.vline(x, 35, 37, c((160, 150, 134)))
    p.poly([(10, 21), (27, 9), (45, 21)], c((216, 204, 180)))
    p.poly([(37, 21), (45, 21), (27, 9)], c((188, 176, 152)))
    p.poly([(4, 22), (27, 4), (52, 22)], c((112, 68, 54)))
    p.poly([(6, 21), (27, 7), (50, 21)], c((152, 96, 74)))
    p.poly([(6, 21), (27, 7), (28, 9), (8, 21)], c((176, 118, 92)))
    for i in range(6):
        t = i / 6
        p.line(7 + t * 19, 21 - t * 12, 8 + t * 19, 20 - t * 12, c((128, 80, 60)))
        p.line(49 - t * 19, 21 - t * 12, 48 - t * 19, 20 - t * 12, c((128, 80, 60)))
    p.hline(6, 50, 22, c((92, 56, 44)))
    p.line(27, 4, 27, 8, c((196, 140, 112)))
    p.rect(39, 2, 43, 12, c((158, 150, 138)))
    p.rect(38, 1, 44, 3, c((120, 114, 104)))
    p.rect(40, 6, 42, 11, c((134, 128, 118)))
    p.rect(23, 26, 32, 39, c((132, 104, 76)))
    p.rect(24, 27, 31, 38, c((104, 78, 54)))
    p.vline(27, 28, 37, c((88, 64, 44)))
    p.vline(28, 28, 37, c((120, 92, 66)))
    p.px(30, 33, c((196, 168, 104)))
    p.rect(22, 39, 33, 40, c((186, 178, 162)))
    p.outline(INK)
    return p


def factory(seed=7):
    p = Pix(54, 34)
    p.rect(4, 14, 50, 33, c((150, 148, 142)))
    p.rect(4, 14, 50, 16, c((176, 174, 166)))
    p.rect(4, 20, 50, 33, c((128, 126, 120)))
    for x in range(8, 48, 8):
        p.rect(x, 22, x + 3, 31, c((86, 88, 90)))
        p.px(x + 1, 24, c((156, 160, 160)))
    p.rect(20, 2, 24, 14, c((120, 118, 112)))
    p.rect(22, 0, 34, 4, c((96, 94, 90)))
    p.rect(36, 7, 40, 14, c((120, 118, 112)))
    p.rect(3, 31, 51, 33, c((110, 108, 102)))
    p.outline(INK)
    return p


def fence(seed=8):
    p = Pix(34, 22)
    for x in (3, 11, 19, 27):
        p.rect(x, 5, x + 1, 21, c((116, 94, 66)))
        p.px(x, 4, c((150, 124, 88)))
    for y in (9, 15):
        p.hline(2, 32, y, c((150, 126, 88)))
        p.hline(2, 32, y + 1, c((100, 82, 58)))
    p.outline(INK)
    return p


def reed(seed=9):
    p = Pix(22, 30)
    rng = np.random.default_rng(seed)
    for i in range(5):
        x = 3 + i * 4 + rng.uniform(-1, 1)
        p.line(x, 29, x + rng.uniform(-2, 2), 8 + rng.uniform(-3, 3), c((118, 140, 78)))
        p.ellipse(x + rng.uniform(-1, 1), 8 + rng.uniform(-3, 3), 1.2, 3.0, c((140, 120, 70)))
    p.outline(INK)
    return p


def cloud(w=54, h=20, seed=10):
    p = Pix(w, h)
    rng = np.random.default_rng(seed)
    for i in range(5):
        cx = w * (0.18 + i * 0.16) + rng.uniform(-2, 2)
        cy = h * (0.55 + rng.uniform(-0.12, 0.12))
        r = min(w, h) * rng.uniform(0.18, 0.28)
        p.ellipse(cx, cy, r, r * 0.9, c((248, 248, 244)))
        p.ellipse(cx - 0.6, cy - 0.8, r * 0.8, r * 0.7, c((255, 255, 252)))
    p.ellipse(w * 0.5, h * 0.72, w * 0.34, h * 0.18, c((226, 230, 230)))
    p.outline((200, 208, 210, 255))
    return p


def bird(seed=11):
    p = Pix(10, 6)
    p.line(1, 4, 5, 2, c(INK2))
    p.line(5, 2, 9, 4, c(INK2))
    p.px(5, 2, c(INK))
    return p


def pump(seed=12):
    p = Pix(22, 26)
    p.rect(3, 18, 19, 24, c((150, 146, 136)))
    p.rect(6, 8, 16, 19, c((120, 116, 108)))
    p.rect(7, 9, 15, 12, c((160, 156, 146)))
    p.rect(14, 3, 18, 9, c((96, 92, 86)))
    p.vline(17, 3, 12, c((150, 146, 136)))
    p.outline(INK)
    return p


def pipe(seed=13):
    p = Pix(30, 10)
    p.rect(1, 4, 28, 7, c((92, 96, 98)))
    p.hline(1, 28, 4, c((130, 134, 136)))
    p.hline(1, 28, 7, c((62, 66, 68)))
    p.rect(5, 2, 8, 8, c((140, 144, 146)))
    p.rect(21, 2, 24, 8, c((140, 144, 146)))
    p.outline(INK)
    return p


def karst_rock(seed=14):
    p = Pix(34, 42)
    mask = organic_mask(34, 42, 17, 26, 12, 14, seed, 0.55)
    p.fill_noise(mask, [(198, 196, 184), (176, 174, 164), (150, 150, 142), (122, 124, 118)], seed=seed, scale=4)
    for x in range(6, 30, 5):
        p.line(x, 8, x + 2, 40, c((116, 118, 112)))
    p.outline(INK)
    return p


def hyacinth(seed=15):
    p = Pix(18, 14)
    for i in range(5):
        p.ellipse(3 + i * 3, 7 + (i % 2) * 2, 2.2, 2.0, c((108, 146, 80)))
    p.px(5, 5, c((168, 146, 210)))
    p.px(11, 9, c((168, 146, 210)))
    p.outline(INK)
    return p


def algae_bloom(seed=16):
    p = Pix(34, 20)
    mask = organic_mask(34, 20, 17, 10, 15, 7, seed, 0.5)
    p.fill_noise(mask, [(132, 168, 94), (108, 144, 78), (82, 118, 62), (62, 96, 52)], seed=seed, scale=3)
    p.outline((70, 104, 60, 220))
    return p


def red_tide(seed=17):
    p = Pix(34, 20)
    mask = organic_mask(34, 20, 17, 10, 15, 6, seed, 0.45)
    p.fill_noise(mask, [(170, 100, 72), (140, 68, 52), (112, 48, 40), (86, 36, 30)], seed=seed, scale=3)
    p.outline((70, 32, 28, 220))
    return p


def raft(seed=18):
    p = Pix(30, 14)
    for i in range(6):
        p.rect(1 + i * 5, 4, 4 + i * 5, 12, c((150, 120, 78)))
    p.hline(1, 29, 4, c((184, 152, 104)))
    p.rect(7, 1, 23, 5, c((120, 96, 62)))
    p.outline(INK)
    return p


def buoy(seed=19):
    p = Pix(10, 16)
    p.ellipse(5, 11, 3.5, 4.5, c((196, 88, 68)))
    p.ellipse(5, 7, 2.2, 3.0, c((232, 196, 96)))
    p.px(5, 3, c((90, 92, 94)))
    p.outline(INK)
    return p


def boat(seed=20):
    p = Pix(40, 22)
    p.poly([(3, 10), (36, 10), (31, 20), (8, 20)], c((110, 84, 58)))
    p.poly([(5, 11), (34, 11), (30, 18), (9, 18)], c((146, 112, 76)))
    p.rect(17, 2, 18, 11, c((120, 96, 66)))
    p.poly([(18, 2), (29, 8), (18, 10)], c((226, 220, 198)))
    p.outline(INK)
    return p


# --------------------------------------------------------------- composite
def shadow(w=32, h=16):
    s = Pix(w, h)
    for y in range(h):
        for x in range(w):
            dx = (x - (w - 1) / 2) / ((w - 1) / 2)
            dy = (y - (h - 1) / 2) / ((h - 1) / 2)
            d = dx * dx + dy * dy
            a = max(0.0, 1.0 - d)
            s.px(x, y, (18, 16, 14, int(150 * a ** 1.2)))
    return s


# ---------------------------------------------------------------------- UI
def nine_slice(size=48, b=12, fill=(22, 27, 30, 255), edge=(96, 116, 112, 255)):
    p = Pix(size, size)
    p.rect(0, 0, size - 1, size - 1, c(edge))
    p.rect(1, 1, size - 2, size - 2, c((16, 20, 22, 255)))
    p.rect(2, 2, size - 3, size - 3, c(fill))
    for (x, y, sx, sy) in [(1, 1, 1, 1), (size - 2, 1, -1, 1),
                           (1, size - 2, 1, -1), (size - 2, size - 2, -1, -1)]:
        p.hline(x, x + sx * 3, y + sy * 2, c(UI_GOLD2))
        p.vline(x + sx * 2, y, y + sy * 3, c(UI_GOLD2))
    return p


def button(base, top, text_bar):
    w, h = 48, 20
    p = Pix(w, h)
    p.rect(0, 0, w - 1, h - 1, c(INK))
    p.rect(1, 1, w - 2, h - 2, c(base))
    p.hline(1, w - 2, 1, c(top))
    p.hline(1, w - 2, h - 2, c(INK2))
    p.hline(6, w - 7, h // 2, c(text_bar))
    return p


ICONS = {
    'search': [
        "................", ".....oooo.......", "....o....o......", "...o......o.....",
        "...o......o.....", "...o......o.....", "....o....o......", ".....oooo.......",
        "........oo......", ".........oo.....", "..........oo....", "...........oo...",
        "................", "................", "................", "................",
    ],
    'beaker': [
        "................", "....oooooo......", "....o....o......", "....o....o......",
        "....o....o......", "....o....o......", "...o......o.....", "...o.llll.o.....",
        "...o.llll.o.....", "..o..llll..o....", "..o..llll..o....", "..o........o....",
        "..oooooooooo....", "...oooooooo.....", "................", "................",
    ],
    'scale': [
        "................", ".......oo.......", "......o..o......", ".....o....o.....",
        "oooooooooooooooo", "..o..........o..", "..o..........o..", "...o........o...",
        "...o.o....o.o...", "...o..o..o..o...", "....oooooooo....", "................",
        "................", "................", "................", "................",
    ],
    'tool': [
        "................", ".........oo.....", "........o..o....", ".......o...o....",
        "......o...o.....", ".....o...o......", "....o...o.......", "...o...o........",
        "..o...o.........", "..o..o..........", "..o.o...........", "..oo............",
        "..o.............", "................", "................", "................",
    ],
    'check': [
        "................", "................", ".............oo.", "............oo..",
        "...........oo...", "..........oo....", "..oo.....oo.....", "...oo...oo......",
        "....oo.oo.......", ".....ooo........", "......o.........", "................",
        "................", "................", "................", "................",
    ],
    'cross': [
        "................", "................", "..oo........oo..", "...oo......oo...",
        "....oo....oo....", ".....oo..oo.....", "......oooo......", ".......oo.......",
        "......oooo......", ".....oo..oo.....", "....oo....oo....", "...oo......oo...",
        "..oo........oo..", "................", "................", "................",
    ],
    'star': [
        "................", ".......oo.......", ".......oo.......", "......o..o......",
        "......o..o......", "ooooo o..o ooooo", ".o...o....o...o.", "..o...o..o...o..",
        "...o..o..o..o...", "....o.o..o.o....", ".....oo..oo.....", "....o.o..o.o....",
        "...o..o..o..o...", "..o..o....o..o..", "..o.o......o.o..", "..oo........oo..",
    ],
    'arrow': [
        "................", ".......o........", ".......oo.......", ".......ooo......",
        "ooooooooooo.....", ".......ooo......", ".......oo.......", ".......o........",
        "................", "................", "................", "................",
        "................", "................", "................", "................",
    ],
    'lock': [
        "................", "......oooo......", ".....o....o.....", ".....o....o.....",
        "....oooooooo....", "....o......o....", "....o..oo..o....", "....o..oo..o....",
        "....o......o....", "....oooooooo....", "................", "................",
        "................", "................", "................", "................",
    ],
    'book': [
        "................", "..oooo..oooo....", ".oo..oooo..oo...", "oo....oo....oo..",
        "o.....oo.....o..", "o.....oo.....o..", "o.....oo.....o..", "o.....oo.....o..",
        "o.....oo.....o..", "o.....oo.....o..", "oo....oo....oo..", ".ooo.oooo.ooo...",
        "..oooooooooo....", "................", "................", "................",
    ],
}


def icon(name, color=UI_TEXT, accent=UI_GOLD):
    rows = ICONS[name]
    p = Pix(16, 16)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == 'o':
                p.px(x, y, c(accent))
            elif ch == 'l':
                p.px(x, y, c(UI_GOOD))
            elif ch == '#':
                p.px(x, y, c(color))
    return p


# ------------------------------------------------------------------- scenes
def sky_gradient(p, y0, y1, top, bottom, dither=True):
    h = y1 - y0
    for i in range(h):
        t = i / max(1, h - 1)
        p.hline(0, p.w - 1, y0 + i, c(lerp(top, bottom, t)))
    if dither:
        yy, xx = np.mgrid[y0:y1, 0:p.w]
        for y in range(y0, y1):
            edge = abs(((y - y0) / max(1, h - 1) * 5) % 1 - 0.5)
            if edge > 0.40:
                for x in range(p.w):
                    if BAYER4[y % 4, x % 4] > 0.5:
                        src = p.get(x, y)
                        dst = p.get(x, min(p.h - 1, y + 1))
                        p.px(x, y, lerp(src[:3], dst[:3], 0.6))


def mountain_band(p, y, height, colors, seed, freq=3.2, jag=0.35):
    rng = np.random.default_rng(seed)
    f = fbm(p.w, 8, seed, base=freq, octaves=3)[3]
    xs = np.arange(p.w)
    prof = y - f * height * (1 - jag) - jag * height * (0.5 + 0.5 * np.sin(xs * 0.17 + rng.uniform(0, 6)))
    for x in xs:
        top = int(max(0, min(p.h - 1, prof[x])))
        p.rect(x, top, x, y, c(colors[1]))
        p.rect(x, top, x, top + 2, c(colors[0]))
        p.rect(x, y - 3, x, y, c(colors[2]))


def ground_band(p, y, colors, seed, freq=5.0):
    f = fbm(p.w, 16, seed, base=freq, octaves=3)[8]
    for x in range(p.w):
        top = int(y + (f[x] - .5) * 3)
        p.rect(x, top, x, p.h - 1, c(colors[1]))
    p.hline(0, p.w - 1, y, c(colors[0]))


def scene_thumb(kind='desert', w=160, h=90):
    """Generic landscape thumbnail with sky, mountain band and ground band."""
    p = Pix(w, h)
    if kind == 'desert':
        sky_gradient(p, 0, int(h * .5), (176, 206, 214), (238, 222, 186))
        mountain_band(p, int(h * .52), int(h * .18), [(210, 184, 140), (188, 160, 118), (162, 134, 96)], 5)
        p.rect(0, int(h * .5), w - 1, h - 1, c(SAND[1]))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(yy >= int(h * .5), SAND, 7, 5)
        p.hline(0, w - 1, int(h * .88), c((108, 92, 72)))
        p.hline(0, w - 1, int(h * .88) + 1, c((140, 122, 96)))
        p.blit(shrub(GREEN, 101, 24), 24, 74)
        p.blit(shrub(GREEN, 102, 22), 96, 70)
        p.blit(cloud(40, 16, 3), 100, 14)
    elif kind == 'saline':
        sky_gradient(p, 0, int(h * .46), (188, 206, 206), (244, 226, 190))
        p.rect(0, int(h * .44), w - 1, h - 1, c((206, 196, 168)))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(yy >= int(h * .44), [(226, 222, 202), (208, 204, 184), (188, 184, 166), (166, 162, 148)], 9, 6)
        for i, y in enumerate(range(int(h * .5), h, 8)):
            p.hline(8, w - 9, y, c((150, 146, 128)))
            p.rect(8, y + 1, w - 9, y + 6, c((236, 234, 220)) if i % 2 == 0 else c((214, 212, 198)))
        p.rect(w - 24, int(h * .5), w - 18, h - 1, c((96, 122, 132)))
        p.rect(w - 23, int(h * .5), w - 19, h - 1, c((128, 158, 166)))
        p.blit(house(), 88, 52)
    elif kind == 'river':
        sky_gradient(p, 0, int(h * .42), (170, 200, 216), (232, 226, 198))
        mountain_band(p, int(h * .46), int(h * .16), [(176, 190, 176), (148, 164, 152), (120, 138, 128)], 15)
        p.rect(0, int(h * .44), w - 1, h - 1, c((132, 148, 104)))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(yy >= int(h * .44), [(150, 160, 108), (128, 140, 96), (108, 120, 84), (88, 100, 74)], 17, 5)
        p.poly([(0, int(h * .78)), (w, int(h * .62)), (w, int(h * .84)), (0, h - 1)], c((96, 140, 160)))
        p.blit(pipe(), 40, h - 26)
    elif kind == 'lake':
        sky_gradient(p, 0, int(h * .36), (162, 196, 210), (238, 230, 200))
        mountain_band(p, int(h * .38), int(h * .10), [(178, 192, 178), (150, 166, 152), (122, 140, 128)], 23)
        p.rect(0, int(h * .40), w - 1, int(h * .50), c((144, 158, 112)))
        p.rect(0, int(h * .50), w - 1, h - 1, c((96, 142, 150)))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(yy >= int(h * .50), [(118, 164, 168), (94, 142, 150), (74, 120, 132), (58, 100, 114)], 27, 4)
        p.blit(algae_bloom(16), 18, 62)
        p.blit(boat(), 92, 64)
    elif kind == 'sea':
        sky_gradient(p, 0, int(h * .40), (132, 178, 212), (232, 226, 198))
        mountain_band(p, int(h * .44), int(h * .08), [(178, 192, 186), (150, 166, 158), (122, 140, 132)], 31)
        p.rect(0, int(h * .46), w - 1, h - 1, c((78, 138, 158)))
        yy, xx = np.mgrid[0:h, 0:w]
        p.fill_noise(yy >= int(h * .46), [(118, 176, 190), (90, 148, 168), (66, 120, 144), (48, 96, 122)], 33, 4)
        p.blit(boat(), 100, 58)
        p.blit(buoy(), 46, 66)
        p.blit(raft(), 20, 68)
    else:
        raise ValueError('unknown scene kind: %s' % kind)
    return p
