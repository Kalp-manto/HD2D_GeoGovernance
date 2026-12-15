"""生成全部像素位图素材（PNG），输出到 public/art。

运行： python tools/gen_art.py
"""
from __future__ import annotations

import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from pixlib import (  # noqa: E402
    Pix, c, lerp, fbm, quantize, BAYER4, INK, INK2, SAND, OCHRE, ASH, GREEN,
    DARKGREEN, REDSOIL, WHITE, BLUE, DEEPBLUE, WARM, UI_GOLD, UI_GOLD2,
    UI_PANEL, UI_LINE, UI_TEXT, UI_BAD, UI_GOOD,
)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'public', 'art')
GEN = sorted([])


def out(*parts):
    p = os.path.join(OUT, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    return p


# ============================================================ 地表可平铺贴图
def make_texture(name, colors, seed, base_freq=6, ripple=None, cracks=0, specks=0):
    w = h = 64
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
    p.save(out('tex', name + '.png'))


def build_textures():
    make_texture('sand', [(234, 212, 168), (223, 199, 152), (210, 186, 138), (196, 171, 124)],
                 11, 5, ripple=(0.20, 11, 0.18), specks=36)
    make_texture('sand_ripple', [(228, 205, 160), (214, 190, 144), (200, 176, 130)], 12, 4,
                 ripple=(0.42, 7, 0.10), specks=30)
    make_texture('soil', [(150, 118, 88), (128, 98, 72), (104, 78, 58), (82, 60, 44)], 21, 6, specks=80)
    make_texture('redsoil', REDSOIL, 22, 6, specks=110)
    make_texture('rock', ASH, 31, 5, cracks=16, specks=120)
    make_texture('karst', [(206, 204, 192), (184, 182, 170), (158, 158, 148), (128, 130, 124)], 32, 5, cracks=22)
    make_texture('salt', [(252, 250, 244), (238, 236, 228), (222, 220, 210), (204, 202, 194)], 41, 7, cracks=10, specks=70)
    make_texture('water', [(126, 178, 196), (100, 152, 178), (78, 126, 156), (58, 100, 132)], 51, 3,
                 ripple=(0.28, 7, -0.3), specks=40)
    make_texture('crop', [(122, 146, 72), (100, 126, 60), (80, 104, 52), (60, 82, 44)], 61, 4,
                 ripple=(0.5, 5, 0.6))
    make_texture('grass', DARKGREEN, 62, 5, specks=140)
    make_texture('concrete', [(164, 162, 154), (146, 144, 136), (126, 124, 118), (104, 102, 98)], 71, 6, specks=60)
    make_texture('gravel', [(150, 142, 128), (128, 120, 108), (106, 100, 90), (84, 80, 74)], 81, 7, specks=200)
    make_texture('algae', [(132, 168, 94), (104, 140, 74), (78, 116, 60), (58, 92, 50)], 91, 4,
                 ripple=(0.32, 6, 0.4), specks=70)
    make_texture('redtide', [(170, 100, 72), (140, 68, 52), (112, 48, 40), (86, 36, 30)], 92, 4,
                 ripple=(0.34, 5, -0.2), specks=60)


# ============================================================ 精灵基元
def organic_mask(w, h, cx, cy, rx, ry, seed, rough=0.28):
    yy, xx = np.mgrid[0:h, 0:w]
    d = ((xx - cx) / max(rx, .1)) ** 2 + ((yy - cy) / max(ry, .1)) ** 2
    n = fbm(w, h, seed, base=3, octaves=3)
    return d < (1.0 + (n - 0.5) * rough * 2.0)


def blob(colors, w, h, cx, cy, rx, ry, seed, rough=0.28, light=(0, 0)):
    p = Pix(w, h)
    mask = organic_mask(w, h, cx, cy, rx, ry, seed, rough)
    p.fill_noise(mask, colors, seed=seed, scale=max(2.0, rx))
    # 顶部提亮 / 底部压暗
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


def make_shrub(cols, seed, size=32, flowers=None, seed_head=True):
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


def make_grass(seed, cols=GREEN):
    p = Pix(16, 12)
    rng = np.random.default_rng(seed)
    for i in range(7):
        x = 2 + i * 1.8 + rng.uniform(-.6, .6)
        hgt = rng.uniform(5, 10)
        p.line(x, 11, x + rng.uniform(-2.5, 2.5), 11 - hgt, c(cols[1 + (i % 2)]))
    p.outline(INK)
    return p


def make_rock(cols, seed, w=26, h=18):
    """碎石块：分面明暗 + 裂缝，近景可辨认。"""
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
    # 两条岩体裂缝
    p.line(w * 0.34, h * 0.45, w * 0.4, h * 0.9, c(cols[-1]))
    p.line(w * 0.62, h * 0.36, w * 0.58, h * 0.72, c(cols[-2]))
    p.outline(INK)
    return p


def make_stone_pile(seed=107):
    """石堆：一块块码起来的片石，带受光面与投影面。"""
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
    # 底部落地阴影
    p.hline(6, 35, 24, c((96, 92, 84)))
    p.outline(INK)
    return p


def make_sheep(seed=1):
    p = Pix(24, 18)
    p.ellipse(12, 9, 7, 5, c(WHITE[1]))
    p.ellipse(11, 7, 5, 3, c(WHITE[0]))
    p.rect(18, 6, 21, 9, c(WHITE[2]))
    p.px(20, 7, c(INK))
    for x in (7, 10, 14, 17):
        p.vline(x, 13, 17, c(INK2))
    p.outline(INK)
    return p


def make_goat(seed=2):
    p = Pix(22, 17)
    p.ellipse(11, 9, 6, 4, c((154, 132, 104)))
    p.ellipse(10, 7, 4, 2, c((178, 158, 128)))
    p.poly([(16, 5), (20, 3), (21, 7), (17, 8)], c((140, 118, 92)))
    p.px(19, 5, c(INK))
    for x in (7, 9, 13, 15):
        p.vline(x, 12, 16, c(INK2))
    p.outline(INK)
    return p


def make_camel(seed=3):
    p = Pix(38, 28)
    p.ellipse(18, 15, 9, 5, c(OCHRE[1]))
    p.ellipse(17, 10, 5, 4, c(OCHRE[0]))
    p.ellipse(29, 8, 3, 4, c(OCHRE[0]))
    p.line(27, 12, 26, 20, c(OCHRE[2]))
    p.ellipse(29, 5, 2, 2, c(OCHRE[1]))
    for x in (11, 15, 21, 25):
        p.vline(x, 19, 26, c(OCHRE[3]))
    p.outline(INK)
    return p


def make_deadtree(seed=4):
    p = Pix(30, 36)
    p.line(15, 34, 15, 12, c((120, 100, 82)))
    p.line(15, 22, 6, 12, c((120, 100, 82)))
    p.line(15, 18, 24, 8, c((138, 116, 96)))
    p.line(9, 15, 4, 8, c((138, 116, 96)))
    p.line(20, 13, 25, 5, c((138, 116, 96)))
    p.line(15, 12, 15, 6, c((138, 116, 96)))
    p.outline(INK)
    return p


def make_signpost(seed=5):
    """木牌：带木纹立柱 + 铁钉 + 双行刻字（抽象笔画）。"""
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


def make_tree(cols, seed, w=26, h=46):
    p = Pix(w, h)
    p.rect(w // 2 - 1, h - 12, w // 2, h - 2, c((104, 82, 60)))
    for i, (y, r) in enumerate([(30, 8), (22, 7), (14, 6), (7, 4.5)]):
        b = blob(cols, w, h, w / 2 + (i % 2) * 1.2 - .6, y, r, r * 0.95, seed + i, 0.35)
        p.blit(b, 0, 0)
    p.outline(INK)
    return p


def make_house(seed=6):
    """石板房：石砌台基、抹面墙、双坡瓦顶、门、两扇窗、烟囱。"""
    p = Pix(56, 46)
    # 台基
    p.rect(7, 38, 48, 45, c((150, 144, 132)))
    p.hline(7, 48, 38, c((178, 172, 158)))
    for x in range(9, 48, 7):
        p.vline(x, 39, 44, c((120, 114, 104)))
    p.hline(7, 48, 45, c((104, 98, 90)))
    # 墙体：正面亮、右侧暗
    p.rect(10, 20, 45, 39, c((226, 214, 190)))
    p.rect(38, 20, 45, 39, c((196, 184, 160)))
    p.hline(10, 45, 20, c((240, 230, 208)))
    p.vline(37, 20, 38, c((210, 198, 174)))
    # 墙脚石砌带
    for y in (35, 38):
        p.hline(10, 45, y, c((182, 172, 154)))
    for x in range(13, 44, 6):
        p.vline(x, 35, 37, c((160, 150, 134)))
    # 山墙
    p.poly([(10, 21), (27, 9), (45, 21)], c((216, 204, 180)))
    p.poly([(37, 21), (45, 21), (27, 9)], c((188, 176, 152)))
    # 双坡瓦顶（带出檐与瓦垄）
    p.poly([(4, 22), (27, 4), (52, 22)], c((112, 68, 54)))
    p.poly([(6, 21), (27, 7), (50, 21)], c((152, 96, 74)))
    p.poly([(6, 21), (27, 7), (28, 9), (8, 21)], c((176, 118, 92)))
    for i in range(6):
        t = i / 6
        p.line(7 + t * 19, 21 - t * 12, 8 + t * 19, 20 - t * 12, c((128, 80, 60)))
        p.line(49 - t * 19, 21 - t * 12, 48 - t * 19, 20 - t * 12, c((128, 80, 60)))
    p.hline(6, 50, 22, c((92, 56, 44)))
    p.line(27, 4, 27, 8, c((196, 140, 112)))
    # 烟囱
    p.rect(39, 2, 43, 12, c((158, 150, 138)))
    p.rect(38, 1, 44, 3, c((120, 114, 104)))
    p.rect(40, 6, 42, 11, c((134, 128, 118)))
    # 门：门框 + 门板 + 石阶
    p.rect(23, 26, 32, 39, c((132, 104, 76)))
    p.rect(24, 27, 31, 38, c((104, 78, 54)))
    p.vline(27, 28, 37, c((88, 64, 44)))
    p.vline(28, 28, 37, c((120, 92, 66)))
    p.px(30, 33, c((196, 168, 104)))
    p.rect(22, 39, 33, 40, c((186, 178, 162)))
    # 两扇窗：窗框 + 玻璃 + 窗台
    for wx in (13, 35):
        p.rect(wx, 25, wx + 8, 33, c((228, 220, 202)))
        p.rect(wx + 1, 26, wx + 7, 32, c((122, 156, 172)))
        p.px(wx + 2, 27, c((176, 204, 214)))
        p.px(wx + 3, 27, c((176, 204, 214)))
        p.vline(wx + 4, 26, 32, c((96, 124, 138)))
        p.hline(wx + 1, wx + 7, 29, c((96, 124, 138)))
        p.hline(wx - 1, wx + 9, 33, c((198, 190, 172)))
    p.outline(INK)
    return p


def make_factory(seed=7):
    p = Pix(56, 48)
    p.rect(4, 24, 40, 46, c((176, 172, 164)))
    p.rect(4, 24, 40, 26, c((198, 194, 186)))
    p.rect(44, 6, 52, 46, c((150, 146, 140)))
    p.rect(44, 6, 52, 9, c((112, 110, 106)))
    for x in range(8, 38, 7):
        p.rect(x, 30, x + 3, 34, c((88, 104, 112)))
    p.outline(INK)
    return p


def make_fence(seed=8):
    """铁丝围栏：木桩 + 两道略有下垂的铁丝 + 固定钉。"""
    p = Pix(40, 22)
    for x, top in ((3, 2), (19, 1), (35, 2)):
        p.rect(x, top + 2, x + 2, 21, c((132, 112, 86)))
        p.vline(x, top + 2, 20, c((158, 136, 106)))
        p.rect(x - 1, top, x + 3, top + 2, c((112, 92, 70)))
        p.rect(x, 20, x + 2, 21, c((92, 76, 58)))
    for y, sag in ((7, 2), (13, 2)):
        for x in range(3, 36):
            t = abs(x - 19) / 16.0
            yy = y + (1 - t * t) * sag * 0.6
            p.px(x, yy, c((178, 180, 176)))
            p.px(x, yy + 1, c((132, 134, 130)))
        for x in (5, 19, 34):
            p.px(x, y, c((104, 106, 104)))
    p.outline(INK)
    return p


def make_reed(seed=9):
    p = Pix(22, 32)
    rng = np.random.default_rng(seed)
    for i in range(6):
        x = 4 + i * 2.6
        p.line(x, 31, x + rng.uniform(-3, 3), 31 - rng.uniform(12, 26), c(GREEN[1]))
        p.rect(x - .5, 8 + rng.uniform(0, 6), x + .5, 12, c((126, 112, 70)))
    p.outline(INK)
    return p


def make_cloud(w=54, h=20, seed=10):
    p = Pix(w, h)
    for cx, cy, rx, ry in [(16, 12, 11, 6), (29, 9, 12, 7), (41, 13, 9, 5)]:
        b = blob([(252, 252, 250), (238, 240, 238), (216, 222, 224)], w, h, cx, cy, rx, ry, seed + cx, 0.3)
        p.blit(b, 0, 0)
    return p


def make_bird(seed=11):
    p = Pix(12, 7)
    p.line(1, 4, 5, 1, c(INK2))
    p.line(5, 1, 7, 4, c(INK2))
    p.line(7, 4, 10, 2, c(INK2))
    return p


def make_pump(seed=12):
    p = Pix(28, 32)
    p.rect(4, 12, 22, 30, c((176, 170, 156)))
    p.rect(4, 12, 22, 14, c((198, 192, 178)))
    p.rect(9, 18, 17, 27, c((96, 92, 86)))
    p.rect(23, 4, 25, 14, c((130, 126, 118)))
    p.outline(INK)
    return p


def make_pipe(seed=13):
    p = Pix(26, 22)
    p.rect(2, 8, 20, 16, c((126, 120, 110)))
    p.rect(2, 8, 20, 10, c((150, 144, 134)))
    p.ellipse(21, 12, 4, 4, c((104, 98, 90)))
    p.ellipse(21, 12, 2, 2, c((70, 66, 60)))
    p.outline(INK)
    return p


def make_karst_rock(seed=14):
    """石芽：碳酸盐岩露头，带溶蚀沟槽、层理与苔痕。"""
    w, h = 48, 34
    p = Pix(w, h)
    mask = organic_mask(w, h, 24, 22, 21, 13, seed, 0.46)
    p.fill_noise(mask, [(214, 212, 200), (192, 190, 178), (166, 166, 156), (134, 136, 130)], seed, 4)
    ys, xs = np.nonzero(mask)
    if len(xs):
        top, bot = ys.min(), ys.max()
        span = max(1, bot - top)
        for x, y in zip(xs, ys):
            t = (y - top) / span
            if t < 0.2:
                p.buf[y, x] = np.array(c((232, 230, 218)), dtype=np.uint8)
            elif t > 0.8:
                p.buf[y, x] = np.array(c((112, 114, 108)), dtype=np.uint8)
    # 溶蚀沟槽（纵深向下的暗槽）
    for gx, gy0, gy1 in ((15, 10, 30), (23, 8, 31), (31, 11, 29), (37, 14, 27)):
        p.line(gx, gy0, gx + 1, gy1, c((118, 120, 114)))
        p.line(gx + 1, gy0 + 1, gx + 2, gy1, c((150, 152, 144)))
    # 层理
    p.line(10, 18, 38, 16, c((170, 170, 160)))
    p.line(12, 24, 36, 22, c((160, 160, 150)))
    # 苔痕
    rng = np.random.default_rng(seed + 5)
    for _ in range(10):
        x = int(rng.uniform(12, 36))
        y = int(rng.uniform(22, 30))
        if mask[min(h - 1, y), min(w - 1, x)]:
            p.px(x, y, c((110, 130, 96)))
    p.outline(INK)
    return p


def make_hyacinth(seed=15):
    p = Pix(22, 14)
    for i, x in enumerate((5, 11, 17)):
        p.ellipse(x, 8, 4, 3, c(GREEN[2]))
        p.px(x, 5, c((150, 170, 210)))
    p.outline(INK)
    return p


def make_algae_bloom(seed=16):
    """水面蓝藻斑：几团叠在一起，边缘碎、中间厚，带气泡亮点。"""
    p = Pix(54, 26)
    for i, (cx, cy, rx, ry) in enumerate([(14, 15, 12, 8), (28, 12, 13, 8), (41, 16, 9, 6)]):
        b = blob([(132, 168, 94), (104, 140, 74), (78, 116, 60), (58, 92, 50)],
                 54, 26, cx, cy, rx, ry, seed + i, 0.52)
        p.blit(b, 0, 0)
    rng = np.random.default_rng(seed)
    for _ in range(34):
        x, y = int(rng.uniform(4, 50)), int(rng.uniform(4, 22))
        if p.buf[y, x, 3] > 50:
            p.px(x, y, c((166, 198, 120)) if rng.random() < .55 else c((62, 98, 52)))
    return p


def make_red_tide(seed=17):
    """海面赤潮带：暗红褐色条斑，边缘发黄，像一层漂着的锈水。"""
    p = Pix(58, 24)
    for i, (cx, cy, rx, ry) in enumerate([(16, 12, 13, 6), (33, 10, 15, 6), (48, 15, 9, 5)]):
        b = blob([(170, 96, 68), (140, 66, 50), (108, 48, 38), (82, 36, 30)],
                 58, 24, cx, cy, rx, ry, seed + i, 0.55)
        p.blit(b, 0, 0)
    rng = np.random.default_rng(seed)
    for _ in range(26):
        x, y = int(rng.uniform(4, 54)), int(rng.uniform(4, 20))
        if p.buf[y, x, 3] > 50:
            p.px(x, y, c((196, 150, 86)) if rng.random() < .4 else c((72, 30, 26)))
    return p


def make_raft(seed=18):
    """养殖筏架：竹竿框 + 白色浮桶 + 挂网。"""
    p = Pix(46, 20)
    wood = c((176, 146, 96))
    wood2 = c((130, 102, 64))
    for x in (4, 15, 26, 36):
        p.rect(x, 13, x + 6, 17, c((224, 220, 206)))
        p.hline(x, x + 6, 17, c((164, 162, 150)))
    p.rect(2, 9, 43, 12, wood)
    for x in range(4, 43, 4):
        p.vline(x, 9, 12, wood2)
    for x in (3, 18, 33, 42):
        p.vline(x, 1, 9, c((150, 122, 78)))
    p.hline(3, 42, 2, c((198, 190, 158)))
    for x in range(5, 42, 4):
        p.line(x, 3, x + 1, 9, c((146, 168, 146, 150)))
    p.outline(INK)
    return p


def make_buoy(seed=19):
    """监测浮标：黄色浮体 + 立杆 + 太阳能板 + 顶灯。"""
    p = Pix(14, 22)
    p.ellipse(7, 15, 6, 4, c((224, 186, 72)))
    p.ellipse(7, 16, 5, 3, c((250, 214, 108)))
    p.rect(6, 3, 8, 14, c((170, 174, 170)))
    p.rect(3, 6, 11, 8, c((64, 90, 120)))
    p.rect(4, 7, 10, 7, c((96, 132, 162)))
    p.px(7, 1, c((250, 96, 72)))
    p.outline(INK)
    return p


def make_boat(seed=20):
    """小渔船：深色船壳、木质船舱、船头挂网。"""
    p = Pix(38, 18)
    hull = c((146, 92, 62))
    hull2 = c((112, 68, 46))
    p.poly([(3, 11), (35, 11), (31, 16), (7, 16)], hull)
    p.poly([(7, 12), (31, 12), (29, 15), (9, 15)], hull2)
    p.rect(14, 5, 24, 11, c((186, 156, 108)))
    p.rect(15, 6, 23, 8, c((96, 78, 56)))
    p.vline(13, 2, 11, c((120, 96, 64)))
    p.px(13, 1, c((226, 96, 72)))
    for i in range(4):
        p.line(30 + i, 2, 30 + i, 9, c((160, 168, 146, 140)))
    p.outline(INK)
    return p


def build_sprites():
    specs = {
        'shrub_hedysarum': make_shrub(GREEN, 101, 32, flowers=(226, 186, 120)),
        'shrub_dry': make_shrub(DARKGREEN, 102, 32),
        'shrub_dead': make_shrub([(150, 132, 108), (126, 108, 86), (98, 82, 64), (74, 60, 48)], 103, 32),
        'grass_tuft': make_grass(104),
        'grass_dry': make_grass(105, [(176, 158, 106), (152, 132, 84), (122, 104, 66)]),
        'rock_small': make_rock(ASH, 106, 26, 18),
        'stone_pile': make_stone_pile(107),
        'sheep': make_sheep(),
        'goat': make_goat(),
        'camel': make_camel(),
        'deadtree': make_deadtree(),
        'signpost': make_signpost(),
        'poplar': make_tree(GREEN, 108),
        'fruit_tree': make_tree([(190, 158, 92), (160, 130, 70), (126, 100, 54), (96, 76, 44)], 109),
        'house': make_house(),
        'factory': make_factory(),
        'fence': make_fence(),
        'reed': make_reed(),
        'cloud': make_cloud(),
        'bird': make_bird(),
        'pump': make_pump(),
        'pipe': make_pipe(),
        'karst_rock': make_karst_rock(),
        'hyacinth': make_hyacinth(),
        'algae_bloom': make_algae_bloom(),
        'red_tide': make_red_tide(),
        'raft': make_raft(),
        'buoy': make_buoy(),
        'boat': make_boat(),
        'tumbleweed': blob(OCHRE, 20, 20, 10, 10, 8, 8, 110, 0.5),
        'salt_crust': blob([(252, 250, 246), (236, 234, 228), (214, 212, 206)], 28, 16, 14, 10, 12, 6, 111, 0.5),
        'crop_patch': blob([(180, 172, 96), (152, 146, 76), (120, 116, 60)], 26, 14, 13, 8, 11, 5, 112, 0.45),
    }
    for name, p in specs.items():
        p.save(out('sprite', name + '.png'))


# ============================================================ UI 9-slice
def nine_slice(name, size=48, b=12, fill=(22, 27, 30, 255), edge=(96, 116, 112, 255), accent=None):
    p = Pix(size, size)
    p.rect(0, 0, size - 1, size - 1, c(edge))
    p.rect(1, 1, size - 2, size - 2, c((16, 20, 22, 255)))
    p.rect(2, 2, size - 3, size - 3, c(fill))
    # 四角装饰
    for (x, y, sx, sy) in [(1, 1, 1, 1), (size - 2, 1, -1, 1), (1, size - 2, 1, -1), (size - 2, size - 2, -1, -1)]:
        p.hline(x, x + sx * 3, y + sy * 2, c(UI_GOLD2))
        p.vline(x + sx * 2, y, y + sy * 3, c(UI_GOLD2))
    p.save(out('ui', name + '.png'))
    return p


def button(name, base, top, text_bar):
    w, h = 48, 20
    p = Pix(w, h)
    p.rect(0, 0, w - 1, h - 1, c(INK))
    p.rect(1, 1, w - 2, h - 2, c(base))
    p.hline(1, w - 2, 1, c(top))
    p.hline(1, w - 2, h - 2, c(INK2))
    p.hline(6, w - 7, h // 2, c(text_bar))
    p.save(out('ui', name + '.png'))


ICONS = {
    # 16x16 手绘图标，'#'=主色 '.'=透明 'o'=描边 'l'=高光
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
    # ---- 六种作业方式
    'op_trench': [
        "................", "..oooooooooo....", "..o........o....", "..o........o....",
        "..oooooooooo....", "..o........o....", "..o........o....", "..oooooooooo....",
        "..o........o....", "..o........o....", "..oooooooooo....", "................",
        "................", "................", "................", "................",
    ],
    'op_sample': [
        "................", ".....oooo.......", ".....o..o.......", ".....o..o.......",
        "....o....o......", "....o.ll.o......", "....o.ll.o......", "....o.ll.o......",
        "....o.ll.o......", "....o....o......", ".....oooo.......", "................",
        "................", "................", "................", "................",
    ],
    'op_instrument': [
        "................", "....oooooo......", "...o......o.....", "..o...o....o....",
        "..o....o...o....", "..o.....o..o....", "..o......o.o....", "...o......o.....",
        "....oooooo......", "......oo........", "......oo........", "................",
        "................", "................", "................", "................",
    ],
    'op_quadrat': [
        "................", "..oooooooooo....", "..o.o....o.o....", "..o.o....o.o....",
        "..o.o....o.o....", "..oooooooooo....", "..o.o....o.o....", "..o.o....o.o....",
        "..o.o....o.o....", "..oooooooooo....", "................", "................",
        "................", "................", "................", "................",
    ],
    'op_interview': [
        "................", "....oooo...oo...", "...o....o.o..o..", "...o....o.o..o..",
        "....oooo...oo...", "......o....o....", "....ooooooooo...", "....o.......o...",
        "....o.......o...", "....o.......o...", "....o.......o...", "................",
        "................", "................", "................", "................",
    ],
    'op_remote': [
        "................", ".......oo.......", "......o..o......", ".....o....o.....",
        "....oo....oo....", "...oooooooooo...", "....o......o....", "..o..o....o..o..",
        ".o....oooo....o.", "..o..........o..", "................", "................",
        "................", "................", "................", "................",
    ],
    'ledger': [
        "................", "..oooooooooo....", "..o........o....", "..o.oooooo.o....",
        "..o........o....", "..o.oooooo.o....", "..o........o....", "..o.oooooo.o....",
        "..o........o....", "..oooooooooo....", "................", "................",
        "................", "................", "................", "................",
    ],
}


def build_ui():
    nine_slice('panel', 48, 12)
    nine_slice('panel_light', 48, 12, fill=(32, 39, 42, 255), edge=(120, 138, 132, 255))
    nine_slice('panel_dark', 48, 12, fill=(14, 18, 20, 255), edge=(70, 84, 82, 255))
    button('btn', (52, 66, 68, 255), (86, 104, 104, 255), (40, 50, 52, 255))
    button('btn_hover', (74, 92, 92, 255), (118, 140, 136, 255), (58, 72, 72, 255))
    button('btn_active', (150, 116, 56, 255), (198, 160, 86, 255), (110, 84, 40, 255))

    for name, rows in ICONS.items():
        p = Pix(16, 16)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == 'o':
                    p.px(x, y, c(UI_GOLD))
                elif ch == 'l':
                    p.px(x, y, c(UI_GOOD))
                elif ch == '#':
                    p.px(x, y, c(UI_TEXT))
        p.save(out('ui', 'icon_' + name + '.png'))

    # 光标（十字准星）
    p = Pix(17, 17)
    p.hline(0, 6, 8, c(INK))
    p.hline(10, 16, 8, c(INK))
    p.vline(8, 0, 6, c(INK))
    p.vline(8, 10, 16, c(INK))
    p.hline(1, 5, 8, c(UI_GOLD))
    p.hline(11, 15, 8, c(UI_GOLD))
    p.vline(8, 1, 5, c(UI_GOLD))
    p.vline(8, 11, 15, c(UI_GOLD))
    p.px(8, 8, c(UI_TEXT))
    p.save(out('ui', 'cursor.png'))

    # 状态徽记
    for nm, col in (('dot_on', UI_GOLD), ('dot_off', (70, 78, 78, 255))):
        d = Pix(8, 8)
        d.rect(1, 1, 6, 6, c(INK))
        d.rect(2, 2, 5, 5, c(col))
        d.px(3, 3, c(UI_TEXT))
        d.save(out('ui', nm + '.png'))

    # 印章
    st = Pix(56, 26)
    st.rect(0, 0, 55, 25, (0, 0, 0, 0))
    for i in range(2):
        st.rect(i, i, 55 - i, 25 - i, c((176, 68, 54, 230)) if i == 0 else c((0, 0, 0, 0)))
    st.rect(1, 1, 54, 24, c((196, 84, 66, 210)))
    st.rect(3, 3, 52, 22, (0, 0, 0, 0))
    st.save(out('ui', 'stamp.png'))

    # 血条/进度条底
    bar = Pix(48, 10)
    bar.rect(0, 0, 47, 9, c(INK))
    bar.rect(1, 1, 46, 8, c((48, 58, 60, 255)))
    bar.save(out('ui', 'bar_bg.png'))


# ============================================================ 场景插画（缩略图 / 找不同）
def sky_gradient(p, y0, y1, top, bottom, dither=True):
    h = y1 - y0
    for i in range(h):
        t = i / max(1, h - 1)
        col = lerp(top, bottom, t)
        p.hline(0, p.w - 1, y0 + i, c(col))
    if dither:
        yy, xx = np.mgrid[y0:y1, 0:p.w]
        band = np.clip((yy - y0) / max(1, h - 1), 0, 1)
        # 在色带交界处加抖动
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
        top = int(prof[x])
        top = max(0, min(p.h - 1, top))
        p.rect(x, top, x, y, c(colors[1]))
        p.rect(x, top, x, top + 2, c(colors[0]))
        p.rect(x, y - 3, x, y, c(colors[2]))


def ground_band(p, y, colors, seed, freq=5.0):
    f = fbm(p.w, 16, seed, base=freq, octaves=3)[8]
    for x in range(p.w):
        top = int(y + (f[x] - .5) * 3)
        p.rect(x, top, x, p.h - 1, c(colors[1]))
    p.hline(0, p.w - 1, y, c(colors[0]))


def draw_scene(w=160, h=90, kind='desert', variant=None):
    p = Pix(w, h)
    if kind == 'desert':
        sky_gradient(p, 0, int(h * .5), (176, 206, 214), (238, 222, 186))
        mountain_band(p, int(h * .52), int(h * .18), [(210, 184, 140), (188, 160, 118), (162, 134, 96)], 5)
        p.rect(0, int(h * .5), w - 1, h - 1, c(SAND[1]))
        yy, xx = np.mgrid[0:h, 0:w]
        mask = yy >= int(h * .5)
        p.fill_noise(mask, SAND, 7, 5)
        # 沙丘脊线
        for i, (cx, cy, rr) in enumerate([(w * .2, h * .74, w * .30), (w * .68, h * .82, w * .34)]):
            for x in range(w):
                y = cy - math.sin((x - cx) / rr * math.pi) * rr * .22
                if 0 <= y < h:
                    p.px(x, y, c(SAND[0]))
                    p.px(x, y + 1, c(SAND[2]))
        # 铁路
        p.hline(0, w - 1, int(h * .88), c((108, 92, 72)))
        p.hline(0, w - 1, int(h * .88) + 1, c((140, 122, 96)))
        shrub = make_shrub(GREEN, 101, 24)
        for x, y in [(24, 74), (58, 80), (96, 70), (132, 84)]:
            p.blit(shrub, x, y)
        p.blit(make_sheep(), 70, 78)
        p.blit(make_cloud(40, 16, 3), 100, 14)
    elif kind == 'saline':
        sky_gradient(p, 0, int(h * .46), (188, 206, 206), (244, 226, 190))
        p.rect(0, int(h * .44), w - 1, h - 1, c((206, 196, 168)))
        yy, xx = np.mgrid[0:h, 0:w]
        mask = yy >= int(h * .44)
        p.fill_noise(mask, [(226, 222, 202), (208, 204, 184), (188, 184, 166), (166, 162, 148)], 9, 6)
        # 田块
        for i, y in enumerate(range(int(h * .5), h, 8)):
            p.hline(8, w - 9, y, c((150, 146, 128)))
            p.rect(8, y + 1, w - 9, y + 6, c((236, 234, 220)) if i % 2 == 0 else c((214, 212, 198)))
        # 排水沟
        p.rect(w - 24, int(h * .5), w - 18, h - 1, c((96, 122, 132)))
        p.rect(w - 23, int(h * .5), w - 19, h - 1, c((128, 158, 166)))
        p.blit(make_poplar_scaled(GREEN), 14, 48)
        p.blit(make_house(), 88, 52)
        p.blit(make_salt_patch(), 40, 76)
    elif kind == 'karst':
        p = draw_karst_scene(w, h, variant or {})
    elif kind == 'river':
        sky_gradient(p, 0, int(h * .42), (170, 200, 216), (232, 226, 198))
        mountain_band(p, int(h * .46), int(h * .16), [(176, 190, 176), (148, 164, 152), (120, 138, 128)], 15)
        p.rect(0, int(h * .44), w - 1, h - 1, c((132, 148, 104)))
        yy, xx = np.mgrid[0:h, 0:w]
        mask = yy >= int(h * .44)
        p.fill_noise(mask, [(150, 160, 108), (128, 140, 96), (108, 120, 84), (88, 100, 74)], 17, 5)
        # 河
        p.poly([(0, int(h * .78)), (w, int(h * .62)), (w, int(h * .84)), (0, h - 1)], c((96, 140, 160)))
        for y in range(int(h * .64), h, 3):
            p.hline(int(w * .2), int(w * .8), y, c((120, 162, 180)))
        p.blit(make_factory(), 14, h - 40)
        p.blit(make_house(), 104, h - 36)
        p.blit(make_pipe(), 40, h - 26)
        p.blit(make_tree(GREEN, 108), 128, h - 42)
    elif kind == 'lake':
        sky_gradient(p, 0, int(h * .36), (162, 196, 210), (238, 230, 200))
        mountain_band(p, int(h * .38), int(h * .10), [(178, 192, 178), (150, 166, 152), (122, 140, 128)], 23)
        # 北岸滩地
        p.rect(0, int(h * .40), w - 1, int(h * .50), c((144, 158, 112)))
        p.hline(0, w - 1, int(h * .40), c((166, 178, 128)))
        # 湖面：近岸浅、湖心深
        p.rect(0, int(h * .50), w - 1, h - 1, c((96, 142, 150)))
        yy, xx = np.mgrid[0:h, 0:w]
        mask = yy >= int(h * .50)
        p.fill_noise(mask, [(118, 164, 168), (94, 142, 150), (74, 120, 132), (58, 100, 114)], 27, 4)
        # 西岸蓝藻带
        for ax, ay, rx, ry in [(18, 62, 16, 5), (12, 72, 20, 6), (30, 80, 15, 5)]:
            p.ellipse(ax, ay, rx, ry, c((118, 154, 84)))
            p.ellipse(ax, ay - 1, rx - 3, ry - 2, c((148, 182, 106)))
            p.ellipse(ax + 3, ay + 1, rx - 6, ry - 3, c((96, 130, 70)))
        # 波纹
        for y in range(int(h * .54), h, 5):
            p.hline(int(w * .36), int(w * .94), y, c((134, 178, 180)))
        # 东岸闸门与堤
        p.rect(w - 10, int(h * .44), w - 6, h - 1, c((150, 142, 122)))
        p.rect(w - 9, int(h * .48), w - 7, h - 1, c((112, 150, 150)))
        for gy in range(int(h * .56), int(h * .76), 8):
            p.rect(w - 11, gy, w - 5, gy + 2, c((98, 96, 88)))
        # 芦苇、村庄、船
        reed = make_reed(9)
        for x in (4, 16, 34):
            p.blit(reed, x, h - 26)
        p.blit(make_house(), 92, 20)
        p.blit(make_tree(GREEN, 108), 120, 16)
        p.blit(make_boat(), 58, 62)
        p.blit(make_cloud(40, 16, 3), 96, 8)
    elif kind == 'sea':
        sky_gradient(p, 0, int(h * .34), (150, 190, 214), (232, 228, 204))
        # 海面
        p.rect(0, int(h * .34), w - 1, h - 1, c((78, 132, 156)))
        yy, xx = np.mgrid[0:h, 0:w]
        mask = yy >= int(h * .34)
        p.fill_noise(mask, [(104, 158, 176), (82, 134, 158), (64, 112, 138), (50, 94, 122)], 31, 4)
        # 赤潮条带（湾内）
        for ax, ay, rx, ry in [(84, 50, 22, 4), (104, 58, 24, 5), (70, 64, 18, 4)]:
            p.ellipse(ax, ay, rx, ry, c((146, 74, 56)))
            p.ellipse(ax, ay - 1, rx - 3, ry - 1, c((176, 100, 70)))
            p.ellipse(ax + 4, ay + 1, rx - 8, ry - 2, c((120, 56, 44)))
        # 右侧岬角与渔村
        p.poly([(w - 46, int(h * .34)), (w, int(h * .34)), (w, h - 1), (w - 26, int(h * .62))],
               c((116, 132, 104)))
        p.poly([(w - 42, int(h * .36)), (w, int(h * .36)), (w, int(h * .44)), (w - 34, int(h * .52))],
               c((150, 160, 118)))
        p.blit(make_house(), 112, 16)
        p.blit(make_fence(), 132, 22)
        # 沙滩（右下）
        p.poly([(w - 30, h - 1), (w, int(h * .76)), (w, h - 1)], c((214, 200, 164)))
        p.poly([(w - 30, h - 1), (w, int(h * .76)), (w, int(h * .79)), (w - 24, h - 1)], c((232, 220, 186)))
        # 养殖筏、浮标、船
        raft = make_raft()
        for x, y in [(10, 54), (42, 62), (24, 72)]:
            p.blit(raft, x, y)
        p.blit(make_buoy(), 134, 48)
        p.blit(make_boat(), 4, 74)
        p.blit(make_cloud(42, 16, 3), 18, 8)
    return p


def make_poplar_scaled(cols):
    return make_tree(cols, 108, 16, 34)


def make_salt_patch():
    return blob([(250, 248, 244), (232, 230, 224), (210, 208, 202)], 26, 12, 13, 7, 12, 4, 41, 0.6)


def draw_karst_scene(w, h, variant):
    p = Pix(w, h)
    sky_gradient(p, 0, int(h * .40), (168, 200, 212), (236, 232, 206))
    # 远峰
    peaks = [(w * .12, h * .42, w * .13, h * .30), (w * .42, h * .42, w * .11, h * .34), (w * .74, h * .42, w * .15, h * .26)]
    for i, (cx, by, rw, rh) in enumerate(peaks):
        col = [(186, 196, 190), (168, 180, 176), (206, 208, 192)][i % 3]
        for y in range(int(by - rh), int(by)):
            t = max(0.0, min(1.0, (y - (by - rh)) / max(1, rh)))
            half = rw * (t ** 0.72)
            p.hline(cx - half, cx + half, y, c(lerp(col, (140, 152, 150), t * 0.7)))
        p.hline(cx - rw, cx + rw, int(by), c((120, 132, 128)))
    # 坡面
    p.rect(0, int(h * .40), w - 1, h - 1, c((150, 156, 116)))
    yy, xx = np.mgrid[0:h, 0:w]
    mask = yy >= int(h * .40)
    p.fill_noise(mask, [(158, 168, 108), (134, 146, 92), (110, 124, 78), (88, 102, 66)], 19, 5)
    # 坡耕地条纹
    slope_y0, slope_y1 = int(h * .44), int(h * .80)
    if variant.get('terraces', True):
        for i, y in enumerate(range(slope_y0, slope_y1, 7)):
            p.hline(int(w * .06), int(w * .52), y, c((172, 160, 106)))
            p.hline(int(w * .06), int(w * .52), y + 1, c((118, 130, 82)))
            p.hline(int(w * .06), int(w * .52), y + 5, c((92, 106, 68)))
    else:
        for i, y in enumerate(range(slope_y0, slope_y1, 9)):
            p.hline(int(w * .06), int(w * .52), y, c((120, 132, 86)))
    # 石芽 / 基岩裸露
    expo = variant.get('exposed', 0.5)
    rng = np.random.default_rng(2024)
    n = int(6 + 26 * expo)
    for _ in range(n):
        x = int(rng.uniform(w * .06, w * .96))
        y = int(rng.uniform(h * .40, h * .92))
        r = int(rng.uniform(2, 5))
        p.ellipse(x, y, r, r * .8, c((214, 212, 200)))
        p.ellipse(x, y - 1, r * .6, r * .5, c((234, 232, 218)))
        p.ellipse_outline(x, y, r, r * .8, c(INK2))
    # 经果林
    if variant.get('orchard', True):
        tree = make_tree([(190, 158, 92), (160, 130, 70), (126, 100, 54), (96, 76, 44)], 109, 18, 30)
        for x, y in [(w * .60, h * .58), (w * .70, h * .64), (w * .80, h * .56), (w * .88, h * .66)]:
            p.blit(tree, int(x), int(y))
    # 蓄水池
    if variant.get('pool', True):
        px, py = int(w * .62), int(h * .78)
        p.ellipse(px, py, 14, 6, c((120, 150, 150)))
        p.ellipse(px, py, 12, 5, c((140, 178, 182)))
        p.ellipse_outline(px, py, 14, 6, c(INK2))
        p.hline(px - 8, px - 2, py - 1, c((186, 214, 214)))
    # 围栏
    if variant.get('fence', True):
        for x in range(int(w * .34), int(w * .46), 5):
            p.vline(x, int(h * .78), int(h * .92), c((176, 150, 106)))
        p.hline(int(w * .34), int(w * .45), int(h * .82), c((196, 170, 122)))
    # 村庄
    p.blit(make_house(), 8, h - 34)
    # 云与鸟（找不同的"假差异"载体）
    p.blit(make_cloud(46, 16, 3), int(variant.get('cloud_x', w * .30)), int(h * .06))
    p.blit(make_bird(), int(variant.get('bird_x', w * .62)), int(h * .18))
    return p


def build_scenes():
    kinds = ('desert', 'saline', 'karst', 'river', 'lake', 'sea')
    for kind in kinds:
        p = draw_scene(160, 90, kind)
        p.save(out('scene', 'thumb_' + kind + '.png'))

    # 标题长图：六格拼接（3 × 2）
    title = Pix(480, 180)
    for i, kind in enumerate(kinds):
        sub = draw_scene(160, 90, kind)
        title.blit(sub, (i % 3) * 160, (i // 3) * 90)
    title.save(out('scene', 'title_grid.png'))

    # 第三关找不同：治理前 / 治理后
    before = draw_karst_scene(256, 144, {'terraces': True, 'exposed': 0.9, 'orchard': False,
                                         'pool': False, 'fence': False, 'cloud_x': 60, 'bird_x': 150})
    after = draw_karst_scene(256, 144, {'terraces': True, 'exposed': 0.25, 'orchard': True,
                                        'pool': True, 'fence': True, 'cloud_x': 96, 'bird_x': 186})
    before.save(out('scene', 'l3_before.png'))
    after.save(out('scene', 'l3_after.png'))

    meta = {
        "width": 256, "height": 144,
        "hotspots": [
            {"id": "pool", "type": "real", "x": 142, "y": 102, "w": 44, "h": 34,
             "label": "山脚蓄水池", "note": "拦蓄坡面径流，缓解喀斯特区地表缺水，同时削减暴雨冲刷"},
            {"id": "bird", "type": "fake", "x": 138, "y": 12, "w": 62, "h": 24,
             "label": "飞鸟位置", "note": "只是鸟飞过，与治理无关"},
            {"id": "cloud", "type": "fake", "x": 54, "y": 0, "w": 60, "h": 30,
             "label": "云的位移", "note": "云在动，不是治理措施"},
            {"id": "fence", "type": "real", "x": 82, "y": 102, "w": 46, "h": 38,
             "label": "封育围栏", "note": "封山育林，禁止樵采与放牧，让植被自然恢复"},
            {"id": "orchard", "type": "real", "x": 148, "y": 82, "w": 86, "h": 48,
             "label": "坡面经果林（花椒/金银花）", "note": "经果林既有根系固土，又给农户带来收益，替代陡坡开垦"},
            {"id": "exposed", "type": "real", "x": 132, "y": 56, "w": 116, "h": 42,
             "label": "基岩、石芽大面积裸露", "note": "治理前坡面近半面积为裸岩，土层几乎流失殆尽"},
            {"id": "terrace", "type": "real", "x": 10, "y": 60, "w": 116, "h": 50,
             "label": "坡改梯", "note": "坡耕地改梯田，缩短坡长、削减流速，减少水土流失"},
        ],
    }
    os.makedirs(os.path.join(ROOT, 'public', 'data'), exist_ok=True)
    with open(os.path.join(ROOT, 'public', 'data', 'l3_compare.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)


def build_skies():
    skies = {
        'sky_desert': ((150, 190, 214), (206, 216, 206), (240, 224, 190)),
        'sky_saline': ((158, 194, 208), (212, 220, 208), (245, 232, 202)),
        'sky_karst': ((146, 186, 206), (200, 214, 206), (238, 234, 208)),
        'sky_river': ((138, 178, 202), (196, 212, 206), (236, 230, 206)),
        'sky_lake': ((156, 192, 208), (210, 222, 214), (241, 232, 202)),
        'sky_sea': ((132, 178, 212), (194, 216, 222), (238, 232, 206)),
        'sky_dusk': ((86, 106, 140), (168, 148, 140), (232, 186, 132)),
    }
    for name, (top, mid, bot) in skies.items():
        p = Pix(96, 180)
        for y in range(180):
            t = y / 179
            col = lerp(top, mid, t / 0.62) if t < 0.62 else lerp(mid, bot, (t - 0.62) / 0.38)
            for x in range(96):
                # 有序抖动，制造像素条带
                if 0.34 < abs((t * 9) % 1 - 0.5) < 0.5:
                    if BAYER4[y % 4, x % 4] > 0.55:
                        col2 = lerp(col, bot if t > 0.5 else mid, 0.25)
                        p.px(x, y, c(col2))
                        continue
                p.px(x, y, c(col))
        p.save(out('scene', name + '.png'))

    # 接地阴影
    s = Pix(32, 16)
    for y in range(16):
        for x in range(32):
            dx = (x - 15.5) / 15.5
            dy = (y - 7.5) / 7.5
            d = dx * dx + dy * dy
            a = max(0.0, 1.0 - d)
            s.px(x, y, (18, 16, 14, int(150 * a ** 1.2)))
    s.save(out('sprite', 'shadow.png'))


def build_profile():
    """土壤剖面分层条（第二关拼图用），96x20 位图。"""
    layers = [
        ('p_crust', [(252, 250, 242), (238, 236, 228), (220, 218, 210)], 33),
        ('p_topsoil', [(216, 206, 184), (198, 188, 166), (178, 168, 148)], 34),
        ('p_subsoil', [(178, 148, 114), (156, 126, 96), (132, 104, 78)], 35),
        ('p_capillary', [(154, 130, 106), (130, 108, 86), (108, 88, 70)], 36),
        ('p_aquifer', [(122, 160, 178), (98, 136, 156), (76, 112, 132)], 37),
        ('p_aquitard', [(140, 138, 132), (118, 116, 112), (96, 96, 92)], 38),
    ]
    for name, cols, seed in layers:
        p = Pix(96, 20)
        mask = np.ones((20, 96), dtype=bool)
        p.fill_noise(mask, cols, seed, scale=3)
        if name == 'p_crust':
            rng = np.random.default_rng(seed)
            for _ in range(26):
                x, y = int(rng.integers(0, 96)), int(rng.integers(0, 20))
                p.px(x, y, c((250, 250, 246)))
                p.px(x + 1, y, c((232, 230, 222)))
        if name == 'p_topsoil':
            rng = np.random.default_rng(seed)
            for _ in range(18):
                x, y = int(rng.integers(0, 96)), int(rng.integers(2, 18))
                r = int(rng.integers(1, 3))
                p.ellipse(x, y, r, r * 0.7, c((236, 234, 226)))
        if name == 'p_capillary':
            for x in range(6, 94, 12):
                for k in range(4):
                    y = 16 - k * 3
                    p.px(x, y, c((206, 198, 176)))
                    p.px(x - 1, y + 1, c((180, 172, 152)))
                    p.px(x + 1, y + 1, c((180, 172, 152)))
        if name == 'p_aquifer':
            p.hline(0, 95, 3, c((176, 210, 220)))
            p.hline(0, 95, 4, c((150, 190, 204)))
        if name == 'p_aquitard':
            for y in (6, 14):
                p.hline(0, 95, y, c((108, 108, 104)))
        p.save(out('scene', name + '.png'))


def build_ops_art():
    """作业取证与分支场景用的像素精灵（全部位图，逐像素绘制）。"""
    def crew(pose, seed=120):
        """调查员：穿工装的小老虎（橙底黑纹、奶油色口鼻与肚皮、反光背心）。"""
        p = Pix(34, 42)
        fur = (232, 148, 62)
        fur_l = (246, 176, 96)
        fur_d = (196, 112, 48)
        stripe = (88, 54, 32)
        cream = (246, 232, 200)
        vest = (226, 190, 74)
        refl = (214, 220, 216)
        pants = (74, 86, 78)
        pants_l = (96, 110, 100)
        boot = (58, 44, 34)
        # 尾巴（从身后甩出）
        p.line(25, 31, 31, 27, c(fur))
        p.line(26, 32, 32, 28, c(fur))
        p.line(31, 27, 32, 22, c(fur_d))
        p.rect(31, 20, 33, 23, c(stripe))
        # 靴子与裤腿
        p.rect(10, 37, 15, 41, c(boot))
        p.rect(18, 37, 23, 41, c(boot))
        p.rect(10, 28, 15, 38, c(pants))
        p.rect(18, 28, 23, 38, c(pants))
        p.vline(11, 28, 36, c(pants_l))
        p.vline(19, 28, 36, c(pants_l))
        p.hline(10, 23, 28, c((52, 60, 54)))
        # 躯干：虎毛 + 奶油肚皮 + 工装背心
        p.rect(9, 16, 24, 30, c(fur))
        p.rect(13, 21, 20, 29, c(cream))
        p.rect(9, 16, 11, 29, c(vest))
        p.rect(22, 16, 24, 29, c(vest))
        p.hline(9, 24, 22, c(refl))
        p.px(16, 18, c((120, 126, 130)))
        p.px(17, 18, c((120, 126, 130)))
        # 身侧虎纹
        for y in (25, 28):
            p.hline(10, 12, y, c(stripe))
            p.px(21, y, c(stripe))
        # 头
        p.rect(8, 6, 25, 17, c(fur))
        p.rect(9, 17, 24, 18, c(fur_d))
        # 耳朵
        p.rect(8, 3, 11, 6, c(fur))
        p.rect(22, 3, 25, 6, c(fur))
        p.px(9, 4, c((214, 150, 140)))
        p.px(23, 4, c((214, 150, 140)))
        # 口鼻
        p.rect(13, 12, 20, 17, c(cream))
        p.rect(15, 12, 18, 14, c((236, 206, 176)))
        p.px(16, 13, c((70, 44, 34)))
        p.px(17, 13, c((70, 44, 34)))
        p.hline(16, 17, 15, c((120, 78, 58)))
        # 眼睛
        p.rect(11, 9, 12, 11, c(INK))
        p.rect(21, 9, 22, 11, c(INK))
        p.px(11, 9, c((240, 244, 240)))
        p.px(21, 9, c((240, 244, 240)))
        # 额头与脸颊虎纹
        p.vline(16, 6, 8, c(stripe))
        p.vline(17, 6, 8, c(stripe))
        p.hline(9, 11, 7, c(stripe))
        p.hline(22, 24, 7, c(stripe))
        p.hline(8, 10, 12, c(stripe))
        p.hline(23, 25, 12, c(stripe))
        # 手臂按姿势
        p.rect(6, 18, 8, 28, c(fur))
        p.rect(6, 26, 8, 29, c(cream))
        p.hline(6, 8, 22, c(stripe))
        if pose == 'dig':
            p.rect(24, 18, 27, 24, c(fur))
            p.rect(26, 23, 29, 26, c(cream))
            p.line(28, 26, 32, 40, c((150, 146, 136)))
            p.line(29, 26, 33, 40, c((118, 114, 106)))
            p.rect(26, 24, 32, 26, c((180, 176, 164)))
            p.rect(31, 38, 33, 40, c((132, 128, 120)))
        elif pose == 'note':
            p.rect(24, 18, 26, 25, c(fur))
            p.rect(23, 23, 27, 26, c(cream))
            p.rect(23, 16, 32, 24, c((228, 222, 202)))
            p.rect(24, 17, 31, 18, c((150, 150, 146)))
            p.hline(24, 30, 20, c((150, 150, 146)))
            p.hline(24, 29, 22, c((150, 150, 146)))
        else:
            p.rect(24, 18, 27, 28, c(fur))
            p.rect(24, 26, 27, 29, c(cream))
            p.hline(24, 27, 22, c(stripe))
            p.rect(26, 14, 30, 17, c((150, 146, 132)))
        p.outline(INK)
        return p

    def instrument(name, w, h, draw):
        p = Pix(w, h)
        draw(p)
        p.outline(INK)
        return p

    def anemo(p):
        p.rect(7, 18, 8, 25, c((150, 144, 130)))
        p.rect(3, 20, 12, 21, c((120, 116, 104)))
        p.ellipse(7, 12, 2, 2, c((116, 120, 124)))
        for dx, dy in ((0, -5), (5, 0), (0, 5), (-5, 0)):
            p.line(7, 12, 7 + dx, 12 + dy, c((186, 190, 194)))
            p.px(7 + dx, 12 + dy, c((226, 230, 232)))
        p.rect(6, 22, 9, 24, c((90, 92, 94)))

    def auger(p):
        p.rect(7, 2, 8, 16, c((150, 146, 138)))
        p.rect(4, 2, 12, 4, c((120, 116, 108)))
        for i in range(4):
            y = 16 + i * 2
            p.hline(5, 10, y, c((178, 174, 166)))
            p.px(5, y + 1, c((120, 116, 108)))
        p.rect(6, 22, 9, 23, c((96, 92, 84)))

    def quadrat(p):
        p.rect(2, 4, 13, 5, c((200, 168, 96)))
        p.rect(2, 14, 13, 15, c((200, 168, 96)))
        p.rect(2, 4, 3, 15, c((200, 168, 96)))
        p.rect(12, 4, 13, 15, c((200, 168, 96)))
        p.rect(7, 4, 8, 15, c((152, 126, 74)))
        p.rect(2, 9, 13, 10, c((152, 126, 74)))

    def tripod(p):
        p.rect(6, 6, 7, 16, c((164, 130, 88)))
        p.line(6, 6, 2, 22, c((140, 110, 74)))
        p.line(7, 6, 12, 22, c((140, 110, 74)))
        p.line(7, 8, 7, 22, c((140, 110, 74)))
        p.rect(3, 2, 11, 6, c((176, 184, 182)))
        p.rect(5, 3, 9, 5, c((108, 136, 150)))
        p.rect(6, 12, 8, 13, c((90, 96, 98)))

    def drone(p):
        p.rect(6, 8, 9, 11, c((120, 126, 130)))
        p.hline(2, 13, 6, c((160, 166, 170)))
        p.hline(2, 13, 13, c((160, 166, 170)))
        for x, y in ((2, 5), (13, 5), (2, 14), (13, 14)):
            p.rect(x, y, x + 1, y + 1, c((196, 202, 206)))
        p.px(7, 12, c((226, 120, 90)))

    def probe(p):
        p.rect(6, 2, 9, 12, c((150, 156, 160)))
        p.rect(5, 12, 10, 20, c((186, 192, 196)))
        p.rect(5, 16, 10, 18, c((96, 132, 150)))
        p.rect(7, 20, 8, 24, c((120, 126, 130)))

    specs = {
        'crew_stand': crew('stand'),
        'crew_dig': crew('dig'),
        'crew_note': crew('note'),
        'inst_anemo': instrument('inst_anemo', 16, 26, anemo),
        'inst_auger': instrument('inst_auger', 16, 24, auger),
        'inst_quadrat': instrument('inst_quadrat', 16, 18, quadrat),
        'inst_tripod': instrument('inst_tripod', 16, 24, tripod),
        'inst_drone': instrument('inst_drone', 16, 18, drone),
        'inst_probe': instrument('inst_probe', 16, 26, probe),
    }

    # ---- 分支场景精灵
    # 立式沙障（成排的枝条编篱）
    p = Pix(34, 24)
    for x in range(3, 32, 5):
        p.rect(x, 6, x + 1, 23, c((150, 126, 82)))
    for y in (9, 14, 19):
        p.hline(2, 33, y, c((184, 158, 104)))
        p.hline(2, 33, y + 1, c((132, 110, 72)))
    p.rect(1, 20, 33, 23, c((196, 174, 128)))
    p.outline(INK)
    specs['sand_fence'] = p

    # 草方格（俯视）
    p = Pix(32, 22)
    p.rect(0, 0, 31, 21, c((214, 186, 132)))
    for x in range(0, 32, 8):
        p.vline(x, 0, 21, c((232, 206, 148)))
        p.vline(x + 1, 0, 21, c((164, 136, 92)))
    for y in range(0, 22, 7):
        p.hline(0, 31, y, c((232, 206, 148)))
        p.hline(0, 31, y + 1, c((164, 136, 92)))
    specs['straw_grid'] = p

    # 灌木带（三丛连排）
    band = Pix(56, 34)
    for i, (bx, s) in enumerate([(10, 1.0), (27, 1.15), (44, 0.9)]):
        sh = make_shrub(GREEN, 130 + i, 30)
        band.blit(sh, bx - 15, 2)
    specs['shrub_band'] = band

    # 枯死灌木带
    band = Pix(56, 34)
    for i, bx in enumerate((10, 27, 44)):
        dsh = make_shrub([(150, 132, 108), (126, 108, 86), (98, 82, 64), (74, 60, 48)], 140 + i, 30)
        band.blit(dsh, bx - 15, 2)
    specs['shrub_deadband'] = band

    # 幼苗（滴灌带旁）
    p = Pix(14, 22)
    for x in (4, 7, 10):
        p.vline(x, 8, 21, c(GREEN[2]))
        p.ellipse(x, 8, 2, 2, c(GREEN[1]))
        p.px(x - 1, 7, c(GREEN[0]))
    p.outline(INK)
    specs['seedling'] = p

    # 返青草丛
    specs['grass_recover'] = make_grass(150, GREEN)

    # 轮牧指示牌
    p = Pix(22, 28)
    p.rect(10, 8, 11, 27, c((120, 96, 68)))
    p.rect(3, 4, 18, 15, c((232, 216, 178)))
    p.rect(4, 5, 17, 14, c((250, 236, 200)))
    p.rect(6, 7, 15, 8, c((96, 128, 84)))
    p.rect(6, 10, 13, 11, c((152, 120, 70)))
    p.rect(6, 12, 10, 13, c((152, 120, 70)))
    p.outline(INK)
    specs['rotat_sign'] = p

    # 井群 + 抽水管
    p = Pix(34, 30)
    for i, x in enumerate((3, 14, 25)):
        p.rect(x, 12, x + 1, 24, c((150, 146, 136)))
        p.rect(x - 2, 9, x + 3, 12, c((178, 174, 162)))
        p.rect(x - 3, 24, x + 4, 26, c((120, 116, 108)))
        p.hline(x + 1, x + 9, 27, c((110, 106, 98)))
    p.outline(INK)
    specs['well_cluster'] = p

    # 沙丘舌（掩埋铁路的舌状积沙）
    p = Pix(64, 26)
    mask = np.zeros((26, 64), dtype=bool)
    yy, xx = np.mgrid[0:26, 0:64]
    xs = np.arange(64)
    prof = 22 - 16 * np.exp(-((xs - 32) / 18.0) ** 2)
    mask[:] = yy >= prof[None, :]
    p.fill_noise(mask, SAND, 160, 4)
    for x in range(0, 64, 2):
        top = int(prof[x])
        p.px(x, top, c(SAND[0]))
        p.px(x, top + 1, c(SAND[2]))
    p.outline(INK)
    specs['dune_tongue'] = p

    # 掩埋/清沙后的铁路段
    p = Pix(64, 22)
    p.rect(0, 8, 63, 20, c((172, 166, 152)))
    for x in range(0, 64, 2):
        p.vline(x, 9, 20, c((136, 106, 74)))
    p.hline(0, 63, 9, c((196, 198, 200)))
    p.hline(0, 63, 19, c((160, 164, 166)))
    for x in range(0, 64, 5):
        p.px(x, 2, c((196, 174, 128)))
        p.px(x + 1, 2, c((150, 126, 82)))
    p.outline(INK)
    specs['rail_lines'] = p

    # 气象观测塔（高瘦）
    p = Pix(18, 44)
    p.rect(8, 6, 9, 43, c((168, 164, 152)))
    for y in range(10, 42, 6):
        p.hline(5, 12, y, c((140, 136, 126)))
    p.rect(4, 3, 13, 7, c((196, 202, 204)))
    p.rect(6, 4, 11, 6, c((112, 140, 156)))
    p.rect(6, 42, 11, 43, c((120, 116, 108)))
    p.outline(INK)
    specs['weather_tower'] = p

    # 遮阳网/滴灌主管（沿铁路的一条黑管）
    p = Pix(48, 12)
    p.rect(0, 5, 47, 8, c((62, 68, 70)))
    p.hline(0, 47, 5, c((96, 104, 106)))
    for x in range(4, 48, 12):
        p.rect(x, 3, x + 1, 5, c((120, 126, 128)))
    p.outline(INK)
    specs['drip_line'] = p

    for name, p in specs.items():
        p.save(out('sprite', name + '.png'))

    # 沙尘暴尘幕（横向 96x32，带抖动透明）
    p = Pix(96, 32)
    field = fbm(96, 32, 170, base=3, octaves=4)
    yy, xx = np.mgrid[0:32, 0:96]
    edge = 1.0 - np.clip(np.abs(yy - 15) / 16.0, 0, 1) ** 1.6
    edge *= 1.0 - np.clip((48 - xx) / 48.0, 0, 1) * 0.35
    a = np.clip(field * 1.15 * edge - 0.18, 0, 1)
    cols = np.array([c(x) for x in [(226, 202, 150), (206, 178, 126), (180, 150, 104)]], dtype=np.uint8)
    idx = np.clip((field * 3).astype(int), 0, 2)
    p.buf[:, :, :3] = cols[idx][:, :, :3]
    p.buf[:, :, 3] = (a * 232).astype(np.uint8)
    p.save(out('sprite', 'dust_storm.png'))

    # 雷达底图（96x96，四环 + 十字）
    r = Pix(96, 96)
    cx = cy = 48
    for rr in (46, 34, 22, 11):
        for i in range(720):
            ang = i / 720 * math.tau
            x = cx + math.cos(ang) * rr
            y = cy + math.sin(ang) * rr
            r.px(x, y, c((92, 116, 112, 150) if rr != 46 else (128, 150, 142, 190)))
    for t in range(6, 91):
        r.px(cx, t, c((80, 100, 98, 110)))
        r.px(t, cy, c((80, 100, 98, 110)))
    for i in range(0, 360, 4):
        ang = i / 360 * math.tau
        r.px(cx + math.cos(ang) * 46, cy + math.sin(ang) * 46, c((150, 128, 78, 210)))
    r.save(out('ui', 'radar_bg.png'))

    # 台账条（数据记录底）
    led = Pix(64, 14)
    led.rect(0, 0, 63, 13, c((16, 22, 24, 240)))
    led.hline(0, 63, 0, c((86, 106, 102, 220)))
    led.hline(0, 63, 13, c((40, 52, 50, 220)))
    led.save(out('ui', 'ledger.png'))


THEMES = {
    'desert': {'edge': (26, 20, 12), 'frame': (146, 112, 60), 'hi': (208, 168, 102),
               'base': (34, 27, 18), 'accent': (232, 190, 104), 'pal': SAND},
    'saline': {'edge': (18, 24, 24), 'frame': (110, 128, 118), 'hi': (176, 196, 182),
               'base': (26, 33, 33), 'accent': (196, 226, 214), 'pal': WHITE},
    'karst': {'edge': (16, 20, 16), 'frame': (96, 108, 96), 'hi': (152, 166, 146),
              'base': (24, 30, 26), 'accent': (150, 182, 140), 'pal': ASH},
    'river': {'edge': (12, 20, 24), 'frame': (66, 100, 108), 'hi': (108, 156, 164),
              'base': (18, 28, 32), 'accent': (150, 200, 214), 'pal': BLUE},
    'lake': {'edge': (10, 22, 20), 'frame': (58, 104, 90), 'hi': (112, 168, 142),
             'base': (16, 30, 28), 'accent': (150, 210, 178), 'pal': GREEN},
    'sea': {'edge': (8, 18, 26), 'frame': (52, 94, 124), 'hi': (104, 154, 184),
            'base': (14, 26, 36), 'accent': (132, 194, 224), 'pal': BLUE},
}


def themed_panel(name, t, size=96, border=20):
    """9 宫格面板底图（border-image 用），带像素边框与铆钉。"""
    th = THEMES[t]
    p = Pix(size, size, c(th['edge']))
    p.rect(0, 0, size - 1, size - 1, c(th['edge']))
    p.rect(1, 1, size - 2, size - 2, c(th['frame']))
    p.rect(3, 3, size - 4, size - 4, c(th['hi']))
    p.rect(5, 5, size - 6, size - 6, c(th['frame']))
    p.rect(7, 7, size - 8, size - 8, c(th['edge']))
    p.rect(9, 9, size - 10, size - 10, c(th['base']))
    # 内芯纹理
    inner = np.zeros((size, size), dtype=bool)
    inner[11:size - 10, 11:size - 10] = True
    field = fbm(size, size, 21 + len(t), base=3, octaves=3)
    dark = [(max(0, x[0] // 3), max(0, x[1] // 3), max(0, x[2] // 3)) for x in th['pal']]
    p.fill_noise(inner, dark, 33, scale=1.2, octaves=3)
    # 角铆钉
    for cx, cy in ((5, 5), (size - 7, 5), (5, size - 7), (size - 7, size - 7)):
        p.rect(cx, cy, cx + 2, cy + 2, c(th['accent']))
        p.px(cx, cy, c((250, 240, 208)))
    # 边刻线
    for x in range(14, size - 14, 6):
        p.px(x, 2, c(th['edge']))
        p.px(x, size - 3, c(th['edge']))
    p.save(out('ui', 'panel_%s.png' % name))


def build_ui_theme():
    for t in THEMES:
        themed_panel(t, t)
    # 卡片 / 选项用底纹（平铺）
    for t, th in THEMES.items():
        p = Pix(32, 32)
        field = fbm(32, 32, 61 + len(t), base=2, octaves=3)
        pal = [(max(8, x[0] // 4), max(8, x[1] // 4), max(8, x[2] // 4)) for x in th['pal']]
        p.fill_noise(np.ones((32, 32), dtype=bool), pal, 71, scale=2.0, octaves=2)
        # 细网格，避免看起来是纯色
        for i in range(0, 32, 4):
            for j in range(0, 32, 4):
                if (i + j) % 8 == 0:
                    p.px(i, j, c(th['accent']))
        p.save(out('ui', 'tex_%s.png' % t))

    # 环绕轨道（作业取证圆环）
    p = Pix(232, 232)
    cx = cy = 116
    for i in range(720):
        a = i / 720 * math.tau
        if int(i / 720 * 48) % 2 == 0:
            p.px(cx + math.cos(a) * 104, cy + math.sin(a) * 104, c((232, 190, 104, 150)))
            p.px(cx + math.cos(a) * 104.6, cy + math.sin(a) * 104.6, c((150, 120, 62, 90)))
    p.ellipse_outline(cx, cy, 92, 92, c((232, 190, 104, 34)))
    for k in range(5):
        a = -math.pi / 2 + k / 5 * math.tau
        for r in (96, 100, 104, 108):
            p.px(cx + math.cos(a) * r, cy + math.sin(a) * r, c((240, 208, 132, 210)))
        p.px(cx + math.cos(a) * 112, cy + math.sin(a) * 112, c((240, 208, 132, 120)))
    p.save(out('ui', 'orbit.png'))

    # 底部说明条（9 宫格）
    p = Pix(192, 56)
    p.rect(0, 0, 191, 55, c((10, 14, 15, 208)))
    p.rect(1, 4, 190, 5, c((232, 190, 104, 120)))
    p.rect(1, 51, 190, 52, c((70, 86, 80, 120)))
    for x in range(6, 186, 12):
        p.px(x, 2, c((96, 112, 104, 90)))
    p.save(out('ui', 'caption.png'))

    # ---------------------------------------------------- 六种取证工具图样
    def tool(name, draw):
        p = Pix(40, 40)
        draw(p)
        p.outline(INK)
        p.save(out('ui', 'tool_%s.png' % name))

    def t_trench(p):
        wood = c((168, 128, 76)); wood2 = c((126, 92, 52))
        steel = c((168, 172, 168)); steel2 = c((112, 118, 116))
        p.rect(17, 6, 20, 24, wood)
        p.vline(18, 7, 23, wood2)
        # 铲头
        p.poly([(13, 24), (24, 24), (22, 34), (15, 34)], steel)
        p.vline(18, 24, 32, steel2)
        p.rect(15, 23, 22, 24, c((198, 202, 196)))
        # 剖面刀
        p.rect(29, 12, 31, 28, c((176, 182, 184)))
        p.vline(30, 12, 26, c((120, 128, 130)))
        p.rect(28, 26, 32, 32, c((92, 64, 44)))
        p.rect(29, 8, 31, 12, c((120, 80, 50)))
        # 土块
        p.rect(6, 32, 12, 35, c((150, 118, 72)))

    def t_sample(p):
        p.rect(13, 4, 15, 24, c((150, 154, 150)))
        p.rect(9, 4, 19, 6, c((120, 124, 120)))
        for y in range(9, 24, 3):
            p.hline(12, 16, y, c((186, 190, 184)))
        # 试管
        p.rect(24, 14, 30, 33, c((206, 212, 208)))
        p.rect(25, 22, 29, 32, c((86, 148, 170)))
        p.rect(24, 13, 30, 14, c((150, 156, 152)))
        # 样品瓶
        p.rect(32, 24, 37, 35, c((150, 112, 70)))
        p.rect(33, 26, 36, 33, c((196, 158, 104)))
        p.rect(31, 22, 38, 24, c((96, 70, 44)))

    def t_instrument(p):
        p.rect(9, 34, 31, 35, c((86, 92, 88)))
        p.line(19, 12, 10, 34, c((132, 138, 134)))
        p.line(20, 12, 30, 34, c((132, 138, 134)))
        p.line(19, 12, 19, 34, c((110, 116, 112)))
        p.rect(15, 6, 24, 13, c((146, 152, 148)))
        p.rect(17, 8, 22, 11, c((92, 126, 140)))
        # 风速杯
        for dx, dy in ((0, -5), (6, 0), (0, 5), (-6, 0)):
            p.px(20 + dx, 6 + dy, c((214, 218, 214)))
            p.line(20, 6, 20 + dx, 6 + dy, c((178, 184, 180)))
        p.rect(18, 15, 21, 18, c((96, 100, 96)))

    def t_quadrat(p):
        gold = c((196, 158, 82)); gold2 = c((146, 112, 54))
        p.rect(5, 10, 34, 12, gold)
        p.rect(5, 28, 34, 30, gold)
        p.rect(5, 10, 7, 30, gold)
        p.rect(32, 10, 34, 30, gold)
        p.hline(5, 34, 13, gold2)
        p.vline(8, 13, 27, gold2)
        # 样方里的草
        for x, hh in ((12, 8), (17, 10), (23, 7), (27, 9)):
            p.vline(x, 29 - hh, 29, c((96, 138, 78)))
            p.px(x - 1, 29 - hh, c((130, 168, 96)))
            p.px(x + 1, 29 - hh + 1, c((130, 168, 96)))

    def t_interview(p):
        # 记事本
        p.rect(7, 12, 24, 33, c((214, 206, 180)))
        p.rect(7, 12, 24, 14, c((158, 118, 74)))
        for y in range(17, 31, 3):
            p.hline(10, 21, y, c((150, 148, 140)))
        # 录音笔
        p.rect(26, 15, 34, 33, c((70, 74, 78)))
        p.rect(28, 18, 32, 24, c((120, 132, 138)))
        p.rect(28, 26, 32, 32, c((52, 56, 60)))
        p.px(30, 29, c((214, 96, 84)))
        p.rect(29, 12, 31, 15, c((110, 114, 118)))

    def t_remote(p):
        p.rect(12, 20, 28, 27, c((108, 114, 118)))
        p.hline(4, 36, 16, c((152, 158, 162)))
        p.hline(4, 36, 31, c((152, 158, 162)))
        for x, y in ((4, 14), (34, 14), (4, 29), (34, 29)):
            p.rect(x, y, x + 4, y + 4, c((186, 192, 196)))
            p.px(x + 1, y + 1, c((120, 126, 130)))
        p.rect(17, 27, 23, 31, c((70, 76, 80)))
        p.px(20, 30, c((226, 120, 90)))
        # 影像框
        p.rect(4, 4, 14, 12, c((150, 200, 214)))
        p.rect(5, 5, 13, 11, c((96, 148, 168)))
        p.rect(11, 3, 12, 5, c((230, 230, 224)))

    tool('trench', t_trench)
    tool('sample', t_sample)
    tool('instrument', t_instrument)
    tool('quadrat', t_quadrat)
    tool('interview', t_interview)
    tool('remote', t_remote)


def build_book_art():
    """像素作业手册：皮革封面框、纸页平铺、书脊、抽屉书签。"""
    rng = np.random.default_rng(77)
    # 纸页（平铺纹理）：底色平整，只留极淡的纤维点
    p = Pix(48, 48)
    p.rect(0, 0, 47, 47, c((246, 238, 216)))
    for _ in range(90):
        x, y = int(rng.uniform(0, 48)), int(rng.uniform(0, 48))
        p.px(x, y, c((243, 234, 210)))
    for _ in range(16):
        x, y = int(rng.uniform(0, 48)), int(rng.uniform(0, 48))
        p.px(x, y, c((239, 229, 203)))
    for _ in range(8):
        x, y = int(rng.uniform(0, 48)), int(rng.uniform(0, 48))
        p.hline(x, min(47, x + int(rng.uniform(2, 5))), y, c((241, 231, 205)))
    p.save(out('ui', 'book_paper.png'))

    # 书页侧边叠层：模拟一叠纸的厚度
    p = Pix(12, 32)
    p.rect(0, 0, 11, 31, c((238, 228, 200)))
    for y in range(0, 32, 4):
        p.hline(0, 11, y, c((210, 195, 160)))
        p.hline(0, 11, y + 1, c((250, 243, 222)))
    p.vline(10, 0, 31, c((198, 182, 146)))
    p.vline(11, 0, 31, c((152, 134, 100)))
    p.save(out('ui', 'book_pages.png'))

    # 皮革封面框（9 宫格，中间镂空）
    w = h_ = 112
    b = 24
    p = Pix(w, h_)
    p.rect(0, 0, w - 1, h_ - 1, c((44, 54, 40)))
    p.rect(2, 2, w - 3, h_ - 3, c((62, 74, 54)))
    for x in range(4, w - 4, 5):
        for y in range(4, h_ - 4, 5):
            if rng.random() < .55:
                p.px(x, y, c((50, 60, 44)))
    for x in range(b, w - b):
        for y in range(b, h_ - b):
            p.buf[y, x, 3] = 0
    for x in range(8, w - 8, 4):
        p.px(x, b - 6, c((198, 162, 92)))
        p.px(x, h_ - 1 - (b - 6), c((198, 162, 92)))
    for y in range(8, h_ - 8, 4):
        p.px(b - 6, y, c((198, 162, 92)))
        p.px(w - 1 - (b - 6), y, c((198, 162, 92)))
    for cx0 in (2, w - 10):
        for cy0 in (2, h_ - 10):
            p.rect(cx0, cy0, cx0 + 7, cy0 + 7, c((146, 114, 62)))
            p.rect(cx0 + 1, cy0 + 1, cx0 + 6, cy0 + 6, c((200, 166, 98)))
            p.px(cx0 + 3, cy0 + 3, c((114, 86, 44)))
    p.save(out('ui', 'book_frame.png'))

    # 书脊
    p = Pix(24, 144)
    p.rect(0, 0, 23, 143, c((42, 52, 38)))
    p.rect(3, 0, 20, 143, c((58, 70, 50)))
    for y in range(0, 144, 36):
        p.rect(0, y, 23, y + 4, c((34, 42, 32)))
        p.hline(0, 23, y + 6, c((176, 142, 78)))
    p.vline(6, 0, 143, c((72, 84, 62)))
    p.vline(18, 0, 143, c((32, 40, 30)))
    p.save(out('ui', 'book_spine.png'))

    # 右侧抽屉书签
    p = Pix(30, 96)
    p.rect(0, 0, 29, 95, c((60, 42, 28)))
    p.rect(2, 2, 27, 93, c((94, 66, 42)))
    p.rect(6, 9, 23, 13, c((198, 162, 92)))
    p.rect(6, 20, 23, 90, c((238, 228, 198)))
    for y in range(28, 88, 9):
        p.hline(9, 20, y, c((152, 130, 98)))
    p.vline(5, 20, 90, c((120, 92, 60)))
    p.save(out('ui', 'book_tab.png'))


if __name__ == '__main__':
    build_textures()
    build_sprites()
    build_ui()
    build_scenes()
    build_profile()
    build_skies()
    build_ops_art()
    build_ui_theme()
    build_book_art()
    print('art generated ->', OUT)
