"""生成对话立绘：与场景小像同一套轮廓与配色，128×160 像素半身像。

输出到 public/art/portrait/。全部为项目内自制像素画。
"""
from __future__ import annotations

import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "art", "portrait")
os.makedirs(OUT, exist_ok=True)

INK = (26, 22, 20, 255)
CREAM = (246, 232, 200, 255)
SKIN = (224, 180, 140, 255)
SKIN_D = (196, 148, 112, 255)
SKIN_L = (238, 200, 164, 255)
HAIR_B = (148, 104, 72, 255)
HAIR_D = (88, 54, 32, 255)
HAIR_W = (224, 220, 200, 255)
HAIR_G = (176, 176, 164, 255)
GOLD = (226, 190, 74, 255)
GOLD_D = (176, 138, 52, 255)

OFFICIAL = (74, 94, 120, 255)
OFFICIAL_D = (54, 72, 88, 255)
VILLAGER = (138, 90, 96, 255)
VILLAGER_D = (106, 68, 76, 255)
FARMER = (110, 140, 160, 255)
FARMER_D = (82, 106, 124, 255)
HERDER = (122, 90, 60, 255)
HERDER_D = (94, 68, 46, 255)
WORKER = (192, 96, 56, 255)
WORKER_D = (142, 68, 40, 255)
FISHER = (74, 114, 106, 255)
FISHER_D = (52, 84, 78, 255)
STRAW = (216, 192, 136, 255)
STRAW_D = (168, 144, 88, 255)
RED = (168, 72, 58, 255)
RED_D = (126, 50, 42, 255)

HUZI = (232, 148, 62, 255)
HUZI_D = (196, 112, 48, 255)
HUZI_L = (244, 174, 96, 255)
PANTS = (74, 86, 78, 255)


def img():
    im = Image.new("RGBA", (128, 160), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def save(im, name):
    im.save(os.path.join(OUT, name))
    print("portrait", name)


def body(d, coat, coat_d, shirt=CREAM, collar=None):
    # 肩与胸
    d.polygon([(16, 160), (22, 118), (36, 102), (50, 96), (78, 96), (92, 102), (106, 118), (112, 160)],
              fill=coat, outline=INK)
    # 衣襟与暗部
    d.polygon([(64, 98), (50, 108), (44, 160), (64, 160)], fill=coat_d)
    d.polygon([(64, 98), (78, 108), (84, 160), (64, 160)], fill=coat)
    # 领口
    d.polygon([(52, 98), (64, 118), (76, 98)], fill=shirt, outline=INK)
    if collar:
        d.line((52, 100, 64, 116), fill=collar, width=2)
        d.line((76, 100, 64, 116), fill=collar, width=2)


def head(d, hair=HAIR_B, hair_d=HAIR_D, skin=SKIN, style="short"):
    # 耳
    d.rectangle((32, 52, 40, 72), fill=skin, outline=INK, width=2)
    d.rectangle((88, 52, 96, 72), fill=skin, outline=INK, width=2)
    # 脸
    d.polygon([(38, 30), (90, 30), (90, 82), (82, 92), (46, 92), (38, 82)],
              fill=skin, outline=INK, width=2)
    # 脖子
    d.rectangle((54, 88, 74, 104), fill=SKIN_D, outline=INK, width=2)
    # 头发
    if style == "short":
        d.polygon([(36, 36), (40, 20), (88, 20), (92, 36), (88, 44), (82, 32), (46, 32), (40, 44)],
                  fill=hair, outline=INK, width=2)
    elif style == "bun":
        d.ellipse((84, 8, 110, 34), fill=hair, outline=INK, width=2)
        d.polygon([(36, 38), (40, 20), (88, 20), (92, 38), (86, 44), (44, 44)],
                  fill=hair, outline=INK, width=2)
        d.line((44, 28, 84, 28), fill=hair_d, width=2)
    elif style == "scarf":
        d.polygon([(30, 44), (36, 18), (92, 18), (98, 44), (90, 52), (38, 52)],
                  fill=RED, outline=INK, width=2)
        d.polygon([(38, 18), (90, 18), (86, 30), (42, 30)], fill=RED_D)
        d.line((34, 44, 94, 44), fill=RED_D, width=2)
    elif style == "hat":
        d.polygon([(24, 40), (40, 18), (88, 18), (104, 40), (96, 46), (32, 46)],
                  fill=STRAW, outline=INK, width=2)
        d.line((30, 40, 98, 40), fill=STRAW_D, width=2)
    elif style == "cap":
        d.polygon([(34, 40), (40, 22), (88, 22), (94, 40), (82, 44), (46, 44)],
                  fill=FISHER_D, outline=INK, width=2)
        d.rectangle((80, 36, 100, 44), fill=FISHER_D, outline=INK, width=2)
    elif style == "helmet":
        d.polygon([(32, 44), (36, 18), (92, 18), (96, 44), (86, 48), (42, 48)],
                  fill=GOLD, outline=INK, width=2)
        d.line((44, 24, 84, 24), fill=GOLD_D, width=2)
    elif style == "white":
        d.polygon([(30, 46), (36, 18), (92, 18), (98, 46), (88, 54), (40, 54)],
                  fill=HAIR_W, outline=INK, width=2)
        d.polygon([(40, 20), (88, 20), (82, 34), (46, 34)], fill=HAIR_G)
    # 脸影与五官
    d.polygon([(82, 34), (90, 82), (82, 92), (78, 92), (78, 34)], fill=SKIN_D)
    d.line((46, 52, 58, 52), fill=hair_d, width=2)
    d.line((70, 52, 82, 52), fill=hair_d, width=2)
    d.rectangle((48, 58, 54, 66), fill=INK)
    d.rectangle((74, 58, 80, 66), fill=INK)
    d.rectangle((50, 59, 52, 61), fill=CREAM)
    d.rectangle((76, 59, 78, 61), fill=CREAM)
    d.rectangle((61, 68, 67, 72), fill=SKIN_D)
    d.line((56, 80, 72, 80), fill=(150, 86, 72, 255), width=2)


def huzi():
    im, d = img()
    # 耳朵
    d.polygon([(28, 8), (46, 18), (42, 42), (28, 34)], fill=HUZI, outline=INK, width=3)
    d.polygon([(100, 8), (82, 18), (86, 42), (100, 34)], fill=HUZI, outline=INK, width=3)
    d.polygon([(34, 18), (42, 24), (40, 34), (34, 28)], fill=(240, 176, 156, 255))
    d.polygon([(94, 18), (86, 24), (88, 34), (94, 28)], fill=(240, 176, 156, 255))
    # 头
    d.polygon([(32, 30), (96, 30), (96, 88), (86, 98), (42, 98), (32, 88)],
              fill=HUZI, outline=INK, width=3)
    # 虎纹
    d.polygon([(40, 30), (48, 30), (44, 50), (38, 44)], fill=HUZI_D)
    d.polygon([(80, 30), (88, 30), (90, 44), (84, 50)], fill=HUZI_D)
    d.line((44, 76, 36, 84), fill=HUZI_D, width=3)
    d.line((84, 76, 92, 84), fill=HUZI_D, width=3)
    d.line((56, 28, 58, 40), fill=HUZI_D, width=3)
    d.line((72, 28, 70, 40), fill=HUZI_D, width=3)
    # 口鼻
    d.ellipse((48, 56, 80, 88), fill=CREAM, outline=INK, width=2)
    d.polygon([(58, 64), (70, 64), (64, 72)], fill=INK)
    d.line((64, 72, 64, 78), fill=INK, width=2)
    d.line((64, 78, 56, 82), fill=INK, width=2)
    d.line((64, 78, 72, 82), fill=INK, width=2)
    # 眼睛
    d.ellipse((42, 50, 54, 62), fill=INK)
    d.ellipse((74, 50, 86, 62), fill=INK)
    d.rectangle((46, 52, 49, 55), fill=CREAM)
    d.rectangle((78, 52, 81, 55), fill=CREAM)
    d.line((40, 46, 54, 48), fill=HUZI_D, width=2)
    d.line((74, 48, 88, 46), fill=HUZI_D, width=2)
    # 身体
    d.polygon([(20, 160), (26, 118), (40, 104), (54, 98), (74, 98), (88, 104), (102, 118), (108, 160)],
              fill=HUZI, outline=INK, width=3)
    d.polygon([(52, 100), (64, 120), (76, 100)], fill=CREAM, outline=INK, width=2)
    d.polygon([(58, 120), (70, 120), (74, 160), (54, 160)], fill=CREAM)
    d.line((60, 126, 60, 158), fill=(226, 208, 176, 255), width=2)
    # 背带
    d.line((40, 112, 82, 144), fill=PANTS, width=5)
    d.line((40, 112, 82, 144), fill=(96, 118, 104, 255), width=2)
    # 手臂
    d.polygon([(20, 160), (24, 126), (34, 120), (38, 136), (32, 160)], fill=HUZI_D, outline=INK, width=2)
    d.polygon([(108, 160), (104, 126), (94, 120), (90, 136), (96, 160)], fill=HUZI_D, outline=INK, width=2)
    save(im, "portrait_huzi.png")


def person(name, coat, coat_d, hair=HAIR_B, hair_d=HAIR_D, style="short", shirt=CREAM,
           accessory=None, beard=False, smile=False):
    im, d = img()
    body(d, coat, coat_d, shirt)
    head(d, hair, hair_d, style=style)
    if beard:
        d.polygon([(44, 78), (84, 78), (80, 110), (64, 122), (48, 110)],
                  fill=HAIR_W, outline=INK, width=2)
        d.polygon([(52, 80), (76, 80), (72, 96), (64, 102), (56, 96)], fill=CREAM)
        d.line((56, 80, 72, 80), fill=(150, 86, 72, 255), width=2)
    if smile:
        d.line((56, 78, 62, 82), fill=(150, 86, 72, 255), width=2)
        d.line((62, 82, 72, 78), fill=(150, 86, 72, 255), width=2)
    if accessory:
        accessory(d)
    save(im, name)


# 虎子
huzi()

# 角色原型
person("portrait_npc_herder.png", HERDER, HERDER_D, hair=HAIR_D, hair_d=(58, 44, 34, 255), style="short")
person("portrait_npc_worker.png", WORKER, WORKER_D, hair=INK, hair_d=INK, style="helmet", shirt=CREAM)
person("portrait_npc_official.png", OFFICIAL, OFFICIAL_D, hair=HAIR_D, hair_d=(58, 44, 34, 255), style="short", shirt=CREAM)
person("portrait_npc_villager.png", VILLAGER, VILLAGER_D, hair=HAIR_B, hair_d=HAIR_D, style="bun", shirt=CREAM)
person("portrait_npc_farmer.png", FARMER, FARMER_D, hair=(96, 76, 56, 255), hair_d=HAIR_D, style="hat", shirt=CREAM)
person("portrait_npc_fisher.png", FISHER, FISHER_D, hair=HAIR_D, hair_d=INK, style="cap", shirt=(208, 188, 134, 255))


# 有名有姓的关键角色
def elder_acc(d):
    d.line((30, 116, 98, 116), fill=OFFICIAL_D, width=2)
    # 口弦
    d.arc((66, 108, 96, 132), 200, 340, fill=GOLD, width=2)
    d.line((81, 112, 81, 128), fill=CREAM, width=1)


person("portrait_l1_elder.png", OFFICIAL, OFFICIAL_D, hair=HAIR_W, hair_d=HAIR_G,
       style="white", shirt=CREAM, accessory=elder_acc, beard=True, smile=True)


def noodle_acc(d):
    d.polygon([(34, 112), (94, 112), (90, 160), (38, 160)], fill=(210, 178, 138, 255), outline=INK)
    d.line((40, 120, 88, 120), fill=(184, 148, 108, 255), width=2)
    d.rectangle((46, 130, 56, 138), fill=CREAM)
    d.rectangle((70, 140, 82, 146), fill=CREAM)


person("portrait_l1_noodle.png", VILLAGER, VILLAGER_D, hair=HAIR_B, hair_d=HAIR_D,
       style="bun", shirt=CREAM, accessory=noodle_acc, smile=True)


def dough_acc(d):
    d.polygon([(34, 112), (94, 112), (90, 160), (38, 160)], fill=(206, 186, 154, 255), outline=INK)
    d.rectangle((42, 128, 58, 140), fill=CREAM)
    d.rectangle((70, 132, 86, 142), fill=CREAM)
    # 手里的小面人
    d.ellipse((84, 108, 104, 126), fill=(226, 178, 122, 255), outline=INK)
    d.point((91, 116), fill=INK)
    d.point((97, 116), fill=INK)


person("portrait_l2_dough.png", (110, 92, 76, 255), (84, 66, 54, 255), hair=HAIR_W, hair_d=HAIR_G,
       style="scarf", shirt=CREAM, accessory=dough_acc, smile=True)


def sunflower_acc(d):
    # 向日葵
    for i in range(8):
        import math
        a = i * math.pi / 4
        cx, cy = 84 + math.cos(a) * 9, 124 + math.sin(a) * 9
        d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=GOLD, outline=INK)
    d.ellipse((76, 116, 92, 132), fill=(104, 72, 40, 255), outline=INK)
    d.line((84, 134, 84, 152), fill=(92, 122, 64, 255), width=2)


person("portrait_l2_sunflower.png", FARMER, FARMER_D, hair=(96, 76, 56, 255), hair_d=HAIR_D,
       style="hat", shirt=(216, 192, 136, 255), accessory=sunflower_acc, smile=True)


# 第一、二关其余在册角色：各给一张专属立绘，避免同关撞脸
def herder_acc(d):
    # 牧鞭
    d.line((102, 120, 114, 156), fill=(126, 92, 58, 255), width=2)
    d.line((108, 118, 118, 128), fill=(126, 92, 58, 255), width=2)


person("portrait_l1_herder.png", HERDER, HERDER_D, hair=HAIR_D, hair_d=(58, 44, 34, 255),
       style="short", shirt=(198, 182, 148, 255), accessory=herder_acc, smile=True)


def worker_acc(d):
    # 巡道锤
    d.line((102, 124, 110, 152), fill=(112, 88, 64, 255), width=3)
    d.rectangle((98, 112, 116, 124), fill=(128, 130, 134, 255), outline=INK, width=2)


person("portrait_l1_worker.png", WORKER, WORKER_D, hair=INK, hair_d=INK,
       style="helmet", shirt=CREAM, accessory=worker_acc)


def glasses_acc(d):
    d.rectangle((44, 54, 62, 70), outline=GOLD_D, width=2)
    d.rectangle((66, 54, 84, 70), outline=GOLD_D, width=2)
    d.line((62, 62, 66, 62), fill=GOLD_D, width=2)


person("portrait_l1_station.png", OFFICIAL, OFFICIAL_D, hair=HAIR_G, hair_d=(120, 120, 112, 255),
       style="short", shirt=CREAM, accessory=glasses_acc, smile=True)


def canal_acc(d):
    # 闸门启闭手轮
    d.line((100, 120, 100, 152), fill=(120, 120, 124, 255), width=3)
    d.ellipse((90, 112, 110, 132), outline=(120, 120, 124, 255), width=3)
    d.line((90, 122, 110, 122), fill=(120, 120, 124, 255), width=2)


person("portrait_l2_canal.png", OFFICIAL, OFFICIAL_D, hair=HAIR_D, hair_d=INK,
       style="cap", shirt=(196, 186, 160, 255), accessory=canal_acc)


def basket_acc(d):
    # 田头竹篮
    d.polygon([(30, 124), (50, 124), (47, 152), (33, 152)], fill=(178, 142, 96, 255), outline=INK)
    d.arc((32, 116, 48, 132), 180, 360, fill=STRAW, width=2)
    d.ellipse((36, 118, 44, 126), fill=GOLD)


person("portrait_l2_farmer.png", FARMER, FARMER_D, hair=HAIR_D, hair_d=INK,
       style="bun", shirt=CREAM, accessory=basket_acc, smile=True)


def wrench_acc(d):
    # 管钳
    d.line((100, 120, 112, 150), fill=(132, 134, 138, 255), width=3)
    d.arc((104, 112, 120, 128), 200, 340, fill=(132, 134, 138, 255), width=3)


person("portrait_l2_wellman.png", VILLAGER, VILLAGER_D, hair=HAIR_G, hair_d=(120, 120, 112, 255),
       style="cap", shirt=(206, 192, 158, 255), accessory=wrench_acc)

# 兜底
person("portrait_default.png", (104, 104, 96, 255), (78, 78, 72, 255), hair=HAIR_D, hair_d=INK, style="short")
