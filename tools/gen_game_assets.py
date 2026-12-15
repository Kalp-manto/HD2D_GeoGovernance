"""生成第一、二关小游戏的像素素材与自制音频。

只依赖 Pillow / NumPy；输出到 public/art/game 与 public/audio。
所有造型为项目内自制的像素画，不使用外部素材。
"""
from __future__ import annotations

import json
import math
import os
import struct
import wave

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "public", "art", "game")
AUDIO = os.path.join(ROOT, "public", "audio")
os.makedirs(ART, exist_ok=True)
os.makedirs(AUDIO, exist_ok=True)

INK = (24, 20, 16, 255)
GOLD = (232, 190, 104, 255)
GOLD_D = (176, 138, 68, 255)
GREEN = (140, 196, 127, 255)
RED = (196, 92, 74, 255)
CREAM = (246, 236, 208, 255)
BROWN = (124, 86, 52, 255)
DARK = (38, 44, 42, 255)


def canvas(w, h, bg=(0, 0, 0, 0)):
    im = Image.new("RGBA", (w, h), bg)
    return im, ImageDraw.Draw(im)


def save(im, name):
    im.save(os.path.join(ART, name))
    print("art", name, im.size)


def outline_rect(d, box, fill, outline=INK, w=1):
    d.rectangle(box, fill=fill, outline=outline, width=w)


def badge(name, draw_icon, ring=GOLD, plate=(36, 48, 40, 255)):
    im, d = canvas(32, 32)
    d.ellipse((1, 1, 30, 30), fill=plate, outline=INK)
    d.ellipse((3, 3, 28, 28), outline=ring, width=2)
    draw_icon(d)
    # 绶带
    d.polygon([(9, 25), (12, 30), (15, 27)], fill=ring, outline=INK)
    d.polygon([(23, 25), (20, 30), (17, 27)], fill=ring, outline=INK)
    save(im, name)


def icon_kouxian(d):
    d.arc((7, 7, 25, 25), 200, 340, fill=(210, 172, 96, 255), width=2)
    d.line((16, 8, 16, 25), fill=CREAM, width=1)
    d.rectangle((12, 14, 20, 17), fill=GOLD, outline=INK)
    d.point((16, 15), fill=INK)


def icon_noodle(d):
    d.arc((5, 13, 27, 29), 0, 180, fill=CREAM, width=2)
    d.line((6, 18, 26, 18), fill=GOLD, width=1)
    for x in range(9, 24, 3):
        d.line((x, 12, x + 2, 18), fill=(242, 214, 146, 255))
    d.line((20, 5, 12, 13), fill=BROWN, width=1)
    d.line((24, 6, 16, 14), fill=BROWN, width=1)


def icon_clay(d):
    d.ellipse((9, 16, 24, 26), fill=(214, 164, 110, 255), outline=INK)
    d.ellipse((13, 11, 21, 19), fill=(226, 178, 122, 255), outline=INK)
    d.point((16, 14), fill=INK)
    d.point((19, 14), fill=INK)
    d.polygon([(21, 17), (25, 18), (21, 19)], fill=(200, 142, 86, 255), outline=INK)
    d.rectangle((10, 26, 23, 28), fill=DARK, outline=INK)


def icon_sunflower(d):
    for i in range(8):
        a = i * math.pi / 4
        cx, cy = 16 + math.cos(a) * 8, 15 + math.sin(a) * 8
        d.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=(226, 176, 68, 255), outline=INK)
    d.ellipse((11, 10, 21, 20), fill=(104, 72, 40, 255), outline=INK)
    d.ellipse((13, 12, 19, 18), fill=(146, 104, 56, 255))
    d.line((16, 21, 16, 29), fill=(92, 122, 64, 255), width=2)


badge("badge_kouxian.png", icon_kouxian)
badge("badge_noodle.png", icon_noodle, plate=(44, 36, 30, 255))
badge("badge_clay.png", icon_clay, plate=(42, 40, 32, 255))
badge("badge_sunflower.png", icon_sunflower, plate=(30, 44, 32, 255))

# --------------------------------------------------------------- 口弦音游背景
bg, d = canvas(480, 270)
for y in range(270):
    t = y / 269
    d.line((0, y, 480, y), fill=(int(58 + 96 * t), int(42 + 54 * t), int(44 + 30 * t), 255))
# 远沙丘
for k, (base, col) in enumerate([(182, (92, 72, 58, 255)), (196, (74, 58, 48, 255)), (214, (52, 42, 38, 255))]):
    pts = [(0, 270)]
    for x in range(0, 481, 12):
        pts.append((x, base + int(10 * math.sin(x * 0.021 + k * 1.7))))
    pts.append((480, 270))
    d.polygon(pts, fill=col)
# 月光
d.ellipse((378, 26, 414, 62), fill=(240, 226, 184, 255))
d.ellipse((370, 20, 402, 52), fill=(58, 42, 44, 255))
# 口弦与琴弦
d.arc((90, 120, 390, 320), 200, 340, fill=(206, 168, 92, 220), width=4)
for i, x in enumerate([150, 210, 270, 330]):
    d.line((x, 138, x, 236), fill=(226, 200, 140, 120), width=1)
    d.rectangle((x - 5, 174, x + 5, 180), fill=(150, 112, 62, 255), outline=(26, 22, 18, 255))
save(bg, "kouxian_bg.png")

note, d = canvas(16, 16)
d.polygon([(8, 1), (15, 8), (8, 15), (1, 8)], fill=GOLD, outline=INK)
d.polygon([(8, 4), (12, 8), (8, 12), (4, 8)], fill=CREAM)
save(note, "note_gold.png")

note2, d = canvas(16, 16)
d.polygon([(8, 1), (15, 8), (8, 15), (1, 8)], fill=(206, 130, 92, 255), outline=INK)
d.polygon([(8, 4), (12, 8), (8, 12), (4, 8)], fill=(248, 218, 178, 255))
save(note2, "note_red.png")

harp, d = canvas(64, 64)
d.arc((7, 8, 57, 58), 200, 340, fill=(176, 128, 64, 255), width=6)
d.arc((11, 12, 53, 54), 200, 340, fill=(232, 190, 104, 255), width=2)
d.line((32, 12, 32, 55), fill=CREAM, width=2)
d.rectangle((28, 30, 36, 36), fill=GOLD_D, outline=INK)
d.rectangle((26, 48, 38, 53), fill=(92, 66, 40, 255), outline=INK)
save(harp, "kouxian_harp.png")

# --------------------------------------------------------------- 厨艺素材
def ing(name, kind):
    im, d = canvas(64, 64)
    if kind == "flour":
        d.polygon([(14, 20), (50, 20), (54, 52), (10, 52)], fill=(226, 214, 184, 255), outline=INK)
        d.rectangle((20, 14, 44, 22), fill=(196, 178, 140, 255), outline=INK)
        d.line((22, 30, 42, 30), fill=(176, 150, 110, 255), width=2)
        d.line((24, 38, 40, 38), fill=(176, 150, 110, 255), width=2)
        d.ellipse((24, 40, 40, 48), fill=CREAM)
    elif kind == "haozi":
        d.rectangle((18, 18, 46, 50), fill=(92, 116, 72, 255), outline=INK)
        d.rectangle((22, 14, 42, 20), fill=(120, 138, 88, 255), outline=INK)
        d.polygon([(30, 26), (44, 34), (30, 42)], fill=(150, 176, 96, 255), outline=INK)
        d.line((30, 34, 38, 34), fill=(64, 82, 52, 255), width=2)
    elif kind == "water":
        d.rectangle((18, 22, 46, 52), fill=(120, 170, 180, 255), outline=INK)
        d.rectangle((22, 18, 42, 23), fill=(156, 190, 194, 255), outline=INK)
        d.ellipse((24, 32, 40, 44), fill=(156, 206, 210, 255))
    elif kind == "salt":
        d.ellipse((16, 30, 48, 52), fill=(238, 236, 224, 255), outline=INK)
        d.ellipse((20, 32, 44, 44), fill=(252, 250, 244, 255))
        for p in [(26, 34), (34, 32), (30, 38), (38, 38)]:
            d.point(p, fill=(210, 210, 204, 255))
    elif kind == "chili":
        d.line((24, 16, 30, 24), fill=(92, 122, 64, 255), width=2)
        d.polygon([(30, 22), (46, 34), (40, 48), (26, 34)], fill=(196, 74, 58, 255), outline=INK)
        d.line((32, 28, 40, 42), fill=(146, 46, 38, 255), width=1)
    save(im, name)


ing("ing_flour.png", "flour")
ing("ing_haozi.png", "haozi")
ing("ing_water.png", "water")
ing("ing_salt.png", "salt")
ing("ing_chili.png", "chili")

dough, d = canvas(96, 64)
d.ellipse((14, 22, 82, 58), fill=(228, 204, 164, 255), outline=INK)
d.ellipse((22, 24, 72, 44), fill=(240, 220, 182, 255))
d.arc((28, 34, 68, 56), 20, 160, fill=(196, 168, 128, 255), width=2)
save(dough, "dough_ball.png")

dough2, d = canvas(128, 64)
d.ellipse((8, 24, 120, 56), fill=(232, 210, 172, 255), outline=INK)
d.ellipse((18, 28, 108, 44), fill=(244, 226, 192, 255))
save(dough2, "dough_flat.png")

pin, d = canvas(128, 32)
d.rectangle((10, 12, 118, 20), fill=(174, 130, 80, 255), outline=INK)
d.rectangle((6, 10, 18, 22), fill=(124, 88, 54, 255), outline=INK)
d.rectangle((110, 10, 122, 22), fill=(124, 88, 54, 255), outline=INK)
d.line((30, 14, 100, 14), fill=(204, 162, 104, 255), width=2)
save(pin, "rolling_pin.png")

knife, d = canvas(128, 40)
d.polygon([(8, 26), (96, 20), (112, 28), (96, 32), (8, 32)], fill=(196, 204, 200, 255), outline=INK)
d.rectangle((6, 12, 34, 22), fill=(124, 88, 54, 255), outline=INK)
d.line((36, 22, 98, 24), fill=(236, 240, 236, 255), width=1)
save(knife, "knife.png")

pot, d = canvas(96, 72)
d.rectangle((10, 22, 86, 60), fill=(96, 104, 100, 255), outline=INK)
d.ellipse((10, 16, 86, 30), fill=(140, 148, 142, 255), outline=INK)
d.ellipse((18, 20, 78, 28), fill=(206, 220, 210, 255))
d.rectangle((4, 28, 12, 40), fill=(72, 80, 76, 255), outline=INK)
d.rectangle((84, 28, 92, 40), fill=(72, 80, 76, 255), outline=INK)
save(pot, "pot.png")

bowl, d = canvas(96, 64)
d.ellipse((10, 20, 86, 58), fill=(238, 232, 214, 255), outline=INK)
d.ellipse((18, 18, 78, 30), fill=(246, 242, 228, 255), outline=INK)
for i in range(6):
    d.arc((22 + i * 4, 20, 74 + i * 2, 36), 190, 350, fill=(222, 196, 140, 255), width=1)
d.line((58, 6, 40, 18), fill=BROWN, width=2)
d.line((70, 8, 50, 20), fill=BROWN, width=2)
save(bowl, "bowl_noodle.png")

steam, d = canvas(32, 64)
for x, amp in [(8, 3), (16, 4), (24, 2)]:
    pts = []
    for y in range(4, 60, 2):
        pts.append((x + int(amp * math.sin(y * 0.35)), y))
    d.line(pts, fill=(236, 244, 238, 150), width=2)
save(steam, "steam.png")

plant, d = canvas(32, 48)
d.line((16, 26, 16, 46), fill=(94, 126, 66, 255), width=2)
d.polygon([(16, 34), (6, 30), (15, 38)], fill=(108, 142, 74, 255), outline=INK)
d.polygon([(16, 38), (26, 34), (17, 42)], fill=(108, 142, 74, 255), outline=INK)
for i in range(10):
    a = i * math.pi / 5
    cx, cy = 16 + math.cos(a) * 8, 15 + math.sin(a) * 8
    d.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=(226, 176, 68, 255), outline=INK)
d.ellipse((10, 9, 22, 21), fill=(104, 72, 40, 255), outline=INK)
d.ellipse((12, 11, 20, 19), fill=(150, 106, 58, 255))
for p in [(14, 13), (18, 13), (13, 16), (17, 17), (16, 12)]:
    d.point(p, fill=(74, 50, 32, 255))
save(plant, "sunflower_plant.png")

sheaf, d = canvas(48, 48)
d.polygon([(8, 44), (14, 22), (22, 20), (24, 44)], fill=(196, 160, 86, 255), outline=INK)
d.line((14, 22, 18, 45), fill=(150, 116, 60, 255), width=2)
d.line((20, 21, 21, 45), fill=(150, 116, 60, 255), width=2)
for i in range(7):
    a = math.pi + i * math.pi / 6
    cx, cy = 30 + math.cos(a) * 9, 12 + math.sin(a) * 4
    d.ellipse((cx - 3, cy - 2, cx + 3, cy + 2), fill=(226, 176, 68, 255), outline=INK)
d.ellipse((25, 7, 36, 18), fill=(110, 76, 42, 255), outline=INK)
d.ellipse((27, 9, 34, 16), fill=(154, 110, 60, 255))
save(sheaf, "sunflower_sheaf.png")

print("audio…")
# --------------------------------------------------------------- 自制口弦音频
SR = 22050
BPM = 120
BEAT = 60.0 / BPM
DUR = 24.0
n = int(SR * DUR)
buf = np.zeros(n, dtype=np.float64)


def midi_hz(m):
    return 440.0 * (2 ** ((m - 69) / 12))


def pluck(t0, midi, dur=0.42, gain=0.30):
    start = int(t0 * SR)
    length = int(dur * SR)
    if start >= n:
        return
    length = min(length, n - start)
    t = np.arange(length) / SR
    f = midi_hz(midi)
    env = np.exp(-t * 7.5)
    sig = (np.sin(2 * np.pi * f * t) * 0.62
           + np.sin(2 * np.pi * f * 2 * t) * 0.24
           + np.sin(2 * np.pi * f * 3 * t) * 0.10)
    buf[start:start + length] += sig * env * gain


def frame(t0, gain=0.24):
    start = int(t0 * SR)
    length = min(int(0.16 * SR), n - start)
    if length <= 0:
        return
    t = np.arange(length) / SR
    rng = np.random.default_rng(int(t0 * 1000) + 7)
    noise = rng.normal(0, 1, length)
    env = np.exp(-t * 28)
    buf[start:start + length] += (noise * 0.55 + np.sin(2 * np.pi * 92 * t) * 0.45) * env * gain


MELODY = [
    (4, 62), (5, 64), (6, 66), (7, 69), (8, 71), (9, 69), (10, 66), (11, 64),
    (12, 62), (13, 64), (14, 66), (15, 69), (16, 74), (17, 71), (18, 69), (19, 66),
    (20, 69), (21, 71), (22, 74), (23, 76), (24, 78), (25, 76), (26, 74), (27, 71),
    (28, 69), (30, 71), (31, 74), (32, 76), (34, 78), (35, 76), (36, 74), (37, 71),
    (38, 69), (39, 66), (40, 69), (41, 71), (42, 74), (43, 71), (44, 69), (46, 62),
]
for beat, m in MELODY:
    pluck(beat * BEAT, m)

# 低音持续音与节拍
for i in range(int(DUR / BEAT) + 1):
    t0 = i * BEAT
    frame(t0, 0.10 if i % 4 == 0 else 0.05)
drone_t = np.arange(n) / SR
buf += (np.sin(2 * np.pi * 73.42 * drone_t) * 0.045
        + np.sin(2 * np.pi * 110.0 * drone_t) * 0.032) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.18 * drone_t))

buf = np.tanh(buf * 1.25) * 0.85
pcm = (buf * 32767).astype(np.int16)
with wave.open(os.path.join(AUDIO, "kouxian_loop.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("audio kouxian_loop.wav", DUR, "s")

LANE = {62: 0, 64: 0, 66: 1, 69: 1, 71: 2, 74: 2, 76: 3, 78: 3}
chart = {
    "bpm": BPM,
    "duration": DUR,
    "notes": [{"t": round(beat * BEAT, 3), "lane": LANE[m], "midi": m, "dur": 0.34} for beat, m in MELODY],
}
with open(os.path.join(AUDIO, "kouxian_chart.json"), "w", encoding="utf-8") as f:
    json.dump(chart, f, ensure_ascii=False, indent=1)
print("chart", len(chart["notes"]), "notes")
