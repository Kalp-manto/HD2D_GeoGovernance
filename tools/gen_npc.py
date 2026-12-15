"""生成村民像素精灵（与 crew_* 同尺寸 34x42）。"""
from pixlib import Pix, c, INK, INK2

OUT = 'public/art/sprite'


def person(name, coat, coat2, pants, pants2, skin, hat, hat2, hat_kind, prop=None):
    p = Pix(34, 42)
    # 腿与鞋
    p.rect(10, 29, 14, 38, pants)
    p.rect(19, 29, 23, 38, pants)
    p.rect(10, 29, 11, 38, pants2)
    p.rect(19, 29, 20, 38, pants2)
    p.rect(9, 38, 15, 40, INK2)
    p.rect(18, 38, 24, 40, INK2)
    # 上衣
    p.rect(8, 18, 25, 31, coat)
    p.rect(8, 18, 25, 19, coat2)
    p.rect(15, 20, 18, 31, coat2)
    p.rect(8, 28, 25, 30, coat2)
    # 手臂
    p.rect(5, 20, 8, 29, coat)
    p.rect(25, 20, 28, 29, coat)
    p.rect(5, 29, 8, 33, skin)
    p.rect(25, 29, 28, 33, skin)
    # 脖子与头
    p.rect(14, 16, 19, 19, skin)
    p.ellipse(16, 12, 7, 7, skin)
    p.rect(9, 11, 10, 14, skin)
    p.rect(23, 11, 24, 14, skin)
    # 五官
    p.px(13, 12, INK)
    p.px(18, 12, INK)
    p.px(16, 14, INK2)
    p.px(15, 16, (150, 94, 78, 255))
    # 帽子 / 头巾
    if hat_kind == 'wide':
        p.rect(4, 7, 28, 9, hat)
        p.rect(10, 3, 22, 9, hat)
        p.rect(10, 3, 22, 4, hat2)
        p.rect(11, 8, 21, 9, hat2)
    elif hat_kind == 'straw':
        p.rect(5, 7, 27, 9, hat)
        p.rect(11, 2, 21, 9, hat)
        p.rect(12, 2, 20, 3, hat2)
        p.rect(10, 8, 22, 9, hat2)
    elif hat_kind == 'hard':
        p.rect(6, 7, 26, 9, hat2)
        p.rect(10, 2, 22, 8, hat)
        p.rect(11, 2, 21, 3, hat2)
    elif hat_kind == 'cap':
        p.rect(7, 7, 25, 9, hat2)
        p.rect(10, 3, 22, 8, hat)
        p.rect(9, 7, 24, 8, hat)
        p.px(14, 6, hat2)
    elif hat_kind == 'scarf':
        p.rect(8, 3, 24, 9, hat)
        p.rect(8, 3, 24, 5, hat2)
        p.rect(22, 8, 25, 18, hat)
        p.rect(22, 8, 23, 18, hat2)
        p.rect(9, 8, 24, 9, hat2)
    elif hat_kind == 'cone':
        p.poly([(2, 12), (16, 2), (30, 12)], hat)
        p.rect(2, 11, 30, 13, hat2)
        p.px(16, 2, hat2)
    # 手里的小物件
    if prop == 'staff':
        p.line(29, 12, 32, 40, c('#7a5a36'))
        p.line(30, 12, 33, 40, c('#9a7448'))
    elif prop == 'hoe':
        p.line(28, 16, 31, 40, c('#8a6a42'))
        p.rect(26, 15, 31, 17, c('#7a8288'))
    elif prop == 'folder':
        p.rect(24, 24, 31, 31, c('#e2dcc4'))
        p.rect(24, 24, 31, 25, c('#b8b098'))
        p.rect(25, 27, 30, 28, c('#9a927c'))
    elif prop == 'basket':
        p.rect(25, 29, 32, 36, c('#c0a066'))
        p.rect(25, 29, 32, 30, c('#9a7a44'))
        p.rect(27, 35, 30, 36, c('#8a6a3a'))
        p.line(26, 28, 31, 28, c('#8a6a3a'))
    elif prop == 'bucket':
        p.rect(25, 30, 31, 37, c('#7c929a'))
        p.rect(25, 30, 31, 31, c('#a8c0c4'))
        p.line(26, 29, 30, 29, c('#4a5a60'))
        p.rect(32, 31, 33, 37, c('#4a5a60'))
    p.outline(INK)
    p.save(f'{OUT}/npc_{name}.png')


if __name__ == '__main__':
    person('herder', c('#7a5a3c'), c('#5e442e'), c('#4a3e34'), c('#3a3028'),
           c('#d8a878'), c('#d6c49a'), c('#a8946a'), 'wide', 'staff')
    person('farmer', c('#6e8ca0'), c('#526a7c'), c('#4a5660'), c('#38444c'),
           c('#e0b088'), c('#d8c088'), c('#a89058'), 'straw', 'hoe')
    person('worker', c('#c06038'), c('#8e4428'), c('#4a525c'), c('#363e48'),
           c('#dca67c'), c('#e8c268'), c('#b08a34'), 'hard', 'bucket')
    person('official', c('#4a5e78'), c('#364858'), c('#3c4858'), c('#2c3642'),
           c('#e0b48c'), c('#3a4656'), c('#26303c'), 'cap', 'folder')
    person('villager', c('#8a5a60'), c('#6a444c'), c('#506070'), c('#3c4a58'),
           c('#e6b48e'), c('#c49470'), c('#946848'), 'scarf', 'basket')
    person('fisher', c('#4a726a'), c('#34544e'), c('#3e5254'), c('#2c3e40'),
           c('#d8a074'), c('#d0bc86'), c('#9a8656'), 'cone', 'bucket')
