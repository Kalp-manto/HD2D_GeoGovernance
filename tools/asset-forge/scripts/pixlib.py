"""像素位图绘制基础库（Pillow 逐像素，非矢量）。

所有素材最终以 PNG 位图输出，尺寸即实际像素尺寸，游戏内用 nearest 放大。
"""
from __future__ import annotations

import math
import os
import numpy as np
from PIL import Image, ImageDraw

# ---------------------------------------------------------------- 调色板
INK = (26, 22, 20, 255)
INK2 = (44, 36, 30, 255)

SAND = [(238, 214, 160), (226, 197, 136), (205, 173, 112), (178, 144, 90), (146, 114, 70)]
OCHRE = [(220, 170, 96), (193, 141, 74), (160, 112, 58), (122, 84, 44)]
ASH = [(180, 176, 166), (150, 146, 138), (118, 114, 108), (88, 84, 80)]
GREEN = [(150, 178, 96), (118, 152, 76), (88, 124, 60), (62, 96, 52), (44, 72, 44)]
DARKGREEN = [(96, 122, 74), (70, 96, 60), (50, 74, 48), (34, 54, 38)]
REDSOIL = [(186, 116, 82), (158, 92, 64), (128, 72, 50), (98, 54, 38)]
WHITE = [(250, 248, 240), (232, 228, 214), (206, 202, 190)]
BLUE = [(152, 200, 214), (108, 166, 190), (72, 128, 158), (46, 92, 122)]
DEEPBLUE = [(58, 82, 112), (40, 58, 84), (28, 40, 62)]
WARM = [(246, 196, 118), (232, 162, 86), (200, 124, 62)]
UI_GOLD = (232, 190, 104, 255)
UI_GOLD2 = (186, 140, 66, 255)
UI_PAPER = (34, 40, 42, 255)
UI_PANEL = (22, 27, 30, 255)
UI_LINE = (96, 116, 112, 255)
UI_TEXT = (228, 232, 222, 255)
UI_BAD = (206, 96, 80, 255)
UI_GOOD = (128, 190, 122, 255)


def c(t, a=255):
    """把 (r,g,b) 或 16 进制转 RGBA。"""
    if isinstance(t, str):
        t = t.lstrip('#')
        t = tuple(int(t[i:i + 2], 16) for i in (0, 2, 4))
    if len(t) == 4:
        return t
    return (t[0], t[1], t[2], a)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


BAYER4 = np.array([
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
], dtype=np.float32) / 16.0


class Pix:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.buf = np.zeros((h, w, 4), dtype=np.uint8)
        self.buf[:, :] = np.array(bg, dtype=np.uint8)

    # ---------------------------------------------------- 基础笔触
    def px(self, x, y, col):
        x, y = int(round(x)), int(round(y))
        if len(col) == 3:
            col = (col[0], col[1], col[2], 255)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.buf[y, x] = np.array(col, dtype=np.uint8)

    def get(self, x, y):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            return tuple(int(v) for v in self.buf[y, x])
        return (0, 0, 0, 0)

    def rect(self, x0, y0, x1, y1, col):
        x0, x1 = int(round(min(x0, x1))), int(round(max(x0, x1)))
        y0, y1 = int(round(min(y0, y1))), int(round(max(y0, y1)))
        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(self.w - 1, x1), min(self.h - 1, y1)
        if x1 < x0 or y1 < y0:
            return
        self.buf[y0:y1 + 1, x0:x1 + 1] = np.array(col, dtype=np.uint8)

    def hline(self, x0, x1, y, col):
        self.rect(x0, y, x1, y, col)

    def vline(self, x, y0, y1, col):
        self.rect(x, y0, x, y1, col)

    def line(self, x0, y0, x1, y1, col):
        x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
        dx, dy = abs(x1 - x0), abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx - dy
        while True:
            self.px(x0, y0, col)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 > -dy:
                err -= dy
                x0 += sx
            if e2 < dx:
                err += dx
                y0 += sy

    def ellipse(self, cx, cy, rx, ry, col):
        if rx <= 0 or ry <= 0:
            return
        for y in range(int(cy - ry), int(cy + ry) + 1):
            for x in range(int(cx - rx), int(cx + rx) + 1):
                nx = (x - cx) / max(rx, 0.001)
                ny = (y - cy) / max(ry, 0.001)
                if nx * nx + ny * ny <= 1.0:
                    self.px(x, y, col)

    def ellipse_outline(self, cx, cy, rx, ry, col):
        steps = max(12, int((rx + ry) * 4))
        for i in range(steps):
            a = i / steps * math.tau
            self.px(cx + math.cos(a) * rx, cy + math.sin(a) * ry, col)

    def poly(self, pts, col):
        m = np.zeros((self.h, self.w), dtype=np.uint8)
        im = Image.fromarray(m, 'L')
        ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=255)
        mask = np.array(im) > 0
        self.buf[mask] = np.array(col, dtype=np.uint8)

    # ---------------------------------------------------- 材质填充
    def fill_noise(self, mask, colors, seed=0, scale=1.0, octaves=3, dither=True):
        """在布尔掩码内用分形噪声 + 有序抖动填充调色板。"""
        rng = np.random.default_rng(seed)
        field = np.zeros((self.h, self.w), dtype=np.float32)
        amp, f = 1.0, max(1.0, scale)
        for _ in range(octaves):
            field += amp * value_noise(self.w, self.h, f, rng)
            amp *= 0.5
            f *= 2.0
        field = (field - field.min()) / max(1e-6, field.max() - field.min())
        if dither:
            yy, xx = np.mgrid[0:self.h, 0:self.w]
            field = np.clip(field * 0.92 + BAYER4[yy % 4, xx % 4] * 0.08, 0, 0.9999)
        idx = (field * len(colors)).astype(int)
        idx = np.clip(idx, 0, len(colors) - 1)
        arr = np.array([c(x) for x in colors], dtype=np.uint8)
        target = arr[idx]
        self.buf[mask] = target[mask]

    def shade_region(self, mask, base, light, dark, lx=-0.6, ly=-0.8):
        """按到光源方向的投影做简单明暗（左上加亮，右下压暗）。"""
        ys, xs = np.nonzero(mask)
        if len(xs) == 0:
            return
        cx, cy = xs.mean(), ys.mean()
        proj = (xs - cx) * lx + (ys - cy) * ly
        lo, hi = proj.min(), proj.max()
        t = (proj - lo) / max(1e-6, hi - lo)
        for x, y, tt in zip(xs, ys, t):
            col = lerp(light, dark, tt) if tt < 0.5 else base
            self.buf[y, x] = np.array(c(col), dtype=np.uint8)

    # ---------------------------------------------------- 轮廓与合成
    def alpha_mask(self):
        return self.buf[:, :, 3] > 8

    def outline(self, col=INK, only_opaque=False):
        m = self.alpha_mask()
        grown = np.zeros_like(m)
        grown[1:, :] |= m[:-1, :]
        grown[:-1, :] |= m[1:, :]
        grown[:, 1:] |= m[:, :-1]
        grown[:, :-1] |= m[:, 1:]
        ring = grown & ~m
        self.buf[ring] = np.array(col, dtype=np.uint8)

    def blit(self, other: "Pix", x, y):
        x, y = int(x), int(y)
        h, w = other.h, other.w
        sx0, sy0 = max(0, -x), max(0, -y)
        dx0, dy0 = max(0, x), max(0, y)
        cw = min(w - sx0, self.w - dx0)
        ch = min(h - sy0, self.h - dy0)
        if cw <= 0 or ch <= 0:
            return
        src = other.buf[sy0:sy0 + ch, sx0:sx0 + cw].astype(np.float32)
        dst = self.buf[dy0:dy0 + ch, dx0:dx0 + cw].astype(np.float32)
        a = src[:, :, 3:4] / 255.0
        out = src[:, :, :3] * a + dst[:, :, :3] * (1 - a)
        out_a = np.maximum(dst[:, :, 3], src[:, :, 3])
        self.buf[dy0:dy0 + ch, dx0:dx0 + cw, :3] = np.clip(out, 0, 255).astype(np.uint8)
        self.buf[dy0:dy0 + ch, dx0:dx0 + cw, 3] = out_a

    def flip(self):
        self.buf = self.buf[:, ::-1, :].copy()

    def scaled(self, k):
        return self.buf.repeat(k, axis=0).repeat(k, axis=1)

    def save(self, path, scale=1):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        arr = self.scaled(scale) if scale > 1 else self.buf
        Image.fromarray(arr, 'RGBA').save(path)
        return path


# ---------------------------------------------------------------- 噪声工具
def value_noise(w, h, freq, rng, wrap=True):
    fx = max(2, int(round(freq)))
    fy = max(2, int(round(freq * h / max(w, 1))))
    g = rng.random((fy, fx))
    ys = np.arange(h) * fy / h
    xs = np.arange(w) * fx / w
    y0 = np.floor(ys).astype(int) % fy
    y1 = (y0 + 1) % fy if wrap else np.clip(y0 + 1, 0, fy - 1)
    x0 = np.floor(xs).astype(int) % fx
    x1 = (x0 + 1) % fx if wrap else np.clip(x0 + 1, 0, fx - 1)
    sy = (ys - np.floor(ys))[:, None]
    sx = (xs - np.floor(xs))[None, :]
    sy = sy * sy * (3 - 2 * sy)
    sx = sx * sx * (3 - 2 * sx)
    a = g[np.ix_(y0, x0)]
    b = g[np.ix_(y0, x1)]
    cc = g[np.ix_(y1, x0)]
    d = g[np.ix_(y1, x1)]
    return (a * (1 - sx) + b * sx) * (1 - sy) + (cc * (1 - sx) + d * sx) * sy


def fbm(w, h, seed, base=4, octaves=4, persist=0.5):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    amp, f = 1.0, float(base)
    total = 0.0
    for _ in range(octaves):
        out += amp * value_noise(w, h, f, rng)
        total += amp
        amp *= persist
        f *= 2
    out /= max(total, 1e-6)
    out -= out.min()
    out /= max(1e-6, out.max())
    return out


def quantize(field, colors, dither=True):
    h, w = field.shape
    f = field.copy()
    if dither:
        yy, xx = np.mgrid[0:h, 0:w]
        f = np.clip(f * 0.94 + BAYER4[yy % 4, xx % 4] * 0.06, 0, 0.9999)
    idx = np.clip((f * len(colors)).astype(int), 0, len(colors) - 1)
    arr = np.array([c(x) for x in colors], dtype=np.uint8)
    return arr[idx]
